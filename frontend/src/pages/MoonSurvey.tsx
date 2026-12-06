import { useEffect, useRef, useState } from 'react'
import type { Candidate } from './MissionPlanning'

type Terrain = { version: string; size: number; elevation: number[]; slope: (number | null)[]; illumination: (number | null)[] }
type Layer = 'terrain' | 'slope' | 'sunlight'
interface Props {
  fly: boolean; arrived: boolean; onArrive: () => void; candidates: Candidate[]
  selected: string; choose: (candidate: Candidate) => void; footprint: number; width?: number; height?: number; dataset?: string
}

export function MoonSurvey({ fly, arrived, onArrive, candidates, selected, choose, footprint, width, height, dataset }: Props) {
  const globe = useRef<HTMLCanvasElement>(null)
  const texture = useRef<ImageData | null>(null)
  const [terrain, setTerrain] = useState<Terrain>()
  const [terrainError, setTerrainError] = useState(false)
  const [textureReady, setTextureReady] = useState(false)
  const [layer, setLayer] = useState<Layer>('terrain')
  const [tilt, setTilt] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [angle, setAngle] = useState(0)
  const finish = useRef(onArrive)
  finish.current = onArrive

  useEffect(() => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      if (context) {
        context.drawImage(image, 0, 0)
        texture.current = context.getImageData(0, 0, canvas.width, canvas.height)
        setTextureReady(true)
      }
    }
    image.src = './moon-lroc.jpg'
    const controller = new AbortController()
    fetch('./shackleton-terrain.json', { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error()
      return response.json() as Promise<Terrain>
    }).then(setTerrain).catch(() => { if (!controller.signal.aborted) setTerrainError(true) })
    return () => {
      controller.abort()
      image.onload = null
    }
  }, [])

  useEffect(() => {
    if (arrived) return
    const canvas = globe.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const size = canvas.width
    const pixels = context.createImageData(size, size)
    const start = performance.now()
    let frame = 0

    function draw(now: number) {
      const progress = fly ? Math.min(1, (now - start) / 3400) : 0
      const ease = progress * progress * (3 - 2 * progress)
      const radius = size * (0.37 + 0.92 * ease)
      const latitude = (8 - 98 * ease) * Math.PI / 180
      const sin = Math.sin(latitude)
      const cos = Math.cos(latitude)
      const source = texture.current
      for (let row = 0; row < size; row++) {
        const y = (size / 2 - row) / radius
        for (let col = 0; col < size; col++) {
          const x = (col - size / 2) / radius
          const distance = x * x + y * y
          const output = 4 * (row * size + col)
          if (distance >= 1) {
            pixels.data[output + 3] = 0
            continue
          }
          const z = Math.sqrt(1 - distance)
          const sun = Math.max(0, (-0.45 * x + 0.25 * y + 0.86 * z))
          const shade = 0.25 + 0.75 * sun
          let gray = 172
          if (source) {
            const lon = Math.atan2(x, z * cos - y * sin) - ease * Math.PI / 4
            const lat = Math.asin(Math.max(-1, Math.min(1, y * cos + z * sin)))
            const u = Math.floor((lon / (2 * Math.PI) + 1.5) * source.width) % source.width
            const v = Math.min(source.height - 1, Math.floor((0.5 - lat / Math.PI) * source.height))
            gray = source.data[(v * source.width + u) * 4]
          }
          pixels.data[output] = pixels.data[output + 1] = pixels.data[output + 2] = gray * shade
          pixels.data[output + 3] = 255
        }
      }
      context!.putImageData(pixels, 0, 0)
      if (fly && progress < 1) frame = requestAnimationFrame(draw)
      else if (fly) finish.current()
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [fly, arrived, textureReady])

  if (!arrived) return <div className="planner-globe">
    <canvas ref={globe} width={300} height={300} role="img" aria-label="Moon globe approaching the lunar south pole" />
    <span>South pole · Shackleton study area</span>
  </div>

  if (!terrain) return <div className="planner-globe"><p role="status">{terrainError ? 'Terrain view unavailable. Use the candidate list below.' : 'Loading Shackleton terrain…'}</p></div>
  if (dataset && terrain.version !== dataset) return <div className="planner-globe"><p>The terrain for this saved dataset is unavailable. Its evidence is shown below.</p></div>

  const focus = candidates.find(candidate => candidate.id === selected)
  const project = (u: number, v: number, altitude: number) => {
    const radians = angle * Math.PI / 180
    const x = (u - 0.5) * Math.cos(radians) - (v - 0.5) * Math.sin(radians)
    const y = (u - 0.5) * Math.sin(radians) + (v - 0.5) * Math.cos(radians)
    return tilt
      ? { x: 320 + x * 475, y: 210 + y * 305 - (altitude - 0.5) * 66, depth: y }
      : { x: 320 + x * 400, y: 210 + y * 400, depth: y }
  }
  const sample = (u: number, v: number) => terrain.elevation[Math.max(0, Math.min(terrain.size - 1, Math.round(v * (terrain.size - 1)))) * terrain.size
    + Math.max(0, Math.min(terrain.size - 1, Math.round(u * (terrain.size - 1))))]
  const point = (u: number, v: number) => project(u, v, sample(u, v))
  const asPair = ({ x, y }: { x: number; y: number }) => `${x.toFixed(1)},${y.toFixed(1)}`
  const cells = []
  for (let row = 0; (tilt || layer !== 'terrain') && row < terrain.size - 1; row++) {
    for (let col = 0; col < terrain.size - 1; col++) {
      const index = row * terrain.size + col
      const u = col / (terrain.size - 1)
      const v = row / (terrain.size - 1)
      const step = 1 / (terrain.size - 1)
      const points = [point(u, v), point(u + step, v), point(u + step, v + step), point(u, v + step)]
      const east = terrain.elevation[index + 1] - terrain.elevation[index]
      const south = terrain.elevation[index + terrain.size] - terrain.elevation[index]
      const relief = 151 + Math.max(-72, Math.min(78, (east + south) * 650))
      const sun = terrain.illumination[index]
      const slope = terrain.slope[index]
      const color = layer === 'sunlight' ? sun === null ? '#4c4d49' : `hsl(44 55% ${15 + sun * 0.62}%)`
        : layer === 'slope' ? slope === null ? '#4c4d49' : `hsl(${Math.max(15, 115 - slope * 3)} 27% 45%)`
        : `rgb(${relief} ${relief} ${relief})`
      cells.push({ index, points: points.map(asPair).join(' '), color, depth: points.reduce((sum, item) => sum + item.depth, 0) })
    }
  }
  cells.sort((a, b) => a.depth - b.depth)
  const center = focus && zoom > 1 ? point(focus.u, focus.v) : { x: 320, y: 210 }
  const rx = footprint / (2 * (width ?? 1))
  const ry = footprint / (2 * (height ?? 1))

  return <div className="planner-terrain">
    <div className="planner-terrain-title"><strong>Shackleton rim</strong><span>LOLA terrain · South pole</span></div>
    <div className="button-group planner-map-tools" aria-label="Terrain controls">
      <div className="planner-layer-toggle" role="group" aria-label="Map layer">
        {([['terrain', 'Terrain'], ['slope', 'Slope'], ['sunlight', 'Sunlight']] as const).map(([value, label]) =>
          <button key={value} type="button" aria-pressed={layer === value} onClick={() => setLayer(value)}>{label}</button>)}
      </div>
      <div className="planner-layer-toggle" role="group" aria-label="Map view">
        <button type="button" aria-pressed={!tilt} onClick={() => { setTilt(false); setAngle(0) }}>Overhead</button>
        <button type="button" aria-pressed={tilt} onClick={() => { setTilt(true); setAngle(0) }}>3D relief</button>
        <button type="button" aria-label="Rotate terrain left" onClick={() => setAngle(value => (value - 30) % 360)}>↶</button>
        <button type="button" aria-label="Rotate terrain right" onClick={() => setAngle(value => (value + 30) % 360)}>↷</button>
        <button type="button" aria-label={zoom === 1 ? 'Zoom to selected area' : 'Zoom out'} onClick={() => setZoom(value => value === 1 ? 2 : 1)}>{zoom === 1 ? '+' : '−'}</button>
      </div>
    </div>
    <svg data-tilted={tilt} viewBox={tilt || angle ? '0 0 640 420' : '80 0 480 420'} role="img" aria-label="Shackleton terrain and candidate footprints. Select a candidate from the results below.">
      <g transform={`translate(320 210) scale(${zoom}) translate(${-center.x} ${-center.y})`}>
        {!tilt && layer === 'terrain' && <image href="./shackleton-relief.webp" x="120" y="10" width="400" height="400" transform={`rotate(${angle} 320 210)`} />}
        {cells.map(cell => <polygon key={cell.index} points={cell.points} fill={cell.color} stroke={cell.color} strokeWidth="0.7" />)}
        {candidates.map(candidate => {
          const { x, y } = point(candidate.u, candidate.v)
          const color = candidate.status === 'meets' ? '#c5e4ad' : candidate.status === 'fails' ? '#fac896' : '#eeeeee'
          const corners = [[-rx,-ry],[rx,-ry],[rx,ry],[-rx,ry]]
            .map(([dx, dy]) => asPair(point(candidate.u + dx, candidate.v + dy))).join(' ')
          return <g key={candidate.id} className="planner-marker" onClick={() => choose(candidate)}>
            <polygon points={corners} fill={color} fillOpacity=".25" stroke={color} strokeWidth={selected === candidate.id ? 2 : 1} />
            <circle cx={x} cy={y} r={selected === candidate.id ? 5 : 3} fill={color} />
            <text x={x + 9} y={y - 7} fill={color} stroke="#222" strokeWidth="3.5" paintOrder="stroke" fontSize="13" fontWeight="650">{candidate.id}</text>
          </g>
        })}
      </g>
    </svg>
    <p>{layer === 'slope' ? 'Green: gentler slope · Copper: steeper slope'
      : layer === 'sunlight' ? 'Brighter yellow: higher archive-period illumination · Gray: unavailable'
      : tilt ? 'LOLA elevation with exaggerated vertical relief' : 'Shaded relief derived from LOLA elevation'}</p>
  </div>
}
