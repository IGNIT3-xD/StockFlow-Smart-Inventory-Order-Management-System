/* ==========================================================================
   StockFlow — Activity Log view
   Search, type filter, sort order, pagination (6 per page), empty states.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.ui = StockFlow.ui || {};

StockFlow.ui.activityView = (() => {
  "use strict";

  const C = StockFlow.constants;
  const D = StockFlow.utils.dom;
  const F = StockFlow.utils.formatters;
  const S = StockFlow.activityService;

  const PAGE_SIZE = 6;

  const TYPE_META = {
    PRODUCT_CREATED: { icon: "fa-circle-plus", label: "Product created", modifier: "activity-icon--success" },
    PRODUCT_UPDATED: { icon: "fa-pen", label: "Product updated", modifier: "" },
    PRODUCT_DELETED: { icon: "fa-trash", label: "Product deleted", modifier: "activity-icon--danger" },
    PRODUCT_RESTORED: { icon: "fa-trash-arrow-up", label: "Product restored", modifier: "activity-icon--success" },
    PRODUCT_PURGED: { icon: "fa-trash-can", label: "Product permanently deleted", modifier: "activity-icon--danger" },
    STOCK_INCREASED: { icon: "fa-arrow-up", label: "Stock increased", modifier: "activity-icon--success" },
    STOCK_DECREASED: { icon: "fa-arrow-down", label: "Stock decreased", modifier: "activity-icon--warning" },
    THRESHOLD_CHANGED: { icon: "fa-sliders", label: "Threshold changed", modifier: "" },
    ORDER_CREATED: { icon: "fa-cart-shopping", label: "Order created", modifier: "activity-icon--primary" },
    ORDER_STATUS_CHANGED: { icon: "fa-arrows-rotate", label: "Order status changed", modifier: "activity-icon--primary" },
    ORDER_CANCELLED: { icon: "fa-ban", label: "Order cancelled", modifier: "activity-icon--danger" },
  };

  const filters = { query: "", type: "all", sort: "desc", page: 1 };

  const hasActiveFilters = () => filters.query.trim() !== "" || filters.type !== "all";

  const getVisible = () => {
    let items = S.getByType(filters.type);
    items = S.search(items, filters.query);
    return items.sort(filters.sort === "desc" ? S.newestFirst : S.oldestFirst);
  };

  const totalPagesFor = (itemCount) => Math.max(1, Math.ceil(itemCount / PAGE_SIZE));

  const entityBadgeHtml = (entityType) => {
    if (entityType === C.ENTITY_TYPES.ORDER) {
      return '<span class="badge badge-primary">Order</span>';
    }
    return '<span class="badge badge-info">Product</span>';
  };

  const itemHtml = (a) => {
    const meta = TYPE_META[a.type] || { icon: "fa-clock", label: a.type, modifier: "" };
    return `
      <div class="activity-item">
        <span class="activity-icon ${meta.modifier}" aria-hidden="true">
          <i class="fa-solid ${meta.icon}"></i>
        </span>
        <div class="activity-body">
          <p class="activity-desc">${D.escapeHtml(a.description)}</p>
          <div class="activity-meta">
            <span class="activity-type">${meta.label}</span>
            ${entityBadgeHtml(a.entityType)}
            <span
              class="activity-time"
              title="${D.escapeHtml(F.formatDateTime(a.createdAt))}"
            >${D.escapeHtml(F.formatRelativeTime(a.createdAt))}</span>
          </div>
        </div>
      </div>`;
  };

  const emptyNoActivityHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-clock-rotate-left"></i>
      <p class="empty-title">No activity yet</p>
      <p class="empty-text">
        Actions like creating products, adjusting stock, and placing orders
        will be recorded here automatically.
      </p>
    </div>`;

  const emptyNoMatchHtml = () => `
    <div class="empty-state">
      <i class="fa-solid fa-magnifying-glass"></i>
      <p class="empty-title">No matching activities</p>
      <p class="empty-text">
        Nothing matches your search and filters. Try a different term
        or clear the filters.
      </p>
      <button type="button" class="btn btn-outline btn-sm" data-action="clear-filters">
        <i class="fa-solid fa-xmark"></i> Clear filters
      </button>
    </div>`;

  /** Page-number buttons with ellipsis when there are many pages. */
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
        <button
          type="button"
          class="btn btn-outline btn-sm pagination-page${p === page ? " is-active" : ""}"
          data-page="${p}"
          aria-label="Page ${p}"
          ${p === page ? 'aria-current="page"' : ""}
        >${p}</button>`;
      prev = p;
    });
    return html;
  };

  const paginationHtml = (page, totalPages) => `
    <button
      type="button"
      class="btn btn-outline btn-sm pagination-nav"
      data-page="prev"
      aria-label="Previous page"
      ${page <= 1 ? "disabled" : ""}
    >‹ Prev</button>
    <div class="pagination-pages">${pageNumbersHtml(page, totalPages)}</div>
    <button
      type="button"
      class="btn btn-outline btn-sm pagination-nav"
      data-page="next"
      aria-label="Next page"
      ${page >= totalPages ? "disabled" : ""}
    >Next ›</button>
    <span class="pagination-info">Page ${page} of ${totalPages}</span>`;

  const render = () => `
    <div class="page">
      <header class="page-header">
        <div>
          <h2 class="page-title">Activity Log</h2>
          <p class="page-subtitle">Everything that has happened in your workspace</p>
        </div>
        <p class="page-meta" id="activity-count" aria-live="polite"></p>
      </header>

      <section class="panel">
        <div class="panel-header activity-toolbar">
          <label class="search-wrap">
            <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              type="search"
              id="activity-search"
              class="form-input activity-search"
              placeholder="Search activities..."
              aria-label="Search activities"
            />
          </label>

          <select id="activity-type" class="form-select activity-select" aria-label="Filter by activity type">
            <option value="all">All types</option>
            ${Object.values(C.ACTIVITY_TYPES)
              .map((t) => `<option value="${t}">${TYPE_META[t].label}</option>`)
              .join("")}
          </select>

          <select id="activity-sort" class="form-select activity-select" aria-label="Sort order">
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>

        <div class="panel-body panel-body--flush">
          <div id="activity-list" class="activity-list"></div>
        </div>

        <div id="activity-pagination" class="pagination" hidden></div>
      </section>
    </div>`;

  const update = () => {
    const listEl = D.qs("#activity-list");
    const countEl = D.qs("#activity-count");
    const pagEl = D.qs("#activity-pagination");
    if (!listEl) return;

    const total = S.count();
    const items = getVisible();
    const totalPages = totalPagesFor(items.length);

    if (filters.page > totalPages) filters.page = totalPages;
    if (filters.page < 1) filters.page = 1;

    const pageItems = items.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE);

    if (countEl) {
      countEl.textContent = hasActiveFilters()
        ? `${items.length} of ${total} ${total === 1 ? "activity" : "activities"}`
        : `${total} ${total === 1 ? "activity" : "activities"}`;
    }

    if (total === 0) {
      listEl.innerHTML = emptyNoActivityHtml();
    } else if (items.length === 0) {
      listEl.innerHTML = emptyNoMatchHtml();
    } else {
      listEl.innerHTML = pageItems.map(itemHtml).join("");
    }

    if (pagEl) {
      const show = items.length > 0 && totalPages > 1;
      pagEl.hidden = !show;
      pagEl.innerHTML = show ? paginationHtml(filters.page, totalPages) : "";
    }
  };

  const resetFilters = () => {
    filters.query = "";
    filters.type = "all";
    filters.sort = "desc";
    filters.page = 1;

    const searchEl = D.qs("#activity-search");
    const typeEl = D.qs("#activity-type");
    const sortEl = D.qs("#activity-sort");
    if (searchEl) searchEl.value = "";
    if (typeEl) typeEl.value = "all";
    if (sortEl) sortEl.value = "desc";
  };

  const afterRender = () => {
    const searchEl = D.qs("#activity-search");
    const typeEl = D.qs("#activity-type");
    const sortEl = D.qs("#activity-sort");
    const listEl = D.qs("#activity-list");
    const pagEl = D.qs("#activity-pagination");

    searchEl?.addEventListener("input", () => {
      filters.query = searchEl.value;
      filters.page = 1;
      update();
    });

    typeEl?.addEventListener("change", () => {
      filters.type = typeEl.value;
      filters.page = 1;
      update();
    });

    sortEl?.addEventListener("change", () => {
      filters.sort = sortEl.value;
      filters.page = 1;
      update();
    });

    listEl?.addEventListener("click", (event) => {
      if (event.target.closest("[data-action='clear-filters']")) {
        resetFilters();
        update();
      }
    });

    pagEl?.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-page]");
      if (!btn || btn.disabled) return;

      const totalPages = totalPagesFor(getVisible().length);
      const target = btn.dataset.page;

      if (target === "prev") filters.page = Math.max(1, filters.page - 1);
      else if (target === "next") filters.page = Math.min(totalPages, filters.page + 1);
      else {
        const n = Number(target);
        if (Number.isInteger(n) && n >= 1 && n <= totalPages) filters.page = n;
      }
      update();
    });

    update();
  };

  return { render, afterRender };
})();
