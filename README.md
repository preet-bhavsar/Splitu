# Splittu / Splitu

Cross-platform bill splitting and shared expense management suite powered exclusively by **Google Firebase** (`Firebase Authentication`, `Cloud Firestore`, `Firebase Storage`, `Firebase Cloud Functions v2`, and real-time `onSnapshot` listeners).

## Repository Structure

- **Root (`p:\Splittu\`):** React Native + Expo SDK 58 mobile application (`TypeScript`, `Expo Router`, `NativeWind`, `Zustand`, `TanStack Query`, `Firebase`).
- **`web/` (`p:\Splittu\web\`):** React + Vite + TypeScript + Tailwind CSS web application deployed on Vercel.
- **`web/functions/`:** Firebase Cloud Functions v2 (TypeScript) enforcing atomic financial invariants and secure SHA-256 invitation tokens for both web and mobile.
- **`web/firestore.rules`, `web/firestore.indexes.json`, `web/storage.rules`, `web/firebase.json`:** Single shared Firebase backend configuration.

## Quick Start — Splitu Website (from `P:\Splittu`)

```powershell
npm install --legacy-peer-deps
npm run install:web
npm run dev
```

This starts the **React + Vite + TypeScript + Tailwind + Firebase** website (`web/`) at **http://localhost:5173/**.

Other useful root commands:
- `npm run build:web` — TypeScript check + Vite production build (`web/dist/`)
- `npm run test:web` — Integer-paise financial engine & UPI unit tests (`web/`)
- `npm run build:functions` — Compile Firebase Cloud Functions v2 (`web/functions/`)
- `npm start` — Start the **Expo / React Native mobile app**

## Mobile App Setup (Expo)

1. Copy `.env.example` to `.env.local` and fill in your public `EXPO_PUBLIC_FIREBASE_*` keys.
2. Verify financial engine & TypeScript:
   ```bash
   npm run test:money
   npm run typecheck
   ```
3. Run locally:
   ```bash
   npx expo start --go --clear
   ```

## Web App & Firebase Backend Setup

See [web/README.md](./web/README.md) for deploying Cloud Firestore rules, Storage rules, Cloud Functions v2, and Vercel frontend hosting.
