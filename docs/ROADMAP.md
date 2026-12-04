# Pathways — Product & Engineering Roadmap

**As of 2026-12-04.** Companion to [`SECURITY_AUDIT.md`](./SECURITY_AUDIT.md); finding IDs (F-1…F-17) refer to it.

## Where we are
- **Built:** an Expo SDK 58 app (iOS, Android, web) covering the full MVP brief. That means Daily Spark, Goals, the Confidence Builder pathway, Journal, Feedback, badges and streaks, 4 themes × dark/light, a daily reminder, privacy export/wipe and the under-13 gate. It's local-first; Firebase is wired but **off**.
- **Missing for launch:** server-side controls, auth hardening, tests, CI/CD, environments, observability, legal docs and store setup.

## Guiding principles
1. **Security first.** No cloud feature ships until its Firestore rules have emulator tests and App Check is enforced.
2. **Local-first stays.** Cloud is backup and sync, never a requirement to use the app.
3. **Minimal data from minors.** Every new field needs a written purpose and retention period.
4. **Every change goes through CI.** Typecheck, lint, tests and audit gate merges; staging before production.

---

## Phase 0 — Hardening the current app (1 week, no backend needed)
Goal: fix what's wrong in the code today, and set up the safety net.

| # | Task | Fixes |
|---|---|---|
| 0.1 | ✅ Busy/single-flight guards on Save entry, Create goal, Send feedback and Complete step; client-generated ids per submission | F-8 |
| 0.2 | ✅ `resetAll` clears **all** `pathways:*` keys + cancels notifications | F-4 |
| 0.3 | ✅ Schema-validate persisted state (dependency-free `validate.ts`) + a `version` migration runner; never crash on bad data | F-5 |
| 0.4 | Web export as a JSON file download; native via `expo-file-system` + `expo-sharing` | F-11 |
| 0.5 | Root error boundary + Sentry (or EAS Observe); stop swallowing errors silently | F-12 |
| 0.6 | Fix the 61 lint errors (`useAnimatedValue`, memoised confetti, derived journal prompt) and make lint a merge gate | §1.1 |
| 0.7 | ✅ Ship only the 4 Nunito weights · ⬜ lazy-load Firebase only when enabled | §1.3 |
| 0.8 | Neutral birth-year age gate that persists a block for under-13s | F-9 |
| 0.9 | Reminder-denied explanation + "Open Settings" | F-15 |
| 0.10 | `@grpc/grpc-js` override; add Renovate/Dependabot | §1.2 |
| 0.11 | Choose the real bundle id / package name and the EAS project (`eas init`) | F-16 |
| 0.12 | Jest + `@testing-library/react-native` setup; first unit tests for `dates.ts`, `store` reducers, `levelFor`, `evaluateBadges` | tests |

**Exit criteria:** lint, tsc and unit tests green; no High finding that's reachable with Firebase off.

## Phase 1 — Backend, auth & data (2–3 weeks)
Goal: turn on cloud safely.

**Environments**
- Three Firebase projects: `pathways-dev` (emulator-first), `pathways-staging` and `pathways-prod`.
- EAS environments `development` / `preview` / `production`, with `EXPO_PUBLIC_*` values per environment (never committed).
- App variants with distinct bundle ids (`…​.dev`, `…​.staging`) so all three install side by side.

**Data model** (fixes F-6)
- `users/{uid}`: profile (`firstName`, `ageBand`, settings, `xp`, badges, `createdAt`, `schemaVersion`).
- `users/{uid}/goals/{goalId}`, `users/{uid}/entries/{entryId}`, `users/{uid}/pathways/{pathwayId}`.
- Per-item `updatedAt` for merges; writes per changed item, batched. Entries are paginated with `limit(20)` / `startAfter`.
- Offline persistence on; a sync-status indicator plus a retry queue.

**Security rules** (fixes F-2)
- `firestore.rules` and `firebase.json` committed.
- Owner-only access: `request.auth.uid == uid` and `request.auth.token.email_verified`.
- Strict shape and size validation on every collection; `createdAt == request.time`.
- `feedback` and `events` writable only through Cloud Functions; no direct client writes.
- **Rules unit tests** with `@firebase/rules-unit-testing` on the emulator, including "user A cannot read or write user B" cases for every path.
- **App Check enforced** on Firestore, Functions and Auth: App Attest, Play Integrity, reCAPTCHA Enterprise on web.
- GCP API key restrictions per platform.

