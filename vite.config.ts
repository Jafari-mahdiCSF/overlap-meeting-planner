import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// BASE_PATH lets the app be served from a sub-folder, e.g. /projects/overlap/
export default defineConfig({
  base: process.env["BASE_PATH"] || "/",
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
});
