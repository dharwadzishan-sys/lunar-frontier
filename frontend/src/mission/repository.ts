import type { AnalysisRun, Profile, Ranking } from './model'

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch('/api' + path, options)
  if (response.status === 404) throw new Error('That saved analysis could not be found.')
  if (!response.ok) throw new Error(`The mission API returned HTTP ${response.status}.`)
  return response.json()
}

export const loadRanking = (profile: Profile, signal: AbortSignal) =>
  request<Ranking>(`/rankings?profile=${profile}`, { signal })

export const saveRun = (profile: Profile, idempotencyKey: string) =>
  request<AnalysisRun>('/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profile, idempotencyKey }),
  })

export const loadRun = (id: string) => request<AnalysisRun>(`/runs/${encodeURIComponent(id)}`)
