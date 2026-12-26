// Refabrique l'image du continent de la campagne, son esquisse à l'encre pour
// les chapitres verrouillés, le papier, la mer, les nuages et les positions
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

/**
 * Les terres inconnues : du papier presque nu, où seuls les monuments sont
 * dessinés à l'encre. Un sentier rouge en tirets relie les niveaux, un pointillé
 * sépare les chapitres et des hachures suivent la côte.
 */
async function sketch(page, land, owners, paper, { borders, nodes }) {
  const png = await page.evaluate(
    async (sources) => {
      const load = async (source) => {
        const image = new Image()
        image.src = `data:image/png;base64,${source}`
        await image.decode()
        return image
      }
      const [landImage, ownersImage, paperImage] = await Promise.all(
        sources.pictures.map(load),
      )
      const { width: w, height: h } = landImage
      // Les mesures ci-dessous sont en pixels d'une image de 2100 de large.
      const u = w / 2100
      const layer = () => {
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        return canvas.getContext('2d', { willReadFrequently: true })
      }
      const pen = layer()
      const sheet = () => {
        pen.filter = 'none'
        pen.fillStyle = pen.createPattern(paperImage, 'repeat')
        pen.fillRect(0, 0, w, h)
      }
      const clear = () => {
        pen.filter = 'none'
        pen.clearRect(0, 0, w, h)
      }
      const read = () => pen.getImageData(0, 0, w, h)
      /** Clarté des terres posées sur le papier, floutée. */
      const light = (radius) => {
        sheet()
        pen.filter = `blur(${radius * u}px)`
        pen.drawImage(landImage, 0, 0)
        const { data: d } = read()
        return Uint8Array.from(
          { length: w * h },
          (_, k) => d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11,
        )
      }
      /** Opacité d'une image, floutée. */
      const cover = (image, radius) => {
        clear()
        pen.filter = radius ? `blur(${radius * u}px)` : 'none'
        pen.drawImage(image, 0, 0)
        const { data: d } = read()
        return Uint8Array.from({ length: w * h }, (_, k) => d[k * 4 + 3])
      }
      const [near, mid, wide] = [light(0.9), light(2), light(2.6)]
      const [solid, rim, shore] = [0, 1.3, 16].map((r) => cover(landImage, r))

      clear()
      pen.drawImage(ownersImage, 0, 0, w, h)
      const marks = read()
      const monument = new Uint8Array(w * h)
      for (let k = 0; k < monument.length; k++) {
        monument[k] = marks.data[k * 4 + 1] > 120 ? 1 : 0
        marks.data[k * 4 + 3] = monument[k] * 255
      }
      const mask = layer()
      mask.putImageData(marks, 0, 0)
      const outline = cover(mask.canvas, 1.2)

      const clamp = (v) => Math.min(1, Math.max(0, v))
      /** Traits parallèles d'épaisseur `thick`, tous les `step`. */
      const stripes = (at, step, thick) =>
        clamp((thick - Math.abs((at % step) - step / 2)) / 0.7 + 0.5)
      sheet()
      const picture = read()
      const out = picture.data
      const ink = [74, 48, 28]
      for (let k = 0; k < w * h; k++) {
        const x = (k % w) / u
        const y = Math.floor(k / w) / u
        const contour = wide[k] - near[k]
        let line = clamp(1 - Math.abs(rim[k] - 128) / 92)
        line = Math.max(line, clamp(1 - Math.abs(outline[k] - 128) / 102) * 0.95)
        if (monument[k]) {
          const shade = clamp((130 - mid[k]) / 130)
          line = Math.max(
            line,
            clamp((contour - 1.6) / 8) +
              shade * stripes(x * 0.7 + y * 0.72, 5, 1) * 0.6,
          )
        } else {
          // Près de l'eau, un reste de dessin fait lire arbres et rochers.
          const coast = clamp((0.94 - shore[k] / 255) / 0.3)
          line = Math.max(
            line,
            coast * clamp((contour - 2.4) / 9) * 0.8,
            coast * stripes(y, 6.5, 0.8) * 0.45,
          )
        }
        const amount = clamp(line * 0.95)
        for (let c = 0; c < 3; c++) {
          out[k * 4 + c] += (ink[c] - out[k * 4 + c]) * amount
        }
        out[k * 4 + 3] = solid[k]
      }

      // Le sentier et les frontières s'arrêtent au pied des monuments.
      const route = layer()
      route.strokeStyle = 'rgba(150, 52, 30, 0.75)'
      route.lineWidth = 2.6 * u
      for (const [i, [x, y]] of sources.nodes.slice(0, -1).entries()) {
        const [nextX, nextY] = sources.nodes[i + 1]
        route.beginPath()
        route.moveTo(x * w, y * h)
        route.lineTo(
          (x + (nextX - x) * 0.58) * w,
          (y + (nextY - y) * 0.58) * h,
        )
        route.stroke()
      }
      route.fillStyle = `rgba(${ink}, 0.6)`
      for (const [x, y] of sources.borders) {
        route.beginPath()
        route.ellipse(x * w, y * h, 1.7 * u, 1.36 * u, 0, 0, 7)
        route.fill()
      }
      route.globalCompositeOperation = 'destination-out'
      route.drawImage(mask.canvas, 0, 0)

      clear()
      pen.putImageData(picture, 0, 0)
      pen.globalCompositeOperation = 'source-atop'
      pen.drawImage(route.canvas, 0, 0)
      return pen.canvas.toDataURL('image/png').split(',')[1]
    },
    {
      pictures: [land, owners, paper].map((p) => p.toString('base64')),
      borders,
      nodes,
    },
  )
  return Buffer.from(png, 'base64')
}

