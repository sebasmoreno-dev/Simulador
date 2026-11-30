---
name: documentation
description: Write or update documentation for this project — README.md, BACKEND.md, code comments, JSDoc, and docs for new endpoints, tables, or features. Use this whenever the user asks to document something, "update the docs", "explain how X works in the README" (also in Spanish: "actualiza la documentación"), after adding endpoints or tables, or when docs look out of date — even if they don't name the file.
---

# Documentation

Docs in this project serve two readers: **the developer** setting up or extending the app, and **future Claude sessions** that rely on them for context. Out-of-date docs are worse than none, because people trust them.

## Where things go

| Content | File |
|---|---|
| Setup, scripts, folder structure, how to run locally | `README.md` |
| Supabase setup, tables, endpoints table, RPC behavior, deployment | `BACKEND.md` |
| Permanent rules for Claude (conventions, workflow) | `CLAUDE.md` — change only if the user asks |
| Why a non-obvious piece of code exists | a short comment next to it |
| What a table, column, or RPC does | an SQL comment (`-- ...`) above it in `supabase/schema.sql` |

Don't create new `.md` files unless the user asks. Extend the existing ones.

## Language

All documentation, code comments, and SQL comments are in **English**. Only user-facing UI text and `ApiError` messages are in Spanish. When you touch a doc section or comment that is still in Spanish, translate it so it doesn't end up mixed. Keep the tone of the existing docs: direct, with short sentences and no marketing.

## Procedure

1. **Read the current doc first** and match its structure, heading levels, and table format.
2. **Verify against the code, not memory.** Before documenting an endpoint, open its `route.ts`, its validator in `server.ts`, and the RPC in `schema.sql`, and document what they actually accept and return.
3. **Update everything a change touches.** A new endpoint usually means:
   - a new row in the `BACKEND.md` endpoints table, with method, path, purpose, and body;
   - the tables list in `BACKEND.md` step 2, if a table was added;
   - the money-movement paragraph, if the endpoint moves balances.
4. **Look for drift while you're there.** If you spot a stale fact nearby (e.g. a tables list missing tables), fix it and mention it to the user.
5. **Report** what you changed in each file, in one line per file.

## Writing good comments

- Comment the **why** and the non-obvious **constraint**, not the what. Good: `-- The expense is left without an account so deleting it doesn't refund money from a payment that still stands.` Bad: `// add the balance`.
- One or two lines. If a function needs a paragraph to explain, consider whether it should be split.
- Don't leave commented-out code or TODOs without context.

## Endpoint row format (BACKEND.md)

```markdown
| `POST /api/transfers` | Moves money between two different `liquidez` accounts; fails if the source has insufficient balance. Body: `{ "id", "date", "amount", "concept", "fromAccountId", "toAccountId" }`. |
```

State the purpose, the important rules (account types, limits, what fails), and the body shape. Mark nullable fields as `"field" \| null`.
