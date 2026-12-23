import { createHash } from 'node:crypto'

// The private directory assigns a verified opening to each proposed introduction.
const openings: Record<string, string> = {
  refit: 'I saw you work on refits and life cycle support at {company}. I’m curious when owners usually start talking with you about the interior.',
  technical: 'I saw you work on both the technical and sales sides of refits at {company}.',
  service: 'I saw you oversee operations for the service division at {company}.',
  fleet: 'I saw you work with the service team and fleet at {company} here in South Florida.',
  builder: 'I saw you manage projects at {company}. I’m curious how your team works with owners on this side of the Atlantic.',
  advisory: 'I saw you advise owners on new builds and work with them through shipyard negotiations.',
  build: 'I saw you work with owners on both new builds and refits at {company}.',
  americas: 'I saw you handle North American sales for {company}.',
  custom: 'I saw your work with {company} on the sales side of custom yacht builds.',
  broker: 'I saw you’re a sales broker at {company}. I’m curious what your buyers ask about changing an interior before they buy.',
  brokerage: 'I saw your work at {company}. I’m interested in how your team helps buyers picture a boat with their own furnishings aboard.',
  acquisitions: 'I saw that you advise buyers on acquisitions as well as new construction at {company}.',
  brazil: 'I saw your work representing Sanlorenzo in Brazil.',
  dealers: 'I saw you work with the dealer network at {company}.',
  board: 'I saw you’re on the board at {company}. I’m interested in how a shipyard brings designers into a build.',
  advisor: 'I saw you advise people in superyacht brokerage. I’m curious when interior questions first come up with a buyer.',
  buyers: 'I saw that you represent yacht buyers. I’m curious what they want to know about the interior before they make an offer.',
  membership: 'I saw you lead membership in the Americas for {company}. I’m curious what makes a shared yacht feel personal to each member.',
  residential: 'I saw you work with buyers in Miami through {company}, including families moving here from Europe.',
  residences: 'I saw you lead the residential side of {company}. I’m curious what owners ask for when a residence is going to be their full-time home.',
  development: 'I saw your work on branded residences in Miami at {company}.',
  communities: 'I saw you oversee operations at {company}. I’m curious how residents use the club spaces in your communities.',
  club: 'I saw your work with private clubs and residential communities at {company}.',
  operations: 'I saw you manage {company} in the Palm Beach area. I’m curious how members’ routines shape the spaces you plan.',
  aviation: 'I saw your work in private aviation at {company}. There’s a lot of overlap in how people use a cabin and a yacht.',
  aircraft: 'I saw your work on private jet interiors. I’m always interested in how designers make the most of a small cabin.',
  partnership: 'I saw you lead development at {company}. I’m curious how your team works with independent designers.',
  interiors: 'I saw you design luxury interiors. I’m curious if any of your clients have asked you to carry details from their homes onto a boat.',
  studio: 'I saw you run {company}. I’m interested in hearing what kind of work your team is taking on.',
  strategy: 'I saw your work in brand strategy. I’m curious how you approach the way a brand comes across in a physical space.',
  fashion: 'I saw you work in fashion design. I’m always interested in how other designers put fabrics and textures together.',
  bespoke: 'I saw your work in bespoke tailoring in South Florida. I’m curious how you get to know a new client’s preferences.',
  lifestyle: 'I saw your work at {company}. I’m curious how clients describe the way they want to live when you first meet.',
  botanical: 'I saw your work with botanical art. I’m interested in how you choose a piece for a particular room.',
  mosaic: 'Thanks for your note about collaborating. I saw your mosaic work for interiors and would be interested in seeing a piece you’ve made for a yacht.',
  engineering: 'Thanks for reaching out about your work in naval engineering. I’d be interested in seeing how the layout fits into the concept you mentioned.',
  photography: 'Thanks for asking about photography. I saw you photograph interiors. Could you share a couple of examples of your yacht work?',
}

const reasons: Record<string, string> = {
  refit: 'The yard directs owners to him for support after delivery. Ask when the yard brings in an interior designer and which decisions it needs before quoting a refit.',
  technical: 'His role covers both sales and the technical side of a refit. He can tell you when a yard needs the owner’s interior choices to estimate time and cost.',
  service: 'The service team hears what owners want to change after delivery. Ask when those requests grow into a refit that needs an interior designer.',
  custom: 'He works with owners on custom builds. Ask when American buyers first discuss how they want to use each room.',
  americas: 'He works with North American buyers at an Italian yard. He can explain which interior decisions come up before a design team is selected.',
  acquisitions: 'He advises buyers before they commit to a purchase. They may need help estimating what they could change inside an existing yacht.',
  brazil: 'He represents Sanlorenzo in Brazil. Ask how the team handles interior selections for buyers who split their time between markets.',
}

const priority = ['refit', 'technical', 'service', 'fleet', 'builder', 'advisory', 'build', 'americas', 'custom', 'broker', 'brokerage', 'acquisitions', 'brazil', 'dealers', 'board', 'advisor', 'buyers']

export function prepareSalesReview(person: {
  id: string; name: string; company?: string; profile?: string; intro?: string
  known?: boolean; connectionState?: string; outreachStage?: string; reviewDraft?: string; reviewBeforeAcceptance?: boolean
}) {
  const { intro, company, name, profile, known, connectionState, outreachStage } = person
  const opening = intro && openings[intro]
  const eligible = opening && profile && connectionState === 'connected' && !known &&
    (outreachStage === 'research' || outreachStage === 'invited' || outreachStage === 'inbound' || intro === 'membership')
  const greeting = outreachStage === 'inbound' ? '\n\n' : ' thanks for connecting. '
  const firstName = intro === 'botanical' ? name.split(' ').slice(0, 2).join(' ') : name.split(' ')[0]
  const reviewMessage = person.reviewDraft || (eligible && (company || !opening.includes('{company}')) ? [
    `Hi ${firstName},${greeting}${opening.replace('{company}', company || '')}`,
    'I’m based in Fort Lauderdale, designing yacht interiors. I spent seven years as a designer with Ferretti Group America, and I now collaborate on select projects with Marty Lowe, who has been designing yacht interiors for over 40 years.',
    'Would you be open to a quick call, email, or meeting? It would be good to hear about the projects you’re working on and see if we could help with the interiors.',
  ].join('\n\n') : undefined)
  const reviewVersion = createHash('sha256').update(JSON.stringify([person.id, name, profile, company, connectionState, outreachStage, known, reviewMessage])).digest('hex')
  const rank = priority.indexOf(intro || '')
  return { reviewMessage, reviewVersion, reviewReason: intro && reasons[intro], reviewRank: rank < 0 ? priority.length : rank }
}
