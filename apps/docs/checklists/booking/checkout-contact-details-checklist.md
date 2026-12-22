# Checkout contact details — backend checklist

**Status:** Open.

**Audience:** Backend team.

---

## 1. Remember the trekker's contact details on their account

**Why.** At "Proceed To Payment" the website (`apps/web/components/checkout/checkout.tsx`) creates the booking, then sends the personal-info form with `PATCH /api/booking/{id}/contact-info`. The details are stored only on that booking. On the next checkout, or after a refresh, the form starts again with just the account's name and email, so the trekker types their phone and address every time. The `User` model already has `phone`, `address`, `city`, `state`, `country` and `pinCode`.

- [ ] `PATCH /api/booking/{id}/contact-info` also saves `phone`, `address`, `city`, `state`, `country` and `pinCode` to the booking's user. Product decides whether this overwrites values already on the account or fills only empty ones.
- [ ] `GET /api/auth/me` returns those fields (null when unknown), so the website can prefill the checkout form.

**Done when** a trekker who has booked once finds their phone and address already filled in on their next checkout.
