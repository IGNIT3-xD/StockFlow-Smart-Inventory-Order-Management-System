/* ==========================================================================
   StockFlow — ID helper
   generateId("product") → "product_a1b2c3d4e5f6"
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.utils = StockFlow.utils || {};

StockFlow.utils.id = (() => {
  "use strict";

  const randomToken = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
    }
    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 8) +
      Math.random().toString(36).slice(2, 6)
    );
  };

  const generateId = (prefix) => {
    const p = typeof prefix === "string" && prefix ? prefix : "id";
    return `${p}_${randomToken()}`;
  };

  return { generateId };
})();
