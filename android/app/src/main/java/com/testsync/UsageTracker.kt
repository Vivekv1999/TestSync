package com.testsync

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import java.util.Calendar

object UsageTracker {

    fun hasUsageStatsPermission(context: Context): Boolean {
        val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        } else {
            @Suppress("DEPRECATION")
            appOps.checkOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    /**
     * Computes foreground time (in ms) for [targetPackage] since local midnight today.
     * Uses UsageEvents so it stays accurate even when the user is currently inside the app.
     */
    fun getTodayForegroundMs(context: Context, targetPackage: String): Long {
        if (!hasUsageStatsPermission(context) || targetPackage.isBlank()) return 0L

        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 0)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        val startOfDay = cal.timeInMillis
        val now = System.currentTimeMillis()
        if (now <= startOfDay) return 0L

        val events = usm.queryEvents(startOfDay, now) ?: return 0L
        val event = UsageEvents.Event()

        var totalMs = 0L
        var activeStartMs: Long? = null

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.packageName != targetPackage) continue

            val type = event.eventType
            val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                type == UsageEvents.Event.ACTIVITY_RESUMED
            } else {
                @Suppress("DEPRECATION")
                type == UsageEvents.Event.MOVE_TO_FOREGROUND
            }

            val isPaused = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                type == UsageEvents.Event.ACTIVITY_PAUSED || type == UsageEvents.Event.ACTIVITY_STOPPED
            } else {
                @Suppress("DEPRECATION")
                type == UsageEvents.Event.MOVE_TO_BACKGROUND
            }

            if (isResumed) {
                if (activeStartMs == null) {
                    activeStartMs = event.timeStamp
                }
            } else if (isPaused) {
                val started = activeStartMs
                if (started != null && event.timeStamp > started) {
                    totalMs += (event.timeStamp - started)
                }
                activeStartMs = null
            }
        }

        // If the target app is currently open in the foreground, count elapsed time up to now
        val ongoingStart = activeStartMs
        if (ongoingStart != null && now > ongoingStart) {
            totalMs += (now - ongoingStart)
        }

        return totalMs
    }

    /**
     * Returns the package name most recently moved to the foreground, or null if unavailable.
     */
    fun getCurrentForegroundPackage(context: Context): String? {
        if (!hasUsageStatsPermission(context)) return null

        val usm = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val now = System.currentTimeMillis()
        val events = usm.queryEvents(now - 3_600_000L, now)
        val event = UsageEvents.Event()

        var latestPkg: String? = null
        var latestTime = 0L

        if (events != null) {
            while (events.hasNextEvent()) {
                events.getNextEvent(event)
                val isResumed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    event.eventType == UsageEvents.Event.ACTIVITY_RESUMED
                } else {
                    @Suppress("DEPRECATION")
                    event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND
                }
                if (isResumed && event.timeStamp >= latestTime && !event.packageName.isNullOrBlank()) {
                    latestTime = event.timeStamp
                    latestPkg = event.packageName
                }
            }
        }

        if (latestPkg != null) return latestPkg

        // Fallback to recent usage stats bucket
        val stats = usm.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 3_600_000L, now)
        return stats?.maxByOrNull { it.lastTimeUsed }?.packageName
    }

    fun isPackageInstalled(context: Context, packageName: String): Boolean {
        return try {
            context.packageManager.getLaunchIntentForPackage(packageName) != null
        } catch (_: Exception) {
            false
        }
    }

    fun launchApp(context: Context, packageName: String, fallbackUrl: String = ""): Boolean {
        val pm = context.packageManager
        val launchIntent = pm.getLaunchIntentForPackage(packageName)
        if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
            context.startActivity(launchIntent)
            return true
        }
        val marketUrl = fallbackUrl.ifBlank { "https://play.google.com/store/apps/details?id=$packageName" }
        return try {
            val viewIntent = Intent(Intent.ACTION_VIEW, Uri.parse(marketUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(viewIntent)
            true
        } catch (_: Exception) {
            false
        }
    }
}
