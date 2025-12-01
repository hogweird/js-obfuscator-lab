import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// the sandbox lives in web/, the lab itself in src/ (imported as plain modules)
export default defineConfig({
  root: "web",
  plugins: [react()],
  build: { outDir: "../web-dist", emptyOutDir: true },
  server: { host: "0.0.0.0", fs: { allow: [".."] } },
  // some babel packages peek at process.env
  define: { "process.env": {} },
});
