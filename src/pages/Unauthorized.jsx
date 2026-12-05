import React from "react";
import { Link } from "react-router-dom";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export const Unauthorized = () => {
  return (
    <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white p-8 rounded-2xl border border-red-200 text-center shadow-lg">
        <div className="w-14 h-14 bg-red-100 text-red-700 rounded-full flex items-center justify-center mx-auto mb-4">
          <ShieldAlert size={32} />
        </div>
        <h1 className="text-xl font-serif font-bold text-neutral-900">
          Access Restricted
        </h1>
        <p className="text-xs text-neutral-500 mt-2 leading-relaxed">
          Your current account does not have administrator privileges to view this section.
        </p>
        <div className="mt-6">
          <Link
            to="/store"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold uppercase tracking-wider rounded-lg transition"
          >
            <ArrowLeft size={14} /> Back to Storefront
          </Link>
        </div>
      </div>
    </div>
  );
};
