---
name: debugging
description: Systematic debugging for this Next.js + Supabase budget app. Use this whenever the user reports a bug, an error message, something "doesn't work" (or "no funciona"), wrong balances or totals, a failing test, a 4xx/5xx from an API route, a Supabase/RLS error, a broken build, or a production issue on Vercel — even if they only paste an error or describe a symptom.
---

# Debugging

The goal is to find the **root cause**, prove it with a test, and fix it with the smallest change. Guessing and patching symptoms creates new bugs. In a money app, a wrong balance that "looks fixed" is worse than an open bug.

## 1. Understand the symptom

- Restate the bug in one sentence: what happened, what was expected, and where (local or production, which screen or endpoint).
- If key facts are missing (exact error, steps, which account or amount), ask **one** focused question. Otherwise start investigating.
- Note when it started. `git log --oneline -15` and `git diff` often point straight at the cause.

## 2. Locate the layer

Data flows **component → `src/lib/api.ts` → `src/app/api/*/route.ts` → Supabase RPC/table → RLS**. Narrow down which layer fails before reading everything:

| Symptom | Look first at |
|---|---|
| Error toast with a Spanish message | the `ApiError` that throws it (`grep` the text) |
| Error in English such as `Source account not found…` | the RPC in `supabase/schema.sql` that raises it |
| `permission denied` / `42501` | grants and RLS policies in `schema.sql`; the RPC uses `auth.uid()` |
| `function … does not exist` / `PGRST202` | RPC signature mismatch between route params and SQL, or schema not re-applied in Supabase |
| 401 | `getUserClient`, an expired session, or a missing `Authorization` header |
| Wrong totals or percentages | pure functions in `src/lib/budget.ts` |
| Balance wrong after an action | the RPC math, *and* the client state update (`applyBalances`) |
| Works locally, fails on Vercel | env vars, schema not applied in production, or build output — check `vercel logs` |

Search with Grep before opening files, and read only what you need.

## 3. Reproduce with a test first

The project rule is: **when there is a bug, first reproduce it with a test, then fix it.**

- Pure logic (`src/lib/`) or validators (`src/lib/supabase/server.ts`): add a failing Vitest case in the mirrored `tests/` path. Write `describe`/`it` names in English.
- Run it and confirm it **fails for the right reason**: `corepack pnpm test tests/lib/<file>.test.ts`.
- SQL/RPC bugs can't be tested against the real Supabase (that's forbidden). Reproduce them by reasoning through the function step by step with concrete numbers, and write that trace down for the user.
- UI-only bugs: Testing Library is not installed and must not be added without asking. Reproduce with `corepack pnpm dev` and describe the steps instead.

## 4. Find the root cause

- Form one hypothesis at a time and check it against the code or the evidence, not against intuition.
- Ask "why" until you reach a cause, not a symptom. "The balance is wrong" → "the client adds the refund twice" → "both the RPC result *and* a manual `+ amount` are applied".
- Check for siblings: if one RPC lacks `account_type = 'liquidez'`, check the others.

## 5. Fix minimally

- Change only what the root cause requires. No drive-by refactors.
- Respect the project invariants: integer COP (`Number.isSafeInteger` / `bigint`), server-side validation, idempotent `schema.sql`, RPCs with `set search_path = ''` and an `auth.uid() is null` check.
- If the fix changes `schema.sql`, tell the user they must re-run it in Supabase.

## 6. Verify and report

Run the new test (now passing), the full `corepack pnpm test`, `typecheck`, and `lint`, plus `build` if code paths changed. Then report:

```
**Cause:** <one or two sentences>
**Fix:** <what changed and where, with file:line links>
**Test:** <test added and suite result>
**Pending:** <re-run schema, manual verification, etc.>
```

## Boundaries

- Don't read or print `.env.local`. Use `.env.example` for variable names.
- Don't run SQL against the real Supabase project, and don't use `service_role`.
- Don't delete or `skip` tests to make the suite pass.
