const THEME_STORAGE_KEY = "study_timer_theme";

const THEME_LABELS = {
    light: {
        icon: "L",
        text: "\u767d\u5929\u6a21\u5f0f",
        aria: "\u5207\u6362\u4e3a\u9ed1\u6697\u6a21\u5f0f",
    },
    dark: {
        icon: "D",
        text: "\u9ed1\u6697\u6a21\u5f0f",
        aria: "\u5207\u6362\u4e3a\u767d\u5929\u6a21\u5f0f",
    },
};

function getPreferredTheme() {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme === "dark" || savedTheme === "light") {
        return savedTheme;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
    const root = document.documentElement;
    const themeToggle = document.getElementById("themeToggle");
    const themeIcon = document.getElementById("themeIcon");
    const themeText = document.getElementById("themeText");
    const labels = THEME_LABELS[theme];

    root.dataset.theme = theme;

    if (themeToggle && themeIcon && themeText) {
        themeToggle.setAttribute("aria-label", labels.aria);
        themeIcon.textContent = labels.icon;
        themeText.textContent = labels.text;
    }

    window.dispatchEvent(new CustomEvent("study-theme-change", { detail: { theme } }));
}

function toggleTheme() {
    const currentTheme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const nextTheme = currentTheme === "dark" ? "light" : "dark";

    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    applyTheme(nextTheme);
}

function initThemeToggle() {
    applyTheme(getPreferredTheme());

    const themeToggle = document.getElementById("themeToggle");
    if (themeToggle) {
        themeToggle.addEventListener("click", toggleTheme);
    }
}

window.studyTimerTheme = {
    applyTheme,
    getPreferredTheme,
    toggleTheme,
};

document.addEventListener("DOMContentLoaded", initThemeToggle);
