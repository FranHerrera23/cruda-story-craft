import { m2d } from '../data/m2d'
import { marty } from '../data/marty'
import { crudaAccount } from '../data/cruda'
const ACCOUNTS: Record<string, any> = { m2d, marty }
export async function accountsFor(v: {account:string; team:boolean}) {
  if (v.team) return {...ACCOUNTS,cruda:await crudaAccount()}
  if (v.account === 'cruda') return {cruda:await crudaAccount()}
  return ACCOUNTS[v.account] ? {[v.account]:ACCOUNTS[v.account]} : {}
}
