/* ==========================================================================
   StockFlow — App bootstrap
   Connects data (load/seed), theme, navigation, and views.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

(() => {
  "use strict";

  const PLACEHOLDERS = {
    products: {
      icon: "fa-box",
      description: "Create, edit, search, and organize your product catalog.",
    },
    inventory: {
      icon: "fa-warehouse",
      description: "Adjust stock levels, thresholds, and review movement history.",
    },
    orders: {
      icon: "fa-cart-shopping",
      description: "Create customer orders and manage their lifecycle.",
    },
  };

  const buildRoutes = () => {
    const routes = {
      dashboard: {
        title: "Dashboard",
        render: () => StockFlow.ui.dashboardView.render(),
      },
      activity: {
        title: "Activity Log",
        render: () => StockFlow.ui.activityView.render(),
        afterRender: () => StockFlow.ui.activityView.afterRender(),
      },
    };

    Object.entries(PLACEHOLDERS).forEach(([route, meta]) => {
      const title = route.charAt(0).toUpperCase() + route.slice(1);
      routes[route] = {
        title,
        render: () => StockFlow.ui.placeholderView.render(title, meta.description, meta.icon),
      };
    });

    return routes;
  };

  const initData = () => {
    let state = StockFlow.storage.load();

    if (!state) {
      state = StockFlow.seed.createSeedState();
      StockFlow.storage.save(state);
      console.info("[StockFlow] Initialized with demo seed data.");
    } else {
      console.info("[StockFlow] Loaded existing state from localStorage.");
    }

    return state;
  };

  const boot = () => {
    initData();

    StockFlow.theme.init();

    StockFlow.navigation.init({
      defaultRoute: "dashboard",
      routes: buildRoutes(),
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
