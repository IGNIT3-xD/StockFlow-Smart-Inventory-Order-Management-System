/* ==========================================================================
   StockFlow — Seed data
   Runs only when no valid state exists in LocalStorage.
   Built programmatically so stock, movements, and orders stay internally
   consistent (orders are "simulated" through the real rules).
   Seeds 5 products and matching "product created" activity logs.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.seed = (() => {
  "use strict";

  const C = StockFlow.constants;
  const { generateId } = StockFlow.utils.id;
  const { roundMoney } = StockFlow.utils.formatters;

  const PRODUCT_DEFS = [
    { name: "Classic Cotton T-Shirt", sku: "TSH-001", category: "Clothing", price: 24.99, stock: 40, threshold: 10 },
    { name: "Running Sneakers", sku: "SNK-003", category: "Clothing", price: 89.99, stock: 12, threshold: 10 },
    { name: "Wireless Bluetooth Mouse", sku: "MUS-004", category: "Electronics", price: 19.99, stock: 25, threshold: 8 },
    { name: "Noise Cancelling Headphones", sku: "HDP-006", category: "Electronics", price: 129.99, stock: 3, threshold: 2 },
    { name: "Ceramic Coffee Mug Set", sku: "MUG-007", category: "Home", price: 34.5, stock: 18, threshold: 6 },
  ];

  const RESTOCK_DEFS = [];

  const ORDER_DEFS = [
    {
      num: "SF-1001",
      customer: { name: "Alex Morgan", email: "alex@example.com", phone: "+1 555 0101" },
      lines: [["HDP-006", 2], ["MUS-004", 3]],
      createdH: 120,
      path: [["Processing", 119], ["Completed", 118]],
    },
    {
      num: "SF-1002",
      customer: { name: "Jamie Chen", email: "jamie@example.com", phone: "+1 555 0102" },
      lines: [["TSH-001", 4], ["MUG-007", 2]],
      createdH: 96,
      path: [["Processing", 95], ["Completed", 94]],
    },
    {
      num: "SF-1003",
      customer: { name: "Priya Patel", email: "priya@example.com", phone: "+1 555 0103" },
      lines: [["SNK-003", 2], ["TSH-001", 1]],
      createdH: 72,
      cancelH: 68,
    },
    {
      num: "SF-1004",
      customer: { name: "Marcus Webb", email: "marcus@example.com", phone: "+1 555 0104" },
      lines: [["SNK-003", 3], ["MUG-007", 1]],
      createdH: 48,
      path: [["Processing", 47]],
    },
    {
      num: "SF-1005",
      customer: { name: "Sofia Reyes", email: "sofia@example.com", phone: "+1 555 0105" },
      lines: [["MUS-004", 2], ["HDP-006", 1]],
      createdH: 24,
      path: [],
    },
  ];

  const createSeedState = () => {
    const now = Date.now();
    const ago = (hours) => new Date(now - hours * 3600000).toISOString();

    const products = [];
    const orders = [];
    const stockMovements = [];
    const activities = [];
    const productBySku = {};
    const productById = {};

    const logActivity = (type, description, entityType, entityId, createdAt) => {
      activities.push({
        id: generateId("activity"),
        type,
        description,
        entityType,
        entityId,
        createdAt,
      });
    };

    /* ---------------- products ---------------- */

    PRODUCT_DEFS.forEach((def, index) => {
      const createdAt = ago(200 + index * 2);
      const product = {
        id: generateId("product"),
        name: def.name,
        sku: def.sku,
        category: def.category,
        price: def.price,
        stock: def.stock,
        lowStockThreshold: def.threshold,
        isArchived: false,
        archivedAt: null,
        createdAt,
        updatedAt: createdAt,
      };
      products.push(product);
      productBySku[product.sku] = product;
      productById[product.id] = product;

      logActivity(
        C.ACTIVITY_TYPES.PRODUCT_CREATED,
        `Product "${product.name}" (${product.sku}) was created.`,
        C.ENTITY_TYPES.PRODUCT,
        product.id,
        createdAt
      );
    });

    /* ---------------- order simulation helpers ---------------- */

    const createOrder = (def) => {
      const createdAt = ago(def.createdH);
      const orderId = generateId("order");

      // Aggregate duplicate lines before touching stock (PLAN §3.4 rule 3).
      const wanted = {};
      def.lines.forEach(([sku, qty]) => {
        wanted[sku] = (wanted[sku] || 0) + qty;
      });

      const items = [];
      let subtotal = 0;

      Object.keys(wanted).forEach((sku) => {
        const product = productBySku[sku];
        if (!product) throw new Error(`Seed: unknown SKU ${sku}`);

        const qty = wanted[sku];
        if (!Number.isInteger(qty) || qty <= 0) {
          throw new Error(`Seed: invalid quantity for ${sku}`);
        }
        if (product.stock < qty) {
          throw new Error(`Seed: insufficient stock for ${sku} (have ${product.stock}, need ${qty})`);
        }

        const lineTotal = roundMoney(product.price * qty);
        subtotal = roundMoney(subtotal + lineTotal);

        items.push({
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          unitPrice: product.price,
          quantity: qty,
          lineTotal,
        });

        const previousStock = product.stock;
        product.stock = previousStock - qty;
        product.updatedAt = createdAt;

        stockMovements.push({
          id: generateId("movement"),
          productId: product.id,
          productName: product.name,
          type: C.MOVEMENT_TYPES.ORDER_DEDUCTION,
          quantity: qty,
          previousStock,
          newStock: product.stock,
          reason: `Order #${def.num}`,
          referenceType: C.REFERENCE_TYPES.ORDER,
          referenceId: orderId,
          createdAt,
        });
      });

      const order = {
        id: orderId,
        orderNumber: def.num,
        customer: {
          name: def.customer.name,
          email: def.customer.email,
          phone: def.customer.phone,
        },
        items,
        subtotal,
        total: subtotal,
        status: C.ORDER_STATUSES.PENDING,
        createdAt,
        updatedAt: createdAt,
        cancelledAt: null,
        stockRestoredAt: null,
      };

      orders.push(order);
      return order;
    };

    const setStatus = (order, nextStatus, hoursAgo) => {
      if (!C.canTransitionOrderStatus(order.status, nextStatus)) {
        throw new Error(`Seed: illegal transition ${order.status} → ${nextStatus} for #${order.orderNumber}`);
      }
      const at = ago(hoursAgo);
      order.status = nextStatus;
      order.updatedAt = at;
    };

    const cancelOrder = (order, hoursAgo) => {
      if (order.status !== C.ORDER_STATUSES.PENDING && order.status !== C.ORDER_STATUSES.PROCESSING) {
        throw new Error(`Seed: cannot cancel order #${order.orderNumber} in status ${order.status}`);
      }
      if (order.stockRestoredAt) {
        throw new Error(`Seed: stock already restored for #${order.orderNumber}`);
      }

      const at = ago(hoursAgo);

      order.items.forEach((item) => {
        const product = productById[item.productId];
        if (!product) throw new Error("Seed: product missing for restoration");

        const previousStock = product.stock;
        product.stock = previousStock + item.quantity;
        product.updatedAt = at;

        stockMovements.push({
          id: generateId("movement"),
          productId: product.id,
          productName: product.name,
          type: C.MOVEMENT_TYPES.ORDER_RESTORATION,
          quantity: item.quantity,
          previousStock,
          newStock: product.stock,
          reason: `Cancelled order #${order.orderNumber}`,
          referenceType: C.REFERENCE_TYPES.ORDER,
          referenceId: order.id,
          createdAt: at,
        });
      });

      order.status = C.ORDER_STATUSES.CANCELLED;
      order.cancelledAt = at;
      order.stockRestoredAt = at;
      order.updatedAt = at;
    };

    const restock = (def) => {
      const product = productBySku[def.sku];
      if (!product) throw new Error(`Seed: unknown restock SKU ${def.sku}`);
      if (!Number.isInteger(def.quantity) || def.quantity <= 0) {
        throw new Error(`Seed: invalid restock quantity for ${def.sku}`);
      }

      const at = ago(def.hoursAgo);
      const previousStock = product.stock;
      product.stock = previousStock + def.quantity;
      product.updatedAt = at;

      stockMovements.push({
        id: generateId("movement"),
        productId: product.id,
        productName: product.name,
        type: C.MOVEMENT_TYPES.INCREASE,
        quantity: def.quantity,
        previousStock,
        newStock: product.stock,
        reason: def.reason,
        referenceType: C.REFERENCE_TYPES.MANUAL,
        referenceId: null,
        createdAt: at,
      });
    };

    /* ---------------- build timeline (oldest first) ---------------- */

    const events = [];

    RESTOCK_DEFS.forEach((def) => {
      events.push({ hoursAgo: def.hoursAgo, run: () => restock(def) });
    });

    ORDER_DEFS.forEach((def) => {
      const orderRef = { current: null };

      events.push({
        hoursAgo: def.createdH,
        run: () => {
          orderRef.current = createOrder(def);
        },
      });

      (def.path || []).forEach(([status, hoursAgo]) => {
        events.push({
          hoursAgo,
          run: () => setStatus(orderRef.current, status, hoursAgo),
        });
      });

      if (def.cancelH) {
        events.push({
          hoursAgo: def.cancelH,
          run: () => cancelOrder(orderRef.current, def.cancelH),
        });
      }
    });

    // Oldest first: larger "hoursAgo" runs earlier.
    events.sort((a, b) => b.hoursAgo - a.hoursAgo);
    events.forEach((event) => event.run());

    /* ---------------- final ordering (newest first) ---------------- */

    const newestFirst = (a, b) => {
      if (a.createdAt === b.createdAt) return 0;
      return a.createdAt < b.createdAt ? 1 : -1;
    };

    stockMovements.sort(newestFirst);
    orders.sort(newestFirst);
    activities.sort(newestFirst);

    return {
      schemaVersion: C.SCHEMA_VERSION,
      products,
      orders,
      stockMovements,
      activities,
      settings: {
        currency: C.DEFAULT_CURRENCY,
        theme: "light",
      },
    };
  };

  return { createSeedState };
})();
