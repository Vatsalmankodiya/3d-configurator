import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { getProductById } from "../services/productService";
import { subscribeToColors, subscribeToTextures } from "../services/libraryService";
import { resolveAssetUrl } from "../services/localStorageService";
import { useCart } from "../context/CartContext";
import { FullScreen3DConfigurator } from "../components/FullScreen3DConfigurator";
import {
  ArrowLeft,
  ShieldCheck,
  Truck,
  RefreshCw,
  Box,
  Layers,
  Palette,
  RotateCcw,
  Maximize2,
} from "lucide-react";

export const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [colorLibrary, setColorLibrary] = useState([]);
  const [textureLibrary, setTextureLibrary] = useState([]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [is3DModalOpen, setIs3DModalOpen] = useState(false);
  const [selectedColorIds, setSelectedColorIds] = useState({});
  const [selectedTextureIds, setSelectedTextureIds] = useState({});

  useEffect(() => {
    const unsubColors = subscribeToColors(setColorLibrary);
    const unsubTextures = subscribeToTextures(setTextureLibrary);
    return () => {
      unsubColors();
      unsubTextures();
    };
  }, []);

  useEffect(() => {
    let active = true;
    getProductById(id)
      .then((item) => {
        if (!active) return;
        setProduct(item);
        setActiveImageIndex(0);
        setIs3DModalOpen(false);

        // Initialize selections from admin-configured defaults per part
        const initColors = {};
        const initTextures = {};
        (item?.parts || []).forEach((p) => {
          if (p.defaultColorId) initColors[p.partId] = p.defaultColorId;
          if (p.defaultTextureId) initTextures[p.partId] = p.defaultTextureId;
        });
        setSelectedColorIds(initColors);
        setSelectedTextureIds(initTextures);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  // Resolve each part's allowed colors & textures against the live libraries
  const colorById = useMemo(
    () => new Map(colorLibrary.map((c) => [c.id, c])),
    [colorLibrary]
  );
  const textureById = useMemo(
    () => new Map(textureLibrary.map((t) => [t.id, t])),
    [textureLibrary]
  );

  const enrichedParts = useMemo(() => {
    if (!product?.parts) return [];
    return product.parts.map((part) => {
      const colors = (part.allowedColorIds || [])
        .map((cid) => colorById.get(cid))
        .filter(Boolean);

      const libTextures = (part.allowedTextureIds || [])
        .map((tid) => textureById.get(tid))
        .filter(Boolean);

      // Backward compatibility for legacy inline textures if present
      const legacyTextures = (part.textures || []).map((t) => ({
        id: t.id,
        name: t.name,
        textureUrl: resolveAssetUrl(t.url || t.textureUrl),
        materialType: t.materialType || "leather",
      }));

      return {
        ...part,
        colors,
        textures: libTextures.length > 0 ? libTextures : legacyTextures,
      };
    });
  }, [product, colorById, textureById]);

  const resolvedPartColors = useMemo(() => {
    const map = {};
    enrichedParts.forEach((part) => {
      const cid = selectedColorIds[part.partId];
      const match = part.colors.find((c) => c.id === cid);
      if (match) map[part.partId] = match.hex;
    });
    return map;
  }, [enrichedParts, selectedColorIds]);

  const resolvedPartTextures = useMemo(() => {
    const map = {};
    enrichedParts.forEach((part) => {
      const tid = selectedTextureIds[part.partId];
      const match = part.textures.find((t) => t.id === tid);
      if (match) map[part.partId] = match;
    });
    return map;
  }, [enrichedParts, selectedTextureIds]);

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

  const configurableParts = enrichedParts.filter(
    (p) => p.colors.length > 0 || p.textures.length > 0
  );

  // Color and Texture selections operate completely independently!
  const handleSelectColorId = (partId, colorId) => {
    setSelectedColorIds((prev) => ({
      ...prev,
      [partId]: colorId,
    }));
  };

  const handleSelectTextureId = (partId, textureId) => {
    setSelectedTextureIds((prev) => ({
      ...prev,
      [partId]: textureId,
    }));
  };

  const handleResetPart = (partId) => {
    const part = enrichedParts.find((p) => p.partId === partId);
    setSelectedColorIds((prev) => ({
      ...prev,
      [partId]: part?.defaultColorId || "",
    }));
    setSelectedTextureIds((prev) => ({
      ...prev,
      [partId]: part?.defaultTextureId || "",
    }));
  };

  const handleResetAll = () => {
    const initColors = {};
    const initTextures = {};
    enrichedParts.forEach((p) => {
      if (p.defaultColorId) initColors[p.partId] = p.defaultColorId;
      if (p.defaultTextureId) initTextures[p.partId] = p.defaultTextureId;
    });
    setSelectedColorIds(initColors);
    setSelectedTextureIds(initTextures);
  };

  const handleAddToBag = () => {
    addToCart({
      ...product,
      image: images[0] || "",
      selectedColors: resolvedPartColors,
      selectedTextures: Object.fromEntries(
        Object.entries(resolvedPartTextures).map(([pid, tex]) => [pid, tex.name || tex.textureUrl])
      ),
    });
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
        {/* Left: Product Photos by Default + Interactive 3D Trigger */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative aspect-square max-h-[540px] bg-white rounded-2xl overflow-hidden border border-neutral-200/80 shadow-sm">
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

            {resolvedModelUrl && (
              <button
                type="button"
                onClick={() => setIs3DModalOpen(true)}
                className="absolute bottom-4 right-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold shadow-lg transition active:scale-95"
              >
                <Box size={15} />
                Interactive 3D
                <Maximize2 size={13} className="opacity-80" />
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 flex-shrink-0 transition ${
                    activeImageIndex === idx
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

        {/* Right: Product Info & Actions */}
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

          {/* Launch Full-Screen Interactive 3D Configurator */}
          {resolvedModelUrl && (
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-900/15 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#0d3422] flex items-center gap-1.5">
                  <Box size={14} /> 3D Customization Available
                </p>
                <p className="text-[11px] text-neutral-600 mt-0.5">
                  Customize colors &amp; PBR materials per part in full-screen 3D.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIs3DModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold whitespace-nowrap transition shadow-sm"
              >
                Interactive 3D
              </button>
            </div>
          )}

          {/* Part-wise Customization Summary */}
          {resolvedModelUrl && configurableParts.length > 0 && (
            <div className="pt-5 border-t border-neutral-200/70 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs uppercase tracking-wider font-bold text-[#0d3422] flex items-center gap-1.5">
                  <Layers size={14} /> Part Options
                </h3>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="text-[11px] font-medium text-neutral-500 hover:text-[#0d3422] inline-flex items-center gap-1"
                >
                  <RotateCcw size={11} /> Reset Defaults
                </button>
              </div>

              <div className="space-y-3">
                {configurableParts.map((part) => {
                  const activeColorId = selectedColorIds[part.partId] || "";
                  const activeTexId = selectedTextureIds[part.partId] || "";

                  return (
                    <div
                      key={part.partId}
                      className="p-3.5 rounded-xl bg-white border border-neutral-200/80 space-y-3"
                    >
                      <span className="text-xs font-semibold text-neutral-800 block">
                        {part.partName}
                      </span>

                      {part.colors.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold flex items-center gap-1">
                            <Palette size={11} /> Color
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {part.colors.map((c) => {
                              const isSelected = activeColorId === c.id;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    handleSelectColorId(part.partId, c.id);
                                    setIs3DModalOpen(true);
                                  }}
                                  title={c.name}
                                  className={`w-6 h-6 rounded-full border transition ${
                                    isSelected
                                      ? "ring-2 ring-offset-1 ring-[#0d3422] scale-110 border-[#0d3422]"
                                      : "border-neutral-300 hover:scale-105"
                                  }`}
                                  style={{ backgroundColor: c.hex }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {part.textures.length > 0 && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] uppercase tracking-wider text-neutral-400 font-semibold block">
                            Material / Texture
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {part.textures.map((tex) => {
                              const isSelected = activeTexId === tex.id;
                              return (
                                <button
                                  key={tex.id}
                                  type="button"
                                  onClick={() => {
                                    handleSelectTextureId(part.partId, tex.id);
                                    setIs3DModalOpen(true);
                                  }}
                                  className={`flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-lg border text-[11px] transition ${
                                    isSelected
                                      ? "border-[#0d3422] bg-emerald-50/70 text-[#0d3422] font-semibold ring-1 ring-[#0d3422]"
                                      : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
                                  }`}
                                >
                                  <img
                                    src={resolveAssetUrl(tex.textureUrl)}
                                    alt={tex.name}
                                    className="w-5 h-5 rounded object-cover border border-neutral-200"
                                  />
                                  <span className="max-w-[90px] truncate">{tex.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add to Bag */}
          <div className="pt-4 border-t border-neutral-200/60">
            <button
              onClick={handleAddToBag}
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

      {/* Full-Screen Interactive 3D Configurator Modal */}
      <FullScreen3DConfigurator
        isOpen={is3DModalOpen}
        onClose={() => setIs3DModalOpen(false)}
        product={product}
        modelUrl={resolvedModelUrl}
        parts={enrichedParts}
        selectedColorIds={selectedColorIds}
        selectedTextureIds={selectedTextureIds}
        resolvedPartColors={resolvedPartColors}
        resolvedPartTextures={resolvedPartTextures}
        onSelectColorId={handleSelectColorId}
        onSelectTextureId={handleSelectTextureId}
        onResetPart={handleResetPart}
        onResetAll={handleResetAll}
        onAddToCart={handleAddToBag}
      />
    </div>
  );
};
