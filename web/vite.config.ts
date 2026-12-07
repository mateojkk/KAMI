import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // GitHub Pages serves project sites under /<repo>/; local dev stays at root.
  base: process.env.GITHUB_ACTIONS ? "/KAMI/" : "/",
  server: {
    port: 5173,
  },
});
