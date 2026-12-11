import React, { useEffect } from "react";
import { Model3DViewer } from "./Model3DViewer";
import { UVLogoMark } from "./BrandLogo";
import { resolveAssetUrl } from "../services/localStorageService";
import { MATERIAL_PRESETS } from "../services/libraryService";
import {
  X,
  RotateCcw,
  Layers,
  Palette,
  ShoppingBag,
  ArrowLeft,
} from "lucide-react";

export const FullScreen3DConfigurator = ({
  isOpen,
  onClose,
  product,
  modelUrl,
  parts = [],
  selectedColorIds = {},
  selectedTextureIds = {},
  resolvedPartColors = {},
  resolvedPartTextures = {},
  onSelectColorId,
  onSelectTextureId,
  onResetPart,
  onResetAll,
  onAddToCart,
}) => {
  // Allow closing full-screen configurator with Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !modelUrl) return null;

  const configurableParts = parts.filter(
    (p) => (p.colors && p.colors.length > 0) || (p.textures && p.textures.length > 0)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-[#FAFAF8] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Full-Screen 3D Configurator"
    >
      {/* Top Bar */}
      <header className="h-16 bg-white border-b border-neutral-200 px-4 sm:px-6 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <UVLogoMark size={32} />
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-serif font-bold text-[#0d3422] truncate">
              {product.name}
            </h2>
            <p className="text-[11px] text-neutral-500 truncate">
              Interactive 3D Configurator • {product.category}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold transition shadow-sm flex-shrink-0"
        >
          <ArrowLeft size={14} />
          <span className="hidden sm:inline">Exit Full-Screen</span>
          <span className="sm:hidden">Exit</span>
        </button>
      </header>

      {/* Main Layout: 3D Viewing Area + Right Customization Panel */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Main 3D Viewing Area */}
        <div className="flex-1 relative min-h-[280px] lg:min-h-0 p-3 sm:p-5 bg-[#f5f5f2]">
          <Model3DViewer
            modelUrl={modelUrl}
            partTextures={resolvedPartTextures}
            partColors={resolvedPartColors}
            className="w-full h-full"
          />
        </div>

        {/* Right-Side Customization Panel */}
        <aside className="w-full lg:w-[410px] xl:w-[440px] bg-white border-t lg:border-t-0 lg:border-l border-neutral-200 flex flex-col max-h-[50vh] lg:max-h-none flex-shrink-0">
          {/* Panel Header */}
          <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-[#0d3422]" />
              <h3 className="text-xs uppercase tracking-wider font-bold text-[#0d3422]">
                Customize Parts ({configurableParts.length})
              </h3>
            </div>
            {configurableParts.length > 0 && (
              <button
                type="button"
                onClick={onResetAll}
                className="text-[11px] font-semibold text-neutral-500 hover:text-[#0d3422] inline-flex items-center gap-1"
              >
                <RotateCcw size={12} /> Reset Defaults
              </button>
            )}
          </div>

          {/* Scrollable Parts List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {configurableParts.length === 0 ? (
              <div className="text-center py-10 text-xs text-neutral-400">
                No part colors or materials have been configured for this product yet.
              </div>
            ) : (
              configurableParts.map((part, index) => {
                const activeColorId = selectedColorIds[part.partId] || "";
                const activeTextureId = selectedTextureIds[part.partId] || "";
                const activeColorObj = part.colors.find((c) => c.id === activeColorId);
                const activeTexObj = part.textures.find((t) => t.id === activeTextureId);

                return (
                  <div
                    key={part.partId}
                    className="p-4 rounded-xl border border-neutral-200/80 bg-[#FAFAF8] space-y-3.5"
                  >
                    {/* Part Title */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono bg-[#0d3422] text-white px-2 py-0.5 rounded font-semibold">
                          #{index + 1}
                        </span>
                        <span className="text-xs font-semibold text-neutral-900">
                          {part.partName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onResetPart(part.partId)}
                        className="text-[10px] text-neutral-500 hover:text-[#0d3422] underline"
                      >
                        Reset
                      </button>
                    </div>

                    {/* Product-Specific Part Colors */}
                    {part.colors.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-neutral-600 inline-flex items-center gap-1">
                            <Palette size={12} className="text-[#0d3422]" /> Color
                          </span>
                          <span className="text-[10px] text-neutral-500 font-medium">
                            {activeColorObj ? activeColorObj.name : "Original"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!part.defaultColorId && (
                            <button
                              type="button"
                              onClick={() => onSelectColorId(part.partId, "")}
                              className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition ${
                                activeColorId === ""
                                  ? "border-[#0d3422] bg-emerald-50 text-[#0d3422]"
                                  : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300"
                              }`}
                            >
                              Original
                            </button>
                          )}

                          {part.colors.map((swatch) => {
                            const isSelected = activeColorId === swatch.id;
                            return (
                              <button
                                key={swatch.id}
                                type="button"
                                onClick={() => onSelectColorId(part.partId, swatch.id)}
                                title={`${swatch.name} (${swatch.hex})`}
                                className={`w-7 h-7 rounded-full border transition-transform ${
                                  isSelected
                                    ? "ring-2 ring-offset-1 ring-[#0d3422] scale-110 border-[#0d3422]"
                                    : "border-neutral-300 hover:scale-105"
                                }`}
                                style={{ backgroundColor: swatch.hex }}
                                aria-label={`${part.partName} ${swatch.name}`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Product-Specific Part Materials / Textures */}
                    {part.textures.length > 0 && (
                      <div
                        className={`space-y-2 ${
                          part.colors.length > 0 ? "pt-2.5 border-t border-neutral-200/70" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-medium text-neutral-600">
                            Material / Texture
                          </span>
                          <span className="text-[10px] text-neutral-500 font-medium">
                            {activeTexObj
                              ? `${activeTexObj.name} (${
                                  MATERIAL_PRESETS[activeTexObj.materialType]?.label || "PBR"
                                })`
                              : "Original"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!part.defaultTextureId && (
                            <button
                              type="button"
                              onClick={() => onSelectTextureId(part.partId, "")}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition ${
                                activeTextureId === ""
                                  ? "border-[#0d3422] bg-emerald-50 text-[#0d3422] font-semibold"
                                  : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300"
                              }`}
                            >
                              Original
                            </button>
                          )}

                          {part.textures.map((tex) => {
                            const isActive = activeTextureId === tex.id;
                            return (
                              <button
                                key={tex.id}
                                type="button"
                                onClick={() => onSelectTextureId(part.partId, tex.id)}
                                className={`flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-lg border text-[11px] transition ${
                                  isActive
                                    ? "border-[#0d3422] bg-emerald-50/80 text-[#0d3422] font-semibold ring-1 ring-[#0d3422]"
                                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300"
                                }`}
                                title={tex.name}
                              >
                                <img
                                  src={resolveAssetUrl(tex.textureUrl)}
                                  alt={tex.name}
                                  className="w-6 h-6 rounded object-cover border border-neutral-200"
                                />
                                <span className="max-w-[95px] truncate">{tex.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Panel Footer */}
          <div className="p-4 sm:p-5 border-t border-neutral-200 bg-white flex-shrink-0 space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-neutral-500 font-medium">Price</span>
              <span className="text-lg font-serif font-bold text-[#0d3422]">
                ${Number(product.price).toFixed(2)}
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-neutral-50 text-xs font-semibold inline-flex items-center gap-1.5 transition"
              >
                <X size={14} /> Exit
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToCart();
                  onClose();
                }}
                className="flex-1 bg-[#0d3422] hover:bg-[#15462e] text-white py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition shadow-sm"
              >
                <ShoppingBag size={15} /> Add to Bag
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
