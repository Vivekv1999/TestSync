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
 * Lightweight native WindowManager overlay supporting 1 or multiple beta apps at once.
 */
class BlockerOverlay(
    private val context: Context,
    private val onSkipClicked: () -> Unit,
    private val onUrgentPauseClicked: (String) -> Unit,
    private val onOpenTargetClicked: (ActiveRule) -> Unit,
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
    private var urgentButton: Button? = null
    private var urgentReasonRow: LinearLayout? = null
    private var openTargetButton: Button? = null

    private var currentPrimaryRule: ActiveRule? = null

    fun showOrUpdate(
        primaryRule: ActiveRule,
        primarySnapshot: DailySnapshot,
        totalActiveCount: Int,
        completedCount: Int,
        remainingAppNames: List<String>,
        blockedPackage: String?
    ) {
        if (!Settings.canDrawOverlays(context)) return
        currentPrimaryRule = primaryRule

        mainHandler.post {
            if (rootView == null) {
                buildView()
            }
            bindData(
                primaryRule,
                primarySnapshot,
                totalActiveCount,
                completedCount,
                remainingAppNames,
                blockedPackage
            )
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

    private fun bindData(
        rule: ActiveRule,
        snapshot: DailySnapshot,
        totalActiveCount: Int,
        completedCount: Int,
        remainingAppNames: List<String>,
        blockedPackage: String?
    ) {
        val isStrict = snapshot.state == DailyRuleState.STRICT_LOCK
        val badge = badgeView ?: return
        badge.text = if (isStrict) "STRICT LOCK ACTIVE" else "DAILY TEST CHECK-IN"
        badge.background = roundedRect(
            color = if (isStrict) Color.parseColor("#DC2626") else Color.parseColor("#D97706"),
            radiusDp = 20
        )

        val multiCount = totalActiveCount > 1
        titleView?.text = if (multiCount) {
            "$completedCount of $totalActiveCount Apps Done"
        } else {
            "Test ${rule.appName}"
        }

        val pausedNote = if (isStrict && !blockedPackage.isNullOrBlank() && blockedPackage != context.packageName) {
            " ($blockedPackage paused)"
        } else {
            ""
        }

        subtitleView?.text = if (multiCount) {
            val remainingList = remainingAppNames.joinToString(", ")
            if (isStrict) {
                "Your 5-minute skip ended$pausedNote. Test any remaining app first: $remainingList."
            } else {
                "Complete today's test on: $remainingList (you can open them in any order)."
            }
        } else if (isStrict) {
            "Your 5-minute skip ended$pausedNote. Finish today's test time on ${rule.appName} to unlock other apps."
        } else {
            "Use ${rule.appName} for ${rule.dailyMinutes} min today, or use your 1-time ${rule.snoozeMinutes}-min skip."
        }

        val missionText = rule.dailyMission.trim()
        if (missionText.isNotEmpty()) {
            missionView?.visibility = View.VISIBLE
            missionView?.text = "${rule.appName} task: $missionText"
        } else {
            missionView?.visibility = View.GONE
        }

        val targetMs = rule.dailyTargetMs.coerceAtLeast(1L)
        val usedMs = snapshot.usedMs.coerceAtLeast(0L)
        val percent = ((usedMs * 100L) / targetMs).toInt().coerceIn(0, 100)
        progressBar?.progress = percent
        progressLabel?.text = "${rule.appName}: ${formatDuration(usedMs)} / ${formatDuration(targetMs)}"

        openTargetButton?.text = if (snapshot.targetInstalled) {
            "Open ${rule.appName}"
        } else {
            "Install ${rule.appName} on Play Store"
        }

        val canSkip = !isStrict && !snapshot.skipUsedToday
        skipButton?.visibility = if (canSkip) View.VISIBLE else View.GONE
        skipButton?.text = "Skip once (${rule.snoozeMinutes} min)"

        val canUrgent = isStrict && !snapshot.urgentPauseUsedToday
        urgentButton?.visibility = if (canUrgent) View.VISIBLE else View.GONE
        if (!canUrgent) {
            urgentReasonRow?.visibility = View.GONE
        }
    }

    private fun buildView() {
        val container = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundColor(Color.parseColor("#EC0F172A"))
            setPadding(dp(22), dp(40), dp(22), dp(32))
        }

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedRect(Color.WHITE, 18, Color.parseColor("#E2E8F0"), 1)
            setPadding(dp(22), dp(24), dp(22), dp(22))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        val badge = TextView(context).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(12), dp(5), dp(12), dp(5))
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(14)
            }
        }
        badgeView = badge

        val title = TextView(context).apply {
            setTextColor(Color.parseColor("#111827"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 22f)
            typeface = Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(6)
            }
        }
        titleView = title

        val subtitle = TextView(context).apply {
            setTextColor(Color.parseColor("#4B5563"))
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
            setTextColor(Color.parseColor("#1E40AF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            background = roundedRect(Color.parseColor("#EFF6FF"), 10, Color.parseColor("#BFDBFE"), 1)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(14)
            }
        }
        missionView = mission

        val progress = ProgressBar(context, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(9)
            ).apply {
                bottomMargin = dp(6)
            }
        }
        progressBar = progress

        val pLabel = TextView(context).apply {
            setTextColor(Color.parseColor("#6B7280"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(16)
            }
        }
        progressLabel = pLabel

        val openBtn = Button(context).apply {
            setTextColor(Color.WHITE)
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f)
            background = roundedRect(Color.parseColor("#1D4ED8"), 10)
            setPadding(dp(16), dp(13), dp(16), dp(13))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10)
            }
            setOnClickListener {
                currentPrimaryRule?.let { onOpenTargetClicked(it) }
            }
        }
        openTargetButton = openBtn

        val skipBtn = Button(context).apply {
            setTextColor(Color.parseColor("#92400E"))
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            background = roundedRect(Color.parseColor("#FFFBEB"), 10, Color.parseColor("#FDE68A"), 1)
            setPadding(dp(16), dp(11), dp(16), dp(11))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(14)
            }
            setOnClickListener { onSkipClicked() }
        }
        skipButton = skipBtn

        val urgentReasons = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(12)
            }
        }
        listOf("Payment/Cab", "Urgent Work", "Emergency").forEachIndexed { idx, label ->
            if (idx > 0) urgentReasons.addView(makeSpacer(dp(6)))
            urgentReasons.addView(makeSmallAction(label) {
                urgentReasons.visibility = View.GONE
                onUrgentPauseClicked(label)
            })
        }
        urgentReasonRow = urgentReasons

        val urgentBtn = Button(context).apply {
            text = "Urgent work? Pause 30 min"
            setTextColor(Color.parseColor("#DC2626"))
            isAllCaps = false
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            background = roundedRect(Color.parseColor("#FEF2F2"), 10, Color.parseColor("#FECACA"), 1)
            setPadding(dp(12), dp(10), dp(12), dp(10))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(12)
            }
            setOnClickListener {
                urgentReasons.visibility =
                    if (urgentReasons.visibility == View.VISIBLE) View.GONE else View.VISIBLE
            }
        }
        urgentButton = urgentBtn

        val allowedRow = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                bottomMargin = dp(10)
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
            text = "Calls, SMS, emergency & Settings are always allowed.\nTap Test Sync to pick another test app or leave."
            setTextColor(Color.parseColor("#6B7280"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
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
        card.addView(urgentBtn)
        card.addView(urgentReasons)
        card.addView(allowedRow)
        card.addView(footer)
        container.addView(card)

        rootView = container
    }

    private fun makeSmallAction(label: String, onClick: () -> Unit): Button {
        return Button(context).apply {
            text = label
            isAllCaps = false
            setTextColor(Color.parseColor("#111827"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            background = roundedRect(Color.parseColor("#EEF1F6"), 9, Color.parseColor("#E2E6EE"), 1)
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
