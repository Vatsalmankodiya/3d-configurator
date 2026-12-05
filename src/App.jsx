import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "./components/Navbar";
import { CartDrawer } from "./components/CartDrawer";
import { ProtectedRoute } from "./components/ProtectedRoute";

import { Store } from "./pages/Store";
import { ProductDetail } from "./pages/ProductDetail";
import { Checkout } from "./pages/Checkout";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminProducts } from "./pages/AdminProducts";
import { AdminProductUpload } from "./pages/AdminProductUpload";
import { AdminOrders } from "./pages/AdminOrders";
import { AdminUsers } from "./pages/AdminUsers";
import { Unauthorized } from "./pages/Unauthorized";

export function App() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-neutral-900 selection:bg-[#0d3422] selection:text-white">
      <Navbar />
      <CartDrawer />

      <main className="flex-1">
        <Routes>
          {/* Default entry redirects to the store */}
          <Route path="/" element={<Navigate to="/store" replace />} />

          {/* Normal User Flow Routes */}
          <Route path="/store" element={<Store />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <Checkout />
              </ProtectedRoute>
            }
          />

          {/* Authentication Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Role-Protected Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/products"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminProducts />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/upload-product"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminProductUpload />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/edit-product/:id"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminProductUpload />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/orders"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminOrders />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={["admin"]}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />

          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="*" element={<Navigate to="/store" replace />} />
        </Routes>
      </main>

      {/* Modern Minimal Footer */}
      <footer className="bg-[#0a2719] text-white/80 py-12 border-t border-emerald-950 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-white text-[#0d3422] flex items-center justify-center font-serif font-bold text-[10px]">
              V
            </div>
            <span className="font-serif tracking-wider font-semibold text-white">
              VERDANT ATELIER
            </span>
            <span className="text-white/40">• Minimalist Lifestyle Goods</span>
          </div>
          <div className="text-white/60 text-center sm:text-right">
            <span>Powered by React 18, Tailwind CSS &amp; Firebase</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
