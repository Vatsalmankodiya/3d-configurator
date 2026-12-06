import React, { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { uploadFileLocally, resolveAssetUrl } from "../services/localStorageService";
import {
  getProductById,
  createFirestoreProduct,
  updateFirestoreProduct,
} from "../services/productService";
import { detectGlbParts } from "../utils/glbParser";
import { Model3DViewer } from "../components/Model3DViewer";
import { AdminHeader } from "../components/AdminHeader";
import {
  Upload,
  Image as ImageIcon,
  Box,
  Layers,
  X,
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
  const { id } = useParams(); // Present when editing an existing product
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState([]);
  const [modelUrl, setModelUrl] = useState("");
  const [parts, setParts] = useState([]);
  const [previewPartTextures, setPreviewPartTextures] = useState({});

  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageProgress, setImageProgress] = useState(0);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [modelProgress, setModelProgress] = useState(0);
  const [detectingParts, setDetectingParts] = useState(false);
  const [uploadingPartId, setUploadingPartId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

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
            ...p,
            textures: (p.textures || []).map((t) => ({
              ...t,
              url: resolveAssetUrl(t.url),
            })),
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
      showNotice("success", `${uploadedUrls.length} image(s) stored locally on your PC.`);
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
      setPreviewPartTextures({});

      setDetectingParts(true);
      const detectedParts = await detectGlbParts(res.url);
      setParts(detectedParts);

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
    setPreviewPartTextures({});
  };

  // Multiple Textures per Detected Part
  const handlePartTexturesUpload = async (partId, e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingPartId(partId);
    try {
      const newTextures = [];
      for (const file of files) {
        const res = await uploadFileLocally(file, { folder: "textures" });
        const cleanLabel = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
        newTextures.push({
          id: `tex_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: cleanLabel,
          url: res.url,
        });
      }

      setParts((prev) =>
        prev.map((p) =>
          p.partId === partId ? { ...p, textures: [...(p.textures || []), ...newTextures] } : p
        )
      );

      if (newTextures[0]) {
        setPreviewPartTextures((prev) => ({
          ...prev,
          [partId]: newTextures[0].url,
        }));
      }

      showNotice("success", `Uploaded ${newTextures.length} texture(s) for part.`);
    } catch (err) {
      showNotice("error", err.message);
    } finally {
      setUploadingPartId(null);
      e.target.value = "";
    }
  };

  const updatePartName = (partId, nextName) => {
    setParts((prev) =>
      prev.map((p) => (p.partId === partId ? { ...p, partName: nextName } : p))
    );
  };

  const updateTextureName = (partId, texId, nextName) => {
    setParts((prev) =>
      prev.map((p) =>
        p.partId === partId
          ? {
              ...p,
              textures: p.textures.map((t) =>
                t.id === texId ? { ...t, name: nextName } : t
              ),
            }
          : p
      )
    );
  };

  const removePartTexture = (partId, texId, texUrl) => {
    setParts((prev) =>
      prev.map((p) =>
        p.partId === partId
          ? { ...p, textures: p.textures.filter((t) => t.id !== texId) }
          : p
      )
    );
    if (previewPartTextures[partId] === texUrl) {
      setPreviewPartTextures((prev) => {
        const copy = { ...prev };
        delete copy[partId];
        return copy;
      });
    }
  };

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
        parts,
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
        subtitle="Enter product details, upload multiple images, attach a .glb 3D model, and assign textures per detected part."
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
                  Upload one or more product photos. Stored locally on your PC.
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

          {/* Section 3: 3D Model (.glb) + Part-wise Textures */}
          <section className="bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-base font-serif font-semibold text-[#0d3422]">
                  3. 3D Model (.glb) &amp; Part-wise Textures
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Upload a <code>.glb</code> file to automatically detect its individual parts and upload textures for each part.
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
                  Once detected, you can assign multiple textures separately to each part.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 space-y-2">
                  <Model3DViewer
                    modelUrl={modelUrl}
                    partTextures={previewPartTextures}
                    className="h-80 sm:h-96"
                  />
                  <p className="text-[11px] text-neutral-400 text-center">
                    Click any uploaded texture swatch to preview it live on that part.
                  </p>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#0d3422]">
                      <Layers size={14} /> Detected Parts ({parts.length})
                    </span>
                  </div>

                  {parts.length === 0 ? (
                    <div className="p-6 rounded-xl border border-neutral-200 bg-neutral-50 text-xs text-neutral-500">
                      No individual meshes were detected inside this GLB file.
                    </div>
                  ) : (
                    <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
                      {parts.map((part) => (
                        <div
                          key={part.partId}
                          className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/40 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1">
                              <span className="text-[10px] font-mono bg-emerald-100 text-[#0d3422] px-2 py-0.5 rounded font-semibold">
                                #{part.meshIndex + 1}
                              </span>
                              <input
                                type="text"
                                value={part.partName}
                                onChange={(e) => updatePartName(part.partId, e.target.value)}
                                className="text-xs font-semibold text-neutral-900 bg-white border border-neutral-200 rounded-md px-2.5 py-1 focus:outline-none focus:ring-1 focus:ring-[#0d3422] w-full sm:w-56"
                                title="Part label shown to customers"
                              />
                            </div>

                            <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#0d3422] text-[#0d3422] hover:bg-emerald-50 text-[11px] font-semibold rounded-lg transition self-start sm:self-auto">
                              <Upload size={12} />
                              {uploadingPartId === part.partId
                                ? "Uploading..."
                                : "Add Textures"}
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) => handlePartTexturesUpload(part.partId, e)}
                                className="hidden"
                              />
                            </label>
                          </div>

                          {part.textures && part.textures.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                              {part.textures.map((tex) => {
                                const isPreviewing =
                                  previewPartTextures[part.partId] === tex.url;
                                return (
                                  <div
                                    key={tex.id}
                                    className={`p-2 rounded-lg border bg-white flex items-center gap-2 transition ${
                                      isPreviewing
                                        ? "border-[#0d3422] ring-1 ring-[#0d3422]"
                                        : "border-neutral-200"
                                    }`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewPartTextures((prev) => ({
                                          ...prev,
                                          [part.partId]: isPreviewing ? "" : tex.url,
                                        }))
                                      }
                                      className="w-9 h-9 rounded overflow-hidden border border-neutral-200 flex-shrink-0"
                                      title="Preview texture on 3D part"
                                    >
                                      <img
                                        src={tex.url}
                                        alt={tex.name}
                                        className="w-full h-full object-cover"
                                      />
                                    </button>
                                    <input
                                      type="text"
                                      value={tex.name}
                                      onChange={(e) =>
                                        updateTextureName(part.partId, tex.id, e.target.value)
                                      }
                                      className="text-[11px] text-neutral-800 font-medium min-w-0 flex-1 bg-transparent border-b border-transparent focus:border-neutral-300 focus:outline-none truncate"
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removePartTexture(part.partId, tex.id, tex.url)
                                      }
                                      className="text-neutral-400 hover:text-red-600 p-0.5 flex-shrink-0"
                                      title="Remove texture"
                                    >
                                      <X size={13} />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-neutral-400 italic">
                              No textures assigned to this part yet.
                            </p>
                          )}
                        </div>
                      ))}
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
              disabled={saving || uploadingImages || uploadingModel || Boolean(uploadingPartId)}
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
