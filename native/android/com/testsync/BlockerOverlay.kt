package com.testsync

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

/**
 * Lightweight native WindowManager overlay that renders instantly even if the
 * React Native JS engine is not running in the background.
 */
class BlockerOverlay(
    private val context: Context,
    private val onSkipClicked: () -> Unit,
    private val onOpenTargetClicked: () -> Unit,
    private val onOpenSelfClicked: () -> Unit
) {
    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    private val mainHandler = Handler(Looper.getMainLooper())

    private var rootView: View? = null
    private var badgeView: TextView? = null
    private var titleView: TextView? = null
    private var subtitleView: TextView? = null
    private var missionView: TextView? = null
    private var progressBar: ProgressBar? = null
    private var progressLabel: TextView? = null
    private var skipButton: Button? = null
    private var openTargetButton: Button? = null

    val isShowing: Boolean
        get() = rootView?.isAttachedToWindow == true

    fun showOrUpdate(rule: ActiveRule, snapshot: DailySnapshot, blockedPackage: String?) {
        if (!Settings.canDrawOverlays(context)) return

        mainHandler.post {
            if (rootView == null) {
                buildView()
            }
            bindData(rule, snapshot, blockedPackage)
            attachIfNeeded()
        }
    }

    fun hide() {
        mainHandler.post {
            val view = rootView ?: return@post
            if (view.isAttachedToWindow) {
                runCatching { windowManager.removeView(view) }
            }
        }
    }

    fun destroy() {
        mainHandler.post {
            val view = rootView
            if (view != null && view.isAttachedToWindow) {
                runCatching { windowManager.removeView(view) }
            }
            rootView = null
        }
    }

    private fun attachIfNeeded() {
        val view = rootView ?: return
        if (view.isAttachedToWindow) return

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            type,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.CENTER
        }

        runCatching { windowManager.addView(view, params) }
    }

    private fun bindData(rule: ActiveRule, snapshot: DailySnapshot, blockedPackage: String?) {
        val isStrict = snapshot.state == DailyRuleState.STRICT_LOCK
        val badge = badgeView ?: return
        badge.text = if (isStrict) "STRICT LOCK ACTIVE" else "DAILY TEST CHECK-IN"
        badge.background = roundedRect(
            color = if (isStrict) Color.parseColor("#E11D48") else Color.parseColor("#D97706"),
            radiusDp = 20
        )

        titleView?.text = "Test ${rule.appName}"
        subtitleView?.text = if (isStrict) {
            val extra = if (!blockedPackage.isNullOrBlank() && blockedPackage != context.packageName) {
                " ($blockedPackage paused)"
            } else {
                ""
            }
            "Your 5-minute skip ended. Complete today's test time to unlock other apps$extra."
        } else {
            "Open the test app for ${rule.dailyMinutes} min today, or use your 1-time ${rule.snoozeMinutes}-min skip."
        }

        val missionText = rule.dailyMission.trim()
        if (missionText.isNotEmpty()) {
            missionView?.visibility = View.VISIBLE
            missionView?.text = "Today's task: $missionText"
        } else {
            missionView?.visibility = View.GONE
        }

        val targetMs = rule.dailyTargetMs.coerceAtLeast(1L)
        val usedMs = snapshot.usedMs.coerceAtLeast(0L)
        val percent = ((usedMs * 100L) / targetMs).toInt().coerceIn(0, 100)
        progressBar?.progress = percent
        progressLabel?.text = "${formatDuration(usedMs)} / ${formatDuration(targetMs)} completed"

        openTargetButton?.text = "Open ${rule.appName}"

        // Manual 1-time skip button: shown ONLY before skip is used today
        val canSkip = !isStrict && !snapshot.skipUsedToday
        skipButton?.visibility = if (canSkip) View.VISIBLE else View.GONE
        skipButton?.text = "Skip once (${rule.snoozeMinutes} min)"
    }

    private fun buildView() {
        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#F00B1120"))
            setPadding(dp(24), dp(40), dp(24), dp(32))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedRect(Color.parseColor("#162033"), 20, Color.parseColor("#2A3A57"), 1)
            setPadding(dp(24), dp(26), dp(24), dp(24))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val badge = TextView(context).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(6), dp(12), dp(6))
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }
        badgeView = badge

        val title = TextView(context).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
            typeface = Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(8)
            }
        }
        titleView = title

        val subtitle = TextView(context).apply {
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setLineSpacing(dp(2).toFloat(), 1f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(14)
            }
        }
        subtitleView = subtitle

        val mission = TextView(context).apply {
            setTextColor(Color.parseColor("#A5B4FC"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            background = roundedRect(Color.parseColor("#1E293B"), 10, Color.parseColor("#334155"), 1)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }
        missionView = mission

        val progress = ProgressBar(context, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(10)
            ).apply {
                bottomMargin = dp(6)
            }
        }
        progressBar = progress

        val pLabel = TextView(context).apply {
            setTextColor(Color.parseColor("#94A3B8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(20)
            }
        }
        progressLabel = pLabel

        val openBtn = Button(context).apply {
            setTextColor(Color.WHITE)
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            background = roundedRect(Color.parseColor("#4F46E5"), 12)
            setPadding(dp(16), dp(14), dp(16), dp(14))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10)
            }
            setOnClickListener { onOpenTargetClicked() }
        }
        openTargetButton = openBtn

        val skipBtn = Button(context).apply {
            setTextColor(Color.parseColor("#FDE68A"))
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            background = roundedRect(Color.parseColor("#292524"), 12, Color.parseColor("#D97706"), 1)
            setPadding(dp(16), dp(12), dp(16), dp(12))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
            setOnClickListener { onSkipClicked() }
        }
        skipButton = skipBtn

        val allowedRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(12)
            }
        }

        allowedRow.addView(makeSmallAction("Phone") {
            hide()
            WhitelistHelper.openDialer(context)
        })
        allowedRow.addView(makeSpacer(dp(8)))
        allowedRow.addView(makeSmallAction("Messages") {
            hide()
            WhitelistHelper.openMessages(context)
        })
        allowedRow.addView(makeSpacer(dp(8)))
        allowedRow.addView(makeSmallAction("Test Sync") {
            hide()
            onOpenSelfClicked()
        })

        val footer = TextView(context).apply {
            text = "Calls, SMS, emergency & Settings are always allowed.\nOpen Test Sync to send feedback or leave this campaign."
            setTextColor(Color.parseColor("#64748B"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            gravity = Gravity.CENTER
        }

        card.addView(badge)
        card.addView(title)
        card.addView(subtitle)
        card.addView(mission)
        card.addView(progress)
        card.addView(pLabel)
        card.addView(openBtn)
        card.addView(skipBtn)
        card.addView(allowedRow)
        card.addView(footer)
        container.addView(card)

        rootView = container
    }

    private fun makeSmallAction(label: String, onClick: () -> Unit): Button {
        return Button(context).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.parseColor("#E2E8F0"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            background = roundedRect(Color.parseColor("#1E293B"), 10, Color.parseColor("#334155"), 1)
            setPadding(dp(8), dp(8), dp(8), dp(8))
            layoutParams = LinearLayout.LayoutParams(
                0,
                LinearLayout.LayoutParams.WRAP_CONTENT,
                1f
            )
            setOnClickListener { onClick() }
        }
    }

    private fun makeSpacer(widthPx: Int): View = View(context).apply {
        layoutParams = LinearLayout.LayoutParams(widthPx, 1)
    }

    private fun roundedRect(
        color: Int,
        radiusDp: Int,
        strokeColor: Int? = null,
        strokeDp: Int = 0
    ): GradientDrawable {
        return GradientDrawable().apply {
            shape = GradientDrawable.RECTANGLE
            setColor(color)
            cornerRadius = dp(radiusDp).toFloat()
            if (strokeColor != null && strokeDp > 0) {
                setStroke(dp(strokeDp), strokeColor)
            }
        }
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()

    private fun formatDuration(ms: Long): String {
        val totalSeconds = (ms / 1000L).coerceAtLeast(0L)
        val minutes = totalSeconds / 60L
        val seconds = totalSeconds % 60L
        return String.format("%d:%02d", minutes, seconds)
    }

    companion object {
        fun openSelf(context: Context) {
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            intent?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            if (intent != null) {
                runCatching { context.startActivity(intent) }
            }
        }
    }
}
