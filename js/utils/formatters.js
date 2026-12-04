/* ==========================================================================
   StockFlow — Formatters
   Currency (USD / EUR / BDT), date/time, relative time.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.utils = StockFlow.utils || {};

StockFlow.utils.formatters = (() => {
  "use strict";

  const C = StockFlow.constants;

  const plural = (n, unit) => `${n} ${unit}${n === 1 ? "" : "s"}`;

  /**
   * formatCurrency(1234.5, "EUR") → "€1,234.50"
   * Unknown/unsupported codes fall back to the default currency.
   */
  const formatCurrency = (amount, currency) => {
    let code = typeof currency === "string" ? currency.toUpperCase() : C.DEFAULT_CURRENCY;
    if (!C.SUPPORTED_CURRENCIES.includes(code)) {
      code = C.DEFAULT_CURRENCY;
    }

    let value = Number(amount);
    if (!Number.isFinite(value)) value = 0;

    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: code,
      }).format(value);
    } catch (e) {
      return `${code} ${value.toFixed(2)}`;
    }
  };

  /** formatDateTime("2026-12-04T10:00:00.000Z") → "Dec 4, 2026, 10:00 AM" */
  const formatDateTime = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    try {
      return date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
    } catch (e) {
      return date.toISOString();
    }
  };

  /** "just now" | "5 minutes ago" | "3 hours ago" | "2 days ago" | "4 weeks ago" */
  const formatRelativeTime = (iso) => {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "";

    let diffMs = Date.now() - then;
    if (diffMs < 0) diffMs = 0;

    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${plural(minutes, "minute")} ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${plural(hours, "hour")} ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${plural(days, "day")} ago`;

    const weeks = Math.floor(days / 7);
    if (weeks < 5) return `${plural(weeks, "week")} ago`;

    const months = Math.floor(days / 30);
    if (months < 12) return `${plural(months, "month")} ago`;

    const years = Math.floor(days / 365);
    return `${plural(years, "year")} ago`;
  };

  /** Round to 2 decimal places for money math. */
  const roundMoney = (n) => Math.round(Number(n) * 100) / 100;

  return { formatCurrency, formatDateTime, formatRelativeTime, roundMoney };
})();
