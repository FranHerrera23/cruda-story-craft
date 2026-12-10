import { brotliDecompressSync } from 'node:zlib'
import topics from './sales-topics.json'
import { m2dSales } from './m2d-sales'

type OutreachStage = 'research' | 'invited' | 'inbound' | 'sent' | 'replied' | 'meeting'
type SalesPerson = {
  id: string
  name?: string
  company?: string
  role?: string
  profile?: string
  topic?: keyof typeof topics
  fit?: string
  activityNote?: string
  connectionState: string
  outreachStage: OutreachStage
}
type Directory = { asOf: string; people: SalesPerson[] }

function loadDirectory(): Directory | undefined {
  const packet = process.env.M2D_SALES_DIRECTORY
  if (!packet) return
  try {
    const parsed: Directory = JSON.parse(brotliDecompressSync(Buffer.from(packet, 'base64')).toString('utf8'))
    if (!Array.isArray(parsed.people) || !parsed.asOf) throw Error('Invalid sales directory')
    return { ...parsed, people: parsed.people.map(person => ({ ...person, fit: person.fit || topics[person.topic] })) }
  } catch {
    console.error('M2D Sales directory could not be opened.')
  }
}

const directory = loadDirectory()
export const salesAsOf = directory?.asOf
const byId = new Map(directory?.people.map(person => [person.id, person]) || [])
const originalIds = new Set(m2dSales.map(item => item.id))

export const salesItems = [
  ...m2dSales.map(item => ({ ...item, ...byId.get(item.id) })),
  ...(directory?.people || []).filter(person => !originalIds.has(person.id)).map(person => ({
    ...person,
    title: [person.name, person.company].filter(Boolean).join(' · '),
    sales: true, recordType: 'Person', channel: 'Sales', kind: 'Contact',
    status: 'Tracking', owner: 'Fran', version: 1,
    assets: person.profile ? [{ label: 'LinkedIn profile', href: person.profile }] : [],
  })),
]
