import React from "react";
import { Link, NavLink } from "react-router-dom";
import {
  Shield,
  ExternalLink,
  LayoutDashboard,
  Package,
  PlusCircle,
  ShoppingBag,
  Users,
  Palette,
  Layers,
} from "lucide-react";

const NAV_ITEMS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/upload-product", label: "Upload Product", icon: PlusCircle },
  { to: "/admin/textures", label: "Add Texture", icon: Layers },
  { to: "/admin/colors", label: "Add Color", icon: Palette },
  { to: "/admin/orders", label: "Orders", icon: ShoppingBag },
];

export const AdminHeader = ({
  title = "Administrator Dashboard",
  subtitle = "Role validation successful. You have access to administrative management operations.",
}) => {
  return (
    <div className="mb-8 space-y-5">
      {/* Dark Green Header Banner */}
      <div className="bg-[#0d3422] text-white p-8 rounded-2xl relative overflow-hidden shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-emerald-300 font-semibold mb-2">
              <Shield size={16} /> Restricted Admin Environment
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-neutral-300 mt-1 max-w-xl">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <Link
              to="/admin/upload-product"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold uppercase tracking-wider transition shadow"
            >
              <PlusCircle size={14} /> Add Product
            </Link>
            <Link
              to="/store"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white text-[#0d3422] hover:bg-neutral-100 rounded-lg text-xs font-semibold uppercase tracking-wider transition shadow"
            >
              Switch to Shopper View <ExternalLink size={14} />
            </Link>
          </div>
        </div>
      </div>

      {/* Clean Admin Sub-Navigation Bar */}
      <nav
        aria-label="Admin sections"
        className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-neutral-200"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `inline-flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-xs font-semibold whitespace-nowrap transition border-b-2 -mb-[1px] ${
                  isActive
                    ? "border-[#0d3422] text-[#0d3422] bg-white"
                    : "border-transparent text-neutral-500 hover:text-[#0d3422] hover:bg-white/60"
                }`
              }
            >
              <Icon size={15} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
