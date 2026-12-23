# Checkout contact details — backend checklist

**Status:** Implemented.

**Audience:** Backend team.

---

## 1. Remember the trekker's contact details on their account

At "Proceed To Payment" the website creates the booking and submits the personal information. Each booking keeps its own contact snapshot. The latest successful submission supplies the account defaults for the next checkout.

- [x] `PATCH /api/booking/{id}/contact-info` writes the booking snapshot and updates the booking owner's `phone`, `address`, `city`, `state`, `country` and `pinCode` together. Submitted values replace previous account values.
- [x] `GET /api/auth/me` returns those six fields, with `null` for unknown values. Checkout uses them to prefill the editable personal information form.

**Done when** a trekker who has booked once finds their phone and address already filled in on their next checkout.
