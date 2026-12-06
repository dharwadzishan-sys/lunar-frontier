import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { assessments, type AnalysisRun, type Assessment, type Profile, type Ranking } from './model'
import { loadRanking, saveRun } from './repository'

type RunSummary = Pick<AnalysisRun, 'id' | 'createdAt'> & { profile: Profile }

interface MissionState {
  ranked: Assessment[]
  data: { sites: Assessment['site'][] }
  profile: Profile
  weights?: Ranking['weights']
  setProfile: (profile: Profile) => void
  loading: boolean
  error: string
  reload: () => void
  busy: boolean
  saveError: string
  save: () => Promise<void>
  runs: RunSummary[]
}

const MissionContext = createContext<MissionState | null>(null)

export function MissionProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>('balanced')
  const [ranking, setRanking] = useState<Ranking>()
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [busy, setBusy] = useState(false)
  const saving = useRef(false)
  const pending = useRef<Partial<Record<Profile, string>>>({})
  const current = ranking?.profile === profile ? ranking : undefined
  const { ranked, data } = useMemo(() => {
    const ranked = current ? assessments(current) : []
    return { ranked, data: { sites: ranked.map(result => result.site) } }
  }, [current])

  useEffect(() => {
    const controller = new AbortController()
    loadRanking(profile, controller.signal).then(result => {
      if (!controller.signal.aborted) setRanking(result)
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not load rankings.')
    })
    return () => controller.abort()
  }, [profile, attempt])

  function changeProfile(next: Profile) {
    if (next === profile || saving.current) return
    setError('')
    setSaveError('')
    setRanking(undefined)
    setProfile(next)
  }

  function reload() {
    setError('')
    setRanking(undefined)
    setAttempt(value => value + 1)
  }

  async function save() {
    if (!current?.sites.length || saving.current) return
    saving.current = true
    setBusy(true)
    setSaveError('')
    try {
      const key = pending.current[profile] ??= crypto.randomUUID()
      const run = await saveRun(profile, key)
      const summary = { id: run.id, createdAt: run.createdAt, profile: run.ranking.profile }
      setRuns(previous => [summary, ...previous.filter(item => item.id !== run.id)])
      delete pending.current[profile]
    } catch (failure) {
      const detail = failure instanceof Error ? failure.message : 'Could not confirm the save.'
      setSaveError(`${detail} Retry to reuse this request.`)
    } finally {
      saving.current = false
      setBusy(false)
    }
  }

  return <MissionContext.Provider value={{
    ranked, data, profile, weights: current?.weights,
    setProfile: changeProfile, loading: !current && !error, error, reload, busy, saveError, save, runs,
  }}>{children}</MissionContext.Provider>
}

export function useMission() {
  const state = useContext(MissionContext)
  if (!state) throw new Error('Mission data requires a mission provider.')
  return state
}
