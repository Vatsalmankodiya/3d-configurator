import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Lock, Mail, User, ArrowRight, AlertCircle, Shield, AlertTriangle } from "lucide-react";
import { formatFirebaseError } from "../utils/errorMessages";

export const Register = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState("user"); // "user" or "admin" stored dynamically in Firestore
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { signup, isFirebaseConfigured } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please provide your name.");
      return;
    }

    if (!email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Dynamic registration in Firebase Auth and profile creation in Firestore
      const { role: registeredRole } = await signup(email.trim(), password, name.trim(), role);

      // Redirect dynamically based on the stored Firestore role
      if (registeredRole === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/store", { replace: true });
      }
    } catch (err) {
      console.error("Firebase Registration Error:", err);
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
            Create an Account
          </h2>
          <p className="mt-2 text-xs text-neutral-500">
            Registered and stored dynamically in Firebase Auth &amp; Firestore
          </p>
        </div>

        {/* Configuration Notice */}
        {!isFirebaseConfigured && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-amber-900">
              <AlertTriangle size={16} className="text-amber-700 flex-shrink-0" />
              <span>Firebase Credentials Required</span>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Create a <code>.env.local</code> file in your project root with your Firebase credentials to enable live user creation.
            </p>
          </div>
        )}

        {/* Detailed Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-800 shadow-sm animate-fadeIn">
            <AlertCircle size={18} className="mt-0.5 flex-shrink-0 text-red-600" />
            <div className="space-y-1">
              <p className="font-semibold text-red-900">Registration Issue</p>
              <p className="text-red-700 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <User size={16} />
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Jane Doe"
                className="block w-full pl-10 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422] focus:border-transparent transition"
              />
            </div>
          </div>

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
                placeholder="jane@example.com"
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
                placeholder="At least 6 characters"
                className="block w-full pl-10 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422] focus:border-transparent transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Confirm Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                <Lock size={16} />
              </div>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Re-enter password"
                className="block w-full pl-10 pr-3 py-2.5 text-sm border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422] focus:border-transparent transition"
              />
            </div>
          </div>

          {/* Role selector to be stored in Firestore */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Assign Role (Stored in Firestore <code className="lowercase">users/{'{userId}'}</code>)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole("user")}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border text-center transition ${
                  role === "user"
                    ? "bg-[#0d3422] text-white border-[#0d3422]"
                    : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                Normal User
              </button>
              <button
                type="button"
                onClick={() => setRole("admin")}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border text-center transition flex items-center justify-center gap-1 ${
                  role === "admin"
                    ? "bg-amber-700 text-white border-amber-700"
                    : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                <Shield size={12} /> Admin
              </button>
            </div>
            <p className="text-[11px] text-neutral-400 mt-1.5">
              When created, this role is stored dynamically into Firestore to govern role-based access.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-4 flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-[#0d3422] hover:bg-[#15462e] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0d3422] transition disabled:opacity-50"
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Registering in Firebase...
              </span>
            ) : (
              <>
                Register Account <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="text-center text-xs text-neutral-500 pt-2 border-t border-neutral-100">
          Already registered?{" "}
          <Link to="/login" className="font-semibold text-[#0d3422] hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
};
