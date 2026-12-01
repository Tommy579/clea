import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: "/clea/",
  plugins: [react()],
  build: {
    target: "es2020",
    assetsInlineLimit: 4096,
    rollupOptions: {
      input: {
        birthday: resolve(root, "birthday/index.html"),
        flowers: resolve(root, "flowers/index.html"),
        "flowers/lilys": resolve(root, "flowers/lilys/index.html"),
      },
    },
  },
});
