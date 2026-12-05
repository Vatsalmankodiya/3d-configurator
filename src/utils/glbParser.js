import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Parses a GLB/GLTF file from its URL and extracts all individual mesh parts
 * in deterministic scene-graph traversal order.
 *
 * @param {string} modelUrl
 * @returns {Promise<Array<{ partId: string, partName: string, meshIndex: number, textures: Array }>>}
 */
export function detectGlbParts(modelUrl) {
  return new Promise((resolve, reject) => {
    if (!modelUrl) {
      resolve([]);
      return;
    }

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        const parts = [];
        let meshIndex = 0;

        gltf.scene.traverse((node) => {
          if (node.isMesh) {
            const rawName =
              node.name?.trim() ||
              (node.parent &&
              node.parent.name &&
              !["Scene", "RootNode"].includes(node.parent.name)
                ? node.parent.name.trim()
                : "");

            const displayName = rawName
              ? rawName.replace(/[_-]+/g, " ")
              : `Part ${meshIndex + 1}`;

            parts.push({
              partId: `part_${meshIndex}`,
              partName: displayName,
              rawName: node.name || "",
              meshIndex,
              textures: [],
            });

            meshIndex += 1;
          }
        });

        resolve(parts);
      },
      undefined,
      (err) => {
        console.error("Failed to inspect GLB parts:", err);
        reject(new Error("Could not detect parts from the uploaded GLB file."));
      }
    );
  });
}
