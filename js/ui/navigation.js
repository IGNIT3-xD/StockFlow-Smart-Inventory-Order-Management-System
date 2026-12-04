//  StockFlow — Navigation
//  Hash router (#/dashboard, #/products, ...), active-link state,
//  topbar title, and mobile/tablet drawer behavior.

window.StockFlow = window.StockFlow || {};

StockFlow.navigation = (function () {
  "use strict";

  var config = null;
  var rootEl = null;
  var titleEl = null;
  var menuBtn = null;
  var backdropEl = null;
  var currentRoute = null;

  function resolveRoute() {
    var hash = (location.hash || "").replace(/^#\/?/, "").trim();
    var known = config.routes[hash];
    if (known)
      return hash;
    return config.defaultRoute;
  }

  function setActiveLink(route) {
    var links = document.querySelectorAll(".nav-link[data-route]");
    for (var i = 0; i < links.length; i++) {
      links[i].classList.toggle("active", links[i].getAttribute("data-route") === route);
    }
  }

  function openDrawer() {
    document.body.classList.add("drawer-open");

    if (menuBtn)
      menuBtn.setAttribute("aria-expanded", "true");

    if (backdropEl)
      backdropEl.hidden = false;
  }

  function closeDrawer() {
    document.body.classList.remove("drawer-open");

    if (menuBtn)
      menuBtn.setAttribute("aria-expanded", "false");

    if (backdropEl)
      backdropEl.hidden = true;
  }

  function isDrawerOpen() {
    return document.body.classList.contains("drawer-open");
  }

  function render() {
    var route = resolveRoute();
    var entry = config.routes[route];

    currentRoute = route;

    if (rootEl) {
      rootEl.innerHTML = entry.render();
      rootEl.scrollTop = 0;
    }

    if (titleEl) {
      titleEl.textContent = entry.title;
    }
    
    document.title = entry.title + " · StockFlow";

    setActiveLink(route);
    closeDrawer();

    if (typeof entry.afterRender === "function") {
      entry.afterRender();
    }
  }

  function bindEvents() {
    window.addEventListener("hashchange", render);

    if (menuBtn) {
      menuBtn.addEventListener("click", function () {
        if (isDrawerOpen()) closeDrawer();
        else openDrawer();
      });
    }

    if (backdropEl) {
      backdropEl.addEventListener("click", closeDrawer);
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isDrawerOpen()) closeDrawer();
    });

    // Close the drawer when a nav link is chosen
    var links = document.querySelectorAll(".nav-link[data-route]");
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener("click", closeDrawer);
    }
  }

  /**
   * @param {Object} options
   * @param {Object} options.routes       map: routeKey -> { title, render(), afterRender?() }
   * @param {string} options.defaultRoute route used for unknown/empty hashes
   */
  function init(options) {
    config = {
      routes: options.routes || {},
      defaultRoute: options.defaultRoute || Object.keys(options.routes || {})[0],
    };

    rootEl = document.getElementById("view-root");
    titleEl = document.getElementById("topbar-title");
    menuBtn = document.getElementById("menu-btn");
    backdropEl = document.getElementById("sidebar-backdrop");

    if (!rootEl) {
      console.error("[StockFlow] Missing #view-root element.");
      return;
    }

    bindEvents();
    render();
  }

  return {
    init: init,
    render: render,
    getCurrentRoute: function () {
      return currentRoute;
    },
    closeDrawer: closeDrawer,
  };
})();
