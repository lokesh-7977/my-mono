# Booking, Razorpay payments and reviews

Status: backend changes implemented; deployment verification remains open.

## Implemented

- [x] Existing booking creation uses server-side pricing, public published schedules, booking windows and participant capacity checks.
- [x] Contact updates require booking ownership (or admin) and a pending booking.
- [x] Payment options and initial orders check capacity for the entire party.
- [x] Full, deposit and balance orders use stored amounts in paise.
- [x] POST `/api/payment/webhook` validates HMAC-SHA256 against the raw request body using `RAZORPAY_WEBHOOK_SECRET`.
- [x] `payment.captured` and `order.paid` validate captured status, amount, currency and local order before transactional settlement.
- [x] Duplicate settlement does not deduct seats twice; failed attempts may subsequently succeed. Late failure events cannot downgrade successful payments.
- [x] Booking claims prevent multiple initial orders from consuming seats twice or confirming cancelled bookings. Balance settlement guards against totals exceeding the booking amount.
- [x] POST `/api/payment/verify` verifies checkout authenticity and reports stored status. It does not confirm the booking; `paymentStatus` can be PENDING, FAILED or SUCCESS and `paidAt` can be null. Read GET `/api/booking/{bookingId}/summary` for settlement progress.
- [x] Existing schedule completion marks confirmed bookings COMPLETED. Only the traveller owning a completed booking may review it.
- [x] Reviews enforce one per booking, including concurrent duplicate submissions returning 409. Existing own-review edits, owner/admin deletion, upload ownership and package/vendor/team summaries remain available.
- [x] Removed order payload debug logging and the unnecessary post-create gateway fetch.

## Deployment verification

- [ ] Configure matching environment-specific `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Configure an HTTPS webhook URL ending `/api/payment/webhook`, subscribing to `payment.captured`, `payment.failed` and optionally `order.paid`. Enable automatic capture in Razorpay.
- [ ] Run test-mode full, deposit and balance payments; replay duplicate events and failure-before-capture events against the deployed endpoint.
- [ ] Exercise simultaneous webhook deliveries against the actual MongoDB replica set. Unit tests use repository/transaction mocks and do not prove database isolation.
- [ ] Monitor non-2xx webhook responses and reconcile captured payments that cannot be fulfilled (capacity exhausted, duplicate paid orders or excess balance). These transactions roll back locally and return non-2xx for retry; they are not refunded automatically, and there are no seat holds. A payment captured for a **cancelled** booking is kept and refunded in full by itself (2026-12-19); a refund that keeps failing is emailed to staff once and retried hourly. Do not assume a rejected local settlement means Razorpay did not charge the customer.

No frontend files or production configuration were changed. The existing open package checklists remain open where they require product decisions.

Razorpay references: [payment events](https://github.com/razorpay/markdown-docs/blob/master/webhooks/payments.md), [signature validation and duplicates](https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md).
