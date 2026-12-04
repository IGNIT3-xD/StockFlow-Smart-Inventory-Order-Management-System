window.StockFlow = window.StockFlow || {};

StockFlow.theme = (function () {
  "use strict";

  const STORAGE_KEY = "stockflow_theme";
  let root = document.documentElement;

  var toggleBtn = null;
  var iconEl = null;
  var textEl = null;

  function getTheme() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    syncControls(theme);
    
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      /* storage unavailable — theme still applies for this session */
    }
  }

  function syncControls(theme) {
    if (!toggleBtn)
      return;

    var isDark = theme === "dark";
    if (iconEl) {
      iconEl.classList.toggle("fa-moon", !isDark);
      iconEl.classList.toggle("fa-sun", isDark);
    }

    if (textEl) {
      textEl.textContent = isDark ? "Light mode" : "Dark mode";
    }

    toggleBtn.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  function toggle() {
    apply(getTheme() === "dark" ? "light" : "dark");
  }

  function init() {
    toggleBtn = document.getElementById("theme-toggle");
    iconEl = document.getElementById("theme-icon");
    textEl = document.getElementById("theme-text");

    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggle);
    }

    syncControls(getTheme());
  }

  return {
    init: init,
    get: getTheme,
    set: apply,
    toggle: toggle,
  };
})();
