package com.testsync

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Foreground service driving the medium-strict daily state machine:
 *   PENDING -> TRIGGERED -> (manual 1-time 5-min skip) SNOOZED -> STRICT_LOCK -> COMPLETED
 *
 * Always hides overlay during incoming/active calls and whitelisted apps
 * (Dialer, SMS, Contacts, Settings, Home Launcher, Test Sync, Target Test App).
 */
class BlockerService : Service() {

    private val handler = Handler(Looper.getMainLooper())
    private lateinit var overlay: BlockerOverlay
    private lateinit var callMonitor: CallStateMonitor

    private var lastReportedState: DailyRuleState? = null
    private var lastNotifText: String = ""
    private var isLoopRunning = false

    private val tickRunnable = object : Runnable {
        override fun run() {
            if (!isLoopRunning) return
            val nextDelayMs = evaluateRuleTick()
            handler.postDelayed(this, nextDelayMs)
        }
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()

        overlay = BlockerOverlay(
            context = this,
            onSkipClicked = { handleSkipOnce() },
            onOpenTargetClicked = {
                val rule = RuleStore.getRule(this) ?: return@BlockerOverlay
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
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startAsForeground("Monitoring today's beta test rule")

        when (intent?.action) {
            ACTION_TRIGGER_NOW -> {
                val rule = RuleStore.getRule(this)
                val snap = RuleStore.getSnapshot(this)
                if (RuleStore.isRuleActiveToday(rule) &&
                    (snap.state == DailyRuleState.PENDING || snap.state == DailyRuleState.IDLE)
                ) {
                    val targetState = if (snap.skipUsedToday) DailyRuleState.STRICT_LOCK else DailyRuleState.TRIGGERED
                    RuleStore.setState(this, targetState)
                    emitStateChange()
                }
            }

            ACTION_SNOOZE_EXPIRED -> {
                val snap = RuleStore.getSnapshot(this)
                if (snap.state == DailyRuleState.SNOOZED && snap.usedMs < snap.targetMs) {
                    RuleStore.setState(this, DailyRuleState.STRICT_LOCK)
                    emitStateChange()
                }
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
        stopMonitoring()
        callMonitor.stop()
        overlay.destroy()
        super.onDestroy()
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
            val snap = RuleStore.getSnapshot(this)
            AlarmScheduler.scheduleSnoozeExpiry(this, snap.snoozeUntilMs)
            overlay.hide()
            emitStateChange()
        }
    }

    /**
     * Evaluates one tick of the state machine.
     * Returns the delay in ms until the next poll (faster during strict lock / target app use, slower when idle).
     */
    private fun evaluateRuleTick(): Long {
        val rule = RuleStore.getRule(this)
        if (!RuleStore.isRuleActiveToday(rule) || rule == null) {
            overlay.hide()
            updateNotification("No active test rule for today")
            return 5_000L
        }

        val hasUsage = UsageTracker.hasUsageStatsPermission(this)
        val hasOverlay = Settings.canDrawOverlays(this)
        val revoked = !hasUsage || !hasOverlay
        RuleStore.setPermissionRevoked(this, revoked)

        if (revoked) {
            overlay.hide()
            updateNotification("Permission needed: open Test Sync to re-enable tracking")
            emitStateChange()
            return 3_000L
        }

        // Compute fresh foreground usage for today
        val usedMs = UsageTracker.getTodayForegroundMs(this, rule.packageName)
        RuleStore.updateUsedMs(this, usedMs)

        var snapshot = RuleStore.getSnapshot(this)
        val now = System.currentTimeMillis()

        // 1. Completion check (highest priority)
        if (usedMs >= rule.dailyTargetMs) {
            if (snapshot.state != DailyRuleState.COMPLETED) {
                RuleStore.setState(this, DailyRuleState.COMPLETED)
                AlarmScheduler.cancelSnooze(this)
                overlay.hide()
                updateNotification("Today's test complete for ${rule.appName}!")
                emitStateChange()
            } else {
                overlay.hide()
            }
            return 10_000L
        }

        // 2. Snooze expiry check
        if (snapshot.state == DailyRuleState.SNOOZED && now >= snapshot.snoozeUntilMs) {
            RuleStore.setState(this, DailyRuleState.STRICT_LOCK)
            snapshot = RuleStore.getSnapshot(this)
            emitStateChange()
        }

        // 3. Emit change if state transitioned externally
        if (snapshot.state != lastReportedState) {
            emitStateChange()
        }

        // 4. Never interrupt incoming or active phone calls
        if (callMonitor.isCallActive) {
            overlay.hide()
            return 800L
        }

        return when (snapshot.state) {
            DailyRuleState.IDLE, DailyRuleState.PENDING -> {
                overlay.hide()
                updateNotification("Waiting for daily trigger: ${rule.appName}")
                2_500L
            }

            DailyRuleState.SNOOZED -> {
                overlay.hide()
                val remSec = ((snapshot.snoozeUntilMs - now) / 1000L).coerceAtLeast(0L)
                updateNotification("Skipped once • ${remSec / 60}:${String.format("%02d", remSec % 60)} left before strict lock")
                1_000L
            }

            DailyRuleState.TRIGGERED, DailyRuleState.STRICT_LOCK -> {
                val fgPkg = UsageTracker.getCurrentForegroundPackage(this)
                val isAllowed = fgPkg != null && WhitelistHelper.isCallOrEssentialPackage(
                    pkg = fgPkg,
                    context = this,
                    targetPackage = rule.packageName
                )

                val remainingSec = ((rule.dailyTargetMs - usedMs) / 1000L).coerceAtLeast(0L)
                updateNotification(
                    if (snapshot.state == DailyRuleState.STRICT_LOCK) {
                        "Strict lock active • ${remainingSec / 60}:${String.format("%02d", remainingSec % 60)} left on ${rule.appName}"
                    } else {
                        "Daily test ready • Open ${rule.appName} (${remainingSec / 60}:${String.format("%02d", remainingSec % 60)} left)"
                    }
                )

                if (isAllowed) {
                    overlay.hide()
                } else {
                    overlay.showOrUpdate(rule, snapshot, fgPkg)
                }
                700L
            }

            DailyRuleState.COMPLETED -> {
                overlay.hide()
                10_000L
            }
        }
    }

    private fun emitStateChange() {
        val snap = RuleStore.getSnapshot(this)
        lastReportedState = snap.state
        TestSyncModule.notifyRuleStateChanged(snap)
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
