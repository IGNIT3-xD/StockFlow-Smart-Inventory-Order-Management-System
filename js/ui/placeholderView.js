/* ==========================================================================
   StockFlow — Placeholder view
   Shown for modules that are not implemented yet (later steps).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.placeholderView = (function () {
  "use strict";

  /**
   * @param {string} title       Page title (also used as heading)
   * @param {string} description Short explanation of what will live here
   * @param {string} [icon]      Font Awesome icon class name (without fa-solid)
   */
  function render(title, description, icon) {
    return [
      '<div class="page">',

      '  <header class="page-header">',
      "    <div>",
      '      <h2 class="page-title">' + title + "</h2>",
      '      <p class="page-subtitle">' + (description || "Coming soon.") + "</p>",
      "    </div>",
      "  </header>",

      '  <div class="panel">',
      '    <div class="panel-body">',
      '      <div class="empty-state">',
      '        <i class="fa-solid ' + (icon || "fa-wrench") + '"></i>',
      '        <p class="empty-title">' + title + " is on the way</p>",
      '        <p class="empty-text">',
      "          This module is part of the next implementation step.",
      "          The layout, navigation, and theme are already in place.",
      "        </p>",
      '        <a href="#/dashboard" class="btn btn-outline btn-sm" style="margin-top: 8px;">',
      '          <i class="fa-solid fa-arrow-left"></i> Back to Dashboard',
      "        </a>",
      "      </div>",
      "    </div>",
      "  </div>",

      "</div>",
    ].join("");
  }

  return { render: render };
})();
