import React, { useState } from "react";
import { useCart } from "../context/CartContext";
import { useAuth } from "../context/AuthContext";
import { createFirestoreOrder } from "../services/productService";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, ArrowLeft, ShieldCheck, ShoppingBag, AlertCircle } from "lucide-react";

export const Checkout = () => {
  const { cartItems, cartTotal, clearCart } = useCart();
  const { currentUser, userProfile } = useAuth();
  const [isOrdered, setIsOrdered] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: userProfile?.name || currentUser?.displayName || "",
    email: currentUser?.email || "",
    address: "742 Evergreen Terrace",
    city: "Seattle",
    zipCode: "98101",
    cardName: userProfile?.name || "Cardholder Name",
    cardNumber: "•••• •••• •••• 4242",
  });

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const saved = await createFirestoreOrder({
        userId: currentUser?.uid || "guest",
        customerName: formData.fullName,
        customerEmail: formData.email,
        shippingAddress: `${formData.address}, ${formData.city} ${formData.zipCode}`,
        items: cartItems,
        total: cartTotal,
      });
      setOrderId(saved.id);
      setIsOrdered(true);
      clearCart();
    } catch (err) {
      console.error("Order submission error:", err);
      setError(`Could not save order to Firestore: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isOrdered) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 bg-emerald-100 text-[#0d3422] rounded-full flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 size={36} />
        </div>
        <h2 className="text-2xl font-serif font-bold text-neutral-900">
          Order Successfully Placed
        </h2>
        <p className="text-xs text-neutral-500 mt-2 max-w-sm mx-auto">
          Thank you for your order, {formData.fullName}. Order ID:{" "}
          <strong className="font-mono text-[#0d3422]">{orderId}</strong> has been saved to Firestore.
        </p>
        <div className="mt-8">
          <button
            onClick={() => navigate("/store")}
            className="px-6 py-3 bg-[#0d3422] text-white text-xs font-semibold uppercase tracking-wider rounded-lg shadow-sm hover:bg-[#15462e]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <ShoppingBag size={36} className="mx-auto text-neutral-400 mb-3" />
        <h2 className="text-xl font-serif text-neutral-800">Your bag is empty</h2>
        <p className="text-xs text-neutral-400 mt-1">Please select items before proceeding to checkout.</p>
        <Link
          to="/store"
          className="inline-block mt-4 px-5 py-2.5 bg-[#0d3422] text-white text-xs font-semibold uppercase rounded-lg"
        >
          View Store
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/store"
        className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-[#0d3422] mb-6 font-medium"
      >
        <ArrowLeft size={14} /> Return to Store
      </Link>

      <h1 className="text-2xl font-serif font-bold text-[#0d3422] mb-8">
        Order Checkout
      </h1>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs text-red-800">
          <AlertCircle size={16} className="text-red-600 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Shipping Form */}
        <form onSubmit={handlePlaceOrder} className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-xl border border-neutral-200 space-y-6">
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-neutral-900 pb-3 border-b border-neutral-100">
              1. Delivery Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg focus:ring-1 focus:ring-[#0d3422]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg focus:ring-1 focus:ring-[#0d3422]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-neutral-700 mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg focus:ring-1 focus:ring-[#0d3422]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">City</label>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg focus:ring-1 focus:ring-[#0d3422]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Postal Code</label>
                <input
                  type="text"
                  required
                  value={formData.zipCode}
                  onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg focus:ring-1 focus:ring-[#0d3422]"
                />
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-neutral-900 pb-3 border-b border-neutral-100 flex items-center justify-between">
              <span>2. Payment</span>
              <span className="text-[10px] text-neutral-400 font-normal lowercase flex items-center gap-1">
                <ShieldCheck size={12} className="text-emerald-700" /> 256-bit SSL encrypted
              </span>
            </h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Card Number</label>
                <input
                  type="text"
                  readOnly
                  value={formData.cardNumber}
                  className="w-full text-xs p-2.5 border border-neutral-200 rounded-lg bg-neutral-50"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-[#0d3422] hover:bg-[#15462e] text-white py-3.5 px-4 rounded-lg font-medium text-sm transition shadow-md disabled:opacity-50"
          >
            {isSubmitting
              ? "Saving Order..."
              : `Authorize Payment & Complete Order ($${cartTotal.toFixed(2)})`}
          </button>
        </form>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-5 bg-white p-6 rounded-xl border border-neutral-200 space-y-4">
          <h3 className="text-sm font-serif font-semibold text-[#0d3422] border-b border-neutral-100 pb-3">
            Summary ({cartItems.length} items)
          </h3>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {cartItems.map((item) => (
              <div key={item.id} className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-2">
                  <img src={item.image} alt={item.name} className="w-10 h-10 object-cover rounded" />
                  <div>
                    <p className="font-medium text-neutral-800 truncate max-w-[170px]">{item.name}</p>
                    <p className="text-neutral-400">Qty: {item.quantity}</p>
                  </div>
                </div>
                <span className="font-semibold text-neutral-800">
                  ${(item.price * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-neutral-100 pt-3 space-y-1.5 text-xs text-neutral-600">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>${cartTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Standard Shipping</span>
              <span className="text-emerald-700 font-semibold">Free</span>
            </div>
            <div className="flex justify-between text-sm font-serif font-bold text-[#0d3422] pt-2 border-t border-neutral-100">
              <span>Total</span>
              <span>${cartTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
