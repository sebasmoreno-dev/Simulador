---
name: code-quality-sonar
description: Review code quality and good practices in this project using SonarQube-style rules (bugs, vulnerabilities, security hotspots, code smells, cognitive complexity, duplication, maintainability) plus the project's own conventions. Use this whenever the user asks about good practices, code quality, code smells, SonarQube/SonarCloud/Sonar, technical debt, refactor priorities, "is this well written?" (also in Spanish: "buenas prácticas", "calidad de código", "deuda técnica"), or wants a quality audit of a file, folder, or the current changes.
---

# Code quality (SonarQube-style)

SonarQube groups findings into **Bugs** (wrong behavior), **Vulnerabilities** (exploitable), **Security Hotspots** (need human review), and **Code Smells** (maintainability). This skill applies those categories by hand. The project has no Sonar server yet, so the review runs on rules, not on a scanner. To connect one later, read `references/sonar-setup.md`.

Unlike `/simplify`, this skill **reports and does not edit**. The project rule is to show findings and wait for approval before applying fixes.

## Scope

- No target given → review the uncommitted changes (`git diff` plus untracked files).
- A file or folder given → review that.
- "The whole project" → `src/` and `supabase/schema.sql`. Prioritize `src/app/api`, `src/lib`, and `schema.sql`, where money and security live.

Skip `legacy/`, `.agents/`, `node_modules/`, `.next/`, and generated files.

## What to check

### Bugs and vulnerabilities (highest priority)
- **Server validation:** every route validates its body with a type guard before calling the DB. Look for `body.x` used without a guard.
- **Money:** amounts are integers (`Number.isSafeInteger`, SQL `bigint`), never floats. Look for division or `parseFloat` without rounding, and for sums that could exceed safe-integer range.
- **RLS and grants:** new tables have RLS, an `auth.uid()` policy, `revoke all … from anon, authenticated`, and explicit grants. RPCs use `set search_path = ''`, check `auth.uid() is null`, and grant execute only to `authenticated`.
- **Direct writes that bypass RPC invariants:** a table granted `insert`/`delete` while its RPC also moves balances lets a client skip the balance logic.
- **Error handling:** routes wrap everything in `try/catch → jsonError`. No empty `catch {}` that swallows real errors without a comment saying why.
- **Async:** unhandled promises, missing `await`, and state updates after a failed request.

### Security hotspots (flag for review; not always wrong)
- `Math.random()` for ids. Sonar flags it as weak randomness. It's acceptable for client-side ids, but say so.
- `dangerouslySetInnerHTML`, `eval`, or building HTML or SQL from strings.
- Regexes vulnerable to catastrophic backtracking.
- Secrets or keys in code. `service_role` anywhere is critical.
- RPC error messages passed straight to the user (information disclosure).

### Code smells (maintainability)
- **Cognitive complexity:** Sonar's default threshold is 15 per function. Nested ternaries are the main contributor in this codebase (e.g. the long view switch in `BudgetApp.tsx`).
- **Long lines and dense one-liners:** the code already has them. Don't flag untouched old code as new debt. Flag it in new or changed code, as `CLAUDE.md` asks.
- **Duplication:** repeated blocks of three or more lines, repeated validators, or repeated `setAccounts(prev => prev.map(...))` that should use a shared helper such as `applyBalances`.
- **Size:** files over about 300 lines, components that both fetch and render a lot, and functions with more than about 4 parameters.
- **Naming:** unclear names, abbreviations, and Spanish identifiers (identifiers must be in English).
- `any`, non-null `!` assertions without a reason, unused imports or variables, `console.log`, and commented-out code.
- Magic numbers without a named constant (e.g. `450` ms of debounce repeated).

## How to review

1. Run `corepack pnpm lint` and `corepack pnpm typecheck` first. Count their findings, but don't repeat them one by one.
2. Read the code in scope. For each finding, confirm it by reading the actual lines; don't infer from file names.
3. Prefer a few real, important findings over a long list of nitpicks. If something is a deliberate project pattern (e.g. full-replace endpoints), say so instead of flagging it.

## Report format

Use the project's severity names, which map to Sonar's like this:
- **critical**: Blocker/Critical (bugs, vulnerabilities, data loss, wrong money math).
- **important**: Major (likely bugs, missing validation, security hotspots to fix, high complexity).
- **suggestion**: Minor/Info (smells, naming, style).

```markdown
## Summary
<2–3 sentences: overall state and the most urgent issue>
lint: N warnings · typecheck: OK/errors

## Findings
### Critical
- [file.ts:42](path/file.ts#L42): <problem>. **Why it matters:** <impact>. **Proposal:** <concrete change>.
### Important
- ...
### Suggestion
- ...

## Notable technical debt
<1–3 refactors with the highest return, if any>
```

End by asking which findings to fix. Don't apply any change until the user approves.
