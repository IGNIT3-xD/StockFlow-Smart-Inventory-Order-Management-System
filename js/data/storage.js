/* ==========================================================================
   StockFlow — Storage
   Owns all LocalStorage read/write for the single versioned app state.
   Keeps a live in-memory cache so services mutate one shared object.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};

StockFlow.storage = (() => {
  "use strict";

  const C = StockFlow.constants;
  let cachedState = null;

  /**
   * Reads and validates the persisted state.
   * @returns {Object|null} state, or null when missing/corrupt/outdated
   */
  const load = () => {
    let raw = null;

    try {
      raw = localStorage.getItem(C.STORAGE_KEY);
    } catch (e) {
      console.warn("[StockFlow] localStorage unavailable:", e);
      return null;
    }

    if (raw === null || raw === undefined || raw === "") {
      return null;
    }

    try {
      const parsed = JSON.parse(raw);

      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        console.warn("[StockFlow] Stored state is not an object — ignoring it.");
        return null;
      }

      if (parsed.schemaVersion !== C.SCHEMA_VERSION) {
        console.warn(
          `[StockFlow] Schema mismatch (found ${parsed.schemaVersion}, expected ${C.SCHEMA_VERSION}) — reseeding.`
        );
        return null;
      }

      if (
        !Array.isArray(parsed.products) ||
        !Array.isArray(parsed.orders) ||
        !Array.isArray(parsed.stockMovements) ||
        !Array.isArray(parsed.activities) ||
        !parsed.settings ||
        typeof parsed.settings !== "object"
      ) {
        console.warn("[StockFlow] Stored state has an invalid shape — ignoring it.");
        return null;
      }

      cachedState = parsed;
      return parsed;
    } catch (e) {
      console.warn("[StockFlow] Corrupted stored state — ignoring it.", e);
      return null;
    }
  };

  /** Persists the state (and updates the cache). @returns {boolean} success */
  const save = (state) => {
    if (!state || typeof state !== "object") {
      console.error("[StockFlow] save() called without a state object.");
      return false;
    }

    cachedState = state;

    try {
      localStorage.setItem(C.STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      console.error("[StockFlow] Failed to persist state:", e);
      return false;
    }
  };

  /** Live in-memory state (null until load()/save() has run). */
  const get = () => cachedState;

  /** Replaces the cache without touching LocalStorage. */
  const set = (state) => {
    cachedState = state;
    return cachedState;
  };

  /** Removes persisted data and clears the cache. */
  const clear = () => {
    cachedState = null;
    try {
      localStorage.removeItem(C.STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
  };

  return { load, save, get, set, clear };
})();
