import { useRef, useState, type PointerEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Compass, Crosshair, Layers3, MapPin, Minus, Mountain, Plus, RotateCcw, ScanLine, Sun } from 'lucide-react'
import { DetailLink, EmptyState, PageTitle, RiskBadge, ScoreRing, Select, SimulationNote, Tooltip } from '../components/ui'
import { useMission } from '../mission/context'
import { coordinates, riskClasses, riskTone, type Site } from '../mission/model'

const layerLabels = { imagery: 'Terrain imagery', grid: 'Coordinate grid', markers: 'Candidate sites', halos: 'Risk halos' }
const gridSteps = [0.2, 0.4, 0.6, 0.8]
const center = { x: 0, y: 0 }

export default function Explorer() {
  const { data, ranked } = useMission()
  const [params, setParams] = useSearchParams()
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState(center)
  const [layerPanel, setLayerPanel] = useState(false)
  const [layers, setLayers] = useState({ imagery: true, grid: false, markers: true, halos: false })
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; pan: typeof center } | null>(null)
  const selected = ranked.find(result => result.site.id === params.get('site')) ?? ranked[0]
  function position(site: Site) {
    return { x: site.x / 100, y: site.y / 100 }
  }

  function clampPan(next: typeof center, scale: number) {
    const width = frame.current?.clientWidth ?? 0
    const height = frame.current?.clientHeight ?? 0
    const limitX = width * (scale - 1) / 2
    const limitY = height * (scale - 1) / 2
    return { x: Math.max(-limitX, Math.min(limitX, next.x)), y: Math.max(-limitY, Math.min(limitY, next.y)) }
  }

  function changeZoom(value: number) {
    const next = Math.max(1, Math.min(3, value))
    setZoom(next)
    setPan(previous => clampPan({ x: previous.x * next / zoom, y: previous.y * next / zoom }, next))
  }

  function focusSite(site: Site) {
    setParams({ site: site.id }, { replace: true })
    const point = position(site)
    setPan(clampPan({ x: (0.5 - point.x) * (frame.current?.clientWidth ?? 0) * zoom, y: (0.5 - point.y) * (frame.current?.clientHeight ?? 0) * zoom }, zoom))
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (zoom === 1 || event.button !== 0 || (event.target as HTMLElement).closest('button, a, label')) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, pan }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const origin = drag.current
    if (!origin || origin.id !== event.pointerId) return
    setPan(clampPan({ x: origin.pan.x + event.clientX - origin.x, y: origin.pan.y + event.clientY - origin.y }, zoom))
  }

  return <>
    <PageTitle title="Mission Explorer" description="Inspect the four practice sites on the Shackleton crater mosaic." action={<Link to="/planner" className="button secondary"><Compass size={16} /> Open Mission Planner</Link>} />
    <div className="explorer-layout">
      <section className="terrain-panel" aria-label="Lunar terrain explorer">
        <div className="terrain-toolbar"><div><Compass size={18} aria-hidden /><strong>Shackleton Crater</strong></div><span>Simulated site markers</span></div>
        <div ref={frame} className={`map-viewport ${zoom > 1 ? 'pannable' : ''}`} onPointerDown={startDrag} onPointerMove={moveDrag} onLostPointerCapture={() => { drag.current = null }}>
          <div className="map-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
            {layers.imagery && <img draggable={false} src="./shackleton.jpg" alt="Shackleton crater mosaic from LROC and ShadowCam" className="map-image" />}
            {layers.grid && <div className="map-grid" aria-hidden>{gridSteps.map(value => <div key={value} className="longitude-line" style={{ left: `${value * 100}%` }}><span>{Math.round(value * 100)}%</span></div>)}{gridSteps.map(value => <div key={value} className="latitude-line" style={{ top: `${value * 100}%` }}><span>{Math.round(value * 100)}%</span></div>)}</div>}
            {layers.markers && ranked.map(result => {
              const point = position(result.site)
              const active = selected?.site.id === result.site.id
              return <button type="button" key={result.site.id} aria-label={`Inspect ${result.site.name}, ${result.risk}`} aria-pressed={active} className={`map-marker ${riskTone(result.risk)} ${layers.halos ? 'has-halo' : ''}`} style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%`, transform: `translate(-50%, -50%) scale(${1 / zoom})` }} onClick={() => focusSite(result.site)}>
                <span className="marker-point" aria-hidden>{result.site.id}</span><span className="marker-label">{result.site.name}</span>
              </button>
            })}
          </div>
          <div className="map-controls" aria-label="Map controls">
            <Tooltip text="Zoom in"><button aria-label="Zoom in" onClick={() => changeZoom(zoom + 0.5)} disabled={zoom === 3}><Plus size={19} /></button></Tooltip>
            <Tooltip text="Zoom out"><button aria-label="Zoom out" onClick={() => changeZoom(zoom - 0.5)} disabled={zoom === 1}><Minus size={19} /></button></Tooltip>
            <Tooltip text="Reset map"><button aria-label="Reset map" onClick={() => { setZoom(1); setPan(center) }}><RotateCcw size={16} /></button></Tooltip>
            <Tooltip text="Map layers"><button aria-label="Map layers" aria-expanded={layerPanel} aria-controls="map-layers" onClick={() => setLayerPanel(open => !open)}><Layers3 size={17} /></button></Tooltip>
          </div>
          {layerPanel && <fieldset id="map-layers" className="map-layer-menu"><legend>Map layers</legend>{Object.entries(layerLabels).map(([key, label]) => {
            const layer = key as keyof typeof layers
            return <label key={layer}><input type="checkbox" checked={layers[layer]} onChange={event => setLayers({ ...layers, [layer]: event.target.checked })} />{label}</label>
          })}</fieldset>}
          <div className="map-scale" aria-label={`Map magnification ${zoom} times`}>{zoom.toFixed(1)}×</div>
        </div>
        <div className="explorer-site-strip" role="group" aria-label="Inspect a candidate">
          {data.sites.map(site => <button key={site.id} type="button" aria-pressed={site.id === selected?.site.id} onClick={() => focusSite(site)}>
            <MapPin size={14} aria-hidden />{site.name}
          </button>)}
          <Link to="/sites">All site measurements</Link>
        </div>
        <div className="terrain-legend">{riskClasses.map(risk => <span key={risk} className={riskTone(risk)}><i className="dot" />{risk}</span>)}<a href="https://www.nasa.gov/missions/lro/nasa-moon-camera-mosaic-sheds-light-on-lunar-south-pole/" target="_blank" rel="noreferrer">LROC / ShadowCam imagery</a></div>
      </section>
      <aside className="panel inspector" aria-label="Site inspector">
        <div className="inspector-header"><Crosshair size={18} /><h2>Site Inspector</h2></div>
        {selected ? <>
          <label className="field"><span>Candidate site</span><Select value={selected.site.id} onChange={event => { const site = data.sites.find(item => item.id === event.target.value); if (site) focusSite(site) }}>{data.sites.map(site => <option key={site.id} value={site.id}>{site.name} · {site.id}</option>)}</Select></label>
          <div className="inspector-name"><div><h3>{selected.site.name}</h3><p className="mono coordinate">{coordinates(selected.site)}</p></div><RiskBadge risk={selected.risk} /></div>
          <ScoreRing score={selected.score} risk={selected.risk} />
          <dl className="inspector-factors">{[ScanLine, Mountain, Sun, Layers3].map((Icon, i) => { const factor = selected.factors[i]; return <div key={factor.key}><dt><Icon size={16} />{factor.label}</dt><dd><span>{factor.level}</span><strong className="mono">{factor.measurement}</strong></dd></div> })}</dl>
          <Link className="button primary" to={`/analysis?site=${encodeURIComponent(selected.site.id)}`}><ScanLine size={16} /> View risk analysis</Link>
        </> : <EmptyState title="No sites to inspect">Candidate sites appear when the mission API returns a ranking.<DetailLink to="/sites">View landing sites</DetailLink></EmptyState>}
      </aside>
    </div>
    <SimulationNote>Terrain photograph from LROC and ShadowCam. The grid, site markers and coordinates use a simulated frame independent of the imagery’s geographic projection.</SimulationNote>
  </>
}
