import React, { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { getProductById } from "../services/productService";
import { resolveAssetUrl } from "../services/localStorageService";
import { useCart } from "../context/CartContext";
import { Model3DViewer } from "../components/Model3DViewer";
import {
  ArrowLeft,
  ShieldCheck,
  Truck,
  RefreshCw,
  Box,
  Image as ImageIcon,
  Layers,
  RotateCcw,
} from "lucide-react";

export const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("image"); // "image" | "3d"
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedPartTextures, setSelectedPartTextures] = useState({});

  useEffect(() => {
    let active = true;
    getProductById(id)
      .then((item) => {
        if (!active) return;
        setProduct(item);
        setActiveImageIndex(0);
        setSelectedPartTextures({});
        setViewMode(item?.modelUrl ? "3d" : "image");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 flex justify-center">
        <div className="w-8 h-8 border-2 border-[#0d3422] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h2 className="text-xl font-serif text-neutral-800">Product Not Found</h2>
        <p className="text-xs text-neutral-400 mt-2">
          This product may have been removed by the administrator.
        </p>
        <button
          onClick={() => navigate("/store")}
          className="mt-4 px-4 py-2 bg-[#0d3422] text-white text-xs rounded-lg"
        >
          Return to Store
        </button>
      </div>
    );
  }

  const rawImages =
    product.images && product.images.length > 0
      ? product.images
      : product.image
      ? [product.image]
      : [];
  const images = rawImages.map(resolveAssetUrl);
  const resolvedModelUrl = resolveAssetUrl(product.modelUrl);

  const customizableParts = (product.parts || [])
    .filter((part) => part.textures && part.textures.length > 0)
    .map((part) => ({
      ...part,
      textures: part.textures.map((t) => ({ ...t, url: resolveAssetUrl(t.url) })),
    }));

  const handleSelectTexture = (partId, textureUrl) => {
    setSelectedPartTextures((prev) => ({
      ...prev,
      [partId]: textureUrl,
    }));
    // Switch to 3D mode automatically so the customer sees the change immediately
    if (product.modelUrl && viewMode !== "3d") {
      setViewMode("3d");
    }
  };

  const resetAllTextures = () => {
    setSelectedPartTextures({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/store"
        className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-[#0d3422] mb-8 font-medium transition"
      >
        <ArrowLeft size={14} /> Back to Catalog
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Product Visuals (3D Viewer + Multiple Image Gallery) */}
        <div className="lg:col-span-7 space-y-4">
          {product.modelUrl && (
            <div className="inline-flex p-1 rounded-xl bg-white border border-neutral-200 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("3d")}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === "3d"
                    ? "bg-[#0d3422] text-white"
                    : "text-neutral-600 hover:text-[#0d3422]"
                }`}
              >
                <Box size={14} /> Interactive 3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode("image")}
                className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === "image"
                    ? "bg-[#0d3422] text-white"
                    : "text-neutral-600 hover:text-[#0d3422]"
                }`}
              >
                <ImageIcon size={14} /> Photos ({images.length})
              </button>
            </div>
          )}

          {viewMode === "3d" && resolvedModelUrl ? (
            <Model3DViewer
              modelUrl={resolvedModelUrl}
              partTextures={selectedPartTextures}
              className="aspect-square max-h-[540px]"
            />
          ) : (
            <div className="aspect-square max-h-[540px] bg-white rounded-2xl overflow-hidden border border-neutral-200/80 shadow-sm">
              {images[activeImageIndex] ? (
                <img
                  src={images[activeImageIndex]}
                  alt={`${product.name} view ${activeImageIndex + 1}`}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-neutral-400 text-xs">
                  No image available
                </div>
              )}
            </div>
          )}

          {/* Thumbnail Strip for Multiple Images */}
          {images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActiveImageIndex(idx);
                    setViewMode("image");
                  }}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 transition ${
                    viewMode === "image" && activeImageIndex === idx
                      ? "border-[#0d3422] shadow-sm"
                      : "border-neutral-200 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Part-wise Texture Customizer */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <span className="text-xs uppercase tracking-widest font-semibold text-[#0d3422] bg-emerald-50 px-2.5 py-1 rounded">
              {product.category}
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-neutral-900 mt-3">
              {product.name}
            </h1>
          </div>

          <div className="text-2xl font-serif font-bold text-[#0d3422]">
            ${Number(product.price).toFixed(2)}
          </div>

          {product.description && (
            <p className="text-sm text-neutral-600 leading-relaxed">{product.description}</p>
          )}

          {/* Part-wise Texture Selector */}
          {product.modelUrl && customizableParts.length > 0 && (
            <div className="pt-5 border-t border-neutral-200/70 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs uppercase tracking-wider font-bold text-[#0d3422] flex items-center gap-1.5">
                  <Layers size={14} /> Customize 3D Parts
                </h3>
                {Object.values(selectedPartTextures).some(Boolean) && (
                  <button
                    type="button"
                    onClick={resetAllTextures}
                    className="text-[11px] font-medium text-neutral-500 hover:text-[#0d3422] inline-flex items-center gap-1"
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {customizableParts.map((part) => {
                  const selectedUrl = selectedPartTextures[part.partId] || "";
                  return (
                    <div
                      key={part.partId}
                      className="p-4 rounded-xl bg-white border border-neutral-200/80 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-neutral-800">
                          {part.partName}
                        </span>
                        <span className="text-[11px] text-neutral-400">
                          {part.textures.find((t) => t.url === selectedUrl)?.name || "Original"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {/* Original / Default Option */}
                        <button
                          type="button"
                          onClick={() => handleSelectTexture(part.partId, "")}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                            selectedUrl === ""
                              ? "border-[#0d3422] bg-emerald-50 text-[#0d3422] font-semibold"
                              : "border-neutral-200 bg-neutral-50 text-neutral-600 hover:border-neutral-300"
                          }`}
                        >
                          Original
                        </button>

                        {/* Uploaded Texture Swatches for this Part */}
                        {part.textures.map((tex) => {
                          const isActive = selectedUrl === tex.url;
                          return (
                            <button
                              key={tex.id}
                              type="button"
                              onClick={() => handleSelectTexture(part.partId, tex.url)}
                              className={`group flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-lg border text-[11px] transition ${
                                isActive
                                  ? "border-[#0d3422] bg-emerald-50/70 text-[#0d3422] font-semibold ring-1 ring-[#0d3422]"
                                  : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
                              }`}
                              title={tex.name}
                            >
                              <img
                                src={tex.url}
                                alt={tex.name}
                                className="w-6 h-6 rounded object-cover border border-neutral-200"
                              />
                              <span className="max-w-[90px] truncate">{tex.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add to Bag */}
          <div className="pt-4 border-t border-neutral-200/60">
            <button
              onClick={() =>
                addToCart({
                  ...product,
                  image: images[0] || "",
                  selectedTextures: selectedPartTextures,
                })
              }
              className="w-full bg-[#0d3422] hover:bg-[#15462e] text-white py-3.5 px-6 rounded-xl font-medium text-sm transition active:scale-95 shadow-md"
            >
              Add to Shopping Bag
            </button>
          </div>

          {/* Perks */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-neutral-200/60 text-center">
            <div className="p-3 bg-white rounded-lg border border-neutral-100">
              <Truck size={18} className="mx-auto text-[#0d3422] mb-1" />
              <p className="text-[10px] uppercase font-semibold text-neutral-700">Free Delivery</p>
            </div>
            <div className="p-3 bg-white rounded-lg border border-neutral-100">
              <RefreshCw size={18} className="mx-auto text-[#0d3422] mb-1" />
              <p className="text-[10px] uppercase font-semibold text-neutral-700">30-Day Returns</p>
            </div>
            <div className="p-3 bg-white rounded-lg border border-neutral-100">
              <ShieldCheck size={18} className="mx-auto text-[#0d3422] mb-1" />
              <p className="text-[10px] uppercase font-semibold text-neutral-700">2-Year Warranty</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
