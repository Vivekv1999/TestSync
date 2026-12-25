package com.testsync

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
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
import com.facebook.react.bridge.ReadableMap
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
    fun syncRule(ruleMap: ReadableMap, promise: Promise) {
        try {
            val today = RuleStore.todayKey()
            val rule = ActiveRule(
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

            RuleStore.saveRule(reactContext, rule)

            if (rule.enabled && rule.packageName.isNotBlank()) {
                val usedMs = UsageTracker.getTodayForegroundMs(reactContext, rule.packageName)
                RuleStore.updateUsedMs(reactContext, usedMs)
                if (usedMs >= rule.dailyTargetMs) {
                    RuleStore.setState(reactContext, DailyRuleState.COMPLETED)
                }
                AlarmScheduler.scheduleAllForRule(reactContext, rule)
                BlockerService.start(reactContext, BlockerService.ACTION_START)
            } else {
                AlarmScheduler.cancelAll(reactContext)
                BlockerService.stop(reactContext)
            }

            promise.resolve(snapshotToMap(RuleStore.getSnapshot(reactContext)))
        } catch (e: Exception) {
            promise.reject("SYNC_RULE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun clearRule(promise: Promise) {
        try {
            AlarmScheduler.cancelAll(reactContext)
            BlockerService.stop(reactContext)
            RuleStore.clearRule(reactContext)
            promise.resolve(true)
        } catch (e: Exception) {
            promise.reject("CLEAR_RULE_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun getRuleStatus(promise: Promise) {
        try {
            val rule = RuleStore.getRule(reactContext)
            if (rule != null && rule.packageName.isNotBlank() && UsageTracker.hasUsageStatsPermission(reactContext)) {
                val usedMs = UsageTracker.getTodayForegroundMs(reactContext, rule.packageName)
                RuleStore.updateUsedMs(reactContext, usedMs)
                if (usedMs >= rule.dailyTargetMs) {
                    RuleStore.setState(reactContext, DailyRuleState.COMPLETED)
                }
            }
            val map = snapshotToMap(RuleStore.getSnapshot(reactContext))
            if (rule != null) {
                map.putString("campaignId", rule.campaignId)
                map.putString("packageName", rule.packageName)
                map.putString("appName", rule.appName)
                map.putBoolean("enabled", rule.enabled)
                map.putInt("snoozeMinutes", rule.snoozeMinutes)
            }
            promise.resolve(map)
        } catch (e: Exception) {
            promise.reject("STATUS_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerSkipOnce(promise: Promise) {
        try {
            val granted = RuleStore.consumeSkipOnce(reactContext)
            if (granted) {
                val snap = RuleStore.getSnapshot(reactContext)
                AlarmScheduler.scheduleSnoozeExpiry(reactContext, snap.snoozeUntilMs)
                BlockerService.start(reactContext, BlockerService.ACTION_START)
                notifyRuleStateChanged(snap)
            }
            val result = Arguments.createMap().apply {
                putBoolean("granted", granted)
                putMap("status", snapshotToMap(RuleStore.getSnapshot(reactContext)))
            }
            promise.resolve(result)
        } catch (e: Exception) {
            promise.reject("SKIP_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun triggerRuleNow(promise: Promise) {
        try {
            val rule = RuleStore.getRule(reactContext)
            if (rule == null || !rule.enabled) {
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

    companion object {
        const val EVENT_RULE_STATE_CHANGED = "TestSyncRuleStateChanged"
        private var activeContextRef: WeakReference<ReactApplicationContext>? = null

        fun notifyRuleStateChanged(snapshot: DailySnapshot) {
            val ctx = activeContextRef?.get() ?: return
            runCatching {
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(EVENT_RULE_STATE_CHANGED, snapshotToMap(snapshot))
            }
        }

        private fun snapshotToMap(snapshot: DailySnapshot): WritableMap {
            return Arguments.createMap().apply {
                putString("dateKey", snapshot.dateKey)
                putString("state", snapshot.state.name)
                putBoolean("skipUsedToday", snapshot.skipUsedToday)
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
