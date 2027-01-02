import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The repo's data folder is served in dev only; the deployed page reads ../data/builds.json.
export default defineConfig({ base: './', publicDir: '../data', build: { copyPublicDir: false }, plugins: [react(), tailwindcss()] });
