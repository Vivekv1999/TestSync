package com.testsync

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object DeveloperAlertHelper {
    private const val PREFS_NAME = "testsync_dev_alert"
    private const val KEY_ENABLED = "enabled"
    private const val KEY_HOUR = "hour"
    private const val KEY_MINUTE = "minute"
    private const val KEY_PENDING_COUNT = "pending_count"
    private const val KEY_SUMMARY_TEXT = "summary_text"
    private const val KEY_LAST_NOTIFIED_DATE = "last_notified_date"

    private const val CHANNEL_ID = "testsync_dev_alerts"
    private const val NOTIF_ID = 5001

    private fun prefs(context: Context) =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun configure(context: Context, enabled: Boolean, hour: Int, minute: Int) {
        prefs(context).edit()
            .putBoolean(KEY_ENABLED, enabled)
            .putInt(KEY_HOUR, hour.coerceIn(0, 23))
            .putInt(KEY_MINUTE, minute.coerceIn(0, 59))
            .apply()
    }

    fun updateSummary(context: Context, pendingCount: Int, summaryText: String) {
        prefs(context).edit()
            .putInt(KEY_PENDING_COUNT, pendingCount.coerceAtLeast(0))
            .putString(KEY_SUMMARY_TEXT, summaryText)
            .apply()
    }

    fun isEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ENABLED, false)

    fun getHour(context: Context): Int =
        prefs(context).getInt(KEY_HOUR, 21)

    fun getMinute(context: Context): Int =
        prefs(context).getInt(KEY_MINUTE, 0)

    fun getPendingCount(context: Context): Int =
        prefs(context).getInt(KEY_PENDING_COUNT, 0)

    fun getSummaryText(context: Context): String =
        prefs(context).getString(KEY_SUMMARY_TEXT, "") ?: ""

    fun wasNotifiedToday(context: Context): Boolean =
        prefs(context).getString(KEY_LAST_NOTIFIED_DATE, "") == todayKey()

    fun markNotifiedToday(context: Context) {
        prefs(context).edit()
            .putString(KEY_LAST_NOTIFIED_DATE, todayKey())
            .apply()
    }

    fun maybeNotifyOnAlarm(context: Context) {
        if (!isEnabled(context)) return
        if (wasNotifiedToday(context)) return
        val count = getPendingCount(context)
        if (count <= 0) return

        val body = getSummaryText(context).ifBlank {
            val noun = if (count == 1) "tester has" else "testers have"
            "$count $noun not used your app today and the day is about to end."
        }
        showNotification(
            context,
            title = "End-of-Day Tester Alert",
            body = body
        )
        markNotifiedToday(context)
    }

    fun showNotification(context: Context, title: String, body: String) {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Developer Tester Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "End-of-day alerts when testers have not used your app"
            }
            nm.createNotificationChannel(channel)
        }

        val launchIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pi = PendingIntent.getActivity(
            context,
            NOTIF_ID,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build()

        try {
            nm.notify(NOTIF_ID, notif)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS not granted
        }
    }
}
