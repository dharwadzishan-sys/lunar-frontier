import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useReducedMotion } from 'motion/react'
import { PageTitle, SectionTitle, Select, Table } from '../components/ui'
import { MoonSurvey } from './MoonSurvey'

type Rules = { mission: 'solar' | 'survey'; footprint: number; slopeLimit: number; minimumTerrain: number; preference: 'sunlight' | 'terrain' }
export type Candidate = {
  id: string; east: number; north: number; u: number; v: number
  status: 'meets' | 'fails' | 'unknown'; terrain: number | null; illumination: number | null; coverage: number
}
type Result = { rules: Rules; dataset: string; width: number; height: number; candidates: Candidate[] }
type Saved = { id: string; createdAt: string; selected: string; result: Result }

const presets: Record<Rules['mission'], Rules> = {
  solar: { mission: 'solar', footprint: 200, slopeLimit: 15, minimumTerrain: 90, preference: 'sunlight' },
  survey: { mission: 'survey', footprint: 200, slopeLimit: 10, minimumTerrain: 90, preference: 'terrain' },
}
const missionNames = { solar: 'Solar-powered surface mission', survey: 'Balanced landing survey' }
const statusLabels = { meets: 'Meets requirement', fails: 'Fails requirement', unknown: 'Needs terrain data' }
const percent = (value: number | null) => value === null ? 'Unavailable' : `${value.toFixed(1)}%`

