import { useState, type FormEvent } from 'react'
import { EmptyState, PageTitle, RiskBadge, SectionTitle, Table } from '../components/ui'
import { useMission } from '../mission/context'
import { assessments, dateLabel, profiles, type AnalysisRun } from '../mission/model'
import { loadRun } from '../mission/repository'

export default function MissionHistory() {
  const { profile, ranked, runs, busy, saveError, save } = useMission()
  const [id, setId] = useState('')
  const [opened, setOpened] = useState<AnalysisRun>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function openRun(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || !id.trim()) return
    setLoading(true)
    setError('')
    setOpened(undefined)
    try {
      setOpened(await loadRun(id.trim()))
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The saved analysis could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  return <>
    <PageTitle title="Mission History" description="Save an analysis or retrieve its stored ranking by run ID." action={
      <button className="button primary" disabled={busy || !ranked.length} onClick={() => void save()}>
        {busy ? 'Saving…' : saveError ? 'Retry save' : `Save ${profiles[profile]} analysis`}
      </button>
    } />
    {saveError && <p role="alert">{saveError}</p>}
    <section className="panel detail-panel">
      <SectionTitle title="Saved this session" />
      {runs.length ? <ul className="breakdown-list">{runs.map(run => <li key={run.id}>
        <strong>{profiles[run.profile]} · {dateLabel(run.createdAt)}</strong>
        <a className="text-link" href={`/api/runs/${encodeURIComponent(run.id)}`} target="_blank" rel="noreferrer">Open saved run {run.id}</a>
      </li>)}</ul> : <EmptyState title="No runs saved this session">Save the current ranking to get a run ID.</EmptyState>}
    </section>
    <section className="panel detail-panel page-section">
      <SectionTitle title="Retrieve a saved run" />
      <form className="field" onSubmit={openRun}>
        <label htmlFor="run-id">Run ID</label><input className="input" id="run-id" value={id} onChange={event => setId(event.target.value)} required />
        <button className="button secondary" disabled={loading || !id.trim()}>{loading ? 'Loading…' : 'Retrieve analysis'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {opened && <div className="page-section"><h3>{profiles[opened.ranking.profile]} · Model {opened.modelVersion}</h3>
        <Table aria-label="Saved ranking"><thead><tr><th scope="col">Site</th><th scope="col">Score</th><th scope="col">Risk</th></tr></thead>
          <tbody>{assessments(opened.ranking).map(({ site, score, risk }) => <tr key={site.id}><th scope="row">{site.name}</th><td>{score}/100</td><td><RiskBadge risk={risk} /></td></tr>)}</tbody>
        </Table>
      </div>}
    </section>
  </>
}
