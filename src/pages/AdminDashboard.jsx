import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  subscribeToProducts,
  subscribeToAllOrders,
  subscribeToAllUsers,
} from "../services/productService";
import { AdminHeader } from "../components/AdminHeader";
import {
  Shield,
  Package,
  Users,
  ShoppingBag,
  ArrowRight,
  PlusCircle,
} from "lucide-react";

export const AdminDashboard = () => {
  const { currentUser, userRole } = useAuth();
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let loaded = 0;
    const markReady = () => {
      loaded += 1;
      if (loaded >= 3) setLoading(false);
    };

    const unsubUsers = subscribeToAllUsers((list) => {
      setTotalUsers(list.length);
      markReady();
    }, markReady);

    const unsubProducts = subscribeToProducts((list) => {
      setTotalProducts(list.length);
      markReady();
    }, markReady);

    const unsubOrders = subscribeToAllOrders((list) => {
      setTotalOrders(list.length);
      markReady();
    }, markReady);

    return () => {
      unsubUsers();
      unsubProducts();
      unsubOrders();
    };
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title="Administrator Dashboard"
        subtitle="System overview fetched dynamically from Firebase Authentication and Cloud Firestore."
      />

      {/* Dynamic Overview Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
        <Link
          to="/admin/users"
          className="bg-white p-5 rounded-xl border border-neutral-200 hover:border-[#0d3422]/40 transition group"
        >
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs uppercase font-medium">Total Users</span>
            <Users size={18} className="text-[#0d3422]" />
          </div>
          <p className="text-2xl font-serif font-bold text-neutral-900">
            {loading ? "..." : totalUsers}
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1 group-hover:underline">
            View registered users <ArrowRight size={11} />
          </p>
        </Link>

        <Link
          to="/admin/products"
          className="bg-white p-5 rounded-xl border border-neutral-200 hover:border-[#0d3422]/40 transition group"
        >
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs uppercase font-medium">Total Products</span>
            <Package size={18} className="text-[#0d3422]" />
          </div>
          <p className="text-2xl font-serif font-bold text-neutral-900">
            {loading ? "..." : totalProducts}
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1 group-hover:underline">
            Manage catalog <ArrowRight size={11} />
          </p>
        </Link>

        <Link
          to="/admin/orders"
          className="bg-white p-5 rounded-xl border border-neutral-200 hover:border-[#0d3422]/40 transition group"
        >
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs uppercase font-medium">Total Orders</span>
            <ShoppingBag size={18} className="text-[#0d3422]" />
          </div>
          <p className="text-2xl font-serif font-bold text-neutral-900">
            {loading ? "..." : totalOrders}
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 flex items-center gap-1 group-hover:underline">
            View customer orders <ArrowRight size={11} />
          </p>
        </Link>

        <div className="bg-white p-5 rounded-xl border border-neutral-200">
          <div className="flex items-center justify-between text-neutral-500 mb-2">
            <span className="text-xs uppercase font-medium">Current Session</span>
            <Shield size={18} className="text-emerald-700" />
          </div>
          <p className="text-sm font-semibold text-neutral-800 truncate">{currentUser?.email}</p>
          <p className="text-[11px] text-emerald-700 mt-1 capitalize">Role: {userRole}</p>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
        <Link
          to="/admin/upload-product"
          className="bg-white p-6 rounded-xl border border-neutral-200 hover:border-[#0d3422]/50 hover:shadow-md transition flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#0d3422] flex items-center justify-center mb-3">
              <PlusCircle size={20} />
            </div>
            <h3 className="text-sm font-serif font-semibold text-[#0d3422]">
              Upload New Product
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              Add product details, multiple photos, a .glb 3D model, and part-wise textures on the dedicated upload page.
            </p>
          </div>
          <span className="mt-4 text-xs font-semibold text-[#0d3422] inline-flex items-center gap-1">
            Go to Upload Page <ArrowRight size={13} />
          </span>
        </Link>

        <Link
          to="/admin/products"
          className="bg-white p-6 rounded-xl border border-neutral-200 hover:border-[#0d3422]/50 hover:shadow-md transition flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#0d3422] flex items-center justify-center mb-3">
              <Package size={20} />
            </div>
            <h3 className="text-sm font-serif font-semibold text-[#0d3422]">
              Manage Products
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              Review all published catalog items, edit product details or part textures, and remove discontinued products.
            </p>
          </div>
          <span className="mt-4 text-xs font-semibold text-[#0d3422] inline-flex items-center gap-1">
            Open Product List <ArrowRight size={13} />
          </span>
        </Link>

        <Link
          to="/admin/orders"
          className="bg-white p-6 rounded-xl border border-neutral-200 hover:border-[#0d3422]/50 hover:shadow-md transition flex flex-col justify-between"
        >
          <div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#0d3422] flex items-center justify-center mb-3">
              <ShoppingBag size={20} />
            </div>
            <h3 className="text-sm font-serif font-semibold text-[#0d3422]">
              Track Orders
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
              Monitor incoming shopper orders, shipping details, and selected 3D customizations from Firestore.
            </p>
          </div>
          <span className="mt-4 text-xs font-semibold text-[#0d3422] inline-flex items-center gap-1">
            View Orders <ArrowRight size={13} />
          </span>
        </Link>
      </div>

      {/* Admin Architecture Overview (Original Card Preserved) */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 sm:p-8">
        <h3 className="text-base font-serif font-semibold text-[#0d3422] mb-3">
          Role-Based Access Architecture
        </h3>
        <p className="text-xs text-neutral-500 leading-relaxed mb-6">
          This dashboard is secured via the{" "}
          <code className="text-emerald-800 bg-neutral-100 px-1 py-0.5 rounded">
            {"<ProtectedRoute allowedRoles={['admin']}>"}
          </code>{" "}
          guard. A standard user with role{" "}
          <code className="text-emerald-800 bg-neutral-100 px-1 py-0.5 rounded">&quot;user&quot;</code>{" "}
          is blocked and automatically redirected to the normal shopper page.
        </p>

        <div className="border border-neutral-100 rounded-lg p-4 bg-neutral-50/50 space-y-2 text-xs text-neutral-600">
          <p className="font-semibold text-neutral-800">Firestore Schema:</p>
          <pre className="p-3 bg-neutral-900 text-neutral-200 rounded text-[11px] overflow-x-auto font-mono">
{`users/ (collection)
  └── {userId} (document)
       ├── uid: string
       ├── name: string
       ├── email: string
       ├── role: "user" | "admin"
       └── createdAt: timestamp`}
          </pre>
        </div>
      </div>
    </div>
  );
};
