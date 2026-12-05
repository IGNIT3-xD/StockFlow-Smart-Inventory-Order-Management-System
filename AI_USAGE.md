# AI Usage Log: My Build Process

I did not ask AI to generate the entire application in one prompt. I used smaller, focused prompts so that I could review the output, understand the code, and integrate each feature into the existing project.

The following are the main prompts I used during development. They are written in the form of the instructions given to the AI assistant.

------------------------------------------------------------------------

## 1. Meaningful AI Prompts Used

I did not ask AI to generate the entire application in one prompt. I
used smaller, focused prompts so that I could review the output,
understand the code, and integrate each feature into the existing
project.

The following are the main prompts I used during development. They are
written in the form of the instructions given to the AI assistant.

### Prompt 1 -- Analyze the assignment and prepare a development plan

> I am building StockFlow, a Smart Inventory & Order Management System,
> using HTML, CSS, Vanilla JavaScript, and LocalStorage. Analyze the `PLAN.md` and `PROJECT_CONTEXT.md` file
> Identify the functional requirements, important edge cases, suggested
> architecture, folder structure, data models, and implementation

### Prompt 2 -- Design the data model and business rules

> Design the data structures for products, orders, order items,
> inventory movements, and activity logs. Specify each field, its data
> type, validation rules, and relationships. Define the business rules
> for product uniqueness, stock adjustments, order creation, order
> cancellation, and revenue calculation. The application uses
> LocalStorage, so explain how data should be stored and kept
> consistent. Provide example objects, but do not build the UI yet.

### Prompt 3 -- Create the folder strcture & JavaScript foundation

> Implement the foundational JavaScript architecture for StockFlow using
> Vanilla JavaScript. Amd separate modules for storage, services, utilities, views, navigation, theme management and CSS
> variables

**Purpose:** To create a maintainable structure instead of putting all
application logic in one JavaScript file.

### Prompt 4 -- Build the application shell and responsive layout

> Build the main StockFlow admin layout with a sidebar, topbar, page
> content area, and mobile navigation drawer. Include Dashboard,
> Products, Inventory, Orders, and Activity Log navigation. Use orange
> `#F97316` as the primary color and amber `#F59E0B` as the secondary
> color. Support light and dark themes. Make the layout responsive for
> mobile, tablet, and desktop. Use the existing project structure and do
> not replace working modules unnecessarily.

### Prompt 5 -- Implement Product Management

> Implement Product Management with product listing, add, edit, update and
> delete operations. Include search by product name or SKU, category
> filtering, and sorting by price and stock and pagination (6 products per page). Validate required fields,
> prevent duplicate SKUs, and prevent negative prices or stock
> quantities. Persist changes using the existing storage layer. And show success or error
> notifications or toast.
> Also, add 5 sample products for the seeding.

### Prompt 6 -- Implement Inventory Management

> Implement Inventory Management using the existing product and storage
> services. Allow users to increase or decrease stock, configure
> low-stock thresholds, and identify low-stock and out-of-stock
> products. Prevent negative stock. Record every adjustment with the
> product ID, movement type, quantity, previous stock, new stock,
> reason, and timestamp. Make sure inventory changes also create
> activity log entries. (We will work with the activity logs leter).

### Prompt 7 -- Implement Order Management

> Implement Order Management with order creation, order details, search,
> filtering, and status updates. An order should contain customer
> information, product items, quantities, unit prices, and totals. And also add pagination like the product page.
> Validate available stock before creating an order. Deduct stock
> exactly once when an order is created, and restore stock only when an
> eligible order is cancelled. Prevent repeated cancellation from
> restoring stock multiple times. Preserve the original unit price in
> order history even if the product price changes later.

### Prompt 8 -- Connect the Dashboard to real application data

> Implement the StockFlow Dashboard using the existing product, order,
> and inventory services. Calculate total products, total orders,
> revenue, low-stock products, recent orders, and top-selling products
> dynamically. Do not hardcode statistics make it dynamic.Ensure that the dashboard updates
> after relevant data changes and handles empty datasets.

### Prompt 9 -- Implement the Activity Log

> Implement a centralized activity logging service. Record product
> creation, updates and deletion; stock adjustments; threshold changes;
> order creation; order status changes; and cancellations. Each record
> should have a unique ID, action type, description, related entity ID,
> and timestamp. Display activities in reverse chronological order and
> support filtering and searching and pagination. Avoid duplicate activity records.

