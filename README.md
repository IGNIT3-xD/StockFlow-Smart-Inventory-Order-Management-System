# StockFlow — Smart Inventory & Order Management System

Responsive front-end admin dashboard for a fictional e-commerce business.
Built with HTML5, CSS3, Vanilla JavaScript (ES6+), Tailwind CSS, Font Awesome,
and LocalStorage persistence.

## Tech stack
- HTML5 / CSS3
- Vanilla JavaScript (ES6+ modules via plain script tags)
- Tailwind CSS (CDN) for primary styling
- Custom CSS tokens in /css
- Font Awesome icons
- LocalStorage for persistent data (per browser)

## Project structure (per PLAN.md Section 5)
See the folder layout under /css, /js, and /assets.

## Data model
Single versioned app state in LocalStorage: products, orders, stockMovements,
activities, and settings (see PLAN.md Section 4).

## Notes
- No backend, auth, or multi-user sync. Data is per-browser and can be lost
  if site data is cleared.
- See PLAN.md for the full implementation plan, business rules, and success
  criteria.
