/* ==========================================================================
   StockFlow — Validators
   Pure rules shared by products, inventory, and orders (PLAN §3.2/§3.3).
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.utils = StockFlow.utils || {};

StockFlow.utils.validators = (() => {
  "use strict";

  const isNonEmptyString = (value) => typeof value === "string" && value.trim().length > 0;

  const trimString = (value) => (typeof value === "string" ? value.trim() : "");

  /** Case/whitespace-insensitive SKU for duplicate comparison. */
  const normalizeSku = (value) => (isNonEmptyString(value) ? value.trim().toUpperCase() : "");

  const isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);

  /** Price must be finite and greater than zero. */
  const isValidPrice = (value) => isFiniteNumber(value) && value > 0;

  /** Stock & thresholds: integer, zero or greater. */
  const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

  /** Order line quantities: integer, one or greater. */
  const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

  /** Parses a form value into a number (returns NaN when invalid). */
  const parseNumber = (value) => {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") {
      return Number(value.trim());
    }
    return NaN;
  };

  return {
    isNonEmptyString,
    trimString,
    normalizeSku,
    isFiniteNumber,
    isValidPrice,
    isNonNegativeInteger,
    isPositiveInteger,
    parseNumber,
  };
})();
