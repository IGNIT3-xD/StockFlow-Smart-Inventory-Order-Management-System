/* ==========================================================================
   StockFlow — Notifications
   Lightweight toast messages for success/error/info feedback.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.notifications = (() => {
  "use strict";

  let container = null;
  let hideTimer = null;

  const ensureContainer = () => {
    if (container && document.body.contains(container)) return container;
    container = document.createElement("div");
    container.className = "toast-region";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "true");
    document.body.appendChild(container);
    return container;
  };

  const dismiss = () => {
    if (!container) return;
    const toast = container.querySelector(".toast");
    if (toast) {
      toast.classList.remove("is-visible");
      window.setTimeout(() => toast.remove(), 180);
    }
  };

  const show = (message, type = "info") => {
    const root = ensureContainer();
    root.innerHTML = "";

    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");

    const iconMap = {
      success: "fa-circle-check",
      error: "fa-circle-exclamation",
      warning: "fa-triangle-exclamation",
      info: "fa-circle-info",
    };
    const icon = iconMap[type] || iconMap.info;

    toast.innerHTML = `
      <i class="fa-solid ${icon}" aria-hidden="true"></i>
      <span class="toast-message">${StockFlow.utils.dom.escapeHtml(message)}</span>
      <button type="button" class="toast-close" aria-label="Dismiss notification">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
    `;

    toast.querySelector(".toast-close").addEventListener("click", () => {
      window.clearTimeout(hideTimer);
      dismiss();
    });

    root.appendChild(toast);
    // trigger transition
    requestAnimationFrame(() => toast.classList.add("is-visible"));

    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(dismiss, 3200);
  };

  return {
    show,
    success: (msg) => show(msg, "success"),
    error: (msg) => show(msg, "error"),
    warning: (msg) => show(msg, "warning"),
    info: (msg) => show(msg, "info"),
  };
})();
