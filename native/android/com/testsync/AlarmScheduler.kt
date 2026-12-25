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

    private const val REQ_DAILY_DEADLINE = 4001
    private const val REQ_SNOOZE_EXPIRED = 4002
    private const val REQ_MIDNIGHT_RESET = 4003

    fun scheduleAllForRule(context: Context, rule: ActiveRule) {
        if (!rule.enabled) {
            cancelAll(context)
            return
        }
        scheduleDailyDeadline(context, rule.triggerHour, rule.triggerMinute)
        scheduleMidnightReset(context)

        val snapshot = RuleStore.getSnapshot(context)
        if (snapshot.state == DailyRuleState.SNOOZED && snapshot.snoozeUntilMs > System.currentTimeMillis()) {
            scheduleSnoozeExpiry(context, snapshot.snoozeUntilMs)
        }
    }

    fun scheduleDailyDeadline(context: Context, hour: Int, minute: Int) {
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }
        setAlarm(context, REQ_DAILY_DEADLINE, ACTION_DAILY_DEADLINE, cal.timeInMillis)
    }

    fun scheduleSnoozeExpiry(context: Context, triggerAtMs: Long) {
        setAlarm(context, REQ_SNOOZE_EXPIRED, ACTION_SNOOZE_EXPIRED, triggerAtMs)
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
