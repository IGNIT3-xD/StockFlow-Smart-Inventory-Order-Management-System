/* ==========================================================================
   StockFlow — Archive view
   Archived (soft-deleted) products: restore, manual permanent delete, 30-day
   auto-purge indicator. All mutations delegate to productService.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.archiveView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;
  const P = StockFlow.productService;
  const notify = StockFlow.ui.notifications;

  const PAGE_SIZE = 6;

  const filters = { query: "", sort: "archived_desc", page: 1 };

  const getCurrency = () => {
    const state = StockFlow.storage.get();
    return state?.settings?.currency || C.DEFAULT_CURRENCY;
  };

  const getVisible = () => P.queryArchived({ query: filters.query, sort: filters.sort });
  const totalPagesFor = (count) => Math.max(1, Math.ceil(count / PAGE_SIZE));
  const hasFilters = () => filters.query.trim() !== "";

  const daysLabel = (product) => {
    const days = P.daysUntilPurge(product, Date.now());
    if (days <= 0) return { text: "Eligible for deletion", className: "badge-danger" };
    if (days <= 7) return { text: `${days} day${days === 1 ? "" : "s"} left`, className: "badge-warning" };
    return { text: `${days} day${days === 1 ? "" : "s"} left`, className: "badge-neutral" };
  };

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Archive</h2>
          <p class="page-subtitle">Deleted products are kept for ${C.ARCHIVE_RETENTION_DAYS} days before permanent removal</p>
        </div>
        <p class="page-meta" id="archive-count" aria-live="polite"></p>
      </header>

      <section class="panel">
        <div class="panel-header products-toolbar">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              type="search"
              id="archive-search"
              class="form-input activity-search"
              placeholder="Search archived products..."
              aria-label="Search archived products by name or SKU"
            />
          </label>

          <select id="archive-sort" class="form-select activity-select" aria-label="Sort archived products">
            <option value="archived_desc">Recently deleted</option>
            <option value="archived_asc">Oldest deleted</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="archive-table-wrap" class="table-wrap"></div>
        </div>

        <div id="archive-pagination" class="pagination" hidden></div>
      </section>
    </div>

    <div id="archive-modal" class="modal" hidden>
      <div class="modal-backdrop" data-modal-close></div>
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="archive-modal-title">
        <div class="modal-header">
          <div>
            <h3 class="modal-title" id="archive-modal-title">Archived product</h3>
            <p class="modal-subtitle" id="archive-modal-subtitle"></p>
          </div>
          <button type="button" class="icon-btn" data-modal-close aria-label="Close dialog">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div class="modal-body" id="archive-modal-body"></div>
        <div class="modal-footer" id="archive-modal-footer"></div>
      </div>
    </div>`;

  const rowHtml = (product) => {
    const days = daysLabel(product);
    return `
    <tr data-product-id="${D.escapeHtml(product.id)}">
      <td>
        <div class="product-cell">
          <span class="product-name">${D.escapeHtml(product.name)}</span>
          <span class="product-sku">${D.escapeHtml(product.sku)}</span>
        </div>
      </td>
      <td>${D.escapeHtml(product.category || "—")}</td>
      <td class="num">${D.escapeHtml(F.formatCurrency(product.price, getCurrency()))}</td>
      <td class="date-cell">${D.escapeHtml(F.formatDateTime(product.archivedAt))}</td>
      <td><span class="badge ${days.className}">${D.escapeHtml(days.text)}</span></td>
      <td class="actions-cell">
        <div class="row-actions">
          <button type="button" class="btn-icon" data-action="view-archived" data-id="${D.escapeHtml(product.id)}" aria-label="View ${D.escapeHtml(product.name)}" title="View details">
            <i class="fa-solid fa-eye" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon" data-action="restore-product" data-id="${D.escapeHtml(product.id)}" aria-label="Restore ${D.escapeHtml(product.name)}" title="Restore">
            <i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i>
          </button>
          <button type="button" class="btn-icon btn-icon--danger" data-action="purge-product" data-id="${D.escapeHtml(product.id)}" aria-label="Delete ${D.escapeHtml(product.name)} permanently" title="Delete permanently">
            <i class="fa-solid fa-trash" aria-hidden="true"></i>
          </button>
        </div>
      </td>
    </tr>`;
  };

  const tableHtml = (items) => `
    <table class="table products-table">
      <thead>
        <tr>
          <th>Product</th>
          <th>Category</th>
          <th class="num">Price</th>
          <th>Deleted at</th>
          <th>Auto-delete</th>
          <th class="actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>${items.map(rowHtml).join("")}</tbody>
    </table>`;

  const emptyHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-box-archive"></i>
      <p class="empty-title">No archived products</p>
      <p class="empty-text">Deleted products will appear here for ${C.ARCHIVE_RETENTION_DAYS} days before they are removed permanently.</p>
    </div>`;

  const emptyFilteredHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-magnifying-glass"></i>
      <p class="empty-title">No matching archived products</p>
      <p class="empty-text">Try a different search term.</p>
      <button type="button" class="btn btn-outline btn-sm" data-action="clear-filters">
        <i class="fa-solid fa-xmark"></i> Clear search
      </button>
    </div>`;

  const pageNumbersHtml = (page, totalPages) => {
    let pages;
    if (totalPages <= 7) pages = Array.from({ length: totalPages }, (_, i) => i + 1);
    else {
      const wanted = new Set([1, totalPages, page, page - 1, page + 1]);
      pages = [...wanted].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    }
    let html = "";
    let prev = 0;
    pages.forEach((p) => {
      if (p - prev > 1) html += '<span class="pagination-ellipsis" aria-hidden="true">…</span>';
      html += `<button type="button" class="btn btn-outline btn-sm pagination-page${p === page ? " is-active" : ""}" data-page="${p}" ${p === page ? 'aria-current="page"' : ""}>${p}</button>`;
      prev = p;
    });
    return html;
  };

  const paginationHtml = (page, totalPages) => `
    <button type="button" class="btn btn-outline btn-sm pagination-nav" data-page="prev" ${page <= 1 ? "disabled" : ""}>‹ Prev</button>
    <div class="pagination-pages">${pageNumbersHtml(page, totalPages)}</div>
    <button type="button" class="btn btn-outline btn-sm pagination-nav" data-page="next" ${page >= totalPages ? "disabled" : ""}>Next ›</button>
    <span class="pagination-info">Page ${page} of ${totalPages}</span>`;

  const update = () => {
    const wrap = D.qs("#archive-table-wrap");
    const countEl = D.qs("#archive-count");
    const pagEl = D.qs("#archive-pagination");
    if (!wrap) return;

    const total = P.countArchived();
    const items = getVisible();
    const totalPages = totalPagesFor(items.length);
    if (filters.page > totalPages) filters.page = totalPages;
    if (filters.page < 1) filters.page = 1;
    const pageItems = items.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE);

    if (countEl) {
      countEl.textContent = hasFilters()
        ? `${items.length} of ${total} archived`
        : `${total} archived`;
    }

    if (total === 0) wrap.innerHTML = emptyHtml();
    else if (items.length === 0) wrap.innerHTML = emptyFilteredHtml();
    else wrap.innerHTML = tableHtml(pageItems);

    if (pagEl) {
      const show = items.length > 0 && totalPages > 1;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(filters.page, totalPages) : "";
    }
  };

  const modal = () => D.qs("#archive-modal");
  const modalBody = () => D.qs("#archive-modal-body");
  const modalFooter = () => D.qs("#archive-modal-footer");

  const openModal = ({ title, subtitle, bodyHtml, footerHtml }) => {
    const m = modal();
    if (!m) return;
    D.qs("#archive-modal-title").textContent = title;
    D.qs("#archive-modal-subtitle").textContent = subtitle || "";
    modalBody().innerHTML = bodyHtml;
    modalFooter().innerHTML = footerHtml;
    m.hidden = false;
    document.body.classList.add("modal-open");
    const first = m.querySelector("button:not([data-modal-close]), input, select, textarea");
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

  const showErrors = (errors) => {
    const m = modal();
    if (!m) return;
    const general = m.querySelector('[data-error="general"]');
    if (general) general.textContent = errors.general || "";
  };

  const openViewModal = (id) => {
    const product = P.getById(id);
    if (!product || !product.isArchived) { notify.error("Archived product not found."); update(); return; }
    const days = daysLabel(product);
    const detailRow = (label, valueHtml) => `
      <div class="detail-row">
        <dt class="detail-label">${D.escapeHtml(label)}</dt>
        <dd class="detail-value">${valueHtml}</dd>
      </div>`;
    openModal({
      title: "Archived product details",
      subtitle: "Review this product before restoring or deleting it permanently.",
      bodyHtml: `
        <div class="archive-detail-hero">
          <div class="archive-detail-icon">
            <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
          </div>
          <div class="archive-detail-hero-main">
            <p class="archive-detail-name">${D.escapeHtml(product.name)}</p>
            <p class="archive-detail-sku mono">${D.escapeHtml(product.sku)}</p>
          </div>
          <div class="archive-detail-badges">
            <span class="badge badge-danger">Archived</span>
            <span class="badge ${days.className}">${D.escapeHtml(days.text)}</span>
          </div>
        </div>

        <dl class="detail-grid archive-detail-grid">
          ${detailRow("Category", D.escapeHtml(product.category || "—"))}
          ${detailRow("Price", D.escapeHtml(F.formatCurrency(product.price, getCurrency())))}
          ${detailRow("Stock at deletion", String(product.stock))}
          ${detailRow("Low-stock threshold", String(product.lowStockThreshold))}
          ${detailRow("Deleted at", D.escapeHtml(F.formatDateTime(product.archivedAt)))}
          ${detailRow("Created", D.escapeHtml(F.formatDateTime(product.createdAt)))}
          ${detailRow("Last updated", D.escapeHtml(F.formatDateTime(product.updatedAt)))}
          ${detailRow("Product ID", `<span class="mono mono--muted">${D.escapeHtml(product.id)}</span>`)}
        </dl>

        <p class="archive-detail-note">
          <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
          This product stays in Archive for ${C.ARCHIVE_RETENTION_DAYS} days, then it is permanently deleted automatically.
        </p>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Close</button>
        <button type="button" class="btn btn-danger btn-outline" id="archive-purge-btn"><i class="fa-solid fa-trash"></i> Delete permanently</button>
        <button type="button" class="btn btn-primary" id="archive-restore-btn"><i class="fa-solid fa-trash-arrow-up"></i> Restore</button>`,
    });
    D.qs("#archive-restore-btn")?.addEventListener("click", () => { closeModal(); openRestoreModal(id); });
    D.qs("#archive-purge-btn")?.addEventListener("click", () => { closeModal(); openPurgeModal(id); });
  };

  const openRestoreModal = (id) => {
    const product = P.getById(id);
    if (!product || !product.isArchived) { notify.error("Archived product not found."); update(); return; }
    openModal({
      title: "Restore product",
      subtitle: "The product will be returned to your active catalog.",
      bodyHtml: `
        <div class="confirm-block">
          <div class="confirm-icon confirm-icon--success"><i class="fa-solid fa-trash-arrow-up" aria-hidden="true"></i></div>
          <div>
            <p class="confirm-text">Restore <strong>${D.escapeHtml(product.name)}</strong> (<span class="mono">${D.escapeHtml(product.sku)}</span>)?</p>
            <p class="confirm-note">It will become available in Products, Inventory, and order selection again.</p>
            <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
          </div>
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-primary" id="confirm-restore-btn"><i class="fa-solid fa-trash-arrow-up"></i> Restore product</button>`,
    });
    D.qs("#confirm-restore-btn")?.addEventListener("click", () => {
      const result = P.restore(id);
      if (!result.ok) { showErrors({ general: result.error || "Could not restore product." }); return; }
      closeModal();
      notify.success(`"${product.name}" was restored.`);
      update();
    });
  };

  const openPurgeModal = (id) => {
    const product = P.getById(id);
    if (!product || !product.isArchived) { notify.error("Archived product not found."); update(); return; }
    openModal({
      title: "Delete permanently",
      subtitle: "This cannot be undone.",
      bodyHtml: `
        <div class="confirm-block">
          <div class="confirm-icon"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></div>
          <div>
            <p class="confirm-text">Permanently delete <strong>${D.escapeHtml(product.name)}</strong> (<span class="mono">${D.escapeHtml(product.sku)}</span>)?</p>
            <p class="confirm-note">The product record will be removed. Existing order snapshots and activity history will be kept.</p>
            <p class="field-error field-error--general" data-error="general" aria-live="polite"></p>
          </div>
        </div>`,
      footerHtml: `
        <button type="button" class="btn btn-outline" data-modal-close>Cancel</button>
        <button type="button" class="btn btn-danger" id="confirm-purge-btn"><i class="fa-solid fa-trash"></i> Delete permanently</button>`,
    });
    D.qs("#confirm-purge-btn")?.addEventListener("click", () => {
      const result = P.removePermanently(id);
      if (!result.ok) { showErrors({ general: result.error || "Could not delete product." }); return; }
      closeModal();
      notify.success(`"${product.name}" was permanently deleted.`);
      update();
    });
  };

  const afterRender = () => {
    // Purge expired items when visiting the page too (in addition to app boot).
    P.purgeExpiredArchived();

    const searchEl = D.qs("#archive-search");
    const sortEl = D.qs("#archive-sort");
    const tableWrap = D.qs("#archive-table-wrap");
    const pagEl = D.qs("#archive-pagination");
    const modalEl = D.qs("#archive-modal");

    searchEl?.addEventListener("input", (e) => { filters.query = e.target.value; filters.page = 1; update(); });
    sortEl?.addEventListener("change", (e) => { filters.sort = e.target.value; filters.page = 1; update(); });

    tableWrap?.addEventListener("click", (event) => {
      const clear = event.target.closest("[data-action='clear-filters']");
      if (clear) { filters.query = ""; filters.page = 1; if (searchEl) searchEl.value = ""; update(); return; }
      const btn = event.target.closest("[data-action]");
      if (!btn) return;
      const id = btn.getAttribute("data-id");
      const action = btn.getAttribute("data-action");
      if (action === "view-archived") openViewModal(id);
      if (action === "restore-product") openRestoreModal(id);
      if (action === "purge-product") openPurgeModal(id);
    });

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

    modalEl?.addEventListener("click", (event) => { if (event.target.closest("[data-modal-close]")) closeModal(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modalEl && !modalEl.hidden) closeModal(); });

    update();
  };

  return { render, afterRender };
})();
