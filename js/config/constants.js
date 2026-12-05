/* ==========================================================================
   StockFlow — Constants
   Single source of truth for keys, enums, and order status rules.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.constants = (() => {
  "use strict";

  const STORAGE_KEY = "stockflow_state_v1";
  const SCHEMA_VERSION = 3;

  const SUPPORTED_CURRENCIES = Object.freeze(["USD", "EUR", "BDT"]);
  const DEFAULT_CURRENCY = "USD";
  const ARCHIVE_RETENTION_DAYS = 30;

  const ACTIVITY_TYPES = Object.freeze({
    PRODUCT_CREATED: "PRODUCT_CREATED",
    PRODUCT_UPDATED: "PRODUCT_UPDATED",
    PRODUCT_DELETED: "PRODUCT_DELETED",
    PRODUCT_RESTORED: "PRODUCT_RESTORED",
    PRODUCT_PURGED: "PRODUCT_PURGED",
    STOCK_INCREASED: "STOCK_INCREASED",
    STOCK_DECREASED: "STOCK_DECREASED",
    THRESHOLD_CHANGED: "THRESHOLD_CHANGED",
    ORDER_CREATED: "ORDER_CREATED",
    ORDER_STATUS_CHANGED: "ORDER_STATUS_CHANGED",
    ORDER_CANCELLED: "ORDER_CANCELLED",
  });

  const MOVEMENT_TYPES = Object.freeze({
    INCREASE: "INCREASE",
    DECREASE: "DECREASE",
    ORDER_DEDUCTION: "ORDER_DEDUCTION",
    ORDER_RESTORATION: "ORDER_RESTORATION",
  });

  const REFERENCE_TYPES = Object.freeze({
    MANUAL: "manual",
    ORDER: "order",
  });

  const ORDER_STATUSES = Object.freeze({
    PENDING: "Pending",
    PROCESSING: "Processing",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  });

  const ORDER_TRANSITIONS = Object.freeze({
    Pending: Object.freeze(["Processing", "Cancelled"]),
    Processing: Object.freeze(["Completed", "Cancelled"]),
    Completed: Object.freeze([]),
    Cancelled: Object.freeze([]),
  });

  const ENTITY_TYPES = Object.freeze({
    PRODUCT: "product",
    ORDER: "order",
  });

  /**
   * Central status-transition guard (PLAN §7.3).
   * Pending → Processing | Cancelled
   * Processing → Completed | Cancelled
   * Completed / Cancelled → none
   */
  const canTransitionOrderStatus = (currentStatus, nextStatus) => {
    const allowed = ORDER_TRANSITIONS[currentStatus];
    if (!allowed) return false;
    return allowed.includes(nextStatus);
  };

  return Object.freeze({
    STORAGE_KEY,
    SCHEMA_VERSION,
    SUPPORTED_CURRENCIES,
    DEFAULT_CURRENCY,
    ARCHIVE_RETENTION_DAYS,
    ACTIVITY_TYPES,
    MOVEMENT_TYPES,
    REFERENCE_TYPES,
    ORDER_STATUSES,
    ORDER_TRANSITIONS,
    ENTITY_TYPES,
    canTransitionOrderStatus,
  });
})();
