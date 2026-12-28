# Mobile Web Deployment to Firebase Hosting

## Goal
Prepare and deploy `expense-expert-mobile` as the web app replacing the default Firebase Hosting site (`https://expense-expert-d155a.web.app`), including:
1. Web `DateField` fix using native `<input type="date">`
2. Responsive centered desktop shell (`maxWidth: 520`) for wide screens while preserving full-bleed mobile layout
3. Web Google Sign-In via Firebase `signInWithPopup`
4. PWA manifest, generated PNG icons, and `public/index.html` template for Add to Home Screen
5. Firebase Hosting configuration (`firebase.json`, `.firebaserc`, npm scripts) + updated GitHub Actions workflow on push to `main`
6. Full build, verification, and live deployment to `https://expense-expert-d155a.web.app`

## Files Touched
- `expense-expert-mobile/src/components/DateField.tsx` — native `<input type="date">` on web
- `expense-expert-mobile/src/app/_layout.tsx` — centered `maxWidth: 520` web shell
- `expense-expert-mobile/src/components/BottomSheetModal.tsx` — `maxWidth: 520` alignment on web
- `expense-expert-mobile/src/services/authService.ts` — `signInWithGooglePopup()` + popup error messages
- `expense-expert-mobile/src/context/AuthContext.tsx` — `signInWithGoogleWeb` context method
- `expense-expert-mobile/src/app/(auth)/login.tsx` — use `signInWithGoogleWeb` on web
- `expense-expert-mobile/public/icons/{icon-192.png,icon-512.png,apple-touch-icon.png}` — generated PWA icons
- `expense-expert-mobile/public/manifest.json` — PWA manifest
- `expense-expert-mobile/public/index.html` — Expo web template with PWA meta/links
- `expense-expert-mobile/app.json` — web metadata (`name`, `shortName`, `description`, `themeColor`, `backgroundColor`)
- `expense-expert-mobile/.firebaserc` & `expense-expert-mobile/firebase.json` — Firebase Hosting config for `expense-expert-d155a`
- `expense-expert-mobile/.gitignore` — ignore `.firebase/`
- `expense-expert-mobile/package.json` — `build:web` and `deploy:web` scripts
- `.github/workflows/firebase-hosting-merge.yml` — Node 22 build & deploy for `expense-expert-mobile`

## Verification & Deployment
1. `npm run typecheck` and `npm test` in `expense-expert-mobile/`
2. `npm run build:web` and inspect `dist/index.html`, `dist/manifest.json`, and `dist/icons/`
3. `firebase deploy --only hosting` from `expense-expert-mobile/`
4. Verify live URLs on `https://expense-expert-d155a.web.app` (root, `/manifest.json`, `/icons/icon-192.png`, and `/expenses` SPA rewrite)
