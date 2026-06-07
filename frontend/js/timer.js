// Study Timer App - Timer page logic
(function () {
    "use strict";

    var api = window.studyTimerApi;
    if (!api) {
        console.error("studyTimerApi not loaded - make sure api.js is included first.");
        return;
    }

    // --- DOM refs ---
    var setupPanel = document.getElementById("setupPanel");
    var timerPanel = document.getElementById("timerPanel");
    var moduleSelect = document.getElementById("moduleSelect");
    var newModuleGroup = document.getElementById("newModuleGroup");
    var newModuleInput = document.getElementById("newModuleInput");
    var taskNameInput = document.getElementById("taskNameInput");
    var targetDurationInput = document.getElementById("targetDurationInput");
    var btnStart = document.getElementById("btnStart");
    var setupError = document.getElementById("setupError");

    var timerDisplay = document.getElementById("timerDisplay");
    var statusLabel = document.getElementById("statusLabel");
    var timerProgress = document.getElementById("timerProgress");
    var sessionModule = document.getElementById("sessionModule");
    var sessionTask = document.getElementById("sessionTask");
    var sessionTarget = document.getElementById("sessionTarget");
    var sessionFocus = document.getElementById("sessionFocus");
    var sessionPauseCount = document.getElementById("sessionPauseCount");
    var sessionStartTime = document.getElementById("sessionStartTime");
    var completedBanner = document.getElementById("completedBanner");
    var btnPause = document.getElementById("btnPause");
    var btnResume = document.getElementById("btnResume");
    var btnComplete = document.getElementById("btnComplete");
    var btnInterrupt = document.getElementById("btnInterrupt");
    var timerError = document.getElementById("timerError");

    // --- Constants ---
    var RING_CIRCUMFERENCE = 2 * Math.PI * 98;
    var POLL_INTERVAL_MS = 1000;
    var NEW_MODULE_VALUE = "__new__";
    var STATUS_LABELS = {
        running: "专注中",
        paused: "已暂停",
        completed: "已完成",
        interrupted: "已中断",
    };
    var AUTO_COLORS = ["#6366F1", "#EC4899", "#F97316", "#14B8A6", "#A855F7", "#06B6D4"];
    var autoColorIndex = 0;

    // --- State ---
    var activeSession = null;
    var pollTimer = null;
    var modules = [];
    var operationInFlight = false;

    // --- Helpers ---

    function fmtMMSS(totalSeconds) {
        if (totalSeconds == null || isNaN(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
        totalSeconds = Math.round(totalSeconds);
        var mins = Math.floor(totalSeconds / 60);
        var secs = totalSeconds % 60;
        return String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
    }

    function fmtDuration(seconds) {
        if (seconds == null || isNaN(seconds) || seconds < 0) return "0min";
        seconds = Math.round(seconds);
        if (seconds < 60) return seconds + "s";
        var h = Math.floor(seconds / 3600);
        var m = Math.round((seconds % 3600) / 60);
        if (h > 0) return h + "h" + (m > 0 ? " " + m + "m" : "");
        return m + "min";
    }

    function fmtTime(isoStr) {
        if (!isoStr) return "--";
        try {
            var d = new Date(isoStr + "Z");
            if (isNaN(d.getTime())) return "--";
            return d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
        } catch (_) { return "--"; }
    }

    function escapeHtml(str) {
        if (!str) return "";
        var div = document.createElement("div");
        div.appendChild(document.createTextNode(str));
        return div.innerHTML;
    }

    /** Map common API error messages to Chinese-friendly text. */
    function mapError(msg) {
        if (!msg) return "操作失败，请稍后重试";
        var m = String(msg).toLowerCase();
        if (m.indexOf("already") !== -1 && m.indexOf("active") !== -1) return "当前已有正在进行的学习单元，请先完成或中断后再开始新的学习。";
        if (m.indexOf("focus") !== -1 && m.indexOf("target") !== -1) return "当前专注时长还未达到目标，暂不能完成本轮学习。";
        if (m.indexOf("not found") !== -1) return "未找到对应的会话记录。";
        if (m.indexOf("already completed") !== -1 || m.indexOf("already finished") !== -1) return "本轮学习已经完成。";
        if (m.indexOf("already paused") !== -1) return "当前已经是暂停状态。";
        if (m.indexOf("not paused") !== -1) return "当前不是暂停状态，无需继续。";
        if (m.indexOf("module") !== -1 && m.indexOf("exist") !== -1) return "该模块已存在，请直接选择已有模块。";
        return msg;
    }

    function showErrorBanner(el, msg) {
        if (!el) return;
        el.textContent = "";
        el.hidden = true;
        el.classList.remove("error-banner--hide");
        el.textContent = mapError(msg);
        el.hidden = false;
        // Auto-hide after 5s
        clearTimeout(el._hideTimer);
        el._hideTimer = setTimeout(function () {
            el.classList.add("error-banner--hide");
            setTimeout(function () { el.hidden = true; el.classList.remove("error-banner--hide"); }, 300);
        }, 5000);
    }

    function hideError(el) {
        if (!el) return;
        el.hidden = true;
        el.textContent = "";
        el.classList.remove("error-banner--hide");
        clearTimeout(el._hideTimer);
    }

    function setButtonsEnabled(ids, enabled) {
        ids.forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.disabled = !enabled;
        });
    }

    function setButtonLoading(el, loading, text) {
        if (!el) return;
        if (loading) {
            el._savedText = el.textContent;
            el.textContent = text || "处理中\u2026";
            el.disabled = true;
        } else {
            el.textContent = el._savedText || el.textContent;
            el.disabled = false;
        }
    }

    // --- SVG ring ---

    function updateRing(fraction) {
        var clamped = Math.max(0, Math.min(1, fraction || 0));
        if (isNaN(clamped)) clamped = 0;
        var offset = RING_CIRCUMFERENCE * (1 - clamped);
        timerProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
        timerProgress.style.strokeDashoffset = offset;
    }

    function setRingStatus(status) {
        timerProgress.classList.remove(
            "timer-ring__progress--running",
            "timer-ring__progress--paused",
            "timer-ring__progress--finished",
            "timer-ring__progress--interrupted"
        );
        if (status === "running") {
            timerProgress.classList.add("timer-ring__progress--running");
        } else if (status === "paused") {
            timerProgress.classList.add("timer-ring__progress--paused");
        } else if (status === "completed") {
            timerProgress.classList.add("timer-ring__progress--finished");
        } else if (status === "interrupted") {
            timerProgress.classList.add("timer-ring__progress--interrupted");
        }
    }

    // --- Button states ---

    function updateControlsForStatus(status, focusSeconds, targetSeconds) {
        var targetReached = focusSeconds >= targetSeconds;

        if (status === "running") {
            btnPause.hidden = false;
            btnResume.hidden = true;
            btnComplete.disabled = !targetReached;
            btnComplete.title = targetReached ? "已达到目标，可以完成本轮学习" : "专注时长未达到目标，暂不能完成。";
            setButtonsEnabled(["btnPause", "btnInterrupt"], true);
            if (completedBanner) completedBanner.hidden = true;
        } else if (status === "paused") {
            btnPause.hidden = true;
            btnResume.hidden = false;
            btnComplete.disabled = true;
            btnComplete.title = "暂停中，请先继续后再完成";
            setButtonsEnabled(["btnResume", "btnInterrupt"], true);
            if (completedBanner) completedBanner.hidden = true;
        } else if (status === "completed") {
            btnPause.hidden = true;
            btnResume.hidden = true;
            btnComplete.disabled = true;
            setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
            if (completedBanner) completedBanner.hidden = false;
        } else if (status === "interrupted") {
            btnPause.hidden = true;
            btnResume.hidden = true;
            btnComplete.disabled = true;
            setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
            if (completedBanner) completedBanner.hidden = true;
        } else {
            // Fallback: all disabled
            btnPause.hidden = true;
            btnResume.hidden = true;
            btnComplete.disabled = true;
            setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
        }
    }

    // --- View switching ---

    function showSetup() {
        setupPanel.hidden = false;
        timerPanel.hidden = true;
        stopPolling();
        activeSession = null;
        hideError(setupError);
        hideError(timerError);
        operationInFlight = false;
        setButtonLoading(btnStart, false);
    }

    function showTimer(session, focusSeconds, status) {
        setupPanel.hidden = true;
        timerPanel.hidden = false;
        activeSession = session;
        hideError(timerError);

        var targetSecs = (session.target_duration_minutes || 0) * 60;
        var remainingSecs = Math.max(0, targetSecs - focusSeconds);
        var fraction = targetSecs > 0 ? focusSeconds / targetSecs : 0;

        timerDisplay.textContent = fmtMMSS(remainingSecs);
        statusLabel.textContent = STATUS_LABELS[status] || status;
        updateRing(fraction);
        setRingStatus(status);

        // Session info grid
        sessionModule.textContent = session.module_name_snapshot || "未知模块";
        sessionTask.textContent = session.task_name || "未命名任务";
        sessionTarget.textContent = fmtDuration(targetSecs);
        sessionFocus.textContent = fmtDuration(focusSeconds);
        sessionPauseCount.textContent = (session.pause_count || 0) + " 次";
        sessionStartTime.textContent = fmtTime(session.start_time);

        updateControlsForStatus(status, focusSeconds, targetSecs);

        if (status === "completed" || status === "interrupted") {
            stopPolling();
        } else if (!pollTimer) {
            startPolling();
        }
    }

    // --- Module loading ---

    function populateModuleDropdown(list) {
        modules = list;
        moduleSelect.innerHTML = "";
        list.forEach(function (mod) {
            var opt = document.createElement("option");
            opt.value = mod.id;
            opt.textContent = mod.name;
            opt.dataset.defaultDuration = mod.default_duration_minutes;
            moduleSelect.appendChild(opt);
        });
        var newOpt = document.createElement("option");
        newOpt.value = NEW_MODULE_VALUE;
        newOpt.textContent = "+ 新增科目";
        moduleSelect.appendChild(newOpt);

        if (list.length > 0) {
            moduleSelect.value = list[0].id;
            targetDurationInput.value = list[0].default_duration_minutes;
            syncShortcutActive(list[0].default_duration_minutes);
        }
        newModuleGroup.hidden = true;
    }

    moduleSelect.addEventListener("change", function () {
        hideError(setupError);
        if (moduleSelect.value === NEW_MODULE_VALUE) {
            newModuleGroup.hidden = false;
            newModuleInput.focus();
            targetDurationInput.value = 60;
            syncShortcutActive(60);
        } else {
            newModuleGroup.hidden = true;
            var sel = moduleSelect.options[moduleSelect.selectedIndex];
            if (sel && sel.dataset.defaultDuration) {
                targetDurationInput.value = sel.dataset.defaultDuration;
                syncShortcutActive(Number(sel.dataset.defaultDuration));
            }
        }
    });

    async function loadModules() {
        try {
            var list = await api.modules.list();
            populateModuleDropdown(list);
        } catch (err) {
            showErrorBanner(setupError, err.message);
        }
    }

    function getAutoColor() {
        var c = AUTO_COLORS[autoColorIndex % AUTO_COLORS.length];
        autoColorIndex++;
        return c;
    }

    // --- Duration shortcuts ---

    function syncShortcutActive(minutes) {
        document.querySelectorAll(".shortcut-btn").forEach(function (btn) {
            var dur = Number(btn.dataset.dur);
            if (dur === minutes) {
                btn.classList.add("shortcut-btn--active");
            } else {
                btn.classList.remove("shortcut-btn--active");
            }
        });
    }

    document.querySelectorAll(".shortcut-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
            var dur = Number(btn.dataset.dur);
            if (isNaN(dur)) return;
            targetDurationInput.value = dur;
            syncShortcutActive(dur);
            targetDurationInput.focus();
        });
    });

    // Also sync when user manually types a duration
    targetDurationInput.addEventListener("input", function () {
        var v = Number(targetDurationInput.value);
        if (!isNaN(v)) syncShortcutActive(v);
    });

    // --- Polling ---

    function startPolling() {
        stopPolling();
        pollTimer = setInterval(pollActiveTimer, POLL_INTERVAL_MS);
    }

    function stopPolling() {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
    }

    async function pollActiveTimer() {
        try {
            var data = await api.timer.active();
            if (!data.session) {
                showSetup();
                return;
            }
            if (activeSession && activeSession.id === data.session.id) {
                showTimer(data.session, data.effective_focus_seconds, data.current_status);
            } else if (!activeSession) {
                showTimer(data.session, data.effective_focus_seconds, data.current_status);
            }
        } catch (_) { /* silently retry next tick */ }
    }

    // --- Actions ---

    async function handleStart() {
        hideError(setupError);
        if (operationInFlight) return;
        var targetMinutes = parseInt(targetDurationInput.value, 10);

        if (isNaN(targetMinutes) || targetMinutes < 1 || targetMinutes > 1440) {
            showErrorBanner(setupError, "目标时长必须在 1 到 1440 分钟之间");
            return;
        }

        var moduleId;
        if (moduleSelect.value === NEW_MODULE_VALUE) {
            var newName = newModuleInput.value.trim();
            if (!newName) {
                showErrorBanner(setupError, "请输入新的学习模块名称");
                return;
            }
            operationInFlight = true;
            setButtonLoading(btnStart, true, "正在创建模块\u2026");
            try {
                var newMod = await api.modules.create({
                    name: newName,
                    default_duration_minutes: targetMinutes,
                    color: getAutoColor(),
                    sort_order: modules.length + 1,
                });
                moduleId = newMod.id;
                await loadModules();
                moduleSelect.value = moduleId;
                newModuleGroup.hidden = true;
            } catch (err) {
                showErrorBanner(setupError, err.message);
                setButtonLoading(btnStart, false);
                operationInFlight = false;
                return;
            }
        } else {
            moduleId = parseInt(moduleSelect.value, 10);
            if (!moduleId) {
                showErrorBanner(setupError, "请选择一个学习模块");
                return;
            }
        }

        var taskName = taskNameInput.value.trim() || null;
        setButtonLoading(btnStart, true, "正在开始\u2026");

        try {
            var body = { module_id: moduleId, target_duration_minutes: targetMinutes };
            if (taskName) body.task_name = taskName;
            await api.timer.start(body);
            var activeData = await api.timer.active();
            showTimer(activeData.session, activeData.effective_focus_seconds, activeData.current_status);
        } catch (err) {
            showErrorBanner(setupError, err.message);
            setButtonLoading(btnStart, false);
        }
        operationInFlight = false;
    }

    async function handlePause() {
        if (operationInFlight) return;
        hideError(timerError);
        operationInFlight = true;
        setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
        setButtonLoading(btnPause, true, "正在暂停\u2026");
        try {
            await api.timer.pause();
            var data = await api.timer.active();
            setButtonLoading(btnPause, false);
            showTimer(data.session, data.effective_focus_seconds, data.current_status);
        } catch (err) {
            showErrorBanner(timerError, err.message);
            if (activeSession) updateControlsForStatus(activeSession.status || "running", 0, 0);
            setButtonLoading(btnPause, false);
        }
        operationInFlight = false;
    }

    async function handleResume() {
        if (operationInFlight) return;
        hideError(timerError);
        operationInFlight = true;
        setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
        setButtonLoading(btnResume, true, "正在继续\u2026");
        try {
            await api.timer.resume();
            var data = await api.timer.active();
            showTimer(data.session, data.effective_focus_seconds, data.current_status);
        } catch (err) {
            showErrorBanner(timerError, err.message);
            if (activeSession) updateControlsForStatus(activeSession.status || "paused", 0, 0);
            setButtonLoading(btnResume, false);
        }
        operationInFlight = false;
    }

    async function handleComplete() {
        if (operationInFlight) return;
        hideError(timerError);
        operationInFlight = true;
        setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
        setButtonLoading(btnComplete, true, "正在完成\u2026");
        try {
            await api.timer.complete();
            var data = await api.timer.active();
            window.dispatchEvent(new CustomEvent("study-completed"));
            if (data.session) {
                showTimer(data.session, data.effective_focus_seconds, data.current_status);
            } else {
                showSetup();
            }
        } catch (err) {
            showErrorBanner(timerError, err.message);
            if (activeSession) {
                var fs = activeSession.focus_seconds || 0;
                var ts = (activeSession.target_duration_minutes || 0) * 60;
                updateControlsForStatus(activeSession.status || "running", fs, ts);
            }
            setButtonLoading(btnComplete, false);
        }
        operationInFlight = false;
    }

    async function handleInterrupt() {
        if (operationInFlight) return;
        hideError(timerError);
        var confirmed = confirm(
            "确定要中断本轮学习吗？" + "\n\n" +
            "系统会保存当前已专注时长、未完成时长和完成率，用于后续数据分析。"
        );
        if (!confirmed) return;

        operationInFlight = true;
        setButtonsEnabled(["btnPause", "btnResume", "btnComplete", "btnInterrupt"], false);
        setButtonLoading(btnInterrupt, true, "正在中断\u2026");
        try {
            await api.timer.interrupt();
            var data = await api.timer.active();
            if (data.session) {
                showTimer(data.session, data.effective_focus_seconds, data.current_status);
            } else {
                showSetup();
            }
        } catch (err) {
            showErrorBanner(timerError, err.message);
            if (activeSession) {
                var fs = activeSession.focus_seconds || 0;
                var ts = (activeSession.target_duration_minutes || 0) * 60;
                updateControlsForStatus(activeSession.status || "running", fs, ts);
            }
            setButtonLoading(btnInterrupt, false);
        }
        operationInFlight = false;
    }

    // --- Event binding ---

    btnStart.addEventListener("click", handleStart);
    btnPause.addEventListener("click", handlePause);
    btnResume.addEventListener("click", handleResume);
    btnComplete.addEventListener("click", handleComplete);
    btnInterrupt.addEventListener("click", handleInterrupt);

    // --- Theme change ---
    window.addEventListener("study-theme-change", function () {
        if (activeSession && timerPanel.hidden === false) {
            setRingStatus(activeSession.status || "running");
        }
    });

    // --- Init ---

    async function init() {
        try {
            var data = await api.timer.active();
            if (data.session) {
                showTimer(data.session, data.effective_focus_seconds, data.current_status);
            }
        } catch (_) { /* no active session */ }
        await loadModules();
    }

    document.addEventListener("DOMContentLoaded", init);
})();
