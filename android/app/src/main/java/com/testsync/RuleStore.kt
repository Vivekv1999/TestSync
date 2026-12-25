package com.testsync

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class DailyRuleState {
    IDLE,        // No active campaign rule
    PENDING,     // Rule active today, not yet triggered
    TRIGGERED,   // First unlock or deadline fired; user sees gate + 1-time 5-min skip button
    SNOOZED,     // User tapped 1-time 5-min skip; countdown running
    STRICT_LOCK, // Snooze expired and usage < target; blocking non-whitelisted apps
    COMPLETED    // Target usage reached for today
}

data class ActiveRule(
    val campaignId: String,
    val appName: String,
    val packageName: String,
    val playStoreUrl: String,
    val dailyMinutes: Int,
    val triggerHour: Int,
    val triggerMinute: Int,
    val triggerOnFirstUnlock: Boolean,
    val snoozeMinutes: Int,
    val dailyMission: String,
    val enabled: Boolean,
    val startDate: String, // yyyy-MM-dd
    val endDate: String    // yyyy-MM-dd
) {
    val dailyTargetMs: Long get() = dailyMinutes.coerceAtLeast(1) * 60_000L
    val snoozeDurationMs: Long get() = snoozeMinutes.coerceIn(1, 30) * 60_000L
}

data class DailySnapshot(
    val campaignId: String,
    val appName: String,
    val packageName: String,
    val dateKey: String,
    val state: DailyRuleState,
    val targetInstalled: Boolean,
    val skipUsedToday: Boolean,
    val urgentPauseUsedToday: Boolean,
    val urgentPauseReason: String,
    val snoozeUntilMs: Long,
    val usedMs: Long,
    val targetMs: Long,
    val triggeredAtMs: Long,
    val completedAtMs: Long,
    val permissionRevoked: Boolean
)

/**
 * Multi-campaign offline-first SharedPreferences store.
 * Supports 1 tester joining N apps from one or multiple developers simultaneously.
 */
object RuleStore {
    private const val PREFS_NAME = "testsync_rule_store"

    private const val KEY_RULES_JSON = "rules_json"
    private const val KEY_STATES_JSON = "campaign_states_json"
    private const val KEY_DATE = "daily_date"
    private const val KEY_SKIP_USED = "skip_used_today"
    private const val KEY_URGENT_USED = "urgent_pause_used_today"
    private const val KEY_URGENT_REASON = "urgent_pause_reason"
    private const val KEY_SNOOZE_UNTIL = "snooze_until_ms"
    private const val KEY_PERM_REVOKED = "permission_revoked"
    private const val KEY_FIRST_UNLOCK_HANDLED = "first_unlock_handled"

    private fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun todayKey(): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    fun saveRules(context: Context, rules: List<ActiveRule>) {
        val arr = JSONArray()
        rules.forEach { r ->
            if (r.campaignId.isNotBlank() && r.packageName.isNotBlank()) {
                arr.put(JSONObject().apply {
                    put("campaignId", r.campaignId)
                    put("appName", r.appName)
                    put("packageName", r.packageName.trim())
                    put("playStoreUrl", r.playStoreUrl.trim())
                    put("dailyMinutes", r.dailyMinutes.coerceAtLeast(1))
                    put("triggerHour", r.triggerHour.coerceIn(0, 23))
                    put("triggerMinute", r.triggerMinute.coerceIn(0, 59))
                    put("triggerOnFirstUnlock", r.triggerOnFirstUnlock)
                    put("snoozeMinutes", r.snoozeMinutes.coerceIn(1, 30))
                    put("dailyMission", r.dailyMission)
                    put("enabled", r.enabled)
                    put("startDate", r.startDate)
                    put("endDate", r.endDate)
                })
            }
        }
        prefs(context).edit().putString(KEY_RULES_JSON, arr.toString()).apply()
        ensureTodayInitialized(context)
    }

    fun clearRules(context: Context) {
        prefs(context).edit()
            .putString(KEY_RULES_JSON, "[]")
            .putString(KEY_STATES_JSON, "{}")
            .apply()
        resetForToday(context)
    }