await mkdir(images, { recursive: true })
await Promise.all([
  (async () => {
    const { page, png } = await shoot('', 2400, 1400, 1.75)
    await save(page, png, 'world.webp', 4200, 0.8)
    await save(page, png, 'world-small.webp', 2100, 0.8)
    const { sea, labels, feet, nodes } = await page.evaluate('window.mapData')
    const list = (name, type, value) =>
      `export const ${name}: ${type} = ${JSON.stringify(value)}\n`
    await writeFile(
      data,
      [
        '// Écrit par scripts/world-map/render.mjs : ne pas modifier à la main.',
        '// Positions en fractions de l’image du continent.',
        'export type MapPoint = readonly [number, number]',
        '/** Carreau de mer, en largeurs de l’image. */',
        list('SEA_TILE', 'MapPoint', sea),
        '/** Au-dessus du monument de chaque chapitre, et à son pied. */',
        list('CHAPTER_LABELS', 'readonly MapPoint[]', labels),
        list('CHAPTER_FEET', 'readonly MapPoint[]', feet),
        '/** Dix niveaux par chapitre, dans l’ordre. */',
        list('LEVEL_SPOTS', 'readonly MapPoint[]', nodes),
      ].join('\n'),
    )
  })(),
  (async () => {
    const [land, owners, paper] = await Promise.all([
      shoot('?land', 2400, 1400, 1.75),
      shoot('?owners', 1200, 700, 1),
      shoot('?paper', 512, 512, 1),
    ])
    await save(paper.page, paper.png, 'paper.webp', 512, 0.8)
    // Sans perte : chaque niveau de rouge est le rang d'un chapitre.
    await writeFile(new URL('owners.png', images), owners.png)
    const places = await owners.page.evaluate('window.mapData')
    const drawing = await sketch(
      land.page,
      land.png,
      owners.png,
      paper.png,
      places,
    )
    await save(land.page, drawing, 'sketch.webp', 4200, 0.72)
    await save(land.page, drawing, 'sketch-small.webp', 2100, 0.76)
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
