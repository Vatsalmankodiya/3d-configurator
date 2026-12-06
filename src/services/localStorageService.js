/**
 * Local PC File Storage Service
 * -----------------------------
 * Uploads images, 3D models (.glb, .gltf, .obj), textures, and other files
 * directly into `public/uploads/` via the local server API so Vite includes
 * all assets in production builds (`dist/uploads/`) for deployment anywhere.
 */

/**
 * Normalizes asset URLs (maps legacy `/local-uploads/...` paths to `/uploads/...`).
 */
export function resolveAssetUrl(url = "") {
  if (!url) return "";
  if (url.startsWith("/local-uploads/")) {
    return url.replace("/local-uploads/", "/uploads/");
  }
  return url;
}

/**
 * Determine logical folder based on file extension.
 */
export function inferAssetFolder(fileName = "") {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (["jpg", "jpeg", "png", "webp", "gif", "svg", "avif"].includes(ext)) {
    return "images";
  }
  if (["glb", "gltf", "obj", "fbx", "usdz"].includes(ext)) {
    return "models";
  }
  if (["hdr", "exr", "bin", "mtl"].includes(ext)) {
    return "textures";
  }
  return "assets";
}

/**
 * Upload any file directly to the local PC storage folder with live progress.
 *
 * @param {File} file
 * @param {Object} options
 * @param {'images'|'models'|'textures'|'assets'} [options.folder]
 * @param {(percent: number) => void} [options.onProgress]
 * @returns {Promise<{url: string, fileName: string, originalName: string, folder: string, size: number, mimeType: string, localPath: string}>}
 */
export function uploadFileLocally(file, options = {}) {
  if (!file) {
    return Promise.reject(new Error("No file selected for upload."));
  }

  const folder = options.folder || inferAssetFolder(file.name);
  const endpoint = `/api/local-upload?folder=${encodeURIComponent(folder)}&filename=${encodeURIComponent(file.name)}`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint, true);
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(file.name));
    xhr.setRequestHeader("X-File-Folder", folder);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof options.onProgress === "function") {
        const percent = Math.round((event.loaded / event.total) * 100);
        options.onProgress(percent);
      }
    };

    xhr.onload = () => {
      try {
        const response = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 200 && xhr.status < 300 && response.success) {
          resolve(response);
        } else {
          reject(new Error(response.error || `Upload failed with status ${xhr.status}`));
        }
      } catch {
        reject(new Error("Unexpected server response while uploading file locally."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Could not reach the local file server. Make sure the app is running via npm run dev or npm run preview."));
    };

    xhr.send(file);
  });
}

/**
 * Retrieve the list of all files stored locally on the PC.
 */
export async function listLocalFiles() {
  const res = await fetch("/api/local-files");
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to list local files.");
  }
  return data;
}

/**
 * Delete a file from local PC storage.
 */
export async function deleteLocalFile(relativePath) {
  const res = await fetch(`/api/local-files?path=${encodeURIComponent(relativePath)}`, {
    method: "DELETE",
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to delete local file.");
  }
  return data;
}

export function formatBytes(bytes = 0) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}
