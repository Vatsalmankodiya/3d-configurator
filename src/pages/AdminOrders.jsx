import React, { useEffect, useState } from "react";
import { subscribeToAllOrders } from "../services/productService";
import { AdminHeader } from "../components/AdminHeader";
import { ShoppingBag } from "lucide-react";

export const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToAllOrders(
      (list) => {
        setOrders(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title="Customer Orders"
        subtitle="Track incoming orders placed by users through the e-commerce checkout."
      />

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="p-6 border-b border-neutral-100">
          <h2 className="text-lg font-serif font-semibold text-[#0d3422]">
            All Orders ({orders.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-16 text-center text-xs text-neutral-500">
            Loading orders from Firestore...
          </div>
        ) : orders.length === 0 ? (
          <div className="p-16 text-center text-neutral-400 space-y-2">
            <ShoppingBag size={30} className="mx-auto opacity-50" />
            <p className="text-sm font-medium text-neutral-700">No orders placed yet</p>
            <p className="text-xs">Orders completed by shoppers will appear here automatically.</p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {orders.map((order) => (
              <div
                key={order.id}
                className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-900">
                      {order.customerName}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold uppercase">
                      {order.status || "confirmed"}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {order.customerEmail} • {order.items?.length || 0} item(s)
                  </p>
                  <p className="text-[11px] text-neutral-400 mt-0.5">{order.shippingAddress}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-base font-serif font-bold text-[#0d3422]">
                    ${Number(order.total || 0).toFixed(2)}
                  </p>
                  <p className="text-[10px] font-mono text-neutral-400">{order.id}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
