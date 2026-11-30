---
name: commit-message
description: Write and create git commits for this project following its Conventional Commits rules. Use this whenever the user asks to commit (also in Spanish: "haz el commit", "sube los cambios"), wants a commit message proposed, asks to split work into commits, or says "commit and push" — even if they don't mention the message format.
---

# Commit message

This project has strict commit rules (see `CLAUDE.md` > Commits). This skill turns them into a repeatable procedure so every commit is reviewed, verified, and explained the same way.

## Procedure

1. **Look before you write.** Run `git status` and `git diff` (plus `git diff --staged` if something is staged). Read the diff for real: the message must describe what changed, not what you remember changing. Untracked files count too — open new files before including them.
2. **Check for things that must not be committed:** `.env*` (except `.env.example`), credentials, `.next/`, `node_modules/`, `tsconfig.tsbuildinfo`, or other generated files. If one shows up, leave it out and tell the user.
3. **Decide how many commits.** Each commit has one purpose. If the diff mixes unrelated work (e.g. a feature plus an unrelated refactor), propose splitting it and say which files go in each. Don't split one feature across commits just because it touches many layers — schema + route + UI for the same feature is one purpose.
4. **Verify.** Run `corepack pnpm typecheck`, `corepack pnpm lint`, and `corepack pnpm test`. Do not commit if any fails (lint *warnings* don't block). Report the results in one line.
5. **Propose the message and wait.** Show it in a code block and ask for confirmation. Never run `git commit` before the user approves — this is a standing rule of the project.
6. **Commit** with a heredoc so line breaks survive, stage files explicitly by path (avoid `git add -A`, which can sweep in secrets), then show `git log --oneline -1`.
7. **Push only if asked.** If the user asks to push to `main`, confirm it in this context: `CLAUDE.md` says not to push to `main` unless asked, and pushing `main` triggers a Vercel production deploy. If `supabase/schema.sql` changed, remind the user to run it in Supabase *before* the deploy goes live.

## Message format

```
<type>: <imperative summary in English, lowercase, no period, ≤ 72 chars>

<body in English: why the change was needed and what it enables.
Wrap at ~72 columns. 1–3 short lines is usually enough.>
```

- **No attribution trailers.** Don't add `Co-Authored-By` lines or mention Claude Code; the message is only about the change and the feature.

- **Types:** `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `perf`, `style`, `build`, `ci`. Use a scope only when it adds clarity (`fix(expenses): ...`).
- **The body explains the *why*.** The diff already shows the *what*. "Keeps account balances consistent with real money flow" beats "update route.ts and schema.sql".
- **This user prefers short messages.** Offer a concise version by default; expand only if the change has non-obvious consequences (breaking API change, schema migration, data backfill).
- Mention a required manual step in the body when there is one (e.g. "Requires re-running schema.sql in Supabase").

## Examples

**Feature across layers**
```
feat: deduct expenses from a liquidity account

Each expense now comes out of a chosen liquidity account so balances
reflect real spending; deleting it refunds the account atomically.
```

**Bug fix**
```
fix: reject debt payments larger than the outstanding balance

The RPC accepted overpayments, leaving liabilities with negative
balances that broke the net worth total.
```

**Docs only**
```
docs: document transfers endpoints in BACKEND.md
```
