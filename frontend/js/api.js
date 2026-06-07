// Study Timer App - API client
// Wraps all backend endpoints so the UI layer stays clean.

const API_BASE = "/api";

// --- Generic helpers ---

async function request(method, path, body = null) {
    const options = {
        method,
        headers: { "Content-Type": "application/json" },
    };
    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const res = await fetch(API_BASE + path, options);
    if (res.status === 204) {
        return null;
    }
    const data = await res.json();
    if (!res.ok) {
        const detail = (data && data.detail) ? data.detail : res.statusText;
        throw new Error(detail);
    }
    return data;
}

// --- Modules ---

const modulesApi = {
    /** List active modules (or all when includeInactive is true). */
    list: (includeInactive = false) =>
        request("GET", `/modules?include_inactive=${includeInactive}`),

    /** Create a new module. */
    create: (data) => request("POST", "/modules", data),

    /** Update an existing module. */
    update: (id, data) => request("PUT", `/modules/${id}`, data),

    /** Soft-delete a module (sets is_active = false). */
    remove: (id) => request("DELETE", `/modules/${id}`),
};

// --- Timer ---

const timerApi = {
    /** Get the currently active timer session (if any). */
    active: () => request("GET", "/timer/active"),

    /** Start a new timer session.
     *  body: { module_id, task_name?, target_duration_minutes?, note? } */
    start: (body) => request("POST", "/timer/start", body),

    /** Pause the running session.
     *  body: { note? } (optional) */
    pause: (body = null) => request("POST", "/timer/pause", body),

    /** Resume a paused session. */
    resume: (body = null) => request("POST", "/timer/resume", body),

    /** Complete the running session (only when focus >= target). */
    complete: (body = null) => request("POST", "/timer/complete", body),

    /** Interrupt any active (running or paused) session. */
    interrupt: (body = null) => request("POST", "/timer/interrupt", body),
};

// --- Sessions ---

const sessionsApi = {
    /** List finished sessions with optional filters. */
    list: ({ status, moduleId, limit = 100, offset = 0 } = {}) => {
        const params = new URLSearchParams();
        if (status) params.set("status", status);
        if (moduleId != null) params.set("module_id", moduleId);
        params.set("limit", Math.min(500, Math.max(1, limit)));
        params.set("offset", Math.max(0, offset));
        return request("GET", `/sessions?${params.toString()}`);
    },

    /** Get session detail including events timeline. */
    get: (id) => request("GET", `/sessions/${id}`),

    /** Delete a finished session. */
    remove: (id) => request("DELETE", `/sessions/${id}`),
};

// --- Statistics ---

const statisticsApi = {
    /** Overall summary (today / week / month / year / streaks). */
    summary: () => request("GET", "/statistics/summary"),

    /** Daily breakdown for the last N days (default 30). */
    daily: (daysOrParams = 30) => {
        if (typeof daysOrParams === "object") {
            const p = daysOrParams;
            const params = new URLSearchParams();
            if (p.days != null) params.set("days", p.days);
            if (p.start_date) params.set("start_date", p.start_date);
            if (p.end_date) params.set("end_date", p.end_date);
            return request("GET", `/statistics/daily?${params.toString()}`);
        }
        return request("GET", `/statistics/daily?days=${daysOrParams}`);
    },

    /** Monthly breakdown for a given year. */
    monthly: (year = null) => {
        const qs = year ? `?year=${year}` : "";
        return request("GET", `/statistics/monthly${qs}`);
    },

    /** Yearly breakdown. */
    yearly: (startYear = null, endYear = null) => {
        const params = new URLSearchParams();
        if (startYear != null) params.set("start_year", startYear);
        if (endYear != null) params.set("end_year", endYear);
        const qs = params.toString();
        return request("GET", `/statistics/yearly${qs ? "?" + qs : ""}`);
    },

    /** Per-module statistics. */
    modules: () => request("GET", "/statistics/modules"),

    /** Interruption analysis. */
    interruptions: (limit = 100) =>
        request("GET", `/statistics/interruptions?limit=${limit}`),

    /** Pause analysis. */
    pauses: (limit = 100) =>
        request("GET", `/statistics/pauses?limit=${limit}`),
};

// --- Expose on window for other scripts ---

window.studyTimerApi = {
    modules: modulesApi,
    timer: timerApi,
    sessions: sessionsApi,
    statistics: statisticsApi,
};
