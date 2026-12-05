# Dynamic Firebase Setup Guide

This project is directly connected to **Firebase Authentication** and **Cloud Firestore**. There are **no static users or hardcoded credentials**.

---

## 1. Firebase Console Configuration

1. Go to [Firebase Console](https://console.firebase.google.com/) and create or select a project.
2. In the left navigation, click **Authentication**:
   - Go to the **Sign-in method** tab.
   - Click **Email/Password** and toggle it to **Enabled**.
3. In the left navigation, click **Firestore Database**:
   - Click **Create Database**.
   - Start in **Production mode** (or test mode for quick setup).
   - In the **Rules** tab, you can paste the rules from [`firestore.rules`](./firestore.rules).

---

## 2. Environment Variables (.env.local)

Create a file named `.env.local` in the project root:

```ini
VITE_FIREBASE_API_KEY=your_actual_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

All values can be found in Firebase Console $\rightarrow$ **Project Settings** $\rightarrow$ **General** $\rightarrow$ **Your apps (Web)**.

---

## 3. How the Dynamic Role System Works

### User Registration
When a user registers at `/register`:
1. `createUserWithEmailAndPassword(auth, email, password)` creates the user in Firebase Auth.
2. `setDoc(doc(db, "users", user.uid), { uid, name, email, role, createdAt })` dynamically writes the user's role to Firestore under `users/{userId}`.
3. The app redirects to `/store` if `role == "user"` or `/admin` if `role == "admin"`.

### User Login
When a user logs in at `/login`:
1. `signInWithEmailAndPassword(auth, email, password)` validates credentials against Firebase Auth.
2. The user document is queried from Firestore: `getDoc(doc(db, "users", uid))`.
3. The role is extracted (`data.role`).
4. **Dynamic Redirect:**
   - If `role === "admin"` $\rightarrow$ Navigates to `/admin`
   - If `role === "user"` $\rightarrow$ Navigates to `/store`
5. **Route Protection:**
   - Normal users trying to visit `/admin` are intercepted by `<ProtectedRoute allowedRoles={['admin']}>` and redirected to `/store`.
