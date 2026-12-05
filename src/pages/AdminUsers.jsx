import React, { useEffect, useState } from "react";
import { subscribeToAllUsers } from "../services/productService";
import { AdminHeader } from "../components/AdminHeader";
import { Users, Shield } from "lucide-react";

export const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = subscribeToAllUsers(
      (list) => {
        setUsers(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title="Registered Users"
        subtitle="Users and their assigned roles fetched dynamically from the Firestore users collection."
      />

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="p-6 border-b border-neutral-100">
          <h2 className="text-lg font-serif font-semibold text-[#0d3422]">
            All Accounts ({users.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-16 text-center text-xs text-neutral-500">
            Loading users from Firestore...
          </div>
        ) : users.length === 0 ? (
          <div className="p-16 text-center text-neutral-400 space-y-2">
            <Users size={30} className="mx-auto opacity-50" />
            <p className="text-sm font-medium text-neutral-700">No user records found</p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-neutral-900">
                    {u.name || u.email?.split("@")[0] || "Unnamed User"}
                  </p>
                  <p className="text-xs text-neutral-500">{u.email}</p>
                </div>
                <span
                  className={`self-start sm:self-center inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full font-semibold capitalize ${
                    u.role === "admin"
                      ? "bg-amber-100 text-amber-900 border border-amber-200"
                      : "bg-emerald-50 text-emerald-900 border border-emerald-200"
                  }`}
                >
                  {u.role === "admin" && <Shield size={12} />}
                  {u.role || "user"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
