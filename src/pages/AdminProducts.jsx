import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  subscribeToProducts,
  deleteFirestoreProduct,
} from "../services/productService";
import { resolveAssetUrl } from "../services/localStorageService";
import { AdminHeader } from "../components/AdminHeader";
import {
  Package,
  PlusCircle,
  Edit3,
  Trash2,
  Box,
  Eye,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

export const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const unsub = subscribeToProducts(
      (list) => {
        setProducts(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, []);

  const handleDelete = async (productId) => {
    try {
      await deleteFirestoreProduct(productId);
      setNotice({ type: "success", message: "Product removed from Firestore." });
      setTimeout(() => setNotice(null), 4000);
    } catch (err) {
      setNotice({ type: "error", message: `Failed to delete: ${err.message}` });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title="Manage Products"
        subtitle="View, edit, or delete products stored dynamically in Firestore."
      />

      {notice && (
        <div
          className={`mb-6 p-4 rounded-xl border flex items-center gap-3 text-xs font-medium ${
            notice.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          {notice.type === "error" ? (
            <AlertCircle size={16} className="text-red-600" />
          ) : (
            <CheckCircle2 size={16} className="text-emerald-700" />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="p-6 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-serif font-semibold text-[#0d3422]">
              All Products ({products.length})
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Only products uploaded by administrators are listed here and on the storefront.
            </p>
          </div>
          <Link
            to="/admin/upload-product"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold rounded-lg transition self-start sm:self-auto"
          >
            <PlusCircle size={14} /> Upload Product
          </Link>
        </div>

        {loading ? (
          <div className="p-16 text-center text-xs text-neutral-500">
            Loading products from Firestore...
          </div>
        ) : products.length === 0 ? (
          <div className="p-16 text-center text-neutral-400 space-y-3">
            <Package size={32} className="mx-auto opacity-50" />
            <p className="text-sm font-medium text-neutral-700">No products uploaded yet</p>
            <p className="text-xs max-w-sm mx-auto">
              Click Upload Product to add your first item with images, 3D model, and part textures.
            </p>
            <Link
              to="/admin/upload-product"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0d3422] text-white text-xs font-semibold rounded-lg"
            >
              <PlusCircle size={14} /> Upload Product
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {products.map((product) => {
              const cover = resolveAssetUrl(product.images?.[0] || product.image);
              const partCount = product.parts?.length || 0;
              return (
                <div
                  key={product.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50/50 transition"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {cover ? (
                      <img
                        src={cover}
                        alt={product.name}
                        className="w-16 h-16 rounded-lg object-cover border border-neutral-200 bg-neutral-100 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-400 flex-shrink-0">
                        <Package size={20} />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-neutral-900 truncate">
                          {product.name}
                        </h3>
                        {product.modelUrl && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase bg-[#0d3422] text-white inline-flex items-center gap-1">
                            <Box size={10} /> 3D ({partCount} parts)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {product.category} • ${Number(product.price).toFixed(2)} •{" "}
                        {product.images?.length || (cover ? 1 : 0)} image(s)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Link
                      to={`/product/${product.id}`}
                      className="px-3 py-1.5 text-xs font-medium text-[#0d3422] border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1"
                    >
                      <Eye size={13} /> View
                    </Link>
                    <Link
                      to={`/admin/edit-product/${product.id}`}
                      className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1"
                    >
                      <Edit3 size={13} /> Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(product.id)}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
