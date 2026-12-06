import fs from "fs";
import path from "path";

// Store uploaded assets inside `public/uploads` so `npm run build` copies them
// into `dist/uploads` and they load automatically when deployed anywhere.
export const UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads");
export const ALLOWED_FOLDERS = ["images", "models", "textures", "assets"];

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".obj": "text/plain",
  ".fbx": "application/octet-stream",
  ".usdz": "model/vnd.usdz+zip",
  ".bin": "application/octet-stream",
  ".hdr": "application/octet-stream",
  ".exr": "application/octet-stream",
  ".mtl": "text/plain",
  ".json": "application/json",
  ".pdf": "application/pdf",
};

/**
 * Ensures public/uploads and its category subdirectories exist on disk.
 */
export function ensureUploadDirs() {
  if (!fs.existsSync(UPLOAD_ROOT)) {
    fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
  }
  for (const folder of ALLOWED_FOLDERS) {
    const dir = path.join(UPLOAD_ROOT, folder);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

/**
 * Resolves a safe folder name based on explicit folder param or file extension.
 */
export function resolveTargetFolder(requestedFolder, ext) {
  if (requestedFolder && ALLOWED_FOLDERS.includes(requestedFolder)) {
    return requestedFolder;
  }
  const lower = (ext || "").toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif"].includes(lower)) {
    return "images";
  }
  if ([".glb", ".gltf", ".obj", ".fbx", ".usdz"].includes(lower)) {
    return "models";
  }
  if ([".hdr", ".exr", ".bin", ".mtl"].includes(lower)) {
    return "textures";
  }
  return "assets";
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

function sanitizeFileName(rawName) {
  const base = path.basename(rawName || "file");
  return base.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Shared Node HTTP middleware for saving uploaded files into `public/uploads/`,
 * listing, deleting, and serving them in dev & preview modes.
 */
export function createLocalStorageMiddleware() {
  ensureUploadDirs();

  return (req, res, next) => {
    const parsedUrl = new URL(req.url, "http://localhost");
    const pathname = decodeURIComponent(parsedUrl.pathname);

    // 1. Serve files from public/uploads via /uploads/<folder>/<filename>
    //    (also supports legacy /local-uploads/ prefix seamlessly)
    if (
      req.method === "GET" &&
      (pathname.startsWith("/uploads/") || pathname.startsWith("/local-uploads/"))
    ) {
      const relativePath = pathname.replace(/^\/(uploads|local-uploads)\//, "");
      const resolvedPath = path.resolve(UPLOAD_ROOT, relativePath);

      if (!resolvedPath.startsWith(UPLOAD_ROOT + path.sep)) {
        return sendJson(res, 403, { error: "Access denied" });
      }

      if (!fs.existsSync(resolvedPath) || fs.statSync(resolvedPath).isDirectory()) {
        return sendJson(res, 404, { error: "File not found in public/uploads" });
      }

      const stat = fs.statSync(resolvedPath);
      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = MIME_TYPES[ext] || "application/octet-stream";

      res.statusCode = 200;
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Length", stat.size);
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cache-Control", "public, max-age=31536000");

      const stream = fs.createReadStream(resolvedPath);
      stream.on("error", (err) => {
        console.error("Error streaming uploaded file:", err);
        if (!res.headersSent) {
          sendJson(res, 500, { error: "Failed to read file" });
        }
      });
      stream.pipe(res);
      return;
    }

    // 2. Upload file directly into public/uploads/<folder>/: POST /api/local-upload
    if (req.method === "POST" && pathname === "/api/local-upload") {
      ensureUploadDirs();

      const headerName = req.headers["x-file-name"]
        ? decodeURIComponent(String(req.headers["x-file-name"]))
        : "";
      const queryName = parsedUrl.searchParams.get("filename") || "";
      const originalName = sanitizeFileName(headerName || queryName || `upload_${Date.now()}`);
      const ext = path.extname(originalName);
      const requestedFolder =
        parsedUrl.searchParams.get("folder") || String(req.headers["x-file-folder"] || "");
      const folder = resolveTargetFolder(requestedFolder, ext);

      const uniqueName = `${Date.now()}_${originalName}`;
      const targetDir = path.join(UPLOAD_ROOT, folder);
      const targetPath = path.join(targetDir, uniqueName);

      if (!targetPath.startsWith(targetDir + path.sep)) {
        return sendJson(res, 403, { error: "Invalid destination path" });
      }

      const writeStream = fs.createWriteStream(targetPath);
      let byteCount = 0;

      req.on("data", (chunk) => {
        byteCount += chunk.length;
      });

      req.on("error", (err) => {
        console.error("Upload request stream error:", err);
        writeStream.destroy();
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
        if (!res.headersSent) {
          sendJson(res, 500, { error: `Upload stream failed: ${err.message}` });
        }
      });

      writeStream.on("error", (err) => {
        console.error("Disk write error:", err);
        if (!res.headersSent) {
          sendJson(res, 500, { error: `Failed to save file in public/uploads: ${err.message}` });
        }
      });

      writeStream.on("finish", () => {
        const publicUrl = `/uploads/${folder}/${encodeURIComponent(uniqueName)}`;
        sendJson(res, 200, {
          success: true,
          fileName: uniqueName,
          originalName,
          folder,
          size: byteCount,
          mimeType: MIME_TYPES[ext.toLowerCase()] || "application/octet-stream",
          url: publicUrl,
          localPath: targetPath,
        });
      });

      req.pipe(writeStream);
      return;
    }

    // 3. List all stored files in public/uploads: GET /api/local-files
    if (req.method === "GET" && pathname === "/api/local-files") {
      ensureUploadDirs();
      const files = [];

      for (const folder of ALLOWED_FOLDERS) {
        const folderPath = path.join(UPLOAD_ROOT, folder);
        if (!fs.existsSync(folderPath)) continue;

        const entries = fs.readdirSync(folderPath);
        for (const entry of entries) {
          const fullPath = path.join(folderPath, entry);
          const stat = fs.statSync(fullPath);
          if (!stat.isFile()) continue;

          const ext = path.extname(entry).toLowerCase();
          files.push({
            fileName: entry,
            folder,
            relativePath: `${folder}/${entry}`,
            size: stat.size,
            mimeType: MIME_TYPES[ext] || "application/octet-stream",
            url: `/uploads/${folder}/${encodeURIComponent(entry)}`,
            localPath: fullPath,
            updatedAt: stat.mtime.toISOString(),
          });
        }
      }

      files.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      return sendJson(res, 200, {
        storageRoot: UPLOAD_ROOT,
        files,
      });
    }

    // 4. Delete a file from public/uploads: DELETE /api/local-files?path=folder/name
    if (req.method === "DELETE" && pathname === "/api/local-files") {
      const rel = parsedUrl.searchParams.get("path");
      if (!rel) {
        return sendJson(res, 400, { error: "Missing 'path' query parameter" });
      }

      const targetPath = path.resolve(UPLOAD_ROOT, rel);
      if (!targetPath.startsWith(UPLOAD_ROOT + path.sep)) {
        return sendJson(res, 403, { error: "Access denied" });
      }

      if (!fs.existsSync(targetPath)) {
        return sendJson(res, 404, { error: "File not found" });
      }

      fs.unlinkSync(targetPath);
      return sendJson(res, 200, { success: true, deleted: rel });
    }

    next();
  };
}
