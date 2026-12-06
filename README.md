# Student Tasks

Local setup for the SSE3308 task web app. Requires Node.js, npm and a JDK.

1. Install dependencies with `npm ci` and `npm ci --prefix functions`.
2. Run `npm run emulators` in a terminal to start Auth, Firestore, and Cloud Functions locally.
3. Run `npm run dev` in a second terminal and open the printed URL.
4. Run `npm run build` to compile the frontend.

The emulator dashboard is available at http://127.0.0.1:4000.
The CLI uses the local Firebase demo project `demo-student-tasks`.

The app defaults to the local Authentication emulator. Use a disposable email
and password to register, sign out, then sign in again. Refresh the page to
check that the browser restores the session.

After signing in, create a task, mark it complete, mark it pending, then delete it.
Use a separate browser profile for a second demo account. Each account's task list
updates from its own Firestore collection. All changes go through callable Cloud Functions.
With all three emulators running, execute `node task-smoke.mjs` to check task
operations, realtime reads, and account isolation using two disposable local accounts.

For a real Firebase project, copy `.env.example` to `.env.local`, enter your
Firebase web app configuration, and enable Email/Password sign-in in Firebase
Authentication. Rebuild after changing the configuration.
