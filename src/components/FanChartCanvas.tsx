/**
 * TEST ONLY: the fan graph of FanChart.tsx drawn on a canvas, to measure the
 * difference in drawing time. Open the app with ?chart=canvas.
 */
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { TowerInputs, TowerResults } from '../lib/model'
import { RUIZ_LIMITS, selectionName } from '../lib/eliminators'
import { fmt } from '../lib/format'
import { AXIS_FONT_SIZE, INK, OKABE, TOOLTIP_STYLE } from './chartTheme'
import { useFanCurves } from './FanChart'

const LEFT = 72
const RIGHT = 58
const TOP = 14
const BOTTOM = 38
const TEXT = '#1e2328'
const FONT = '"IBM Plex Sans", sans-serif'

/** Round tick values from 0 to at least max. */
function niceTicks(max: number) {
  const raw = (max || 1) / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10) * pow
  return Array.from({ length: Math.ceil((max || 1) / step) + 1 }, (_, i) => i * step)
}

function FanChartCanvas({
  r,
  inputs,
  showAll,
}: {
  r: TowerResults
  inputs: TowerInputs
  showAll: boolean
}) {
  const { velocity, selected, view, shown, uMin, uMax, xTicks, data, dotPower } =
    useFanCurves(r, inputs, showAll)

  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [hover, setHover] = useState<number | null>(null)
  const [fontReady, setFontReady] = useState(false)

  useEffect(() => {
    document.fonts.ready.then(() => setFontReady(true))
  }, [])
  useLayoutEffect(() => {
    const box = boxRef.current!
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const yTicks = niceTicks(Math.max(...shown.map((id) => data[data.length - 1][id]), dotPower))
  const yMax = yTicks[yTicks.length - 1]
  const plotW = Math.max(0, size.w - LEFT - RIGHT)
  const plotH = Math.max(0, size.h - TOP - BOTTOM)
  const x = (u: number) => LEFT + ((u - uMin) / (uMax - uMin)) * plotW
  const y = (p: number) => TOP + (1 - p / yMax) * plotH

  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')
    if (!ctx || !size.w || !size.h) return
    // One canvas pixel per screen pixel, so that text and lines stay sharp.
    const dpr = window.devicePixelRatio || 1
    const pw = Math.round(size.w * dpr)
    const ph = Math.round(size.h * dpr)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.w, size.h)
    const line = (x1: number, y1: number, x2: number, y2: number) => {
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    }
    const text = (s: string, tx: number, ty: number, align: CanvasTextAlign, color = TEXT) => {
      ctx.fillStyle = color
      ctx.textAlign = align
      ctx.fillText(s, tx, ty)
    }

    // axes and ticks
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.font = `${AXIS_FONT_SIZE}px ${FONT}`
    line(LEFT, TOP, LEFT, TOP + plotH)
    line(LEFT, TOP + plotH, LEFT + plotW, TOP + plotH)
    for (const u of xTicks) {
      line(x(u), TOP + plotH, x(u), TOP + plotH + 5)
      text(String(u), x(u), TOP + plotH + 19, 'center')
    }
    for (const p of yTicks) {
      line(LEFT - 5, y(p), LEFT, y(p))
      text(fmt(p, 0), LEFT - 9, y(p) + 4, 'right')
    }
    ctx.font = `14px ${FONT}`
    text('u  (m/s)', LEFT + plotW / 2, size.h - 4, 'center')
    ctx.save()
    ctx.translate(18, TOP + plotH / 2)
    ctx.rotate(-Math.PI / 2)
    text('P  (kW)', 0, 0, 'center')
    ctx.restore()

    // curves, the selected one last so it is on top
    const order = [...shown.filter((id) => id !== selected), ...shown.filter((id) => id === selected)]
    ctx.lineJoin = 'round'
    for (const id of order) {
      const sel = id === selected || view !== 'all'
      ctx.strokeStyle = sel ? OKABE.blue : OKABE.grey
      ctx.lineWidth = sel ? 2.2 : 1.1
      ctx.globalAlpha = sel ? 1 : 0.6
      ctx.beginPath()
      data.forEach((row, i) =>
        i === 0 ? ctx.moveTo(x(row.u), y(row[id])) : ctx.lineTo(x(row.u), y(row[id])),
      )
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // names at the line ends, at least 14 px apart
    ctx.font = `500 ${AXIS_FONT_SIZE}px ${FONT}`
    const ends = shown
      .map((id) => ({ id, y: y(data[data.length - 1][id]) }))
      .sort((a, b) => a.y - b.y)
    let prev = -Infinity
    for (const e of ends) {
      prev = Math.max(e.y, prev + 14)
      const sel = e.id === selected || view !== 'all'
      text(selectionName(e.id), LEFT + plotW + 6, prev + 4, 'left', sel ? OKABE.blue : '#5d646c')
    }

    // current velocity: dashed line and dot
    if (velocity >= uMin) {
      ctx.strokeStyle = '#4b525a'
      ctx.lineWidth = 1
      ctx.setLineDash([4, 4])
      line(x(velocity), TOP, x(velocity), TOP + plotH)
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.arc(x(velocity), y(dotPower), 5, 0, 2 * Math.PI)
      ctx.fillStyle = OKABE.blue
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 2
      ctx.stroke()
    }

    // hover guide
    if (hover !== null) {
      ctx.strokeStyle = '#ccc'
      ctx.lineWidth = 1
      line(x(data[hover].u), TOP, x(data[hover].u), TOP + plotH)
    }
  })

  const onMove = (e: React.PointerEvent) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    if (px < LEFT || px > LEFT + plotW) return setHover(null)
    setHover(Math.round(((px - LEFT) / plotW) * (data.length - 1)))
  }
  const row = hover === null ? null : data[hover]

  return (
    <section className="stage-graph" aria-labelledby="fan-chart-title">
      <h3 className="input-group-title" id="fan-chart-title">
        Ideal fan air power{view === 'all' ? ', eliminators A–F and custom' : ` · ${selectionName(view)}`}
      </h3>
      <div className="chart-box" ref={boxRef}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Ideal fan air power against face velocity. The table below gives the values."
          data-font={fontReady}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'pan-y' }}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        />
        {row && (
          <div
            style={{
              ...TOOLTIP_STYLE,
              position: 'absolute',
              top: TOP,
              [x(row.u) > size.w / 2 ? 'right' : 'left']:
                x(row.u) > size.w / 2 ? size.w - x(row.u) + 10 : x(row.u) + 10,
              padding: 10,
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <p style={{ margin: 0 }}>u = {fmt(row.u, 1)} m/s</p>
            {[...shown]
              .sort((a, b) => row[b] - row[a])
              .map((id) => (
                <p key={id} style={{ margin: '4px 0 0', color: id === selected ? OKABE.blue : '#5d646c' }}>
                  {selectionName(id)} : {fmt(row[id], 2)} kW
                </p>
              ))}
          </div>
        )}
      </div>
      <p className="card-note">
        No inputs here: velocity is from stage 1, the eliminator from stage 2.
        P = A·u·Δp, Δp = Kp(Re)·½ρu² (Ruiz et al., 2019). Ideal air power for
        the eliminator only. Ruiz tested {RUIZ_LIMITS.velocityMin}–
        {RUIZ_LIMITS.velocityMax} m/s.
      </p>
    </section>
  )
}

export default memo(FanChartCanvas)
