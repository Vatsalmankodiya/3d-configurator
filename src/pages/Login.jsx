import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Lock, Mail, ArrowRight, AlertCircle, AlertTriangle } from "lucide-react";
import { formatFirebaseError } from "../utils/errorMessages";

export const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password.trim()) {
      setError("Please fill in both email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Dynamic authentication via Firebase Auth and role lookup in Firestore
      const { role } = await login(email.trim(), password);

      // Redirect dynamically based on role stored in Firestore
      if (from) {
        navigate(from, { replace: true });
      } else if (role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/store", { replace: true });
      }
    } catch (err) {
      console.error("Firebase Login Error:", err);
      // Clean, professional user-facing error message
      setError(formatFirebaseError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-2xl border border-neutral-200/80 shadow-xl shadow-neutral-100">
        <div className="text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#0d3422] flex items-center justify-center text-white font-serif text-2xl font-bold shadow">
            V
          </div>
          <h2 className="mt-4 text-2xl font-serif font-bold text-neutral-900 tracking-tight">
            Sign In to Verdant
          </h2>
          <p className="mt-2 text-xs text-neutral-500">
            Powered dynamically by Firebase Authentication &amp; Firestore
          </p>
        </div>

        {/* Configuration Notice if API keys are not supplied */}
        {!isFirebaseConfigured && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle size={16} className="text-amber-700 flex-shrink-0" />
              <span>Firebase Keys Not Configured</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Create a <code>.env.local</code> file in your project root with your Firebase credentials to enable live sign-in. See <code>FIREBASE_SETUP.md</code> for instructions.
            </p>
          </div>
        )}

        {/* Detailed Friendly Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-800 shadow-sm animate-fadeIn">
            <AlertCircle size={18} className="mt-0.5 flex-shrink-0 text-red-600" />
            <div className="space-y-1">
              <p className="font-semibold text-red-900">Authentication Failed</p>
              <p className="text-red-700 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <Mail size={16} />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError("");
                }}
                placeholder="user@example.com"
                className="block w-full pl-10 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422] focus:border-transparent transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <Lock size={16} />
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="••••••••"
                className="block w-full pl-10 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422] focus:border-transparent transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-[#0d3422] hover:bg-[#15462e] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0d3422] transition disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Authenticating with Firebase...
              </span>
            ) : (
              <>
                Sign In <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-neutral-500 pt-2 border-t border-neutral-100">
          New to Verdant?{" "}
          <Link to="/register" className="font-semibold text-[#0d3422] hover:underline">
            Register a dynamic account
          </Link>
        </div>
      </div>
    </div>
  );
};
