# AI Log

## Entry 1: Dec 9, 2026
- **User story:** US1: Product Inventory Management
- **What I asked:** How to build the Add/Edit product form as a modal with validation.
- **What the AI suggested:** A form that validates each field as the user types, shows an error under each field, and disables Save until everything is valid.
- **What I changed or rejected, and why:** [Write what you changed, for example the error messages, the category list, or the max name length.]
- **How I tested it:** AC1.1 [passed/failed]. AC1.3 [passed/failed] after entering an empty name, a negative quantity, and no date.
- **What I learned:** [For example: errors should only show after the user touches a field.]

## Entry 2: Dec 9, 2026
- **User story:** US1: Product Inventory Management
- **What I asked:** How to save products in the browser so they stay after a refresh.
- **What the AI suggested:** Store the product list in localStorage as JSON, with helper functions to get and save it.
- **What I changed or rejected, and why:** [For example: added try/catch so the app doesn't crash if storage is blocked, or added sample products.]
- **How I tested it:** AC1.2 [passed/failed]: added, edited, and deleted a product, then refreshed the page.
- **What I learned:** localStorage only stores text, so lists must be converted with JSON.stringify and JSON.parse.

## Entry 3: Dec 9, 2026
- **User story:** US2: Automatic Expiration Status Tracking
- **What I asked:** How to compute days left and label a product Valid, Expiring Soon, or Expired.
- **What the AI suggested:** Subtract today's date from the expiry date, then compare the result against a threshold.
- **What I changed or rejected, and why:** [For example: made the threshold changeable in Settings instead of a fixed 7 days, or fixed a date bug.]
- **How I tested it:** AC2.1 [passed/failed] with products that expire yesterday, in 3 days, and in 30 days. AC2.3 [passed/failed].
- **What I learned:** [For example: dates should be set to midnight before comparing.]

## Entry 4: Dec 9, 2026
- **User story:** US3: Dashboard Summary, Search, and Filtering
- **What I asked:** How to show summary counts and make search and filters work together.
- **What the AI suggested:** Count products by status, and use one filter step that checks name, category, and status at the same time.
- **What I changed or rejected, and why:** [For example: added the "No products match your filters" message, or changed how many items show per page.]
- **How I tested it:** AC3.2 [passed/failed]. AC3.3 [passed/failed]. AC3.4 [passed/failed] by searching for a name that doesn't exist.
- **What I learned:** [For example: filter() returns a new array and keeps only items where all conditions are true.]

## Entry 5: Dec 9, 2026
- **User story:** All stories: documentation and GitHub
- **What I asked:** How to split commits fairly between teammates and how to write the README, user stories, and acceptance criteria.
- **What the AI suggested:** Divide the files and sections between both of us, and write the docs in the same format as the sample.
- **What I changed or rejected, and why:** [For example: changed the team roles, or removed a page from the list.]
- **How I tested it:** Checked each acceptance criterion against the running app. [Write which ones you tested.]
- **What I learned:** [For example: criteria must be testable with a pass or fail.]