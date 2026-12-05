/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { pwaPlugin } from "./pwa-plugin.ts";

export default defineConfig({
  base: "/track-trainer/",
  plugins: [react(), pwaPlugin()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
});
