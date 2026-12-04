# Pathways

A youth success app: daily sparks, goals you can see, guided pathways and a private journal. Built with Expo (SDK 58), React Native and expo-router. It is **local-first**: everything works offline and saves on the device. Add Firebase keys to turn on cloud backup, anonymous feedback and metrics.

Design: Figma file **Pathways**, page **"Pathways v2 — Redesign"**. It holds the components, nine screens, and the theme system (4 accents × dark/light). Colour hex values in `src/theme/tokens.ts` match the Figma variables.

## Run it

```bash
npm install
npx expo start          # press w for web, or scan the QR code with Expo Go
npx tsc --noEmit        # typecheck
```

## What's inside

| Brief feature | Where |
| --- | --- |
| Daily Spark (quotes, affirmations, advice; swipe, like, save, share) | `src/app/(tabs)/index.tsx`, `src/components/SparkDeck.tsx` |
| Goal Tracker (types, target dates, milestones, progress rings) | `src/app/(tabs)/goals.tsx`, `src/app/goal/edit.tsx` |
| Success Pathway, Confidence Builder (6 steps, XP, levels) | `src/app/(tabs)/path.tsx`, `src/data/content.ts` |
| Journaling with mood tags, topic tags and prompts | `src/app/(tabs)/journal.tsx` |
| Feedback form (type, rating, message; anonymous) | `src/app/feedback.tsx` |
| Badges, streaks, celebrations | `src/data/store.tsx`, `src/app/celebrate.tsx` |
| Themes: Forest, Ocean, Sunset, Lavender × Dark / Light / Auto | `src/theme/`, Me tab |
| Daily reminder | `src/lib/reminders.ts`, Me tab |
| Privacy: export and delete all data, under-13 gate | `src/app/privacy.tsx`, `src/app/onboarding.tsx` |

Data models (User, Goal, Journal, JournalEntry, PathwayProgress) are in `src/data/types.ts`. All app state lives in a single store (`src/data/store.tsx`), persisted to AsyncStorage under the key `pathways:v1`.

## Turning on Firebase

1. Create a Firebase project. Add a **Web app** and enable **Authentication → Email/Password** and **Firestore**.
2. Copy `.env.example` to `.env`, fill in the values, and restart `npx expo start`.
3. Firestore rules to start from:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
    match /feedback/{id} { allow create: if true; }
    match /events/{id}   { allow create: if true; }
  }
}
```

Collections:
- `users/{uid}`: the backup of a signed-in user's state.
- `feedback`: anonymous submissions.
- `events`: metrics for DAU, goals created vs completed, and engagement.

Without keys, every cloud call is a no-op. Feedback is then kept on the device.

## Privacy (GDPR / COPPA)

- The app collects only a first name and an age range. Under-13s are stopped at onboarding, because there is no parental-consent flow.
- No ads and no tracking SDKs. Metrics are anonymous event counts.
- Journal entries never leave the device unless the user signs in to back up.
- Users can export all their data or delete it from Me → Privacy & my data.

## Not done yet

- **Push reminders on a phone** need a development build (`npx expo run:android` / `run:ios` or EAS). Expo Go and web don't schedule them.
- **Google / Apple sign-in** needs native OAuth config. Only email + password is wired up.
- More pathways ("Career Explorer" and others) are shown as "Coming soon". Add them to `src/data/content.ts`.
