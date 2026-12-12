import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base so the same build works on GitHub Pages, Cloudflare Pages,
// or inside an iPhone app wrapper (Phase 2).
export default defineConfig({ base: './', plugins: [react()] })
