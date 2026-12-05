/* ==========================================================================
   StockFlow — Navigation
   Hash router (#/dashboard, #/products, ...), active-link state,
   topbar title, and mobile/tablet drawer behavior.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.navigation = (() => {
  "use strict";

  let config = null;
  let rootEl = null;
  let titleEl = null;
  let actionsEl = null;
  let menuBtn = null;
  let backdropEl = null;
  let currentRoute = null;

  const resolveRoute = () => {
    const hash = (location.hash || "").replace(/^#\/?/, "").trim();
    return config.routes[hash] ? hash : config.defaultRoute;
  };

  const setActiveLink = (route) => {
    document.querySelectorAll(".nav-link[data-route]").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === route);
    });
  };

  const openDrawer = () => {
    document.body.classList.add("drawer-open");
    menuBtn?.setAttribute("aria-expanded", "true");
    if (backdropEl) backdropEl.hidden = false;
  };

  const closeDrawer = () => {
    document.body.classList.remove("drawer-open");
    menuBtn?.setAttribute("aria-expanded", "false");
    if (backdropEl) backdropEl.hidden = true;
  };

  const isDrawerOpen = () => document.body.classList.contains("drawer-open");

  const render = () => {
    const route = resolveRoute();
    const entry = config.routes[route];

    currentRoute = route;

    if (actionsEl) {
      actionsEl.innerHTML = "";
    }

    if (rootEl) {
      rootEl.innerHTML = entry.render();
      rootEl.scrollTop = 0;
    }

    if (titleEl) {
      titleEl.textContent = entry.title;
    }
    document.title = `${entry.title} - StockFlow`;

    setActiveLink(route);
    closeDrawer();

    if (typeof entry.afterRender === "function") {
      entry.afterRender();
    }
  };

  const bindEvents = () => {
    window.addEventListener("hashchange", render);

    menuBtn?.addEventListener("click", () => {
      if (isDrawerOpen()) closeDrawer();
      else openDrawer();
    });

    backdropEl?.addEventListener("click", closeDrawer);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isDrawerOpen()) closeDrawer();
    });

    // Close the drawer when a nav link is chosen
    document.querySelectorAll(".nav-link[data-route]").forEach((link) => {
      link.addEventListener("click", closeDrawer);
    });
  };

  /**
   * @param {Object} options
   * @param {Object} options.routes       map: routeKey -> { title, render(), afterRender?() }
   * @param {string} options.defaultRoute route used for unknown/empty hashes
   */
  const init = (options) => {
    const routes = options.routes || {};
    config = {
      routes,
      defaultRoute: options.defaultRoute || Object.keys(routes)[0],
    };

    rootEl = document.getElementById("view-root");
    titleEl = document.getElementById("topbar-title");
    actionsEl = document.getElementById("topbar-actions-slot");
    menuBtn = document.getElementById("menu-btn");
    backdropEl = document.getElementById("sidebar-backdrop");

    if (!rootEl) {
      console.error("[StockFlow] Missing #view-root element.");
      return;
    }

    bindEvents();
    render();
  };

  return {
    init,
    render,
    getCurrentRoute: () => currentRoute,
    closeDrawer,
  };
})();