### Prompt 10 -- Review and test business logic

> Act as a QA engineer and review the existing StockFlow code. Test
> product validation, inventory adjustments, order creation, order
> cancellation, status transitions, dashboard calculations, activity
> logging, and LocalStorage persistence. Look for duplicate stock
> deductions, incorrect stock restoration, stale UI data, and invalid
> values. Explain the root cause of each issue and make the smallest
> safe correction. Do not redesign working parts of the application.

### Prompt 11 -- Review UI/UX and responsiveness

> Review StockFlow on mobile, tablet, and desktop layouts. Check sidebar
> behavior, tables, forms, modals, buttons, spacing, typography, empty
> states, notifications, and dark mode. Fix overflow, cramped layouts,
> inconsistent spacing, and inaccessible controls. Keep the orange and
> amber visual identity. Preserve the existing business logic and avoid
> rewriting the application.
------------------------------------------------------------------------

## 2. Examples of AI-Generated Code Used

AI was used to help create and explain parts of the application. I
reviewed the generated code and adapted it to the project's existing
structure rather than treating every generated answer as final.

The following examples show the types of AI-generated code patterns used
in the project.

### Example A -- Shared application namespace

``` javascript
window.StockFlow = window.StockFlow || {};
```

**What it does:** Creates the `StockFlow` namespace if it does not
already exist. If another script has already created it, the existing
object is reused.

**Why I used it:** Different JavaScript files can expose their modules
through one shared application object. This reduces the need to create
many unrelated global variables.

### Example B -- Theme management module

The theme module uses an immediately invoked function expression (IIFE)
to keep internal variables private and expose only the required public
methods.

``` javascript
window.StockFlow = window.StockFlow || {};

StockFlow.theme = (function () {
  "use strict";

  var STORAGE_KEY = "stockflow_theme";
  var root = document.documentElement;

  var toggleBtn = null;
  var iconEl = null;
  var textEl = null;

  function getTheme() {
    return root.getAttribute("data-theme") === "dark"
      ? "dark"
      : "light";
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    syncControls(theme);

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // The theme still works for the current session.
    }
  }

  function toggle() {
    apply(getTheme() === "dark" ? "light" : "dark");
  }

  function init() {
    toggleBtn = document.getElementById("theme-toggle");
    iconEl = document.getElementById("theme-icon");
    textEl = document.getElementById("theme-text");

    if (toggleBtn) {
      toggleBtn.addEventListener("click", toggle);
    }

    syncControls(getTheme());
  }

  function syncControls(theme) {
    if (!toggleBtn) return;

    var isDark = theme === "dark";

    if (iconEl) {
      iconEl.classList.toggle("fa-moon", !isDark);
      iconEl.classList.toggle("fa-sun", isDark);
    }

    if (textEl) {
      textEl.textContent = isDark ? "Light mode" : "Dark mode";
    }

    toggleBtn.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
  }

  return {
    init: init,
    get: getTheme,
    set: apply,
    toggle: toggle
  };
})();
```

**What it does:**

-   Reads the current theme from the document's `data-theme` attribute.
-   Applies the selected theme.
-   Saves the preference in LocalStorage.
-   Updates the theme button's icon, text, and accessible label.
-   Exposes only `init`, `get`, `set`, and `toggle`.

**Why this approach was useful:** Theme-related logic stays in one
module instead of being repeated across different pages.

### Example C -- Hash-based route resolution

``` javascript
function resolveRoute() {
  var hash = (location.hash || "")
    .replace(/^#\/?/, "")
    .trim();

  var known = config.routes[hash];

  if (known) return hash;

  return config.defaultRoute;
}
```

**What it does:** Reads the URL hash, extracts the route name, checks
whether the route exists, and falls back to the default route if it does
not.

For example:

-   `#/dashboard` resolves to `dashboard`.
-   `#/products` resolves to `products`.
-   An unknown route falls back to the configured default route.

**Why this approach:** It allows navigation between
application pages without a full browser page reload.

### Example D -- Application initialization

``` javascript
function boot() {
  StockFlow.theme.init();

  StockFlow.navigation.init({
    defaultRoute: "dashboard",
    routes: buildRoutes()
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
```

**What it does:** Initializes the theme and navigation after the
document is ready. It also handles the case where the script runs after
the document has already loaded.

