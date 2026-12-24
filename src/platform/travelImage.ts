import { drawWorld, type Outlines } from '../domain/worldMap'

/** Pixels: four times taller than wide by five, as the pictures of the phone. */
const WIDTH = 1080
const HEIGHT = 1350
const MARGIN = 80

/** Heights of the bottom of each text and of the top of the map. */
const TITLE_Y = 224
const MAP_Y = 380
const LAST_LINE_Y = 1255
const LINE_HEIGHT = 78

/** The same in the dark mode: the picture is seen in other phones. */
const COLORS = { background: '#ffffff', land: '#dcdce1', visited: '#b3202c', text: '#111113', muted: '#61616a' }

const FONT = '-apple-system, system-ui, sans-serif'

/** What is written around the map. */
export interface TravelImageTexts {
  title: string
  /** Lines at the bottom, on the left. */
  figures: string[]
  /** At the bottom, on the right. */
  aside: string
}

/** Draws the map of the visited countries with some figures, and returns it as a PNG file. Nothing leaves the phone. */
export async function createTravelImage(visited: Set<string>, { title, figures, aside }: TravelImageTexts): Promise<File> {
  // It is large: it is only loaded when it is needed.
  const { default: outlines } = await import('../geo/outlines.json?raw')
  const { countries, height } = drawWorld(JSON.parse(outlines) as Outlines, WIDTH)

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser cannot draw')
  context.fillStyle = COLORS.background
  context.fillRect(0, 0, WIDTH, HEIGHT)

  context.save()
  context.translate(0, MAP_Y)
  // The countries at the ends go on outside the map.
  context.beginPath()
  context.rect(0, 0, WIDTH, height)
  context.clip()
  context.strokeStyle = COLORS.background
  context.lineWidth = 1
  for (const { code, path } of countries) {
    const shape = new Path2D(path)
    context.fillStyle = visited.has(code) ? COLORS.visited : COLORS.land
    context.fill(shape, 'evenodd')
    context.stroke(shape)
  }
  context.restore()

  const write = (text: string, y: number, font: string, color: string, onRight = false) => {
    context.font = `${font} ${FONT}`
    context.fillStyle = color
    context.textAlign = onRight ? 'right' : 'left'
    // A very long text is narrowed instead of going out.
    context.fillText(text, onRight ? WIDTH - MARGIN : MARGIN, y, WIDTH - MARGIN * 2)
  }
  write(title, TITLE_Y, '700 160px', COLORS.text)
  figures.forEach((figure, i) => {
    write(figure, LAST_LINE_Y - (figures.length - 1 - i) * LINE_HEIGHT, '400 54px', COLORS.text)
  })
  write(aside, LAST_LINE_Y, '400 54px', COLORS.muted, true)

  const file = await new Promise<Blob | null>((resolve) => { canvas.toBlob(resolve, 'image/png') })
  if (!file) throw new Error('The browser cannot create the picture')
  return new File([file], 'mis-viajes.png', { type: 'image/png' })
}
