package com.testsync

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Handles:
 * - ACTION_USER_PRESENT (first phone unlock of the day -> triggers gate screen if enabled)
 * - AlarmScheduler.ACTION_DAILY_DEADLINE (fixed daily time -> triggers gate if not completed)
 * - AlarmScheduler.ACTION_SNOOZE_EXPIRED (5-min skip ended -> activates STRICT_LOCK)
 * - AlarmScheduler.ACTION_MIDNIGHT_RESET (resets daily state & skip flag for the new day)
 * - ACTION_BOOT_COMPLETED (re-arms alarms & restarts service after phone reboot)
 */
class UnlockAndAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        val rule = RuleStore.getRule(context) ?: return

        when (action) {
            Intent.ACTION_BOOT_COMPLETED -> {
                if (rule.enabled) {
                    RuleStore.ensureTodayInitialized(context)
                    AlarmScheduler.scheduleAllForRule(context, rule)
                    BlockerService.start(context, BlockerService.ACTION_START)
                }
            }

            Intent.ACTION_USER_PRESENT -> {
                if (!RuleStore.isRuleActiveToday(rule) || !rule.triggerOnFirstUnlock) return
                RuleStore.ensureTodayInitialized(context)
                if (RuleStore.isFirstUnlockHandledToday(context)) return

                val snap = RuleStore.getSnapshot(context)
                if (snap.state == DailyRuleState.PENDING || snap.state == DailyRuleState.IDLE) {
                    RuleStore.markFirstUnlockHandledToday(context)
                    BlockerService.start(context, BlockerService.ACTION_TRIGGER_NOW)
                }
            }

            AlarmScheduler.ACTION_DAILY_DEADLINE -> {
                if (rule.enabled) {
                    AlarmScheduler.scheduleDailyDeadline(context, rule.triggerHour, rule.triggerMinute)
                }
                if (!RuleStore.isRuleActiveToday(rule)) return
                val snap = RuleStore.getSnapshot(context)
                if (snap.state != DailyRuleState.COMPLETED && snap.state != DailyRuleState.SNOOZED) {
                    BlockerService.start(context, BlockerService.ACTION_TRIGGER_NOW)
                }
            }

            AlarmScheduler.ACTION_SNOOZE_EXPIRED -> {
                if (!RuleStore.isRuleActiveToday(rule)) return
                BlockerService.start(context, BlockerService.ACTION_SNOOZE_EXPIRED)
            }

            AlarmScheduler.ACTION_MIDNIGHT_RESET -> {
                val initialState = if (RuleStore.isRuleActiveToday(rule)) {
                    DailyRuleState.PENDING
                } else {
                    DailyRuleState.IDLE
                }
                RuleStore.resetForToday(context, initialState)
                if (rule.enabled) {
                    AlarmScheduler.scheduleAllForRule(context, rule)
                    BlockerService.start(context, BlockerService.ACTION_START)
                }
            }
        }
    }
}
