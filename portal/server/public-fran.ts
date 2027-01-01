import type { Viewer } from './keys'

// Fran explicitly requested password-free reading and use of his entire portal.
// Scope stays on CRUDA; this does not grant access to other clients or bulk imports.
export const publicFranViewer: Viewer = {name:'Fran', account:'cruda', team:false}
