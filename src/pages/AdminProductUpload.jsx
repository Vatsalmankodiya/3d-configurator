import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { uploadFileLocally, resolveAssetUrl } from "../services/localStorageService";
import {
  getProductById,
  createFirestoreProduct,
  updateFirestoreProduct,
} from "../services/productService";
import { subscribeToColors, subscribeToTextures, MATERIAL_PRESETS } from "../services/libraryService";
import { detectGlbParts } from "../utils/glbParser";
import { Model3DViewer } from "../components/Model3DViewer";
import { AdminHeader } from "../components/AdminHeader";
import {
  Upload,
  Image as ImageIcon,
  Box,
  Layers,
  Palette,
  X,
  Check,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";

const EMPTY_FORM = {
  name: "",
  category: "",
  price: "",
  description: "",
};

export const AdminProductUpload = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState([]);
  const [modelUrl, setModelUrl] = useState("");
  const [parts, setParts] = useState([]);

  // Reusable Libraries from Firestore
  const [colorLibrary, setColorLibrary] = useState([]);
  const [textureLibrary, setTextureLibrary] = useState([]);

  // Optional admin live preview overrides on top of defaults
  const [previewColorIds, setPreviewColorIds] = useState({});
  const [previewTextureIds, setPreviewTextureIds] = useState({});

  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageProgress, setImageProgress] = useState(0);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [modelProgress, setModelProgress] = useState(0);
  const [detectingParts, setDetectingParts] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const unsubColors = subscribeToColors(setColorLibrary);
    const unsubTextures = subscribeToTextures(setTextureLibrary);
    return () => {
      unsubColors();
      unsubTextures();
    };
  }, []);

  useEffect(() => {
    if (!id) return;
    let active = true;
    getProductById(id)
      .then((product) => {
        if (!active || !product) return;
        setForm({
          name: product.name || "",
          category: product.category || "",
          price: product.price ?? "",
          description: product.description || "",
        });
        const rawImgs = product.images || (product.image ? [product.image] : []);
        setImages(rawImgs.map(resolveAssetUrl));
        setModelUrl(resolveAssetUrl(product.modelUrl || ""));
        setParts(
          (product.parts || []).map((p) => ({
            partId: p.partId,
            partName: p.partName,
            meshIndex: p.meshIndex,
            allowedColorIds: p.allowedColorIds || [],
            defaultColorId: p.defaultColorId || "",
            allowedTextureIds: p.allowedTextureIds || [],
            defaultTextureId: p.defaultTextureId || "",
            textures: p.textures || [],
          }))
        );
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 5000);
  };

  // Multiple Images Upload
  const handleImagesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingImages(true);
    setImageProgress(0);
    try {
      const uploadedUrls = [];
      for (let i = 0; i < files.length; i += 1) {
        const res = await uploadFileLocally(files[i], {
          folder: "images",
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / files.length) * 100);
            setImageProgress(overall);
          },
        });
        uploadedUrls.push(res.url);
      }
      setImages((prev) => [...prev, ...uploadedUrls]);
      showNotice("success", `${uploadedUrls.length} image(s) stored locally.`);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUploadingImages(false);
      e.target.value = "";
    }
  };

  const removeImage = (indexToRemove) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Single .glb Model Upload + Automatic Part Detection
  const handleModelUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".glb")) {
      showNotice("error", "Please upload a valid .glb 3D model file.");
      e.target.value = "";
      return;
    }

    setUploadingModel(true);
    setModelProgress(0);
    try {
      const res = await uploadFileLocally(file, {
        folder: "models",
        onProgress: setModelProgress,
      });

      setModelUrl(res.url);
      setPreviewColorIds({});
      setPreviewTextureIds({});

      setDetectingParts(true);
      const detectedParts = await detectGlbParts(res.url);
      setParts(
        detectedParts.map((p) => ({
          ...p,
          allowedColorIds: [],
          defaultColorId: "",
          allowedTextureIds: [],
          defaultTextureId: "",
        }))
      );

      showNotice(
        "success",
        `3D model uploaded locally. Detected ${detectedParts.length} individual part(s).`
      );
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUploadingModel(false);
      setDetectingParts(false);
      e.target.value = "";
    }
  };

  const removeModel = () => {
    setModelUrl("");
    setParts([]);
    setPreviewColorIds({});
    setPreviewTextureIds({});
  };

  const updatePartName = (partId, nextName) => {
    setParts((prev) =>
      prev.map((p) => (p.partId === partId ? { ...p, partName: nextName } : p))
    );
  };

  const togglePartColor = (partId, colorId) => {
    setParts((prev) =>
      prev.map((p) => {
        if (p.partId !== partId) return p;
        const current = p.allowedColorIds || [];
        const exists = current.includes(colorId);
        const nextAllowed = exists
          ? current.filter((cid) => cid !== colorId)
          : [...current, colorId];
        const nextDefault =
          exists && p.defaultColorId === colorId ? "" : p.defaultColorId;

        return {
          ...p,
          allowedColorIds: nextAllowed,
          defaultColorId: nextDefault,
        };
      })
    );
  };

  const setPartDefaultColor = (partId, colorId) => {
    setParts((prev) =>
      prev.map((p) => (p.partId === partId ? { ...p, defaultColorId: colorId } : p))
    );
    setPreviewColorIds((prev) => ({ ...prev, [partId]: colorId }));
  };

  const togglePartTexture = (partId, textureId) => {
    setParts((prev) =>
      prev.map((p) => {
        if (p.partId !== partId) return p;
        const current = p.allowedTextureIds || [];
        const exists = current.includes(textureId);
        const nextAllowed = exists
          ? current.filter((tid) => tid !== textureId)
          : [...current, textureId];
        const nextDefault =
          exists && p.defaultTextureId === textureId ? "" : p.defaultTextureId;

        return {
          ...p,
          allowedTextureIds: nextAllowed,
          defaultTextureId: nextDefault,
        };
      })
    );
  };

  const setPartDefaultTexture = (partId, textureId) => {
    setParts((prev) =>
      prev.map((p) => (p.partId === partId ? { ...p, defaultTextureId: textureId } : p))
    );
    setPreviewTextureIds((prev) => ({ ...prev, [partId]: textureId }));
  };

  // Resolve active preview colors & textures for Model3DViewer
  const colorById = useMemo(
    () => new Map(colorLibrary.map((c) => [c.id, c])),
    [colorLibrary]
  );
  const textureById = useMemo(
    () => new Map(textureLibrary.map((t) => [t.id, t])),
    [textureLibrary]
  );

  const resolvedPreviewColors = useMemo(() => {
    const map = {};
    parts.forEach((p) => {
      const cid =
        previewColorIds[p.partId] !== undefined
          ? previewColorIds[p.partId]
          : p.defaultColorId;
      if (cid && colorById.has(cid)) {
        map[p.partId] = colorById.get(cid).hex;
      }
    });
    return map;
  }, [parts, previewColorIds, colorById]);

  const resolvedPreviewTextures = useMemo(() => {
    const map = {};
    parts.forEach((p) => {
      const tid =
        previewTextureIds[p.partId] !== undefined
          ? previewTextureIds[p.partId]
          : p.defaultTextureId;
      if (tid && textureById.has(tid)) {
        map[p.partId] = textureById.get(tid);
      }
    });
    return map;
  }, [parts, previewTextureIds, textureById]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.name.trim() || !form.category.trim() || !form.price) {
      showNotice("error", "Please fill in Product Name, Category, and Price.");
      return;
    }
    if (images.length === 0) {
      showNotice("error", "Please upload at least one product image.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category: form.category,
        price: Number(form.price),
        description: form.description,
        images,
        modelUrl,
        parts: parts.map((p) => ({
          partId: p.partId,
          partName: p.partName,
          meshIndex: p.meshIndex,
          allowedColorIds: p.allowedColorIds || [],
          defaultColorId: p.defaultColorId || "",
          allowedTextureIds: p.allowedTextureIds || [],
          defaultTextureId: p.defaultTextureId || "",
          textures: p.textures || [],
        })),
        createdBy: currentUser?.email || "",
      };

      if (isEditing) {
        await updateFirestoreProduct(id, payload);
      } else {
        await createFirestoreProduct(payload);
      }

      navigate("/admin/products");
    } catch (err) {
      showNotice("error", `Failed to save product: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title={isEditing ? "Edit Product" : "Upload New Product"}
        subtitle="Enter product details, upload multiple images, attach a .glb 3D model, and assign colors, textures, and defaults per detected part."
      />

      <div className="mb-6">
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-[#0d3422] font-medium"
        >
          <ArrowLeft size={14} /> Back to Products
        </Link>
      </div>

      {notice && (
        <div
          className={`mb-6 p-4 rounded-xl border flex items-center gap-3 text-xs font-medium shadow-sm ${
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

      {loadingInitial ? (
        <div className="bg-white p-16 rounded-2xl border border-neutral-200 flex justify-center">
          <div className="w-8 h-8 border-2 border-[#0d3422] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Basic Details */}
          <section className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-5">
            <h2 className="text-base font-serif font-semibold text-[#0d3422] border-b border-neutral-100 pb-3">
              1. Product Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., Nordic Lounge Chair"
                  className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                  Product Category *
                </label>
                <input
                  type="text"
                  required
                  list="category-suggestions"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g., Furniture"
                  className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
                />
                <datalist id="category-suggestions">
                  <option value="Furniture" />
                  <option value="Lighting" />
                  <option value="Home & Decor" />
                  <option value="Seating" />
                  <option value="Tables" />
                  <option value="Apparel" />
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                  Product Price (USD) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="299.00"
                  className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
                Product Description
              </label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe dimensions, materials, and details..."
                className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
              />
            </div>
          </section>

          {/* Section 2: Multiple Product Images */}
          <section className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#0d3422]">
                  2. Product Images (Multiple)
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Upload one or more product photos. Stored locally in <code>public/uploads/images/</code>.
                </p>
              </div>

              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold rounded-lg transition self-start sm:self-auto">
                <Upload size={14} />
                {uploadingImages ? `Uploading ${imageProgress}%` : "Upload Images"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImagesUpload}
                  className="hidden"
                />
              </label>
            </div>

            {uploadingImages && (
              <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0d3422] h-full transition-all"
                  style={{ width: `${imageProgress}%` }}
                />
              </div>
            )}

            {images.length === 0 ? (
              <div className="py-10 border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50 text-center text-neutral-400">
                <ImageIcon size={28} className="mx-auto mb-2 opacity-60" />
                <p className="text-xs">No images uploaded yet</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-4">
                {images.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="relative group aspect-square rounded-xl overflow-hidden border border-neutral-200 bg-neutral-100"
                  >
                    <img
                      src={url}
                      alt={`Product ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {idx === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 bg-[#0d3422]/90 text-white text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="absolute top-1.5 right-1.5 p-1 bg-white/90 hover:bg-red-50 text-neutral-700 hover:text-red-600 rounded-full shadow-sm transition"
                      title="Remove image"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 3: 3D Model (.glb) + Part-wise Color & Texture Assignment */}
          <section className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#0d3422]">
                  3. 3D Model (.glb) &amp; Part-wise Material Configuration
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Upload a <code>.glb</code> file to auto-detect parts, then assign colors, textures, and defaults from your libraries.
                </p>
              </div>

              <div className="flex items-center gap-2">
                {modelUrl && (
                  <button
                    type="button"
                    onClick={removeModel}
                    className="px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 transition"
                  >
                    Remove GLB
                  </button>
                )}
                <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs font-semibold rounded-lg transition">
                  <Upload size={14} />
                  {uploadingModel
                    ? `Uploading ${modelProgress}%`
                    : detectingParts
                    ? "Detecting Parts..."
                    : modelUrl
                    ? "Replace .glb Model"
                    : "Upload .glb Model"}
                  <input
                    type="file"
                    accept=".glb"
                    onChange={handleModelUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {uploadingModel && (
              <div className="w-full bg-neutral-200 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#0d3422] h-full transition-all"
                  style={{ width: `${modelProgress}%` }}
                />
              </div>
            )}

            {!modelUrl ? (
              <div className="py-12 border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50 text-center text-neutral-400">
                <Box size={30} className="mx-auto mb-2 opacity-60" />
                <p className="text-xs font-medium text-neutral-600">
                  Upload a <code>.glb</code> file to automatically detect model parts
                </p>
                <p className="text-[11px] text-neutral-400 mt-1">
                  Assign colors and PBR materials from your Admin Color &amp; Texture libraries.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Live 3D Preview */}
                <div className="lg:col-span-5 space-y-2 lg:sticky lg:top-24">
                  <Model3DViewer
                    modelUrl={modelUrl}
                    partColors={resolvedPreviewColors}
                    partTextures={resolvedPreviewTextures}
                    className="h-80 sm:h-96"
                  />
                  <p className="text-[11px] text-neutral-400 text-center">
                    Live preview reflects each part&apos;s default color &amp; texture (or clicked option).
                  </p>
                </div>

                {/* Detected Parts + Library Assignments */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0d3422]">
                      <Layers size={14} /> Detected Parts ({parts.length})
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <Link
                        to="/admin/colors"
                        className="text-[#0d3422] font-semibold hover:underline"
                      >
                        + Manage Colors ({colorLibrary.length})
                      </Link>
                      <Link
                        to="/admin/textures"
                        className="text-[#0d3422] font-semibold hover:underline"
                      >
                        + Manage Textures ({textureLibrary.length})
                      </Link>
                    </div>
                  </div>

                  {parts.length === 0 ? (
                    <div className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-500">
                      No individual meshes were detected inside this GLB file.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {parts.map((part) => {
                        const assignedColors = colorLibrary.filter((c) =>
                          (part.allowedColorIds || []).includes(c.id)
                        );
                        const assignedTextures = textureLibrary.filter((t) =>
                          (part.allowedTextureIds || []).includes(t.id)
                        );

                        return (
                          <div
                            key={part.partId}
                            className="p-5 rounded-xl border border-neutral-200 bg-[#FAFAF8] space-y-4"
                          >
                            {/* Part Header */}
                            <div className="flex items-center gap-2 border-b border-neutral-200/70 pb-3">
                              <span className="text-[10px] font-mono bg-[#0d3422] text-white px-2 py-0.5 rounded font-semibold">
                                #{part.meshIndex + 1}
                              </span>
                              <input
                                type="text"
                                value={part.partName}
                                onChange={(e) => updatePartName(part.partId, e.target.value)}
                                className="text-xs font-semibold text-neutral-900 bg-white border border-neutral-200 rounded-md px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-[#0d3422] flex-1"
                                title="Customer-facing part name"
                              />
                            </div>

                            {/* Assign Colors from Color Library */}
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-700 inline-flex items-center gap-1.5">
                                  <Palette size={13} className="text-[#0d3422]" /> Assign Colors (
                                  {assignedColors.length})
                                </span>

                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] text-neutral-500">Default:</span>
                                  <select
                                    value={part.defaultColorId || ""}
                                    onChange={(e) =>
                                      setPartDefaultColor(part.partId, e.target.value)
                                    }
                                    className="text-[11px] bg-white border border-neutral-200 rounded-md px-2 py-1 text-neutral-700 focus:outline-none focus:ring-1 focus:ring-[#0d3422]"
                                  >
                                    <option value="">Original GLB Color</option>
                                    {assignedColors.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.name} ({c.hex})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              {colorLibrary.length === 0 ? (
                                <p className="text-[11px] text-neutral-400">
                                  No colors in library yet.{" "}
                                  <Link
                                    to="/admin/colors"
                                    className="text-[#0d3422] font-semibold underline"
                                  >
                                    Add colors first
                                  </Link>
                                  .
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {colorLibrary.map((c) => {
                                    const selected = (part.allowedColorIds || []).includes(c.id);
                                    return (
                                      <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => {
                                          togglePartColor(part.partId, c.id);
                                          if (!selected) {
                                            setPreviewColorIds((prev) => ({
                                              ...prev,
                                              [part.partId]: c.id,
                                            }));
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition ${
                                          selected
                                            ? "bg-emerald-50 border-[#0d3422] text-[#0d3422] font-semibold"
                                            : "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300"
                                        }`}
                                      >
                                        <span
                                          className="w-3.5 h-3.5 rounded-full border border-neutral-300 flex-shrink-0"
                                          style={{ backgroundColor: c.hex }}
                                        />
                                        <span>{c.name}</span>
                                        {selected && <Check size={12} className="text-[#0d3422]" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Assign Textures from Texture Library */}
                            <div className="space-y-2.5 pt-3 border-t border-neutral-200/70">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-700 inline-flex items-center gap-1.5">
                                  <Layers size={13} className="text-[#0d3422]" /> Assign Materials / Textures (
                                  {assignedTextures.length})
                                </span>

                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] text-neutral-500">Default:</span>
                                  <select
                                    value={part.defaultTextureId || ""}
                                    onChange={(e) =>
                                      setPartDefaultTexture(part.partId, e.target.value)
                                    }
                                    className="text-[11px] bg-white border border-neutral-200 rounded-md px-2 py-1 text-neutral-700 focus:outline-none focus:ring-1 focus:ring-[#0d3422]"
                                  >
                                    <option value="">Original GLB Material</option>
                                    {assignedTextures.map((t) => (
                                      <option key={t.id} value={t.id}>
                                        {t.name} (
                                        {MATERIAL_PRESETS[t.materialType]?.label || t.materialType})
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              {textureLibrary.length === 0 ? (
                                <p className="text-[11px] text-neutral-400">
                                  No textures in library yet.{" "}
                                  <Link
                                    to="/admin/textures"
                                    className="text-[#0d3422] font-semibold underline"
                                  >
                                    Add textures first
                                  </Link>
                                  .
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-2">
                                  {textureLibrary.map((t) => {
                                    const selected = (part.allowedTextureIds || []).includes(t.id);
                                    return (
                                      <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => {
                                          togglePartTexture(part.partId, t.id);
                                          if (!selected) {
                                            setPreviewTextureIds((prev) => ({
                                              ...prev,
                                              [part.partId]: t.id,
                                            }));
                                          }
                                        }}
                                        className={`inline-flex items-center gap-2 pr-2.5 pl-1 py-1 rounded-lg border text-[11px] font-medium transition ${
                                          selected
                                            ? "bg-emerald-50 border-[#0d3422] text-[#0d3422] font-semibold"
                                            : "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300"
                                        }`}
                                      >
                                        <img
                                          src={resolveAssetUrl(t.textureUrl)}
                                          alt={t.name}
                                          className="w-6 h-6 rounded object-cover border border-neutral-200"
                                        />
                                        <span>{t.name}</span>
                                        {selected && <Check size={12} className="text-[#0d3422]" />}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          <div className="flex items-center justify-end gap-3">
            <Link
              to="/admin/products"
              className="px-6 py-3.5 border border-neutral-300 text-neutral-700 text-sm font-semibold rounded-xl hover:bg-neutral-50 transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving || uploadingImages || uploadingModel}
              className="px-8 py-3.5 bg-[#0d3422] hover:bg-[#15462e] text-white text-sm font-semibold rounded-xl shadow-md transition disabled:opacity-50"
            >
              {saving
                ? "Saving to Firestore..."
                : isEditing
                ? "Save Product Changes"
                : "Publish Product"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
