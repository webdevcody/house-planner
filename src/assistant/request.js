import { propose } from '../plan/proposals.js'

export async function requestProposal(request, revision, base) {
  const response = await fetch('/api/proposal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-House-Planner': '1' },
    body: JSON.stringify(request),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  if (revision.current !== base)
    throw new Error('The plan changed. Review and send your request again.')
  const plan = propose(request.plan, data)
  return { summary: data.summary, next: data.actions.length ? plan : null }
}