**Why this approach was useful:** It provides a clear starting point for
the application and ensures that DOM-dependent modules initialize at the
appropriate time.

------------------------------------------------------------------------

## 3. Modifications Made to AI-Generated Code

- Responsive layout: I have adjusted the layout for the mobile and tablet screens. Table etc.  
-  Sidebar navigation: The sidebar on the mobile and tablets not behaved well, so, I have change the css properties to modify the behaviour.
- Theme not saving issue after reload:  Added an early theme appear that reads the saved preference before the page is displayed. Which solved our theme toggle problem.
- Application structure: Putting all functionality into one file makes maintenance difficult. So, I Kept separate modules.
- Inventory logic
- Order logic


### Specific example: Early theme initialization

A theme saved in LocalStorage should be applied before the page is first
painted. Otherwise, a user who prefers dark mode may briefly see the
light theme.

I used a small early initialization script in the HTML document to read
the saved theme and set the `data-theme` attribute before the main
application JavaScript initializes.

This improves the initial user experience and avoids a flash of the
wrong theme.

------------------------------------------------------------------------

## 4. How I Tested the AI-Generated Code

I used a combination of code inspection, browser testing, manual
validation, and debugging.

### A. Smoke testing

After implementing or modifying a module, I checked that the application
still started and that its basic features were available.

  -----------------------------------------------------------------------
  Check                  ---------           Expected result
  ----------------------------------- -----------------------------------
  Open the application   ---------    The application loads without a
                                      blank page.

  Open Dashboard         ---------    Dashboard content is displayed.

  Navigate to Products   ---------    The Products page is displayed.

  Navigate to Inventory  ---------    The Inventory page is displayed.

  Navigate to Orders     ---------    The Orders page is displayed.

  Navigate to Activity Log -------    The Activity Log page is displayed.

  Toggle the theme       ---------    The interface changes between light
                                      and dark mode.

  Refresh the browser     -------     The application loads again without
                                       losing saved data.

  -----------------------------------------------------------------------

### B. Manual functional validation

I checked the main business workflows using normal inputs and invalid
inputs.

**Product Management**

-   Add a product with valid information.
-   Try to add a product with a duplicate SKU.
-   Try submitting a form with missing required fields.
-   Try entering a negative price or stock quantity.
-   Edit an existing product.
-   Delete a product and check the resulting list.

**Inventory Management**

-   Increase stock and verify the new quantity.
-   Decrease stock and verify the new quantity.
-   Attempt to decrease more stock than is available.
-   Change a low-stock threshold.
-   Verify that the product's stock status changes when appropriate.
-   Check whether a stock movement record is created.

**Order Management**

-   Create an order when enough stock is available.
-   Attempt to create an order when stock is insufficient.
-   Verify that creating an order changes inventory correctly.
-   Cancel an eligible order and verify stock restoration.
-   Attempt to cancel the same order again.
-   Verify that completing an order does not deduct stock a second time.

**Dashboard and Activity Log**

-   Add products and orders, then verify that dashboard metrics change.
-   Verify that cancelled orders are excluded from sales calculations
    according to the selected business rules.
-   Perform important actions and check whether the activity log records
    them.
-   Verify that recent orders and top-selling products reflect the
    available data.

### C. Debugging and inspecting

When something did not work as expected, I used the browser's Developer
Tools.

  -----------------------------------------------------------------------
  Tool or method         ---------     How I used it
  ----------------------------------- -----------------------------------
  Console                ---------    Looked for JavaScript errors,
                                      warnings, and failed operations.

  Elements / Inspector   ---------    Checked HTML structure, classes,
                                      attributes, and responsive layout
                                      behavior.

  Application / Storage  ---------    Inspected LocalStorage values and
                                      checked whether data was being
                                      saved.

  Responsive device mode  ---------   Checked the interface at mobile,
                                      tablet, and desktop widths.
  -----------------------------------------------------------------------

### D. Persistence testing

I refreshed the browser after making changes and checked whether the
data remained available.

### E. Regression testing

After changing a shared module, such as navigation, storage, or theme
management, I revisited other pages to make sure the change had not
broken existing functionality.

------------------------------------------------------------------------

## 5. Example of an Incorrect AI Suggestion and How I Handled It

### Scenario: Restoring inventory whenever an order is cancelled

