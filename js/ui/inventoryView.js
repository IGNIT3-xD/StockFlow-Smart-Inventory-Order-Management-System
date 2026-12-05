/* ==========================================================================
   StockFlow — Inventory view
   Stock levels + manual adjustments/threshold updates + movement history.
   All mutations delegate to inventoryService (owns validation + activity).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.inventoryView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;
  const inv = StockFlow.inventoryService;
  const notify = StockFlow.ui.notifications;

  const PAGE_SIZE = 6;

  const stockFilters = {
    query: "",
    status: "all",
    sort: "name_asc",
    page: 1,
  };

  const historyFilters = {
    query: "",
    type: "all",
    productId: "all",
    sort: "newest",
    page: 1,
  };

  const MOVEMENT_META = {
    [C.MOVEMENT_TYPES.INCREASE]: { label: "Manual increase", badge: "badge-success", sign: "+" },
    [C.MOVEMENT_TYPES.DECREASE]: { label: "Manual decrease", badge: "badge-danger", sign: "-" },
    [C.MOVEMENT_TYPES.ORDER_DEDUCTION]: { label: "Order deduction", badge: "badge-warning", sign: "-" },
    [C.MOVEMENT_TYPES.ORDER_RESTORATION]: { label: "Order restoration", badge: "badge-info", sign: "+" },
  };

  const getCurrency = () => {
    const state = StockFlow.storage.get();
    return state?.settings?.currency || C.DEFAULT_CURRENCY;
  };

  const getStockRows = () => inv.getStockRows(stockFilters);
  const getMovements = () => inv.getMovements(historyFilters);

  const totalPagesFor = (count) => Math.max(1, Math.ceil(count / PAGE_SIZE));

  const stockStatusBadge = (status) => {
    switch (status) {
      case "out_of_stock":
        return '<span class="badge badge-danger">Out of stock</span>';
      case "low_stock":
        return '<span class="badge badge-warning">Low stock</span>';
      default:
        return '<span class="badge badge-success">In stock</span>';
    }
  };

  const hasStockFilters = () =>
    stockFilters.query.trim() !== "" || stockFilters.status !== "all";

  const hasHistoryFilters = () =>
    historyFilters.query.trim() !== "" || historyFilters.type !== "all" || historyFilters.productId !== "all";

  const selectedHistoryProduct = () => {
    if (historyFilters.productId === "all") return null;
    const state = StockFlow.storage.get();
    const products = (state && state.products) || [];
    return products.find((p) => p.id === historyFilters.productId) || null;
  };

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  const stockProductOptionsHtml = () => {
    const state = StockFlow.storage.get();
    const products = ((state && state.products) || []).slice().sort((a, b) => a.name.localeCompare(b.name));
    const opts = ['<option value="all">All products</option>'];
    products.forEach((p) => {
      opts.push(`<option value="${D.escapeHtml(p.id)}">${D.escapeHtml(p.name)} (${D.escapeHtml(p.sku)})</option>`);
    });
    return opts.join("");
  };

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Inventory</h2>
          <p class="page-subtitle">Track stock levels, adjust quantities, and review movement history</p>
        </div>
        <p class="page-meta" id="inventory-count" aria-live="polite"></p>
      </header>

      <section class="panel">
        <div class="panel-header inventory-toolbar">
          <div>
            <h3 class="panel-title">Stock levels</h3>
            <p class="panel-subtitle">Current stock for active products</p>
          </div>
        </div>

        <div class="panel-header products-toolbar inventory-filters">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input type="search" id="inventory-search" class="form-input activity-search" placeholder="Search by name or SKU..." aria-label="Search inventory by name or SKU" />
          </label>

          <select id="inventory-status" class="form-select activity-select" aria-label="Filter by stock status">
            <option value="all">All stock</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>

          <select id="inventory-sort" class="form-select activity-select" aria-label="Sort inventory">
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
            <option value="stock_asc">Stock (low to high)</option>
            <option value="stock_desc">Stock (high to low)</option>
            <option value="threshold_asc">Threshold (low to high)</option>
            <option value="threshold_desc">Threshold (high to low)</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="inventory-table-wrap" class="table-wrap"></div>
        </div>

        <div id="inventory-pagination" class="pagination" hidden></div>
      </section>

      <section class="panel" id="movement-history-panel">
        <div class="panel-header inventory-toolbar">
          <div>
            <h3 class="panel-title">Stock movement history</h3>
            <p class="panel-subtitle" id="history-subtitle">Manual adjustments and order stock changes</p>
          </div>
          <p class="page-meta" id="history-count" aria-live="polite"></p>
        </div>

        <div class="panel-header products-toolbar inventory-filters">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input type="search" id="history-search" class="form-input activity-search" placeholder="Search by product, SKU, or reason..." aria-label="Search stock movements" />
          </label>

          <select id="history-product" class="form-select activity-select" aria-label="Filter by product">
            ${stockProductOptionsHtml()}
          </select>

          <select id="history-type" class="form-select activity-select" aria-label="Filter by movement type">
            <option value="all">All movement types</option>
            <option value="${C.MOVEMENT_TYPES.INCREASE}">Manual increase</option>
            <option value="${C.MOVEMENT_TYPES.DECREASE}">Manual decrease</option>
            <option value="${C.MOVEMENT_TYPES.ORDER_DEDUCTION}">Order deduction</option>
            <option value="${C.MOVEMENT_TYPES.ORDER_RESTORATION}">Order restoration</option>
          </select>

          <select id="history-sort" class="form-select activity-select" aria-label="Sort movement history">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="history-scope" class="history-scope" hidden></div>
          <div id="history-table-wrap" class="table-wrap"></div>
        </div>

        <div id="history-pagination" class="pagination" hidden></div>
      </section>
    </div>

    <div id="inventory-modal" class="modal" hidden>
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-modal-title">
        <div class="modal-header">
          <div>
            <h3 class="modal-title" id="inventory-modal-title">Inventory</h3>
            <p class="modal-subtitle" id="inventory-modal-subtitle"></p>
          </div>
          <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="modal-body" id="inventory-modal-body"></div>
        <div class="modal-footer" id="inventory-modal-footer"></div>
      </div>
    </div>`;

  /* ---------------------------------------------------------------------- */
  /* Stock table                                                            */
  /* ---------------------------------------------------------------------- */

  const stockRowHtml = (product) => `
    <tr data-product-id="${D.escapeHtml(product.id)}">
      <td>
        <div class="product-cell">
          <span class="product-name">${D.escapeHtml(product.name)}</span>
          <span class="product-sku">${D.escapeHtml(product.sku)}</span>
        </div>
      </td>
      <td>${D.escapeHtml(product.category || "—")}</td>
      <td class="num"><strong>${product.stock}</strong></td>
      <td class="num">${product.lowStockThreshold}</td>
      <td>${stockStatusBadge(product.stockStatus)}</td>
      <td class="actions-cell">
        <div class="row-actions">
          <button type="button" class="btn-icon" data-action="adjust-stock" data-id="${D.escapeHtml(product.id)}" aria-label="Adjust stock for ${D.escapeHtml(product.name)}" title="Adjust stock">
            <i class="fa-solid fa-right-left" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon" data-action="edit-threshold" data-id="${D.escapeHtml(product.id)}" aria-label="Edit threshold for ${D.escapeHtml(product.name)}" title="Edit threshold">
            <i class="fa-solid fa-sliders" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon" data-action="view-history" data-id="${D.escapeHtml(product.id)}" aria-label="View history for ${D.escapeHtml(product.name)}" title="View movement history">
            <i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i>
          </button>
        </div>
      </td>
    </tr>`;

  const stockTableHtml = (items) => `
    <table class="table inventory-table">
      <thead>
        <tr>
          <th>Product</th>
          <th>Category</th>
          <th class="num">Stock</th>
          <th class="num">Threshold</th>
          <th>Status</th>
          <th class="actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>${items.map(stockRowHtml).join("")}</tbody>
    </table>`;

  const stockEmptyHtml = () => {
    if (hasStockFilters()) {
      return `
        <div class="empty-state">
          <i class="fa-solid fa-magnifying-glass"></i>
          <p class="empty-title">No matching products</p>
          <p class="empty-text">Try a different search or clear the stock filters.</p>
          <button type="button" class="btn btn-outline btn-sm" data-action="clear-stock-filters">
            <i class="fa-solid fa-xmark"></i> Clear filters
          </button>
        </div>`;
    }
    return `
      <div class="empty-state">
        <i class="fa-solid fa-box-open"></i>
        <p class="empty-title">No products to track</p>
        <p class="empty-text">Add a product first, then you can manage its stock here.</p>
        <a class="btn btn-outline btn-sm" href="#/products">
          <i class="fa-solid fa-arrow-right"></i> Go to Products
        </a>
      </div>`;
  };

  /* ---------------------------------------------------------------------- */
  /* History table                                                          */
  /* ---------------------------------------------------------------------- */

  const movementTypeBadge = (type) => {
    const meta = MOVEMENT_META[type] || { label: type || "Movement", badge: "badge-neutral" };
    return `<span class="badge ${meta.badge}">${D.escapeHtml(meta.label)}</span>`;
  };

  const movementQtyHtml = (movement) => {
    const meta = MOVEMENT_META[movement.type] || { sign: "" };
    const sign = meta.sign;
    const cls = sign === "+" ? "movement-qty movement-qty--in" : "movement-qty movement-qty--out";
    return `<span class="${cls}">${sign}${movement.quantity}</span>`;
  };

  const movementRowHtml = (m) => {
    const when = F.formatDateTime(m.createdAt);
    const rel = F.formatRelativeTime(m.createdAt);
    const ref = m.referenceType === C.REFERENCE_TYPES.ORDER && m.reason ? m.reason : (m.referenceType || "manual");
    return `
      <tr>
        <td class="date-cell">
          <div class="movement-time">
            <span class="movement-time-main">${D.escapeHtml(rel)}</span>
            <span class="movement-time-sub">${D.escapeHtml(when)}</span>
          </div>
        </td>
        <td>
          <div class="product-cell">
            <span class="product-name">${D.escapeHtml(m.productName || "Unknown product")}</span>
            <span class="product-sku">${D.escapeHtml(m.sku || "")}</span>
          </div>
        </td>
        <td>${movementTypeBadge(m.type)}</td>
        <td class="num">${movementQtyHtml(m)}</td>
        <td class="num"><span class="mono">${m.previousStock} → ${m.newStock}</span></td>
        <td>
          <div class="movement-reason">
            <span>${D.escapeHtml(m.reason || "—")}</span>
            <span class="movement-ref">${D.escapeHtml(ref)}</span>
          </div>
        </td>
      </tr>`;
  };

  const historyTableHtml = (items) => `
    <table class="table history-table">
      <thead>
        <tr>
          <th>When</th>
          <th>Product</th>
          <th>Type</th>
          <th class="num">Qty</th>
          <th class="num">Stock change</th>
          <th>Reason / reference</th>
        </tr>
      </thead>
      <tbody>${items.map(movementRowHtml).join("")}</tbody>
    </table>`;

  const historyEmptyHtml = () => {
    if (hasHistoryFilters()) {
      return `
        <div class="empty-state">
          <i class="fa-solid fa-magnifying-glass"></i>
          <p class="empty-title">No matching movements</p>
          <p class="empty-text">Try a different search or clear the history filters.</p>
          <button type="button" class="btn btn-outline btn-sm" data-action="clear-history-filters">
            <i class="fa-solid fa-xmark"></i> Clear filters
          </button>
        </div>`;
    }
    return `
      <div class="empty-state">
        <i class="fa-solid fa-clock-rotate-left"></i>
        <p class="empty-title">No stock movements yet</p>
        <p class="empty-text">Manual adjustments and order stock changes will appear here.</p>
      </div>`;
  };

  /* ---------------------------------------------------------------------- */
  /* Pagination                                                             */
  /* ---------------------------------------------------------------------- */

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
      html += `
        <button type="button" class="btn btn-outline btn-sm pagination-page${p === page ? " is-active" : ""}" data-page="${p}" aria-label="Page ${p}" ${p === page ? 'aria-current="page"' : ""}>${p}</button>`;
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

  const updateStockTable = () => {
    const wrap = D.qs("#inventory-table-wrap");
    const countEl = D.qs("#inventory-count");
    const pagEl = D.qs("#inventory-pagination");
    if (!wrap) return;

    const all = getStockRows();
    const totalPages = totalPagesFor(all.length);
    if (stockFilters.page > totalPages) stockFilters.page = totalPages;
    if (stockFilters.page < 1) stockFilters.page = 1;

    const start = (stockFilters.page - 1) * PAGE_SIZE;
    const pageItems = all.slice(start, start + PAGE_SIZE);

    if (countEl) {
      const activeCount = inv.getStockRows({ query: "", status: "all", sort: "name_asc" }).length;
      countEl.textContent = hasStockFilters()
        ? `${all.length} of ${activeCount} ${activeCount === 1 ? "product" : "products"}`
        : `${activeCount} ${activeCount === 1 ? "product" : "products"}`;
    }

    wrap.innerHTML = pageItems.length ? stockTableHtml(pageItems) : stockEmptyHtml();

    if (pagEl) {
      const show = all.length > PAGE_SIZE;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(stockFilters.page, totalPages) : "";
    }
  };

  const updateHistoryScope = () => {
    const el = D.qs("#history-scope");
    if (!el) return;
    const product = selectedHistoryProduct();
    if (!product) {
      el.hidden = true;
      el.innerHTML = "";
      return;
    }
    const label = product.isArchived
      ? `${product.name} (${product.sku}, archived)`
      : `${product.name} (${product.sku})`;
    el.hidden = false;
    el.innerHTML = `
      <span class="history-scope-label">
        <i class="fa-solid fa-filter" aria-hidden="true"></i>
        Showing history for <strong>${D.escapeHtml(label)}</strong>
      </span>
      <button type="button" class="btn btn-ghost btn-sm" data-action="clear-history-product">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i> Show all products
      </button>`;
  };

  const refreshHistoryProductOptions = () => {
    const sel = D.qs("#history-product");
    if (!sel) return;
    const prev = historyFilters.productId;
    sel.innerHTML = stockProductOptionsHtml();
    const exists = [...sel.options].some((o) => o.value === prev);
    sel.value = exists ? prev : "all";
    historyFilters.productId = sel.value;
  };

  const updateHistoryTable = () => {
    const wrap = D.qs("#history-table-wrap");
    const countEl = D.qs("#history-count");
    const pagEl = D.qs("#history-pagination");
    if (!wrap) return;

    refreshHistoryProductOptions();
    updateHistoryScope();

    const all = getMovements();
    const totalPages = totalPagesFor(all.length);
    if (historyFilters.page > totalPages) historyFilters.page = totalPages;
    if (historyFilters.page < 1) historyFilters.page = 1;

    const start = (historyFilters.page - 1) * PAGE_SIZE;
    const pageItems = all.slice(start, start + PAGE_SIZE);

    if (countEl) {
      const totalAll = inv.getMovements({ productId: "all", type: "all", query: "", sort: "newest" }).length;
      countEl.textContent = hasHistoryFilters()
        ? `${all.length} of ${totalAll} ${totalAll === 1 ? "movement" : "movements"}`
        : `${totalAll} ${totalAll === 1 ? "movement" : "movements"}`;
    }

    wrap.innerHTML = pageItems.length ? historyTableHtml(pageItems) : historyEmptyHtml();

    if (pagEl) {
      const show = all.length > PAGE_SIZE;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(historyFilters.page, totalPages) : "";
    }
  };

  const update = () => {
    updateStockTable();
    updateHistoryTable();
  };

  /* ---------------------------------------------------------------------- */
  /* Modal helpers                                                          */
  /* ---------------------------------------------------------------------- */

  const modal = () => D.qs("#inventory-modal");
  const modalBody = () => D.qs("#inventory-modal-body");
  const modalFooter = () => D.qs("#inventory-modal-footer");

  const closeModal = () => {
    const m = modal();
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("modal-open");
  };

  const openModal = ({ title, subtitle, bodyHtml, footerHtml }) => {
    D.qs("#inventory-modal-title").textContent = title;
    D.qs("#inventory-modal-subtitle").textContent = subtitle || "";
    modalBody().innerHTML = bodyHtml;
    modalFooter().innerHTML = footerHtml;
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
      const el = D.qs(`[data-error="${key}"]`, modal());
      if (el) el.textContent = message;
    });
  };

  const clearErrors = () => {
    D.qsa("[data-error]", modal()).forEach((el) => { el.textContent = ""; });
  };
  /* ---------------------------------------------------------------------- */
  /* Adjust stock modal                                                     */
  /* ---------------------------------------------------------------------- */

  const adjustFormHtml = (product) => {
    const status = inv.stockStatus(product.stock, product.lowStockThreshold);
    return `
      <form id="adjust-stock-form" class="product-form" novalidate>
        <div class="adjust-summary">
          <div class="adjust-summary-row">
            <span class="detail-label">Product</span>
            <span class="detail-value"><strong>${D.escapeHtml(product.name)}</strong> <span class="mono">${D.escapeHtml(product.sku)}</span></span>
          </div>
          <div class="adjust-summary-row">
            <span class="detail-label">Current stock</span>
            <span class="detail-value"><strong id="adjust-current-stock">${product.stock}</strong> unit${product.stock === 1 ? "" : "s"}</span>
          </div>
          <div class="adjust-summary-row">
            <span class="detail-label">Status</span>
            <span class="detail-value">${stockStatusBadge(status)}</span>
          </div>
        </div>

        <div class="form-grid">
          <label class="field">
            <span class="field-label">Adjustment type <span class="req">*</span></span>
            <select id="adjust-mode" name="mode" class="form-select">
              <option value="increase">Increase stock</option>
              <option value="decrease">Decrease stock</option>
            </select>
            <span class="field-error" data-error="mode"></span>
          </label>

          <label class="field">
            <span class="field-label">Quantity <span class="req">*</span></span>
            <input id="adjust-quantity" name="quantity" type="number" min="1" step="1" class="form-input" placeholder="e.g. 5" required />
            <span class="field-error" data-error="quantity"></span>
          </label>

          <label class="field field--full">
            <span class="field-label">Reason <span class="req">*</span></span>
            <textarea id="adjust-reason" name="reason" class="form-input form-textarea" rows="3" placeholder="Why is this stock changing?" required></textarea>
            <span class="field-hint">Required for the audit trail (e.g. "New shipment received", "Damaged items removed").</span>
            <span class="field-error" data-error="reason"></span>
          </label>
        </div>

        <div class="adjust-preview" id="adjust-preview" aria-live="polite">
          <span class="adjust-preview-label">Resulting stock:</span>
          <strong id="adjust-preview-value">${product.stock}</strong>
          <span id="adjust-preview-note" class="adjust-preview-note"></span>
        </div>

        <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
      </form>`;
  };

  const openAdjustModal = (productId) => {
    const product = inv.getProductById(productId);
    if (!product) {
      notify.error("Product not found.");
      update();
      return;
    }

    openModal({
      title: "Adjust stock",
      subtitle: `${product.name} (${product.sku})`,
      bodyHtml: adjustFormHtml(product),
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary" form="adjust-stock-form" id="adjust-save-btn">
          <i class="fa-solid fa-check"></i> Save adjustment
        </button>`,
    });

    const form = D.qs("#adjust-stock-form");
    const modeEl = D.qs("#adjust-mode");
    const qtyEl = D.qs("#adjust-quantity");
    const reasonEl = D.qs("#adjust-reason");
    const previewValue = D.qs("#adjust-preview-value");
    const previewNote = D.qs("#adjust-preview-note");

    const refreshPreview = () => {
      const mode = modeEl.value;
      const raw = qtyEl.value;
      const qty = Number(raw);
      clearErrors();

      if (raw === "" || raw === null) {
        previewValue.textContent = String(product.stock);
        previewNote.textContent = "";
        previewNote.className = "adjust-preview-note";
        return;
      }

      if (!Number.isInteger(qty) || qty <= 0) {
        previewValue.textContent = "—";
        previewNote.textContent = "Enter a whole number greater than 0.";
        previewNote.className = "adjust-preview-note is-error";
        return;
      }

      const next = mode === "increase" ? product.stock + qty : product.stock - qty;
      if (next < 0) {
        previewValue.textContent = String(next);
        previewNote.textContent = `Not enough stock (only ${product.stock} available).`;
        previewNote.className = "adjust-preview-note is-error";
        return;
      }

      previewValue.textContent = String(next);
      const delta = mode === "increase" ? `+${qty}` : `-${qty}`;
      previewNote.textContent = `(${product.stock} ${delta})`;
      previewNote.className = "adjust-preview-note is-ok";
    };

    modeEl.addEventListener("change", refreshPreview);
    qtyEl.addEventListener("input", refreshPreview);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      clearErrors();

      const result = inv.adjustStock({
        productId: product.id,
        mode: modeEl.value,
        quantity: qtyEl.value,
        reason: reasonEl.value,
      });

      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        else showErrors({ general: result.error || "Could not adjust stock." });
        return;
      }

      closeModal();
      const verb = modeEl.value === "increase" ? "increased" : "decreased";
      notify.success(`Stock ${verb} for "${result.product.name}".`);
      update();
    });
  };
  /* ---------------------------------------------------------------------- */
  /* Threshold modal                                                        */
  /* ---------------------------------------------------------------------- */

  const thresholdFormHtml = (product) => `
    <form id="threshold-form" class="product-form" novalidate>
      <div class="adjust-summary">
        <div class="adjust-summary-row">
          <span class="detail-label">Product</span>
          <span class="detail-value"><strong>${D.escapeHtml(product.name)}</strong> <span class="mono">${D.escapeHtml(product.sku)}</span></span>
        </div>
        <div class="adjust-summary-row">
          <span class="detail-label">Current stock</span>
          <span class="detail-value"><strong>${product.stock}</strong></span>
        </div>
        <div class="adjust-summary-row">
          <span class="detail-label">Current threshold</span>
          <span class="detail-value"><strong id="threshold-current">${product.lowStockThreshold}</strong></span>
        </div>
      </div>

      <div class="form-grid">
        <label class="field field--full">
          <span class="field-label">Low-stock threshold <span class="req">*</span></span>
          <input id="threshold-value" name="lowStockThreshold" type="number" min="0" step="1" class="form-input" value="${product.lowStockThreshold}" required />
          <span class="field-hint">Products at or below this number are marked as low stock (0 means out of stock only).</span>
          <span class="field-error" data-error="lowStockThreshold"></span>
        </label>
      </div>

      <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
    </form>`;

  const openThresholdModal = (productId) => {
    const product = inv.getProductById(productId);
    if (!product) {
      notify.error("Product not found.");
      update();
      return;
    }

    openModal({
      title: "Edit low-stock threshold",
      subtitle: `${product.name} (${product.sku})`,
      bodyHtml: thresholdFormHtml(product),
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary" form="threshold-form">
          <i class="fa-solid fa-floppy-disk"></i> Save threshold
        </button>`,
    });

    const form = D.qs("#threshold-form");
    const input = D.qs("#threshold-value");

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      clearErrors();

      const result = inv.updateThreshold({
        productId: product.id,
        lowStockThreshold: input.value,
      });

      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        else showErrors({ general: result.error || "Could not update threshold." });
        return;
      }

      closeModal();
      notify.success(`Threshold updated for "${result.product.name}".`);
      update();
    });
  };

  /* ---------------------------------------------------------------------- */
  /* Wiring                                                                 */
  /* ---------------------------------------------------------------------- */

  const scrollToHistory = () => {
    const panel = D.qs("#movement-history-panel");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const bindTopbarAction = () => {
    const slot = D.qs("#topbar-actions-slot");
    if (!slot) return;
    slot.innerHTML = `
      <button type="button" class="btn btn-outline btn-sm" id="btn-export-inventory">
        <i class="fa-solid fa-file-csv" aria-hidden="true"></i>
        <span class="btn-label">Export CSV</span>
      </button>`;
    D.qs("#btn-export-inventory", slot)?.addEventListener("click", () => StockFlow.exportService.exportInventory());
  };

  const afterRender = () => {
    bindTopbarAction();
    const searchEl = D.qs("#inventory-search");
    const statusEl = D.qs("#inventory-status");
    const sortEl = D.qs("#inventory-sort");
    const tableWrap = D.qs("#inventory-table-wrap");
    const pagEl = D.qs("#inventory-pagination");

    const hSearchEl = D.qs("#history-search");
    const hProductEl = D.qs("#history-product");
    const hTypeEl = D.qs("#history-type");
    const hSortEl = D.qs("#history-sort");
    const hWrap = D.qs("#history-table-wrap");
    const hPagEl = D.qs("#history-pagination");
    const hScopeEl = D.qs("#history-scope");

    if (searchEl) searchEl.value = stockFilters.query;
    if (statusEl) statusEl.value = stockFilters.status;
    if (sortEl) sortEl.value = stockFilters.sort;

    if (hSearchEl) hSearchEl.value = historyFilters.query;
    if (hTypeEl) hTypeEl.value = historyFilters.type;
    if (hSortEl) hSortEl.value = historyFilters.sort;
    // hProductEl value is synced during updateHistoryTable()

    searchEl?.addEventListener("input", () => {
      stockFilters.query = searchEl.value;
      stockFilters.page = 1;
      updateStockTable();
    });

    statusEl?.addEventListener("change", () => {
      stockFilters.status = statusEl.value;
      stockFilters.page = 1;
      updateStockTable();
    });

    sortEl?.addEventListener("change", () => {
      stockFilters.sort = sortEl.value;
      stockFilters.page = 1;
      updateStockTable();
    });

    tableWrap?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");

      if (action === "adjust-stock") openAdjustModal(id);
      if (action === "edit-threshold") openThresholdModal(id);
      if (action === "view-history") {
        historyFilters.productId = id || "all";
        historyFilters.page = 1;
        updateHistoryTable();
        scrollToHistory();
      }
      if (action === "clear-stock-filters") {
        stockFilters.query = "";
        stockFilters.status = "all";
        stockFilters.page = 1;
        if (searchEl) searchEl.value = "";
        if (statusEl) statusEl.value = "all";
        updateStockTable();
      }
    });

    pagEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-page]");
      if (!btn || btn.disabled) return;
      const val = btn.getAttribute("data-page");
      const totalPages = totalPagesFor(getStockRows().length);
      if (val === "prev") stockFilters.page -= 1;
      else if (val === "next") stockFilters.page += 1;
      else stockFilters.page = Number(val);
      stockFilters.page = Math.max(1, Math.min(totalPages, stockFilters.page));
      updateStockTable();
    });

    hSearchEl?.addEventListener("input", () => {
      historyFilters.query = hSearchEl.value;
      historyFilters.page = 1;
      updateHistoryTable();
    });

    hProductEl?.addEventListener("change", () => {
      historyFilters.productId = hProductEl.value;
      historyFilters.page = 1;
      updateHistoryTable();
    });

    hTypeEl?.addEventListener("change", () => {
      historyFilters.type = hTypeEl.value;
      historyFilters.page = 1;
      updateHistoryTable();
    });

    hSortEl?.addEventListener("change", () => {
      historyFilters.sort = hSortEl.value;
      historyFilters.page = 1;
      updateHistoryTable();
    });

    hWrap?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action='clear-history-filters']");
      if (!btn) return;
      historyFilters.query = "";
      historyFilters.type = "all";
      historyFilters.productId = "all";
      historyFilters.page = 1;
      if (hSearchEl) hSearchEl.value = "";
      if (hTypeEl) hTypeEl.value = "all";
      updateHistoryTable();
    });

    hScopeEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action='clear-history-product']");
      if (!btn) return;
      historyFilters.productId = "all";
      historyFilters.page = 1;
      updateHistoryTable();
    });

    hPagEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-page]");
      if (!btn || btn.disabled) return;
      const val = btn.getAttribute("data-page");
      const totalPages = totalPagesFor(getMovements().length);
      if (val === "prev") historyFilters.page -= 1;
      else if (val === "next") historyFilters.page += 1;
      else historyFilters.page = Number(val);
      historyFilters.page = Math.max(1, Math.min(totalPages, historyFilters.page));
      updateHistoryTable();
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
