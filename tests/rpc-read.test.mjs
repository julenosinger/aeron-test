import test from 'node:test';
import assert from 'node:assert/strict';
import {createRpcReader} from '../src/rpc-read.mjs';
import {chainCapabilities, networksFor, registry} from '../src/domain.mjs';

const account = '0x'+'ab'.repeat(20);
const quantity = number => '0x'+number.toString(16);
const arc = networksFor('mainnet')[0];
const hyper = networksFor('mainnet')[1];
const byUrl = new Map(registry.flatMap(chain => [
 [chain.rpc,chain], ...(chain.fallback?[[chain.fallback.url,chain]]:[]),
]));
function mock(respond, options = {}) {
 const calls = [];
 const reader = createRpcReader({retries:0,...options,fetch:async (url, init) => {
  const request = JSON.parse(init.body);
  const chain = byUrl.get(url);
  const call = {url,chain,request,signal:init.signal};
  calls.push(call);
  const reply = await respond?.(call);
  if (reply instanceof Response) return reply;
  const result = reply ?? (request.method==='eth_chainId'?quantity(chain.id):'0x123');
  return Response.json({jsonrpc:'2.0',id:request.id,result});
 }});
 return {reader,calls};
}

test('validates chain and block header over the correct endpoint on all six networks', async () => {
 const {reader,calls} = mock();
 for (const chain of registry) {
  const result = await reader.status(chain.id,chain.environment);
  assert.equal(result.status,'Connected');
  assert.equal(result.height,0x123n);
  assert.equal(result.provider,chain.rpcProvider);
  assert.ok(result.latencyMs>=0);
 }
 assert.equal(calls.length,12);
 assert.ok(calls.every(({url,chain,request},index) =>
  url===chain.rpc && request.method===(index%2===0?'eth_chainId':'eth_blockNumber')));
 assert.throws(()=>reader.status(arc.id,'testnet'),RangeError);
 await assert.rejects(reader.nativeBalance(arc.id,'testnet',account),RangeError);
 assert.equal(calls.length,12);
});

test('wrong chain ID skips the provider, opens its circuit and never exposes its balance or height', async () => {
 const {reader,calls}=mock(({url})=>url===arc.rpc?'0x4cf052':undefined);
 const status=await reader.status(arc.id,'mainnet');
 assert.equal(status.status,'Degraded');
 assert.equal(status.provider,'dRPC');
 assert.deepEqual(status.failures,[{provider:'Circle',code:'chain-mismatch'}]);
 assert.deepEqual(calls.map(({url,request})=>[url,request.method]),[
  [arc.rpc,'eth_chainId'],[arc.fallback.url,'eth_chainId'],[arc.fallback.url,'eth_blockNumber'],
 ]);
 assert.equal((await reader.status(arc.id,'mainnet',{refresh:true})).failures[0].code,'circuit-open');
});

test('degrades only when retry or verified same-environment fallback succeeds', async () => {
 const {reader,calls}=mock(({url})=>url===arc.rpc?new Response(null,{status:503}):undefined,
  {retries:1,backoffMs:0});
 const result=await reader.status(arc.id,'mainnet');
 assert.equal(result.status,'Degraded');
 assert.equal(result.failures[0].code,'http');
 assert.equal(calls.filter(call=>call.url===arc.rpc).length,2);
 assert.ok(calls.every(call=>call.chain.environment==='mainnet'));
 const retry=mock(({request})=>request.id===1?new Response(null,{status:503}):undefined,{retries:1,backoffMs:0});
 assert.equal((await retry.reader.status(hyper.id,'mainnet')).status,'Degraded');
});

test('times out and aborts transport even when the transport ignores the signal', async () => {
 const {reader,calls}=mock(()=>new Promise(()=>{}),{timeoutMs:10});
 const result=await reader.status(hyper.id,'mainnet');
 assert.equal(result.status,'Offline');
 assert.equal(result.failures[0].code,'timeout');
 assert.equal(calls[0].signal.aborted,true);
});

test('rejects malformed JSON, envelopes, duplicate result/error and noncanonical quantities', async () => {
 const invalid=[
  () => new Response('{'),
  () => Response.json([]),
  ({request})=>Response.json({jsonrpc:'1.0',id:request.id,result:'0x3e7'}),
  ({request})=>Response.json({jsonrpc:'2.0',id:request.id+1,result:'0x3e7'}),
  ({request})=>Response.json({jsonrpc:'2.0',id:request.id,result:'0x3e7',error:{code:-1,message:'x'}}),
  ()=> '0x03e7',
  ()=> '0x'+'f'.repeat(65),
  ()=> 999,
 ];
 for (const response of invalid) {
  const {reader,calls}=mock(response);
  const result=await reader.status(hyper.id,'mainnet');
  assert.equal(result.status,'Offline');
  assert.equal(result.height,null);
  assert.equal(result.failures[0].code,'malformed');
  assert.equal(calls.length,1);
 }
});

