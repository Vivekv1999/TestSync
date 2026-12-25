package com.testsync

import android.app.KeyguardManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import java.util.Calendar

/**
 * Multi-app foreground service.
 * Tracks all joined active campaigns simultaneously; tester may complete them in any order.
 * Unlocks other apps once all triggered/due apps reach their daily minutes.
 */
class BlockerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var overlay: BlockerOverlay
    private lateinit var callMonitor: CallStateMonitor

    private var lastStateHash: String = ""
    private var lastNotifText: String = ""
    private var isLoopRunning = false

    private val unlockReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action != Intent.ACTION_USER_PRESENT) return
            val rules = RuleStore.getActiveRulesToday(this@BlockerService)
            val unlockRules = rules.filter { it.triggerOnFirstUnlock }
            if (unlockRules.isEmpty()) return
            RuleStore.ensureTodayInitialized(this@BlockerService)
            if (RuleStore.isFirstUnlockHandledToday(this@BlockerService)) return
            RuleStore.markFirstUnlockHandledToday(this@BlockerService)
            triggerUnlockRules(unlockRules)
        }
    }

    private val tickRunnable = object : Runnable {
        override fun run() {
            if (!isLoopRunning) return
            val nextDelayMs = evaluateRulesTick()
            handler.postDelayed(this, nextDelayMs)
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()

        overlay = BlockerOverlay(
            context = this,
            onSkipClicked = { handleSkipOnce() },
            onUrgentPauseClicked = { reason -> handleUrgentPause(reason) },
            onOpenTargetClicked = { rule ->
                overlay.hide()
                UsageTracker.launchApp(this, rule.packageName, rule.playStoreUrl)
            },
            onOpenSelfClicked = {
                overlay.hide()
                BlockerOverlay.openSelf(this)
            }
        )

        callMonitor = CallStateMonitor(this) { isCallActive ->
            if (isCallActive) {
                overlay.hide()
            }
        }
        callMonitor.start()

        val filter = IntentFilter(Intent.ACTION_USER_PRESENT)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(unlockReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            registerReceiver(unlockReceiver, filter)
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground("Monitoring daily beta test rules")

        val activeRules = RuleStore.getActiveRulesToday(this)
        val skipUsed = RuleStore.isSkipUsedToday(this)

        when (intent?.action) {
            ACTION_START -> {
                val unlockRules = activeRules.filter { it.triggerOnFirstUnlock }
                if (unlockRules.isNotEmpty()) {
                    val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                    val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
                    if (pm.isInteractive && !km.isKeyguardLocked) {
                        RuleStore.markFirstUnlockHandledToday(this)
                        triggerUnlockRules(unlockRules)
                    }
                }
            }

            ACTION_TRIGGER_NOW -> {
                activeRules.forEach { rule ->
                    val snap = RuleStore.getSnapshot(this, rule)
                    if (snap.state == DailyRuleState.PENDING || snap.state == DailyRuleState.IDLE) {
                        val next = if (skipUsed) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                        RuleStore.setState(this, rule.campaignId, next)
                    }
                }
                emitAllStates()
            }

            ACTION_TRIGGER_UNLOCK -> {
                triggerUnlockRules(activeRules.filter { it.triggerOnFirstUnlock })
            }

            ACTION_TRIGGER_DUE -> {
                val cal = Calendar.getInstance()
                val nowMins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)
                activeRules.forEach { rule ->
                    val deadlineMins = rule.triggerHour * 60 + rule.triggerMinute
                    if (nowMins >= deadlineMins) {
                        val snap = RuleStore.getSnapshot(this, rule)
                        if (snap.state != DailyRuleState.COMPLETED && snap.state != DailyRuleState.SNOOZED) {
                            val next = if (skipUsed) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                            RuleStore.setState(this, rule.campaignId, next)
                        }
                    }
                }
                emitAllStates()
            }

            ACTION_SNOOZE_EXPIRED -> {
                activeRules.forEach { rule ->
                    val snap = RuleStore.getSnapshot(this, rule)
                    if (snap.state == DailyRuleState.SNOOZED && snap.usedMs < snap.targetMs) {
                        RuleStore.setState(this, rule.campaignId, DailyRuleState.STRICT_LOCK)
                    }
                }
                emitAllStates()
            }

            ACTION_STOP -> {
                stopMonitoring()
                stopSelf()
                return START_NOT_STICKY
            }
        }

        if (!isLoopRunning) {
            isLoopRunning = true
            handler.post(tickRunnable)
        }

        return START_STICKY
    }

    override fun onDestroy() {
        runCatching { unregisterReceiver(unlockReceiver) }
        stopMonitoring()
        callMonitor.stop()
        overlay.destroy()
        super.onDestroy()
    }

    private fun triggerUnlockRules(unlockRules: List<ActiveRule>) {
        val skipUsed = RuleStore.isSkipUsedToday(this)
        unlockRules.forEach { rule ->
            val snap = RuleStore.getSnapshot(this, rule)
            if (snap.state == DailyRuleState.PENDING || snap.state == DailyRuleState.IDLE) {
                val next = if (skipUsed) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                RuleStore.setState(this, rule.campaignId, next)
            }
        }
        emitAllStates()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun stopMonitoring() {
        isLoopRunning = false
        handler.removeCallbacks(tickRunnable)
        overlay.hide()
    }

    private fun handleSkipOnce() {
        val granted = RuleStore.consumeSkipOnce(this)
        if (granted) {
            val snoozeUntil = RuleStore.getSnoozeUntilMs(this)
            AlarmScheduler.scheduleSnoozeExpiry(this, snoozeUntil)
            overlay.hide()
            emitAllStates()
        }
    }

    private fun handleUrgentPause(reason: String) {
        val granted = RuleStore.consumeUrgentPause(this, reason)
        if (granted) {
            val pauseUntil = RuleStore.getSnoozeUntilMs(this)
            AlarmScheduler.scheduleSnoozeExpiry(this, pauseUntil)
            overlay.hide()
            emitAllStates()
        }
    }

    private fun evaluateRulesTick(): Long {
        val rules = RuleStore.getActiveRulesToday(this)
        if (rules.isEmpty()) {
            overlay.hide()
            updateNotification("No active test rules for today")
            return 5_000L
        }

        val hasUsage = UsageTracker.hasUsageStatsPermission(this)
        val hasOverlay = Settings.canDrawOverlays(this)
        val revoked = !hasUsage || !hasOverlay
        RuleStore.setPermissionRevoked(this, revoked)

        if (revoked) {
            overlay.hide()
            updateNotification("Permission needed: open Test Sync to re-enable tracking")
            emitAllStates()
            return 3_000L
        }

        val now = System.currentTimeMillis()
        val snoozeUntil = RuleStore.getSnoozeUntilMs(this)
        val skipUsed = RuleStore.isSkipUsedToday(this)
        val cal = Calendar.getInstance()
        val nowMins = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)

        // Update usage and transitions for every active campaign
        rules.forEach { rule ->
            val usedMs = UsageTracker.getTodayForegroundMs(this, rule.packageName)
            RuleStore.updateUsedMs(this, rule.campaignId, usedMs)
            val snap = RuleStore.getSnapshot(this, rule)
            val deadlineMins = rule.triggerHour * 60 + rule.triggerMinute

            if (usedMs >= rule.dailyTargetMs) {
                if (snap.state != DailyRuleState.COMPLETED) {
                    RuleStore.setState(this, rule.campaignId, DailyRuleState.COMPLETED)
                }
            } else if (snap.state == DailyRuleState.COMPLETED) {
                val next = if (nowMins >= deadlineMins || rule.triggerOnFirstUnlock) {
                    if (skipUsed) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                } else {
                    DailyRuleState.PENDING
                }
                RuleStore.setState(this, rule.campaignId, next)
            } else if (snap.state == DailyRuleState.SNOOZED && snoozeUntil > 0L && now >= snoozeUntil) {
                RuleStore.setState(this, rule.campaignId, DailyRuleState.STRICT_LOCK)
            } else if (nowMins >= deadlineMins && (snap.state == DailyRuleState.PENDING || snap.state == DailyRuleState.IDLE)) {
                val next = if (skipUsed) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                RuleStore.setState(this, rule.campaignId, next)
            } else if (nowMins < deadlineMins && !rule.triggerOnFirstUnlock && snap.state == DailyRuleState.TRIGGERED) {
                RuleStore.setState(this, rule.campaignId, DailyRuleState.PENDING)
            }
        }

        val snapshots = rules.map { RuleStore.getSnapshot(this, it) }
        val currentHash = snapshots.joinToString("|") { "${it.campaignId}:${it.state}:${it.skipUsedToday}" }
        if (currentHash != lastStateHash) {
            lastStateHash = currentHash
            TestSyncModule.notifyRuleStatesChanged(snapshots)
        }

        val completedCount = snapshots.count { it.state == DailyRuleState.COMPLETED }
        if (completedCount == rules.size) {
            AlarmScheduler.cancelSnooze(this)
            RuleStore.clearSnoozeTimer(this)
            overlay.hide()
            updateNotification(
                if (rules.size == 1) "Today's test complete for ${rules.first().appName}!"
                else "All ${rules.size} tests complete today!"
            )
            return 10_000L
        }

        if (callMonitor.isCallActive) {
            overlay.hide()
            return 800L
        }

        // Check if currently in SNOOZED countdown
        val anySnoozed = snapshots.any { it.state == DailyRuleState.SNOOZED }
        if (anySnoozed && snoozeUntil > now) {
            overlay.hide()
            val remSec = ((snoozeUntil - now) / 1000L).coerceAtLeast(0L)
            val label = if (snapshots.any { it.urgentPauseUsedToday }) "Urgent pause" else "Skipped once"
            updateNotification("$label • ${remSec / 60}:${String.format("%02d", remSec % 60)} left before strict lock")
            return 1_000L
        }

        // Find rules currently enforcing gate (STRICT_LOCK or TRIGGERED)
        val enforcingPairs = rules.zip(snapshots).filter { (_, snap) ->
            snap.state == DailyRuleState.STRICT_LOCK || snap.state == DailyRuleState.TRIGGERED
        }

        if (enforcingPairs.isEmpty()) {
            overlay.hide()
            updateNotification("Tracking ${rules.size} beta app(s) • $completedCount/${rules.size} done")
            return 2_500L
        }

        val allTargetPackages = rules.map { it.packageName }.toSet()
        val fgPkg = UsageTracker.getCurrentForegroundPackage(this)
        val isAllowed = fgPkg != null && WhitelistHelper.isCallOrEssentialPackage(
            pkg = fgPkg,
            context = this,
            targetPackages = allTargetPackages
        )

        val remainingRules = rules.zip(snapshots).filter { (_, s) -> s.state != DailyRuleState.COMPLETED }
        val (primaryRule, primarySnap) = enforcingPairs.first()

        val hasStrict = enforcingPairs.any { (_, s) -> s.state == DailyRuleState.STRICT_LOCK }
        updateNotification(
            if (hasStrict) {
                "Strict lock active • $completedCount/${rules.size} apps done"
            } else {
                "Daily test ready • $completedCount/${rules.size} apps done"
            }
        )

        if (isAllowed) {
            overlay.hide()
        } else {
            overlay.showOrUpdate(
                primaryRule = primaryRule,
                primarySnapshot = primarySnap,
                totalActiveCount = rules.size,
                completedCount = completedCount,
                remainingAppNames = remainingRules.map { it.first.appName },
                blockedPackage = fgPkg
            )
        }

        return 700L
    }

    private fun emitAllStates() {
        val snapshots = RuleStore.getAllSnapshots(this)
        lastStateHash = snapshots.joinToString("|") { "${it.campaignId}:${it.state}:${it.skipUsedToday}" }
        TestSyncModule.notifyRuleStatesChanged(snapshots)
    }

    private fun startAsForeground(contentText: String) {
        val notification = buildNotification(contentText)
        lastNotifText = contentText
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    private fun updateNotification(contentText: String) {
        if (contentText == lastNotifText) return
        lastNotifText = contentText
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(NOTIF_ID, buildNotification(contentText))
    }

    private fun buildNotification(contentText: String): Notification {
        val openIntent = packageManager.getLaunchIntentForPackage(packageName)
        val pi = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Test Sync")
            .setContentText(contentText)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(pi)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Test Sync Daily Rule Monitor",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Tracks daily beta test usage and enforces reminders"
            }
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }
    }

    companion object {
        private const val CHANNEL_ID = "testsync_blocker_channel"
        private const val NOTIF_ID = 1001

        const val ACTION_START = "com.testsync.SERVICE_START"
        const val ACTION_TRIGGER_NOW = "com.testsync.SERVICE_TRIGGER_NOW"
        const val ACTION_TRIGGER_UNLOCK = "com.testsync.SERVICE_TRIGGER_UNLOCK"
        const val ACTION_TRIGGER_DUE = "com.testsync.SERVICE_TRIGGER_DUE"
        const val ACTION_SNOOZE_EXPIRED = "com.testsync.SERVICE_SNOOZE_EXPIRED"
        const val ACTION_STOP = "com.testsync.SERVICE_STOP"

        fun start(context: Context, action: String = ACTION_START) {
            val intent = Intent(context, BlockerService::class.java).apply {
                this.action = action
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }

        fun stop(context: Context) {
            val intent = Intent(context, BlockerService::class.java).apply {
                this.action = ACTION_STOP
            }
            runCatching { context.stopService(intent) }
        }
    }
}
