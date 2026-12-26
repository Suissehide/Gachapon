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
 * Les terres redessinées à l'encre sur le papier : traits où l'image s'assombrit
 * d'un coup, hachures à l'ombre, un reste de lavis, et les frontières en
 * pointillé. Les monuments gardent un trait plein, le reste s'efface un peu.
 */
async function sketch(page, land, owners, paper, borders) {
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
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const pen = canvas.getContext('2d', { willReadFrequently: true })
      const sheet = () => {
        pen.filter = 'none'
        pen.fillStyle = pen.createPattern(paperImage, 'repeat')
        pen.fillRect(0, 0, w, h)
      }
      const read = () => pen.getImageData(0, 0, w, h).data
      const blurred = (radius) => {
        sheet()
        pen.filter = `blur(${radius}px)`
        pen.drawImage(landImage, 0, 0)
        const d = read()
        const out = new Uint8Array(w * h)
        for (let k = 0; k < out.length; k++) {
          out[k] = d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11
        }
        return out
      }
      const [near, wide, soft] = [blurred(1.3), blurred(3.4), blurred(7)]
      pen.filter = 'none'
      pen.clearRect(0, 0, w, h)
      pen.drawImage(ownersImage, 0, 0, w, h)
      const marks = read()
      pen.clearRect(0, 0, w, h)
      pen.filter = 'blur(2px)'
      pen.drawImage(landImage, 0, 0)
      const rim = read()
      pen.filter = 'none'
      pen.clearRect(0, 0, w, h)
      pen.drawImage(landImage, 0, 0)
      const color = read()
      sheet()
      const picture = pen.getImageData(0, 0, w, h)
      const out = picture.data
      const ink = [92, 62, 38]
      const clamp = (v) => Math.min(1, Math.max(0, v))
      for (let k = 0; k < w * h; k++) {
        const alpha = color[k * 4 + 3]
        if (!alpha) {
          out[k * 4 + 3] = 0
          continue
        }
        const x = k % w
        const y = (k - x) / w
        const monument = marks[k * 4 + 1] > 120
        const shade = clamp((150 - soft[k]) / 150)
        let line = clamp((wide[k] - near[k] - (monument ? 2 : 3.2)) / 11)
        line *= monument ? 0.95 : 0.5
        line = Math.max(line, clamp(1 - Math.abs(rim[k * 4 + 3] - 128) / 90) * 0.85)
        const hatch =
          (shade > 0.3 && (x + y) % 11 < 2 ? 0.17 : 0) +
          (shade > 0.52 && (x - y + h) % 11 < 2 ? 0.15 : 0)
        const cover = clamp(line + hatch)
        const lum =
          color[k * 4] * 0.3 + color[k * 4 + 1] * 0.59 + color[k * 4 + 2] * 0.11
        for (let c = 0; c < 3; c++) {
          const wash =
            out[k * 4 + c] * (1 - shade * 0.2) + (color[k * 4 + c] - lum) * 0.2
          out[k * 4 + c] = wash * (1 - cover) + ink[c] * cover
        }
        out[k * 4 + 3] = alpha
      }
      pen.putImageData(picture, 0, 0)
      pen.globalCompositeOperation = 'source-atop'
      pen.fillStyle = 'rgba(150, 52, 30, 0.8)'
      for (const [x, y] of sources.borders) {
        pen.beginPath()
        pen.ellipse(x * w, y * h, w / 950, w / 1250, 0, 0, 7)
        pen.fill()
      }
      return canvas.toDataURL('image/png').split(',')[1]
    },
    {
      pictures: [land, owners, paper].map((p) => p.toString('base64')),
      borders,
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
    const { borders } = await owners.page.evaluate('window.mapData')
    const drawing = await sketch(
      land.page,
      land.png,
      owners.png,
      paper.png,
      borders,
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
