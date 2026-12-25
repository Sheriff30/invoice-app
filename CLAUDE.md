# Invoice App

An invoicing app: a Frontend Mentor challenge, built full-stack. The rules in the parent folder's `CLAUDE.md` apply. This file adds what is specific to this app and wins where the two differ.

- **Design:** the Figma file in the parent's `designs/invoice`. Never copy it into this repository. Its tokens are in `src/app-config/invoice.css`: `type-*` for text, and one name per colour that changes between light and dark
- **Text sizes** always come from a `type-*` utility, which also handles Arabic
- **A work tool:** no entrance or scroll animation. Only what answers a press moves
- **Where invoices live:** `useInvoiceStore` picks the account's database or, for a visitor, the demo in their browser. Both follow `InvoiceStore`: change them together
- **Money:** `src/lib/utils/invoices.ts` and `invoices.total_of` in the database add up the same way. Change both together
- **Statuses** only move forward: draft, pending, paid. The database refuses anything else
- **Database:** the `invoices` schema of the shared `portfolio` project. Migrations go through that project's own history, with names starting `invoices_`
- **No people** in drawings: the design's empty screen shows a woman, so ours shows the envelope with an invoice instead
