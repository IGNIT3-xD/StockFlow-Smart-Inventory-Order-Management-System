/* ==========================================================================
   StockFlow — Product Service
   Owns product CRUD, validation, search/filter/sort, and activity logging.
   All mutations go through storage.save() — UI never mutates state directly.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.productService = (() => {
  "use strict";

  const C = StockFlow.constants;
  const V = StockFlow.utils.validators;
  const store = StockFlow.storage;
  const activity = StockFlow.activityService;

  /* ---------------------------------------------------------------------- */
  /* Helpers                                                                */
  /* ---------------------------------------------------------------------- */

  const getState = () => store.get();

  const isArchived = (product) => Boolean(product && product.isArchived);

  const normalizeName = (value) => V.trimString(value);
  const normalizeCategory = (value) => V.trimString(value);

  const findById = (products, id) => products.find((p) => p.id === id) || null;

  const skuTaken = (products, sku, excludeId) => {
    const normalized = V.normalizeSku(sku);
    return products.some(
      (p) => !isArchived(p) && p.id !== excludeId && V.normalizeSku(p.sku) === normalized
    );
  };

  const isReferencedByActiveOrder = (state, productId) => {
    const activeStatuses = new Set([C.ORDER_STATUSES.PENDING, C.ORDER_STATUSES.PROCESSING]);
    return (state.orders || []).some(
      (order) =>
        activeStatuses.has(order.status) &&
        Array.isArray(order.items) &&
        order.items.some((item) => item.productId === productId)
    );
  };

  const categoryLabel = (value) => {
    const v = normalizeCategory(value);
    return v || "Uncategorized";
  };

  /* ---------------------------------------------------------------------- */
  /* Validation                                                             */
  /* ---------------------------------------------------------------------- */

  const validate = (input, options = {}) => {
    const { excludeId = null, existingProducts = [] } = options;
    const errors = {};

    const name = normalizeName(input.name);
    const skuRaw = V.trimString(input.sku);
    const sku = V.normalizeSku(skuRaw);
    const category = normalizeCategory(input.category);
    const price = V.parseNumber(input.price);
    const stock = V.parseNumber(input.stock);
    const lowStockThreshold = V.parseNumber(input.lowStockThreshold);

    if (!V.isNonEmptyString(name)) {
      errors.name = "Product name is required.";
    }

    if (!V.isNonEmptyString(skuRaw)) {
      errors.sku = "SKU is required.";
    } else if (skuTaken(existingProducts, skuRaw, excludeId)) {
      errors.sku = "This SKU is already in use by another active product.";
    }

    if (!V.isNonEmptyString(category)) {
      errors.category = "Category is required.";
    }

    if (!V.isValidPrice(price)) {
      errors.price = "Price must be a number greater than zero.";
    }

    if (!V.isNonNegativeInteger(stock)) {
      errors.stock = "Stock must be a whole number (0 or more).";
    }

    if (!V.isNonNegativeInteger(lowStockThreshold)) {
      errors.lowStockThreshold = "Low-stock threshold must be a whole number (0 or more).";
    }

    return {
      ok: Object.keys(errors).length === 0,
      errors,
      values: {
        name,
        sku: skuRaw.trim(),
        skuNormalized: sku,
        category: categoryLabel(category),
        price,
        stock,
        lowStockThreshold,
      },
    };
  };

  /* ---------------------------------------------------------------------- */
  /* Queries                                                                */
  /* ---------------------------------------------------------------------- */

  /** All products including archived (raw). */
  const getAll = () => {
    const state = getState();
    return state && Array.isArray(state.products) ? state.products.slice() : [];
  };

  /** Active (non-archived) products only. */
  const getActive = () => getAll().filter((p) => !isArchived(p));

  const getById = (id) => {
    const product = findById(getAll(), id);
    return product || null;
  };

  const getCategories = () => {
    const set = new Set();
    getActive().forEach((p) => {
      if (V.isNonEmptyString(p.category)) set.add(p.category.trim());
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  };

  const search = (products, query) => {
    const q = V.trimString(query).toLowerCase();
    if (!q) return products;
    return products.filter((p) => {
      const name = (p.name || "").toLowerCase();
      const sku = (p.sku || "").toLowerCase();
      return name.includes(q) || sku.includes(q);
    });
  };

  const filterByCategory = (products, category) => {
    if (!category || category === "all") return products;
    return products.filter((p) => p.category === category);
  };

  const filterByStockStatus = (products, status) => {
    switch (status) {
      case "in_stock":
        return products.filter((p) => p.stock > p.lowStockThreshold);
      case "low_stock":
        return products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold);
      case "out_of_stock":
        return products.filter((p) => p.stock === 0);
      default:
        return products;
    }
  };

  const sortProducts = (products, sortKey) => {
    const list = products.slice();
    switch (sortKey) {
      case "name_asc":
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "name_desc":
        list.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "price_asc":
        list.sort((a, b) => a.price - b.price || a.name.localeCompare(b.name));
        break;
      case "price_desc":
        list.sort((a, b) => b.price - a.price || a.name.localeCompare(b.name));
        break;
      case "stock_asc":
        list.sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));
        break;
      case "stock_desc":
        list.sort((a, b) => b.stock - a.stock || a.name.localeCompare(b.name));
        break;
      case "newest":
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
      case "oldest":
        list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      default:
        list.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }
    return list;
  };

  /**
   * Returns filtered, sorted active products for the products view.
   * @param {{query?:string, category?:string, stockStatus?:string, sort?:string}} opts
   */
  const query = (opts = {}) => {
    let list = getActive();
    list = search(list, opts.query);
    list = filterByCategory(list, opts.category);
    list = filterByStockStatus(list, opts.stockStatus);
    list = sortProducts(list, opts.sort || "name_asc");
    return list;
  };

  /* ---------------------------------------------------------------------- */
  /* Mutations                                                              */
  /* ---------------------------------------------------------------------- */

  const create = (input) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const check = validate(input, { existingProducts: state.products });
    if (!check.ok) return { ok: false, errors: check.errors };

    const now = new Date().toISOString();
    const product = {
      id: StockFlow.utils.id.generateId("prd"),
      name: check.values.name,
      sku: check.values.sku,
      category: check.values.category,
      price: check.values.price,
      stock: check.values.stock,
      lowStockThreshold: check.values.lowStockThreshold,
      isArchived: false,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    state.products.push(product);

    activity.record({
      type: C.ACTIVITY_TYPES.PRODUCT_CREATED,
      entityType: C.ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      description: `Product "${product.name}" (${product.sku}) was created.`,
    });

    store.save(state);
    return { ok: true, product };
  };

  const update = (id, input) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const product = findById(state.products, id);
    if (!product || isArchived(product)) {
      return { ok: false, error: "Product not found." };
    }

    const check = validate(
      {
        name: input.name,
        sku: input.sku,
        category: input.category,
        price: input.price,
        stock: input.stock,
        lowStockThreshold: input.lowStockThreshold,
      },
      { excludeId: id, existingProducts: state.products }
    );
    if (!check.ok) return { ok: false, errors: check.errors };

    const before = { ...product };
    product.name = check.values.name;
    product.sku = check.values.sku;
    product.category = check.values.category;
    product.price = check.values.price;
    product.stock = check.values.stock;
    product.lowStockThreshold = check.values.lowStockThreshold;
    product.updatedAt = new Date().toISOString();

    const changes = [];
    if (before.name !== product.name) changes.push(`name → "${product.name}"`);
    if (before.sku !== product.sku) changes.push(`SKU → ${product.sku}`);
    if (before.category !== product.category) changes.push(`category → ${product.category}`);
    if (before.price !== product.price) changes.push("price updated");
    if (before.stock !== product.stock) changes.push(`stock ${before.stock} → ${product.stock}`);
    if (before.lowStockThreshold !== product.lowStockThreshold) {
      changes.push(`threshold ${before.lowStockThreshold} → ${product.lowStockThreshold}`);
    }

    const detail = changes.length ? ` (${changes.join(", ")})` : "";

    activity.record({
      type: C.ACTIVITY_TYPES.PRODUCT_UPDATED,
      entityType: C.ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      description: `Product "${product.name}" (${product.sku}) was updated${detail}.`,
    });

    store.save(state);
    return { ok: true, product, changes };
  };

  /**
   * Soft-delete (archive) a product.
   * Blocked when referenced by an active (Pending/Processing) order.
   */
  const archive = (id) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const product = findById(state.products, id);
    if (!product || isArchived(product)) {
      return { ok: false, error: "Product not found." };
    }

    if (isReferencedByActiveOrder(state, id)) {
      return {
        ok: false,
        error:
          "This product cannot be deleted because it is referenced by an active order (Pending or Processing). Complete or cancel the order first.",
      };
    }

    product.isArchived = true;
    product.archivedAt = new Date().toISOString();
    product.updatedAt = product.archivedAt;

    activity.record({
      type: C.ACTIVITY_TYPES.PRODUCT_DELETED,
      entityType: C.ENTITY_TYPES.PRODUCT,
      entityId: product.id,
      description: `Product "${product.name}" (${product.sku}) was deleted.`,
    });

    store.save(state);
    return { ok: true, product };
  };

  const countActive = () => getActive().length;

  return {
    getAll,
    getActive,
    getById,
    getCategories,
    query,
    search,
    filterByCategory,
    filterByStockStatus,
    sortProducts,
    create,
    update,
    archive,
    countActive,
    isArchived,
    validate,
  };
})();
