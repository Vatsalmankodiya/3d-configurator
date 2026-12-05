/**
 * Converts Firebase error codes into clean, clear, user-friendly messages.
 */
export const formatFirebaseError = (error) => {
  if (!error) return "An unexpected error occurred.";

  const code = error.code || "";
  const rawMsg = error.message || "";

  switch (code) {
    // Authentication Errors
    case "auth/invalid-credential":
      return "Incorrect email or password. Please verify your credentials and try again.";
    case "auth/user-not-found":
      return "No account found with this email address. Please register first.";
    case "auth/wrong-password":
      return "Incorrect password. Please try again.";
    case "auth/invalid-email":
      return "The email address you entered is not valid.";
    case "auth/email-already-in-use":
      return "An account with this email address already exists. Please sign in instead.";
    case "auth/weak-password":
      return "Password is too weak. Please use at least 6 characters with letters and numbers.";
    case "auth/too-many-requests":
      return "Too many unsuccessful attempts. Access is temporarily disabled to protect your account. Please wait a few minutes or reset your password.";
    case "auth/user-disabled":
      return "This account has been deactivated. Please contact support.";
    case "auth/network-request-failed":
      return "Network error. Please check your internet connection.";
    case "auth/operation-not-allowed":
      return "Email/Password sign-in is not enabled in Firebase Console. Please enable it under Firebase Authentication -> Sign-in method.";
    case "auth/api-key-not-valid.":
    case "auth/invalid-api-key":
      return "Your Firebase API Key is invalid or expired. Please check your .env.local configuration.";
    case "auth/popup-closed-by-user":
      return "Sign-in popup was closed before completing.";

    // Firestore Database Errors
    case "permission-denied":
      return "Database Permission Denied: Check your Firestore Security Rules in Firebase Console.";
    case "unavailable":
      return "Database currently unavailable. Please check your internet or Firebase status.";
    case "resource-exhausted":
      return "Firestore quota limit exceeded.";

    default:
      if (rawMsg.includes("API key not valid")) {
        return "Invalid Firebase API Key. Please provide valid Firebase credentials in .env.local.";
      }
      return rawMsg || "Authentication failed. Please try again.";
  }
};
