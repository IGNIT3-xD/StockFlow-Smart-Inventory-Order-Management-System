/* ==========================================================================
   StockFlow — Activity Service
   Query + creation of activity records. Per PLAN §3.5, records are created
   by the business logic layer, never by UI components directly.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.activityService = (() => {
  "use strict";

  const C = StockFlow.constants;

  const readState = () => StockFlow.storage.get() || StockFlow.storage.load();

  const newestFirst = (a, b) => {
    if (a.createdAt === b.createdAt) return 0;
    return a.createdAt < b.createdAt ? 1 : -1;
  };

  const oldestFirst = (a, b) => {
    if (a.createdAt === b.createdAt) return 0;
    return a.createdAt < b.createdAt ? -1 : 1;
  };

  /** All activities (stored newest-first; copy is returned). */
  const getAll = () => {
    const state = readState();
    if (!state || !Array.isArray(state.activities)) return [];
    return state.activities.slice();
  };

  const count = () => getAll().length;

  /** Activities of one type; "all" (or no type) returns everything. */
  const getByType = (type) => {
    const items = getAll();
    if (!type || type === "all") return items;
    return items.filter((a) => a.type === type);
  };

  /** Case-insensitive substring match on the description. */
  const search = (activities, query) => {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return activities.slice();
    return activities.filter(
      (a) => typeof a.description === "string" && a.description.toLowerCase().includes(q)
    );
  };

  /**
   * Create and persist an activity record (used by future product,
   * inventory, and order business logic).
   *
   * @param {Object}  entry
   * @param {string}  entry.type         one of ACTIVITY_TYPES
   * @param {string}  entry.description  human-readable sentence
   * @param {string}  entry.entityType   one of ENTITY_TYPES
   * @param {string}  entry.entityId     id of the related entity
   * @returns {Object|null} the created record, or null when invalid
   */
  const record = ({ type, description, entityType, entityId } = {}) => {
    const state = readState();
    if (!state || !Array.isArray(state.activities)) return null;

    if (!Object.values(C.ACTIVITY_TYPES).includes(type)) return null;
    if (typeof description !== "string" || !description.trim()) return null;
    if (!Object.values(C.ENTITY_TYPES).includes(entityType)) return null;
    if (!entityId) return null;

    const activity = {
      id: StockFlow.utils.id.generateId("activity"),
      type,
      description: description.trim(),
      entityType,
      entityId: String(entityId),
      createdAt: new Date().toISOString(),
    };

    state.activities.unshift(activity); // keep newest-first order
    StockFlow.storage.save(state);
    return activity;
  };

  return { getAll, count, getByType, search, record, newestFirst, oldestFirst };
})();
