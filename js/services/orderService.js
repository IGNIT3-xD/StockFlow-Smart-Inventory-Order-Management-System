/* ==========================================================================
   StockFlow — Order Service
   Owns order creation, status transitions, cancellation, and queries.
   All mutations go through storage (single save via activity.record()).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.orderService = (() => {
  "use strict";

  const C = StockFlow.constants;
  const V = StockFlow.utils.validators;
  const store = StockFlow.storage;
  const activity = StockFlow.activityService;
  const { generateId } = StockFlow.utils.id;
  const { roundMoney } = StockFlow.utils.formatters;

  const getState = () => store.get();

  const isArchived = (product) => Boolean(product && product.isArchived);

  const getAll = () => {
    const state = getState();
    return state && Array.isArray(state.orders) ? state.orders.slice() : [];
  };

  const getById = (id) => getAll().find((o) => o.id === id) || null;

  const getOrderNumber = (order) => order?.orderNumber || order?.id || "order";

  const normalizeCustomer = (input = {}) => ({
    name: V.trimString(input.name),
    email: V.trimString(input.email),
    phone: V.trimString(input.phone),
  });

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const isValidPhone = (value) => {
    if (!/^[0-9+\-\s()]+$/.test(value)) return false;
    const digits = value.replace(/\D/g, "");
    return digits.length >= 7;
  };

  const validateCustomer = (input) => {
    const customer = normalizeCustomer(input);
    const errors = {};

    if (!V.isNonEmptyString(customer.name)) {
      errors.name = "Customer name is required.";
    }
    if (customer.email && !isValidEmail(customer.email)) {
      errors.email = "Enter a valid email address.";
    }
    if (customer.phone && !isValidPhone(customer.phone)) {
      errors.phone = "Enter a valid phone number.";
    }

    return { ok: Object.keys(errors).length === 0, errors, values: customer };
  };

  const nextOrderNumber = (orders) => {
    let max = 1000;
    (orders || []).forEach((o) => {
      const match = String(o.orderNumber || "").match(/(\d+)/);
      if (!match) return;
      const num = Number(match[1]);
      if (Number.isFinite(num) && num > max) max = num;
    });
    // ensure uniqueness (defensive)
    let candidate = max + 1;
    const existing = new Set((orders || []).map((o) => String(o.orderNumber)));
    while (existing.has(`SF-${candidate}`)) candidate += 1;
    return `SF-${candidate}`;
  };

  /**
   * Validate and normalize line items.
   * Returns aggregated wanted map (productId -> qty) and line-level errors.
   * Does NOT check stock (separate step so we can check all before mutating).
   */
  const normalizeItems = (items, products) => {
    const errors = {};
    const generalErrors = [];
    const cleanItems = [];

    if (!Array.isArray(items) || items.length === 0) {
      return {
        ok: false,
        errors: { items: "Add at least one product to the order." },
        cleanItems: [],
        aggregated: [],
      };
    }

    const productById = new Map((products || []).map((p) => [p.id, p]));

    items.forEach((item, index) => {
      const productId = V.trimString(item?.productId);
      const qty = V.parseNumber(item?.quantity);
      const lineErrors = {};

      if (!productId) {
        lineErrors.productId = "Select a product.";
      }

      const product = productId ? productById.get(productId) : null;
      if (productId && !product) {
        lineErrors.productId = "Selected product was not found.";
      } else if (product && isArchived(product)) {
        lineErrors.productId = "Selected product is no longer available.";
      }

      if (!V.isPositiveInteger(qty)) {
        lineErrors.quantity = "Quantity must be a whole number greater than zero.";
      }

      if (Object.keys(lineErrors).length > 0) {
        errors[index] = lineErrors;
      }

      cleanItems.push({ index, productId, quantity: qty, product });
    });

    // Aggregate duplicate product lines before stock check (PLAN §3.4).
    const aggregatedMap = new Map();
    cleanItems.forEach((line) => {
      if (!line.product || isArchived(line.product) || !V.isPositiveInteger(line.quantity)) return;
      const existing = aggregatedMap.get(line.productId);
      if (existing) {
        existing.quantity += line.quantity;
      } else {
        aggregatedMap.set(line.productId, {
          productId: line.productId,
          quantity: line.quantity,
          product: line.product,
        });
      }
    });

    const aggregated = [...aggregatedMap.values()];

    if (aggregated.length === 0 && Object.keys(errors).length === 0) {
      generalErrors.push("Add at least one valid product to the order.");
    }

    if (generalErrors.length > 0) {
      errors.items = generalErrors[0];
    }

    return {
      ok: Object.keys(errors).length === 0,
      errors,
      cleanItems,
      aggregated,
    };
  };

  const checkStock = (aggregated) => {
    const errors = {};
    for (const line of aggregated) {
      const product = line.product;
      if (product.stock < line.quantity) {
        errors.stock =
          `Insufficient stock for "${product.name}" (${product.sku}). Requested ${line.quantity}, but only ${product.stock} available.`;
        return { ok: false, errors, shortage: { productId: product.id, requested: line.quantity, available: product.stock } };
      }
    }
    return { ok: true, errors: {} };
  };

  /* ---------------------------------------------------------------------- */
  /* Queries                                                                */
  /* ---------------------------------------------------------------------- */

  const query = (opts = {}) => {
    const q = V.trimString(opts.query).toLowerCase();
    const status = opts.status || "all";
    const sort = opts.sort || "newest";

    let items = getAll();

    if (q) {
      items = items.filter((o) => {
        const num = String(o.orderNumber || "").toLowerCase();
        const name = String(o.customer?.name || "").toLowerCase();
        const email = String(o.customer?.email || "").toLowerCase();
        return num.includes(q) || name.includes(q) || email.includes(q);
      });
    }

    if (status && status !== "all") {
      items = items.filter((o) => o.status === status);
    }

    items.sort((a, b) => {
      switch (sort) {
        case "oldest":
          return new Date(a.createdAt) - new Date(b.createdAt);
        case "total_desc":
          return (Number(b.total) || 0) - (Number(a.total) || 0) || (new Date(b.createdAt) - new Date(a.createdAt));
        case "total_asc":
          return (Number(a.total) || 0) - (Number(b.total) || 0) || (new Date(b.createdAt) - new Date(a.createdAt));
        case "newest":
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

    return items;
  };

  const statusCounts = () => {
    const counts = { all: 0, Pending: 0, Processing: 0, Completed: 0, Cancelled: 0 };
    getAll().forEach((o) => {
      counts.all += 1;
      if (Object.prototype.hasOwnProperty.call(counts, o.status)) counts[o.status] += 1;
    });
    return counts;
  };

  /* ---------------------------------------------------------------------- */
  /* Mutations                                                              */
  /* ---------------------------------------------------------------------- */

  const createOrder = ({ customer, items } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const customerCheck = validateCustomer(customer);
    const itemCheck = normalizeItems(items, state.products);

    const errors = { ...customerCheck.errors };
    // merge item errors (line-level kept under errors.lineItems)
    if (itemCheck.errors.items) errors.items = itemCheck.errors.items;
    if (itemCheck.errors.stock) errors.stock = itemCheck.errors.stock;
    const lineItemErrors = {};
    Object.keys(itemCheck.errors).forEach((key) => {
      if (key !== "items" && key !== "stock") lineItemErrors[key] = itemCheck.errors[key];
    });
    if (Object.keys(lineItemErrors).length > 0) errors.lineItems = lineItemErrors;

    if (!customerCheck.ok || !itemCheck.ok) {
      return { ok: false, errors };
    }

    // Check stock for ALL aggregated items before changing anything.
    const stockCheck = checkStock(itemCheck.aggregated);
    if (!stockCheck.ok) {
      return { ok: false, errors: { stock: stockCheck.errors.stock, shortage: stockCheck.shortage } };
    }

    const now = new Date().toISOString();
    const orderId = generateId("order");
    const orderNumber = nextOrderNumber(state.orders);

    // Build snapshot items and deduct stock (safe: all validated/checked).
    const orderItems = [];
    let subtotal = 0;

    for (const line of itemCheck.aggregated) {
      const product = (state.products || []).find((p) => p.id === line.productId);
      if (!product || isArchived(product)) {
        return { ok: false, error: `Product "${line.product?.name || line.productId}" is no longer available.` };
      }
      if (product.stock < line.quantity) {
        // Defensive re-check (should not happen after checkStock).
        return {
          ok: false,
          errors: { stock: `Insufficient stock for "${product.name}" (${product.sku}).` },
        };
      }

      const unitPrice = product.price;
      const lineTotal = roundMoney(unitPrice * line.quantity);
      subtotal = roundMoney(subtotal + lineTotal);

      orderItems.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        unitPrice,
        quantity: line.quantity,
        lineTotal,
      });

      const previousStock = product.stock;
      product.stock = previousStock - line.quantity;
      product.updatedAt = now;

      if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
      state.stockMovements.unshift({
        id: generateId("movement"),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: C.MOVEMENT_TYPES.ORDER_DEDUCTION,
        quantity: line.quantity,
        previousStock,
        newStock: product.stock,
        reason: `Order #${orderNumber}`,
        referenceType: C.REFERENCE_TYPES.ORDER,
        referenceId: orderId,
        createdAt: now,
      });
    }

    const order = {
      id: orderId,
      orderNumber,
      customer: customerCheck.values,
      items: orderItems,
      subtotal,
      total: subtotal,
      status: C.ORDER_STATUSES.PENDING,
      createdAt: now,
      updatedAt: now,
      cancelledAt: null,
      stockRestoredAt: null,
    };

    if (!Array.isArray(state.orders)) state.orders = [];
    state.orders.unshift(order);

    const itemCount = orderItems.reduce((sum, i) => sum + i.quantity, 0);
    const currency = state?.settings?.currency || C.DEFAULT_CURRENCY;
    const recorded = activity.record({
      type: C.ACTIVITY_TYPES.ORDER_CREATED,
      entityType: C.ENTITY_TYPES.ORDER,
      entityId: order.id,
      description: `Order #${order.orderNumber} was created for ${order.customer.name} (${itemCount} item${itemCount === 1 ? "" : "s"}, ${currency} ${order.total.toFixed(2)}).`,
    });
    if (!recorded) store.save(state);

    return { ok: true, order };
  };
  const updateStatus = ({ orderId, nextStatus } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const order = (state.orders || []).find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found." };

    const target = V.trimString(nextStatus);
    if (!target) return { ok: false, error: "Select a status." };

    if (order.status === target) {
      return { ok: false, error: `Order is already ${target}.` };
    }

    if (target === C.ORDER_STATUSES.CANCELLED) {
      return { ok: false, error: "Use the cancel action to cancel an order." };
    }

    if (!C.canTransitionOrderStatus(order.status, target)) {
      return {
        ok: false,
        error: `Cannot change order status from ${order.status} to ${target}.`,
      };
    }

    const previousStatus = order.status;
    const now = new Date().toISOString();
    order.status = target;
    order.updatedAt = now;

    const recorded = activity.record({
      type: C.ACTIVITY_TYPES.ORDER_STATUS_CHANGED,
      entityType: C.ENTITY_TYPES.ORDER,
      entityId: order.id,
      description: `Order #${getOrderNumber(order)} status changed from ${previousStatus} to ${target}.`,
    });
    if (!recorded) store.save(state);

    return { ok: true, order, previousStatus };
  };

  const cancelOrder = ({ orderId } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const order = (state.orders || []).find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found." };

    if (order.status === C.ORDER_STATUSES.CANCELLED || order.stockRestoredAt) {
      return { ok: false, error: "This order has already been cancelled." };
    }

    if (order.status !== C.ORDER_STATUSES.PENDING && order.status !== C.ORDER_STATUSES.PROCESSING) {
      return { ok: false, error: "Only Pending or Processing orders can be cancelled." };
    }

    // Resolve all products first; no partial restoration.
    const resolved = [];
    for (const item of order.items || []) {
      const product = (state.products || []).find((p) => p.id === item.productId);
      if (!product) {
        return {
          ok: false,
          error: `Cannot restore stock because product "${item.productName || item.productId}" no longer exists.`,
        };
      }
      resolved.push({ item, product });
    }

    const now = new Date().toISOString();

    for (const { item, product } of resolved) {
      const previousStock = product.stock;
      const quantity = item.quantity;
      product.stock = previousStock + quantity;
      product.updatedAt = now;

      if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
      state.stockMovements.unshift({
        id: generateId("movement"),
        productId: product.id,
        productName: product.name,
        sku: product.sku || item.sku || "",
        type: C.MOVEMENT_TYPES.ORDER_RESTORATION,
        quantity,
        previousStock,
        newStock: product.stock,
        reason: `Cancelled order #${getOrderNumber(order)}`,
        referenceType: C.REFERENCE_TYPES.ORDER,
        referenceId: order.id,
        createdAt: now,
      });
    }

    order.status = C.ORDER_STATUSES.CANCELLED;
    order.cancelledAt = now;
    order.stockRestoredAt = now;
    order.updatedAt = now;

    const itemCount = (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const recorded = activity.record({
      type: C.ACTIVITY_TYPES.ORDER_CANCELLED,
      entityType: C.ENTITY_TYPES.ORDER,
      entityId: order.id,
      description: `Order #${getOrderNumber(order)} was cancelled and ${itemCount} item${itemCount === 1 ? "" : "s"} were restored to stock.`,
    });
    if (!recorded) store.save(state);

    return { ok: true, order };
  };

  const getAllowedNextStatuses = (orderOrStatus) => {
    const status = typeof orderOrStatus === "string" ? orderOrStatus : orderOrStatus?.status;
    return (C.ORDER_TRANSITIONS[status] || []).slice();
  };

  return {
    getAll,
    getById,
    query,
    statusCounts,
    createOrder,
    updateStatus,
    cancelOrder,
    getAllowedNextStatuses,
    getOrderNumber,
    nextOrderNumber,
    validateCustomer,
  };
})();
