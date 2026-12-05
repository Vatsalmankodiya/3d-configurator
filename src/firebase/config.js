import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBFuuV5JIktmPKKTj1ztD-lqATxUvXRE-M",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "d-configer.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "d-configer",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "d-configer.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "421782878372",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:421782878372:web:9a4e666d01874909ad8e31",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-1ZBQVTGC6J",
};

export const isFirebaseConfigured = () => {
  const key = firebaseConfig.apiKey;
  return Boolean(key && key !== "your_api_key_here");
};

// Initialize Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;
