export type Profile = 'balanced' | 'power'
export type Risk = 'Safe' | 'Moderate' | 'High Risk'
export const factorKeys = ['crater', 'slope', 'sunlight', 'roughness'] as const
export type Factor = typeof factorKeys[number]
export type Weights = Record<Factor, number>
export type Site = Record<Factor, number> & {
  id: string
  name: string
  area: string
  x: number
  y: number
}
export interface FactorResult {
  key: Factor
  label: string
  measurement: string
  level: 'Low' | 'Moderate' | 'High'
  quality: number
  contribution: number
  weight: number
  explanation: string
}
export interface Assessment {
  site: Site
  score: number
  risk: Risk
  factors: FactorResult[]
}
export interface Ranking {
  profile: Profile
  weights: Weights
  sites: { site: Omit<Site, 'id'> & { code: string }; score: number; risk: 'SAFE' | 'MODERATE' | 'HIGH RISK' }[]
  recommendedSiteCode: string | null
}
export interface AnalysisRun {
  id: string
  createdAt: string
  modelVersion: number
  ranking: Ranking
}
export const missionName = 'Chandrayaan Simulation'
export const missionId = 'LF–CHD–01'
export const riskClasses = ['Safe', 'Moderate', 'High Risk'] as const
export const profiles = { balanced: 'Balanced', power: 'Power priority' }
export const factorLabels = { crater: 'Crater risk', slope: 'Slope risk', sunlight: 'Sunlight', roughness: 'Roughness' }
const explanations = {
  crater: 'Higher crater risk lowers landing suitability.',
  slope: 'A higher simulated slope risk lowers landing suitability.',
  sunlight: 'Higher sunlight availability improves power potential.',
  roughness: 'Higher surface roughness lowers landing suitability.',
}

export function assessments(ranking: Ranking): Assessment[] {
  return ranking.sites.map(({ site: { code, ...site }, score, risk }) => ({
    site: { ...site, id: code },
    score,
    risk: { SAFE: 'Safe', MODERATE: 'Moderate', 'HIGH RISK': 'High Risk' }[risk] as Risk,
    factors: factorKeys.map(key => {
      const value = site[key]
      const quality = key === 'sunlight' ? value : 100 - value
      return {
        key, label: factorLabels[key], measurement: `${value}/100`,
        level: value >= 60 ? 'High' : value >= 30 ? 'Moderate' : 'Low',
        quality, weight: ranking.weights[key], contribution: quality * ranking.weights[key] / 100,
        explanation: explanations[key],
      }
    }),
  }))
}

export function assessableFactors(assessment: Assessment) {
  return assessment.factors
}

export function rankingReason(best: Assessment, runnerUp?: Assessment) {
  if (!runnerUp) return `${best.site.name} is the only candidate in this analysis.`
  const difference = best.score - runnerUp.score
  if (!difference) return `${best.site.name} and ${runnerUp.site.name} both score ${best.score}/100. Ties are ordered by site code.`
  const advantage = best.factors.map((factor, index) => ({ ...factor, edge: factor.contribution - runnerUp.factors[index].contribution }))
    .sort((a, b) => b.edge - a.edge)[0]
  return `${best.site.name} leads ${runnerUp.site.name} by ${difference} ${difference === 1 ? 'point' : 'points'}. Its largest weighted advantage is ${advantage.label.toLowerCase()}.`
}

export const coordinates = (site: Site) => site.area
export const riskTone = (risk: Risk) => ({ Safe: 'safe', Moderate: 'moderate', 'High Risk': 'high' })[risk]
export const dateLabel = (date: string) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(date))
