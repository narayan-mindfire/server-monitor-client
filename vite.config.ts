import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA, type VitePWAOptions } from "vite-plugin-pwa";
import path from "path";

interface ManifestPlugin extends Partial<VitePWAOptions> {
  manifest: {
    name: string;
    short_name: string;
    description: string;
    icons: {
      src: string;
      sizes: string;
      type: string;
      purpose: string;
    }[];
    theme_color: string;
    background_color: string;
    display: "fullscreen" | "standalone" | "minimal-ui" | "browser";
    scope: string;
    start_url: string;
    orientation:
      | "portrait"
      | "any"
      | "natural"
      | "landscape"
      | "landscape-primary"
      | "landscape-secondary"
      | "portrait-primary"
      | "portrait-secondary";
  };
  registerType: "prompt" | "autoUpdate" | undefined;
  includeAssets: string[];
}

const manifestForPlugIn: ManifestPlugin = {
  registerType: "prompt",
  includeAssets: ["favicon.ico", "apple-touc-icon.png", "masked-icon.svg"],
  manifest: {
    name: "React-vite-app",
    short_name: "react-vite-app",
    description: "monitor system ",
    icons: [
      {
        src: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "favicon",
      },
      {
        src: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "favicon",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "apple touch icon",
      },
      {
        src: "/maskable_icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable",
      },
    ],
    theme_color: "#171717",
    background_color: "#f0e7db",
    display: "standalone",
    scope: "/",
    start_url: "/",
    orientation: "portrait",
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA(manifestForPlugIn)],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
    },
  },
});
