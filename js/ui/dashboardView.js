/* ==========================================================================
   StockFlow — Dashboard view
   Step 1: static placeholder layout. Metrics are wired to real data later.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.dashboardView = (() => {
  "use strict";

  const formatDate = () => {
    try {
      return new Date().toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch (e) {
      return "";
    }
  };

  const statCard = ({ label, value, hint, icon, modifier = "" }) => `
    <article class="stat-card">
      <div class="stat-card-top">
        <span class="stat-label">${label}</span>
        <span class="stat-icon${modifier ? ` ${modifier}` : ""}">
          <i class="fa-solid ${icon}"></i>
        </span>
      </div>
      <div>
        <p class="stat-value">${value}</p>
        <p class="stat-hint">${hint}</p>
      </div>
    </article>`;

  const emptyState = (icon, title, text) => `
    <div class="empty-state">
      <i class="fa-solid ${icon}"></i>
      <p class="empty-title">${title}</p>
      <p class="empty-text">${text}</p>
    </div>`;

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Dashboard</h2>
          <p class="page-subtitle">Overview of your store performance</p>
        </div>
        <p class="page-meta" id="dashboard-date">${formatDate()}</p>
      </header>

      <section class="stat-grid" aria-label="Key metrics">
        ${statCard({
          label: "Total Products",
          value: "—",
          hint: "Active products in catalog",
          icon: "fa-box",
        })}
        ${statCard({
          label: "Total Orders",
          value: "—",
          hint: "All orders to date",
          icon: "fa-receipt",
        })}
        ${statCard({
          label: "Total Revenue",
          value: "—",
          hint: "Completed orders only",
          icon: "fa-dollar-sign",
          modifier: "stat-icon--success",
        })}
        ${statCard({
          label: "Low Stock",
          value: "—",
          hint: "Products at or below threshold",
          icon: "fa-triangle-exclamation",
          modifier: "stat-icon--warning",
        })}
      </section>

      <section class="panel-grid" aria-label="Dashboard panels">
        <div class="panel panel--wide">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Recent Orders</h3>
              <p class="panel-subtitle">Latest customer orders</p>
            </div>
            <a href="#/orders" class="btn btn-ghost btn-sm">View all</a>
          </div>
          <div class="panel-body panel-body--flush">
            ${emptyState("fa-cart-shopping", "No orders yet", "Orders will appear here once they are created.")}
          </div>
        </div>

        <div class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Top-Selling Products</h3>
              <p class="panel-subtitle">By quantity sold</p>
            </div>
          </div>
          <div class="panel-body panel-body--flush">
            ${emptyState("fa-arrow-trend-up", "No sales yet", "Best sellers will show up after orders are completed.")}
          </div>
        </div>

        <div class="panel panel--full">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Low-Stock Alerts</h3>
              <p class="panel-subtitle">Products needing a restock</p>
            </div>
            <a href="#/inventory" class="btn btn-ghost btn-sm">Inventory</a>
          </div>
          <div class="panel-body panel-body--flush">
            ${emptyState(
              "fa-circle-check",
              "Stock levels look healthy",
              "Products at or below their low-stock threshold will be listed here."
            )}
          </div>
        </div>
      </section>
    </div>`;

  return { render };
})();