async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/planner${path}`, body === undefined ? undefined : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(response.status === 404 ? 'Assessment not found.' : `The request failed (HTTP ${response.status}). Please try again.`)
  return response.json()
}

export default function MissionPlanning() {
  const reduceMotion = useReducedMotion()
  const [rules, setRules] = useState<Rules>(presets.solar)
  const [result, setResult] = useState<Result>()
  const [fly, setFly] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [searching, setSearching] = useState(false)
  const [selected, setSelected] = useState('')
  const [comparison, setComparison] = useState('')
  const [saved, setSaved] = useState<Saved>()
  const [runId, setRunId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<{ candidate: string; key: string } | undefined>(undefined)
  const resultsHeading = useRef<HTMLHeadingElement>(null)
  const resultsVisible = arrived && !!result

  useEffect(() => {
    if (resultsVisible) resultsHeading.current?.focus()
  }, [resultsVisible])

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaved(undefined)
    setResult(undefined)
    setArrived(!!reduceMotion)
    setFly(!reduceMotion)
    setSearching(true)
    pending.current = undefined
    try {
      const next = await request<Result>('/search', rules)
      const first = next.candidates[0]?.id ?? ''
      setSelected(first)
      setComparison(next.candidates.find(candidate => candidate.id !== first)?.id ?? '')
      setResult(next)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The search could not be completed.')
      setArrived(true)
      setFly(false)
    } finally {
      setSearching(false)
    }
  }

  function arrive() {
    setArrived(true)
    setFly(false)
  }

  async function save() {
    if (!result || !active || active.status !== 'meets' || busy) return
    setBusy(true)
    setError('')
    setSaved(undefined)
    try {
      if (pending.current?.candidate !== selected) pending.current = { candidate: selected, key: crypto.randomUUID() }
      const run = await request<Saved>('/runs', { rules: result.rules, candidate: selected, key: pending.current.key })
      setSaved(run)
      setRunId(run.id)
      pending.current = undefined
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The assessment could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  async function retrieve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !runId.trim()) return
    setBusy(true)
    setError('')
    try {
      const run = await request<Saved>(`/runs/${encodeURIComponent(runId.trim())}`)
      setSaved(run)
      setResult(run.result)
      setRules(run.result.rules)
      setSelected(run.selected)
      setComparison(run.result.candidates.find(candidate => candidate.id !== run.selected)?.id ?? '')
      setArrived(true)
      pending.current = undefined
      resultsHeading.current?.focus()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The assessment could not be retrieved.')
    } finally {
      setBusy(false)
    }
  }

  function choose(candidate: Candidate) {
    if (candidate.id === comparison) setComparison(selected)
    setSelected(candidate.id)
  }

  const active = result?.candidates.find(candidate => candidate.id === selected)
  const other = result?.candidates.find(candidate => candidate.id === comparison)
  const suggested = result?.candidates.filter(candidate => candidate.status === 'meets') ?? []
  const screened = result?.candidates.filter(candidate => candidate.status !== 'meets') ?? []

  return <>
    <PageTitle title="Plan a lunar mission" description="Set your requirements and explore candidate areas near Shackleton using archived lunar data." action={<Link className="button secondary" to="/">Practice simulation</Link>} />
    <div className="planner-layout">
      <form className="panel detail-panel planner-form" onSubmit={search}>
        <SectionTitle title="Mission requirements" />
        <fieldset disabled={searching || fly || busy} className="planner-controls">
          <label className="field">Example mission<Select value={rules.mission} onChange={event => setRules(presets[event.target.value as Rules['mission']])}>
            <option value="solar">{missionNames.solar}</option><option value="survey">{missionNames.survey}</option>
          </Select></label>
          <label className="field">Square touchdown footprint<Select value={rules.footprint} onChange={event => setRules({ ...rules, footprint: +event.target.value })}>
            <option value={100}>100 × 100 m</option><option value={200}>200 × 200 m</option><option value={400}>400 × 400 m</option>
          </Select></label>
          <label className="field">Slope limit (degrees)<input className="input" type="number" min="1" max="30" required value={rules.slopeLimit || ''} onChange={event => setRules({ ...rules, slopeLimit: +event.target.value })} /></label>
          <label className="field">Minimum area within slope limit (%)<input className="input" type="number" min="1" max="100" required value={rules.minimumTerrain || ''} onChange={event => setRules({ ...rules, minimumTerrain: +event.target.value })} /></label>
          <label className="field">Preference among qualifying areas<Select value={rules.preference} onChange={event => setRules({ ...rules, preference: event.target.value as Rules['preference'] })}>
            <option value="sunlight">More mapped illumination</option><option value="terrain">More area within slope limit</option>
          </Select></label>
          <button className="button primary" type="submit">Find landing sites</button>
        </fieldset>
      </form>
      <div className="panel planner-scene">
        <MoonSurvey fly={fly} arrived={arrived} onArrive={arrive} candidates={resultsVisible ? result.candidates : []}
          selected={selected} choose={choose} footprint={result?.rules.footprint ?? rules.footprint}
          width={result?.width} height={result?.height} dataset={result?.dataset} />
        {fly && <button className="button secondary planner-skip" type="button" onClick={arrive}>Skip fly-in</button>}
        {searching && <p className="planner-progress" role="status">Checking candidate areas…</p>}
      </div>
    </div>
    {error && <p role="alert" className="risk-notice">{error}</p>}
    {resultsVisible && <section className="page-section panel detail-panel" aria-labelledby="suggested-areas">
      <h2 id="suggested-areas" ref={resultsHeading} tabIndex={-1}>Suggested landing areas</h2>
      <p>{missionNames[result.rules.mission]} · At least {result.rules.minimumTerrain}% of the {result.rules.footprint} m footprint at or below {result.rules.slopeLimit}°.</p>
      {!suggested.length && <p>No area met the current requirements. Review the evidence below or adjust the slope requirement.</p>}
      {suggested.length > 0 && <p>{suggested.length} areas qualify, ordered by {result.rules.preference === 'sunlight' ? 'mapped illumination' : 'share within the slope limit'}.</p>}
      {suggested.length > 0 && <p><strong>{suggested[0].id}</strong> is the first suggestion. {percent(suggested[0].terrain)} of its footprint meets the slope limit
        {suggested[0].illumination !== null && `, with ${percent(suggested[0].illumination)} mapped illumination`}.</p>}
      {[{ label: 'Qualifying areas', candidates: suggested }, { label: 'Other evaluated areas', candidates: screened }].map(group => group.candidates.length > 0 && <div key={group.label}>
        <h3>{group.label}</h3><div className="button-group">{group.candidates.map(candidate => <button key={candidate.id} type="button"
          className={`button ${selected === candidate.id ? 'primary' : 'secondary'}`} aria-pressed={selected === candidate.id} onClick={() => choose(candidate)}>
          {candidate.id} · {statusLabels[candidate.status]}
        </button>)}</div>
      </div>)}
      {active && <div className="page-section">
        <label className="field planner-compare">Compare {active.id} with<Select value={comparison} onChange={event => setComparison(event.target.value)}>
          <option value="">Choose another area</option>{result.candidates.filter(candidate => candidate.id !== active.id).map(candidate => <option key={candidate.id}>{candidate.id}</option>)}
        </Select></label>
        <Table aria-label="Landing area comparison"><thead><tr><th scope="col">Evidence</th>{[active, other].map(candidate => candidate && <th key={candidate.id} scope="col">{candidate.id}</th>)}</tr></thead>
          <tbody>{([
            ['Terrain requirement', (candidate: Candidate) => statusLabels[candidate.status]],
            ['Area within slope limit', (candidate: Candidate) => percent(candidate.terrain)],
            ['Slope data coverage', (candidate: Candidate) => percent(candidate.coverage)],
            ['Mapped illumination', (candidate: Candidate) => percent(candidate.illumination)],
            ['Polar grid coordinates', (candidate: Candidate) => `${candidate.east} m E, ${candidate.north} m N`],
            ['Communications and small obstacles', () => 'Not evaluated'],
          ] as [string, (candidate: Candidate) => string][]).map(([label, value]) => <tr key={label}><th scope="row">{label}</th>
            {[active, other].map(candidate => candidate && <td key={candidate.id}>{value(candidate)}</td>)}</tr>)}</tbody></Table>
        <p><a href="https://pgda.gsfc.nasa.gov/products/78">LOLA terrain · 5 m grid</a> ·
          {' '}<a href="https://data.lroc.im-ldi.com/lroc/view_rdr/WAC_POLE_ILL_TWI_SOUTH">LROC illumination · 100 m grid</a> · Dataset {result.dataset}</p>
        <p>Illumination is an archive-period average. These classroom requirements do not certify a landing.</p>
        <button className="button primary" type="button" onClick={() => void save()} disabled={active.status !== 'meets' || busy}>
          {busy ? 'Working…' : `Save assessment for ${active.id}`}
        </button>
      </div>}
    </section>}
    <section className="panel detail-panel page-section" aria-label="Planner history">
      <SectionTitle title="Planner history" />
      {saved && <p role="status">{saved.selected} assessment · <strong className="mono">{saved.id}</strong></p>}
      <form className="planner-history" onSubmit={retrieve}>
        <label className="field">Saved assessment ID<input className="input" value={runId} onChange={event => setRunId(event.target.value)} required /></label>
        <button className="button secondary" disabled={busy || searching || fly || !runId.trim()}>Open assessment</button>
      </form>
    </section>
  </>
}
