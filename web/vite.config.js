import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
    plugins: [react()],
    base: "./", // Relative asset paths, so dist/ works on GitHub Pages subfolders
    build: {
        assetsInlineLimit: 0,
    },
});
