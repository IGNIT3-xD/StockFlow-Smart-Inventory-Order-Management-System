# StockFlow - Smart Inventory & Order Management System

StockFlow is a comprehensive, client-side inventory and order management system designed for small e-commerce businesses. It provides a robust admin dashboard to manage product catalogs, monitor inventory levels, process orders, and track business performance.

## Project Overview

Stockflow is a functional Inventory and Order Management System for a fictional e-commerce business.
Stockflow is a internal platform where an admin can manage products, monitor inventory, process customer orders, track stock movements and view basic business analytics.


### Key Features

*   **Dashboard:** Real-time metrics including total revenue, order count, and low-stock alerts.
*   **Product Management:** Full CRUD operations for your product catalog with validation for SKUs and pricing.
*   **Inventory Control:** Track stock movements, adjust quantities manually, and configure low-stock thresholds.
*   **Order Management:** Atomic order processing, status transitions (`Pending` → `Processing` → `Completed`), and secure cancellation with automated stock restoration.
*   **Activity Log:** Complete audit trail of all critical system actions.
*   **Archive functionality:** Soft delete the products and can resore via archive. Deleted products are kept for 30 days before permanent removal.
*   **Persistence:** All data is safely stored in your browser's `localStorage`.
*   **Export Tools:** Easily export Products, Inventory history, and Orders as CSV files.
*   **Responsive UI:** Designed for seamless use on desktops, tablets, and mobile devices.

## Technology Stack

*   **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+).
*   **Data:** Browser `localStorage`.
*   **Styling:** Tailwind CSS (via CDN) + Custom CSS.
*   **Icons:** Font Awesome.
*   **Fonts:** Roboto, Open Sans.

## Getting Started

StockFlow requires no installation or backend server.

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/IGNIT3-xD/StockFlow-Smart-Inventory-Order-Management-System.git
    ```
2.  **Open the project:**
    Navigate to the project folder and simply open `index.html` in any modern web browser.
3.  **Usage:**
    *   The application initializes with demo data on the first load.
    *   Data is saved automatically in your browser's `localStorage` as you perform actions.

## Business Logic & Integrity

*   **Atomic Transactions:** Stock deduction and movement logging are performed atomically to ensure data consistency during order creation.
*   **Validation:** Strict rules are enforced for SKUs (uniqueness), pricing (positive numbers), and inventory (no negative stock).
*   **Order Integrity:** Historical order details are stored as snapshots at the time of purchase, ensuring edits to the master product catalog do not affect past records.

## Project Structure

```text
stockflow/
├── index.html          # Application entry point
├── assets/             # Icons and images
├── css/                # Stylesheets
├── js/
│   ├── app.js          # Bootstrapping logic
│   ├── config/         # App constants
│   ├── data/           # Storage & seed logic
│   ├── services/       # Business logic (Product, Inventory, Orders)
│   ├── ui/             # View rendering modules
│   └── utils/          # Formatting, validation, and ID helpers
└── PLAN.md             # Detailed implementation plan and requirements
```

## License

This project is fictional and created for internal demonstration purposes.