While designing the order workflow, an AI-generated implementation could
suggest restoring the ordered quantity to inventory whenever the user
clicks the Cancel button.

A simplified version of that incorrect approach would look like this:

``` javascript
function cancelOrder(order) {
  order.items.forEach(function (item) {
    var product = getProductById(item.productId);

    if (product) {
      product.stock += item.quantity;
    }
  });

  order.status = "cancelled";
  saveData();
}
```

### Why this suggestion is incorrect

The function does not check the order's current status.

If the user cancels the same order more than once, the application could
restore the same stock repeatedly.

For example:

1.  A product has 10 units in stock.
2.  An order for 3 units is created.
3.  Stock becomes 7.
4.  The order is cancelled.
5.  Stock returns to 10.
6.  The user triggers cancellation again.
7.  Stock incorrectly becomes 13.

This creates inconsistent inventory data.

### How I handled it

I rejected the unconditional restoration logic and applied a
business-rule check before restoring inventory.

A safer simplified example is:

``` javascript
  const cancelOrder = ({ orderId } = {}) => {
    const state = getState();
    if (!state) return { ok: false, error: "Application state is not available." };

    const order = (state.orders || []).find((o) => o.id === orderId);
    if (!order) return { ok: false, error: "Order not found." };

    if (order.status === C.ORDER_STATUSES.CANCELLED || order.stockRestoredAt) {
      return { ok: false, error: "This order has already been cancelled." };
    }

    if (order.status !== C.ORDER_STATUSES.PENDING && order.status !== C.ORDER_STATUSES.PROCESSING) {
      return { ok: false, error: "Only Pending or Processing orders can be cancelled." };
    }

    // Resolve all products first; no partial restoration.
    const resolved = [];
    for (const item of order.items || []) {
      const product = (state.products || []).find((p) => p.id === item.productId);
      if (!product) {
        return {
          ok: false,
          error: `Cannot restore stock because product "${item.productName || item.productId}" no longer exists.`,
        };
      }
      resolved.push({ item, product });
    }

    const now = new Date().toISOString();

    for (const { item, product } of resolved) {
      const previousStock = product.stock;
      const quantity = item.quantity;
      product.stock = previousStock + quantity;
      product.updatedAt = now;

      if (!Array.isArray(state.stockMovements)) state.stockMovements = [];
      state.stockMovements.unshift({
        id: generateId("movement"),
        productId: product.id,
        productName: product.name,
        sku: product.sku || item.sku || "",
        type: C.MOVEMENT_TYPES.ORDER_RESTORATION,
        quantity,
        previousStock,
        newStock: product.stock,
        reason: `Cancelled order #${getOrderNumber(order)}`,
        referenceType: C.REFERENCE_TYPES.ORDER,
        referenceId: order.id,
        createdAt: now,
      });
    }

    order.status = C.ORDER_STATUSES.CANCELLED;
    order.cancelledAt = now;
    order.stockRestoredAt = now;
    order.updatedAt = now;

    const itemCount = (order.items || []).reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const recorded = activity.record({
      type: C.ACTIVITY_TYPES.ORDER_CANCELLED,
      entityType: C.ENTITY_TYPES.ORDER,
      entityId: order.id,
      description: `Order #${getOrderNumber(order)} was cancelled and ${itemCount} item${itemCount === 1 ? "" : "s"} were restored to stock.`,
    });
    if (!recorded) store.save(state);

    return { ok: true, order };
  };
```

This is an illustrative simplified example. In the actual application,
the order service should validate all conditions before changing any
data, use the centralized inventory service, and persist related changes
consistently.

### How I verified the correction

I used this test sequence:

1.  Create an order for 3 units of a product with 10 units in stock.
2.  Verify that stock becomes 7.
3.  Cancel the order.
4.  Verify that stock returns to 10.
5.  Attempt to cancel the same order again.
6.  Verify that stock remains 10.

------------------------------------------------------------------------

## 6. Conclusion

AI helped me plan the application, understand JavaScript patterns,
generate initial code, and identify possible improvements. However, I
did not treat generated code as automatically correct.

My development process was:

1.  Understand the requirement.
2.  Ask AI for a focused implementation.
3.  Review the generated code.
4.  Integrate it into the existing project.
5.  Modify it to match the application's architecture and design.
6.  Test normal and edge-case behavior.
7.  Debug and refine the implementation.
8.  Recheck existing functionality after changes.