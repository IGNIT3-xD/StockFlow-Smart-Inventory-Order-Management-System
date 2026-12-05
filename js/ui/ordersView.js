/* ==========================================================================
   StockFlow — Orders view
   Create/search/filter/update/cancel orders with snapshot + stock rules.
   All mutations delegate to orderService (owns validation + activity).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.ordersView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;
  const orders = StockFlow.orderService;
  const productService = StockFlow.productService;
  const notify = StockFlow.ui.notifications;

  const PAGE_SIZE = 6;

  const filters = {
    query: "",
    status: "all",
    sort: "newest",
    page: 1,
  };

  const createDraft = {
    customer: { name: "", email: "", phone: "" },
    items: [{ productId: "", quantity: "1" }],
  };

  const getCurrency = () => {
    const state = StockFlow.storage.get();
    return state?.settings?.currency || C.DEFAULT_CURRENCY;
  };

  const getRows = () => orders.query(filters);
  const totalPagesFor = (count) => Math.max(1, Math.ceil(count / PAGE_SIZE));

  const hasActiveFilters = () => filters.query.trim() !== "" || filters.status !== "all";

  const statusBadge = (status) => {
    switch (status) {
      case C.ORDER_STATUSES.PENDING:
        return '<span class="badge badge-warning">Pending</span>';
      case C.ORDER_STATUSES.PROCESSING:
        return '<span class="badge badge-info">Processing</span>';
      case C.ORDER_STATUSES.COMPLETED:
        return '<span class="badge badge-success">Completed</span>';
      case C.ORDER_STATUSES.CANCELLED:
        return '<span class="badge badge-danger">Cancelled</span>';
      default:
        return `<span class="badge badge-neutral">${D.escapeHtml(status || "Unknown")}</span>`;
    }
  };

  const fmtMoney = (amount) => D.escapeHtml(F.formatCurrency(amount, getCurrency()));

  const itemsCount = (order) => (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);

  const getActiveProducts = () =>
    productService.getActive().slice().sort((a, b) => a.name.localeCompare(b.name));

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Orders</h2>
          <p class="page-subtitle">Create and manage customer orders</p>
        </div>
        <p class="page-meta" id="orders-count" aria-live="polite"></p>
      </header>

      <section class="panel">
        <div class="panel-header products-toolbar orders-toolbar">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input type="search" id="order-search" class="form-input activity-search" placeholder="Search by order # or customer..." aria-label="Search orders" />
          </label>

          <select id="order-status-filter" class="form-select activity-select" aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="${C.ORDER_STATUSES.PENDING}">Pending</option>
            <option value="${C.ORDER_STATUSES.PROCESSING}">Processing</option>
            <option value="${C.ORDER_STATUSES.COMPLETED}">Completed</option>
            <option value="${C.ORDER_STATUSES.CANCELLED}">Cancelled</option>
          </select>

          <select id="order-sort" class="form-select activity-select" aria-label="Sort orders">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="total_desc">Total (high to low)</option>
            <option value="total_asc">Total (low to high)</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="orders-table-wrap" class="table-wrap"></div>
        </div>

        <div id="orders-pagination" class="pagination" hidden></div>
      </section>
    </div>

    <div id="order-modal" class="modal" hidden>
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-dialog modal-dialog--wide" role="dialog" aria-modal="true" aria-labelledby="order-modal-title">
        <div class="modal-header">
          <div>
            <h3 class="modal-title" id="order-modal-title">Order</h3>
            <p class="modal-subtitle" id="order-modal-subtitle"></p>
          </div>
          <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="modal-body" id="order-modal-body"></div>
        <div class="modal-footer" id="order-modal-footer"></div>
      </div>
    </div>`;

  const rowActionsHtml = (order) => {
    const actions = [];
    actions.push(`
      <button type="button" class="btn-icon" data-action="view-order" data-id="${D.escapeHtml(order.id)}" aria-label="View ${D.escapeHtml(order.orderNumber)}" title="View details">
        <i class="fa-solid fa-eye" aria-hidden="true"></i>
      </button>`);

    const next = C.ORDER_TRANSITIONS[order.status] || [];
    if (next.includes(C.ORDER_STATUSES.PROCESSING)) {
      actions.push(`
        <button type="button" class="btn-icon" data-action="status-order" data-id="${D.escapeHtml(order.id)}" data-next="${C.ORDER_STATUSES.PROCESSING}" aria-label="Mark ${D.escapeHtml(order.orderNumber)} as processing" title="Mark as Processing">
          <i class="fa-solid fa-play" aria-hidden="true"></i>
        </button>`);
    }
    if (next.includes(C.ORDER_STATUSES.COMPLETED)) {
      actions.push(`
        <button type="button" class="btn-icon btn-icon--success" data-action="status-order" data-id="${D.escapeHtml(order.id)}" data-next="${C.ORDER_STATUSES.COMPLETED}" aria-label="Mark ${D.escapeHtml(order.orderNumber)} as completed" title="Mark as Completed">
          <i class="fa-solid fa-check" aria-hidden="true"></i>
        </button>`);
    }
    if (next.includes(C.ORDER_STATUSES.CANCELLED)) {
      actions.push(`
        <button type="button" class="btn-icon btn-icon--danger" data-action="cancel-order" data-id="${D.escapeHtml(order.id)}" aria-label="Cancel ${D.escapeHtml(order.orderNumber)}" title="Cancel order">
          <i class="fa-solid fa-ban" aria-hidden="true"></i>
        </button>`);
    }

    return `<div class="row-actions">${actions.join("")}</div>`;
  };

  const orderRowHtml = (order) => {
    const count = itemsCount(order);
    return `
      <tr data-order-id="${D.escapeHtml(order.id)}">
        <td>
          <div class="product-cell">
            <span class="product-name">#${D.escapeHtml(order.orderNumber)}</span>
            <span class="product-sku">${D.escapeHtml(F.formatDateTime(order.createdAt))}</span>
          </div>
        </td>
        <td>
          <div class="product-cell">
            <span class="product-name">${D.escapeHtml(order.customer?.name || "—")}</span>
            <span class="product-sku">${D.escapeHtml(order.customer?.email || order.customer?.phone || "")}</span>
          </div>
        </td>
        <td class="num">${count} ${count === 1 ? "item" : "items"}</td>
        <td class="num">${fmtMoney(order.total)}</td>
        <td>${statusBadge(order.status)}</td>
        <td class="actions-cell">${rowActionsHtml(order)}</td>
      </tr>`;
  };

  const ordersTableHtml = (items) => `
    <table class="table orders-table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Customer</th>
          <th class="num">Items</th>
          <th class="num">Total</th>
          <th>Status</th>
          <th class="actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>${items.map(orderRowHtml).join("")}</tbody>
    </table>`;

  const emptyHtml = () => {
    if (hasActiveFilters()) {
      return `
        <div class="empty-state">
          <i class="fa-solid fa-magnifying-glass"></i>
          <p class="empty-title">No matching orders</p>
          <p class="empty-text">Try a different search or clear the filters.</p>
          <button type="button" class="btn btn-outline btn-sm" data-action="clear-order-filters">
            <i class="fa-solid fa-xmark"></i> Clear filters
          </button>
        </div>`;
    }
    return `
      <div class="empty-state">
        <i class="fa-solid fa-cart-shopping"></i>
        <p class="empty-title">No orders yet</p>
        <p class="empty-text">Create your first customer order to start tracking sales.</p>
        <button type="button" class="btn btn-primary btn-sm" data-action="open-create-order">
          <i class="fa-solid fa-plus"></i> New order
        </button>
      </div>`;
  };

  const pageNumbersHtml = (page, totalPages) => {
    let pages;
    if (totalPages <= 7) {
      pages = Array.from({ length: totalPages }, (_, i) => i + 1);
    } else {
      const wanted = new Set([1, totalPages, page, page - 1, page + 1]);
      pages = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    }
    let html = "";
    let prev = 0;
    pages.forEach((p) => {
      if (p - prev > 1) html += '<span class="pagination-ellipsis" aria-hidden="true">…</span>';
      html += `<button type="button" class="btn btn-outline btn-sm pagination-page${p === page ? " is-active" : ""}" data-page="${p}" aria-label="Page ${p}" ${p === page ? 'aria-current="page"' : ""}>${p}</button>`;
      prev = p;
    });
    return html;
  };

  const paginationHtml = (page, totalPages) => `
    <button type="button" class="btn btn-outline btn-sm pagination-nav" data-page="prev" aria-label="Previous page" ${page <= 1 ? "disabled" : ""}>‹ Prev</button>
    <div class="pagination-pages">${pageNumbersHtml(page, totalPages)}</div>
    <button type="button" class="btn btn-outline btn-sm pagination-nav" data-page="next" aria-label="Next page" ${page >= totalPages ? "disabled" : ""}>Next ›</button>
    <span class="pagination-info">Page ${page} of ${totalPages}</span>`;
  /* ---------------------------------------------------------------------- */
  /* Update                                                                 */
  /* ---------------------------------------------------------------------- */

  const update = () => {
    const wrap = D.qs("#orders-table-wrap");
    const countEl = D.qs("#orders-count");
    const pagEl = D.qs("#orders-pagination");
    if (!wrap) return;

    const all = getRows();
    const totalPages = totalPagesFor(all.length);
    if (filters.page > totalPages) filters.page = totalPages;
    if (filters.page < 1) filters.page = 1;

    const start = (filters.page - 1) * PAGE_SIZE;
    const pageItems = all.slice(start, start + PAGE_SIZE);

    if (countEl) {
      const total = orders.getAll().length;
      countEl.textContent = hasActiveFilters()
        ? `${all.length} of ${total} ${total === 1 ? "order" : "orders"}`
        : `${total} ${total === 1 ? "order" : "orders"}`;
    }

    wrap.innerHTML = pageItems.length ? ordersTableHtml(pageItems) : emptyHtml();

    if (pagEl) {
      const show = all.length > PAGE_SIZE;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(filters.page, totalPages) : "";
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Modal helpers                                                          */
  /* ---------------------------------------------------------------------- */

  const modal = () => D.qs("#order-modal");
  const modalBody = () => D.qs("#order-modal-body");
  const modalFooter = () => D.qs("#order-modal-footer");

  const closeModal = () => {
    const m = modal();
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("modal-open");
  };

  const openModal = ({ title, subtitle, bodyHtml, footerHtml, wide = false }) => {
    D.qs("#order-modal-title").textContent = title;
    D.qs("#order-modal-subtitle").textContent = subtitle || "";
    modalBody().innerHTML = bodyHtml;
    modalFooter().innerHTML = footerHtml;
    const dialog = modal().querySelector(".modal-dialog");
    dialog.classList.toggle("modal-dialog--wide", wide);
    modal().hidden = false;
    document.body.classList.add("modal-open");

    modal().querySelectorAll("[data-modal-close]").forEach((btn) => {
      btn.addEventListener("click", closeModal);
    });

    const first = modalBody().querySelector("input, select, textarea, button");
    if (first) first.focus();
  };

  const showErrors = (errors = {}) => {
    Object.entries(errors).forEach(([key, message]) => {
      if (key === "lineItems" && typeof message === "object") {
        Object.entries(message).forEach(([index, lineErrors]) => {
          Object.entries(lineErrors || {}).forEach(([field, msg]) => {
            const el = D.qs(`[data-line-error="${index}:${field}"]`, modal());
            if (el) el.textContent = msg;
          });
        });
        return;
      }
      if (key === "shortage") return;
      const el = D.qs(`[data-error="${key}"]`, modal());
      if (el) el.textContent = typeof message === "string" ? message : "";
    });
  };

  const clearErrors = () => {
    D.qsa("[data-error], [data-line-error]", modal()).forEach((el) => { el.textContent = ""; });
  };
  /* ---------------------------------------------------------------------- */
  /* Create order modal                                                     */
  /* ---------------------------------------------------------------------- */

  const resetDraft = () => {
    createDraft.customer = { name: "", email: "", phone: "" };
    createDraft.items = [{ productId: "", quantity: "1" }];
  };

  const readDraftFromForm = () => {
    const m = modal();
    if (!m) return;
    createDraft.customer.name = D.qs("#order-customer-name", m)?.value || "";
    createDraft.customer.email = D.qs("#order-customer-email", m)?.value || "";
    createDraft.customer.phone = D.qs("#order-customer-phone", m)?.value || "";

    const rows = D.qsa("[data-line-index]", m);
    createDraft.items = rows.map((row) => {
      const index = Number(row.getAttribute("data-line-index"));
      return {
        productId: D.qs(`[data-line-product="${index}"]`, m)?.value || "",
        quantity: D.qs(`[data-line-qty="${index}"]`, m)?.value || "1",
      };
    });
    if (createDraft.items.length === 0) createDraft.items = [{ productId: "", quantity: "1" }];
  };

  const productOptionLabel = (p) => {
    const stockLabel = p.stock === 0 ? "out of stock" : `${p.stock} in stock`;
    return `${p.name} (${p.sku}) — ${F.formatCurrency(p.price, getCurrency())} • ${stockLabel}`;
  };

  const lineRowHtml = (line, index, products) => {
    const selected = products.find((p) => p.id === line.productId) || null;
    const options = ['<option value="">Select a product...</option>'];
    products.forEach((p) => {
      const isSelected = p.id === line.productId;
      const disabled = p.stock === 0 && !isSelected ? " disabled" : "";
      options.push(
        `<option value="${D.escapeHtml(p.id)}"${isSelected ? " selected" : ""}${disabled}>${D.escapeHtml(productOptionLabel(p))}</option>`
      );
    });

    const unitPrice = selected ? F.formatCurrency(selected.price, getCurrency()) : "—";
    const qtyNum = Number(line.quantity);
    const lineTotal = selected && Number.isInteger(qtyNum) && qtyNum > 0 ? F.formatCurrency(F.roundMoney(selected.price * qtyNum), getCurrency()) : "—";
    const stockHint = selected
      ? (selected.stock === 0
          ? '<span class="field-hint is-error">Out of stock.</span>'
          : `<span class="field-hint">${selected.stock} available</span>`)
      : '<span class="field-hint">Choose a product.</span>';

    return `
      <div class="order-line" data-line-index="${index}">
        <div class="order-line-main">
          <label class="field order-line-product">
            <span class="field-label">Product <span class="req">*</span></span>
            <select class="form-select" data-line-product="${index}">
              ${options.join("")}
            </select>
            <span class="field-error" data-line-error="${index}:productId"></span>
          </label>

          <label class="field order-line-qty">
            <span class="field-label">Qty <span class="req">*</span></span>
            <input type="number" min="1" step="1" class="form-input" value="${D.escapeHtml(String(line.quantity ?? "1"))}" data-line-qty="${index}" />
            <span class="field-error" data-line-error="${index}:quantity"></span>
          </label>

          <div class="order-line-meta">
            <div class="order-line-meta-item">
              <span class="detail-label">Unit price</span>
              <span class="detail-value" data-line-unit="${index}">${D.escapeHtml(unitPrice)}</span>
            </div>
            <div class="order-line-meta-item">
              <span class="detail-label">Line total</span>
              <span class="detail-value" data-line-total="${index}">${D.escapeHtml(lineTotal)}</span>
            </div>
          </div>

          <div class="order-line-remove">
            <button type="button" class="btn-icon btn-icon--danger" data-action="remove-line" data-index="${index}" aria-label="Remove item ${index + 1}" title="Remove item" ${createDraft.items.length === 1 ? "disabled" : ""}>
              <i class="fa-solid fa-trash" aria-hidden="true"></i>
            </button>
          </div>
        </div>
        <div class="order-line-stock" data-line-stock="${index}">${stockHint}</div>
      </div>`;
  };

  const orderTotalPreview = () => {
    const products = getActiveProducts();
    let total = 0;
    let count = 0;
    createDraft.items.forEach((line) => {
      const product = products.find((p) => p.id === line.productId);
      const qty = Number(line.quantity);
      if (!product || !Number.isInteger(qty) || qty <= 0) return;
      total = F.roundMoney(total + product.price * qty);
      count += qty;
    });
    return { total, count };
  };

  const createFormHtml = () => {
    const products = getActiveProducts();
    const { total, count } = orderTotalPreview();
    const noProducts = products.length === 0;

    return `
      <form id="create-order-form" class="product-form order-form" novalidate>
        <div class="form-section">
          <h4 class="form-section-title">Customer</h4>
          <div class="form-grid">
            <label class="field">
              <span class="field-label">Customer name <span class="req">*</span></span>
              <input id="order-customer-name" class="form-input" type="text" value="${D.escapeHtml(createDraft.customer.name)}" placeholder="Full name" required />
              <span class="field-error" data-error="name"></span>
            </label>
            <label class="field">
              <span class="field-label">Email</span>
              <input id="order-customer-email" class="form-input" type="email" value="${D.escapeHtml(createDraft.customer.email)}" placeholder="customer@example.com" />
              <span class="field-error" data-error="email"></span>
            </label>
            <label class="field">
              <span class="field-label">Phone</span>
              <input id="order-customer-phone" class="form-input" type="tel" value="${D.escapeHtml(createDraft.customer.phone)}" placeholder="+1 555 0100" />
              <span class="field-error" data-error="phone"></span>
            </label>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-header">
            <div>
              <h4 class="form-section-title">Order items</h4>
              <p class="form-section-subtitle">Stock is checked for all items before the order is created.</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="add-order-line" ${noProducts ? "disabled" : ""}>
              <i class="fa-solid fa-plus"></i> Add item
            </button>
          </div>

          ${noProducts ? '<p class="field-error" style="display:block;">No active products available. Create a product first.</p>' : ""}

          <div id="order-lines" class="order-lines">
            ${createDraft.items.map((line, i) => lineRowHtml(line, i, products)).join("")}
          </div>
          <span class="field-error" data-error="items"></span>
          <span class="field-error" data-error="stock"></span>
        </div>

        <div class="order-summary">
          <div class="order-summary-row">
            <span class="detail-label">Items</span>
            <strong id="order-summary-count">${count}</strong>
          </div>
          <div class="order-summary-row order-summary-row--total">
            <span class="detail-label">Total</span>
            <strong id="order-summary-total">${D.escapeHtml(F.formatCurrency(total, getCurrency()))}</strong>
          </div>
        </div>

        <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
      </form>`;
  };

  const refreshCreateModal = () => {
    readDraftFromForm();
    const body = modalBody();
    const scrollTop = body.scrollTop;
    body.innerHTML = createFormHtml();
    body.scrollTop = scrollTop;
    bindCreateForm();
  };

  const bindCreateForm = () => {
    const m = modal();
    if (!m) return;

    const recalc = () => {
      readDraftFromForm();
      const { total, count } = orderTotalPreview();
      const countEl = D.qs("#order-summary-count", m);
      const totalEl = D.qs("#order-summary-total", m);
      if (countEl) countEl.textContent = String(count);
      if (totalEl) totalEl.textContent = F.formatCurrency(total, getCurrency());

      // Update per-line previews.
      const products = getActiveProducts();
      createDraft.items.forEach((line, index) => {
        const product = products.find((p) => p.id === line.productId);
        const unitEl = D.qs(`[data-line-unit="${index}"]`, m);
        const totalLineEl = D.qs(`[data-line-total="${index}"]`, m);
        const stockEl = D.qs(`[data-line-stock="${index}"]`, m);
        const qtyNum = Number(line.quantity);
        if (unitEl) unitEl.textContent = product ? F.formatCurrency(product.price, getCurrency()) : "—";
        if (totalLineEl) {
          totalLineEl.textContent = product && Number.isInteger(qtyNum) && qtyNum > 0
            ? F.formatCurrency(F.roundMoney(product.price * qtyNum), getCurrency())
            : "—";
        }
        if (stockEl) {
          if (!product) stockEl.innerHTML = '<span class="field-hint">Choose a product.</span>';
          else if (product.stock === 0) stockEl.innerHTML = '<span class="field-hint is-error">Out of stock.</span>';
          else stockEl.innerHTML = `<span class="field-hint">${product.stock} available</span>`;
        }
      });
      clearErrors();
    };

    D.qs("#add-order-line", m)?.addEventListener("click", () => {
      readDraftFromForm();
      createDraft.items.push({ productId: "", quantity: "1" });
      refreshCreateModal();
    });

    D.qsa("[data-action='remove-line']", m).forEach((btn) => {
      btn.addEventListener("click", () => {
        readDraftFromForm();
        const index = Number(btn.getAttribute("data-index"));
        if (createDraft.items.length <= 1) return;
        createDraft.items.splice(index, 1);
        refreshCreateModal();
      });
    });

    D.qsa("[data-line-product]", m).forEach((el) => el.addEventListener("change", recalc));
    D.qsa("[data-line-qty]", m).forEach((el) => el.addEventListener("input", recalc));
    D.qs("#order-customer-name", m)?.addEventListener("input", clearErrors);
    D.qs("#order-customer-email", m)?.addEventListener("input", clearErrors);
    D.qs("#order-customer-phone", m)?.addEventListener("input", clearErrors);

    D.qs("#create-order-form", m)?.addEventListener("submit", (e) => {
      e.preventDefault();
      clearErrors();
      readDraftFromForm();

      const payload = {
        customer: { ...createDraft.customer },
        items: createDraft.items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
      };

      const result = orders.createOrder(payload);
      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        else showErrors({ general: result.error || "Could not create order." });
        return;
      }

      closeModal();
      resetDraft();
      notify.success(`Order #${result.order.orderNumber} was created.`);
      update();
    });
  };

  const openCreateModal = () => {
    resetDraft();
    openModal({
      title: "Create order",
      subtitle: "Add customer details and select products. Stock is validated before saving.",
      bodyHtml: createFormHtml(),
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary" form="create-order-form">
          <i class="fa-solid fa-check"></i> Create order
        </button>`,
      wide: true,
    });
    bindCreateForm();
  };
  /* ---------------------------------------------------------------------- */
  /* Details / status / cancel                                              */
  /* ---------------------------------------------------------------------- */

  const detailRow = (label, valueHtml) => `
    <div class="detail-row">
      <dt class="detail-label">${D.escapeHtml(label)}</dt>
      <dd class="detail-value">${valueHtml}</dd>
    </div>`;

  const orderItemsTableHtml = (order) => `
    <table class="table order-items-table">
      <thead>
        <tr>
          <th>Product</th>
          <th class="num">Unit price</th>
          <th class="num">Qty</th>
          <th class="num">Line total</th>
        </tr>
      </thead>
      <tbody>
        ${(order.items || []).map((item) => `
          <tr>
            <td>
              <div class="product-cell">
                <span class="product-name">${D.escapeHtml(item.productName || "Product")}</span>
                <span class="product-sku">${D.escapeHtml(item.sku || "")}</span>
              </div>
            </td>
            <td class="num">${fmtMoney(item.unitPrice)}</td>
            <td class="num">${item.quantity}</td>
            <td class="num">${fmtMoney(item.lineTotal)}</td>
          </tr>`).join("")}
      </tbody>
    </table>`;

  const openDetailsModal = (orderId) => {
    const order = orders.getById(orderId);
    if (!order) {
      notify.error("Order not found.");
      update();
      return;
    }

    const customer = order.customer || {};
    const contact = [customer.email, customer.phone].filter(Boolean).map((v) => D.escapeHtml(v)).join(" · ") || "—";
    const next = C.ORDER_TRANSITIONS[order.status] || [];

    const body = `
      <div class="order-details">
        <dl class="detail-grid">
          ${detailRow("Order number", `<strong>#${D.escapeHtml(order.orderNumber)}</strong>`)}
          ${detailRow("Status", statusBadge(order.status))}
          ${detailRow("Customer", D.escapeHtml(customer.name || "—"))}
          ${detailRow("Contact", contact)}
          ${detailRow("Created", D.escapeHtml(F.formatDateTime(order.createdAt)))}
          ${detailRow("Last updated", D.escapeHtml(F.formatDateTime(order.updatedAt)))}
          ${order.cancelledAt ? detailRow("Cancelled", D.escapeHtml(F.formatDateTime(order.cancelledAt))) : ""}
          ${order.stockRestoredAt ? detailRow("Stock restored", D.escapeHtml(F.formatDateTime(order.stockRestoredAt))) : ""}
        </dl>

        <div class="order-details-items">
          <h4 class="form-section-title">Items</h4>
          <div class="table-wrap">${orderItemsTableHtml(order)}</div>
        </div>

        <div class="order-summary order-summary--details">
          <div class="order-summary-row">
            <span class="detail-label">Items</span>
            <strong>${itemsCount(order)}</strong>
          </div>
          <div class="order-summary-row order-summary-row--total">
            <span class="detail-label">Total</span>
            <strong>${fmtMoney(order.total)}</strong>
          </div>
        </div>
        <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
      </div>`;

    const footerActions = ['<button type="button" class="btn btn-outline" data-modal-close>Close</button>'];
    if (next.includes(C.ORDER_STATUSES.PROCESSING)) {
      footerActions.push(`<button type="button" class="btn btn-primary" data-action="detail-status" data-id="${D.escapeHtml(order.id)}" data-next="${C.ORDER_STATUSES.PROCESSING}"><i class="fa-solid fa-play"></i> Mark Processing</button>`);
    }
    if (next.includes(C.ORDER_STATUSES.COMPLETED)) {
      footerActions.push(`<button type="button" class="btn btn-primary" data-action="detail-status" data-id="${D.escapeHtml(order.id)}" data-next="${C.ORDER_STATUSES.COMPLETED}"><i class="fa-solid fa-check"></i> Mark Completed</button>`);
    }
    if (next.includes(C.ORDER_STATUSES.CANCELLED)) {
      footerActions.push(`<button type="button" class="btn btn-danger" data-action="detail-cancel" data-id="${D.escapeHtml(order.id)}"><i class="fa-solid fa-ban"></i> Cancel order</button>`);
    }

    openModal({
      title: `Order #${order.orderNumber}`,
      subtitle: "Order details and status actions",
      bodyHtml: body,
      footerHtml: footerActions.join(""),
      wide: true,
    });

    D.qsa("[data-action='detail-status']", modalFooter()).forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextStatus = btn.getAttribute("data-next");
        handleStatusChange(order.id, nextStatus, { fromDetails: true });
      });
    });

    D.qs("[data-action='detail-cancel']", modalFooter())?.addEventListener("click", () => {
      closeModal();
      openCancelModal(order.id);
    });
  };

  const handleStatusChange = (orderId, nextStatus, opts = {}) => {
    const result = orders.updateStatus({ orderId, nextStatus });
    if (!result.ok) {
      notify.error(result.error || "Could not update order status.");
      if (opts.fromDetails) showErrors({ general: result.error || "Could not update order status." });
      return;
    }
    notify.success(`Order #${result.order.orderNumber} marked as ${nextStatus}.`);
    if (opts.fromDetails) closeModal();
    update();
  };

  const openCancelModal = (orderId) => {
    const order = orders.getById(orderId);
    if (!order) {
      notify.error("Order not found.");
      update();
      return;
    }

    openModal({
      title: "Cancel order",
      subtitle: `Order #${order.orderNumber}`,
      bodyHtml: `
        <div class="confirm-block">
          <div class="confirm-icon">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          </div>
          <div>
            <p class="confirm-text">Are you sure you want to cancel <strong>#${D.escapeHtml(order.orderNumber)}</strong> for <strong>${D.escapeHtml(order.customer?.name || "this customer")}</strong>?</p>
            <p class="confirm-note">This will restore ${itemsCount(order)} item${itemsCount(order) === 1 ? "" : "s"} back to stock. This action cannot be undone.</p>
            <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
          </div>
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Keep order</button>
        <button type="button" class="btn btn-danger" id="confirm-cancel-order">
          <i class="fa-solid fa-ban"></i> Cancel order
        </button>`,
      wide: false,
    });

    D.qs("#confirm-cancel-order")?.addEventListener("click", () => {
      const result = orders.cancelOrder({ orderId });
      if (!result.ok) {
        showErrors({ general: result.error || "Could not cancel order." });
        return;
      }
      closeModal();
      notify.success(`Order #${result.order.orderNumber} was cancelled and stock was restored.`);
      update();
    });
  };
  /* ---------------------------------------------------------------------- */
  /* Wiring                                                                 */
  /* ---------------------------------------------------------------------- */

  const bindTopbarAction = () => {
    const slot = D.qs("#topbar-actions-slot");
    if (!slot) return;
    slot.innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" id="btn-export-orders">
        <i class="fa-solid fa-file-csv" aria-hidden="true"></i>
        <span class="btn-label">Export CSV</span>
      </button>
      <button type="button" class="btn btn-primary btn-sm" id="btn-new-order">
        <i class="fa-solid fa-plus" aria-hidden="true"></i>
        <span class="btn-label">New order</span>
      </button>`;
    D.qs("#btn-new-order", slot)?.addEventListener("click", openCreateModal);
    D.qs("#btn-export-orders", slot)?.addEventListener("click", () => {
      const orders = StockFlow.orderService.getAll();
      const headers = ["Order #", "Customer", "Email", "Status", "Total", "Created"];
      const rows = orders.map((o) => [
        o.orderNumber, o.customer?.name, o.customer?.email, o.status, o.total, o.createdAt
      ]);
      const csv = [headers.join(","), ...rows.map(row => row.map(val => (val || "").toString().replace(/,/g, "")).join(","))].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", "orders_export.csv");
      link.click();
    });
  };

  const afterRender = () => {
    bindTopbarAction();

    const searchEl = D.qs("#order-search");
    const statusEl = D.qs("#order-status-filter");
    const sortEl = D.qs("#order-sort");
    const wrap = D.qs("#orders-table-wrap");
    const pagEl = D.qs("#orders-pagination");

    if (searchEl) searchEl.value = filters.query;
    if (statusEl) statusEl.value = filters.status;
    if (sortEl) sortEl.value = filters.sort;

    searchEl?.addEventListener("input", () => {
      filters.query = searchEl.value;
      filters.page = 1;
      update();
    });

    statusEl?.addEventListener("change", () => {
      filters.status = statusEl.value;
      filters.page = 1;
      update();
    });

    sortEl?.addEventListener("change", () => {
      filters.sort = sortEl.value;
      filters.page = 1;
      update();
    });

    wrap?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");

      if (action === "view-order") openDetailsModal(id);
      if (action === "status-order") handleStatusChange(id, btn.getAttribute("data-next"));
      if (action === "cancel-order") openCancelModal(id);
      if (action === "clear-order-filters") {
        filters.query = "";
        filters.status = "all";
        filters.page = 1;
        if (searchEl) searchEl.value = "";
        if (statusEl) statusEl.value = "all";
        update();
      }
      if (action === "open-create-order") openCreateModal();
    });

    pagEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-page]");
      if (!btn || btn.disabled) return;
      const val = btn.getAttribute("data-page");
      const totalPages = totalPagesFor(getRows().length);
      if (val === "prev") filters.page -= 1;
      else if (val === "next") filters.page += 1;
      else filters.page = Number(val);
      filters.page = Math.max(1, Math.min(totalPages, filters.page));
      update();
    });

    modal()?.addEventListener("click", (e) => {
      if (e.target.closest("[data-modal-close]")) closeModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal() && !modal().hidden) closeModal();
    });

    update();
  };

  return { render, afterRender };
})();
