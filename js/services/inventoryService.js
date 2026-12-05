/* ==========================================================================
   StockFlow — Inventory Service
   Owns stock adjustments, threshold updates, and movement history queries.
   All mutations go through storage (via activity.record/save) — UI never
   mutates state directly.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.inventoryService = (() => {
  "use strict";

  const C = StockFlow.constants;
  const V = StockFlow.utils.validators;
  const store = StockFlow.storage;
  const activity = StockFlow.activityService;
  const { generateId } = StockFlow.utils.id;

  const getState = () => store.get();

  const isArchived = (product) => Boolean(product && product.isArchived);

  const findActiveProduct = (state, productId) => {
    const products = state && Array.isArray(state.products) ? state.products : [];
    const product = products.find((p) => p.id === productId) || null;
    if (!product || isArchived(product)) return null;
    return product;
  };

  const stockStatus = (stock, threshold) => {
    if (stock === 0) return "out_of_stock";
    if (stock <= threshold) return "low_stock";
    return "in_stock";
  };

  const statusLabel = (status) => {
    switch (status) {
      case "out_of_stock":
        return "Out of stock";
      case "low_stock":
        return "Low stock";
      default:
        return "In stock";
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Queries                                                                */
  /* ---------------------------------------------------------------------- */

  const getActiveProducts = () => {
    const state = getState();
    const products = state && Array.isArray(state.products) ? state.products : [];
    return products.filter((p) => !isArchived(p));
  };

  const getStockRows = (opts = {}) => {
    const q = V.trimString(opts.query).toLowerCase();
    const status = opts.status || "all";
    const sort = opts.sort || "name_asc";

    let rows = getActiveProducts().map((p) => ({
      ...p,
      stockStatus: stockStatus(p.stock, p.lowStockThreshold),
    }));

    if (q) {
      rows = rows.filter((p) => {
        const name = (p.name || "").toLowerCase();
        const sku = (p.sku || "").toLowerCase();
        return name.includes(q) || sku.includes(q);
      });
    }

    if (status !== "all") {
      rows = rows.filter((p) => p.stockStatus === status);
    }

    rows.sort((a, b) => {
      switch (sort) {
        case "name_desc":
          return b.name.localeCompare(a.name);
        case "stock_asc":
          return a.stock - b.stock || a.name.localeCompare(b.name);
        case "stock_desc":
          return b.stock - a.stock || a.name.localeCompare(b.name);
        case "threshold_asc":
          return a.lowStockThreshold - b.lowStockThreshold || a.name.localeCompare(b.name);
        case "threshold_desc":
          return b.lowStockThreshold - a.lowStockThreshold || a.name.localeCompare(b.name);
        case "name_asc":
        default:
          return a.name.localeCompare(b.name);
      }
    });

    return rows;
  };

  const getProductById = (id) => {
    const state = getState();
    if (!state) return null;
    return findActiveProduct(state, id);
  };

  const getMovements = (opts = {}) => {
    const state = getState();
    const all = state && Array.isArray(state.stockMovements) ? state.stockMovements.slice() : [];
    const productId = opts.productId || "all";
    const type = opts.type || "all";
    const q = V.trimString(opts.query).toLowerCase();
    const sort = opts.sort === "oldest" ? "oldest" : "newest";

    let items = all;

    if (productId && productId !== "all") {
      items = items.filter((m) => m.productId === productId);
    }

    if (type && type !== "all") {
      items = items.filter((m) => m.type === type);
    }

    if (q) {
      items = items.filter((m) => {
        const name = (m.productName || "").toLowerCase();
        const reason = (m.reason || "").toLowerCase();
        // sku isn't stored on movement; resolve from current product list when possible
        const product = (state.products || []).find((p) => p.id === m.productId);
        const sku = ((product && product.sku) || m.sku || "").toLowerCase();
        return name.includes(q) || reason.includes(q) || sku.includes(q);
      });
    }

    items.sort((a, b) => {
      const da = new Date(a.createdAt).getTime();
      const db = new Date(b.createdAt).getTime();
      if (da === db) return 0;
      return sort === "oldest" ? da - db : db - da;
    });

    return items;
  };

  /* ---------------------------------------------------------------------- */
  /* Mutations                                                              */
  /* ---------------------------------------------------------------------- */

  const adjustStock = ({ productId, mode, quantity, reason } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const product = findActiveProduct(state, productId);
    if (!product) return { ok: false, error: "Product not found." };

    if (mode !== "increase" && mode !== "decrease") {
      return { ok: false, errors: { mode: "Choose increase or decrease." } };
    }

    const qty = V.parseNumber(quantity);
    const errors = {};

    if (!V.isPositiveInteger(qty)) {
      errors.quantity = "Quantity must be a whole number greater than zero.";
    }

    const cleanReason = V.trimString(reason);
    if (!V.isNonEmptyString(cleanReason)) {
      errors.reason = "Reason is required.";
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    const previousStock = product.stock;
    let newStock;

    if (mode === "increase") {
      newStock = previousStock + qty;
    } else {
      if (previousStock < qty) {
        return {
          ok: false,
          errors: {
            quantity: `Cannot decrease by ${qty}. Only ${previousStock} unit${previousStock === 1 ? "" : "s"} in stock.`,
          },
        };
      }
      newStock = previousStock - qty;
    }

    const now = new Date().toISOString();
    const movementType = mode === "increase" ? C.MOVEMENT_TYPES.INCREASE : C.MOVEMENT_TYPES.DECREASE;
    const movement = {
      id: generateId("movement"),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: movementType,
      quantity: qty,
      previousStock,
      newStock,
      reason: cleanReason,
      referenceType: C.REFERENCE_TYPES.MANUAL,
      referenceId: null,
      createdAt: now,
    };

    product.stock = newStock;
    product.updatedAt = now;

    if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
    state.stockMovements.unshift(movement);

    const activityType =
      mode === "increase" ? C.ACTIVITY_TYPES.STOCK_INCREASED : C.ACTIVITY_TYPES.STOCK_DECREASED;
    const verb = mode === "increase" ? "increased" : "decreased";

    // record() persists state (single save).
    const recorded = activity.record({
      type: activityType,
      entityType: C.ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      description: `Stock ${verb} for "${product.name}" (${product.sku}) by ${qty} (${previousStock} → ${newStock}). Reason: ${cleanReason}`,
    });

    if (!recorded) {
      // Fallback: persist mutation even if activity record was rejected unexpectedly.
      store.save(state);
    }

    return { ok: true, product, movement };
  };

  const updateThreshold = ({ productId, lowStockThreshold } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const product = findActiveProduct(state, productId);
    if (!product) return { ok: false, error: "Product not found." };

    const nextThreshold = V.parseNumber(lowStockThreshold);
    if (!V.isNonNegativeInteger(nextThreshold)) {
      return {
        ok: false,
        errors: { lowStockThreshold: "Low-stock threshold must be a whole number (0 or more)." },
      };
    }

    const previousThreshold = product.lowStockThreshold;
    if (nextThreshold === previousThreshold) {
      return {
        ok: false,
        errors: { lowStockThreshold: "Enter a different threshold to save a change." },
      };
    }

    const now = new Date().toISOString();
    product.lowStockThreshold = nextThreshold;
    product.updatedAt = now;

    const recorded = activity.record({
      type: C.ACTIVITY_TYPES.THRESHOLD_CHANGED,
      entityType: C.ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      description: `Low-stock threshold for "${product.name}" (${product.sku}) changed from ${previousThreshold} to ${nextThreshold}.`,
    });

    if (!recorded) {
      store.save(state);
    }

    return { ok: true, product, previousThreshold };
  };

  return {
    getStockRows,
    getProductById,
    getMovements,
    stockStatus,
    statusLabel,
    adjustStock,
    updateThreshold,
  };
})();
