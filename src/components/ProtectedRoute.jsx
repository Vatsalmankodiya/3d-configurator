import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * ProtectedRoute guards routes based on:
 * 1. Authentication status
 * 2. Role requirements ("user", "admin", or any authenticated user)
 */
export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { currentUser, userRole, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF8]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-900 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-xs tracking-wider text-neutral-500 font-medium uppercase">
            Verifying Authentication...
          </p>
        </div>
      </div>
    );
  }

  // Not logged in -> send to login page
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // If specific roles required and user's role does not match
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    // If a normal user tries to access admin -> bounce to store
    if (userRole === "user") {
      return <Navigate to="/store" replace />;
    }
    // If an admin lands on a purely user-locked view
    if (userRole === "admin") {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};
