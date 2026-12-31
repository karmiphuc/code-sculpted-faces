import { verifyCatalog } from './reference.mjs'
import { verifyPack } from './pack.mjs'
import { verifyContracts } from './contracts.mjs'

verifyContracts()
verifyPack()
verifyCatalog()
await import('./transfer.mjs')
