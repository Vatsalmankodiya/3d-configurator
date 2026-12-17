import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  loadPbrMaterialBundle,
  normalizeTextureConfig,
  applyPbrToPhysicalMaterial,
} from "../utils/pbrMapGenerator";
import { Box, Circle, RotateCw, Sparkles, AlertCircle } from "lucide-react";

/**
 * Flips UV V-coordinates (v -> 1 - v) so Three.js primitive geometries match
 * glTF UV orientation (flipY = false) and display uploaded textures upright.
 */
function alignGeometryUvsForGltf(geometry) {
  const uv = geometry.attributes.uv;
  if (!uv) return geometry;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setY(i, 1 - uv.getY(i));
  }
  uv.needsUpdate = true;
  return geometry;
}

function createPreviewGeometry(shape) {
  if (shape === "box") {
    return alignGeometryUvsForGltf(new RoundedBoxGeometry(1.42, 1.42, 1.42, 5, 0.14));
  }
  return alignGeometryUvsForGltf(new THREE.SphereGeometry(1.02, 64, 64));
}

function disposePreviewBundle(bundle) {
  if (!bundle) return;
  bundle.albedoMap?.dispose();
  bundle.detailMap?.dispose();
  bundle.normalMap?.dispose();
  bundle.roughnessMap?.dispose();
}

function cloneBundleForPreview(bundle, repeat) {
  if (!bundle) return null;
  const cloneTex = (tex) => {
    if (!tex) return null;
    const cloned = tex.clone();
    cloned.repeat.set(repeat, repeat);
    cloned.needsUpdate = true;
    return cloned;
  };
  return {
    albedoMap: cloneTex(bundle.albedoMap),
    detailMap: cloneTex(bundle.detailMap),
    normalMap: cloneTex(bundle.normalMap),
    roughnessMap: cloneTex(bundle.roughnessMap),
    hasCustomNormal: bundle.hasCustomNormal,
    hasCustomRoughness: bundle.hasCustomRoughness,
  };
}

/**
 * Real-time square 3D PBR Material Preview for Admin Texture Management.
 * Uses the exact same RoomEnvironment IBL, studio lighting, NeutralToneMapping,
 * and applyPbrToPhysicalMaterial pipeline as Model3DViewer so preview matches products.
 */
