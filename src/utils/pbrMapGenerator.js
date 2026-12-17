import * as THREE from "three";
import { MATERIAL_PRESETS } from "../services/libraryService";
import { resolveAssetUrl } from "../services/localStorageService";

/**
 * Generates and caches realistic PBR maps (normalMap, roughnessMap, and chroma-free detailMap)
 * from uploaded material textures, connecting optional custom Normal and Roughness maps
 * seamlessly and applying consistent MeshPhysicalMaterial properties across previews and products.
 */

const derivedCanvasCache = new Map(); // textureUrl -> Promise<{ img, detailCanvas, normalCanvas, roughCanvas }>
const imageLoadCache = new Map(); // imageUrl -> Promise<HTMLImageElement>
const pbrBundleCache = new Map(); // cacheKey -> Promise<{ albedoMap, detailMap, normalMap, roughnessMap, hasCustomNormal, hasCustomRoughness }>

function toFinite(value, fallback) {
  if (value === "" || value === null || value === undefined) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function normalizeTextureConfig(texInput, { allowEmptyTextureUrl = false } = {}) {
  if (!texInput) return null;
  if (typeof texInput === "string") {
    const preset = MATERIAL_PRESETS.leather;
    return {
      materialType: "leather",
      textureUrl: resolveAssetUrl(texInput),
      normalMapUrl: "",
      roughnessMapUrl: "",
      roughness: preset.roughness,
      metalness: preset.metalness,
      bumpScale: preset.bumpScale,
      repeat: preset.repeat,
      sheen: preset.sheen,
      sheenRoughness: preset.sheenRoughness,
      clearcoat: preset.clearcoat,
      clearcoatRoughness: preset.clearcoatRoughness,
      reflectivity: preset.reflectivity,
    };
  }

  const textureUrl = resolveAssetUrl(texInput.textureUrl || "");
  if (!textureUrl && !allowEmptyTextureUrl) return null;

  const preset = MATERIAL_PRESETS[texInput.materialType] || MATERIAL_PRESETS.custom;

  return {
    ...texInput,
    materialType: texInput.materialType || "custom",
    textureUrl,
    normalMapUrl: resolveAssetUrl(texInput.normalMapUrl || ""),
    roughnessMapUrl: resolveAssetUrl(texInput.roughnessMapUrl || ""),
    roughness: Math.min(1, Math.max(0, toFinite(texInput.roughness, preset.roughness))),
    metalness: Math.min(1, Math.max(0, toFinite(texInput.metalness, preset.metalness))),
    bumpScale: Math.min(3, Math.max(0, toFinite(texInput.bumpScale, preset.bumpScale))),
    repeat: Math.max(1, Math.round(toFinite(texInput.repeat, preset.repeat))),
    sheen: Math.min(1, Math.max(0, toFinite(texInput.sheen, preset.sheen))),
    sheenRoughness: Math.min(
      1,
      Math.max(0, toFinite(texInput.sheenRoughness, preset.sheenRoughness ?? 0.65))
    ),
    clearcoat: Math.min(1, Math.max(0, toFinite(texInput.clearcoat, preset.clearcoat))),
    clearcoatRoughness: Math.min(
      1,
      Math.max(0, toFinite(texInput.clearcoatRoughness, preset.clearcoatRoughness ?? 0.15))
    ),
    reflectivity: Math.min(
      1,
      Math.max(0, toFinite(texInput.reflectivity, preset.reflectivity ?? 0.5))
    ),
  };
}

function loadImage(url) {
  if (imageLoadCache.has(url)) {
    return imageLoadCache.get(url);
  }
  const promise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  }).catch((err) => {
    imageLoadCache.delete(url);
    throw err;
  });
  imageLoadCache.set(url, promise);
  return promise;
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
 * Generates baseline tangent-space Normal Map, Roughness Map, and Luminance-Normalized Detail Map
 * from an HTMLImageElement using Sobel surface gradients.
 * Normal intensity is applied via material.normalScale so sliders respond instantaneously.
 */
