import { brotliDecompressSync } from 'node:zlib'
import topics from './sales-topics.json'
import { m2dSales } from './m2d-sales'
import { prepareSalesReview } from './m2d-messages'

type OutreachStage = 'research' | 'invited' | 'inbound' | 'sent' | 'replied' | 'meeting'
type SalesPerson = {
  id: string
  name?: string
  company?: string
  role?: string
  profile?: string
  intro?: string
  known?: boolean
  crmStatus?: string
  crmHold?: boolean
  excluded?: boolean
  crmRecord?: string
  meetingQueue?: 'coordinate' | 'check' | 'waiting'
  topic?: keyof typeof topics
  fit?: string
  activityNote?: string
  connectionState: string
  outreachStage: OutreachStage
}
type Directory = { asOf: string; crmAsOf?: string; people: SalesPerson[] }
type StoredPerson = Partial<SalesPerson> & Pick<SalesPerson, 'connectionState' | 'outreachStage'> & { linkedinSlug?: string }

function loadDirectory(): Directory | undefined {
  const packet = process.env.M2D_SALES_DIRECTORY
  if (!packet) return
  try {
    const parsed: { asOf: string; crmAsOf?: string; people: StoredPerson[] } = JSON.parse(brotliDecompressSync(Buffer.from(packet, 'base64')).toString('utf8'))
    if (!Array.isArray(parsed.people) || !parsed.asOf) throw Error('Invalid sales directory')
    const people = parsed.people.map(({ linkedinSlug, ...person }) => {
      const id = person.id || (linkedinSlug && 'sales-' + linkedinSlug)
      if (!id) throw Error('Missing person ID')
      const profile = linkedinSlug ? 'https://www.linkedin.com/in/' + encodeURIComponent(linkedinSlug) + '/' : person.profile
      return { ...person, id, ...(profile ? { profile } : {}), fit: person.fit || topics[person.topic] }
    })
    return { asOf: parsed.asOf, crmAsOf: parsed.crmAsOf, people }
  } catch {
    console.error('M2D Sales directory could not be opened.')
  }
}

const directory = loadDirectory()
export const salesAsOf = directory?.asOf
export const crmAsOf = directory?.crmAsOf
const byId = new Map(directory?.people.map(person => [person.id, person]) || [])
const originalIds = new Set(m2dSales.map(item => item.id))

const records = [
  ...m2dSales.map(item => ({ ...item, ...byId.get(item.id) })),
  ...(directory?.people || []).filter(person => !originalIds.has(person.id)).map(person => ({
    ...person,
    title: [person.name, person.company].filter(Boolean).join(' · '),
    sales: true, recordType: 'Person', channel: 'Sales', kind: 'Contact',
    status: 'Tracking', owner: 'Fran', version: 1,
    assets: person.profile ? [{ label: 'LinkedIn profile', href: person.profile }] : [],
  })),
]

export const salesItems = records.map(item => {
  if (item.recordType !== 'Person' || !item.connectionState || !item.name) return item
  return { ...item, ...prepareSalesReview({ ...item, name: item.name }), status: 'Tracking', owner: 'Fran' }
})
