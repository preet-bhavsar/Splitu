# Splitu Web — Split bills, not friendships.

Modern, responsive bill-splitting and shared expense management web application powered by **React**, **Vite**, **TypeScript**, **Tailwind CSS**, **React Router**, **Zustand**, **TanStack Query**, **React Hook Form + Zod**, **Recharts**, **Lucide React**, and **Google Firebase** (`Auth`, `Cloud Firestore`, `Storage`, `Cloud Functions v2`, and real-time `onSnapshot` listeners).

> Lives cleanly inside `p:\Splittu\web\` without modifying the existing Expo mobile app at `p:\Splittu\`.

## Running Locally

```bash
cd web
npm install
npm run test:money   # Integer-paise split, balance & UPI unit tests
npm run build        # Strict TypeScript check + production Vite build
npm run dev          # Dev server at http://localhost:5173
```

## Firebase Backend Setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Enable:
   - **Authentication** → Email/Password provider.
   - **Cloud Firestore** (production mode, recommended region: `asia-south1`).
   - **Firebase Storage** (for optional receipt uploads, 5 MB limit).
   - **Blaze plan** (required to deploy Cloud Functions v2).
3. Register a Web App in Firebase Project Settings and copy the public config into `web/.env.local` (from `.env.example`):
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   VITE_FIREBASE_FUNCTIONS_REGION=asia-south1
   VITE_APP_URL=https://your-domain.vercel.app
   ```
   *(Never expose Firebase Admin service-account credentials in frontend code.)*
4. Install and deploy Firestore rules, indexes, Storage rules, and Cloud Functions:
   ```bash
   cd web/functions && npm install && npm run build && cd ..
   npx firebase-tools login
   npx firebase-tools use --add
   npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage,functions
   ```

## Deploying Frontend to Vercel

1. Push the repository to GitHub/GitLab and import `web/` as the **Root Directory** in Vercel.
2. Add all `VITE_FIREBASE_*` and `VITE_APP_URL` environment variables in **Vercel → Settings → Environment Variables**.
3. [vercel.json](./vercel.json) provides SPA fallback rewrites so direct links like `https://your-domain.vercel.app/invite/<token>` load cleanly.
4. Add your production Vercel domain under **Firebase Console → Authentication → Settings → Authorized domains**.
