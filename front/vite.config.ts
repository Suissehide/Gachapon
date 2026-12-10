import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react-swc'
import { defineConfig, type Plugin } from 'vite'
import glsl from 'vite-plugin-glsl'
import svgr from 'vite-plugin-svgr'

// Les commentaires de index.html sont des notes de développeur : ils restent
// dans le source mais ne partent pas dans le HTML de production (fallback SPA
// et, par lui, les pages prérendues par scripts/prerender-seo.mjs).
const stripHtmlComments = (): Plugin => ({
  name: 'strip-html-comments',
  apply: 'build',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/[ \t]*<!--[\s\S]*?-->[ \t]*(\r?\n)?/g, ''),
  },
})

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  server: {
    port: 4269,
    proxy: {
      '/auth': 'http://localhost:3001',
    },
  },
  plugins: [
    TanStackRouterVite({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    svgr(),
    glsl(),
    stripHtmlComments(),
  ],
})
