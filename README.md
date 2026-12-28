# Invoice App

Create, send and track invoices, in English and Arabic, light and dark.

**Challenge:** [Invoice app on Frontend Mentor](https://www.frontendmentor.io/challenges/invoice-app-i7KaLTQjl) · **Live URL:** https://invoice-app-ten-drab.vercel.app

A demo: nothing is emailed or charged.

## What it does

- Add, edit and delete invoices, save drafts, mark as paid, and filter by status
- Try it without an account: sample invoices, kept in your own browser
- With an account, invoices are private and follow you to any device
- Print an invoice or save it as a PDF, on white paper whichever theme you use
- Six currencies, including the Egyptian pound. Each invoice keeps its own
- Arabic, right to left, and a dark theme, both remembered

## Tech stack

| Layer                | Technology                                                                      |
| -------------------- | ------------------------------------------------------------------------------- |
| Framework            | React 19, TypeScript, Vite, the [RSK kit](https://github.com/mohammadsafia/rsk) |
| Styling              | Tailwind 4, Radix                                                               |
| Forms                | React Hook Form, Zod                                                            |
| Invoices and sign-in | Supabase: Postgres with row level security, Auth                                |

## Run it

```bash
pnpm install
cp .env.example .env   # your Supabase URL and publishable key
pnpm dev
```

The demo needs no Supabase project. For accounts, run the SQL in `supabase/migrations` and expose the `invoices` schema in the project's API settings.

## Decisions

**Built from the Figma file's own numbers.** Every screen was laid over a picture of its design at 1440, 768 and 375 pixels, light and dark.

**The database does the sums.** Totals and due dates are computed columns, so a browser can't send a wrong one.

**An invoice only moves forward.** Draft, pending, paid. The database refuses an incomplete invoice that isn't a draft, a sent invoice turned back into a draft, and changes to a paid one.

**Nobody sees anyone else's invoices.** Row level security checks every read and write.

**PDF through the browser's print.** It lays out Arabic correctly and keeps the text selectable, with no extra library.

**A half-typed form is hard to lose.** Escape and clicks outside don't close it. Discard and Cancel do.

## Known limitations

- "Save & Send" marks an invoice as pending. It doesn't email the client.
- Invoices made in the demo don't move into an account.
- Some of the design's greys, and its orange and green, are below the 4.5:1 contrast that WCAG AA asks for. They are kept as designed.
- Differences from the design: a language button, a print link, an account menu instead of the sample photo, a separate "Save as Draft" when editing a draft, and an empty screen without a person.

## Tests

```bash
pnpm test run
npx vp check
pnpm build
```

Built as a [Frontend Mentor](https://www.frontendmentor.io) challenge.
