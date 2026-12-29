# Invoice App

Quotes, invoices, payments, time, expenses and tax for a small business. In English and Arabic, light and dark.

**Live URL:** https://invoice-app-ten-drab.vercel.app · **Started from:** [Invoice app on Frontend Mentor](https://www.frontendmentor.io/challenges/invoice-app-i7KaLTQjl)

It began as a list of invoices and three buttons. It is now what a studio of one to ten people would run its money on. Open it without an account: the books are already full.

## What it does

**Getting paid**

- Quotes a client can sign with a finger, then one press to make the invoice
- One line instead of a form: `Logo design 1500 for Omar in 14 days`, or the same in Arabic
- Part payments, instalments, late fees, and credit notes for what was already sent
- A page for the client at a private address, with a QR code: they read it, print it, ask a question or say they have paid
- Every opening, question, payment and edit is on the document's own timeline
- Reminders in three tones, written in the client's language, sent from your own WhatsApp or email
- Invoices that repeat, made on their day whether anyone is looking or not

**Knowing where you stand**

- What is owed, what is late, and what needs you today
- The next eight weeks of money, from the day each client really pays and not the day they should
- Drop in a bank statement: it finds which line paid which invoice and says how sure it is
- Profit and loss, tax return, income by client, and how old the debts are, for any period, to print or as CSV

**The work behind it**

- A running clock, a week of hours, project budgets, and one press to invoice the hours
- Expenses, and which of them a client pays back
- Clients with their whole history, and a statement to send them
- Six currencies, each document keeping the rate of its own day
- Your logo, your colour and three kinds of paper; the total in words, in English and in Arabic

## Tech stack

| Layer              | Technology                                                                      |
| ------------------ | ------------------------------------------------------------------------------- |
| Framework          | React 19, TypeScript, Vite, the [RSK kit](https://github.com/mohammadsafia/rsk) |
| Styling            | Tailwind 4, Radix                                                               |
| Data on the screen | TanStack Query, React Hook Form, Zod                                            |
| Books and sign-in  | Supabase: Postgres with row level security, Auth, pg_cron                       |

## Run it

```bash
pnpm install
cp .env.example .env   # your Supabase URL and publishable key
pnpm dev
```

The demo needs no Supabase project. For accounts, run the SQL in `supabase/migrations` and expose the `billing` schema in the project's API settings.

## Decisions

**The database does the sums.** The browser shows a total while you type, but the saved one is added up by a trigger, with the paid amount and the status. A payment above what is owed is refused there, not only in the form.

**What was sent stays as it was sent.** Each document keeps its own copy of the client, the sender and the exchange rate. Changing an address today doesn't rewrite last year's invoice. A paid one is corrected with a credit note.

**Tax is worked out per rate, after the discount.** Rounding each line first can put a total a penny away from what a tax office expects.

**A forecast from habits.** Each client's usual delay is the middle of their past ones, so one very late payment doesn't move it. An invoice already past its usual day is expected this week, not in the past.

**The client's page has no account.** Its address holds a random token, and three database functions are the only way in: open, answer, tell. Internal notes and client records can't be read from there.

**The bank statement never leaves the browser.** It is read, matched by amount, name, invoice number and date, and dropped. Only the payments you tick are saved.

**The same rules in the demo.** A visitor's books live in their own browser behind the same interface as an account's, and refuse the same things.

**PDF through the browser's print.** It lays out Arabic correctly and keeps the text selectable, with no extra library.

## Known limitations

- It doesn't send email or take cards. Messages open in your own WhatsApp or email app, and payments are recorded by hand or from a statement.
- In the demo, a client's page opens only in the browser that made it.
- Books made in the demo don't move into an account.
- Exchange rates are typed in the settings, not fetched.
- The tax return is a sum of what was charged and paid by document date. It isn't a filing for any country.
- Some of the original design's greys, and its orange and green, are below the 4.5:1 contrast that WCAG AA asks for. They are kept as designed.

## Tests

```bash
pnpm test run
npx vp check
pnpm build
```

Built as a [Frontend Mentor](https://www.frontendmentor.io) challenge.
