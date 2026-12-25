package com.testsync

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

object AlarmScheduler {
    const val ACTION_DAILY_DEADLINE = "com.testsync.ACTION_DAILY_DEADLINE"
    const val ACTION_SNOOZE_EXPIRED = "com.testsync.ACTION_SNOOZE_EXPIRED"
    const val ACTION_MIDNIGHT_RESET = "com.testsync.ACTION_MIDNIGHT_RESET"
    const val ACTION_DEVELOPER_ALERT = "com.testsync.ACTION_DEVELOPER_ALERT"

    private const val REQ_DAILY_DEADLINE = 4001
    private const val REQ_SNOOZE_EXPIRED = 4002
    private const val REQ_MIDNIGHT_RESET = 4003
    private const val REQ_DEVELOPER_ALERT = 4004

    fun scheduleAllForRules(context: Context, rules: List<ActiveRule>) {
        val enabled = rules.filter { it.enabled }
        if (enabled.isEmpty()) {
            cancelAll(context)
            return
        }
        scheduleNextDeadline(context, enabled)
        scheduleMidnightReset(context)

        val snoozeUntil = RuleStore.getSnoozeUntilMs(context)
        if (snoozeUntil > System.currentTimeMillis()) {
            scheduleSnoozeExpiry(context, snoozeUntil)
        }
    }

    fun scheduleNextDeadline(context: Context, rules: List<ActiveRule>) {
        val now = System.currentTimeMillis()
        val nextTrigger = rules
            .filter { it.enabled }
            .map { rule ->
                Calendar.getInstance().apply {
                    set(Calendar.HOUR_OF_DAY, rule.triggerHour.coerceIn(0, 23))
                    set(Calendar.MINUTE, rule.triggerMinute.coerceIn(0, 59))
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                    if (timeInMillis <= now) {
                        add(Calendar.DAY_OF_YEAR, 1)
                    }
                }.timeInMillis
            }
            .minOrNull() ?: return

        setAlarm(context, REQ_DAILY_DEADLINE, ACTION_DAILY_DEADLINE, nextTrigger)
    }

    fun scheduleSnoozeExpiry(context: Context, triggerAtMs: Long) {
        setAlarm(context, REQ_SNOOZE_EXPIRED, ACTION_SNOOZE_EXPIRED, triggerAtMs)
    }

    fun scheduleDeveloperAlert(context: Context, enabled: Boolean, hour: Int, minute: Int) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        if (!enabled) {
            am.cancel(pendingIntent(context, REQ_DEVELOPER_ALERT, ACTION_DEVELOPER_ALERT))
            return
        }
        val now = System.currentTimeMillis()
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= now) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }
        setAlarm(context, REQ_DEVELOPER_ALERT, ACTION_DEVELOPER_ALERT, cal.timeInMillis)
    }

    fun scheduleMidnightReset(context: Context) {
        val cal = Calendar.getInstance().apply {
            add(Calendar.DAY_OF_YEAR, 1)
            set(Calendar.HOUR_OF_DAY, 0)
            set(Calendar.MINUTE, 1)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
        }
        setAlarm(context, REQ_MIDNIGHT_RESET, ACTION_MIDNIGHT_RESET, cal.timeInMillis)
    }

    fun cancelSnooze(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.cancel(pendingIntent(context, REQ_SNOOZE_EXPIRED, ACTION_SNOOZE_EXPIRED))
    }

    fun cancelAll(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.cancel(pendingIntent(context, REQ_DAILY_DEADLINE, ACTION_DAILY_DEADLINE))
        am.cancel(pendingIntent(context, REQ_SNOOZE_EXPIRED, ACTION_SNOOZE_EXPIRED))
        am.cancel(pendingIntent(context, REQ_MIDNIGHT_RESET, ACTION_MIDNIGHT_RESET))
    }

    private fun setAlarm(context: Context, reqCode: Int, action: String, triggerAtMs: Long) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = pendingIntent(context, reqCode, action)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
                }
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
            }
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
        }
    }

    private fun pendingIntent(context: Context, reqCode: Int, action: String): PendingIntent {
        val intent = Intent(context, UnlockAndAlarmReceiver::class.java).apply {
            this.action = action
        }
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getBroadcast(context, reqCode, intent, flags)
    }
}
