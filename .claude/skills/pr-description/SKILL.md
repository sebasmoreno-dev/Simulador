---
name: pr-description
description: Write pull request titles and descriptions for this project, and open PRs with gh. Use this whenever the user asks to open/create a PR (also in Spanish: "abre un PR"), wants a summary of a branch for reviewers, or asks what to write in a pull request — even if they only say "push this to a branch and open the PR".
---

# Pull request description

A PR description is written for a **reviewer** who did not see the conversation. It has to let them understand the change, judge its risk, and know what to do after merging, without reading every line first.

## Procedure

1. **Gather the real scope.** Find the base branch (usually `main`) and read:
   - `git log --oneline <base>..HEAD`
   - `git diff <base>...HEAD --stat` and the full diff of the important files.

   Describe the whole branch, not only the last commit.
2. **Identify what reviewers must know:**
   - Did `supabase/schema.sql` change? Then the PR needs a "Post-merge steps" item: re-run the schema in Supabase before or right after deploy, plus any new tables, RPCs, or grants.
   - New or changed endpoints → were `BACKEND.md` and `src/lib/api.ts` updated?
   - New env vars → was `.env.example` updated?
   - UI changes → what was verified in the browser and what wasn't.
3. **Run the checks** (`corepack pnpm typecheck`, `lint`, `test`, `build`) and report the actual results. Never write "tests pass" without having run them.
4. **Show the draft and wait for approval** before running `gh pr create`. Opening a PR is visible to others.
5. **Create it** with `gh pr create --base <base> --title "..." --body-file <tmpfile>`. Put the body in a file in the scratchpad so formatting survives, then share the PR URL.

## Language and format

- **Title:** Conventional Commits style in English, the same as the commits (`feat: add transfers between liquidity accounts`).
- **Body:** in English, like all project documentation. Write `@user` only for real GitHub logins you mean to notify.

Use this template, and drop sections that would be empty:

```markdown
## Summary
<2–4 sentences: what problem it solves and how, in product language.>

## Changes
- **Database:** <tables, columns, RPCs, RLS/grants>
- **API:** <new or changed endpoints, validators>
- **UI:** <affected screens or components>
- **Docs/tests:** <what was updated>

## How to test
1. <concrete steps a reviewer can follow>

## Verification
- typecheck ✅ · lint ✅ (n warnings) · tests ✅ (N) · build ✅
- Not verified: <what could not be tested and why>

## Post-merge steps
- [ ] Run `supabase/schema.sql` in Supabase

## Risks
<existing data affected, breaking changes, how to revert>

<attribution line from the system reminder, if any>
```

## What makes a good one

- **Lead with impact, not files.** "Expenses now deduct from a liquidity account balance" helps more than "modifies ExpenseRegister.tsx".
- **Be honest about gaps.** If the UI was not tested in a browser, say so under "Not verified". Reviewers trust a PR that is clear about its limits.
- **Call out money and security changes explicitly.** In this app, anything that moves balances, touches RLS or grants, or changes RPC signatures deserves a line under "Risks".
