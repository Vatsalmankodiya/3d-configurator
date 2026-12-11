import React, { useEffect, useState } from "react";
import { AdminHeader } from "../components/AdminHeader";
import {
  subscribeToColors,
  createColor,
  updateColor,
  deleteColor,
} from "../services/libraryService";
import {
  Palette,
  PlusCircle,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const HEX_REGEX = /^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/;

export const AdminColors = () => {
  const [colors, setColors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [hex, setHex] = useState("#0d3422");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const unsub = subscribeToColors(
      (list) => {
        setColors(list);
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
    setName("");
    setHex("#0d3422");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanHex = hex.startsWith("#") ? hex.trim() : `#${hex.trim()}`;
    if (!name.trim()) {
      showNotice("error", "Please enter a color name.");
      return;
    }
    if (!HEX_REGEX.test(cleanHex)) {
      showNotice("error", "Please enter a valid 6-digit HEX code (e.g., #0d3422).");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updateColor(editingId, { name, hex: cleanHex });
        showNotice("success", `Updated color "${name.trim()}".`);
      } else {
        await createColor({ name, hex: cleanHex });
        showNotice("success", `Added color "${name.trim()}" to library.`);
      }
      resetForm();
    } catch (err) {
      showNotice("error", `Failed to save color: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (color) => {
    setEditingId(color.id);
    setName(color.name || "");
    setHex(color.hex || "#0d3422");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (colorId) => {
    try {
      await deleteColor(colorId);
      if (editingId === colorId) resetForm();
      showNotice("success", "Color removed from library.");
    } catch (err) {
      showNotice("error", `Failed to delete color: ${err.message}`);
    }
  };

  const previewHex = HEX_REGEX.test(hex) ? hex : "#0d3422";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <AdminHeader
        title="Color Library Management"
        subtitle="Create and manage reusable colors that can be assigned to individual parts of any 3D product."
      />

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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Add / Edit Color Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white p-6 sm:p-8 rounded-2xl border border-neutral-200 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="text-base font-serif font-semibold text-[#0d3422] flex items-center gap-2">
              <Palette size={17} /> {editingId ? "Edit Color" : "Add New Color"}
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

          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              Color Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Forest Green, Cognac Tan"
              className="w-full text-sm px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-1.5">
              HEX Color Code *
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={previewHex}
                onChange={(e) => setHex(e.target.value)}
                className="w-12 h-11 p-1 rounded-lg border border-neutral-200 bg-white cursor-pointer flex-shrink-0"
                aria-label="Pick color"
              />
              <input
                type="text"
                required
                value={hex}
                onChange={(e) => setHex(e.target.value)}
                placeholder="#0d3422"
                className="flex-1 text-sm font-mono uppercase px-3.5 py-2.5 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0d3422]"
              />
            </div>
          </div>

          {/* Live Color Preview */}
          <div className="p-4 rounded-xl border border-neutral-200 bg-[#FAFAF8] flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-xl border border-neutral-300 shadow-inner flex-shrink-0"
              style={{ backgroundColor: previewHex }}
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-neutral-400 font-semibold">
                Swatch Preview
              </p>
              <p className="text-sm font-semibold text-neutral-900 truncate">
                {name.trim() || "Untitled Color"}
              </p>
              <p className="text-xs font-mono text-neutral-500 uppercase">{previewHex}</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 px-4 bg-[#0d3422] hover:bg-[#15462e] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <PlusCircle size={15} />
            {saving ? "Saving..." : editingId ? "Update Color" : "Save Color to Library"}
          </button>
        </form>

        {/* Saved Colors List */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200 overflow-hidden">
          <div className="p-6 border-b border-neutral-100">
            <h2 className="text-base font-serif font-semibold text-[#0d3422]">
              Saved Colors ({colors.length})
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Reusable colors available when assigning options to 3D product parts.
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs text-neutral-500">
              Loading color library...
            </div>
          ) : colors.length === 0 ? (
            <div className="p-16 text-center text-neutral-400 space-y-2">
              <Palette size={30} className="mx-auto opacity-50" />
              <p className="text-sm font-medium text-neutral-700">No colors added yet</p>
              <p className="text-xs max-w-xs mx-auto">
                Add reusable colors on the left to make them available across your 3D products.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {colors.map((c) => (
                <div
                  key={c.id}
                  className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-neutral-50/60 transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-xl border border-neutral-300 shadow-sm flex-shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">{c.name}</p>
                      <p className="text-xs font-mono uppercase text-neutral-500">{c.hex}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(c)}
                      className="px-3 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:bg-neutral-100 inline-flex items-center gap-1"
                    >
                      <Edit3 size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg hover:bg-red-50 inline-flex items-center gap-1"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
