# Max Code Subscription UI Plan

Status: UI implementation submitted in PR #65; awaiting CI and review
Repository: max-auth-frontend

## Product presentation

Max Code is a separate product entitlement and must not be rendered as a replacement for the user's primary MAX plan.

Approved monthly prices:
- Standalone: USD 5.99 internationally; NGN 5,000 in Nigeria.
- Add-on for Student, Plus, Pro and Ultra: USD 1 internationally; NGN 550 in Nigeria.
- Max One: Max Code included at no extra cost.

Use the country and currency returned by MAX Auth as the source of truth. Do not calculate localized prices by converting USD. Do not change existing base-plan prices.

## Subscription page

Add a distinct Max Code section/card with:
- Product name and concise coding capability summary.
- Standalone subscription option for users without an eligible add-on base plan.
- Add-on activation for Student, Plus, Pro and Ultra.
- Included state for Max One.
- Active/pending/past-due/canceled state and renewal/end date.
- Manage and cancel actions. Reactivation is not exposed until provider-specific reactivation support is implemented.
- Clear indication of the purchase source (Standalone, Add-on, Included with Max One).

Do not add MAX_CODE to SubscriptionTier or use PlanIcon as if it were a base membership tier. Create a separate Max Code product identity/component.

## Checkout behavior

- Use dedicated MAX Auth product endpoints; do not send MAX_CODE as planCode to the existing base-plan checkout.
- Display the returned localized amount and provider.
- Redirect only to a checkout URL returned by MAX Auth.
- Show pending/success/failure states based on verified server state, not merely query-string claims.
- Prevent duplicate checkout attempts while a purchase is pending; resume the existing checkout session when available.

## Allowance display

Monthly usage allowances approved: Add-on 100 requests, standalone 500 requests, and Max One included 1,000 requests. Render the effective allowance returned by MAX Auth; do not hardcode quotas in the frontend. Show used, remaining, purchase source and period reset date.

## Upgrade / restriction card

When a user attempts an excluded capability, MAX Chat may show a product card that routes to the relevant MAX Auth product page/checkout. This frontend repository should expose a stable destination and support a return URL. The card must not interrupt normal supported coding requests.

## Acceptance criteria

- Existing base-plan cards and subscription management remain unchanged.
- The main subscription page and Manage plan page both show Max Code status and usage; cancellation is available from either page.
- Prices and allowances are read from the authenticated MAX Auth catalogue; no stale frontend price fallback is shown if the catalogue is unavailable.
- A recent pending checkout is shown with a Continue payment action and prevents a second Max Code purchase.
- Max Code is visually and functionally separate from primary membership.
- Max One sees Included, not a purchase button.
- Eligible base-plan users see the NGN 550 / USD 1 add-on price.
- Standalone users see NGN 5,000 / USD 5.99.
- Status and allowance come from live MAX Auth API data.
- API errors and unconfigured billing products are explained without pretending checkout succeeded.
- UI supports keyboard navigation, responsive layouts and loading/empty/error states.
