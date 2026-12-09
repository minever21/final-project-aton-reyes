# Acceptance Criteria

### Feature: Product Inventory Management
US1:
- AC1.1: Given I am on the Inventory page, when I click Add Product, then a form opens with fields for name, category, quantity, expiry date, and optional notes, and after I save valid details I see "Product added" and the new product in the list.
- AC1.2: Given a product is in the list, when I edit it and save, or delete it and confirm, then the list updates immediately to show the change.
- AC1.3: Given the form is open, when I leave the name empty, choose no category, enter a negative quantity, or leave the expiry date empty, then I see an error message under that field ("Name must be 2–60 characters.", "Choose a category.", "Enter a whole number, 0 or higher.", "Choose a valid date.") and the Save product button is disabled.

### Feature: Automatic Expiration Status Tracking
US2:
- AC2.1: Given a product has an expiry date, when I view it, then it is labeled Expired if the date has passed, Expiring Soon if it expires within the threshold (7 days by default), and Valid otherwise.
- AC2.2: Given a product's status is shown, when I add or edit a product or change the threshold in Settings, then its status updates immediately without a page reload.
- AC2.3: Given products with different statuses are listed, when I look at them, then each status has its own color (green, yellow, red) and a text label, so it can be told apart without relying on color alone.
- AC2.4: Given I enter an expiry date that has already passed, when I fill in the form, then I see the warning "This date has already passed." and can still save, and the product is labeled Expired.

### Feature: Dashboard Summary, Search, and Filtering
US3:
- AC3.1: Given I open the Dashboard, when it loads, then I see the number of Total, Valid, Expiring Soon, and Expired products, and the numbers change after I add, edit, or delete a product.
- AC3.2: Given I am on the Inventory page, when I type a product name or choose a category or status, then the list updates as I type or choose.
- AC3.3: Given I have used the search box and one or more filters, when I use them together, then only products that match all of them are shown.
- AC3.4: Given my search and filters match nothing, when the list updates, then I see "No products match your filters. Try a different search or category."