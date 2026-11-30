# Connecting SonarQube or SonarCloud (for later)

Read this only if the user asks to connect a real analysis. Installing tools or adding dependencies requires their approval (see `CLAUDE.md`).

## Option A: SonarCloud (GitHub repository)

1. Sign in to sonarcloud.io with GitHub and import `sebasmoreno-dev/Simulador`.
2. Create `sonar-project.properties` at the repository root:

```properties
sonar.projectKey=<key assigned by SonarCloud>
sonar.organization=<SonarCloud organization>
sonar.sources=src,supabase
sonar.tests=tests
sonar.exclusions=legacy/**,.agents/**,**/*.module.scss
sonar.javascript.lcov.reportPaths=coverage/lcov.info
sonar.sourceEncoding=UTF-8
```

3. To see coverage in Sonar, Vitest must generate `lcov`. This needs `@vitest/coverage-v8` (requires approval) and `coverage: { reporter: ['lcov', 'text'] }` in `vitest.config.mts`.
4. The simplest path is SonarCloud's automatic analysis. If coverage is wanted, use a GitHub Actions workflow with `SonarSource/sonarqube-scan-action` and the `SONAR_TOKEN` secret, which is stored in GitHub and never in the repository.

## Option B: self-hosted SonarQube server

- Run the scanner without installing it globally: `corepack pnpm dlx sonarqube-scanner` (never `npx`).
- Pass `SONAR_HOST_URL` and `SONAR_TOKEN` as environment variables, never written into versioned files.
- Use the same `sonar-project.properties`, without `sonar.organization`.

## Suggested Quality Gate

- No new bugs or vulnerabilities.
- 100% of security hotspots reviewed.
- Duplication on new code below 3%.
- Coverage on new code of at least 80% in `src/lib/` (validators and calculations).
