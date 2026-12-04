/* ==========================================================================
   StockFlow — DOM helpers
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.utils = StockFlow.utils || {};

StockFlow.utils.dom = (() => {
  "use strict";

  const qs = (selector, root) => (root || document).querySelector(selector);

  const qsa = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  /** Escapes user-provided text before it goes into an HTML string. */
  const escapeHtml = (value) => {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  const clear = (el) => {
    if (el) el.innerHTML = "";
    return el;
  };

  return { qs, qsa, escapeHtml, clear };
})();
