import type { Game, Round } from '@/types'
import { AVATAR_TONES, PERSON_ICON } from '@/lib/avatars'
import { formatDate } from '@/lib/dateUtils'
import { getGameHighlights } from '@/lib/gameHighlights'
import {
  getEntities,
  getGameBadgeLabel,
  getPlacements,
  getTeams,
  isEsliGame,
  isHighWins,
  isSayiliGame,
} from '@/lib/gameTypes'
import { getRoundLabel } from '@/lib/roundDetails'
import { getRoundEntityScore } from '@/lib/statsUtils'

const WIDTH = 1080
const PAD = 64
const INNER = WIDTH - PAD * 2

const TEXT_FONT = '"Outfit Variable", system-ui, sans-serif'
const SCORE_FONT = '"Barlow Semi Condensed", "Outfit Variable", sans-serif'

const C = {
  page: '#13131d',
  surface: '#1d1d2b',
  line: '#37374d',
  white: '#ffffff',
  soft: '#bbb8cb',
  muted: '#918ea8',
  accent: '#e94560',
  gold: '#f3b84b',
  minus: '#56d38f',
  tile: '#f6eedd',
  tileEdge: '#cbbd9b',
  ink: '#1a1a2e',
  tileMinus: '#1c7a4a',
  danger: '#ff7486',
}

interface Minus {
  onPage: string
  onTile: string
}

interface Entity {
  name: string
  players: string[]
  total: number
  rank: number
  won: boolean
  tone: number
}

export interface ResultImageInput {
  game: Game
  rounds: Round[]
  withRounds: boolean
  avatarOf: (name: string) => string | null
}

const text = (size: number, weight = 500) => `${weight} ${size}px ${TEXT_FONT}`
const score = (size: number) => `700 ${size}px ${SCORE_FONT}`

function getEntityRows(game: Game, rounds: Round[]): Entity[] {
  const placements = getPlacements(game, rounds)
  const teams = isEsliGame(game) ? getTeams(game) : []
  return getEntities(game)
    .map((name, i) => {
      const placement = placements.find((r) => r.name === name)
      return {
        name,
        players: teams[i] ?? [name],
        total: placement?.total ?? 0,
        rank: placement?.rank ?? 1,
        won: rounds.length > 0 && (placement?.won ?? false),
        tone: teams.length > 0 ? i * 2 : i,
      }
    })
    .sort((a, b) => a.rank - b.rank)
}