function buildDerivedPbrCanvases(img) {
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
  const histogram = new Uint32Array(256);
  for (let i = 0; i < w * h; i += 1) {
    const idx = i * 4;
    const l = (0.299 * srcData[idx] + 0.587 * srcData[idx + 1] + 0.114 * srcData[idx + 2]) / 255;
    lum[i] = l;
    lumSum += l;
    const bin = Math.min(255, Math.max(0, Math.round(l * 255)));
    histogram[bin] += 1;
  }
  const totalPixels = w * h || 1;
  const meanLum = lumSum / totalPixels || 0.5;

  // Find 2nd and 98th luminance percentiles so dark or bright textures normalize cleanly
  // without amplifying noise on smooth/solid textures.
  const lowTarget = totalPixels * 0.02;
  const highTarget = totalPixels * 0.98;
  let cumulative = 0;
  let pLow = 0;
  let pHigh = 1;
  let foundLow = false;
  for (let b = 0; b < 256; b += 1) {
    cumulative += histogram[b];
    if (!foundLow && cumulative >= lowTarget) {
      pLow = b / 255;
      foundLow = true;
    }
    if (cumulative >= highTarget) {
      pHigh = b / 255;
      break;
    }
  }
  const midLum = (pLow + pHigh) * 0.5;
  const effectiveSpan = Math.max(0.2, pHigh - pLow);

  // 1. Chroma-free, normalized grayscale representation preserving surface patterns, highlights & shadows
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

    const grayVal = Math.min(1, Math.max(0, 0.5 + (lum[i] - midLum) / effectiveSpan));
    const dByte = Math.round(grayVal * 255);
    detailImg.data[idx] = dByte;
    detailImg.data[idx + 1] = dByte;
    detailImg.data[idx + 2] = dByte;
    detailImg.data[idx + 3] = srcData[idx + 3];

    const rVal = Math.min(1, Math.max(0.55, 0.88 - delta * 0.45));
    const rByte = Math.round(rVal * 255);
    roughImg.data[idx] = rByte;
    roughImg.data[idx + 1] = rByte;
    roughImg.data[idx + 2] = rByte;
    roughImg.data[idx + 3] = 255;
  }
  detailCtx.putImageData(detailImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // 3. Calibrated baseline Sobel Normal Map; depth intensity is controlled by material.normalScale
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

  const strength = 2.5;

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

function getDerivedSources(textureUrl) {
  if (derivedCanvasCache.has(textureUrl)) {
    return derivedCanvasCache.get(textureUrl);
  }
  const promise = loadImage(textureUrl)
    .then((img) => ({
      img,
      ...buildDerivedPbrCanvases(img),
    }))
    .catch((err) => {
      derivedCanvasCache.delete(textureUrl);
      throw err;
    });
  derivedCanvasCache.set(textureUrl, promise);
  return promise;
}

/**
 * Loads or generates the full PBR texture bundle for a reusable material config.
 * Supports either a plain URL string or a full material object from Firestore.
 */
export function loadPbrMaterialBundle(textureInput) {
  const config = normalizeTextureConfig(textureInput);
  if (!config || !config.textureUrl) {
    return Promise.resolve(null);
  }

  const { textureUrl, normalMapUrl, roughnessMapUrl, repeat } = config;
  const cacheKey = `${textureUrl}|${normalMapUrl}|${roughnessMapUrl}|${repeat}`;
  if (pbrBundleCache.has(cacheKey)) {
    return pbrBundleCache.get(cacheKey);
  }

  const promise = (async () => {
    const { img, detailCanvas, normalCanvas, roughCanvas } = await getDerivedSources(textureUrl);

    const albedoMap = configureTexture(new THREE.Texture(img), repeat, THREE.SRGBColorSpace);
    const detailMap = configureTexture(
      new THREE.CanvasTexture(detailCanvas),
      repeat,
      THREE.NoColorSpace
    );

    let customNormalImg = null;
    if (normalMapUrl) {
      try {
        customNormalImg = await loadImage(normalMapUrl);
      } catch (err) {
        console.warn(`Failed to load custom normal map (${normalMapUrl}), falling back to auto-generated:`, err);
      }
    }

    let customRoughImg = null;
    if (roughnessMapUrl) {
      try {
        customRoughImg = await loadImage(roughnessMapUrl);
      } catch (err) {
        console.warn(`Failed to load custom roughness map (${roughnessMapUrl}), falling back to auto-generated:`, err);
      }
    }

    const normalMap = customNormalImg
      ? configureTexture(new THREE.Texture(customNormalImg), repeat, THREE.NoColorSpace)
      : configureTexture(new THREE.CanvasTexture(normalCanvas), repeat, THREE.NoColorSpace);

    const roughnessMap = customRoughImg
      ? configureTexture(new THREE.Texture(customRoughImg), repeat, THREE.NoColorSpace)
      : configureTexture(new THREE.CanvasTexture(roughCanvas), repeat, THREE.NoColorSpace);

    return {
      albedoMap,
      detailMap,
      normalMap,
      roughnessMap,
      hasCustomNormal: Boolean(customNormalImg),
      hasCustomRoughness: Boolean(customRoughImg),
    };
  })().catch((err) => {
    pbrBundleCache.delete(cacheKey);
    throw err;
  });

  pbrBundleCache.set(cacheKey, promise);
  return promise;
}

const COLOR_RAMP_PARS_GLSL = /* glsl */ `
uniform float uUseColorRamp;
uniform vec3 uColorRampTarget;
#include <map_pars_fragment>
`;

const COLOR_RAMP_MAP_FRAGMENT_GLSL = /* glsl */ `
#ifdef USE_MAP

	vec4 sampledDiffuseColor = texture2D( map, vMapUv );

	#ifdef DECODE_VIDEO_TEXTURE

		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );

	#endif

	if ( uUseColorRamp > 0.5 ) {
		float gray = clamp( sampledDiffuseColor.r, 0.0, 1.0 );
		float t = smoothstep( 0.02, 0.98, gray );

		float baseLum = dot( uColorRampTarget, vec3( 0.2126, 0.7152, 0.0722 ) );
		float shadowScale = mix( 0.26, 0.44, smoothstep( 0.35, 0.85, baseLum ) );
		vec3 stopShadow = pow( max( uColorRampTarget, vec3( 0.0001 ) ), vec3( 1.15 ) ) * shadowScale;
		vec3 stopMid = uColorRampTarget;
		vec3 stopHighlight = clamp(
			mix( uColorRampTarget * 1.38 + vec3( 0.022 ), vec3( 1.0 ), 0.05 + 0.06 * baseLum ),
			0.0,
			1.0
		);

		vec3 rampColor = t < 0.5
			? mix( stopShadow, stopMid, t * 2.0 )
			: mix( stopMid, stopHighlight, ( t - 0.5 ) * 2.0 );

		diffuseColor.rgb = rampColor;
		diffuseColor.a *= sampledDiffuseColor.a;
	} else {
		diffuseColor *= sampledDiffuseColor;
	}

#endif
`;

/**
 * Installs a reusable GLSL Color Ramp shader hook on a MeshPhysicalMaterial.
 * Controlled via uniforms so toggling or changing colors happens in real time without recompiling.
 */
export function ensureColorRampShader(mat) {
  if (!mat) return null;
  if (!mat.userData.colorRampUniforms) {
    mat.userData.colorRampUniforms = {
      uUseColorRamp: { value: 0 },
      uColorRampTarget: { value: new THREE.Color(0xffffff) },
    };
  }

  if (!mat.userData.colorRampInstalled) {
    const prevOnBeforeCompile = mat.onBeforeCompile;
    const prevCacheKey = mat.customProgramCacheKey;

    mat.customProgramCacheKey = function () {
      const baseKey = typeof prevCacheKey === "function" ? prevCacheKey.call(this) : "";
      return `${baseKey}|pbr-color-ramp-v1`;
    };

    mat.onBeforeCompile = function (shader, renderer) {
      if (typeof prevOnBeforeCompile === "function") {
        prevOnBeforeCompile.call(this, shader, renderer);
      }
      if (!this.userData.colorRampUniforms) {
        this.userData.colorRampUniforms = {
          uUseColorRamp: { value: 0 },
          uColorRampTarget: { value: new THREE.Color(0xffffff) },
        };
      }
      shader.uniforms.uUseColorRamp = this.userData.colorRampUniforms.uUseColorRamp;
      shader.uniforms.uColorRampTarget = this.userData.colorRampUniforms.uColorRampTarget;

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <map_pars_fragment>", COLOR_RAMP_PARS_GLSL)
        .replace("#include <map_fragment>", COLOR_RAMP_MAP_FRAGMENT_GLSL);
    };

    mat.userData.colorRampInstalled = true;
    mat.needsUpdate = true;
  }

  return mat.userData.colorRampUniforms;
}

export function disableColorRampShader(mat) {
  if (mat?.userData?.colorRampUniforms) {
    mat.userData.colorRampUniforms.uUseColorRamp.value = 0;
  }
}

/**
 * Applies a PBR texture bundle and scalar surface properties onto a THREE.MeshPhysicalMaterial.
 * Shared between Admin Material Preview and Product Model3DViewer so saved configurations
 * produce the exact same appearance when applied to products.
 */
export function applyPbrToPhysicalMaterial(mat, pbrBundle, texConfig, selectedColor = "") {
  if (!mat || !texConfig) return;

  const uniforms = ensureColorRampShader(mat);

  if (pbrBundle) {
    mat.normalMap = pbrBundle.normalMap;
    mat.roughnessMap = pbrBundle.roughnessMap;
    mat.map = selectedColor ? pbrBundle.detailMap : pbrBundle.albedoMap;
  } else {
    mat.normalMap = null;
    mat.roughnessMap = null;
    mat.map = null;
  }

  const normalIntensity = Math.max(0, Number(texConfig.bumpScale ?? 1.0));
  mat.normalScale.set(normalIntensity, normalIntensity);

  mat.roughness = Math.min(1, Math.max(0, Number(texConfig.roughness ?? 0.56)));
  mat.metalness = Math.min(1, Math.max(0, Number(texConfig.metalness ?? 0.0)));
  mat.sheen = Math.min(1, Math.max(0, Number(texConfig.sheen ?? 0.0)));
  mat.sheenRoughness = Math.min(1, Math.max(0, Number(texConfig.sheenRoughness ?? 0.65)));
  mat.clearcoat = Math.min(1, Math.max(0, Number(texConfig.clearcoat ?? 0.0)));
  mat.clearcoatRoughness = Math.min(1, Math.max(0, Number(texConfig.clearcoatRoughness ?? 0.15)));
  if ("reflectivity" in mat) {
    mat.reflectivity = Math.min(1, Math.max(0, Number(texConfig.reflectivity ?? 0.5)));
  }

  mat.vertexColors = false;
  if (mat.emissive) mat.emissive.setHex(0x000000);
  if ("emissiveMap" in mat) mat.emissiveMap = null;

  if (pbrBundle && selectedColor) {
    // Use shader-based Color Ramp over the grayscale map; keep mat.color white to avoid double tinting
    if (uniforms) {
      uniforms.uUseColorRamp.value = 1;
      uniforms.uColorRampTarget.value.set(selectedColor);
    }
    mat.color.setHex(0xffffff);
    if (mat.sheenColor) mat.sheenColor.set(selectedColor);
  } else {
    if (uniforms) {
      uniforms.uUseColorRamp.value = 0;
    }
    if (selectedColor) {
      mat.color.set(selectedColor);
      if (mat.sheenColor) mat.sheenColor.set(selectedColor);
    } else {
      mat.color.setHex(pbrBundle ? 0xffffff : 0xd9d6cf);
      if (mat.sheenColor) mat.sheenColor.setHex(0xffffff);
    }
  }

  mat.needsUpdate = true;
}
