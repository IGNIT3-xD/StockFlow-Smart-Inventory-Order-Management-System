/* ==========================================================================
   StockFlow — Dashboard view
   Dynamic overview: metrics, recent orders, top sellers, low-stock alerts.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.dashboardView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;

  const getState = () => StockFlow.storage.get() || {};

  const getCurrency = (state) => state?.settings?.currency || C.DEFAULT_CURRENCY;

  const isActiveProduct = (p) => p && !p.isArchived;

  const formatDate = (iso) => {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    try {
      return d.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch (e) {
      return d.toISOString().slice(0, 10);
    }
  };

  const formatPageDate = () => {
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

  const statusBadge = (status) => {
    const map = {
      [C.ORDER_STATUSES.PENDING]: "badge-warning",
      [C.ORDER_STATUSES.PROCESSING]: "badge-info",
      [C.ORDER_STATUSES.COMPLETED]: "badge-success",
      [C.ORDER_STATUSES.CANCELLED]: "badge-danger",
    };
    const cls = map[status] || "badge-neutral";
    return `<span class="badge ${cls}">${D.escapeHtml(status || "Unknown")}</span>`;
  };

  const stockBadge = (product) => {
    if (product.stock === 0) return '<span class="badge badge-danger">Out of stock</span>';
    if (product.stock <= product.lowStockThreshold) return '<span class="badge badge-warning">Low stock</span>';
    return '<span class="badge badge-success">In stock</span>';
  };

  const computeDashboard = (state) => {
    const products = (state.products || []).filter(isActiveProduct);
    const orders = (state.orders || []).slice();
    const currency = getCurrency(state);

    const totalProducts = products.length;
    const totalOrders = orders.length;
    const completedOrders = orders.filter((o) => o.status === C.ORDER_STATUSES.COMPLETED);
    const totalRevenue = completedOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);

    const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
    const outOfStockProducts = products.filter((p) => p.stock === 0);

    const recentOrders = orders
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);

    // Calculate revenue for last 7 days
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      return d;
    }).reverse();

    const revenueByDay = last7Days.map((day) => {
      const dayEnd = new Date(day);
      dayEnd.setDate(dayEnd.getDate() + 1);
      
      const dayRevenue = orders
        .filter((o) => o.status === C.ORDER_STATUSES.COMPLETED)
        .filter((o) => {
          const d = new Date(o.createdAt);
          return d >= day && d < dayEnd;
        })
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
      
      return {
        date: day.toLocaleDateString(undefined, { weekday: "short" }),
        revenue: dayRevenue,
      };
    });

    const salesMap = new Map();
    orders.forEach((order) => {
      if (order.status === C.ORDER_STATUSES.CANCELLED) return;
      (order.items || []).forEach((item) => {
        const key = item.productId || item.sku || item.productName;
        if (!key) return;
        const existing = salesMap.get(key) || {
          productId: item.productId || "",
          name: item.productName || "Unknown product",
          sku: item.sku || "",
          quantitySold: 0,
          revenue: 0,
        };
        const qty = Number(item.quantity) || 0;
        const lineRevenue = Number(item.lineTotal);
        existing.quantitySold += qty;
        existing.revenue += Number.isFinite(lineRevenue)
          ? lineRevenue
          : (Number(item.unitPrice) || 0) * qty;
        if (!existing.name && item.productName) existing.name = item.productName;
        if (!existing.sku && item.sku) existing.sku = item.sku;
        salesMap.set(key, existing);
      });
    });

    const productById = new Map(products.map((p) => [p.id, p]));
    const topProducts = [...salesMap.values()]
      .map((entry) => {
        const live = entry.productId ? productById.get(entry.productId) : null;
        return {
          ...entry,
          name: (live && live.name) || entry.name,
          sku: (live && live.sku) || entry.sku,
          isArchived: !live && !!entry.productId,
        };
      })
      .sort((a, b) => b.quantitySold - a.quantitySold || b.revenue - a.revenue || a.name.localeCompare(b.name))
      .slice(0, 5);

    const lowStockItems = products
      .filter((p) => p.stock === 0 || p.stock <= p.lowStockThreshold)
      .sort((a, b) => {
        const aOut = a.stock === 0 ? 0 : 1;
        const bOut = b.stock === 0 ? 0 : 1;
        return aOut - bOut || a.stock - b.stock || a.name.localeCompare(b.name);
      })
      .slice(0, 8);

    return {
      currency,
      totalProducts,
      totalOrders,
      totalRevenue,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      recentOrders,
      topProducts,
      lowStockItems,
      revenueByDay,
    };
  };

  const statCard = ({ label, value, valueText, hint, icon, modifier = "", format = "int" }) => `
    <article class="stat-card dashboard-anim">
      <div class="stat-card-top">
        <span class="stat-label">${D.escapeHtml(label)}</span>
        <span class="stat-icon${modifier ? ` ${modifier}` : ""}">
          <i class="fa-solid ${icon}" aria-hidden="true"></i>
        </span>
      </div>
      <div>
        <p class="stat-value" data-countup="${D.escapeHtml(String(value))}" data-countup-format="${D.escapeHtml(format)}">${D.escapeHtml(valueText)}</p>
        <p class="stat-hint">${D.escapeHtml(hint)}</p>
      </div>
    </article>`;

  const emptyState = (icon, title, text) => `
    <div class="empty-state">
      <i class="fa-solid ${icon}" aria-hidden="true"></i>
      <p class="empty-title">${D.escapeHtml(title)}</p>
      <p class="empty-text">${D.escapeHtml(text)}</p>
    </div>`;

  const recentOrdersHtml = (orders, currency) => {
    if (!orders.length) {
      return emptyState("fa-cart-shopping", "No orders yet", "Orders will appear here once they are created.");
    }

    return `
      <div class="table-wrap">
        <table class="table dashboard-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Status</th>
              <th class="num">Total</th>
            </tr>
          </thead>
          <tbody>
            ${orders.map((order) => `
              <tr>
                <td>
                  <a class="dashboard-link" href="#/orders">
                    <span class="product-name">#${D.escapeHtml(order.orderNumber || "—")}</span>
                  </a>
                </td>
                <td>
                  <div class="product-cell">
                    <span class="product-name">${D.escapeHtml(order.customer?.name || "Unknown")}</span>
                    <span class="product-sku">${D.escapeHtml(order.customer?.email || order.customer?.phone || "No contact")}</span>
                  </div>
                </td>
                <td class="date-cell">${D.escapeHtml(formatDate(order.createdAt))}</td>
                <td>${statusBadge(order.status)}</td>
                <td class="num"><strong>${D.escapeHtml(F.formatCurrency(order.total || 0, currency))}</strong></td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  };

  const topProductsHtml = (items, currency) => {
    if (!items.length) {
      return emptyState("fa-arrow-trend-up", "No sales yet", "Best sellers will show up after orders are placed.");
    }

    return `
      <div class="table-wrap">
        <table class="table dashboard-table">
          <thead>
            <tr>
              <th>Product</th>
              <th class="num">Sold</th>
              <th class="num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item, index) => `
              <tr>
                <td>
                  <div class="dashboard-product">
                    <span class="dashboard-rank" aria-label="Rank ${index + 1}">${index + 1}</span>
                    <div class="product-cell">
                      <span class="product-name">${D.escapeHtml(item.name)}</span>
                      <span class="product-sku">${D.escapeHtml(item.sku || (item.isArchived ? "Archived product" : "—"))}</span>
                    </div>
                  </div>
                </td>
                <td class="num"><span class="badge badge-primary">${item.quantitySold}</span></td>
                <td class="num">${D.escapeHtml(F.formatCurrency(item.revenue || 0, currency))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  };

  const lowStockHtml = (items) => {
    if (!items.length) {
      return emptyState(
        "fa-circle-check",
        "Stock levels look healthy",
        "Products at or below their low-stock threshold will be listed here."
      );
    }

    return `
      <div class="table-wrap">
        <table class="table dashboard-table">
          <thead>
            <tr>
              <th>Product</th>
              <th class="num">Stock</th>
              <th class="num">Threshold</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((product) => `
              <tr>
                <td>
                  <div class="product-cell">
                    <span class="product-name">${D.escapeHtml(product.name)}</span>
                    <span class="product-sku">${D.escapeHtml(product.sku || "—")}</span>
                  </div>
                </td>
                <td class="num ${product.stock === 0 ? "text-danger" : "text-warning"}"><strong>${product.stock}</strong></td>
                <td class="num">${product.lowStockThreshold}</td>
                <td>${stockBadge(product)}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`;
  };

  const render = () => {
    const state = getState();
    const data = computeDashboard(state);
    const revenueText = F.formatCurrency(data.totalRevenue, data.currency);
    const lowStockHint = data.outOfStockCount > 0
      ? `${data.outOfStockCount} out of stock`
      : "Products at or below threshold";

    return `
      <div class="page dashboard-page">
        <header class="page-header dashboard-anim">
          <div>
            <h2 class="page-title">Dashboard</h2>
            <p class="page-subtitle">Overview of your store performance</p>
          </div>
          <p class="page-meta" id="dashboard-date">${D.escapeHtml(formatPageDate())}</p>
        </header>

        <section class="stat-grid" aria-label="Key metrics">
          ${statCard({
            label: "Total Products",
            value: data.totalProducts,
            valueText: String(data.totalProducts),
            hint: "Active products in catalog",
            icon: "fa-box",
            format: "int",
          })}
          ${statCard({
            label: "Total Orders",
            value: data.totalOrders,
            valueText: String(data.totalOrders),
            hint: "All orders, including cancelled",
            icon: "fa-receipt",
            format: "int",
          })}
          ${statCard({
            label: "Total Revenue",
            value: data.totalRevenue,
            valueText: revenueText,
            hint: "Completed orders only",
            icon: "fa-dollar-sign",
            modifier: "stat-icon--success",
            format: "currency",
          })}
          ${statCard({
            label: "Low Stock",
            value: data.lowStockCount,
            valueText: String(data.lowStockCount),
            hint: lowStockHint,
            icon: "fa-triangle-exclamation",
            modifier: "stat-icon--warning",
            format: "int",
          })}
        </section>

        <section class="panel-grid" aria-label="Dashboard panels">
          <div class="panel panel--wide dashboard-anim">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Recent Orders</h3>
                <p class="panel-subtitle">Latest customer orders</p>
              </div>
              <a href="#/orders" class="btn btn-ghost btn-sm">View all</a>
            </div>
            <div class="panel-body panel-body--flush">
              ${recentOrdersHtml(data.recentOrders, data.currency)}
            </div>
          </div>

          <div class="panel dashboard-anim">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Top-Selling Products</h3>
                <p class="panel-subtitle">By quantity sold (non-cancelled orders)</p>
              </div>
            </div>
            <div class="panel-body panel-body--flush">
              ${topProductsHtml(data.topProducts, data.currency)}
            </div>
          </div>

          <div class="panel panel--full dashboard-anim">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Revenue Overview</h3>
                <p class="panel-subtitle">Last 7 days revenue (completed orders)</p>
              </div>
            </div>
            <div class="panel-body">
              <canvas id="revenue-chart" style="max-height: 300px;"></canvas>
            </div>
          </div>

          <div class="panel panel--full dashboard-anim">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Low-Stock Alerts</h3>
                <p class="panel-subtitle">Products needing a restock</p>
              </div>
              <a href="#/inventory" class="btn btn-ghost btn-sm">Inventory</a>
            </div>
            <div class="panel-body panel-body--flush">
              ${lowStockHtml(data.lowStockItems)}
            </div>
          </div>
        </section>
      </div>`;
  };

  let revenueChartInstance = null;

  const renderRevenueChart = (data, currency) => {
    const canvas = document.getElementById("revenue-chart");
    if (!canvas || typeof Chart === "undefined") return;

    if (revenueChartInstance) {
      revenueChartInstance.destroy();
      revenueChartInstance = null;
    }

    const styles = getComputedStyle(document.documentElement);
    const primaryColor = styles.getPropertyValue("--primary").trim() || "#f97316";
    const textColor = styles.getPropertyValue("--text-secondary").trim() || "#78716c";
    const gridColor = styles.getPropertyValue("--border-color").trim() || "#e7e5e4";

    const ctx = canvas.getContext("2d");
    revenueChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels: data.map((d) => d.date),
        datasets: [
          {
            label: "Revenue",
            data: data.map((d) => d.revenue),
            backgroundColor: primaryColor,
            borderRadius: 6,
            maxBarThickness: 42,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `Revenue: ${F.formatCurrency(context.parsed.y, currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor },
          },
          y: {
            beginAtZero: true,
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              callback: (value) => F.formatCurrency(value, currency),
            },
          },
        },
      },
    });
  };

  const animateCountups = () => {
    const root = D.qs(".dashboard-page");
    if (!root) return;

    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const currency = getCurrency(getState());
    const nodes = D.qsa("[data-countup]", root);

    nodes.forEach((node) => {
      const raw = Number(node.getAttribute("data-countup"));
      const format = node.getAttribute("data-countup-format") || "int";
      const target = Number.isFinite(raw) ? raw : 0;
      const renderValue = (value) => {
        if (format === "currency") {
          node.textContent = F.formatCurrency(value, currency);
        } else {
          node.textContent = String(Math.round(value));
        }
      };

      if (reduceMotion || target === 0) {
        renderValue(target);
        return;
      }

      const duration = 700;
      const start = performance.now();
      const from = 0;

      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = from + (target - from) * eased;
        renderValue(progress >= 1 ? target : current);
        if (progress < 1) requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    });
  };

  const afterRender = () => {
    animateCountups();
    const state = getState();
    const data = computeDashboard(state);
    renderRevenueChart(data.revenueByDay, data.currency);
  };

  return { render, afterRender };
})();
