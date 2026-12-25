package com.testsync

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.PhoneStateListener
import android.telephony.TelephonyCallback
import android.telephony.TelephonyManager
import androidx.annotation.RequiresApi
import androidx.core.content.ContextCompat

/**
 * Tracks incoming / active calls so the blocker overlay ALWAYS hides during phone calls.
 * Gracefully no-ops if READ_PHONE_STATE permission has not been granted.
 */
class CallStateMonitor(
    private val context: Context,
    private val onCallActiveChanged: (Boolean) -> Unit
) {
    private val telephonyManager =
        context.getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager

    @Volatile
    var isCallActive: Boolean = false
        private set

    private var callbackApi31: Any? = null

    @Suppress("DEPRECATION")
    private var legacyListener: PhoneStateListener? = null

    fun start() {
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_PHONE_STATE
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) return

        // Initial check
        @Suppress("DEPRECATION")
        val initial = runCatching { telephonyManager.callState }.getOrDefault(TelephonyManager.CALL_STATE_IDLE)
        updateState(initial)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            startApi31()
        } else {
            startLegacy()
        }
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private fun startApi31() {
        val cb = object : TelephonyCallback(), TelephonyCallback.CallStateListener {
            override fun onCallStateChanged(state: Int) {
                updateState(state)
            }
        }
        runCatching {
            telephonyManager.registerTelephonyCallback(context.mainExecutor, cb)
            callbackApi31 = cb
        }
    }

    @Suppress("DEPRECATION")
    private fun startLegacy() {
        val listener = object : PhoneStateListener() {
            override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                updateState(state)
            }
        }
        runCatching {
            telephonyManager.listen(listener, PhoneStateListener.LISTEN_CALL_STATE)
            legacyListener = listener
        }
    }

    fun stop() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val cb = callbackApi31 as? TelephonyCallback
            if (cb != null) {
                runCatching { telephonyManager.unregisterTelephonyCallback(cb) }
                callbackApi31 = null
            }
        } else {
            @Suppress("DEPRECATION")
            val listener = legacyListener
            if (listener != null) {
                runCatching { telephonyManager.listen(listener, PhoneStateListener.LISTEN_NONE) }
                legacyListener = null
            }
        }
    }

    private fun updateState(state: Int) {
        val active = state == TelephonyManager.CALL_STATE_RINGING ||
            state == TelephonyManager.CALL_STATE_OFFHOOK
        if (active != isCallActive) {
            isCallActive = active
            onCallActiveChanged(active)
        }
    }
}
