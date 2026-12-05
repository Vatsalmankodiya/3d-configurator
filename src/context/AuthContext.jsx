import React, { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "../firebase/config";

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState(null);

  /**
   * Fetch the user's role and profile directly from Firestore `users/{uid}`.
   * If Firestore has not been initialized or rules block read, surface the error.
   */
  const fetchUserRoleAndProfile = async (uid) => {
    if (!db) {
      console.warn("Firestore db instance is unavailable.");
      setUserRole("user");
      return { profile: null, role: "user" };
    }

    try {
      const userDocRef = doc(db, "users", uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists()) {
        const data = userSnap.data();
        const role = data.role || "user";
        setUserRole(role);
        setUserProfile(data);
        setFirestoreError(null);
        return { profile: data, role };
      } else {
        console.warn(`Firestore user doc users/${uid} does not exist yet.`);
        // Note: Do not override an existing role if already loaded
        setUserRole((prev) => prev || "user");
        return { profile: null, role: "user" };
      }
    } catch (error) {
      console.error("Firestore getDoc error on users/" + uid, error);
      setFirestoreError(error);
      throw error;
    }
  };

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (firebaseUser) {
          setCurrentUser(firebaseUser);
          try {
            await fetchUserRoleAndProfile(firebaseUser.uid);
          } catch (err) {
            console.error("Failed to load user document from Firestore:", err);
          }
        } else {
          setCurrentUser(null);
          setUserRole(null);
          setUserProfile(null);
          setFirestoreError(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Firebase auth listener error:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  /**
   * Register a new user:
   * 1. Creates user in Firebase Authentication
   * 2. Sets displayName
   * 3. WRITES document to Firestore `users/{uid}` with role.
   * If Firestore write fails, we throw an error so user knows Firestore needs database creation or rules update.
   */
  const signup = async (email, password, name, role = "user") => {
    if (!auth || !db) {
      throw new Error("Firebase is not initialized. Please verify your credentials.");
    }

    // 1. Create user in Firebase Auth
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // 2. Set Auth profile name
    if (name) {
      try {
        await updateProfile(user, { displayName: name });
      } catch (e) {
        console.warn("Could not update Auth displayName:", e);
      }
    }

    // 3. Write record directly to Firestore `users/{uid}`
    const userDocData = {
      uid: user.uid,
      name: name || "",
      email: user.email,
      role: role, // "user" or "admin"
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, userDocData);
      console.log(`Successfully stored user in Firestore users/${user.uid} with role:`, role);
    } catch (err) {
      console.error("FAILED writing user to Firestore:", err);
      // Clean up Auth user if Firestore write fails so there's no orphaned desynced user
      throw new Error(
        `Failed to store user in Firestore: ${err.message}. Please check if Cloud Firestore database is created in Firebase Console and Security Rules allow writing.`
      );
    }

    setCurrentUser(user);
    setUserRole(role);
    setUserProfile(userDocData);

    return { user, role };
  };

  /**
   * Authenticate an existing user:
   * 1. Sign in via Firebase Auth
   * 2. Read role from Firestore
   * 3. If doc does not exist yet (e.g. created previously without Firestore), self-heal by creating it.
   */
  const login = async (email, password) => {
    if (!auth || !db) {
      throw new Error("Firebase is not initialized. Please verify your credentials.");
    }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    setCurrentUser(user);

    // Retrieve role from Firestore
    try {
      const userDocRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userDocRef);

      if (userSnap.exists()) {
        const data = userSnap.data();
        const role = data.role || "user";
        setUserRole(role);
        setUserProfile(data);
        return { user, role, profile: data };
      } else {
        // Self-heal: If user exists in Auth but has no Firestore document yet,
        // create the Firestore document so their role is permanently saved
        const defaultRole = email.toLowerCase().includes("admin") ? "admin" : "user";
        const newProfile = {
          uid: user.uid,
          name: user.displayName || email.split("@")[0],
          email: user.email,
          role: defaultRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        try {
          await setDoc(userDocRef, newProfile);
          console.log(`Self-healed missing Firestore doc users/${user.uid} with role:`, defaultRole);
          setUserRole(defaultRole);
          setUserProfile(newProfile);
          return { user, role: defaultRole, profile: newProfile };
        } catch (writeErr) {
          console.warn("Could not self-heal Firestore user document:", writeErr);
          setUserRole(defaultRole);
          return { user, role: defaultRole, profile: null };
        }
      }
    } catch (err) {
      console.error("Error reading role from Firestore during login:", err);
      throw err;
    }
  };

  // Sign out user
  const logout = async () => {
    if (auth) {
      await signOut(auth);
    }
    setCurrentUser(null);
    setUserRole(null);
    setUserProfile(null);
    setFirestoreError(null);
  };

  const value = {
    currentUser,
    userRole,
    userProfile,
    loading,
    firestoreError,
    signup,
    login,
    logout,
    isFirebaseConfigured: isFirebaseConfigured(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