test('breaker prevents further calls until cooldown, then verifies chain before recovery', async () => {
 let time=100;
 let online=false;
 const {reader,calls}=mock(()=>online?undefined:Promise.reject(new TypeError('disconnected')),
  {now:()=>time,cooldownMs:50,failureThreshold:2});
 assert.equal((await reader.status(hyper.id,'mainnet')).failures[0].code,'network');
 await reader.status(hyper.id,'mainnet');
 assert.equal((await reader.status(hyper.id,'mainnet')).failures[0].code,'circuit-open');
 assert.equal(calls.length,2);
 time+=50;
 online=true;
 assert.equal((await reader.status(hyper.id,'mainnet')).status,'Degraded');
 assert.equal(calls.length,4);
 assert.equal((await reader.status(hyper.id,'mainnet',{refresh:true})).status,'Connected');
});

test('cache expires and simultaneous status requests share one validated read', async () => {
 let time=100;
 const {reader,calls}=mock(undefined,{ttlMs:50,now:()=>time});
 const readings=await Promise.all(Array.from({length:12},()=>reader.status(hyper.id,'mainnet')));
 assert.ok(readings.every(reading=>reading===readings[0]));
 assert.equal(calls.length,2);
 time+=49;
 assert.equal(await reader.blockHeight(hyper.id,'mainnet'),0x123n);
 assert.equal(calls.length,2);
 time++;
 await reader.status(hyper.id,'mainnet');
 assert.equal(calls.length,4);
});

test('per-provider rate limiter bounds calls and resumes after the window', async () => {
 let time=100;
 const {reader,calls}=mock(undefined,{now:()=>time,maxRequests:2,windowMs:50,failureThreshold:1});
 assert.equal((await reader.status(hyper.id,'mainnet')).status,'Connected');
 assert.equal((await reader.status(hyper.id,'mainnet',{refresh:true})).failures[0].code,'rate-limit');
 assert.equal(calls.length,2);
 time+=50;
 assert.equal((await reader.status(hyper.id,'mainnet',{refresh:true})).status,'Connected');
 assert.equal(calls.length,4);
});

test('blocks regressing heights and rejects malformed addresses without querying', async () => {
 let height='0x200';
 const {reader,calls}=mock(({request})=>request.method==='eth_blockNumber'?height:undefined);
 assert.equal(await reader.blockHeight(hyper.id,'mainnet'),0x200n);
 height='0x100';
 const result=await reader.status(hyper.id,'mainnet',{refresh:true});
 assert.equal(result.status,'Offline');
 assert.equal(result.failures[0].code,'height-regression');
 const count=calls.length;
 await assert.rejects(reader.nativeBalance(hyper.id,'mainnet','0xabc'),TypeError);
 assert.equal(calls.length,count);
});

test('native balance requires an explicit address and preserves exact atomic units', async () => {
 const atoms=10n**30n+1n;
 const {reader,calls}=mock(({request})=>request.method==='eth_getBalance'?quantity(atoms):undefined);
 for (const chain of registry) {
  const [a,b]=await Promise.all([
   reader.nativeBalance(chain.id,chain.environment,account),
   reader.nativeBalance(chain.id,chain.environment,account.toUpperCase()),
  ]);
  assert.deepEqual(a,{atoms,asset:chain.gas,decimals:18,environment:chain.environment,chainId:chain.id,kind:'native'});
  assert.deepEqual(a,b);
 }
 assert.equal(calls.length,12);
 assert.ok(calls.filter(({request})=>request.method==='eth_getBalance').every(({request})=>
  request.params[0]===account && request.params[1]==='latest'));
 assert.equal(chainCapabilities.erc20Balance,'unavailable');
 for(const chain of registry) {
  if (chain.name==='Arc') {
   assert.equal(chain.usdc.decimals,6);
   assert.equal(chain.usdc.address,'0x3600000000000000000000000000000000000000');
   assert.equal(chain.decimals,18);
  } else assert.equal(chain.usdc,undefined);
 }
});
