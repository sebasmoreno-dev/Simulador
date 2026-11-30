# Backend and Supabase connection

## Initial setup

1. In Supabase, open the project and go to **SQL Editor → New query**.
2. Copy and run the contents of [`supabase/schema.sql`](supabase/schema.sql). This creates the tables `budgets`, `bank_accounts`, `debt_payments`, `expenses`, `account_transfers`, `external_deposits`, `scenarios`, `financial_records`, and `receivables`, enables Row Level Security (RLS), and limits each row to the authenticated person who created it.
3. In Supabase, open **Project Settings → API Keys** (or **Data API**, depending on the dashboard version). Copy the **Project URL** and the **publishable key** (`sb_publishable_...`). The legacy `anon` key also works. Do not copy `service_role` or a `secret` key to the browser.
4. At the project root, create `.env.local` by copying `.env.example` and replace the values:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_YOUR_KEY
   ```

   Although the name keeps `ANON_KEY` for compatibility, you can put the publishable key there. `.env.local` is excluded from Git.

5. Restart Next.js (`Ctrl+C` and `corepack pnpm dev`) so it reads the variables. Open the app, create an account with email and password, and confirm the email if Supabase asks for it.
6. On the first sign-in, the app loads the budget, accounts, expenses, and scenarios saved in that browser and migrates them to Supabase. If the account already has a budget, it uses the cloud data.

## Endpoints

The API routes live in Next.js and run on the Node server. All of them require `Authorization: Bearer <access_token>` from a Supabase Auth session. RLS adds a second, per-user access barrier.

| Method and path | Purpose |
| --- | --- |
| `GET /api/workspace` | Loads the user's budget, accounts, expenses, scenarios, incomes, receivables, transfers, and external deposits in a single call. |
| `PUT /api/budget` | Saves or replaces the whole budget (income and categories). |
| `PUT /api/accounts` | Transactionally replaces the account list; used when adding, editing, or deleting an account. Body: `{ "accounts": [...] }`. |
| `PUT /api/expenses` | Replaces the expense list without moving balances; only used to migrate expenses saved in the browser. Body: `{ "expenses": [...] }`. |
| `POST /api/expenses` | Records an expense and deducts the amount from the paying account, which must be of type `liquidez` and have enough balance. Body: `{ "id", "date", "amount", "concept", "categoryId", "itemId", "accountId" }`. |
| `DELETE /api/expenses` | Deletes an expense and returns the amount to its paying account, if it still exists. Body: `{ "expenseId" }`. |
| `PUT /api/scenarios` | Saves the three scenario slots, including empty ones. Body: `{ "scenarios": [...] }`. |
| `POST /api/transfers` | Moves money between two different `liquidez` accounts (for example, a cash withdrawal from the bank); fails if the source doesn't have enough balance. Body: `{ "id", "date", "amount", "concept", "fromAccountId", "toAccountId" }`. |
| `DELETE /api/transfers` | Deletes a transfer and reverts the balances; fails if the destination account no longer has that money. Body: `{ "transferId" }`. |
| `POST /api/external-deposits` | Records money sent by an outside person and adds it to the receiving account, which must be of type `liquidez` or `terceros`. It is not counted as monthly income. `payer` and `concept` may be empty. Body: `{ "id", "date", "amount", "concept", "payer", "accountId" }`. |
| `DELETE /api/external-deposits` | Deletes an external deposit and takes the amount back out of the account; fails if the account no longer has that money. If the account was deleted, only the record is removed. Body: `{ "depositId" }`. |
| `PUT /api/financial-records` | Saves incomes and monthly closings. Body: `{ "incomes": [...], "periods": {...} }`. |
| `POST /api/debt-payments` | Pays toward a debt (`pasivo`) and deducts the amount from the source account if one is given. If `expenseId` is not null, it also records the payment as an expense (without an account, because the money already left with the payment). Body: `{ "accountId", "amount", "date", "sourceAccountId" \| null, "expenseId" \| null }`. |
| `POST /api/receivables` | Records a loan receivable and deducts the amount from the source account if one is given. |
| `PATCH /api/receivables` | Records a repayment and adds the amount to the chosen destination account. Body: `{ "loanId", "amount", "date", "destinationAccountId" \| null }`. |
| `PUT /api/receivables/source` | Changes a loan's source account: the outstanding balance returns to the previous account and leaves the new one. Body: `{ "loanId", "sourceAccountId" \| null }`. |
| `DELETE /api/receivables` | Deletes a loan and returns the outstanding balance to the source account. Body: `{ "loanId" }`. |

Money movements between accounts (expenses, transfers, external deposits, debt payments, loans, repayments, and source-account changes) each run in a single Postgres function, so a balance is never left half-updated. `pasivo` accounts can't lend, receive repayments, receive external deposits, or fund debt payments.

The collection endpoints use full replacement because the current UI state manages the lists as a whole. The client functions that call these routes are in [`src/lib/api.ts`](src/lib/api.ts). Browser authentication is in [`src/lib/supabase/browser.ts`](src/lib/supabase/browser.ts); session validation and the protected server connection are in [`src/lib/supabase/server.ts`](src/lib/supabase/server.ts).

## Deploying to Vercel

Connect the repository in Vercel and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Project → Settings → Environment Variables** for Preview and Production. Then trigger a new deploy. The API functions deploy together with Next.js; the database and Auth stay in Supabase.

In **Supabase → Authentication → URL Configuration**, set the `Site URL` to the published domain and also add the local origin (`http://localhost:3000`) to the redirect URLs if you will confirm emails during development.
