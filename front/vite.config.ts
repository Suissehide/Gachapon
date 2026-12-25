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

// Les textes sont chargés par `await import()` (src/i18n/index.ts), donc
// connus seulement une fois le bundle principal exécuté. Ce petit script lance
// leur téléchargement dès le HTML, pour la langue de l'URL. En JS et non en
// <link> : le fallback SPA est le même fichier pour /fr et /en.
const localePreload = (): Plugin => ({
  name: 'locale-preload',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, { bundle }) => {
      const fileOf = (locale: string) => {
        const chunk = Object.values(bundle ?? {}).find(
          (c) => c.type === 'chunk' && c.name === `resources.${locale}`,
        )
        if (!chunk) {
          throw new Error(`Textes « ${locale} » introuvables dans le bundle`)
        }
        return JSON.stringify(`/${chunk.fileName}`)
      }
      return [
        {
          tag: 'script',
          injectTo: 'head-prepend',
          children: `(function(){var l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=/^\\/fr(\\/|$)/.test(location.pathname)?${fileOf('fr')}:${fileOf('en')};document.head.appendChild(l)})()`,
        },
      ]
    },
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
    localePreload(),
  ],
})
