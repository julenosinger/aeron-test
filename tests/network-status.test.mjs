import test from 'node:test';
import assert from 'node:assert/strict';
import {registry} from '../src/domain.mjs';

test('network cards age to Stale without making another request', async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:100000});
 const urls=new Map(registry.map(chain=>[chain.rpc,chain.id]));
 let calls=0;
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  calls++;
  const {id,method}=JSON.parse(init.body);
  return Response.json({jsonrpc:'2.0',id,result:method==='eth_chainId'?'0x'+urls.get(url).toString(16):'0x123'});
 });
 const {networkCards,refreshNetworks}=await import('../src/network-status.mjs');
 let html='';
 const update=()=>{html=networkCards('testnet','en');};
 await refreshNetworks('testnet',update);
 assert.equal([...html.matchAll(/>Connected</g)].length,3);
 assert.match(html,/Last successful check/);
 t.mock.timers.tick(30000);
 assert.equal([...html.matchAll(/>Stale</g)].length,3);
 assert.equal([...networkCards('mainnet','en').matchAll(/>Unverified</g)].length,3);
 assert.equal(calls,6);
});
