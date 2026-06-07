// Study Timer App - Statistics page logic (Chart.js)
(function () {
    "use strict";
    var api = window.studyTimerApi;
    if (!api) {
        document.querySelector(".app-shell").innerHTML += '<p style="color:red;text-align:center">API not loaded.</p>';
        return;
    }

    var MC = ["#4f46e5","#059669","#d97706","#dc2626","#2563eb","#9333ea","#0891b2","#65a30d","#ea580c","#be123c"];
    var weeklyChart = null, monthlyChart = null, moduleChart = null;

    function isDark(){ return document.documentElement.dataset.theme === "dark"; }
    function css(n){ return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
    function cc(){ return { text:css("--text"), muted:css("--muted"), border:css("--border"), accent:css("--accent"), accent2:css("--accent-strong"), panelBg:css("--panel-bg"), danger:css("--danger"), success:css("--success"), grid:isDark()?"rgba(255,255,255,0.06)":"rgba(0,0,0,0.04)" }; }
    function fd(s){ if(s==null||isNaN(s)) return "0min"; s=Math.round(s); if(s<60) return s+"s"; var h=Math.floor(s/3600), m=Math.round((s%3600)/60); if(h>0) return h+"h"+(m>0?" "+m+"m":""); return m+"min"; }
    function fp(r){ return Math.round(r*100)+"%"; }
    function pd(n){ return String(n).padStart(2,"0"); }

    // ── Chart state helpers (toggle visibility, never destroy canvas) ──
    function chartShow(chartId) {
        var c = document.getElementById(chartId);
        var s = document.getElementById(chartId + "State");
        if (c) c.style.display = "block";
        if (s) { s.hidden = true; s.innerHTML = ""; }
    }

    function chartMsg(chartId, msg, isError, retryFn) {
        var canvas = document.getElementById(chartId);
        var st = document.getElementById(chartId + "State");
        if (!canvas || !st) return;
        canvas.style.display = "none";
        st.hidden = false;
        var btn = retryFn ? '<button class="state-retry">重新加载</button>' : "";
        st.innerHTML = '<p class="state-msg' + (isError ? " state-error" : "") + '">' + msg + '</p>' + btn;
        if (retryFn) {
            st.querySelector(".state-retry").addEventListener("click", function () {
                chartShow(chartId);
                retryFn();
            });
        }
    }

    // ── Skeleton helpers ───────────────────────────────────────────
    function showMsg(el, msg, cls) {
        el.innerHTML = '<p class="state-msg' + (cls ? " state-" + cls : "") + '">' + msg + '</p>';
    }
    function showRetry(el, msg, fn) {
        var b = fn ? '<button class="state-retry">重新加载</button>' : "";
        el.innerHTML = '<p class="state-msg state-error">' + msg + '</p>' + b;
        if (fn) el.querySelector(".state-retry").addEventListener("click", fn);
    }

    // ── Load summary ──────────────────────────────────────────────
    async function loadSummary() {
        try {
            var d = await api.statistics.summary();
            document.getElementById("todayFocus").textContent = fd(d.today_focus_seconds);
            document.getElementById("todayFocusSub").textContent = "今日有效专注时长";
            document.getElementById("todayCompleted").textContent = d.today_completed_count + " 个";
            document.getElementById("weekFocus").textContent = fd(d.week_focus_seconds);
            document.getElementById("monthFocus").textContent = fd(d.month_focus_seconds);
            document.getElementById("streakDays").textContent = d.current_streak_days + " 天";
            document.getElementById("streakSub").textContent = "有效学习日累计 " + d.effective_learning_days + " 天";
            document.getElementById("completionRate").textContent = fp(d.completion_rate);
            document.getElementById("completionSub").textContent = "已完成 " + d.completed_session_count + " / " + d.total_session_count + " 个";
            document.getElementById("totalSessions").textContent = d.total_session_count;
            document.getElementById("completedSessions").textContent = d.completed_session_count;
            document.getElementById("interruptedSessions").textContent = d.interrupted_session_count;
            document.getElementById("totalPauses").textContent = d.total_pause_count;
            document.getElementById("effectiveDays").textContent = d.effective_learning_days + " 天";
        } catch (e) { console.error("Summary:", e); }
    }

    // ── Bar chart builder ─────────────────────────────────────────
    function buildBar(k, labels, focus, target, c) {
        var canvas = document.getElementById(k);
        if (!canvas) return null;
        var ctx = canvas.getContext("2d");
        var ds = [{ label: "实际专注", data: focus, backgroundColor: c.accent, borderRadius: 6, borderSkipped: false }];
        var hasT = target.some(function (v) { return v > 0; });
        if (hasT) ds.push({ label: "目标时长", data: target, backgroundColor: isDark() ? "rgba(148,163,184,0.3)" : "rgba(15,23,42,0.1)", borderRadius: 6, borderSkipped: false });
        return new Chart(ctx, { type: "bar", data: { labels: labels, datasets: ds }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: hasT }, tooltip: { backgroundColor: c.panelBg, titleColor: c.text, bodyColor: c.muted, borderColor: c.border, borderWidth: 1, displayColors: true, callbacks: { label: function (ctx) { return ctx.dataset.label + ": " + fd(Math.round((ctx.raw || 0) * 60)); } } } }, scales: { x: { ticks: { color: c.muted, maxRotation: 0, autoSkipPadding: 8 }, grid: { color: c.grid }, border: { color: c.border } }, y: { beginAtZero: true, ticks: { color: c.muted, callback: function (v) { return v + "m"; } }, grid: { color: c.grid }, border: { color: c.border } } } } });
    }
    function r2c(rows) { return { labels: rows.map(function (r) { var p = r.period.split("-"); return p[0] + "." + p[1] + "." + p[2]; }), focus: rows.map(function (r) { return Math.round(r.focus_seconds / 60); }), target: rows.map(function (r) { return Math.round((r.target_seconds || 0) / 60); }) }; }

    // ── Weekly ────────────────────────────────────────────────────
    async function loadWeekly(days) {
        days = days || 7;
        try {
            chartShow("weeklyChart");
            var params = days;
            if (days === "month") {
                var n = new Date();
                params = { start_date: n.getFullYear() + "-" + pd(n.getMonth() + 1) + "-01", end_date: n.getFullYear() + "-" + pd(n.getMonth() + 1) + "-" + pd(n.getDate()) };
            }
            var rows = await api.statistics.daily(params);
            if (!rows.length) { chartMsg("weeklyChart", "暂无学习记录，完成一次学习计时后这里会显示趋势分析", false); return; }
            var d = r2c(rows), c = cc();
            if (weeklyChart) { weeklyChart.destroy(); weeklyChart = null; }
            weeklyChart = buildBar("weeklyChart", d.labels, d.focus, d.target, c);
        } catch (e) { chartMsg("weeklyChart", "数据加载失败：" + e.message, true, loadWeekly); }
    }

    // ── Monthly ───────────────────────────────────────────────────
    async function loadMonthly() {
        try {
            chartShow("monthlyChart");
            var n = new Date();
            var s = n.getFullYear() + "-" + pd(n.getMonth() + 1) + "-01";
            var e = n.getFullYear() + "-" + pd(n.getMonth() + 1) + "-" + pd(n.getDate());
            var rows = await api.statistics.daily({ start_date: s, end_date: e });
            if (!rows.length) { chartMsg("monthlyChart", "本月暂无学习记录", false); return; }
            var d = r2c(rows), c = cc();
            if (monthlyChart) { monthlyChart.destroy(); monthlyChart = null; }
            monthlyChart = buildBar("monthlyChart", d.labels, d.focus, d.target, c);
        } catch (e) { chartMsg("monthlyChart", "数据加载失败：" + e.message, true, loadMonthly); }
    }

    // ── Module ranking ────────────────────────────────────────────
    function buildRanking(items, interruptions) {
        var tf = 0; items.forEach(function (m) { tf += m.focus_seconds; });
        var im = {}; if (interruptions && interruptions.records) interruptions.records.forEach(function (r) { var n = r.module_name || "未知"; im[n] = (im[n] || 0) + 1; });
        var h = "";
        items.forEach(function (m, i) {
            var p = tf > 0 ? Math.round((m.focus_seconds / tf) * 100) : 0;
            var cr = Math.round((m.completion_rate || 0) * 100);
            h += '<div class="module-item"><span class="module-item__dot" style="background:' + MC[i % MC.length] + '"></span><div class="module-item__info"><div class="module-item__name">' + (m.module_name || "未命名模块") + '</div><div class="module-item__meta">完成率 ' + cr + '% · 中断 ' + (im[m.module_name] || 0) + ' 次</div></div><div class="module-item__right"><div class="module-item__time">' + fd(m.focus_seconds) + '</div><div class="module-item__pct">' + p + '%</div></div></div>';
        });
        document.getElementById("moduleRanking").innerHTML = h;
    }

    // ── Doughnut ──────────────────────────────────────────────────
    async function loadModule() {
        var chartId = "moduleChart";
        try {
            chartShow(chartId);
            var items = await api.statistics.modules();
            var intr = null; try { intr = await api.statistics.interruptions(500); } catch (_) { }
            buildRanking(items, intr);
            if (!items.length) { chartMsg(chartId, "暂无模块数据", false); return; }
            var tf = 0; items.forEach(function (m) { tf += m.focus_seconds; });
            var labels = items.map(function (m) { return m.module_name || "未命名"; });
            var data = items.map(function (m) { return Math.round(m.focus_seconds / 60); });
            var bg = items.map(function (_, i) { return MC[i % MC.length]; });
            var pcts = items.map(function (m) { return tf > 0 ? Math.round((m.focus_seconds / tf) * 100) : 0; });
            var c = cc();
            if (moduleChart) { moduleChart.destroy(); moduleChart = null; }

            var sp = {
                id: "dl",
                afterDatasetsDraw: function (chart) {
                    var ctx = chart.ctx, meta = chart.getDatasetMeta(0);
                    if (!meta || !meta.data.length) return;
                    ctx.save(); ctx.font = "bold 11px 'Microsoft YaHei','Segoe UI',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
                    meta.data.forEach(function (arc, i) {
                        if (pcts[i] < 8) return;
                        var ma = (arc.startAngle + arc.endAngle) / 2, ir = arc.innerRadius || 0, or = arc.outerRadius || 0, mr = ir + (or - ir) * 0.6;
                        var x = arc.x + Math.cos(ma) * mr, y = arc.y + Math.sin(ma) * mr;
                        var text = pcts[i] + "%", m = ctx.measureText(text), pw = m.width + 12, ph = 18;
                        ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.beginPath(); ctx.roundRect(x - pw / 2, y - ph / 2, pw, ph, 5); ctx.fill();
                        ctx.fillStyle = "#fff"; ctx.fillText(text, x, y);
                    }); ctx.restore();
                }
            };

            var canvas = document.getElementById(chartId);
            if (!canvas) return;
            var ctx = canvas.getContext("2d");
            moduleChart = new Chart(ctx, { type: "doughnut", data: { labels: labels, datasets: [{ data: data, backgroundColor: bg, borderColor: c.panelBg, borderWidth: 2, hoverBorderWidth: 3, hoverOffset: 6 }] }, options: { responsive: true, maintainAspectRatio: true, cutout: "64%", plugins: { legend: { display: false }, tooltip: { backgroundColor: c.panelBg, titleColor: c.text, bodyColor: c.muted, borderColor: c.border, borderWidth: 1, callbacks: { label: function (ctx) { var pct = tf > 0 ? Math.round((ctx.parsed / (tf / 60)) * 100) : 0; return labels[ctx.dataIndex] + ": " + ctx.parsed + " 分 (" + pct + "%)"; } } } } }, plugins: [sp] });
        } catch (e) { chartMsg(chartId, "数据加载失败：" + e.message, true, loadModule); }
    }

    // ── Interrupt / Pause ─────────────────────────────────────────
    async function loadIP() {
        try {
            var results = await Promise.allSettled([api.statistics.interruptions(500), api.statistics.pauses(500)]);
            var intr = results[0].status === "fulfilled" ? results[0].value : null;
            var pause = results[1].status === "fulfilled" ? results[1].value : null;

            if (intr) {
                document.getElementById("intrCount").textContent = (intr.interrupted_session_count || 0) + " 次";
                document.getElementById("avgIntrFocus").textContent = fd(Math.round(intr.average_interrupted_focus_seconds || 0));
                document.getElementById("avgIntrRatio").textContent = Math.round((intr.average_completion_ratio || 0) * 100) + "%";
            } else {
                document.getElementById("intrCount").textContent = "0 次";
                document.getElementById("avgIntrFocus").textContent = "0min";
                document.getElementById("avgIntrRatio").textContent = "0%";
            }
            if (pause) {
                document.getElementById("pauseTotal").textContent = (pause.total_pause_count || 0) + " 次";
                document.getElementById("avgPauseSec").textContent = fd(Math.round(pause.average_pause_seconds_per_paused_session || 0));
            } else {
                document.getElementById("pauseTotal").textContent = "0 次";
                document.getElementById("avgPauseSec").textContent = "0min";
            }
        } catch (e) {
            ["intrCount","avgIntrFocus","avgIntrRatio","pauseTotal","avgPauseSec"].forEach(function(id){document.getElementById(id).textContent="--";});
        }
    }

    // ── Recent sessions ───────────────────────────────────────────
    var STATUS_MAP = { completed: ["已完成", "done"], interrupted: ["已中断", "intr"], running: ["进行中", "run"], paused: ["暂停中", "pause"] };
    async function loadRecent() {
        var d = document.getElementById("recentSessions");
        var m = document.getElementById("recentMobile");
        showMsg(d, "正在加载数据……", "");
        m.innerHTML = "";
        try {
            var sessions = await api.sessions.list({ limit: 10 });
            if (!sessions.length) { showMsg(d, "暂无学习记录<br>完成一次学习计时后，这里会显示趋势分析", ""); return; }
            var dt = '<table class="data-table"><thead><tr><th>日期</th><th>模块</th><th>任务</th><th>目标</th><th>专注</th><th>暂停</th><th>状态</th><th>完成率</th></tr></thead><tbody>';
            var mc = "";
            sessions.forEach(function (s) {
                var dd = s.start_time ? new Date(s.start_time + "Z") : new Date();
                var ds = dd.getFullYear() + "." + pd(dd.getMonth() + 1) + "." + pd(dd.getDate());
                var st = STATUS_MAP[s.status] || [s.status || "未知", ""];
                var pill = '<span class="status-pill status-pill--' + st[1] + '">' + st[0] + '</span>';
                dt += '<tr><td>' + ds + '</td><td>' + (s.module_name_snapshot || "未知模块") + '</td><td>' + (s.task_name || "--") + '</td><td>' + s.target_duration_minutes + 'min</td><td>' + fd(s.focus_duration_seconds) + '</td><td>' + (s.pause_count || 0) + '</td><td>' + pill + '</td><td>' + Math.round((s.completion_ratio || 0) * 100) + '%</td></tr>';
                mc += '<div class="session-mobile-card"><div class="session-mobile-card__head"><span class="session-mobile-card__module">' + (s.module_name_snapshot || "未知模块") + '</span>' + pill + '</div><div class="session-mobile-card__task">' + (s.task_name || "未命名任务") + '</div><div class="session-mobile-card__row"><span>目标：<strong>' + s.target_duration_minutes + 'min</strong></span><span>专注：<strong>' + fd(s.focus_duration_seconds) + '</strong></span><span>暂停：<strong>' + (s.pause_count || 0) + ' 次</strong></span><span>完成率：<strong>' + Math.round((s.completion_ratio || 0) * 100) + '%</strong></span></div><div class="session-mobile-card__row">日期：' + ds + '</div></div>';
            });
            dt += '</tbody></table>';
            d.innerHTML = dt; m.innerHTML = mc;
        } catch (e) { showRetry(d, "数据加载失败：" + e.message, loadRecent); }
    }

    // ── Theme ──────────────────────────────────────────────────────
    async function onThemeChange() {
        await loadWeekly(); await loadMonthly(); await loadModule();
    }

    // ── Init ───────────────────────────────────────────────────────
    async function init() {
        await loadSummary();
        await Promise.all([loadWeekly(), loadMonthly(), loadModule(), loadIP(), loadRecent()]);
        window.addEventListener("study-theme-change", onThemeChange);
        // Time range pills
        document.querySelectorAll(".time-pill").forEach(function (btn) {
            btn.addEventListener("click", function () {
                document.querySelectorAll(".time-pill").forEach(function (b) { b.classList.remove("time-pill--active"); });
                btn.classList.add("time-pill--active");
                var range = btn.textContent.trim();
                if (range === "本月") { loadWeekly("month"); return; }
                if (range === "全部") { loadWeekly(180); return; }
                if (range === "今日") { loadWeekly(1); return; }
                loadWeekly(7);
            });
        });
    }
    function boot() { if (typeof Chart !== "undefined") { document.addEventListener("DOMContentLoaded", init); } else { setTimeout(boot, 150); } }
    boot();
})();