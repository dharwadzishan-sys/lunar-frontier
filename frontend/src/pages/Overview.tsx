import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, CircleAlert, Compass, Crosshair, MapPin, Mountain, ScanLine, ShieldCheck, Sun, Target } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { BentoGrid, BentoGridItem, CardSpotlight, NumberTicker } from '../components/registry'
import { useScrollReveal } from '../components/scroll-motion'
import { DetailLink, EmptyState, Meter, PageTitle, RiskBadge, SectionTitle } from '../components/ui'
import { useMission } from '../mission/context'
import { coordinates, missionName, rankingReason, riskTone, type Assessment, type Profile } from '../mission/model'

const exampleMissions = [
  {
    profile: 'balanced',
    title: 'Balanced landing survey',
    question: 'Which site has the best mix of gentle terrain and available sunlight?',
    icon: Mountain,
  },
  {
    profile: 'power',
    title: 'Solar-powered surface mission',
    question: 'Which site moves into first place when sunlight counts for 60% of the score?',
    icon: Sun,
  },
] satisfies { profile: Profile; title: string; question: string; icon: typeof Sun }[]

export function SiteSignals({ assessment }: { assessment: Assessment }) {
  const [crater, slope, sunlight] = assessment.factors
  return <dl className="site-signals">
    <div><dt><ScanLine size={14} aria-hidden /> Crater risk</dt><dd>{crater.level}</dd></div>
    <div><dt><Mountain size={14} aria-hidden /> Slope risk</dt><dd>{slope.level}</dd></div>
    <div><dt><Sun size={14} aria-hidden /> Sunlight</dt><dd>{sunlight.level}</dd></div>
  </dl>
}

function Candidate({ assessment, featured }: { assessment: Assessment; featured: boolean }) {
  const { site, score, risk } = assessment
  return <CardSpotlight className={`candidate ${featured ? 'featured-candidate' : ''}`}>
    <div className="candidate-meta"><span className="mono">{site.id}</span>{featured && <span className="candidate-feature"><Target size={13} /> Recommended</span>}</div>
    <div className="candidate-title"><div><h3>{site.name}</h3><span className="mono coordinate">{coordinates(site)}</span></div><RiskBadge risk={risk} /></div>
    <div className="candidate-score"><span>Safety score</span><strong aria-label={`${score}%`}><NumberTicker value={score} aria-hidden />%</strong></div>
    <Meter value={score} tone={riskTone(risk)} label={`${site.name} safety score`} />
    <SiteSignals assessment={assessment} />
    <DetailLink to={`/explorer?site=${encodeURIComponent(site.id)}`}>View details <span className="sr-only">for {site.name}</span></DetailLink>
  </CardSpotlight>
}

export function Overview() {
  const { data, ranked, busy, setProfile } = useMission()
  const navigate = useNavigate()
  const hero = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: hero, offset: ['start 25%', 'end start'] })
  const parallax = useTransform(scrollYProgress, [0, 1], [0, 38])
  const recommended = ranked[0]
  const displaySites = ranked
  const highRisk = ranked.filter(item => item.risk === 'High Risk').length
  const reveal = useScrollReveal()

  return <>
    <PageTitle title="Mission Overview" description="Lunar Landing Site Selection & Risk Analysis System" />
    <section className="hero" ref={hero} aria-labelledby="hero-title">
      <motion.div className="hero-photo" style={reduced ? undefined : { y: parallax }}><img src="./shackleton.jpg" alt="LROC and ShadowCam mosaic of Shackleton crater at the Moon’s south pole" fetchPriority="high" /></motion.div>
      <div className="hero-shade" />
      <div className="hero-survey" aria-hidden><span className="survey-target"><Crosshair size={32} strokeWidth={1} /><span>SHACKLETON REGION</span></span><span className="survey-corner one" /><span className="survey-corner two" /></div>
      <div className="hero-content"><p className="hero-eyebrow"><span /> {missionName.toUpperCase()}</p>
        <h2 id="hero-title">Find the right<br /> place to land.</h2>
        <p className="hero-description">Explore lunar terrain, evaluate surface conditions and identify suitable landing locations through intelligent risk analysis.</p>
        <div className="button-group">
          <Link className="button hero-button" to="/planner"><Target size={18} /> Plan a lunar mission</Link>
          <Link className="button dark-secondary" to="/explorer"><Compass size={18} /> Practice on the map</Link>
        </div>
      </div>
      <p className="hero-credit">LUNAR SOUTH POLE <span /> LROC / SHADOWCAM</p>
    </section>

    <section className="page-section" aria-label="Example missions">
      <SectionTitle title="Try an example mission" description="Choose a scenario and see what the same four simulated landing sites can tell you." />
      <div className="example-missions">
        {exampleMissions.map(({ profile, title, question, icon: Icon }) => (
          <article className="panel detail-panel example-mission" key={profile}>
            <Icon size={22} aria-hidden />
            <h3>{title}</h3>
            <p>{question}</p>
            <button className="button secondary" type="button" disabled={busy} onClick={() => {
              setProfile(profile)
              navigate('/recommendations')
            }}>Try {title}</button>
          </article>
        ))}
      </div>
    </section>

    <BentoGrid className="telemetry" >
      <BentoGridItem icon={<MapPin size={20} />} title="Candidate locations" description={<><span aria-hidden>{data.sites.length < 10 ? '0' : ''}</span><NumberTicker value={data.sites.length} /></>} />
      <BentoGridItem icon={<ShieldCheck size={20} />} title="Highest safety score" description={recommended ? <><NumberTicker value={recommended.score} />%</> : '—'} />
      <BentoGridItem icon={<CircleAlert size={20} />} title="High-risk locations" description={<><span aria-hidden>{highRisk < 10 ? '0' : ''}</span><NumberTicker value={highRisk} /></>} />
      <BentoGridItem className="telemetry-last" icon={<BadgeCheck size={20} />} title="Analysis status" description={recommended ? 'Completed' : 'Pending'} />
    </BentoGrid>

    <section className="page-section">
      <SectionTitle title="Candidate Landing Sites" description="Surface conditions and safety assessments for the current mission." action={<Link className="button secondary" to="/sites">All landing sites</Link>} />
      {displaySites.length ? <div className="candidate-grid">{displaySites.map((assessment, index) => <motion.div key={assessment.site.id} data-scroll-reveal="" {...reveal} transition={{ ...reveal.transition, delay: reduced ? 0 : index * 0.055 }}><Candidate assessment={assessment} featured={assessment.site.id === recommended?.site.id} /></motion.div>)}</div> : <EmptyState title="No candidate locations">Candidate sites appear when the mission API returns a ranking.<Link className="button primary" to="/sites">View landing sites</Link></EmptyState>}
    </section>

    <motion.div className="overview-bottom page-section" data-scroll-reveal="" {...reveal}>
      {recommended && <section><CardSpotlight className="overview-recommendation" color="#A9B5A033"><div className="section-icon"><Target size={22} /></div><p className="eyebrow">Recommended landing location</p><h2>{recommended.site.name} <span>{recommended.score}%</span></h2>
        <p>{rankingReason(recommended, ranked[1])}</p><Link className="button primary" to={`/analysis?site=${encodeURIComponent(recommended.site.id)}`}>View detailed analysis</Link>
      </CardSpotlight></section>}
      <section className="panel activity-panel"><SectionTitle title="Saved analyses" action={<DetailLink to="/history">Mission history</DetailLink>} />
        <p>Save the current ranking or retrieve a previous analysis by run ID.</p>
      </section>
    </motion.div>
  </>
}
