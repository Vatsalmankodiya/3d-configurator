import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  loadPbrMaterialBundle,
  normalizeTextureConfig,
  applyPbrToPhysicalMaterial,
  ensureColorRampShader,
  disableColorRampShader,
} from "../utils/pbrMapGenerator";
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

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const center = size / 2;
  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0.0, "rgba(18, 24, 20, 0.24)");
  grad.addColorStop(0.45, "rgba(18, 24, 20, 0.11)");
  grad.addColorStop(0.78, "rgba(18, 24, 20, 0.03)");
  grad.addColorStop(1.0, "rgba(18, 24, 20, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
        originalSheenRoughness,
        originalSheenColor,
        originalClearcoat,
        originalClearcoatRoughness,
        originalReflectivity,
      } = entry;

      const mat = mesh.material;
      if (!mat) return;

      if (pbrBundle && texConfig) {
        applyPbrToPhysicalMaterial(mat, pbrBundle, texConfig, selectedColor);
        return;
      } else if (selectedColor) {
        // Solid Color only (no material texture selected):
        // Remove original diffuse map & vertex colors so selectedColor replaces original color accurately
        disableColorRampShader(mat);
        mat.map = null;
        mat.normalMap = originalNormalMap;
        if (originalNormalScale) mat.normalScale.copy(originalNormalScale);
        mat.roughnessMap = originalRoughnessMap;
        mat.roughness = originalRoughness;
        mat.metalness = originalMetalness;
        mat.sheen = originalSheen;
        mat.sheenRoughness = originalSheenRoughness;
        mat.clearcoat = originalClearcoat;
        mat.clearcoatRoughness = originalClearcoatRoughness;
        if ("reflectivity" in mat) mat.reflectivity = originalReflectivity;
        mat.vertexColors = false;
        if (mat.emissive) mat.emissive.setHex(0x000000);
        if ("emissiveMap" in mat) mat.emissiveMap = null;
        mat.color.set(selectedColor);
        if (mat.sheenColor) mat.sheenColor.set(selectedColor);
      } else {
        // Default / Original state: restore exact original GLB material
        disableColorRampShader(mat);
        mat.map = originalMap;
        mat.normalMap = originalNormalMap;
        if (originalNormalScale) mat.normalScale.copy(originalNormalScale);
        mat.roughnessMap = originalRoughnessMap;
        mat.roughness = originalRoughness;
        mat.metalness = originalMetalness;
        mat.sheen = originalSheen;
        mat.sheenRoughness = originalSheenRoughness;
        if (originalSheenColor && mat.sheenColor) mat.sheenColor.copy(originalSheenColor);
        mat.clearcoat = originalClearcoat;
        mat.clearcoatRoughness = originalClearcoatRoughness;
        if ("reflectivity" in mat) mat.reflectivity = originalReflectivity;
        mat.vertexColors = originalVertexColors;
        if (originalColor) mat.color.copy(originalColor);
        if (originalEmissive && mat.emissive) mat.emissive.copy(originalEmissive);
        if ("emissiveMap" in mat) mat.emissiveMap = originalEmissiveMap;
      }

      mat.needsUpdate = true;
    };

    const getBundleKey = (cfg) =>
      cfg
        ? `${cfg.textureUrl}|${cfg.normalMapUrl}|${cfg.roughnessMapUrl}|${cfg.repeat}`
        : "";

    registry.forEach((entry, partId) => {
      const texConfig = normalizeTextureConfig(texturesMap?.[partId]);
      const selectedColor = colorsMap?.[partId] || "";

      if (!texConfig) {
        applyMaterialState(entry, null, null, selectedColor);
        return;
      }

      const expectedKey = getBundleKey(texConfig);

      loadPbrMaterialBundle(texConfig)
        .then((bundle) => {
          const latestConfig = normalizeTextureConfig(partTexturesRef.current?.[partId]);
          if (getBundleKey(latestConfig) !== expectedKey) return;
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
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    // Studio IBL Environment so leather, wood, fabric, and metal react realistically to light
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Neutral white studio lighting with soft realistic shadows
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8e8e8, 0.9);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight(0xffffff, 1.45);
    mainDirLight.position.set(3.5, 6.5, 4.0);
    mainDirLight.castShadow = true;
    mainDirLight.shadow.mapSize.set(2048, 2048);
    mainDirLight.shadow.camera.near = 0.5;
    mainDirLight.shadow.camera.far = 18;
    mainDirLight.shadow.camera.left = -2.8;
    mainDirLight.shadow.camera.right = 2.8;
    mainDirLight.shadow.camera.top = 2.8;
    mainDirLight.shadow.camera.bottom = -2.8;
    mainDirLight.shadow.bias = -0.0003;
    mainDirLight.shadow.normalBias = 0.02;
    mainDirLight.shadow.radius = 4;
    scene.add(mainDirLight);

    const fillDirLight = new THREE.DirectionalLight(0xffffff, 0.65);
    fillDirLight.position.set(-5, 3, -5);
    scene.add(fillDirLight);

    // Transparent studio floor receivers: directional cast shadow + soft ambient contact shadow
    const shadowPlaneGeo = new THREE.PlaneGeometry(16, 16);
    const shadowPlaneMat = new THREE.ShadowMaterial({
      color: 0x111814,
      opacity: 0.22,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.001;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const contactShadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(1, 1);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
    });
    const contactShadowPlane = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadowPlane.rotation.x = -Math.PI / 2;
    contactShadowPlane.position.y = -0.003;
    contactShadowPlane.visible = false;
    scene.add(contactShadowPlane);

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
            node.castShadow = true;
            node.receiveShadow = true;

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
            ensureColorRampShader(physMat);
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
              originalSheenRoughness: physMat.sheenRoughness ?? 1.0,
              originalSheenColor: physMat.sheenColor ? physMat.sheenColor.clone() : null,
              originalClearcoat: physMat.clearcoat ?? 0.0,
              originalClearcoatRoughness: physMat.clearcoatRoughness ?? 0.0,
              originalReflectivity: "reflectivity" in physMat ? physMat.reflectivity : 0.5,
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

        const footprintX = Math.max(0.8, size.x * scale);
        const footprintZ = Math.max(0.8, size.z * scale);
        contactShadowPlane.scale.set(footprintX * 1.45, footprintZ * 1.45, 1);
        contactShadowPlane.visible = true;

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
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      contactShadowTex.dispose();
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
