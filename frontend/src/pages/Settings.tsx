import { PageTitle, SectionTitle, Select } from '../components/ui'
import { useMission } from '../mission/context'
import { factorKeys, factorLabels, profiles, type Profile } from '../mission/model'

export default function Settings() {
  const { profile, setProfile, weights, busy } = useMission()
  return <>
    <PageTitle title="Settings" description="Choose the mission priority used by the Java scoring service." />
    <section className="panel detail-panel">
      <SectionTitle title="Mission priority" />
      <label className="field"><span>Scoring profile</span><Select value={profile} disabled={busy} onChange={event => setProfile(event.target.value as Profile)}>
        <option value="balanced">{profiles.balanced}</option><option value="power">{profiles.power}</option>
      </Select></label>
      {weights && <dl className="site-signals">{factorKeys.map(key => <div key={key}><dt>{factorLabels[key]}</dt><dd>{weights[key]}%</dd></div>)}</dl>}
    </section>
  </>
}
