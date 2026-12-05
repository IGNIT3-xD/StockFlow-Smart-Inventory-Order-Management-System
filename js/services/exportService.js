/* ==========================================================================
   StockFlow — Export Service
   Utility to export application data (Products, Inventory) as CSV.
   ========================================================================== */

window.StockFlow = window.StockFlow || {};
StockFlow.exportService = (() => {
  "use strict";

  const escapeCsv = (value) => {
    if (value === null || value === undefined) return "";
    let str = String(value);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      str = `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const download = (filename, content) => {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const exportProducts = () => {
    const products = StockFlow.productService.getAll();
    const headers = ["ID", "Name", "SKU", "Category", "Price", "Stock", "Threshold", "Archived", "Created", "Updated"];
    const rows = products.map((p) => [
      p.id, p.name, p.sku, p.category, p.price, p.stock, p.lowStockThreshold, p.isArchived, p.createdAt, p.updatedAt
    ]);
    const csv = [headers.join(","), ...rows.map(row => row.map(escapeCsv).join(","))].join("\n");
    download("products_export.csv", csv);
  };

  const exportInventory = () => {
    const movements = StockFlow.inventoryService.getMovements();
    const headers = ["ID", "Product", "SKU", "Type", "Quantity", "Prev Stock", "New Stock", "Reason", "Date"];
    const rows = movements.map((m) => [
      m.id, m.productName, m.sku, m.type, m.quantity, m.previousStock, m.newStock, m.reason, m.createdAt
    ]);
    const csv = [headers.join(","), ...rows.map(row => row.map(escapeCsv).join(","))].join("\n");
    download("inventory_movements_export.csv", csv);
  };

  return { exportProducts, exportInventory };
})();