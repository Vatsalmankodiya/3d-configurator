import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { loadPbrMaterialBundle } from "../utils/pbrMapGenerator";
import { resolveAssetUrl } from "../services/localStorageService";
import { Box, AlertCircle, RotateCw } from "lucide-react";

/**
 * Converts a MeshStandardMaterial (from GLTFLoader) into a MeshPhysicalMaterial
 * while preserving all original maps and PBR scalars so sheen, clearcoat, and
 * realistic material presets work across any GLB model.
 */
function upgradeToPhysicalMaterial(srcMat) {
  if (!srcMat) {
    return new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6 });
  }
  const base = Array.isArray(srcMat) ? srcMat[0] : srcMat;
  if (base.isMeshPhysicalMaterial) {
    return base.clone();
  }

  const phys = new THREE.MeshPhysicalMaterial({
    color: base.color ? base.color.clone() : new THREE.Color(0xffffff),
    map: base.map || null,
    normalMap: base.normalMap || null,
    normalScale: base.normalScale ? base.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: base.roughnessMap || null,
    metalnessMap: base.metalnessMap || null,
    aoMap: base.aoMap || null,
    aoMapIntensity: base.aoMapIntensity ?? 1,
    bumpMap: base.bumpMap || null,
    bumpScale: base.bumpScale ?? 1,
    roughness: base.roughness ?? 0.6,
    metalness: base.metalness ?? 0.0,
    emissive: base.emissive ? base.emissive.clone() : new THREE.Color(0x000000),
    emissiveMap: base.emissiveMap || null,
    emissiveIntensity: base.emissiveIntensity ?? 1,
    vertexColors: Boolean(base.vertexColors),
    transparent: Boolean(base.transparent),
    opacity: base.opacity ?? 1,
    side: base.side ?? THREE.FrontSide,
    envMapIntensity: 0.9,
  });

  return phys;
}

/**
 * Normalizes texture input (string URL or full Firestore material object)
 */
function normalizeTextureConfig(texInput) {
  if (!texInput) return null;
  if (typeof texInput === "string") {
    return {
      textureUrl: resolveAssetUrl(texInput),
      normalMapUrl: "",
      roughnessMapUrl: "",
      roughness: 0.56,
      metalness: 0.02,
      bumpScale: 1.15,
      repeat: 3,
      sheen: 0.25,
      clearcoat: 0.08,
    };
  }
  if (!texInput.textureUrl) return null;
  return {
    ...texInput,
    textureUrl: resolveAssetUrl(texInput.textureUrl),
    normalMapUrl: resolveAssetUrl(texInput.normalMapUrl || ""),
    roughnessMapUrl: resolveAssetUrl(texInput.roughnessMapUrl || ""),
    roughness: Number(texInput.roughness ?? 0.56),
    metalness: Number(texInput.metalness ?? 0.02),
    bumpScale: Number(texInput.bumpScale ?? 1.15),
    repeat: Number(texInput.repeat ?? 3) || 1,
    sheen: Number(texInput.sheen ?? 0.2),
    clearcoat: Number(texInput.clearcoat ?? 0.08),
  };
}

/**
 * Interactive 3D Viewer for .glb models.
 * Supports independent per-part PBR texture materials + color customization:
 *   partTextures = { [partId]: textureObjectOrUrl }
 *   partColors   = { [partId]: hexColor }
 */