async function loadFonts(sample: string) {
  // Yüklenemezse sistem yazı tipiyle çizilir
  await Promise.all(
    [text(40), text(40, 700), score(40)].map((font) => document.fonts.load(font, sample).catch(() => []))
  )
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    // Başka adresten gelen fotoğraf izinsiz çizilirse görsel dışa aktarılamaz
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

class Painter {
  readonly ctx: CanvasRenderingContext2D
  private readonly photos: Map<string, HTMLImageElement>

  constructor(ctx: CanvasRenderingContext2D, photos: Map<string, HTMLImageElement>) {
    this.ctx = ctx
    this.photos = photos
  }

  box(x: number, y: number, width: number, height: number, radius: number, fill: string) {
    this.ctx.fillStyle = fill
    this.ctx.beginPath()
    this.ctx.roundRect(x, y, width, height, radius)
    this.ctx.fill()
  }

  circle(x: number, y: number, radius: number, fill: string) {
    this.ctx.fillStyle = fill
    this.ctx.beginPath()
    this.ctx.arc(x, y, radius, 0, Math.PI * 2)
    this.ctx.fill()
  }

  line(y: number, from: number, to: number) {
    this.ctx.fillStyle = C.line
    this.ctx.fillRect(from, y, to - from, 2)
  }

  // Sığmayan yazı önce küçülür, en küçükte de sığmazsa kısalır
  write(
    value: string,
    x: number,
    y: number,
    options: {
      font: (size: number) => string
      size: number
      minSize?: number
      color: string
      align?: CanvasTextAlign
      maxWidth?: number
    }
  ): number {
    const { ctx } = this
    const { font, minSize = options.size, color, align = 'left', maxWidth = Infinity } = options
    let size = options.size
    ctx.font = font(size)
    while (size > minSize && ctx.measureText(value).width > maxWidth) {
      size -= 2
      ctx.font = font(size)
    }
    let shown = value
    while (shown.length > 1 && ctx.measureText(shown).width > maxWidth) {
      shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`
    }
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(shown, x, y)
    return ctx.measureText(shown).width
  }

  avatar(player: string, tone: number, x: number, y: number, size: number, ring: string) {
    const { ctx } = this
    const radius = size / 2
    this.circle(x + radius, y + radius, radius + 5, ring)
    const photo = this.photos.get(player)
    if (photo) {
      const side = Math.min(photo.width, photo.height)
      ctx.save()
      ctx.beginPath()
      ctx.arc(x + radius, y + radius, radius, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, x, y, size, size)
      ctx.restore()
      return
    }
    ctx.save()
    ctx.beginPath()
    ctx.arc(x + radius, y + radius, radius, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = AVATAR_TONES[tone % AVATAR_TONES.length]
    ctx.fillRect(x, y, size, size)
    ctx.translate(x, y)
    ctx.scale(size / 120, size / 120)
    ctx.globalAlpha = PERSON_ICON.opacity
    this.circle(PERSON_ICON.head.x, PERSON_ICON.head.y, PERSON_ICON.head.r, PERSON_ICON.color)
    ctx.fill(new Path2D(PERSON_ICON.body))
    ctx.restore()
  }

  avatars(entity: Entity, x: number, y: number, size: number, ring: string): number {
    const step = size * 0.72
    entity.players.forEach((player, i) => this.avatar(player, entity.tone + i, x + i * step, y, size, ring))
    return size + (entity.players.length - 1) * step
  }
}

function drawHeader(p: Painter, game: Game, playedCount: number): number {
  const { ctx } = p
  // Uygulama simgesindeki gülen taş
  ctx.save()
  ctx.translate(PAD, PAD)
  ctx.scale(0.72, 0.72)
  p.box(0, 0, 100, 100, 22, C.accent)
  p.box(24, 16, 52, 74, 9, '#b92f47')
  p.box(24, 11, 52, 74, 9, C.tile)
  p.circle(39, 36, 4.6, C.ink)
  ctx.lineCap = 'round'
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 4.2
  ctx.stroke(new Path2D('M56 37 Q61.5 31 67 37'))
  ctx.strokeStyle = C.accent
  ctx.lineWidth = 6.5
  ctx.stroke(new Path2D('M35 50 Q50 72 65 50'))
  ctx.restore()

  p.write('okeyif', PAD + 90, PAD + 52, { font: (s) => text(s, 700), size: 48, color: C.white })
  p.write(formatDate(game.finished_at ?? game.created_at), WIDTH - PAD, PAD + 48, {
    font: text,
    size: 32,
    color: C.soft,
    align: 'right',
  })

  const note = 'note' in game.settings ? game.settings.note : undefined
  let y = PAD + 72 + 74
  if (note) {
    p.write(note, PAD, y, { font: (s) => text(s, 600), size: 46, color: C.white, maxWidth: INNER })
    y += 50
  }
  p.write(`${getGameBadgeLabel(game)}, ${playedCount} el`, PAD, y, { font: text, size: 34, color: C.soft, maxWidth: INNER })
  return y + 40
}

// Kazanan, büyük bir okey taşının üstünde durur
function drawWinners(p: Painter, winners: Entity[], tied: boolean, minus: Minus, y: number): number {
  const inset = 56
  if (winners.length === 1) {
    const [winner] = winners
    const height = 470
    p.box(PAD, y + 16, INNER, height, 52, C.tileEdge)
    p.box(PAD, y, INNER, height, 52, C.tile)
    p.write(winner.name, PAD + inset, y + 130, {
      font: (s) => text(s, 700),
      size: 96,
      minSize: 56,
      color: C.ink,
      maxWidth: INNER - inset * 2,
    })
    p.write('kazandı', PAD + inset, y + 200, { font: text, size: 50, color: C.ink })
    const width = p.write(String(winner.total), PAD + inset - 6, y + height - 54, {
      font: score,
      size: 220,
      color: winner.total < 0 ? minus.onTile : C.ink,
    })
    // Taşın sayısının altındaki daire
    p.circle(PAD + inset + width + 34, y + height - 72, 18, C.accent)
    const size = 150
    const span = size + (winner.players.length - 1) * size * 0.72
    p.avatars(winner, WIDTH - PAD - inset - span, y + height - 54 - size, size, C.tile)
    return y + height + 16 + 48
  }

  const rowHeight = 132
  const height = 108 + winners.length * rowHeight + 24
  p.box(PAD, y + 16, INNER, height, 52, C.tileEdge)
  p.box(PAD, y, INNER, height, 52, C.tile)
  p.write(tied ? 'Berabere' : 'Kazananlar', PAD + inset, y + 84, { font: (s) => text(s, 600), size: 44, color: C.ink })
  winners.forEach((winner, i) => {
    const top = y + 108 + i * rowHeight
    const width = p.avatars(winner, PAD + inset, top + 18, 96, C.tile)
    p.write(winner.name, PAD + inset + width + 30, top + 86, {
      font: (s) => text(s, 700),
      size: 60,
      minSize: 40,
      color: C.ink,
      maxWidth: INNER - inset * 2 - width - 30 - 240,
    })
    p.write(String(winner.total), WIDTH - PAD - inset, top + 94, {
      font: score,
      size: 92,
      color: winner.total < 0 ? minus.onTile : C.ink,
      align: 'right',
    })
  })
  return y + height + 16 + 48
}

const OTHER_ROW = 116

function drawOthers(p: Painter, others: Entity[], minus: Minus, y: number): number {
  others.forEach((entity, i) => {
    const top = y + i * OTHER_ROW
    if (i > 0) p.line(top, PAD, WIDTH - PAD)
    p.write(`${entity.rank}.`, PAD, top + 74, { font: score, size: 46, color: C.muted })
    const x = PAD + 66
    const width = p.avatars(entity, x, top + 20, 76, C.page)
    p.write(entity.name, x + width + 28, top + 74, {
      font: text,
      size: 46,
      minSize: 34,
      color: C.white,
      maxWidth: INNER - 66 - width - 28 - 210,
    })
    p.write(String(entity.total), WIDTH - PAD, top + 78, {
      font: score,
      size: 64,
      color: entity.total < 0 ? minus.onPage : C.white,
      align: 'right',
    })
  })
  return others.length > 0 ? y + others.length * OTHER_ROW + 32 : y
}

const HIGHLIGHT_ROW = 124

function drawHighlights(p: Painter, highlights: { label: string; value: string }[], y: number): number {
  if (highlights.length === 0) return y
  const gap = 20
  const width = (INNER - gap) / 2
  highlights.forEach((highlight, i) => {
    const wide = highlights.length % 2 === 1 && i === highlights.length - 1
    const x = PAD + (i % 2) * (width + gap)
    const top = y + Math.floor(i / 2) * (HIGHLIGHT_ROW + gap)
    const boxWidth = wide ? INNER : width
    p.box(x, top, boxWidth, HIGHLIGHT_ROW, 26, C.surface)
    p.write(highlight.label, x + 28, top + 48, { font: text, size: 28, color: C.soft })
    p.write(highlight.value, x + 28, top + 94, {
      font: (s) => text(s, 600),
      size: 38,
      minSize: 28,
      color: C.white,
      maxWidth: boxWidth - 56,
    })
  })
  return y + Math.ceil(highlights.length / 2) * (HIGHLIGHT_ROW + gap) + 28
}

function drawRounds(p: Painter, game: Game, rounds: Round[], entities: string[], minus: Minus, y: number): number {
  const rowHeight = rounds.length > 16 ? 52 : 62
  const headHeight = 84
  const labelWidth = 96
  const height = headHeight + rounds.length * rowHeight + 20
  const columnWidth = (INNER - labelWidth - 20) / entities.length
  const centerOf = (column: number) => PAD + labelWidth + columnWidth * (column + 0.5)
  p.box(PAD, y, INNER, height, 36, C.surface)

  entities.forEach((entity, i) => {
    p.write(entity, centerOf(i), y + 54, {
      font: (s) => text(s, 600),
      size: 32,
      minSize: 24,
      color: C.white,
      align: 'center',
      maxWidth: columnWidth - 16,
    })
  })

  let number = 0
  rounds.forEach((round, row) => {
    if (!round.is_indicator_only) number++
    const top = y + headHeight + row * rowHeight
    const baseline = top + rowHeight / 2 + 14
    p.line(top, PAD + 28, WIDTH - PAD - 28)
    const label = getRoundLabel(round.details) ?? String(number)
    p.write(round.is_indicator_only ? '★' : label, PAD + labelWidth / 2 + 8, baseline, {
      font: score,
      size: 32,
      minSize: 24,
      maxWidth: labelWidth - 20,
      color: round.is_indicator_only ? C.gold : C.muted,
      align: 'center',
    })
    entities.forEach((entity, i) => {
      const value = getRoundEntityScore(game, round, entity)
      const special = value < 0 && round.okey_thrown && !isSayiliGame(game)
      p.write(String(value), centerOf(i), baseline + 2, {
        font: score,
        size: 42,
        color: value === 0 ? C.muted : special ? C.gold : value < 0 ? minus.onPage : C.white,
        align: 'center',
      })
    })
  })
  return y + height + 40
}

export async function createResultImage(input: ResultImageInput): Promise<Blob | null> {
  const { game, rounds, withRounds, avatarOf } = input
  const entities = getEntityRows(game, rounds)
  const winners = entities.filter((e) => e.won)
  const others = entities.filter((e) => !e.won)
  const highlights = getGameHighlights(game, rounds)
  // Okeyde eksi iyidir ve yeşildir, çok puanın kazandığı oyunda kötüdür
  const minus = isHighWins(game) ? { onPage: C.danger, onTile: C.ink } : { onPage: C.minus, onTile: C.tileMinus }
  const playedCount = rounds.filter((r) => !r.is_indicator_only).length

  const photos = new Map<string, HTMLImageElement>()
  const note = 'note' in game.settings ? game.settings.note ?? '' : ''
  await Promise.all([
    loadFonts(`${game.players.join('')}${note}ğüşıöçĞÜŞİÖÇ0123456789-`),
    ...game.players.map(async (player) => {
      const url = avatarOf(player)
      const photo = url ? await loadImage(url) : null
      if (photo) photos.set(player, photo)
    }),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = 8000
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const paint = () => {
    ctx.fillStyle = C.page
    ctx.fillRect(0, 0, WIDTH, canvas.height)
    const p = new Painter(ctx, photos)
    let y = drawHeader(p, game, playedCount)
    y = drawWinners(p, winners, others.length === 0, minus, y)
    y = drawOthers(p, others, minus, y)
    y = drawHighlights(p, highlights, y)
    if (withRounds) y = drawRounds(p, game, rounds, getEntities(game), minus, y)
    return y + PAD - 40
  }

  // Yükseklik içeriğe göre çıkar: önce ölçmek, sonra gerçek boyda çizmek için
  const height = Math.round(paint())
  canvas.height = height
  paint()

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}
