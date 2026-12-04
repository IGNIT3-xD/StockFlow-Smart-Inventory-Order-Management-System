/* ==========================================================================
   StockFlow — Theme
   Toggles [data-theme] on <html>, persists to localStorage.
   Initial value is applied by the inline anti-FOUC script in index.html.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.theme = (() => {
  "use strict";

  const STORAGE_KEY = "stockflow_theme";
  const root = document.documentElement;

  let toggleBtn = null;
  let iconEl = null;
  let textEl = null;

  const getTheme = () => (root.getAttribute("data-theme") === "dark" ? "dark" : "light");

  const syncControls = (theme) => {
    if (!toggleBtn) return;
    const isDark = theme === "dark";
    if (iconEl) {
      iconEl.classList.toggle("fa-moon", !isDark);
      iconEl.classList.toggle("fa-sun", isDark);
    }
    if (textEl) {
      textEl.textContent = isDark ? "Light mode" : "Dark mode";
    }
    toggleBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  };

  const apply = (theme) => {
    root.setAttribute("data-theme", theme);
    syncControls(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* storage unavailable — theme still applies for this session */
    }
  };

  const toggle = () => apply(getTheme() === "dark" ? "light" : "dark");

  const init = () => {
    toggleBtn = document.getElementById("theme-toggle");
    iconEl = document.getElementById("theme-icon");
    textEl = document.getElementById("theme-text");

    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggle);
    }

    syncControls(getTheme());
  };

  return { init, get: getTheme, set: apply, toggle };
})();
