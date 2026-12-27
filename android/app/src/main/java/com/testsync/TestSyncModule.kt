package com.testsync

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.lang.ref.WeakReference

class TestSyncModule(
    private val reactContext: ReactApplicationContext
) : ReactContextBaseJavaModule(reactContext) {

    init {
        activeContextRef = WeakReference(reactContext)
    }

    override fun getName(): String = "TestSyncNative"

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for RN NativeEventEmitter
    }

    @ReactMethod
    fun syncRules(rulesArray: ReadableArray, promise: Promise) {
        try {
            val today = RuleStore.todayKey()
            val rules = mutableListOf<ActiveRule>()
            for (i in 0 until rulesArray.size()) {
                val ruleMap = rulesArray.getMap(i) ?: continue
                rules.add(parseRuleMap(ruleMap, today))
            }

            RuleStore.saveRules(reactContext, rules)
            val activeRules = RuleStore.getActiveRulesToday(reactContext)

            if (activeRules.isNotEmpty()) {
                val hasUsage = UsageTracker.hasUsageStatsPermission(reactContext)
                activeRules.forEach { r ->
                    if (hasUsage) {
                        val usedMs = UsageTracker.getTodayForegroundMs(reactContext, r.packageName)
                        RuleStore.updateUsedMs(reactContext, r.campaignId, usedMs)
                        if (usedMs >= r.dailyTargetMs) {
                            RuleStore.setState(reactContext, r.campaignId, DailyRuleState.COMPLETED)
                        }
                    }
                }
                AlarmScheduler.scheduleAllForRules(reactContext, activeRules)
                BlockerService.start(reactContext, BlockerService.ACTION_START)
            } else {
                AlarmScheduler.cancelAll(reactContext)
                BlockerService.stop(reactContext)
            }

            promise.resolve(snapshotsToArray(RuleStore.getAllSnapshots(reactContext)))
        } catch (e: Exception) {
            promise.reject("SYNC_RULES_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun syncRule(ruleMap: ReadableMap, promise: Promise) {
        val arr = Arguments.createArray().apply { pushMap(ruleMap) }
        syncRules(arr, object : Promise by promise {
            override fun resolve(value: Any?) {
                val list = RuleStore.getAllSnapshots(reactContext)
                if (list.isNotEmpty()) {
                    promise.resolve(snapshotToMap(list.first()))
                } else {
                    promise.resolve(Arguments.createMap())
                }
            }
        })
    }

    @ReactMethod
    fun clearRule(promise: Promise) {
        try {
            AlarmScheduler.cancelAll(reactContext)
            BlockerService.stop(reactContext)
            RuleStore.clearRules(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CLEAR_RULE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getAllRuleStatuses(promise: Promise) {
        try {
            val rules = RuleStore.getActiveRulesToday(reactContext)
            val hasUsage = UsageTracker.hasUsageStatsPermission(reactContext)
            if (hasUsage) {
                rules.forEach { r ->
                    val usedMs = UsageTracker.getTodayForegroundMs(reactContext, r.packageName)
                    RuleStore.updateUsedMs(reactContext, r.campaignId, usedMs)
                    if (usedMs >= r.dailyTargetMs) {
                        RuleStore.setState(reactContext, r.campaignId, DailyRuleState.COMPLETED)
                    }
                }
            }
            promise.resolve(snapshotsToArray(RuleStore.getAllSnapshots(reactContext)))
        } catch (e: Exception) {
            promise.reject("STATUS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerSkipOnce(promise: Promise) {
        try {
            val granted = RuleStore.consumeSkipOnce(reactContext)
            if (granted) {
                val snoozeUntil = RuleStore.getSnoozeUntilMs(reactContext)
                AlarmScheduler.scheduleSnoozeExpiry(reactContext, snoozeUntil)
                BlockerService.start(reactContext, BlockerService.ACTION_START)
                notifyRuleStatesChanged(RuleStore.getAllSnapshots(reactContext))
            }
            val result = Arguments.createMap().apply {
                putBoolean("granted", granted)
                putArray("statuses", snapshotsToArray(RuleStore.getAllSnapshots(reactContext)))
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("SKIP_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerUrgentPause(reason: String, promise: Promise) {
        try {
            val granted = RuleStore.consumeUrgentPause(reactContext, reason)
            if (granted) {
                val pauseUntil = RuleStore.getSnoozeUntilMs(reactContext)
                AlarmScheduler.scheduleSnoozeExpiry(reactContext, pauseUntil)
                BlockerService.start(reactContext, BlockerService.ACTION_START)
                notifyRuleStatesChanged(RuleStore.getAllSnapshots(reactContext))
            }
            val result = Arguments.createMap().apply {
                putBoolean("granted", granted)
                putArray("statuses", snapshotsToArray(RuleStore.getAllSnapshots(reactContext)))
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("URGENT_PAUSE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerRuleNow(promise: Promise) {
        try {
            val rules = RuleStore.getActiveRulesToday(reactContext)
            if (rules.isEmpty()) {
                promise.reject("NO_RULE", "No active campaign rule is enabled.")
                return
            }
            BlockerService.start(reactContext, BlockerService.ACTION_TRIGGER_NOW)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("TRIGGER_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getTodayUsageMs(packageName: String, promise: Promise) {
        try {
            val ms = UsageTracker.getTodayForegroundMs(reactContext, packageName)
            promise.resolve(ms.toDouble())
        } catch (e: Exception) {
            promise.reject("USAGE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun isAppInstalled(packageName: String, promise: Promise) {
        promise.resolve(UsageTracker.isPackageInstalled(reactContext, packageName))
    }

    @ReactMethod
    fun launchApp(packageName: String, fallbackUrl: String, promise: Promise) {
        promise.resolve(UsageTracker.launchApp(reactContext, packageName, fallbackUrl))
    }

    @ReactMethod
    fun getPermissionStatuses(promise: Promise) {
        try {
            val usageAccess = UsageTracker.hasUsageStatsPermission(reactContext)
            val overlay = Settings.canDrawOverlays(reactContext)
            val pm = reactContext.getSystemService(Context.POWER_SERVICE) as PowerManager
            val batteryExempt = pm.isIgnoringBatteryOptimizations(reactContext.packageName)
            val notifications = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ContextCompat.checkSelfPermission(
                    reactContext,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED &&
                    NotificationManagerCompat.from(reactContext).areNotificationsEnabled()
            } else {
                NotificationManagerCompat.from(reactContext).areNotificationsEnabled()
            }
            val phoneState = ContextCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.READ_PHONE_STATE
            ) == PackageManager.PERMISSION_GRANTED
            val exactAlarms = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val am = reactContext.getSystemService(Context.ALARM_SERVICE) as AlarmManager
                am.canScheduleExactAlarms()
            } else {
                true
            }

            val revoked = !usageAccess || !overlay
            RuleStore.setPermissionRevoked(reactContext, revoked)

            val result = Arguments.createMap().apply {
                putBoolean("usageAccess", usageAccess)
                putBoolean("overlay", overlay)
                putBoolean("batteryExempt", batteryExempt)
                putBoolean("notifications", notifications)
                putBoolean("phoneState", phoneState)
                putBoolean("exactAlarms", exactAlarms)
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("PERM_STATUS_ERROR", e.message, e)
        }
    }

    @SuppressLint("BatteryLife")
    @ReactMethod
    fun openPermissionSettings(permissionKey: String, promise: Promise) {
        try {
            val intent: Intent = when (permissionKey) {
                "usageAccess" -> Intent(
                    Settings.ACTION_USAGE_ACCESS_SETTINGS,
                    Uri.parse("package:${reactContext.packageName}")
                )
                "overlay" -> Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:${reactContext.packageName}")
                )
                "batteryExempt" -> Intent(
                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:${reactContext.packageName}")
                )
                "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                    putExtra(Settings.EXTRA_APP_PACKAGE, reactContext.packageName)
                }
                "exactAlarms" -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                        Intent(
                            Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                            Uri.parse("package:${reactContext.packageName}")
                        )
                    } else {
                        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                            data = Uri.parse("package:${reactContext.packageName}")
                        }
                    }
                }
                else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                }
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try {
                reactContext.startActivity(intent)
            } catch (_: Exception) {
                if (permissionKey == "usageAccess") {
                    val fallback = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    reactContext.startActivity(fallback)
                } else {
                    throw Exception("Unable to open settings for $permissionKey")
                }
            }
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("OPEN_SETTINGS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun startBlockerService(promise: Promise) {
        try {
            BlockerService.start(reactContext, BlockerService.ACTION_START)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("START_SERVICE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun stopBlockerService(promise: Promise) {
        try {
            BlockerService.stop(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("STOP_SERVICE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getAppVersion(promise: Promise) {
        try {
            val pInfo = reactContext.packageManager.getPackageInfo(reactContext.packageName, 0)
            val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pInfo.longVersionCode.toInt()
            } else {
                @Suppress("DEPRECATION")
                pInfo.versionCode
            }
            val map = Arguments.createMap().apply {
                putString("versionName", pInfo.versionName ?: "1.0")
                putInt("versionCode", versionCode)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("VERSION_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun copyToClipboard(text: String, promise: Promise) {
        try {
            val cm = reactContext.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Invite Code", text))
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CLIPBOARD_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun configureDeveloperAlert(enabled: Boolean, hour: Int, minute: Int, promise: Promise) {
        try {
            DeveloperAlertHelper.configure(reactContext, enabled, hour, minute)
            AlarmScheduler.scheduleDeveloperAlert(reactContext, enabled, hour, minute)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("DEV_ALERT_CONFIG_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun updateDeveloperAlertSummary(pendingCount: Int, summaryText: String, promise: Promise) {
        try {
            DeveloperAlertHelper.updateSummary(reactContext, pendingCount, summaryText)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("DEV_ALERT_SUMMARY_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerDeveloperAlertTest(promise: Promise) {
        try {
            val count = DeveloperAlertHelper.getPendingCount(reactContext)
            val body = DeveloperAlertHelper.getSummaryText(reactContext).ifBlank {
                if (count > 0) {
                    val noun = if (count == 1) "tester has" else "testers have"
                    "$count $noun not used your app today and the day is about to end."
                } else {
                    "All active testers have used your app today!"
                }
            }
            DeveloperAlertHelper.showNotification(
                reactContext,
                title = "End-of-Day Tester Alert",
                body = body
            )
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("DEV_ALERT_TEST_ERROR", e.message, e)
        }
    }

    private fun parseRuleMap(ruleMap: ReadableMap, today: String): ActiveRule {
        return ActiveRule(
            campaignId = ruleMap.getString("campaignId") ?: "",
            appName = ruleMap.getString("appName") ?: "Test App",
            packageName = ruleMap.getString("packageName") ?: "",
            playStoreUrl = if (ruleMap.hasKey("playStoreUrl")) ruleMap.getString("playStoreUrl") ?: "" else "",
            dailyMinutes = if (ruleMap.hasKey("dailyMinutes")) ruleMap.getInt("dailyMinutes") else 2,
            triggerHour = if (ruleMap.hasKey("triggerHour")) ruleMap.getInt("triggerHour") else 20,
            triggerMinute = if (ruleMap.hasKey("triggerMinute")) ruleMap.getInt("triggerMinute") else 0,
            triggerOnFirstUnlock = if (ruleMap.hasKey("triggerOnFirstUnlock")) ruleMap.getBoolean("triggerOnFirstUnlock") else true,
            snoozeMinutes = if (ruleMap.hasKey("snoozeMinutes")) ruleMap.getInt("snoozeMinutes") else 5,
            dailyMission = if (ruleMap.hasKey("dailyMission")) ruleMap.getString("dailyMission") ?: "" else "",
            enabled = if (ruleMap.hasKey("enabled")) ruleMap.getBoolean("enabled") else false,
            startDate = if (ruleMap.hasKey("startDate")) ruleMap.getString("startDate") ?: today else today,
            endDate = if (ruleMap.hasKey("endDate")) ruleMap.getString("endDate") ?: today else today
        )
    }

    companion object {
        const val EVENT_RULE_STATES_CHANGED = "TestSyncRuleStatesChanged"
        private var activeContextRef: WeakReference<ReactApplicationContext>? = null

        fun notifyRuleStatesChanged(snapshots: List<DailySnapshot>) {
            val ctx = activeContextRef?.get() ?: return
            runCatching {
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(EVENT_RULE_STATES_CHANGED, snapshotsToArray(snapshots))
            }
        }

        private fun snapshotsToArray(snapshots: List<DailySnapshot>): WritableArray {
            val arr = Arguments.createArray()
            snapshots.forEach { arr.pushMap(snapshotToMap(it)) }
            return arr
        }

        private fun snapshotToMap(snapshot: DailySnapshot): WritableMap {
            return Arguments.createMap().apply {
                putString("campaignId", snapshot.campaignId)
                putString("appName", snapshot.appName)
                putString("packageName", snapshot.packageName)
                putString("dateKey", snapshot.dateKey)
                putString("state", snapshot.state.name)
                putBoolean("targetInstalled", snapshot.targetInstalled)
                putBoolean("skipUsedToday", snapshot.skipUsedToday)
                putBoolean("urgentPauseUsedToday", snapshot.urgentPauseUsedToday)
                putString("urgentPauseReason", snapshot.urgentPauseReason)
                putDouble("snoozeUntilMs", snapshot.snoozeUntilMs.toDouble())
                putDouble("usedMs", snapshot.usedMs.toDouble())
                putDouble("targetMs", snapshot.targetMs.toDouble())
                putDouble("triggeredAtMs", snapshot.triggeredAtMs.toDouble())
                putDouble("completedAtMs", snapshot.completedAtMs.toDouble())
                putBoolean("permissionRevoked", snapshot.permissionRevoked)
            }
        }
    }
}