    fun getRules(context: Context): List<ActiveRule> {
        val raw = prefs(context).getString(KEY_RULES_JSON, "[]") ?: "[]"
        val out = mutableListOf<ActiveRule>()
        runCatching {
            val arr = JSONArray(raw)
            val today = todayKey()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                val cid = o.optString("campaignId", "")
                val pkg = o.optString("packageName", "")
                if (cid.isBlank() || pkg.isBlank()) continue
                out.add(
                    ActiveRule(
                        campaignId = cid,
                        appName = o.optString("appName", pkg),
                        packageName = pkg,
                        playStoreUrl = o.optString("playStoreUrl", ""),
                        dailyMinutes = o.optInt("dailyMinutes", 2),
                        triggerHour = o.optInt("triggerHour", 20),
                        triggerMinute = o.optInt("triggerMinute", 0),
                        triggerOnFirstUnlock = o.optBoolean("triggerOnFirstUnlock", true),
                        snoozeMinutes = o.optInt("snoozeMinutes", 5),
                        dailyMission = o.optString("dailyMission", ""),
                        enabled = o.optBoolean("enabled", false),
                        startDate = o.optString("startDate", today),
                        endDate = o.optString("endDate", today)
                    )
                )
            }
        }
        return out
    }

    fun isRuleActiveToday(rule: ActiveRule?): Boolean {
        if (rule == null || !rule.enabled) return false
        val today = todayKey()
        return today >= rule.startDate && today <= rule.endDate
    }

    fun getActiveRulesToday(context: Context): List<ActiveRule> =
        getRules(context).filter { isRuleActiveToday(it) }

    fun ensureTodayInitialized(context: Context) {
        val p = prefs(context)
        val today = todayKey()
        if (p.getString(KEY_DATE, null) != today) {
            resetForToday(context)
        }
    }

    fun resetForToday(context: Context) {
        prefs(context).edit()
            .putString(KEY_DATE, todayKey())
            .putString(KEY_STATES_JSON, "{}")
            .putBoolean(KEY_SKIP_USED, false)
            .putBoolean(KEY_URGENT_USED, false)
            .putString(KEY_URGENT_REASON, "")
            .putLong(KEY_SNOOZE_UNTIL, 0L)
            .putBoolean(KEY_FIRST_UNLOCK_HANDLED, false)
            .apply()
    }

    private fun readStatesObj(context: Context): JSONObject {
        ensureTodayInitialized(context)
        val raw = prefs(context).getString(KEY_STATES_JSON, "{}") ?: "{}"
        return runCatching { JSONObject(raw) }.getOrElse { JSONObject() }
    }

    private fun writeStatesObj(context: Context, obj: JSONObject) {
        prefs(context).edit().putString(KEY_STATES_JSON, obj.toString()).apply()
    }

    fun getSnapshot(context: Context, rule: ActiveRule): DailySnapshot {
        ensureTodayInitialized(context)
        val p = prefs(context)
        val states = readStatesObj(context)
        val entry = states.optJSONObject(rule.campaignId)
        val defaultState = if (isRuleActiveToday(rule)) DailyRuleState.PENDING else DailyRuleState.IDLE
        val state = runCatching {
            DailyRuleState.valueOf(entry?.optString("state", defaultState.name) ?: defaultState.name)
        }.getOrDefault(defaultState)

        return DailySnapshot(
            campaignId = rule.campaignId,
            appName = rule.appName,
            packageName = rule.packageName,
            dateKey = p.getString(KEY_DATE, todayKey()) ?: todayKey(),
            state = state,
            targetInstalled = UsageTracker.isPackageInstalled(context, rule.packageName),
            skipUsedToday = p.getBoolean(KEY_SKIP_USED, false),
            urgentPauseUsedToday = p.getBoolean(KEY_URGENT_USED, false),
            urgentPauseReason = p.getString(KEY_URGENT_REASON, "") ?: "",
            snoozeUntilMs = p.getLong(KEY_SNOOZE_UNTIL, 0L),
            usedMs = entry?.optLong("usedMs", 0L) ?: 0L,
            targetMs = rule.dailyTargetMs,
            triggeredAtMs = entry?.optLong("triggeredAtMs", 0L) ?: 0L,
            completedAtMs = entry?.optLong("completedAtMs", 0L) ?: 0L,
            permissionRevoked = p.getBoolean(KEY_PERM_REVOKED, false)
        )
    }

    fun getAllSnapshots(context: Context): List<DailySnapshot> =
        getRules(context).map { getSnapshot(context, it) }

    fun setState(context: Context, campaignId: String, state: DailyRuleState) {
        val states = readStatesObj(context)
        val entry = states.optJSONObject(campaignId) ?: JSONObject()
        val now = System.currentTimeMillis()
        entry.put("state", state.name)
        if (state == DailyRuleState.TRIGGERED && entry.optLong("triggeredAtMs", 0L) == 0L) {
            entry.put("triggeredAtMs", now)
        }
        if (state == DailyRuleState.COMPLETED) {
            entry.put("completedAtMs", now)
        }
        states.put(campaignId, entry)
        writeStatesObj(context, states)
    }

    fun updateUsedMs(context: Context, campaignId: String, usedMs: Long) {
        val states = readStatesObj(context)
        val entry = states.optJSONObject(campaignId) ?: JSONObject()
        entry.put("usedMs", usedMs.coerceAtLeast(0L))
        states.put(campaignId, entry)
        writeStatesObj(context, states)
    }

    /**
     * Grants the single daily 5-minute skip across all currently triggered rules.
     */
    fun consumeSkipOnce(context: Context): Boolean {
        ensureTodayInitialized(context)
        val p = prefs(context)
        if (p.getBoolean(KEY_SKIP_USED, false)) return false

        val active = getActiveRulesToday(context)
        if (active.isEmpty()) return false
        val snoozeMins = active.first().snoozeMinutes.coerceIn(1, 30)
        val snoozeUntil = System.currentTimeMillis() + snoozeMins * 60_000L

        p.edit()
            .putBoolean(KEY_SKIP_USED, true)
            .putLong(KEY_SNOOZE_UNTIL, snoozeUntil)
            .apply()

        val states = readStatesObj(context)
        active.forEach { r ->
            val entry = states.optJSONObject(r.campaignId) ?: JSONObject()
            val cur = runCatching {
                DailyRuleState.valueOf(entry.optString("state", "PENDING"))
            }.getOrDefault(DailyRuleState.PENDING)
            if (cur == DailyRuleState.TRIGGERED) {
                entry.put("state", DailyRuleState.SNOOZED.name)
                states.put(r.campaignId, entry)
            }
        }
        writeStatesObj(context, states)
        return true
    }

    /**
     * Grants a single 30-minute urgent pause per day with a logged reason.
     */
    fun consumeUrgentPause(context: Context, reason: String): Boolean {
        ensureTodayInitialized(context)
        val p = prefs(context)
        if (p.getBoolean(KEY_URGENT_USED, false)) return false

        val active = getActiveRulesToday(context)
        if (active.isEmpty()) return false
        val pauseUntil = System.currentTimeMillis() + 30 * 60_000L

        p.edit()
            .putBoolean(KEY_URGENT_USED, true)
            .putString(KEY_URGENT_REASON, reason.ifBlank { "Urgent Work" })
            .putLong(KEY_SNOOZE_UNTIL, pauseUntil)
            .apply()

        val states = readStatesObj(context)
        active.forEach { r ->
            val entry = states.optJSONObject(r.campaignId) ?: JSONObject()
            val cur = runCatching {
                DailyRuleState.valueOf(entry.optString("state", "PENDING"))
            }.getOrDefault(DailyRuleState.PENDING)
            if (cur == DailyRuleState.TRIGGERED || cur == DailyRuleState.STRICT_LOCK) {
                entry.put("state", DailyRuleState.SNOOZED.name)
                states.put(r.campaignId, entry)
            }
        }
        writeStatesObj(context, states)
        return true
    }

    fun isSkipUsedToday(context: Context): Boolean {
        ensureTodayInitialized(context)
        return prefs(context).getBoolean(KEY_SKIP_USED, false)
    }

    fun getSnoozeUntilMs(context: Context): Long {
        ensureTodayInitialized(context)
        return prefs(context).getLong(KEY_SNOOZE_UNTIL, 0L)
    }

    fun clearSnoozeTimer(context: Context) {
        prefs(context).edit().putLong(KEY_SNOOZE_UNTIL, 0L).apply()
    }

    fun setPermissionRevoked(context: Context, revoked: Boolean) {
        prefs(context).edit().putBoolean(KEY_PERM_REVOKED, revoked).apply()
    }

    fun isFirstUnlockHandledToday(context: Context): Boolean {
        ensureTodayInitialized(context)
        return prefs(context).getBoolean(KEY_FIRST_UNLOCK_HANDLED, false)
    }

    fun markFirstUnlockHandledToday(context: Context) {
        ensureTodayInitialized(context)
        prefs(context).edit().putBoolean(KEY_FIRST_UNLOCK_HANDLED, true).apply()
    }
}
