import * as THREE from "three";

/**
 * Generates realistic PBR maps (normalMap, roughnessMap, and chroma-free detailMap)
 * from a single uploaded material texture image so leather, fabric, wood, and metal
 * behave like physical 3D materials rather than flat printed stickers—and allow
 * independent color customization without mixing with the original image's hue.
 */

const pbrBundleCache = new Map(); // cacheKey -> Promise<{ albedoMap, detailMap, normalMap, roughnessMap }>

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

function configureTexture(tex, repeat, colorSpace) {
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.flipY = false;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates tangent-space Normal Map, Roughness Map, and Luminance-Normalized Detail Map
 * from an HTMLImageElement using Sobel surface gradients.
 */
function buildDerivedPbrCanvases(img, bumpStrength = 1.0) {
  // Cap working resolution to 512px for crisp detail and fast real-time generation
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(img.width || 512, img.height || 512));
  const w = Math.max(64, Math.round((img.width || 512) * scale));
  const h = Math.max(64, Math.round((img.height || 512) * scale));

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = w;
  srcCanvas.height = h;
  const srcCtx = srcCanvas.getContext("2d");
  srcCtx.drawImage(img, 0, 0, w, h);

  const srcData = srcCtx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);

  let lumSum = 0;
  for (let i = 0; i < w * h; i += 1) {
    const idx = i * 4;
    const l = (0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]) / 255;
    lum[i] = l;
    lumSum += l;
  }
  const meanLum = lumSum / (w * h) || 0.5;

  // 1. Chroma-stripped, high-neutral luminance micro-detail map
  // Keeps surface crevices/pores shading while letting any user-chosen color stay accurate
  const detailCanvas = document.createElement("canvas");
  detailCanvas.width = w;
  detailCanvas.height = h;
  const detailCtx = detailCanvas.getContext("2d");
  const detailImg = detailCtx.createImageData(w, h);

  // 2. Micro-roughness map (crevices slightly more matte, peaks slightly smoother)
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const roughCtx = roughCanvas.getContext("2d");
  const roughImg = roughCtx.createImageData(w, h);

  for (let i = 0; i < w * h; i += 1) {
    const idx = i * 4;
    const delta = lum[i] - meanLum;

    const dVal = Math.min(1, Math.max(0.68, 0.94 + delta * 0.45));
    const dByte = Math.round(dVal * 255);
    detailImg.data[idx] = dByte;
    detailImg.data[idx + 1] = dByte;
    detailImg.data[idx + 2] = dByte;
    detailImg.data[idx + 3] = 255;

    // Roughness variation centered around ~0.85 so multiplying by material.roughness feels organic
    const rVal = Math.min(1, Math.max(0.55, 0.88 - delta * 0.45));
    const rByte = Math.round(rVal * 255);
    roughImg.data[idx] = rByte;
    roughImg.data[idx + 1] = rByte;
    roughImg.data[idx + 2] = rByte;
    roughImg.data[idx + 3] = 255;
  }
  detailCtx.putImageData(detailImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // 3. Sobel Normal Map for crisp 3D depth under directional & studio lighting
  const normalCanvas = document.createElement("canvas");
  normalCanvas.width = w;
  normalCanvas.height = h;
  const normalCtx = normalCanvas.getContext("2d");
  const normalImg = normalCtx.createImageData(w, h);

  const sampleLum = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return lum[wy * w + wx];
  };

  const strength = Math.max(0.5, bumpStrength * 2.8);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sampleLum(x - 1, y - 1);
      const t = sampleLum(x, y - 1);
      const tr = sampleLum(x + 1, y - 1);
      const l = sampleLum(x - 1, y);
      const r = sampleLum(x + 1, y);
      const bl = sampleLum(x - 1, y + 1);
      const b = sampleLum(x, y + 1);
      const br = sampleLum(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      normalImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normalImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalImg.data[idx + 3] = 255;
    }
  }
  normalCtx.putImageData(normalImg, 0, 0);

  return { detailCanvas, normalCanvas, roughCanvas };
}

/**
 * Loads or generates the full PBR texture bundle for a reusable material config.
 * Supports either a plain URL string or a full material object from Firestore.
 */
export function loadPbrMaterialBundle(textureInput) {
  const config =
    typeof textureInput === "string"
      ? { textureUrl: textureInput, repeat: 2, bumpScale: 1.0 }
      : textureInput || {};

  const {
    textureUrl = "",
    normalMapUrl = "",
    roughnessMapUrl = "",
    repeat = 2,
    bumpScale = 1.0,
  } = config;

  const cacheKey = `${textureUrl}|${normalMapUrl}|${roughnessMapUrl}|${repeat}|${bumpScale}`;
  if (pbrBundleCache.has(cacheKey)) {
    return pbrBundleCache.get(cacheKey);
  }

  const promise = (async () => {
    const texLoader = new THREE.TextureLoader();

    const loadThreeTex = (url, colorSpace) =>
      new Promise((resolve, reject) => {
        texLoader.load(
          url,
          (t) => resolve(configureTexture(t, repeat, colorSpace)),
          undefined,
          reject
        );
      });

    if (!textureUrl) {
      return null;
    }

    const img = await loadImage(textureUrl);
    const albedoMap = configureTexture(new THREE.Texture(img), repeat, THREE.SRGBColorSpace);

    const { detailCanvas, normalCanvas, roughCanvas } = buildDerivedPbrCanvases(img, bumpScale);
    const detailMap = configureTexture(
      new THREE.CanvasTexture(detailCanvas),
      repeat,
      THREE.SRGBColorSpace
    );

    const normalMap = normalMapUrl
      ? await loadThreeTex(normalMapUrl, THREE.NoColorSpace)
      : configureTexture(new THREE.CanvasTexture(normalCanvas), repeat, THREE.NoColorSpace);

    const roughnessMap = roughnessMapUrl
      ? await loadThreeTex(roughnessMapUrl, THREE.NoColorSpace)
      : configureTexture(new THREE.CanvasTexture(roughCanvas), repeat, THREE.NoColorSpace);

    return {
      albedoMap,
      detailMap,
      normalMap,
      roughnessMap,
    };
  })().catch((err) => {
    pbrBundleCache.delete(cacheKey);
    throw err;
  });

  pbrBundleCache.set(cacheKey, promise);
  return promise;
}
