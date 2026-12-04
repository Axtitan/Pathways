# Pathways — Security & Quality Audit

**Date:** 2026-12-04 · **Commit audited:** `d754f3b` (branch `mvp`) · **Stack:** Expo SDK 58, React Native 0.88, expo-router, AsyncStorage, optional Firebase Auth + Firestore (`firebase@13.4.0`)

**Scope.** Everything in `src/`, `app.json`, dependencies, git history and the production web export. The app is **local-first**. With no `EXPO_PUBLIC_FIREBASE_*` keys set (today's default), no data leaves the device. Findings marked **[cloud]** are dormant now. They go live, and **block launch**, as soon as Firebase keys are added.

Severity: **Critical**, **High**, **Medium**, **Low**, **Info**. Status: **Done** (already in place), **Gap** (must fix), **N/A** (doesn't apply to this architecture, with the reason).

## Remediation log

| Date | Finding | Change | Verified by |
|---|---|---|---|
| 2026-12-04 | **F-8** duplicate actions | `src/lib/useSingleFlight.ts` guards Save entry, Create/Save goal, Send feedback and Complete step (in-flight lock + 600 ms / 1 s cooldown; buttons disabled while busy). Feedback gets a client id used as the Firestore doc id, so retries are idempotent | Browser: 3 synchronous clicks on each, each produced exactly 1 entry / goal / feedback / step, 1 celebrate screen, 1 history entry |
| 2026-12-04 | **F-4** wipe left feedback | `resetAll` removes every `pathways:*` key and cancels reminders. The persist effect no longer writes an empty state back after a wipe | Browser: 3 app keys → 0; other apps' keys untouched |
| 2026-12-04 | **F-5** untrusted data | `src/data/validate.ts`: versioned `parseState` with migrations, per-field repair, item/length caps, rejects newer schemas and profiles without an age range. Used for the AsyncStorage load and `pullState`. Unreadable data is kept under `pathways:unreadable-backup` instead of crashing | 16 scripted cases (valid, corrupt, hostile, oversized, UTF-8) pass; corrupt JSON in the browser opens Welcome with the backup kept |
| 2026-12-04 | **§1.3** fonts | Per-weight Nunito imports | Web export 4.6 MB → 3.1 MB; 18 → 4 font files |

Still open from F-5: the Firestore rules must enforce the same constraints server-side (F-2).

---

## 1. Automated checks run

| Check | Command | Result |
|---|---|---|
| Type safety | `npx tsc --noEmit` | ✅ Pass, 0 errors |
| Expo config / deps | `npx expo-doctor` | ✅ 20/20 checks pass |
| Lint | `npx expo lint` (ESLint 9 + `eslint-config-expo`, newly added) | ⚠️ 61 errors, 1 warning. No crash bugs; details in §1.1 |
| Dependency audit | `npm audit` | ⚠️ 7 transitive (4 high, 3 moderate). Real exposure is low; see §1.2 |
| Secret scan | regex scan of tracked files + full `git log -p` for API keys, private keys, tokens and passwords | ✅ Clean. Only `.env.example` is tracked, and `.env` is gitignored |
| Production build | `npx expo export --platform web` | ✅ Builds. ⚠️ Too heavy; see §1.3 |
| XSS sinks | grep for `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `WebView`, `Linking.openURL` | ✅ None |
| Debug logging | grep for `console.*` | ✅ One `__DEV__`-gated log (`src/lib/cloud.ts:82`) |
| Unit / E2E / integration tests | n/a | ❌ **None exist**. No test runner configured |
| CI | n/a | ❌ **None**. No GitHub Actions or EAS Workflows |

### 1.1 Lint breakdown

| Rule | Count | Where | Meaning / fix |
|---|---|---|---|
| `react-hooks/refs` | 52 | `ui.tsx`, `welcome.tsx`, `SparkDeck.tsx`, `celebrate.tsx`, `feedback.tsx`, `Confetti.tsx`, `path.tsx` | `useRef(new Animated.Value(x)).current` read during render. It works today, but React Compiler can't optimise it. Replace with `useAnimatedValue(x)` from `react-native`, or `useState(() => new Animated.Value(x))[0]` |
| `react-hooks/purity` | 7 | `Confetti.tsx` | `Math.random()` during render: pieces re-randomise on every re-render. Generate once in `useState(() => …)` |
| `react-hooks/set-state-in-effect` | 1 | `(tabs)/journal.tsx:31` | Syncing the `prompt` param into state inside an effect. Derive it instead: `params.prompt ?? customPrompt` |
| `import/namespace` | 1 | `lib/reminders.ts:24` | False positive. `AndroidImportance` exists (tsc confirms). Suppress the rule for that line |
| unused disable | 1 (warn) | `(tabs)/_layout.tsx:12` | Remove the stale `eslint-disable` comment |

### 1.2 Dependency audit (triaged)

npm's suggested `npm audit fix --force` would **downgrade** `expo` to 52 and `firebase` to 9. **Do not run it.**

| Package | Installed | Advisory | Real exposure | Action |
|---|---|---|---|---|
| `@grpc/grpc-js` (via `@firebase/firestore@4.20.0`) | 1.9.16 | GHSA-m9gg-hp2v-232j (high), GHSA-f596-whhp-79r4 (low): fixed in ≥1.13.6 | Firestore only uses gRPC in **Node**. RN and web use WebChannel, so it **isn't in the app bundle**. It would matter if Firebase were used from Cloud Functions or scripts | Add `"overrides": { "@grpc/grpc-js": "^1.13.6" }`, or take the next `firebase` minor that bumps it. Re-audit in CI |
| `minimatch` (via `@expo/fingerprint`, eslint tooling) | 10.2.6 / 3.1.5 | GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 (ReDoS) | **Build-time only.** Patterns are developer-controlled, never user input | Accept. Clears with the next Expo / ESLint patch |
| `firebase`, `expo`, `@firebase/firestore-compat`, `@expo/fingerprint` | — | Listed only because they depend on the above | — | — |

### 1.3 Web build weight (page speed)

- Total export **4.6 MB**. Two JS chunks: **1.2 MB + 1.1 MB raw (~289 KB + 287 KB gzipped)**.
- **All 18 Nunito font files ship** (≈130 KB each, italics included) though only 4 weights are used. That's about **1.8 MB of dead fonts**. Fix: import per-weight subpaths (`@expo-google-fonts/nunito/400Regular`, etc.).
- The Firebase SDK is bundled even when cloud is off. Fix: dynamically `import()` `src/lib/firebase.ts` only when `firebaseEnabled`.
- `web.output: "single"` is a client-only SPA with no static HTML per route. That's acceptable for an app shell, but useless for SEO (see Roadmap Phase 4).

---

## 2. Findings from manual review (ranked)

### 🔴 F-1 [cloud] **Critical**: Cross-account data leak and overwrite on sign-in
`src/data/store.tsx:101-106` + `:89-96`. When a user signs in and a local profile already exists, the remote document is **ignored** (`s.user ? s : remote`). The persist effect then **pushes the local state to the new `uid`**. Scenario: person A uses the app on a shared phone, then person B signs into **their** account on it. A's journal and goals are written into B's cloud account, and B's real data is **overwritten and lost**. Reinstalling on a new phone and onboarding before signing in also wipes the cloud copy.
**Fix:** treat sign-in as an explicit merge decision. If local and remote both exist, ask: "Use this device's data", "Use account data", or "Merge". Never auto-push before that choice. Key local storage by account (`pathways:v1:<uid>`). On sign-out, offer to clear local data.

### 🔴 F-2 [cloud] **Critical**: Firestore rules not in repo; open unauthenticated writes
The rules live only as a snippet in `README.md`. Nothing is deployed or tested. `feedback/{id}` and `events/{id}` allow `create: if true` with **no schema, size or rate limit**, so anyone holding the public web API key can flood the database. That creates **unbounded billing and storage abuse**, and spam content in feedback.
**Fix:** commit `firestore.rules` + `firebase.json`.
- Rules: `request.resource.data.keys().hasOnly([...])`, type checks, `message.size() <= 500`, `rating` in 0..5, `kind in [...]`, `createdAt == request.time`.
- Require **Firebase App Check** (App Attest / Play Integrity / reCAPTCHA Enterprise on web).
- Better: route feedback and events through a callable Cloud Function with per-install rate limiting.
- Add rules unit tests with the emulator (`@firebase/rules-unit-testing`).

### 🟠 F-3 [cloud] **High**: Account and cloud data are not deleted on "Delete all my data"
`src/app/privacy.tsx:28-33` only signs out and clears local storage. The `users/{uid}` document and the Firebase Auth user remain. That breaks **GDPR Art. 17** and App Store guideline 5.1.1(v), which requires in-app account deletion.
**Fix:** a `deleteAccount()` path. Delete `users/{uid}` (and any subcollections), then `deleteUser(auth.currentUser)` (re-authenticate if `auth/requires-recent-login`). Better: a Cloud Function triggered on user delete purges everything server-side. Show a confirmation of what was erased.

### 🟠 F-4 **High** (privacy): "Delete all my data" leaves feedback on the device
`resetAll()` removes only `pathways:v1`. Feedback queued under **`pathways:feedback`** (`src/app/feedback.tsx:39`) survives the wipe, and is **never uploaded later** either. The UI says "nothing is lost", but the data just sits there.
**Fix:** clear every `pathways:*` key in `resetAll` (`AsyncStorage.multiRemove`), and also cancel scheduled notifications. Flush queued feedback when cloud becomes available.

### 🟠 F-5 [cloud] **High**: Remote data is trusted without validation
`pullState` casts `snap.data() as AppState`. The local load (`store.tsx:79`) does the same with `JSON.parse`. A corrupted, old-version or tampered document can crash the app on every launch. There's no `version` migration either.
**Fix:** a schema validator (e.g. `zod`) with migration by `version`. On failure, keep local data and report the error, never crash. Mirror the same constraints in Firestore rules: server-side validation is the rules, client-side validation is the schema.

### 🟠 F-6 [cloud] **High**: Whole-state document will hit Firestore limits and cost
`pushState` writes the **entire** state, including all journal text, to one document. It does this on **every** state change, 250 ms after the change. Firestore documents cap at **1 MiB**: at 2,000 chars per entry, sync **breaks silently** around 400–500 journal entries. Each tap is a billed write, and multiple devices overwrite each other (last write wins, no conflict handling).
**Fix:** normalise to subcollections (`users/{uid}/goals/{id}`, `/entries/{id}`), write per changed item, and batch with a longer debounce. Use `updatedAt` per item for merge. Paginate entries with `limit()` / `startAfter()`.

### 🟠 F-7 [cloud] **High**: Auth hardening missing
Email and password only. There is:
- no **email verification** (`sendEmailVerification`)
- no **password reset** (`sendPasswordResetEmail`): users are locked out if they forget
- a minimum length of 6 (the Firebase default)
- no **2FA**
- no bot protection on sign-up
- no session revocation UI

**Fix:** turn on the Firebase **password policy** (≥10 chars), **email enumeration protection**, verification before cloud sync, a reset-password flow, and SMS / TOTP MFA (Identity Platform). Add App Check and reCAPTCHA on web sign-up. Add "Sign out of all devices" (revoke refresh tokens via a Cloud Function).
SMTP: use Firebase's mailer at first. For branded mail, configure a custom SMTP domain with SPF, DKIM and DMARC.

### 🟡 F-8 **Medium**: Duplicate actions (no in-flight guard / idempotency)
- `feedback.tsx` `submit` is async with no busy flag. A double-tap sends **two** feedback docs.
- `goal/edit.tsx` `save`: a double-tap before navigation creates **two goals** and may pop two screens.
- `journal.tsx` `save`: a double-click before re-render saves **two entries** (the closure still holds the text).
- `path.tsx` `complete`: state is protected (`completedSteps.includes`), but a double-tap pushes **two** celebrate screens and fires two metrics.

**Fix:** disable the button while busy, add a `useSingleFlight` / `useRef` guard, and generate a client id per submission. For cloud writes, use that id as the document id (`setDoc(doc(col, clientId))`) so retries are **idempotent**.

### 🟡 F-9 **Medium** (COPPA): The age gate is easy to bypass and not neutral
Onboarding shows age **ranges starting at 13** plus an "I'm under 13" link. That signals the "right" answer, and a child who taps the link can just go back and pick 13–15. The FTC expects a **neutral age screen**.
**Fix:**
- Ask for birth year from a full neutral list.
- If under 13, persist a "blocked" flag so the gate sticks, at least for the session or install.
- Never send anything to analytics before the gate.
- Document this in the privacy policy, and pick the right App Store age rating and Play "Families" settings.

### 🟡 F-10 **Medium** (analytics): Metrics can't compute DAU or retention
`track()` writes events with **no install or user identifier**, so DAU, retention and funnels are impossible. Events also go straight to Firestore, which costs a billed write per event.
**Fix:** use a privacy-preserving analytics SDK (PostHog EU cloud / self-host, or Firebase Analytics with ad ID disabled). Add a random **install ID** (not personal), an opt-in consent switch for analytics, and data retention limits.

### 🟡 F-11 **Medium**: Export silently fails on desktop web
`privacy.tsx` uses `Share.share`, which needs `navigator.share`. That isn't available on most desktop browsers, and the error is swallowed. GDPR data portability then fails silently.
**Fix:** on web, download a `pathways-export.json` Blob. On native, write the file with `expo-file-system` and share it via `expo-sharing`.

### 🟡 F-12 **Medium**: No error reporting or crash visibility
Errors are swallowed (`.catch(() => …)` in 15 places) and there's no error boundary. Production crashes would be invisible.
**Fix:**
- Add **Sentry** (`@sentry/react-native`) or **EAS Observe**.
- Add a root error boundary with a friendly fallback.
- Report caught sync failures with a breadcrumb instead of discarding them.

### 🟢 F-13 **Low**: Non-crypto IDs
`uid()` uses `Math.random()`. That's fine for local-only IDs, but once IDs become Firestore document keys, use `Crypto.randomUUID()` (`expo-crypto`).

### 🟢 F-14 **Low**: Timezone and travel edge cases
`dayKey` uses **device-local** dates, which is right for a user-perceived streak, and DST is handled via `setDate`. But crossing the dateline can **skip or duplicate** a day, and dates are stored as bare `YYYY-MM-DD` with no timezone.
**Fix:** store `activityDays` alongside the IANA tz (`Intl.DateTimeFormat().resolvedOptions().timeZone`). Give a 1-day grace "streak freeze". Use `Intl.DateTimeFormat` for all display, which also covers i18n.

### 🟢 F-15 **Low**: Silent reminder permission denial
If notification permission is denied, the toggle just snaps back off (`me.tsx:166`). Show an explanation and a "Open Settings" button (`Linking.openSettings()`).

### 🟢 F-16 **Low**: Generic bundle identifiers
`com.pathways.app` is likely taken or unowned. Use a reverse-DNS name you control **before the first store build**, because it can't change afterwards.

### ℹ️ F-17 Info: Web build has no security headers or SEO metadata
There's no CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy`, and no description, Open Graph tags, `robots.txt` or `sitemap.xml`. These are set at the host (EAS Hosting / Vercel / Firebase Hosting); see the Roadmap.

---

## 3. Checklist coverage (every requested item)

| Item | Status | Severity | Notes / fix |
|---|---|---|---|
| Frontend | Done | — | 9 screens + modals, themes, tested in browser |
| Backend | Gap | High | Only client SDK + Firestore. Add Cloud Functions for deletion, feedback, rate limits, webhooks (Roadmap P1) |
| Database | Gap | High | Single-document model (F-6). Normalise; rules (F-2) |
| CI/CD | Gap | High | None. EAS Workflows + GitHub Actions (Roadmap P2) |
| Authentication | Partial | High | Email/password works when configured; F-7 |
| Auth at every endpoint | Gap | Critical | No server endpoints; **Firestore rules are the auth layer** and aren't deployed or tested (F-2). Every future Function must verify the ID token + App Check |
| User A can't read User B's data (ID in URL) | Partial | Critical | Routes carry only local IDs (`goal/edit?id=`) resolved against the user's own store, so **no IDOR in the app today**. Cloud: rules must enforce `request.auth.uid == uid`, with emulator tests. **But F-1 leaks A→B via sync** |
| Row-level security | N/A → rules | Critical | No SQL. Firestore rules are the RLS equivalent (F-2) |
| Parameterized SQL | N/A | — | No SQL anywhere; Firestore SDK has no query-string injection surface |
| Server-side input validation | Gap | High | Rules must validate shape and size (F-2, F-5). The client caps some fields (`maxLength` on name 30, journal 2000, goal 60) but that isn't a control |
| Escape output / XSS | Done | — | React Native `<Text>` never interprets HTML; no HTML sinks found. Keep it that way; add the CSP header for web (F-17) |
| CSRF protection | N/A | — | No cookie auth. Firebase uses bearer ID tokens in headers, so CSRF doesn't apply. Revisit if cookie sessions are added for a web dashboard |
| Cookies | N/A (web: consent needed if analytics added) | Low | App sets no cookies. Firebase web auth uses IndexedDB. A consent banner is needed on web once analytics or marketing pixels are added |
| Sessions expire / revoke | Gap | Medium | Firebase ID tokens expire hourly and refresh indefinitely. Add revoke-all (F-7) and inactivity sign-out for shared devices |
| Password reset works | Gap | High | Not implemented (F-7) |
| SMTP & email verification | Gap | High | Not implemented (F-7) |
| 2FA & bot security | Gap | Medium | Not implemented (F-7, App Check in F-2) |
| Rate limiting | Gap | Critical | None (F-2). App Check + Functions + per-install quotas |
| Paywall | Not started | — | Roadmap P3 (RevenueCat). Entitlements must be checked server-side, never trusted from the client |
| Verify webhook signatures | N/A today | High later | No webhooks yet. RevenueCat / Stripe webhooks must verify signatures + be idempotent (Roadmap P3) |
| File uploads (type/size) | N/A | — | No uploads. If avatars are added: Storage rules on `contentType` and `size < 2MB`, re-encode server-side |
| Idempotency | Gap | Medium | F-8 |
| Handling states & duplicate actions | Partial | Medium | Loading / empty states exist; no busy guards (F-8); no offline / sync-error UI |
| Pagination | Partial | Medium | UI shows 20 journal entries but loads everything; the cloud doc is unbounded (F-6) |
| API key safety | Done (with caveat) | Medium | No secrets in repo or history. Firebase web keys are **public by design**; protection = rules + App Check + **API key restrictions** in GCP (restrict to iOS bundle / Android SHA / web referrer). Never put server keys in `EXPO_PUBLIC_*` |
| Dependency auditing | Done (manual) | Medium | §1.2. Automate: `npm audit --omit=dev` + Dependabot/Renovate in CI |
| Alerting & error handling | Gap | High | F-12. Plus Firebase budget alerts, Sentry alert rules |
| Spend caps & billing alerts | Gap | High | GCP budgets at 50/90/100%, Pub/Sub budget → Function that disables billing at cap; Firestore quota monitoring |
| Database backups | Gap | High | Enable Firestore **PITR** (7 days) + scheduled daily exports to a separate bucket with lifecycle rules; test restore quarterly |
| Staging environment | Gap | High | Separate Firebase project + EAS environment / channel `staging` (Roadmap P2) |
| Analytics | Partial | Medium | Events exist but can't compute DAU (F-10) |
| Privacy policy & ToS | Gap | High | Required by both stores and GDPR / COPPA. Link from onboarding, Me, store listings |
| Users can delete account & data | Partial | High | Local wipe works; cloud / account deletion missing (F-3, F-4) |
| Accessibility | Mostly done | Low | 68 a11y props across 31 Pressables; roles and labels on tabs, radios, checkboxes; reduce-motion respected. Gaps: no dynamic-type cap testing, no screen-reader pass on device, colour-contrast check for light themes' muted text |
| i18n & UTF-8 names | Partial | Low | Unicode names are accepted (no ASCII filter, `maxLength` 30). All strings are hard-coded English, month and day names hand-rolled. Adopt `expo-localization` + i18n lib + `Intl` |
| Timezones | Partial | Low | F-14 |
| Optimize images & assets | Gap | Medium | §1.3 fonts. Icons are SVG (good). Compress app icons and splash |
| Caching | Partial | Low | Local-first = everything cached. Web: immutable hashed assets → set `Cache-Control: max-age=31536000, immutable` at host; `index.html` no-cache. Firestore offline persistence on |
| Page speed | Gap | Medium | §1.3; budget ≤ 200 KB gz initial JS for web |
| Sitemap / SEO / AEO | Gap | Low | SPA with no meta. Do it via a separate static marketing site (Roadmap P4) |
| Unit / integration / E2E / regression / smoke / performance tests | Gap | High | None. Roadmap P2 test pyramid |
| Prompt injection testing / evals | N/A today | — | No LLM features. If an AI coach is added: system-prompt isolation, never put user journal text in tool-calling contexts with privileges, output filtering for minors, a red-team eval set (Roadmap P5) |
| Status page | Gap | Low | Mostly offline app; still useful for sync / auth. Instatus or Better Stack; link from Me → Help |

---

## 4. What's already solid
- Local-first design: the attack surface is near zero until cloud is enabled.
- No secrets in source or history; `.env` is ignored.
- Minimal personal data: first name and age range, no last name, photos, location or contacts.
- No HTML rendering, so there's no XSS surface. No WebViews, no deep-link handlers taking params into privileged actions.
- Under-13 path exists; no ads or tracking SDKs; journal marked private; one-tap local wipe.
- Typecheck and expo-doctor are clean.
