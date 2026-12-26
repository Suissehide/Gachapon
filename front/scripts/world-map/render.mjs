// Refabrique l'image du continent de la campagne, ses nuages et les positions
// des chapitres et des niveaux. À relancer quand un décor de combat change, ou
// l'ordre des chapitres :
//
//   npx vite --port 4300          (dans un autre terminal)
//   npx -p playwright node scripts/world-map/render.mjs [http://localhost:4300]
import { mkdir, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)('playwright')
const base = process.argv[2] ?? 'http://localhost:4300'
const images = new URL('../../src/assets/images/world/', import.meta.url)
const data = new URL(
  '../../src/components/campaign/worldMap.data.ts',
  import.meta.url,
)

const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
})

/** Une photo de la page, une fois quelques images dessinées. */
async function shoot(query, width, height, scale) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  })
  page.on('pageerror', (e) => console.error(e.message))
  await page.addInitScript(() => {
    const next = window.requestAnimationFrame.bind(window)
    window.drawn = 0
    window.requestAnimationFrame = (draw) =>
      window.drawn >= 4
        ? 0
        : next((t) => {
            window.drawn += window.mapReady ? 1 : 0
            draw(t)
          })
  })
  await page.goto(`${base}/scripts/world-map/index.html${query}`)
  await page.waitForFunction('window.drawn >= 4', null, { timeout: 180_000 })
  const png = await page.screenshot({ omitBackground: true, timeout: 180_000 })
  return { page, png }
}

/** Le navigateur sait déjà écrire du WebP : aucune dépendance de plus. */
async function save(page, png, name, width, quality) {
  const webp = await page.evaluate(
    async ([source, w, q]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${source}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = Math.round((image.height * w) / image.width)
      const pen = canvas.getContext('2d')
      pen.imageSmoothingQuality = 'high'
      pen.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', q).split(',')[1]
    },
    [png.toString('base64'), width, quality],
  )
  await writeFile(new URL(name, images), Buffer.from(webp, 'base64'))
}

await mkdir(images, { recursive: true })
await Promise.all([
  (async () => {
    const { page, png } = await shoot('', 2400, 1400, 1.75)
    await save(page, png, 'world.webp', 4200, 0.8)
    await save(page, png, 'world-small.webp', 2100, 0.8)
    const { sea, labels, feet, nodes, clouds } = await page.evaluate('window.mapData')
    const list = (name, type, value) =>
      `export const ${name}: ${type} = ${JSON.stringify(value)}\n`
    await writeFile(
      data,
      [
        '// Écrit par scripts/world-map/render.mjs : ne pas modifier à la main.',
        '// Positions en fractions de l’image du continent.',
        'export type MapPoint = readonly [number, number]',
        'export type MapCloud = {',
        '  chapter: number',
        '  x: number',
        '  y: number',
        '  size: number',
        '  hides: readonly number[]',
        '}',
        '/** Carreau de mer, en largeurs de l’image. */',
        list('SEA_TILE', 'MapPoint', sea),
        '/** Au-dessus du monument de chaque chapitre, et à son pied. */',
        list('CHAPTER_LABELS', 'readonly MapPoint[]', labels),
        list('CHAPTER_FEET', 'readonly MapPoint[]', feet),
        '/** Dix niveaux par chapitre, dans l’ordre. */',
        list('LEVEL_SPOTS', 'readonly MapPoint[]', nodes),
        '/** `hides` : les chapitres qui, ouverts, chassent ce nuage. */',
        list('CLOUDS', 'readonly MapCloud[]', clouds),
      ].join('\n'),
    )
  })(),
  (async () => {
    const { page, png } = await shoot('?sea', 1600, 824, 1)
    await save(page, png, 'sea.webp', 1600, 0.82)
  })(),
  (async () => {
    for (const n of [1, 2, 3, 4]) {
      const { page, png } = await shoot(`?cloud=${n}`, 640, 360, 1)
      await save(page, png, `cloud-${n}.webp`, 640, 0.88)
    }
  })(),
])
await browser.close()