export const MaterialPreview3D = ({ materialConfig }) => {
  const containerRef = useRef(null);
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const controlsRef = useRef(null);
  const activeBundleRef = useRef(null);
  const configRef = useRef(null);
  const loadSeqRef = useRef(0);

  const [shape, setShape] = useState("sphere");
  const [autoRotate, setAutoRotate] = useState(true);
  const [loadStatus, setLoadStatus] = useState({
    signature: "",
    error: "",
    hasCustomNormal: false,
    hasCustomRoughness: false,
  });

  const normalized = useMemo(
    () => normalizeTextureConfig(materialConfig, { allowEmptyTextureUrl: true }),
    [materialConfig]
  );

  const texUrl = normalized?.textureUrl || "";
  const normUrl = normalized?.normalMapUrl || "";
  const roughUrl = normalized?.roughnessMapUrl || "";
  const mapSignature = texUrl ? `${texUrl}|${normUrl}|${roughUrl}` : "";

  useEffect(() => {
    configRef.current = normalized;
  }, [normalized]);

  // Initialize Three.js studio scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 360;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f5f5f2");

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.45, 3.05);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRenderTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRenderTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Match Model3DViewer studio lighting exactly
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8e8e8, 0.9);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight(0xffffff, 1.45);
    mainDirLight.position.set(5, 8, 5);
    scene.add(mainDirLight);

    const fillDirLight = new THREE.DirectionalLight(0xffffff, 0.65);
    fillDirLight.position.set(-5, 3, -5);
    scene.add(fillDirLight);

    const geometry = createPreviewGeometry("sphere");
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xd9d6cf,
      roughness: 0.56,
      metalness: 0.02,
      envMapIntensity: 0.9,
    });
    materialRef.current = material;

    const mesh = new THREE.Mesh(geometry, material);
    meshRef.current = mesh;
    scene.add(mesh);

    if (configRef.current) {
      applyPbrToPhysicalMaterial(material, activeBundleRef.current, configRef.current);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 1.9;
    controls.maxDistance = 5.2;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.4;
    controlsRef.current = controls;

    let disposed = false;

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
      mesh.geometry?.dispose();
      material.dispose();
      disposePreviewBundle(activeBundleRef.current);
      activeBundleRef.current = null;
      materialRef.current = null;
      meshRef.current = null;
      controlsRef.current = null;
      envRenderTarget.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Switch preview geometry (Sphere / Rounded Cube) cleanly
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const oldGeo = mesh.geometry;
    mesh.geometry = createPreviewGeometry(shape);
    oldGeo?.dispose();
  }, [shape]);

  // Toggle auto-rotate
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Load texture maps when base/normal/roughness URLs change
  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;

    const seq = ++loadSeqRef.current;

    if (!texUrl) {
      disposePreviewBundle(activeBundleRef.current);
      activeBundleRef.current = null;
      if (configRef.current) {
        applyPbrToPhysicalMaterial(mat, null, configRef.current);
      }
      return;
    }

    loadPbrMaterialBundle({
      ...(configRef.current || {}),
      textureUrl: texUrl,
      normalMapUrl: normUrl,
      roughnessMapUrl: roughUrl,
    })
      .then((bundle) => {
        if (seq !== loadSeqRef.current || !materialRef.current) return;
        const currentCfg = configRef.current;
        const nextBundle = cloneBundleForPreview(bundle, currentCfg?.repeat || 1);
        disposePreviewBundle(activeBundleRef.current);
        activeBundleRef.current = nextBundle;

        setLoadStatus({
          signature: mapSignature,
          error: "",
          hasCustomNormal: Boolean(nextBundle?.hasCustomNormal),
          hasCustomRoughness: Boolean(nextBundle?.hasCustomRoughness),
        });
        applyPbrToPhysicalMaterial(materialRef.current, nextBundle, currentCfg);
      })
      .catch((err) => {
        if (seq !== loadSeqRef.current) return;
        console.error("Material preview load error:", err);
        setLoadStatus({
          signature: mapSignature,
          error: "Could not load uploaded texture image for 3D preview.",
          hasCustomNormal: false,
          hasCustomRoughness: false,
        });
      });
  }, [texUrl, normUrl, roughUrl, mapSignature]);

  // Synchronously update all PBR properties & tiling repeat at 60fps on every slider move
  useEffect(() => {
    const mat = materialRef.current;
    if (!mat || !normalized) return;

    const bundle = activeBundleRef.current;
    if (bundle) {
      const rep = normalized.repeat || 1;
      [bundle.albedoMap, bundle.detailMap, bundle.normalMap, bundle.roughnessMap].forEach((t) => {
        if (t && (t.repeat.x !== rep || t.repeat.y !== rep)) {
          t.repeat.set(rep, rep);
          t.needsUpdate = true;
        }
      });
    }

    applyPbrToPhysicalMaterial(mat, bundle, normalized);
  }, [normalized]);

  const loadingMaps = Boolean(texUrl) && loadStatus.signature !== mapSignature;
  const mapError = loadStatus.signature === mapSignature ? loadStatus.error : "";
  const isLoaded = Boolean(texUrl) && loadStatus.signature === mapSignature && !loadStatus.error;
  const hasCustomNormal = isLoaded && Boolean(normUrl) && loadStatus.hasCustomNormal;
  const hasCustomRoughness = isLoaded && Boolean(roughUrl) && loadStatus.hasCustomRoughness;

  return (
    <div className="space-y-2.5">
      <div className="relative w-full aspect-square rounded-2xl overflow-hidden border border-neutral-200 bg-[#f5f5f2]">
        <div ref={containerRef} className="w-full h-full" />

        {/* Top Bar */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 bg-white/90 backdrop-blur-sm text-[#0d3422] text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-md border border-neutral-200/70 shadow-sm">
            <Sparkles size={11} /> Live 3D Preview
          </span>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <div className="inline-flex bg-white/90 backdrop-blur-sm rounded-md border border-neutral-200/70 shadow-sm p-0.5">
              <button
                type="button"
                onClick={() => setShape("sphere")}
                title="Sphere preview"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                  shape === "sphere"
                    ? "bg-[#0d3422] text-white"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Circle size={10} /> Sphere
              </button>
              <button
                type="button"
                onClick={() => setShape("box")}
                title="Cube preview"
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition ${
                  shape === "box"
                    ? "bg-[#0d3422] text-white"
                    : "text-neutral-600 hover:text-neutral-900"
                }`}
              >
                <Box size={10} /> Cube
              </button>
            </div>

            <button
              type="button"
              onClick={() => setAutoRotate((prev) => !prev)}
              className="inline-flex items-center gap-1 bg-white/90 hover:bg-white text-neutral-700 text-[10px] font-semibold px-2 py-1 rounded-md border border-neutral-200/70 shadow-sm transition"
              title="Toggle auto-rotation"
            >
              <RotateCw size={10} className={autoRotate ? "animate-spin" : ""} />
              {autoRotate ? "Spin" : "Paused"}
            </button>
          </div>
        </div>

        {/* Loading maps overlay */}
        {loadingMaps && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f5f5f2]/65 backdrop-blur-[1px] pointer-events-none">
            <div className="w-6 h-6 border-2 border-[#0d3422] border-t-transparent rounded-full animate-spin" />
            <span className="text-[11px] font-medium text-neutral-700 mt-2">
              Applying PBR maps...
            </span>
          </div>
        )}

        {/* Map load error */}
        {mapError && (
          <div className="absolute inset-x-3 bottom-12 bg-red-50/95 border border-red-200 text-red-800 rounded-lg px-3 py-2 flex items-center gap-2 text-[11px]">
            <AlertCircle size={14} className="flex-shrink-0 text-red-600" />
            <span>{mapError}</span>
          </div>
        )}

        {/* Bottom Hint / Empty Texture Hint */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-center pointer-events-none">
          {!texUrl ? (
            <span className="bg-neutral-900/70 text-white text-[10px] px-3 py-1 rounded-full backdrop-blur-sm">
              Upload a base texture image to preview maps • Drag to rotate
            </span>
          ) : (
            <span className="bg-neutral-900/65 text-white text-[10px] px-2.5 py-1 rounded-full backdrop-blur-sm">
              Drag to rotate • Scroll to zoom
            </span>
          )}
        </div>
      </div>

      {/* Compact Map Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-neutral-200 bg-[#FAFAF8] text-[11px] text-neutral-600">
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${isLoaded ? "bg-emerald-600" : "bg-neutral-300"}`}
          />
          Base: <strong className="font-semibold text-neutral-800">{isLoaded ? "Active" : "None"}</strong>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              hasCustomNormal ? "bg-emerald-600" : isLoaded ? "bg-amber-500" : "bg-neutral-300"
            }`}
          />
          Normal:{" "}
          <strong className="font-semibold text-neutral-800">
            {hasCustomNormal ? "Custom" : isLoaded ? "Auto" : "—"}
          </strong>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              hasCustomRoughness ? "bg-emerald-600" : isLoaded ? "bg-amber-500" : "bg-neutral-300"
            }`}
          />
          Roughness:{" "}
          <strong className="font-semibold text-neutral-800">
            {hasCustomRoughness ? "Custom" : isLoaded ? "Auto" : "—"}
          </strong>
        </span>
      </div>
    </div>
  );
};
