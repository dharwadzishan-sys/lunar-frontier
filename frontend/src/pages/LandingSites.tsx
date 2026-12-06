import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, PageTitle, RiskBadge, Select, Table } from '../components/ui'
import { useMission } from '../mission/context'
import { factorKeys, factorLabels, riskClasses } from '../mission/model'

export default function LandingSites() {
  const { ranked } = useMission()
  const [query, setQuery] = useState('')
  const [risk, setRisk] = useState('')
  const visible = ranked.filter(({ site, risk: classification }) =>
    (!risk || risk === classification) && `${site.name} ${site.area} ${site.id}`.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return <>
    <PageTitle title="Landing Sites" description="Inspect the mission’s simulated candidate sites." />
    <section className="panel detail-panel">
      <div className="button-group">
        <input className="input" type="search" aria-label="Search landing sites" placeholder="Search sites" value={query} onChange={event => setQuery(event.target.value)} />
        <Select aria-label="Filter by risk" value={risk} onChange={event => setRisk(event.target.value)}>
          <option value="">All risk levels</option>{riskClasses.map(item => <option key={item}>{item}</option>)}
        </Select>
      </div>
      {visible.length ? <Table aria-label="Landing site ranking"><thead><tr>
        <th scope="col">Site</th>{factorKeys.map(key => <th key={key} scope="col">{factorLabels[key]}</th>)}<th scope="col">Score</th><th scope="col">Risk</th>
      </tr></thead><tbody>{visible.map(({ site, score, risk, factors }) => <tr key={site.id}>
        <th scope="row"><Link className="table-link" to={`/explorer?site=${encodeURIComponent(site.id)}`}>{site.name}</Link><span className="coordinate">{site.area}</span></th>
        {factors.map(factor => <td key={factor.key}>{factor.measurement}</td>)}<td>{score}/100</td><td><RiskBadge risk={risk} /></td>
      </tr>)}</tbody></Table> : <EmptyState title="No matching sites">Try a different search or risk level.</EmptyState>}
    </section>
  </>
}
