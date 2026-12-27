package com.testsync

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Telephony
import android.telecom.TelecomManager

/**
 * Dynamically whitelists essential apps WITHOUT requesting QUERY_ALL_PACKAGES.
 * Allows calls, SMS, contacts, Settings, Home Launcher, Test Sync, and ALL active target test apps.
 */
object WhitelistHelper {

    private val staticAllowedPackages = setOf(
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
        "com.android.contacts",
        "com.google.android.contacts",
        "com.samsung.android.app.contacts",
        "com.android.mms",
        "com.google.android.apps.messaging",
        "com.samsung.android.messaging",
        "com.android.settings",
        "com.samsung.android.settings",
        "com.android.systemui",
        "com.google.android.permissioncontroller",
        "com.android.permissioncontroller",
        "com.google.android.packageinstaller",
        "com.android.packageinstaller",
        "com.google.android.inputmethod.latin",
        "com.samsung.android.honeyboard",
        "com.google.android.gms",
        "com.google.android.documentsui",
        "com.android.documentsui",
        "com.android.vending"
    )

    fun getAllowedPackages(context: Context, targetPackages: Set<String>): Set<String> {
        val allowed = mutableSetOf<String>()
        allowed.addAll(staticAllowedPackages)
        allowed.add(context.packageName)
        targetPackages.filter { it.isNotBlank() }.forEach { allowed.add(it) }

        runCatching {
            val telecom = context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager
            telecom?.defaultDialerPackage?.let { allowed.add(it) }
        }

        runCatching {
            Telephony.Sms.getDefaultSmsPackage(context)?.let { allowed.add(it) }
        }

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

    fun isCallOrEssentialPackage(pkg: String, context: Context, targetPackages: Set<String>): Boolean {
        if (pkg.isBlank()) return true
        if (pkg in getAllowedPackages(context, targetPackages)) return true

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
