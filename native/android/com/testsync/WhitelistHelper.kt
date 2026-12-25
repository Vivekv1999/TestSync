package com.testsync

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Telephony
import android.telecom.TelecomManager

/**
 * Dynamically whitelists essential apps WITHOUT requesting QUERY_ALL_PACKAGES.
 * Always allows:
 * - Phone / Dialer / InCallUI / Telecom / Emergency calling
 * - Default SMS / Messages & Contacts
 * - Android Settings (recommended for safety & Play policy compliance)
 * - Home Launcher (so users can always answer calls or access essentials; blocker fires on other apps)
 * - This Test Sync app itself + the active target app being tested
 */
object WhitelistHelper {

    private val staticAllowedPackages = setOf(
        // Telecom, dialer, emergency & in-call UIs
        "com.android.server.telecom",
        "com.android.phone",
        "com.android.incallui",
        "com.android.dialer",
        "com.google.android.dialer",
        "com.samsung.android.incallui",
        "com.samsung.android.dialer",
        "com.miui.securitycenter",
        "com.android.emergency",
        "com.google.android.apps.safetyhub",
        "com.oneplus.dialer",
        "com.oplus.dialer",
        "com.coloros.phonemanager",
        "com.vivo.dialer",

        // SMS & Contacts
        "com.android.contacts",
        "com.google.android.contacts",
        "com.samsung.android.app.contacts",
        "com.android.mms",
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",

        // Settings & System UI (allows safe permission management & status bar)
        "com.android.settings",
        "com.samsung.android.settings",
        "com.android.systemui",
        "com.google.android.permissioncontroller",
        "com.android.permissioncontroller",
        "com.google.android.packageinstaller",
        "com.android.packageinstaller",

        // Keyboard / Input methods (never interrupt typing inside allowed apps)
        "com.google.android.inputmethod.latin",
        "com.samsung.android.honeyboard"
    )

    fun getAllowedPackages(context: Context, targetPackage: String): Set<String> {
        val allowed = mutableSetOf<String>()
        allowed.addAll(staticAllowedPackages)
        allowed.add(context.packageName)
        if (targetPackage.isNotBlank()) {
            allowed.add(targetPackage)
        }

        // Dynamic default dialer
        runCatching {
            val telecom = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            telecom?.defaultDialerPackage?.let { allowed.add(it) }
        }

        // Dynamic default SMS app
        runCatching {
            Telephony.Sms.getDefaultSmsPackage(context)?.let { allowed.add(it) }
        }

        // Dynamic home launcher(s)
        runCatching {
            val homeIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
            val resolved = context.packageManager.queryIntentActivities(
                homeIntent,
                PackageManager.MATCH_DEFAULT_ONLY
            )
            resolved.forEach { info ->
                info.activityInfo?.packageName?.let { allowed.add(it) }
            }
        }

        return allowed
    }

    fun isCallOrEssentialPackage(pkg: String, context: Context, targetPackage: String): Boolean {
        if (pkg.isBlank()) return true
        if (pkg in getAllowedPackages(context, targetPackage)) return true

        // Broad safe fallback for OEM dialer / incall / telecom packages
        val lower = pkg.lowercase()
        return lower.contains("incallui") ||
            lower.contains("dialer") ||
            lower.contains("telecom") ||
            lower.contains("emergency")
    }

    fun openDialer(context: Context) {
        val intent = Intent(Intent.ACTION_DIAL).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { context.startActivity(intent) }
    }

    fun openMessages(context: Context) {
        val smsPkg = runCatching { Telephony.Sms.getDefaultSmsPackage(context) }.getOrNull()
        val intent = if (!smsPkg.isNullOrBlank()) {
            context.packageManager.getLaunchIntentForPackage(smsPkg)
        } else {
            Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MESSAGING)
        }
        intent?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { if (intent != null) context.startActivity(intent) }
    }
}
