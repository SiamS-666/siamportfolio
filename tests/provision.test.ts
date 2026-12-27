import {test} from 'node:test'
import assert from 'node:assert/strict'
import {maintenanceUrl} from '../lib/provision'
const url='postgresql://owner@db.example.org:5432/siam_portfolio?sslmode=verify-full'
test('database creation is opt-in and keeps TLS configuration',()=>{
 assert.equal(maintenanceUrl(url,undefined),undefined)
 assert.equal(maintenanceUrl(undefined,'false'),undefined)
 assert.equal(maintenanceUrl(url,'true'),url.replace('/siam_portfolio','/postgres'))
})
test('automatic creation is restricted to the dedicated database',()=>{
 for(const v of [undefined,url.replace('siam_portfolio','postgres'),url+'&database=postgres',url+'&host=other',url.replace('postgresql','https')]){
  assert.throws(()=>maintenanceUrl(v,'true'))
 }
})
