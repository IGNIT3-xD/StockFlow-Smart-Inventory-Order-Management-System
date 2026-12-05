/* ==========================================================================
   StockFlow — Products view
   Product CRUD, search/filter/sort, pagination, details modal, soft delete.
   All mutations delegate to productService (which owns validation + activity).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.productsView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;
  const P = StockFlow.productService;
  const notify = StockFlow.ui.notifications;

  const PAGE_SIZE = 6;

  const filters = {
    query: "",
    category: "all",
    stockStatus: "all",
    sort: "name_asc",
    page: 1,
  };

  /* ---------------------------------------------------------------------- */
  /* Derived data                                                           */
  /* ---------------------------------------------------------------------- */

  const getCurrency = () => {
    const state = StockFlow.storage.get();
    return state?.settings?.currency || C.DEFAULT_CURRENCY;
  };

  const getVisible = () =>
    P.query({
      query: filters.query,
      category: filters.category,
      stockStatus: filters.stockStatus,
      sort: filters.sort,
    });

  const totalPagesFor = (count) => Math.max(1, Math.ceil(count / PAGE_SIZE));

  const hasActiveFilters = () =>
    filters.query.trim() !== "" || filters.category !== "all" || filters.stockStatus !== "all";

  const stockStatusOf = (product) => {
    if (product.stock === 0) return { label: "Out of stock", className: "badge-danger" };
    if (product.stock <= product.lowStockThreshold) return { label: "Low stock", className: "badge-warning" };
    return { label: "In stock", className: "badge-success" };
  };

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  const categoryOptionsHtml = () => {
    const cats = P.getCategories();
    const options = ['<option value="all">All categories</option>'];
    cats.forEach((cat) => {
      options.push(`<option value="${D.escapeHtml(cat)}">${D.escapeHtml(cat)}</option>`);
    });
    // Keep a selected custom category visible if it no longer exists in data.
    if (filters.category !== "all" && !cats.includes(filters.category)) {
      options.push(
        `<option value="${D.escapeHtml(filters.category)}">${D.escapeHtml(filters.category)}</option>`
      );
    }
    return options.join("");
  };

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Products</h2>
          <p class="page-subtitle">Manage your catalog, pricing, and stock levels</p>
        </div>
        <p class="page-meta" id="products-count" aria-live="polite"></p>
      </header>

      <section class="panel">
        <div class="panel-header products-toolbar">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              type="search"
              id="product-search"
              class="form-input activity-search"
              placeholder="Search by name or SKU..."
              aria-label="Search products by name or SKU"
            />
          </label>

          <select id="product-category" class="form-select activity-select" aria-label="Filter by category">
            ${categoryOptionsHtml()}
          </select>

          <select id="product-stock-filter" class="form-select activity-select" aria-label="Filter by stock status">
            <option value="all">All stock</option>
            <option value="in_stock">In stock</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>

          <select id="product-sort" class="form-select activity-select" aria-label="Sort products">
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
            <option value="price_asc">Price (low to high)</option>
            <option value="price_desc">Price (high to low)</option>
            <option value="stock_asc">Stock (low to high)</option>
            <option value="stock_desc">Stock (high to low)</option>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="products-table-wrap" class="table-wrap"></div>
        </div>

        <div id="products-pagination" class="pagination" hidden></div>
      </section>
    </div>

    <!-- Product modal (create / edit / details) -->
    <div id="product-modal" class="modal" hidden>
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="product-modal-title">
        <div class="modal-header">
          <div>
            <h3 class="modal-title" id="product-modal-title">Product</h3>
            <p class="modal-subtitle" id="product-modal-subtitle"></p>
          </div>
          <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="modal-body" id="product-modal-body"></div>
        <div class="modal-footer" id="product-modal-footer"></div>
      </div>
    </div>`;

  const stockBadgeHtml = (product) => {
    const s = stockStatusOf(product);
    return `<span class="badge ${s.className}">${s.label}</span>`;
  };

  const rowHtml = (product) => `
    <tr data-product-id="${D.escapeHtml(product.id)}">
      <td>
        <div class="product-cell">
          <span class="product-name">${D.escapeHtml(product.name)}</span>
          <span class="product-sku">${D.escapeHtml(product.sku)}</span>
        </div>
      </td>
      <td>${D.escapeHtml(product.category)}</td>
      <td class="num">${D.escapeHtml(F.formatCurrency(product.price, getCurrency()))}</td>
      <td class="num">${product.stock}</td>
      <td class="num">${product.lowStockThreshold}</td>
      <td>${stockBadgeHtml(product)}</td>
      <td class="actions-cell">
        <div class="row-actions">
          <button type="button" class="btn-icon" data-action="view-product" data-id="${D.escapeHtml(product.id)}" aria-label="View ${D.escapeHtml(product.name)}" title="View details">
            <i class="fa-solid fa-eye" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon" data-action="edit-product" data-id="${D.escapeHtml(product.id)}" aria-label="Edit ${D.escapeHtml(product.name)}" title="Edit">
            <i class="fa-solid fa-pen" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon btn-icon--danger" data-action="delete-product" data-id="${D.escapeHtml(product.id)}" aria-label="Delete ${D.escapeHtml(product.name)}" title="Delete">
            <i class="fa-solid fa-trash" aria-hidden="true"></i>
          </button>
        </div>
      </td>
    </tr>`;

  const emptyNoProductsHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-box-open"></i>
      <p class="empty-title">No products yet</p>
      <p class="empty-text">Add your first product to start tracking inventory and orders.</p>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-create">
        <i class="fa-solid fa-plus"></i> Add product
      </button>
    </div>`;

  const emptyNoMatchHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-magnifying-glass"></i>
      <p class="empty-title">No matching products</p>
      <p class="empty-text">Try a different search term or clear your filters.</p>
      <button type="button" class="btn btn-outline btn-sm" data-action="clear-filters">
        <i class="fa-solid fa-xmark"></i> Clear filters
      </button>
    </div>`;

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

  const tableHtml = (items) => `
    <table class="table products-table">
      <thead>
        <tr>
          <th>Product</th>
          <th>Category</th>
          <th class="num">Price</th>
          <th class="num">Stock</th>
          <th class="num">Threshold</th>
          <th>Status</th>
          <th class="actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${items.map(rowHtml).join("")}
      </tbody>
    </table>`;

  /* ---------------------------------------------------------------------- */
  /* Update / refresh                                                       */
  /* ---------------------------------------------------------------------- */

  const update = () => {
    const wrap = D.qs("#products-table-wrap");
    const countEl = D.qs("#products-count");
    const pagEl = D.qs("#products-pagination");
    const catEl = D.qs("#product-category");
    if (!wrap) return;

    // Refresh category options (a product may have been added/edited/deleted).
    if (catEl) {
      const prev = filters.category;
      catEl.innerHTML = categoryOptionsHtml();
      catEl.value = [...catEl.options].some((o) => o.value === prev) ? prev : "all";
      filters.category = catEl.value;
    }

    const total = P.countActive();
    const items = getVisible();
    const totalPages = totalPagesFor(items.length);

    if (filters.page > totalPages) filters.page = totalPages;
    if (filters.page < 1) filters.page = 1;

    const pageItems = items.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE);

    if (countEl) {
      countEl.textContent = hasActiveFilters()
        ? `${items.length} of ${total} ${total === 1 ? "product" : "products"}`
        : `${total} ${total === 1 ? "product" : "products"}`;
    }

    if (total === 0) {
      wrap.innerHTML = emptyNoProductsHtml();
    } else if (items.length === 0) {
      wrap.innerHTML = emptyNoMatchHtml();
    } else {
      wrap.innerHTML = tableHtml(pageItems);
    }

    if (pagEl) {
      const show = items.length > 0 && totalPages > 1;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(filters.page, totalPages) : "";
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Modal helpers                                                          */
  /* ---------------------------------------------------------------------- */

  const modal = () => D.qs("#product-modal");
  const modalBody = () => D.qs("#product-modal-body");
  const modalFooter = () => D.qs("#product-modal-footer");

  const openModal = ({ title, subtitle, bodyHtml, footerHtml }) => {
    const m = modal();
    if (!m) return;
    D.qs("#product-modal-title").textContent = title;
    D.qs("#product-modal-subtitle").textContent = subtitle || "";
    modalBody().innerHTML = bodyHtml;
    modalFooter().innerHTML = footerHtml;
    m.hidden = false;
    document.body.classList.add("modal-open");

    // Focus first focusable control.
    const first = m.querySelector("input, select, textarea, button:not([data-modal-close])");
    if (first) first.focus();
  };

  const closeModal = () => {
    const m = modal();
    if (!m || m.hidden) return;
    m.hidden = true;
    document.body.classList.remove("modal-open");
    modalBody().innerHTML = "";
    modalFooter().innerHTML = "";
  };

  const escapeAttr = (value) => D.escapeHtml(value == null ? "" : String(value));

  /* ---------------------------------------------------------------------- */
  /* Form (create / edit)                                                   */
  /* ---------------------------------------------------------------------- */

  const formHtml = (product = {}) => {
    const p = {
      name: product.name || "",
      sku: product.sku || "",
      category: product.category || "",
      price: product.price != null ? String(product.price) : "",
      stock: product.stock != null ? String(product.stock) : "0",
      lowStockThreshold: product.lowStockThreshold != null ? String(product.lowStockThreshold) : "5",
    };

    return `
      <form id="product-form" class="form-grid" novalidate>
        <div class="form-group form-group--full">
          <label class="form-label" for="pf-name">Product name <span class="req">*</span></label>
          <input id="pf-name" name="name" class="form-input" type="text" maxlength="80" required value="${escapeAttr(p.name)}" placeholder="e.g. Wireless Mouse" />
          <p class="field-error" data-error="name"></p>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-sku">SKU <span class="req">*</span></label>
          <input id="pf-sku" name="sku" class="form-input" type="text" maxlength="40" required value="${escapeAttr(p.sku)}" placeholder="e.g. MUS-004" />
          <p class="field-error" data-error="sku"></p>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-category">Category <span class="req">*</span></label>
          <input id="pf-category" name="category" class="form-input" type="text" maxlength="40" required value="${escapeAttr(p.category)}" placeholder="e.g. Electronics" list="category-suggestions" />
          <datalist id="category-suggestions">
            ${P.getCategories().map((c) => `<option value="${D.escapeHtml(c)}"></option>`).join("")}
          </datalist>
          <p class="field-error" data-error="category"></p>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-price">Price (${D.escapeHtml(getCurrency())}) <span class="req">*</span></label>
          <input id="pf-price" name="price" class="form-input" type="number" min="0.01" step="0.01" required value="${escapeAttr(p.price)}" placeholder="0.00" />
          <p class="field-error" data-error="price"></p>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-stock">Stock quantity <span class="req">*</span></label>
          <input id="pf-stock" name="stock" class="form-input" type="number" min="0" step="1" required value="${escapeAttr(p.stock)}" />
          <p class="field-error" data-error="stock"></p>
        </div>

        <div class="form-group">
          <label class="form-label" for="pf-threshold">Low-stock threshold <span class="req">*</span></label>
          <input id="pf-threshold" name="lowStockThreshold" class="form-input" type="number" min="0" step="1" required value="${escapeAttr(p.lowStockThreshold)}" />
          <p class="field-error" data-error="lowStockThreshold"></p>
        </div>

        <p class="form-note form-group--full">Fields marked with <span class="req">*</span> are required.</p>
        <p class="field-error field-error--general form-group--full" data-error="general" aria-live="polite"></p>
      </form>`;
  };

  const readForm = () => {
    const form = D.qs("#product-form");
    if (!form) return null;
    const fd = new FormData(form);
    return {
      name: fd.get("name"),
      sku: fd.get("sku"),
      category: fd.get("category"),
      price: fd.get("price"),
      stock: fd.get("stock"),
      lowStockThreshold: fd.get("lowStockThreshold"),
    };
  };

  const clearErrors = () => {
    D.qsa("[data-error]").forEach((el) => { el.textContent = ""; });
    D.qsa(".form-input.is-invalid, .form-select.is-invalid").forEach((el) => {
      el.classList.remove("is-invalid");
    });
  };

  const showErrors = (errors) => {
    clearErrors();
    Object.entries(errors || {}).forEach(([key, message]) => {
      const el = D.qs(`[data-error="${key}"]`);
      if (el) el.textContent = message;
      const input = D.qs(`#pf-${key === "lowStockThreshold" ? "threshold" : key}`);
      if (input) input.classList.add("is-invalid");
    });
  };

  const openCreateModal = () => {
    openModal({
      title: "Add product",
      subtitle: "Create a new product in your catalog.",
      bodyHtml: formHtml({ stock: 0, lowStockThreshold: 5 }),
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary" form="product-form" id="product-save-btn">
          <i class="fa-solid fa-plus"></i> Create product
        </button>`,
    });

    D.qs("#product-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = readForm();
      const result = P.create(input);
      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        else showErrors({ general: result.error || "Could not create product." });
        return;
      }
      closeModal();
      notify.success(`"${result.product.name}" was created.`);
      filters.page = 1;
      update();
    });
  };

  const openEditModal = (id) => {
    const product = P.getById(id);
    if (!product || product.isArchived) {
      notify.error("Product not found.");
      update();
      return;
    }

    openModal({
      title: "Edit product",
      subtitle: `Update details for ${product.name} (${product.sku}).`,
      bodyHtml: formHtml(product),
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="submit" class="btn btn-primary" form="product-form" id="product-save-btn">
          <i class="fa-solid fa-floppy-disk"></i> Save changes
        </button>`,
    });

    D.qs("#product-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = readForm();
      const result = P.update(id, input);
      if (!result.ok) {
        if (result.errors) showErrors(result.errors);
        else showErrors({ general: result.error || "Could not update product." });
        return;
      }
      closeModal();
      notify.success(`"${result.product.name}" was updated.`);
      update();
    });
  };

  /* ---------------------------------------------------------------------- */
  /* Details modal                                                          */
  /* ---------------------------------------------------------------------- */

  const detailRow = (label, valueHtml) => `
    <div class="detail-row">
      <dt class="detail-label">${D.escapeHtml(label)}</dt>
      <dd class="detail-value">${valueHtml}</dd>
    </div>`;

  const openDetailsModal = (id) => {
    const product = P.getById(id);
    if (!product || product.isArchived) {
      notify.error("Product not found.");
      update();
      return;
    }

    const s = stockStatusOf(product);
    const body = `
      <dl class="detail-grid">
        ${detailRow("Name", D.escapeHtml(product.name))}
        ${detailRow("SKU", `<span class="mono">${D.escapeHtml(product.sku)}</span>`)}
        ${detailRow("Category", D.escapeHtml(product.category))}
        ${detailRow("Price", D.escapeHtml(F.formatCurrency(product.price, getCurrency())))}
        ${detailRow("Stock quantity", String(product.stock))}
        ${detailRow("Low-stock threshold", String(product.lowStockThreshold))}
        ${detailRow("Status", `<span class="badge ${s.className}">${s.label}</span>`)}
        ${detailRow("Product ID", `<span class="mono mono--muted">${D.escapeHtml(product.id)}</span>`)}
        ${detailRow("Created", D.escapeHtml(F.formatDateTime(product.createdAt)))}
        ${detailRow("Last updated", D.escapeHtml(F.formatDateTime(product.updatedAt)))}
      </dl>`;

    openModal({
      title: "Product details",
      subtitle: product.sku,
      bodyHtml: body,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Close</button>
        <button type="button" class="btn btn-primary" data-action="edit-from-details" data-id="${D.escapeHtml(product.id)}">
          <i class="fa-solid fa-pen"></i> Edit product
        </button>`,
    });

    D.qs("[data-action='edit-from-details']", modalFooter())?.addEventListener("click", () => {
      closeModal();
      openEditModal(id);
    });
  };

  /* ---------------------------------------------------------------------- */
  /* Delete (soft)                                                          */
  /* ---------------------------------------------------------------------- */

  const openDeleteModal = (id) => {
    const product = P.getById(id);
    if (!product || product.isArchived) {
      notify.error("Product not found.");
      update();
      return;
    }

    openModal({
      title: "Delete product",
      subtitle: "The product will be moved to Archive.",
      bodyHtml: `
        <div class="confirm-block">
          <div class="confirm-icon">
            <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          </div>
          <div>
            <p class="confirm-text">
              Are you sure you want to delete <strong>${D.escapeHtml(product.name)}</strong>
              (<span class="mono">${D.escapeHtml(product.sku)}</span>)?
            </p>
            <p class="confirm-note">
              The product will be removed from active lists and moved to Archive. You can restore it within ${C.ARCHIVE_RETENTION_DAYS} days, after which it will be permanently deleted.
            </p>
            <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
          </div>
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-danger" id="confirm-delete-btn">
          <i class="fa-solid fa-trash"></i> Delete product
        </button>`,
    });

    D.qs("#confirm-delete-btn")?.addEventListener("click", () => {
      const result = P.archive(id);
      if (!result.ok) {
        showErrors({ general: result.error || "Could not delete product." });
        return;
      }
      closeModal();
      notify.success(`"${product.name}" was moved to archive.`);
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
      <button type="button" class="btn btn-outline btn-sm" id="btn-export-products">
        <i class="fa-solid fa-file-csv" aria-hidden="true"></i>
        <span class="btn-label">Export CSV</span>
      </button>
      <button type="button" class="btn btn-primary btn-sm" id="btn-add-product">
        <i class="fa-solid fa-plus" aria-hidden="true"></i>
        <span class="btn-label">Add product</span>
      </button>`;
    D.qs("#btn-add-product", slot)?.addEventListener("click", openCreateModal);
    D.qs("#btn-export-products", slot)?.addEventListener("click", () => StockFlow.exportService.exportProducts());
  };

  const afterRender = () => {
    bindTopbarAction();

    const searchEl = D.qs("#product-search");
    const categoryEl = D.qs("#product-category");
    const stockEl = D.qs("#product-stock-filter");
    const sortEl = D.qs("#product-sort");
    const wrap = D.qs("#products-table-wrap");
    const pagEl = D.qs("#products-pagination");
    const modalEl = modal();

    // Restore control values from state.
    if (searchEl) searchEl.value = filters.query;
    if (stockEl) stockEl.value = filters.stockStatus;
    if (sortEl) sortEl.value = filters.sort;

    searchEl?.addEventListener("input", () => {
      filters.query = searchEl.value;
      filters.page = 1;
      update();
    });

    categoryEl?.addEventListener("change", () => {
      filters.category = categoryEl.value;
      filters.page = 1;
      update();
    });

    stockEl?.addEventListener("change", () => {
      filters.stockStatus = stockEl.value;
      filters.page = 1;
      update();
    });

    sortEl?.addEventListener("change", () => {
      filters.sort = sortEl.value;
      filters.page = 1;
      update();
    });

    // Table actions (event delegation).
    wrap?.addEventListener("click", (event) => {
      const clearBtn = event.target.closest("[data-action='clear-filters']");
      if (clearBtn) {
        filters.query = "";
        filters.category = "all";
        filters.stockStatus = "all";
        filters.sort = "name_asc";
        filters.page = 1;
        if (searchEl) searchEl.value = "";
        if (categoryEl) categoryEl.value = "all";
        if (stockEl) stockEl.value = "all";
        if (sortEl) sortEl.value = "name_asc";
        update();
        return;
      }

      const createBtn = event.target.closest("[data-action='open-create']");
      if (createBtn) {
        openCreateModal();
        return;
      }

      const btn = event.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");

      if (action === "view-product") openDetailsModal(id);
      if (action === "edit-product") openEditModal(id);
      if (action === "delete-product") openDeleteModal(id);
    });

    // Pagination.
    pagEl?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-page]");
      if (!btn || btn.disabled) return;
      const value = btn.getAttribute("data-page");
      const totalPages = totalPagesFor(getVisible().length);

      if (value === "prev") filters.page = Math.max(1, filters.page - 1);
      else if (value === "next") filters.page = Math.min(totalPages, filters.page + 1);
      else filters.page = Number(value);

      update();
    });

    // Modal close (backdrop / X / cancel buttons).
    modalEl?.addEventListener("click", (event) => {
      if (event.target.closest("[data-modal-close]")) closeModal();
    });

    // Escape closes modal.
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl && !modalEl.hidden) closeModal();
    });

    update();
  };

  return { render, afterRender };
})();
