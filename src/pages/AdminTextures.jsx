import React, { useEffect, useState } from "react";
import { AdminHeader } from "../components/AdminHeader";
import { MaterialPreview3D } from "../components/MaterialPreview3D";
import { uploadFileLocally, resolveAssetUrl } from "../services/localStorageService";
import {
  MATERIAL_PRESETS,
  subscribeToTextures,
  createTexture,
  updateTexture,
  deleteTexture,
} from "../services/libraryService";
import {
  Layers,
  Upload,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
  RotateCcw,
} from "lucide-react";

const DEFAULT_FORM = {
  name: "",
  materialType: "leather",
  textureUrl: "",
  normalMapUrl: "",
  roughnessMapUrl: "",
  ...MATERIAL_PRESETS.leather,
};

export const AdminTextures = () => {
  const [textures, setTextures] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);

  const [uploadingField, setUploadingField] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const unsub = subscribeToTextures(
      (list) => {
        setTextures(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return unsub;
  }, []);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 5000);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(DEFAULT_FORM);
  };

  const applyPresetValues = (typeKey) => {
    const preset = MATERIAL_PRESETS[typeKey] || MATERIAL_PRESETS.custom;
    setForm((prev) => ({
      ...prev,
      materialType: typeKey,
      roughness: preset.roughness,
      metalness: preset.metalness,
      bumpScale: preset.bumpScale,
      repeat: preset.repeat,
      sheen: preset.sheen,
      sheenRoughness: preset.sheenRoughness,
      clearcoat: preset.clearcoat,
      clearcoatRoughness: preset.clearcoatRoughness,
      reflectivity: preset.reflectivity,
    }));
  };

  const handleFileUpload = async (fieldName, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(fieldName);
    setUploadProgress(0);
    try {
      const res = await uploadFileLocally(file, {
        folder: "textures",
        onProgress: setUploadProgress,
      });
      setForm((prev) => ({
        ...prev,
        [fieldName]: res.url,
        name:
          fieldName === "textureUrl" && !prev.name.trim()
            ? file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ")
            : prev.name,
      }));
      showNotice("success", `Uploaded "${res.originalName}" to local storage.`);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUploadingField("");
      e.target.value = "";
    }
  };

  const clearOptionalMap = (fieldName) => {
    setForm((prev) => ({ ...prev, [fieldName]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showNotice("error", "Please enter a material/texture name.");
      return;
    }
    if (!form.textureUrl) {
      showNotice("error", "Please upload a primary texture image.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateTexture(editingId, form);
        showNotice("success", `Updated texture "${form.name.trim()}".`);
      } else {
        await createTexture(form);
        showNotice("success", `Added texture "${form.name.trim()}" to material library.`);
      }
      resetForm();
    } catch (err) {
      showNotice("error", `Failed to save texture: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (tex) => {
    const typeKey = tex.materialType || "leather";
    const preset = MATERIAL_PRESETS[typeKey] || MATERIAL_PRESETS.custom;

    setEditingId(tex.id);
    setForm({
      name: tex.name || "",
      materialType: typeKey,
      textureUrl: resolveAssetUrl(tex.textureUrl || ""),
      normalMapUrl: resolveAssetUrl(tex.normalMapUrl || ""),
      roughnessMapUrl: resolveAssetUrl(tex.roughnessMapUrl || ""),
      roughness: tex.roughness ?? preset.roughness,
      metalness: tex.metalness ?? preset.metalness,
      bumpScale: tex.bumpScale ?? preset.bumpScale,
      repeat: tex.repeat ?? preset.repeat,
      sheen: tex.sheen ?? preset.sheen,
      sheenRoughness: tex.sheenRoughness ?? preset.sheenRoughness,
      clearcoat: tex.clearcoat ?? preset.clearcoat,
      clearcoatRoughness: tex.clearcoatRoughness ?? preset.clearcoatRoughness,
      reflectivity: tex.reflectivity ?? preset.reflectivity,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (textureId) => {
    try {
      await deleteTexture(textureId);
      if (editingId === textureId) resetForm();
      showNotice("success", "Texture removed from library.");
    } catch (err) {
      showNotice("error", `Failed to delete texture: ${err.message}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <AdminHeader
        title="Texture & Material Library"
        subtitle="Manage reusable PBR materials (leather, fabric, wood, metal) with realistic surface depth, roughness, and tiling."
      />

      {notice && (
        <div
          className={`p-4 rounded-xl border flex items-center gap-3 text-xs font-medium shadow-sm ${
            notice.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          {notice.type === "error" ? (
            <AlertCircle size={17} className="text-red-600 flex-shrink-0" />
          ) : (
            <CheckCircle2 size={17} className="text-emerald-700 flex-shrink-0" />
          )}
          <span>{notice.message}</span>
        </div>
      )}

      {/* Top Row: Configuration Form + Side Square Real-Time 3D Material Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Add / Edit Material Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="text-base font-serif font-semibold text-[#0d3422] flex items-center gap-2">
              <Layers size={17} /> {editingId ? "Edit Material" : "Add New Texture / Material"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-neutral-500 hover:text-neutral-900 underline"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                Material / Texture Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Full-Grain Pebble Leather"
                className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                Material Preset *
              </label>
              <select
                value={form.materialType}
                onChange={(e) => applyPresetValues(e.target.value)}
                className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
              >
                {Object.entries(MATERIAL_PRESETS).map(([key, preset]) => (
                  <option key={key} value={key}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Primary Texture Image Upload */}
          <div className="p-4 rounded-xl border border-dashed border-neutral-300 bg-[#FAFAF8] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-neutral-800">
                  Base Texture Image *
                </p>
                <p className="text-[11px] text-neutral-500">
                  Auto-generates 3D normal &amp; roughness maps if not uploaded separately.
                </p>
              </div>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold rounded-lg transition flex-shrink-0">
                <Upload size={13} />
                {uploadingField === "textureUrl" ? `${uploadProgress}%` : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload("textureUrl", e)}
                  className="hidden"
                />
              </label>
            </div>

            {form.textureUrl && (
              <div className="flex items-center gap-3 pt-1">
                <img
                  src={resolveAssetUrl(form.textureUrl)}
                  alt="Texture preview"
                  className="w-12 h-12 rounded-lg object-cover border border-neutral-200 flex-shrink-0"
                />
                <span className="text-[11px] font-mono text-emerald-800 truncate flex-1">
                  {form.textureUrl}
                </span>
              </div>
            )}
          </div>

          {/* Optional Pro PBR Maps (Normal + Roughness) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-neutral-700">
                  Normal Map <span className="text-neutral-400 font-normal">(Optional)</span>
                </p>
                {form.normalMapUrl && (
                  <button
                    type="button"
                    onClick={() => clearOptionalMap("normalMapUrl")}
                    className="text-[10px] text-neutral-500 hover:text-red-600 inline-flex items-center gap-0.5"
                    title="Remove custom normal map"
                  >
                    <X size={11} /> Remove
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {form.normalMapUrl && (
                  <img
                    src={resolveAssetUrl(form.normalMapUrl)}
                    alt="Normal map"
                    className="w-9 h-9 rounded-md object-cover border border-neutral-200 flex-shrink-0"
                  />
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-[11px] font-semibold rounded-lg transition">
                  <Upload size={12} />
                  {uploadingField === "normalMapUrl"
                    ? `${uploadProgress}%`
                    : form.normalMapUrl
                    ? "Replace"
                    : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload("normalMapUrl", e)}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[10px] text-neutral-500 truncate">
                {form.normalMapUrl ? "Custom normal map connected" : "Using auto-generated normal map"}
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-neutral-700">
                  Roughness Map <span className="text-neutral-400 font-normal">(Optional)</span>
                </p>
                {form.roughnessMapUrl && (
                  <button
                    type="button"
                    onClick={() => clearOptionalMap("roughnessMapUrl")}
                    className="text-[10px] text-neutral-500 hover:text-red-600 inline-flex items-center gap-0.5"
                    title="Remove custom roughness map"
                  >
                    <X size={11} /> Remove
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                {form.roughnessMapUrl && (
                  <img
                    src={resolveAssetUrl(form.roughnessMapUrl)}
                    alt="Roughness map"
                    className="w-9 h-9 rounded-md object-cover border border-neutral-200 flex-shrink-0"
                  />
                )}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-neutral-300 hover:bg-neutral-100 text-neutral-700 text-[11px] font-semibold rounded-lg transition">
                  <Upload size={12} />
                  {uploadingField === "roughnessMapUrl"
                    ? `${uploadProgress}%`
                    : form.roughnessMapUrl
                    ? "Replace"
                    : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload("roughnessMapUrl", e)}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[10px] text-neutral-500 truncate">
                {form.roughnessMapUrl
                  ? "Custom roughness map connected"
                  : "Using auto-generated roughness map"}
              </p>
            </div>
          </div>

          {/* PBR Parameter Fine-Tuning */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-[#FAFAF8] space-y-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0d3422] flex items-center gap-1.5">
                <Sparkles size={13} /> PBR Surface Properties
              </p>
              <button
                type="button"
                onClick={() => applyPresetValues(form.materialType)}
                className="text-[11px] text-neutral-500 hover:text-[#0d3422] inline-flex items-center gap-1"
                title="Reset surface properties to selected preset defaults"
              >
                <RotateCcw size={11} /> Reset Preset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Roughness</span>
                  <span className="font-mono">{Number(form.roughness).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.roughness}
                  onChange={(e) => setForm({ ...form, roughness: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Metalness</span>
                  <span className="font-mono">{Number(form.metalness).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.metalness}
                  onChange={(e) => setForm({ ...form, metalness: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Normal Intensity</span>
                  <span className="font-mono">{Number(form.bumpScale).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="3"
                  step="0.05"
                  value={form.bumpScale}
                  onChange={(e) => setForm({ ...form, bumpScale: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Tile Repeat</span>
                  <span className="font-mono">{form.repeat}x</span>
                </label>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={form.repeat}
                  onChange={(e) => setForm({ ...form, repeat: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Sheen</span>
                  <span className="font-mono">{Number(form.sheen ?? 0).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.sheen ?? 0}
                  onChange={(e) => setForm({ ...form, sheen: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Reflectivity</span>
                  <span className="font-mono">{Number(form.reflectivity ?? 0.5).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.reflectivity ?? 0.5}
                  onChange={(e) => setForm({ ...form, reflectivity: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Clearcoat</span>
                  <span className="font-mono">{Number(form.clearcoat ?? 0).toFixed(2)}</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.clearcoat ?? 0}
                  onChange={(e) => setForm({ ...form, clearcoat: Number(e.target.value) })}
                  className="w-full accent-[#0d3422]"
                />
              </div>

              <div>
                <label className="flex justify-between text-[11px] text-neutral-600 mb-1">
                  <span>Clearcoat Roughness</span>
                  <span className="font-mono">
                    {Number(form.clearcoatRoughness ?? 0.15).toFixed(2)}
                  </span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={form.clearcoatRoughness ?? 0.15}
                  onChange={(e) =>
                    setForm({ ...form, clearcoatRoughness: Number(e.target.value) })
                  }
                  className="w-full accent-[#0d3422]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || Boolean(uploadingField)}
            className="w-full py-3 px-4 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
          >
            {saving
              ? "Saving Material..."
              : editingId
              ? "Update Texture / Material"
              : "Save Texture to Library"}
          </button>
        </form>

        {/* Side Square-Shaped Real-Time 3D Material Preview */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200 space-y-3">
          <div className="border-b border-neutral-100 pb-3">
            <h2 className="text-base font-serif font-semibold text-[#0d3422]">
              Real-Time 3D Material Preview
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Reflects uploaded maps and PBR properties using the same studio lighting as product previews.
            </p>
          </div>

          <MaterialPreview3D materialConfig={form} />
        </div>
      </div>

      {/* Saved Textures Library */}
      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
        <div className="p-6 border-b border-neutral-100">
          <h2 className="text-base font-serif font-semibold text-[#0d3422]">
            Saved Textures &amp; Materials ({textures.length})
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Assign these materials to product parts during product upload or editing.
          </p>
        </div>

        {loading ? (
          <div className="p-12 text-center text-xs text-neutral-500">
            Loading material library...
          </div>
        ) : textures.length === 0 ? (
          <div className="p-16 text-center text-neutral-400 space-y-2">
            <Layers size={30} className="mx-auto opacity-50" />
            <p className="text-sm font-medium text-neutral-700">No textures added yet</p>
            <p className="text-xs max-w-xs mx-auto">
              Upload leather, fabric, wood, or metal textures above to reuse across products.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {textures.map((tex) => {
              const presetLabel =
                MATERIAL_PRESETS[tex.materialType]?.label || tex.materialType || "PBR";
              return (
                <div
                  key={tex.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-neutral-50/60 transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={resolveAssetUrl(tex.textureUrl)}
                      alt={tex.name}
                      className="w-14 h-14 rounded-xl object-cover border border-neutral-200 bg-neutral-100 flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-neutral-900 truncate">
                          {tex.name}
                        </p>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-[#0d3422] border border-emerald-200 font-semibold uppercase">
                          {presetLabel}
                        </span>
                        {tex.normalMapUrl && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 font-medium">
                            Normal Map
                          </span>
                        )}
                        {tex.roughnessMapUrl && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 font-medium">
                            Roughness Map
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-500 mt-0.5">
                        Roughness: {Number(tex.roughness ?? 0.5).toFixed(2)} • Metalness:{" "}
                        {Number(tex.metalness ?? 0).toFixed(2)} • Normal:{" "}
                        {Number(tex.bumpScale ?? 1).toFixed(2)} • Tile: {tex.repeat || 1}x
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(tex)}
                      className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1"
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(tex.id)}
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
