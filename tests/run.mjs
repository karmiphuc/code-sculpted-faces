import { verifyRecipes } from './compose.mjs'
import { verifyCatalog } from './reference.mjs'
import { verifyPack } from './pack.mjs'
import { verifyContracts } from './contracts.mjs'

verifyContracts()
verifyPack()
verifyCatalog()
verifyRecipes()
await import('./transfer.mjs')