export const Model3DViewer = ({
  modelUrl,
  partTextures = {},
  partColors = {},
  onPartsDetected,
  className = "h-80 sm:h-96",
}) => {
  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const meshRegistryRef = useRef(new Map());
  const partTexturesRef = useRef(partTextures);
  const partColorsRef = useRef(partColors);
  const onPartsDetectedRef = useRef(onPartsDetected);

  const [status, setStatus] = useState("loading");
  const [errorMsg, setErrorMsg] = useState("");
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    partTexturesRef.current = partTextures;
  }, [partTextures]);

  useEffect(() => {
    partColorsRef.current = partColors;
  }, [partColors]);

  useEffect(() => {
    onPartsDetectedRef.current = onPartsDetected;
  }, [onPartsDetected]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const applyCustomizations = (texturesMap, colorsMap) => {
    const registry = meshRegistryRef.current;
    if (!registry || registry.size === 0) return;

    const applyMaterialState = (entry, pbrBundle, texConfig, selectedColor) => {
      const {
        mesh,
        originalMap,
        originalNormalMap,
        originalNormalScale,
        originalRoughnessMap,
        originalRoughness,
        originalMetalness,
        originalColor,
        originalVertexColors,
        originalEmissive,
        originalEmissiveMap,
        originalSheen,
        originalSheenColor,
        originalClearcoat,
      } = entry;

      const mat = mesh.material;
      if (!mat) return;

      if (pbrBundle && texConfig) {
        // PBR Material active (e.g., Leather, Fabric, Wood, Metal)
        mat.normalMap = pbrBundle.normalMap;
        const scaleVal = Math.max(0.2, texConfig.bumpScale ?? 1.0);
        mat.normalScale.set(scaleVal, scaleVal);
        mat.roughnessMap = pbrBundle.roughnessMap;
        mat.roughness = texConfig.roughness ?? 0.56;
        mat.metalness = texConfig.metalness ?? 0.02;
        mat.sheen = texConfig.sheen ?? 0.0;
        mat.clearcoat = texConfig.clearcoat ?? 0.0;
        mat.vertexColors = false;
        if (mat.emissive) mat.emissive.setHex(0x000000);
        if ("emissiveMap" in mat) mat.emissiveMap = null;

        if (selectedColor) {
          // Independent color + PBR surface details:
          // Use chroma-stripped detailMap so original photo color NEVER bleeds into selectedColor
          mat.map = pbrBundle.detailMap;
          mat.color.set(selectedColor);
          if (mat.sheenColor) mat.sheenColor.set(selectedColor);
        } else {
          // Texture's natural uploaded appearance + full PBR normal & roughness maps
          mat.map = pbrBundle.albedoMap;
          mat.color.setHex(0xffffff);
          if (mat.sheenColor) mat.sheenColor.setHex(0xffffff);
        }
      } else if (selectedColor) {
        // Solid Color only (no material texture selected):
        // Remove original diffuse map & vertex colors so selectedColor replaces original color accurately
        mat.map = null;
        mat.normalMap = originalNormalMap;
        if (originalNormalScale) mat.normalScale.copy(originalNormalScale);
        mat.roughnessMap = originalRoughnessMap;
        mat.roughness = originalRoughness;
        mat.metalness = originalMetalness;
        mat.sheen = originalSheen;
        mat.clearcoat = originalClearcoat;
        mat.vertexColors = false;
        if (mat.emissive) mat.emissive.setHex(0x000000);
        if ("emissiveMap" in mat) mat.emissiveMap = null;
        mat.color.set(selectedColor);
        if (mat.sheenColor) mat.sheenColor.set(selectedColor);
      } else {
        // Default / Original state: restore exact original GLB material
        mat.map = originalMap;
        mat.normalMap = originalNormalMap;
        if (originalNormalScale) mat.normalScale.copy(originalNormalScale);
        mat.roughnessMap = originalRoughnessMap;
        mat.roughness = originalRoughness;
        mat.metalness = originalMetalness;
        mat.sheen = originalSheen;
        if (originalSheenColor && mat.sheenColor) mat.sheenColor.copy(originalSheenColor);
        mat.clearcoat = originalClearcoat;
        mat.vertexColors = originalVertexColors;
        if (originalColor) mat.color.copy(originalColor);
        if (originalEmissive && mat.emissive) mat.emissive.copy(originalEmissive);
        if ("emissiveMap" in mat) mat.emissiveMap = originalEmissiveMap;
      }

      mat.needsUpdate = true;
    };

    registry.forEach((entry, partId) => {
      const texConfig = normalizeTextureConfig(texturesMap?.[partId]);
      const selectedColor = colorsMap?.[partId] || "";

      if (!texConfig) {
        applyMaterialState(entry, null, null, selectedColor);
        return;
      }

      const expectedUrl = texConfig.textureUrl;

      loadPbrMaterialBundle(texConfig)
        .then((bundle) => {
          const latestConfig = normalizeTextureConfig(partTexturesRef.current?.[partId]);
          if ((latestConfig?.textureUrl || "") !== expectedUrl) return;
          const latestColor = partColorsRef.current?.[partId] || "";
          applyMaterialState(entry, bundle, latestConfig, latestColor);
        })
        .catch((err) => {
          console.error(`Failed to prepare PBR material for ${partId}:`, err);
        });
    });
  };

  // Load GLB model whenever modelUrl changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !modelUrl) return;

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 350;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f5f5f2");

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(2.5, 1.8, 3.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;

    // Studio IBL Environment so leather, wood, fabric, and metal react realistically to light
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Neutral white studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8e8e8, 0.9);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight(0xffffff, 1.45);
    mainDirLight.position.set(5, 8, 5);
    scene.add(mainDirLight);

    const fillDirLight = new THREE.DirectionalLight(0xffffff, 0.65);
    fillDirLight.position.set(-5, 3, -5);
    scene.add(fillDirLight);

    const grid = new THREE.GridHelper(6, 12, 0xcbd5ce, 0xe5e7eb);
    grid.position.y = -0.01;
    scene.add(grid);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.4;
    controlsRef.current = controls;

    meshRegistryRef.current = new Map();
    let disposed = false;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const root = gltf.scene;

        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.0 / maxDim;

        root.scale.setScalar(scale);
        root.position.x = -center.x * scale;
        root.position.y = -box.min.y * scale;
        root.position.z = -center.z * scale;

        let meshIndex = 0;
        const detectedList = [];

        root.traverse((node) => {
          if (node.isMesh) {
            const partId = `part_${meshIndex}`;
            const rawName =
              node.name?.trim() ||
              (node.parent &&
              node.parent.name &&
              !["Scene", "RootNode"].includes(node.parent.name)
                ? node.parent.name.trim()
                : "");
            const partName = rawName
              ? rawName.replace(/[_-]+/g, " ")
              : `Part ${meshIndex + 1}`;

            const physMat = upgradeToPhysicalMaterial(node.material);
            node.material = physMat;

            meshRegistryRef.current.set(partId, {
              mesh: node,
              originalMap: physMat.map || null,
              originalNormalMap: physMat.normalMap || null,
              originalNormalScale: physMat.normalScale ? physMat.normalScale.clone() : new THREE.Vector2(1, 1),
              originalRoughnessMap: physMat.roughnessMap || null,
              originalRoughness: physMat.roughness ?? 0.6,
              originalMetalness: physMat.metalness ?? 0.0,
              originalColor: physMat.color ? physMat.color.clone() : new THREE.Color(0xffffff),
              originalVertexColors: Boolean(physMat.vertexColors),
              originalEmissive: physMat.emissive ? physMat.emissive.clone() : null,
              originalEmissiveMap: physMat.emissiveMap || null,
              originalSheen: physMat.sheen ?? 0.0,
              originalSheenColor: physMat.sheenColor ? physMat.sheenColor.clone() : null,
              originalClearcoat: physMat.clearcoat ?? 0.0,
            });

            detectedList.push({
              partId,
              partName,
              meshIndex,
              allowedColorIds: [],
              defaultColorId: "",
              allowedTextureIds: [],
              defaultTextureId: "",
              textures: [],
            });
            meshIndex += 1;
          }
        });

        scene.add(root);
        controls.target.set(0, (size.y * scale) / 2, 0);
        controls.update();

        if (typeof onPartsDetectedRef.current === "function") {
          onPartsDetectedRef.current(detectedList);
        }

        applyCustomizations(partTexturesRef.current, partColorsRef.current);
        setStatus("ready");
      },
      undefined,
      (err) => {
        if (disposed) return;
        console.error("Error loading GLB model:", err);
        setStatus("error");
        setErrorMsg("Unable to load 3D model. Ensure a valid .glb file was uploaded.");
      }
    );

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    };

    window.addEventListener("resize", handleResize);
    let resizeObserver = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    }

    let animId;
    const animate = () => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.removeEventListener("resize", handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      cancelAnimationFrame(animId);
      controls.dispose();
      envRenderTarget.dispose();
      renderer.dispose();
      meshRegistryRef.current.clear();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  // Real-time update whenever user selects a texture or color for any part
  useEffect(() => {
    if (status === "ready") {
      applyCustomizations(partTextures, partColors);
    }
  }, [partTextures, partColors, status]);

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden border border-neutral-200 bg-[#f5f5f2] ${className}`}
    >
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Overlay */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
        <span className="inline-flex items-center gap-1.5 bg-white/90 backdrop-blur-sm text-[#0d3422] text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md border border-neutral-200/70 shadow-sm">
          <Box size={12} /> 3D Preview
        </span>

        {status === "ready" && (
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            className="pointer-events-auto inline-flex items-center gap-1 bg-white/90 hover:bg-white text-neutral-700 text-[10px] font-semibold px-2.5 py-1 rounded-md border border-neutral-200/70 shadow-sm transition"
          >
            <RotateCw size={11} className={autoRotate ? "animate-spin" : ""} />
            {autoRotate ? "Auto-Spin On" : "Auto-Spin Off"}
          </button>
        )}
      </div>

      {/* Loading Overlay */}
      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f5f5f2]/90">
          <div className="w-7 h-7 border-2 border-[#0d3422] border-t-transparent rounded-full animate-spin" />
          <p className="text-[11px] font-medium text-neutral-600 mt-2">
            Loading 3D model...
          </p>
        </div>
      )}

      {/* Error Overlay */}
      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f5f5f2] p-6 text-center">
          <AlertCircle size={26} className="text-amber-700 mb-2" />
          <p className="text-xs font-semibold text-neutral-800">3D Preview Unavailable</p>
          <p className="text-[11px] text-neutral-500 mt-1 max-w-xs">{errorMsg}</p>
        </div>
      )}

      {status === "ready" && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none">
          <span className="bg-neutral-900/65 text-white text-[10px] px-2.5 py-1 rounded-full backdrop-blur-sm">
            Drag to rotate • Scroll to zoom
          </span>
        </div>
      )}
    </div>
  );
};