**Cloud Functions** (TypeScript, 2nd gen; every function verifies the ID token and App Check)
- `submitFeedback`: validate + per-install rate limit (e.g. 5/hour) + idempotency key as the document id.
- `trackEvents`: batched, validated, rate-limited, written to BigQuery or the analytics vendor rather than Firestore.
- `onUserDeleted` (Auth trigger) and `deleteMyAccount`: purge all user data (F-3).
- `revokeSessions`: `admin.auth().revokeRefreshTokens(uid)`.

**Auth** (fixes F-1, F-7)
- Sign-in merge flow: choose device data, account data, or merge. Local storage keyed by uid.
- Email verification before sync; forgot-password flow; ≥10-char password policy; email-enumeration protection.
- Sign in with Apple (required on iOS if any social login is offered) and Google, via `expo-auth-session` / native modules in a dev build.
- Optional TOTP / SMS MFA through Identity Platform. "Sign out everywhere."
- Custom SMTP domain with SPF, DKIM and DMARC for branded verify/reset mail.

**Data protection**
- Firestore **PITR** on; daily scheduled export to a locked bucket (separate project, 30-day lifecycle). Quarterly restore drill.
- GCP budgets with alerts at 50/90/100%, plus an automatic billing kill-switch Function on the dev and staging projects.

**Exit criteria:** rules tests 100% pass; penetration checklist (below) done on staging; deletion verified end-to-end.

## Phase 2 — Testing, CI/CD & release pipeline (parallel with P1, 2 weeks)

**Test pyramid**

| Layer | Tool | Scope | Runs |
|---|---|---|---|
| Unit | Jest | dates, streaks, XP/levels, badges, reducers, validators | every PR |
| Component / integration | `@testing-library/react-native` | screens with a mocked store: journal save, goal create, onboarding gate, theme switching | every PR |
| Security rules | Firebase emulator + `@firebase/rules-unit-testing` | every collection × owner / other / anonymous | every PR |
| Functions | Jest + emulator | validation, rate limits, idempotency, deletion | every PR |
| E2E | **Maestro** flows on iOS simulator + Android emulator (EAS Workflows `maestro` job) | onboarding → spark → step → celebrate → journal; goal CRUD; delete-all | PR to `main` + nightly |
| Smoke | 3 Maestro flows (launch, onboarding, tab switching) | every staging/prod build |
| Regression | Full Maestro suite + visual snapshots of the 9 key screens × 2 modes | before each release |
| Performance | EAS Observe (cold start, TTI) budgets; web Lighthouse CI (JS ≤ 200 KB gz, LCP ≤ 2.5 s) | nightly + release |
| Accessibility | `eslint-plugin-react-native-a11y`; manual VoiceOver/TalkBack pass per release | PR + release |
| Dependency / secret | `npm audit --omit=dev --audit-level=high`, gitleaks, Renovate | every PR + weekly |

**CI/CD**
- **GitHub Actions on PR:** `npm ci` → tsc → lint → unit/integration → rules tests (emulator) → audit → gitleaks → `expo export` size check.
- **EAS Workflows** (`.eas/workflows/`):
  - `preview.yml`: on PR, an EAS Update to a PR-specific branch plus a QR-code comment.
  - `staging.yml`: on merge to `main`, build (if fingerprint changed) or OTA update to the `staging` channel, then Maestro smoke.
  - `release.yml`: on tag `v*`, production build → submit to TestFlight / Play internal → manual promote.
- Branch protection on `main` (required checks, 1 review). Conventional commits; auto changelog.
- OTA policy: JS-only fixes via EAS Update with a staged rollout (10% → 100%), watched with EAS Update insights. Roll back on a crash-rate regression.

## Phase 3 — Monetisation & observability (2 weeks)

**Paywall** ("Pathways Plus": more pathways, themes, insights)
- **RevenueCat** for App Store / Play billing; Stripe only if web purchases are needed.
- Entitlements are checked **server-side**: a RevenueCat webhook goes to a Function with an **Authorization header / signature check**, idempotent by event id. Entitlement is stored in `users/{uid}/entitlements`, readable by the user and writable only by the server.
- Paywall states: loading, offerings unavailable, purchase pending / deferred (Ask to Buy for teens), restore purchases, expired, grace period.
- Teen-specific: no dark patterns, clear pricing, parental-approval-friendly flows; review App Store guideline 3.1 + kids/teen rules.

