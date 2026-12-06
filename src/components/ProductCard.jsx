import React from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { resolveAssetUrl } from "../services/localStorageService";
import { Plus, Box, Package } from "lucide-react";

export const ProductCard = ({ product }) => {
  const { addToCart } = useCart();
  const coverImage = resolveAssetUrl(product.images?.[0] || product.image);

  return (
    <div className="group bg-white rounded-xl overflow-hidden border border-neutral-200/60 hover:border-[#0d3422]/30 transition-all duration-300 hover:shadow-lg flex flex-col">
      {/* Image Container */}
      <Link
        to={`/product/${product.id}`}
        className="relative aspect-square w-full overflow-hidden bg-neutral-100 block"
      >
        {coverImage ? (
          <img
            src={coverImage}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-neutral-300">
            <Package size={40} />
          </div>
        )}

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="bg-white/90 backdrop-blur-sm text-[10px] font-semibold uppercase tracking-wider text-[#0d3422] px-2.5 py-1 rounded">
            {product.category}
          </span>
          {product.modelUrl && (
            <span className="bg-[#0d3422]/90 backdrop-blur-sm text-[10px] font-semibold uppercase tracking-wider text-white px-2 py-1 rounded inline-flex items-center gap-1">
              <Box size={11} /> 3D
            </span>
          )}
        </div>
      </Link>

      {/* Details */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <Link
            to={`/product/${product.id}`}
            className="text-base font-serif font-medium text-neutral-900 group-hover:text-[#0d3422] transition-colors line-clamp-1"
          >
            {product.name}
          </Link>

          <p className="text-xs text-neutral-500 mt-1.5 line-clamp-2 leading-relaxed">
            {product.description || "Customizable handcrafted piece."}
          </p>
        </div>

        <div className="mt-5 pt-3 border-t border-neutral-100 flex items-center justify-between">
          <span className="text-lg font-serif font-semibold text-[#0d3422]">
            ${Number(product.price).toFixed(2)}
          </span>

          <button
            onClick={() => addToCart({ ...product, image: coverImage })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider bg-[#0d3422] hover:bg-[#15462e] text-white px-3.5 py-2 rounded-lg transition active:scale-95 shadow-sm"
          >
            <Plus size={14} /> Add
          </button>
        </div>
      </div>
    </div>
  );
};
