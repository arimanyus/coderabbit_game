export const dailySeed = (time = Date.now()) => Number(new Date(time).toISOString().slice(0, 10).replaceAll('-', ''))
export const boardTitle = seed => seed === 42 ? 'Endless' : 'Daily'

export function playerName(value) {
  if (typeof value !== 'string') return ''
  const name = value.trim().replace(/\s+/g, ' ').normalize('NFC')
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{0,15}$/u.test(name) ? name : ''
}

export function playerEmail(value = '') {
  if (typeof value !== 'string') return null
  const email = value.trim()
  if (!email) return ''
  const [local, domain, extra] = email.split('@')
  if (!domain || extra !== undefined || email.length > 254 || local.length > 64 ||
      !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) || local.startsWith('.') ||
      local.endsWith('.') || local.includes('..') || !domain.includes('.') ||
      !domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return null
  return email
}

// One personal best per display name, earliest first for tied scores.
export function rankScores(rows, entry) {
  const key = entry.name.toLowerCase()
  const existing = rows.find(row => row.name.toLowerCase() === key)
  const best = existing && existing.score >= entry.score ? existing : entry
  const sorted = rows.filter(row => row !== existing || row === best)
  if (best === entry) sorted.push(entry)
  sorted.sort((a, b) => b.score - a.score)
  const rank = sorted.indexOf(best) + 1
  return { rows: sorted.slice(0, 100), rank: rank <= 100 ? rank : null, best }
}

export async function leaderboard(seed, submission) {
  const key = `merge-rush:scores:${seed}`
  let response
  try {
    response = await fetch(`/api/scores?seed=${seed}`, {
      signal: AbortSignal.timeout(6000),
      ...(submission && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(submission)
      })
    })
  } catch { /* A standalone static build can still host a local competition. */ }
  if (response?.headers.get('content-type')?.includes('application/json')) {
    const data = await response.json()
    if (!response.ok) throw new Error(data.error)
    return data
  }
  const rows = JSON.parse(localStorage.getItem(key) || '[]')
  if (!submission) return { rows, local: true }
  const { name, score, chip } = submission
  const result = rankScores(rows, { name, score, chip })
  localStorage.setItem(key, JSON.stringify(result.rows))
  return { ...result, local: true }
}
