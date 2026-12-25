package com.testsync

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Handles multi-app triggers:
 * - ACTION_USER_PRESENT (first unlock of the day -> triggers all active rules with triggerOnFirstUnlock)
 * - ACTION_DAILY_DEADLINE (triggers due rules & schedules next deadline)
 * - ACTION_SNOOZE_EXPIRED (5-min skip ended -> activates STRICT_LOCK for incomplete rules)
 * - ACTION_MIDNIGHT_RESET (resets daily state & skip flag for the new day)
 * - ACTION_BOOT_COMPLETED (re-arms alarms & restarts service after reboot)
 */
class UnlockAndAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val rules = RuleStore.getActiveRulesToday(context)

        when (action) {
            Intent.ACTION_BOOT_COMPLETED -> {
                if (rules.isNotEmpty()) {
                    RuleStore.ensureTodayInitialized(context)
                    AlarmScheduler.scheduleAllForRules(context, rules)
                    BlockerService.start(context, BlockerService.ACTION_START)
                }
                if (DeveloperAlertHelper.isEnabled(context)) {
                    AlarmScheduler.scheduleDeveloperAlert(
                        context,
                        true,
                        DeveloperAlertHelper.getHour(context),
                        DeveloperAlertHelper.getMinute(context)
                    )
                }
            }

            Intent.ACTION_USER_PRESENT -> {
                val unlockRules = rules.filter { it.triggerOnFirstUnlock }
                if (unlockRules.isEmpty()) return
                RuleStore.ensureTodayInitialized(context)
                if (RuleStore.isFirstUnlockHandledToday(context)) return

                RuleStore.markFirstUnlockHandledToday(context)
                BlockerService.start(context, BlockerService.ACTION_TRIGGER_UNLOCK)
            }

            AlarmScheduler.ACTION_DAILY_DEADLINE -> {
                if (rules.isNotEmpty()) {
                    AlarmScheduler.scheduleNextDeadline(context, rules)
                    BlockerService.start(context, BlockerService.ACTION_TRIGGER_DUE)
                }
            }

            AlarmScheduler.ACTION_SNOOZE_EXPIRED -> {
                if (rules.isNotEmpty()) {
                    BlockerService.start(context, BlockerService.ACTION_SNOOZE_EXPIRED)
                }
            }

            AlarmScheduler.ACTION_MIDNIGHT_RESET -> {
                RuleStore.resetForToday(context)
                val nextRules = RuleStore.getActiveRulesToday(context)
                if (nextRules.isNotEmpty()) {
                    AlarmScheduler.scheduleAllForRules(context, nextRules)
                    BlockerService.start(context, BlockerService.ACTION_START)
                }
            }

            AlarmScheduler.ACTION_DEVELOPER_ALERT -> {
                if (DeveloperAlertHelper.isEnabled(context)) {
                    DeveloperAlertHelper.maybeNotifyOnAlarm(context)
                    AlarmScheduler.scheduleDeveloperAlert(
                        context,
                        true,
                        DeveloperAlertHelper.getHour(context),
                        DeveloperAlertHelper.getMinute(context)
                    )
                }
            }
        }
    }
}
