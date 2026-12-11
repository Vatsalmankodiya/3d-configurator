import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../firebase/config";

const PRODUCTS_COLLECTION = "products";
const ORDERS_COLLECTION = "orders";
const USERS_COLLECTION = "users";

/**
 * Subscribe to Firestore products in real time.
 * Displays ONLY products uploaded by the Admin in Firestore (no static products).
 */
export function subscribeToProducts(onUpdate, onError) {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(db, PRODUCTS_COLLECTION), orderBy("createdAt", "desc"));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data(),
      }));
      onUpdate(items);
    },
    (error) => {
      console.error("Firestore products subscription error:", error);
      if (onError) onError(error);
      onUpdate([]);
    }
  );
}

/**
 * Fetch a single product document directly from Firestore by ID.
 */
export async function getProductById(productId) {
  if (!db || !productId) return null;

  const docSnap = await getDoc(doc(db, PRODUCTS_COLLECTION, productId));
  if (!docSnap.exists()) return null;

  return { id: docSnap.id, ...docSnap.data() };
}

/**
 * Create a new product record in Firestore.
 */
export async function createFirestoreProduct(productData) {
  if (!db) {
    throw new Error("Firestore database is not initialized.");
  }

  const images = Array.isArray(productData.images) ? productData.images.filter(Boolean) : [];

  const payload = {
    name: (productData.name || "").trim(),
    category: (productData.category || "").trim() || "Uncategorized",
    price: Number(productData.price) || 0,
    description: (productData.description || "").trim(),
    images,
    image: images[0] || "",
    modelUrl: productData.modelUrl || "",
    parts: Array.isArray(productData.parts) ? productData.parts : [],
    createdBy: productData.createdBy || "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, PRODUCTS_COLLECTION), payload);
  return { id: docRef.id, ...payload };
}

/**
 * Update an existing product record in Firestore.
 */
export async function updateFirestoreProduct(productId, productData) {
  if (!db || !productId) {
    throw new Error("Firestore database or product ID is missing.");
  }

  const images = Array.isArray(productData.images) ? productData.images.filter(Boolean) : [];

  const payload = {
    name: (productData.name || "").trim(),
    category: (productData.category || "").trim() || "Uncategorized",
    price: Number(productData.price) || 0,
    description: (productData.description || "").trim(),
    images,
    image: images[0] || "",
    modelUrl: productData.modelUrl || "",
    parts: Array.isArray(productData.parts) ? productData.parts : [],
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, PRODUCTS_COLLECTION, productId), payload);
  return { id: productId, ...payload };
}

/**
 * Delete a product document from Firestore.
 */
export async function deleteFirestoreProduct(productId) {
  if (!db) {
    throw new Error("Firestore database is not initialized.");
  }
  await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
}

/**
 * Save a user order into Firestore `orders` collection.
 */
export async function createFirestoreOrder(orderData) {
  if (!db) {
    throw new Error("Firestore database is not initialized.");
  }

  const payload = {
    userId: orderData.userId,
    customerName: orderData.customerName,
    customerEmail: orderData.customerEmail,
    shippingAddress: orderData.shippingAddress,
    items: orderData.items.map((item) => ({
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      image: item.image || item.images?.[0] || "",
      selectedTextures: item.selectedTextures || {},
      selectedColors: item.selectedColors || {},
    })),
    total: Number(orderData.total) || 0,
    status: "confirmed",
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, ORDERS_COLLECTION), payload);
  return { id: docRef.id, ...payload };
}

/**
 * Subscribe to all orders in Firestore (Admin overview & orders page).
 */
export function subscribeToAllOrders(onUpdate, onError) {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  const q = query(collection(db, ORDERS_COLLECTION), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snapshot) => {
      const orders = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onUpdate(orders);
    },
    (error) => {
      console.warn("Orders subscription warning:", error.message);
      if (onError) onError(error);
      onUpdate([]);
    }
  );
}

/**
 * Subscribe to all registered users in Firestore (Admin overview & users page).
 */
export function subscribeToAllUsers(onUpdate, onError) {
  if (!db) {
    onUpdate([]);
    return () => {};
  }

  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snapshot) => {
      const users = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      onUpdate(users);
    },
    (error) => {
      console.warn("Users subscription warning:", error.message);
      if (onError) onError(error);
      onUpdate([]);
    }
  );
}
