import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { createLocalStorageMiddleware } from "./localStorageMiddleware.js";

function localPcStoragePlugin() {
  const middleware = createLocalStorageMiddleware();
  return {
    name: "local-pc-storage",
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localPcStoragePlugin()],
  server: {
    watch: {
      // Prevent Vite from triggering HMR reloads when admin uploads files to public/uploads
      ignored: ["**/public/uploads/**"],
    },
  },
});
