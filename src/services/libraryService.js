import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase/config";

const COLORS_COLLECTION = "colors";
const TEXTURES_COLLECTION = "textures";

/**
 * Realistic PBR presets used when adding/editing reusable materials in the Admin panel.
 */
export const MATERIAL_PRESETS = {
  leather: {
    label: "Leather",
    roughness: 0.56,
    metalness: 0.02,
    bumpScale: 1.25,
    repeat: 3,
    sheen: 0.25,
    sheenRoughness: 0.65,
    clearcoat: 0.12,
    clearcoatRoughness: 0.25,
    reflectivity: 0.5,
  },
  fabric: {
    label: "Fabric / Cloth",
    roughness: 0.9,
    metalness: 0.0,
    bumpScale: 1.0,
    repeat: 4,
    sheen: 0.65,
    sheenRoughness: 0.55,
    clearcoat: 0.0,
    clearcoatRoughness: 0.2,
    reflectivity: 0.35,
  },
  wood: {
    label: "Wood",
    roughness: 0.48,
    metalness: 0.0,
    bumpScale: 0.9,
    repeat: 2,
    sheen: 0.0,
    sheenRoughness: 0.65,
    clearcoat: 0.18,
    clearcoatRoughness: 0.2,
    reflectivity: 0.5,
  },
  metal: {
    label: "Brushed Metal",
    roughness: 0.28,
    metalness: 0.88,
    bumpScale: 0.65,
    repeat: 3,
    sheen: 0.0,
    sheenRoughness: 0.65,
    clearcoat: 0.1,
    clearcoatRoughness: 0.12,
    reflectivity: 0.8,
  },
  plastic: {
    label: "Matte Plastic",
    roughness: 0.62,
    metalness: 0.0,
    bumpScale: 0.35,
    repeat: 2,
    sheen: 0.0,
    sheenRoughness: 0.65,
    clearcoat: 0.05,
    clearcoatRoughness: 0.22,
    reflectivity: 0.45,
  },
  glossy: {
    label: "Glossy / Ceramic",
    roughness: 0.16,
    metalness: 0.04,
    bumpScale: 0.3,
    repeat: 2,
    sheen: 0.0,
    sheenRoughness: 0.65,
    clearcoat: 0.75,
    clearcoatRoughness: 0.06,
    reflectivity: 0.75,
  },
  custom: {
    label: "Custom PBR",
    roughness: 0.5,
    metalness: 0.0,
    bumpScale: 1.0,
    repeat: 2,
    sheen: 0.0,
    sheenRoughness: 0.65,
    clearcoat: 0.0,
    clearcoatRoughness: 0.15,
    reflectivity: 0.5,
  },
};

/* ===========================
 * COLOR LIBRARY CRUD
 * =========================== */

export function subscribeToColors(onUpdate, onError) {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(db, COLORS_COLLECTION), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onUpdate(items);
    },
    (err) => {
      console.error("Colors subscription error:", err);
      if (onError) onError(err);
      onUpdate([]);
    }
  );
}

export async function createColor({ name, hex }) {
  if (!db) throw new Error("Firestore database is not initialized.");
  const payload = {
    name: (name || "").trim(),
    hex: (hex || "#0d3422").trim().toLowerCase(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, COLORS_COLLECTION), payload);
  return { id: ref.id, ...payload };
}

export async function updateColor(colorId, { name, hex }) {
  if (!db || !colorId) throw new Error("Missing Firestore or color ID.");
  const payload = {
    name: (name || "").trim(),
    hex: (hex || "#0d3422").trim().toLowerCase(),
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, COLORS_COLLECTION, colorId), payload);
  return { id: colorId, ...payload };
}

export async function deleteColor(colorId) {
  if (!db || !colorId) throw new Error("Missing Firestore or color ID.");
  await deleteDoc(doc(db, COLORS_COLLECTION, colorId));
}

/* ===========================
 * TEXTURE / MATERIAL LIBRARY CRUD
 * =========================== */

export function subscribeToTextures(onUpdate, onError) {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(db, TEXTURES_COLLECTION), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onUpdate(items);
    },
    (err) => {
      console.error("Textures subscription error:", err);
      if (onError) onError(err);
      onUpdate([]);
    }
  );
}

function toFiniteNumber(value, fallback) {
  if (value === "" || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function buildTexturePayload(textureData) {
  const preset = MATERIAL_PRESETS[textureData.materialType] || MATERIAL_PRESETS.custom;
  const repeat = Math.max(1, Math.round(toFiniteNumber(textureData.repeat, preset.repeat)));

  return {
    name: (textureData.name || "").trim(),
    materialType: textureData.materialType || "leather",
    textureUrl: textureData.textureUrl || "",
    normalMapUrl: textureData.normalMapUrl || "",
    roughnessMapUrl: textureData.roughnessMapUrl || "",
    roughness: Math.min(1, Math.max(0, toFiniteNumber(textureData.roughness, preset.roughness))),
    metalness: Math.min(1, Math.max(0, toFiniteNumber(textureData.metalness, preset.metalness))),
    bumpScale: Math.min(3, Math.max(0, toFiniteNumber(textureData.bumpScale, preset.bumpScale))),
    repeat,
    sheen: Math.min(1, Math.max(0, toFiniteNumber(textureData.sheen, preset.sheen))),
    sheenRoughness: Math.min(
      1,
      Math.max(0, toFiniteNumber(textureData.sheenRoughness, preset.sheenRoughness))
    ),
    clearcoat: Math.min(1, Math.max(0, toFiniteNumber(textureData.clearcoat, preset.clearcoat))),
    clearcoatRoughness: Math.min(
      1,
      Math.max(0, toFiniteNumber(textureData.clearcoatRoughness, preset.clearcoatRoughness))
    ),
    reflectivity: Math.min(
      1,
      Math.max(0, toFiniteNumber(textureData.reflectivity, preset.reflectivity))
    ),
  };
}

export async function createTexture(textureData) {
  if (!db) throw new Error("Firestore database is not initialized.");

  const payload = {
    ...buildTexturePayload(textureData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, TEXTURES_COLLECTION), payload);
  return { id: ref.id, ...payload };
}

export async function updateTexture(textureId, textureData) {
  if (!db || !textureId) throw new Error("Missing Firestore or texture ID.");

  const payload = {
    ...buildTexturePayload(textureData),
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, TEXTURES_COLLECTION, textureId), payload);
  return { id: textureId, ...payload };
}

export async function deleteTexture(textureId) {
  if (!db || !textureId) throw new Error("Missing Firestore or texture ID.");
  await deleteDoc(doc(db, TEXTURES_COLLECTION, textureId));
}
