# CLAUDE.md

Permanent instructions for Claude Code in this project.

## Project
- **Name**: Simulador de Presupuesto Mensual (`simulador-presupuesto`)
- **Description**: Web app to plan a monthly budget in Colombian pesos (COP): income, budget categories, expenses, accounts and balances, debt payments, income records, loans receivable, and up to three saved scenarios. Each user's data is stored in Supabase.
- **Stack**:
  - Next.js 15 (App Router, `output: 'standalone'`) + React 19
  - TypeScript 5 in `strict` mode, path alias `@/*` → `src/*`
  - Sass with CSS Modules (`*.module.scss`) + `src/app/globals.scss`
  - Supabase: Auth (email/password) and Postgres with RLS and RPC functions (`@supabase/supabase-js`)
  - Chart.js via `react-chartjs-2`
  - Deployment target: Vercel
- **Editor**: VS Code on Windows
- **Package manager**: **pnpm** (mandatory), version pinned in `package.json` (`packageManager`)

## Main rule: always use pnpm
- Always use **pnpm** to install packages, run scripts, and manage dependencies.
- On this machine `pnpm` is **not** on the PATH: run it through Corepack, e.g. `corepack pnpm install`, `corepack pnpm dev`. In this file, `pnpm` means `corepack pnpm`.
- **Never** use `npm`, `npx`, `yarn`, or `bun`.
- Instead of `npx`, use `pnpm dlx` (or `pnpm exec` for binaries already installed in the project).
- To add dependencies use `pnpm add` (production) or `pnpm add -D` (development). To remove them use `pnpm remove`.
- The lockfile is `pnpm-lock.yaml`. Do not create or modify `package-lock.json` or `yarn.lock`.
- `pnpm-workspace.yaml` holds pnpm settings (`allowBuilds`, `overrides`, `minimumReleaseAgeExclude`); do not change it without asking.
- If you find an npm or yarn command in docs or scripts, translate it to pnpm and let me know.

## Project structure
- `src/app/`: App Router entry (`layout.tsx`, `page.tsx`, `globals.scss`).
- `src/app/api/<resource>/route.ts`: API route handlers (`workspace`, `budget`, `accounts`, `expenses`, `scenarios`, `financial-records`, `receivables`, `debt-payments`).
- `src/components/`: UI components, each with its own `*.module.scss`. `BudgetApp.tsx` is the root client component that owns the state and calls the API.
- `src/lib/api.ts`: client functions that call the API routes (one function per endpoint).
- `src/lib/budget.ts`: pure calculations and COP formatting (`calculate`, `formatCOP`, `parseAmount`).
- `src/lib/default-state.ts`: initial budget state.
- `src/lib/supabase/browser.ts`: browser Supabase client (session and Auth).
- `src/lib/supabase/server.ts`: server helpers: `getUserClient`, `ApiError`, `jsonError`, `readJson`, and the request validators (`isBudgetState`, `isAccountList`, …).
- `src/types/budget.ts`: shared domain types.
- `tests/`: Vitest unit tests, mirroring the `src/` structure.
- `supabase/schema.sql`: full database definition (tables, indexes, RLS policies, RPC functions, grants).
- `legacy/`: the original single-file HTML version. Reference only; do not modify.
- `.agents/skills/`: installed Supabase agent skills (`supabase`, `supabase-postgres-best-practices`). Read them before doing database, RLS, or SQL work.
- Docs: `README.md` (setup) and `BACKEND.md` (Supabase setup, endpoints, deployment).

