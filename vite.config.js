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
        main: resolve(root, "index.html"),
        birthday: resolve(root, "birthday/index.html"),
        flowers: resolve(root, "flowers/index.html"),
        dateNice: resolve(root, "date-nice/index.html"),
      },
    },
  },
});
