/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },

  server: {
    port: 5173,
    /**
     * Proxy keeps the browser on one origin during development, so cookies and
     * CORS behave the same locally as in production. Point it at the FastAPI
     * service once /server exists.
     */
    proxy: {
      "/api": {
        target: process.env.VITE_PROXY_TARGET ?? "http://127.0.0.1:8000",
        changeOrigin: true,
      },
    },
  },

  build: {
    target: "es2022",
    sourcemap: true,
    rollupOptions: {
      output: {
        /**
         * Split the heavy, rarely-changing vendor code so a content change does
         * not invalidate the whole bundle for returning visitors.
         */
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("framer-motion") || id.includes("motion-dom")) return "motion";
          if (id.includes("react-router") || id.includes("/react-dom/") || id.includes("/react/")) {
            return "react";
          }
          if (id.includes("@tanstack") || id.includes("axios")) return "query";
          if (id.includes("react-hook-form") || id.includes("zod") || id.includes("hookform")) {
            return "forms";
          }
          return undefined;
        },
      },
    },
  },

  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    css: false,

    /**
     * The unit suite runs on the mock adapter, and says so explicitly rather
     * than inheriting it from a default. `src/api/live.integration.test.ts`
     * overrides this per-test to talk to a real server.
     */
    env: {
      VITE_USE_MOCKS: "true",
      VITE_MOCK_LATENCY: "0",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/data/**", "src/**/*.test.{ts,tsx}", "src/main.tsx"],
    },
  },
});