## Project commands
- Install dependencies: `corepack pnpm install`
- Development: `corepack pnpm dev` (http://localhost:3000)
- Build: `corepack pnpm build`
- Production server: `corepack pnpm start`
- Type check: `corepack pnpm typecheck`
- Lint: `corepack pnpm lint` (auto-fix: `corepack pnpm lint:fix`)
- Tests: `corepack pnpm test` (watch mode: `corepack pnpm test:watch`)

## Tooling
- **ESLint 9** with flat config in `eslint.config.mjs`, extending `next/core-web-vitals` and `next/typescript` through `FlatCompat`. `eslint-config-next` is pinned to the same version as `next`; when Next.js is upgraded, upgrade it too. ESLint 10 is not compatible with `eslint-config-next@15`, so do not upgrade ESLint on its own.
- `no-console` warns on `console.log`; `console.warn` and `console.error` are allowed.
- **Vitest** configured in `vitest.config.mts`: `node` environment, the `@` alias points to `src/`, and tests live in `tests/**/*.test.ts`, mirroring the `src/` path (e.g. `src/lib/budget.ts` → `tests/lib/budget.test.ts`).

## Architecture rules
- **Data flow**: component → function in `src/lib/api.ts` → `src/app/api/.../route.ts` → Supabase (user-scoped client) → RLS. Do not call Supabase tables directly from components; Auth (sign in/out, session) is the only exception, handled with the browser client.
- **API routes** follow this pattern; keep it for new endpoints:
  1. `const { db } = await getUserClient(request)` (validates the `Authorization: Bearer <token>` header).
  2. `await readJson(request)` and validate the body with a type guard; throw `ApiError('<Spanish message>')` if invalid (user-facing, so it stays in Spanish).
  3. Call the database, preferably through an RPC (`db.rpc(...)`) when the operation touches several rows or tables.
  4. Return `Response.json(...)`; wrap everything in `try { … } catch (error) { return jsonError(error); }`.
- **Validation**: every request body is validated on the server before reaching the database. Reusable validators live in `src/lib/supabase/server.ts`. Database `check` constraints are the second barrier, not the only one.
- **Money**: amounts are integer COP. Use `Number.isSafeInteger` in TypeScript and `bigint` in SQL. Never use floats for money. Format with `formatCOP` / `formatNumber`, parse input with `parseAmount`.
- **Dates**: `YYYY-MM-DD` strings in TypeScript, `date` in SQL. Month keys for `MonthlyRecords` are strings.
- **Types**: domain types live in `src/types/budget.ts`. When you add a field, update the type, the server validator, `src/lib/api.ts`, the API route, and `schema.sql` together.
- **Client components**: use `'use client'` only where state, effects, or browser APIs are needed. `localStorage` is used only for the theme and for migrating old local data; persistent data goes to Supabase.
- **Next.js docs**: this project uses Next.js 15.5. Check the official docs for that version before using App Router APIs you are unsure about; do not upgrade Next.js unless I ask.

## Database (Supabase)
- `supabase/schema.sql` is the single source of truth and is applied manually in the Supabase SQL Editor. It **must stay idempotent** (safe to run again): use `create table if not exists`, `add column if not exists`, `drop policy if exists` + `create policy`, `create or replace function`, and data migrations with `on conflict do nothing`.
- Every new table must have: `user_id uuid not null references auth.users(id) on delete cascade`, RLS enabled, a policy `using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)`, `revoke all … from anon, authenticated`, then explicit grants to `authenticated`, and indexes for its foreign keys and common filters.
- RPC functions: `language plpgsql`, `set search_path = ''`, fully qualified names (`public.…`, `pg_catalog.…`), check `auth.uid() is null` first, use `security invoker` (default). Then `revoke all … from public, anon` and `grant execute … to authenticated`.
- Never use the `service_role` or `secret` key, in the browser or on the server. The app works with the publishable/anon key plus the user's token, so RLS always applies.
- After changing `schema.sql`, tell me that I need to run it again in Supabase, and update `BACKEND.md` if endpoints or tables changed.
- Do not store bank passwords, full account numbers, or card numbers.

## Code conventions
- TypeScript strict; avoid `any`. For `unknown` input, narrow it with type guards.
- **Language**: everything is in English (identifiers, file names, code comments, SQL comments, documentation, test names, commits, PRs, and skills). The only exception is text shown to the end user (UI, `ApiError` messages, toasts), which stays in Spanish because the app is for users in Colombia. Do not mix languages within a comment, doc section, or message.
- Components: one component per file in PascalCase, default export, styles in `Component.module.scss` next to it.
- Use the `@/` alias for imports from `src/`.
- Keep functions small and single-purpose. Move pure logic (calculations, formatting) to `src/lib/` so it can be tested.
- Existing code tends to use very long one-line expressions. In new or changed code, prefer readable line breaks, but do not reformat files you are not touching.
- Do not leave commented-out code or debug `console.log` statements.
- Follow the existing style before introducing new patterns.

## Workflow
- For complex tasks, start in **plan mode** (Shift+Tab) and wait for my approval before editing files.
- Before large changes, briefly list the files you are going to modify.
- After each change, run `corepack pnpm typecheck`, `corepack pnpm lint`, and the relevant tests. Before finishing a task, also run `corepack pnpm build`. Report the results.
- For UI changes, verify the change in the browser with `corepack pnpm dev` when possible, or tell me what you could not verify.
- Do not `push` or make direct changes to `main` unless I ask you to.

## Testing
- Framework: **Vitest**. Run all tests with `corepack pnpm test`, or one file with `corepack pnpm test tests/lib/budget.test.ts`.
- Test names (`describe`/`it`) are written in English.
- Current coverage: pure functions in `src/lib/budget.ts` and request validators in `src/lib/supabase/server.ts`.
- Every new pure function in `src/lib/` and every new request validator must have at least one test, covering the valid case and the rejection cases (edge cases: zero, negatives, limits, wrong formats).
- Do not test against the real Supabase project. API routes and UI components are not covered yet; do not add Testing Library, jsdom, or mocks without asking.
- If a test fails, fix it before moving on to another task.
- When there is a bug, first reproduce it with a test, then fix it.
- Do not delete tests or mark them as `skip` just to make them pass.
- At the end of a task, report the tests run and the result.

## Code review
- When I ask for a review, use `/code-review` on the current changes. For security, use `/security-review`.
- Pay special attention to: missing server-side validation, RLS policies and grants, use of `auth.uid()` in RPCs, money handling (integers), `schema.sql` idempotency, error handling, edge cases, unclear names, and duplication.
- Classify findings as **critical**, **important**, or **suggestion**, and indicate file and line.
- Do not apply fixes without first showing me the list and waiting for my approval.

## Commits
- Before creating a commit, run `git status` and `git diff` to review the changes.
- Run `corepack pnpm typecheck`, `corepack pnpm lint`, and `corepack pnpm test`; do not commit if any of them fails (lint warnings do not block).
- Make small commits, each with a single purpose.
- Use the **Conventional Commits** format in English:
  - `feat: add loans receivable module`
  - `fix: reject debt payments larger than the balance`
  - `docs: document receivables endpoints in BACKEND.md`
  - `refactor: extract account validation helpers`
  - `chore: update supabase-js`
- The message should explain the *why* of the change, not only the *what*.
- Do not commit `.env*` files (except `.env.example`), credentials, `.next/`, or other generated files.
- Show me the proposed message and wait for my confirmation before running `git commit`.

## Context management
- Use `/context` in long sessions to check how much of the context window is in use.
- Use `/compact` in the middle of a long task and say what to keep, for example: `/compact keep the schema changes and pending bugs`.
- Use `/clear` when switching to an unrelated task.
- Use `/rewind` if a change went wrong and I want to return to an earlier point.
- Use subagents to research or read many files, so the main context does not fill up.

## Security and restrictions
- Do not read, print, or modify `.env.local` or any other file with secrets. Use `.env.example` as the reference for variable names (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
- Do not run destructive commands (`rm -rf`, `drop table`, `truncate`, unfiltered `delete`, `git reset --hard`, `git push --force`) without confirmation.
- Do not run SQL against the real Supabase project; I apply `schema.sql` manually.
- Do not install, upgrade, or remove dependencies without asking me first.
- Do not touch generated files: `.next/`, `node_modules/`, `next-env.d.ts`, `pnpm-lock.yaml` (except through pnpm).
- Do not modify `legacy/` or `.agents/skills/`.

## Communication preferences
- Respond in English, clearly and concisely.
- When there are several options, recommend one and explain why.
- If something is unclear, ask me before assuming.

## Important references
- Setup and structure: `README.md`
- Supabase, endpoints, and deployment: `BACKEND.md`
- Database schema and policies: `supabase/schema.sql`
- Domain types: `src/types/budget.ts`
- Example environment variables: `.env.example`
- Supabase/Postgres best practices: `.agents/skills/supabase-postgres-best-practices/SKILL.md`
