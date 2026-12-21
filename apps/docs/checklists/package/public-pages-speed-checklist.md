# Faster public pages — backend checklist

**Status:** Open: hosting and measuring only (§1, high priority). The code changes (§2 to §4) shipped on 2026-12-19 and are in [`../done/package/public-pages-speed-checklist.md`](../done/package/public-pages-speed-checklist.md), with the measurements that led to them. In development the trek page takes 4.5 to 6 seconds to appear, nearly all of it waiting for the API; production should be much faster, but has not been measured.

**Audience:** Backend team.

**Product context:** the case study in [`../frontend-integration-checklist.md`](../frontend-integration-checklist.md) §9. The website's own part (asking twice, waiting for Featured Treks) is fixed.

---

## 1. Host the API next to the database

The Atlas cluster is in **Mumbai** (AWS `ap-south-1`).

- [ ] Host the production API in Mumbai too. A trip should then take a few milliseconds, which helps every endpoint at once. In another region the delay stays, however good the code is.
- [ ] Measure the endpoints in the table (in the done file) there, with `pnpm --filter api measure:public --base=https://<api> --location=<slug>` from a machine in the same region (2026-12-19; it only reads).
