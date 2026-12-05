import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import {
  ShoppingBag,
  LogOut,
  Shield,
  Menu,
  X,
} from "lucide-react";

export const Navbar = () => {
  const { currentUser, userRole, logout, isFirebaseConfigured } = useAuth();
  const { totalCount, setIsCartOpen } = useCart();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-100">
      {/* Top micro banner */}
      <div className="bg-[#0f3423] text-white text-[11px] font-medium tracking-widest text-center py-1.5 uppercase px-4 flex items-center justify-between">
        <span className="hidden sm:inline opacity-70">Curated Minimalist Goods</span>
        <span className="mx-auto sm:mx-0">Complimentary standard delivery on all domestic orders</span>
        <span
          className={`hidden sm:inline text-[10px] px-2 py-0.5 rounded font-mono ${
            isFirebaseConfigured
              ? "bg-emerald-800 text-emerald-100"
              : "bg-amber-800 text-amber-100"
          }`}
        >
          {isFirebaseConfigured ? "Firebase Auth & Firestore" : "Firebase Keys Not Set"}
        </span>
      </div>

      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="w-8 h-8 rounded-full bg-[#0d3422] flex items-center justify-center text-white font-serif font-bold text-lg shadow-sm transition-transform group-hover:scale-105">
            V
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-serif font-semibold tracking-tight text-[#0d3422]">
              VERDANT
            </span>
            <span className="text-[9px] uppercase tracking-[0.25em] text-neutral-400 font-sans -mt-1">
              Atelier
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <div className="hidden md:flex items-center space-x-8 text-sm font-medium text-neutral-600">
          <Link
            to="/store"
            className="hover:text-[#0d3422] transition-colors py-1 hover:border-b-2 hover:border-[#0d3422]"
          >
            Collection
          </Link>
          <a
            href="#about"
            onClick={() => {
              if (window.location.pathname !== "/store") {
                navigate("/store#about");
              }
            }}
            className="hover:text-[#0d3422] transition-colors py-1"
          >
            Philosophy
          </a>

          {/* User role badge directly from Firestore */}
          {currentUser && (
            <span
              className={`text-xs px-2.5 py-1 rounded-full font-medium inline-flex items-center gap-1.5 ${
                userRole === "admin"
                  ? "bg-amber-100 text-amber-900 border border-amber-200"
                  : "bg-emerald-50 text-emerald-900 border border-emerald-200"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  userRole === "admin" ? "bg-amber-600" : "bg-[#0d3422]"
                }`}
              />
              Firestore Role: <strong className="capitalize">{userRole || "user"}</strong>
            </span>
          )}
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center space-x-3 sm:space-x-4">
          {currentUser ? (
            <div className="flex items-center space-x-2 sm:space-x-3">
              {/* If Admin, show link to Admin Dashboard */}
              {userRole === "admin" && (
                <Link
                  to="/admin"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0d3422] hover:bg-[#15462e] rounded-md transition shadow-sm"
                >
                  <Shield size={14} />
                  Admin Panel
                </Link>
              )}

              {/* User profile greeting */}
              <div className="hidden lg:flex flex-col text-right">
                <span className="text-xs font-semibold text-neutral-800">
                  {currentUser.displayName || currentUser.email?.split("@")[0]}
                </span>
                <span className="text-[10px] text-neutral-400 capitalize">
                  {userRole || "User"}
                </span>
              </div>

              {/* Logout Button */}
              <button
                onClick={handleLogout}
                title="Log out"
                className="p-2 text-neutral-500 hover:text-red-700 hover:bg-neutral-50 rounded-full transition"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <Link
                to="/login"
                className="text-xs sm:text-sm font-medium text-neutral-700 hover:text-[#0d3422] px-3 py-1.5 transition"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="text-xs sm:text-sm font-medium bg-[#0d3422] text-white px-3.5 py-1.5 rounded-md hover:bg-[#15462e] transition shadow-sm"
              >
                Join
              </Link>
            </div>
          )}

          {/* Cart Trigger */}
          <button
            onClick={() => setIsCartOpen(true)}
            className="relative p-2.5 bg-neutral-50 hover:bg-neutral-100 text-[#0d3422] rounded-full transition"
            aria-label="Shopping Cart"
          >
            <ShoppingBag size={20} />
            {totalCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-[#0d3422] text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                {totalCount}
              </span>
            )}
          </button>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 text-neutral-600 hover:text-neutral-900"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-neutral-100 bg-white px-4 pt-3 pb-6 space-y-3">
          <Link
            to="/store"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-neutral-700 hover:text-[#0d3422]"
          >
            Store Catalog
          </Link>

          {currentUser && userRole === "admin" && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 py-2 text-base font-medium text-amber-700"
            >
              <Shield size={18} /> Admin Dashboard
            </Link>
          )}

          {currentUser ? (
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-neutral-800">
                  {currentUser.displayName || currentUser.email}
                </p>
                <p className="text-xs text-neutral-400 capitalize">
                  Firestore Role: {userRole || "user"}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="text-xs text-red-600 font-semibold px-2 py-1 border border-red-200 rounded"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-neutral-100 grid grid-cols-2 gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2 text-sm font-medium text-neutral-700 border border-neutral-200 rounded"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center py-2 text-sm font-medium text-white bg-[#0d3422] rounded"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