**Observability & alerting**
- Sentry: crash-free sessions ≥ 99.5%, with an alert on new issue or regression to Slack/email.
- Cloud Monitoring alerts on Function error rate, p95 latency, Firestore reads/writes per minute anomalies, and budget burn.
- **Status page** (Better Stack / Instatus) for Auth, Sync and Payments, linked from Me → Help.
- Privacy-preserving product analytics (PostHog EU or Firebase Analytics with ads off): install-scoped id, opt-in consent, 13-month retention. Dashboards for **DAU/WAU/MAU, D1/D7/D30 retention, goals created vs completed, spark and pathway engagement, feedback volume and NPS** (F-10).

## Phase 4 — Web, SEO/AEO, i18n & polish (2 weeks)
- **Marketing site** as a separate static site (Astro/Next static, or Expo Router `web.output: "static"` for public pages only). The app shell stays `noindex`.
  - Per-page `<title>`/description, Open Graph/Twitter cards, `sitemap.xml`, `robots.txt`, canonical URLs.
  - **AEO:** FAQ and HowTo JSON-LD, clear Q&A content ("How do I build confidence as a teen?"), `llms.txt`, fast static HTML.
  - Hosting headers: CSP (`default-src 'self'`; Firebase domains allow-listed), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. `Cache-Control: immutable` for hashed assets, `no-cache` for HTML (F-17).
  - Cookie consent banner (reject-all equal prominence) only if analytics or pixels run on web.
- **i18n:** `expo-localization` + `i18next`. Extract all strings and use `Intl` for dates and numbers. Test RTL plus long-string (German) layouts. Unicode names already accepted.
- **Timezones:** store the tz with activity, streak grace day (F-14).
- **Assets:** compress icons and splash, SVG everywhere possible, preload only the fonts in use.
- Accessibility audit to WCAG 2.2 AA (contrast of `muted` on light themes, focus order on web, Dynamic Type up to XXL).

## Phase 5 — Growth features (later)
- More pathways (Career Explorer, Calm Mind) driven from CMS / Remote Config content.
- Push notifications (server-sent) with a per-category opt-in.
- **If an AI coach is added:**
  - Use a strong safety system prompt.
  - Treat journal text as **untrusted input**: no tool access with user privileges, no secrets in context.
  - Classify and filter outputs for minors, with self-harm escalation to crisis resources.
  - Rate limits and per-user token caps; spend caps on the LLM provider.
  - A **prompt-injection red-team eval suite** plus quality evals (tone, age-appropriateness, refusal correctness), run in CI on prompt or model changes.

---

## Launch checklist (gate for store submission)
- [ ] All Critical/High findings in `SECURITY_AUDIT.md` closed or formally accepted
- [ ] Privacy Policy + Terms of Service published and linked (onboarding, Me, store listings); COPPA/GDPR/UK AADC reviewed
- [ ] App Store privacy nutrition label + Play Data Safety form match actual data flows
- [ ] In-app account deletion works end-to-end (local + cloud + auth)
- [ ] Password reset + email verification work on staging with real inboxes (Gmail, Outlook, iCloud)
- [ ] Rules tests pass; App Check enforced; API keys restricted
- [ ] Backups + PITR on; restore tested
- [ ] Budgets + alerts configured; on-call contact set
- [ ] Sentry + status page live
- [ ] Maestro regression suite green on iOS + Android; manual VoiceOver/TalkBack pass
- [ ] Age rating set; teen-appropriate content review done
- [ ] Staged rollout plan + rollback steps documented

## Manual penetration checklist (run on staging before each major release)
1. With a valid token for user A, attempt read/write/list on `users/{B}` and every subcollection. Expect deny.
2. Unauthenticated and no-App-Check writes to every collection. Expect deny.
3. Oversized and malformed payloads (10 MB strings, wrong types, extra keys). Expect deny.
4. Replay the same feedback/purchase webhook twice. Expect a single effect.
5. Forged webhook without a valid signature. Expect 401.
6. Brute-force sign-in (≥ 20 attempts) and reset spam. Expect throttling.
7. Delete account, then use the old refresh token. Expect it to be revoked.
8. Export data, then verify it contains only the requester's data.
