import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Box, AlertCircle, RotateCw } from "lucide-react";

/**
 * Interactive 3D Viewer for .glb models stored locally on the PC.
 * Supports real-time per-part texture updates via `partTextures`:
 *   partTextures = { [partId]: textureUrl }
 */
export const Model3DViewer = ({
  modelUrl,
  partTextures = {},
  className = "h-80 sm:h-96",
}) => {
  const containerRef = useRef(null);
  const controlsRef = useRef(null);
  const meshRegistryRef = useRef(new Map()); // partId -> { mesh, originalMap, originalColor }
  const textureCacheRef = useRef(new Map()); // url -> THREE.Texture
  const partTexturesRef = useRef(partTextures);

  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [errorMsg, setErrorMsg] = useState("");
  const [autoRotate, setAutoRotate] = useState(true);

  useEffect(() => {
    partTexturesRef.current = partTextures;
  }, [partTextures]);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Apply texture for every registered mesh based on current partTextures map
  const applyPartTextures = (texturesMap) => {
    const registry = meshRegistryRef.current;
    if (!registry || registry.size === 0) return;

    const texLoader = new THREE.TextureLoader();

    registry.forEach(({ mesh, originalMap, originalColor }, partId) => {
      const selectedUrl = texturesMap?.[partId];

      if (!selectedUrl) {
        // Restore original material map & color
        if (mesh.material) {
          mesh.material.map = originalMap;
          if (originalColor && mesh.material.color) {
            mesh.material.color.copy(originalColor);
          }
          mesh.material.needsUpdate = true;
        }
        return;
      }

      // Check texture cache first for instant switching
      if (textureCacheRef.current.has(selectedUrl)) {
        const cachedTex = textureCacheRef.current.get(selectedUrl);
        if (mesh.material) {
          mesh.material.map = cachedTex;
          if (mesh.material.color) {
            mesh.material.color.setHex(0xffffff);
          }
          mesh.material.needsUpdate = true;
        }
        return;
      }

      texLoader.load(
        selectedUrl,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          textureCacheRef.current.set(selectedUrl, texture);

          if (mesh.material) {
            mesh.material.map = texture;
            if (mesh.material.color) {
              mesh.material.color.setHex(0xffffff);
            }
            mesh.material.needsUpdate = true;
          }
        },
        undefined,
        (err) => {
          console.error(`Failed to load texture for ${partId}:`, err);
        }
      );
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Studio lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd1dbd4, 1.25);
    hemiLight.position.set(0, 10, 0);
    scene.add(hemiLight);

    const mainDirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    mainDirLight.position.set(5, 8, 5);
    scene.add(mainDirLight);

    const fillDirLight = new THREE.DirectionalLight(0xe6f2ea, 0.8);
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

        // Auto-center and normalize scale
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.0 / maxDim;

        root.scale.setScalar(scale);
        root.position.x = -center.x * scale;
        root.position.y = -box.min.y * scale;
        root.position.z = -center.z * scale;

        // Register each individual mesh part with its own cloned material
        // so changing one part's texture never affects other parts.
        let meshIndex = 0;
        root.traverse((node) => {
          if (node.isMesh) {
            const partId = `part_${meshIndex}`;
            if (node.material) {
              node.material = Array.isArray(node.material)
                ? node.material[0].clone()
                : node.material.clone();
            } else {
              node.material = new THREE.MeshStandardMaterial({ color: 0xffffff });
            }

            meshRegistryRef.current.set(partId, {
              mesh: node,
              originalMap: node.material.map || null,
              originalColor: node.material.color ? node.material.color.clone() : null,
            });

            meshIndex += 1;
          }
        });

        scene.add(root);
        controls.target.set(0, (size.y * scale) / 2, 0);
        controls.update();

        // Apply any initially selected textures
        applyPartTextures(partTexturesRef.current);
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
      cancelAnimationFrame(animId);
      controls.dispose();
      renderer.dispose();
      meshRegistryRef.current.clear();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [modelUrl]);

  // Real-time update whenever user selects a texture for any part
  useEffect(() => {
    if (status === "ready") {
      applyPartTextures(partTextures);
    }
  }, [partTextures, status]);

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
