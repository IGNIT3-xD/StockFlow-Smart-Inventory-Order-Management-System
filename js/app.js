/* ==========================================================================
   StockFlow — App bootstrap
   Connects data (load/seed), theme, navigation, and views.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

(() => {
  "use strict";

  const PLACEHOLDERS = {};

  const buildRoutes = () => {
    const routes = {
      dashboard: {
        title: "Dashboard",
        render: () => StockFlow.ui.dashboardView.render(),
        afterRender: () => StockFlow.ui.dashboardView.afterRender(),
      },
      products: {
        title: "Products",
        render: () => StockFlow.ui.productsView.render(),
        afterRender: () => StockFlow.ui.productsView.afterRender(),
      },
      inventory: {
        title: "Inventory",
        render: () => StockFlow.ui.inventoryView.render(),
        afterRender: () => StockFlow.ui.inventoryView.afterRender(),
      },
      orders: {
        title: "Orders",
        render: () => StockFlow.ui.ordersView.render(),
        afterRender: () => StockFlow.ui.ordersView.afterRender(),
      },
      archive: {
        title: "Archive",
        render: () => StockFlow.ui.archiveView.render(),
        afterRender: () => StockFlow.ui.archiveView.afterRender(),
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
      const purge = StockFlow.productService.purgeExpiredArchived();
      if (purge && purge.purged > 0) {
        console.info(`[StockFlow] Purged ${purge.purged} expired archived product(s).`);
      } else {
        console.info("[StockFlow] Loaded existing state from localStorage.");
      }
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
