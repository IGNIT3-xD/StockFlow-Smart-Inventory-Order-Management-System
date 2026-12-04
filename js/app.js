// StockFlow — App bootstrap
// Connects theme, navigation, and views.Data / services arrive in Step 2.

window.StockFlow = window.StockFlow || {};

(function () {
  "use strict";

  var PLACEHOLDERS = {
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
    activity: {
      icon: "fa-clock-rotate-left",
      description: "A chronological record of everything that happened.",
    },
  };

  function buildRoutes() {
    var routes = {
      dashboard: {
        title: "Dashboard",
        render: function () {
          return StockFlow.ui.dashboardView.render();
        },
      },
    };

    Object.keys(PLACEHOLDERS).forEach(function (route) {
      var meta = PLACEHOLDERS[route];
      var title = route === "activity" ? "Activity Log" : route.charAt(0).toUpperCase() + route.slice(1);
      routes[route] = {
        title: title,
        render: function () {
          return StockFlow.ui.placeholderView.render(title, meta.description, meta.icon);
        },
      };
    });

    return routes;
  }

  function boot() {
    StockFlow.theme.init();

    StockFlow.navigation.init({
      defaultRoute: "dashboard",
      routes: buildRoutes(),
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
