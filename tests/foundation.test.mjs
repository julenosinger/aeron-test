import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {nav, networksFor, registry, agents} from '../src/domain.mjs';

test('separates chain IDs, RPC endpoints and gas assets by environment', () => {
 assert.deepEqual(networksFor('mainnet').map(n => n.id), [5042,999,4663]);
 assert.deepEqual(networksFor('testnet').map(n => n.id), [5042002,998,46630]);
 assert.deepEqual(networksFor('mainnet').map(n => n.gas), ['USDC','HYPE','ETH']);
 assert.equal(new Set(registry.map(n => n.rpc)).size, registry.length);
 for (const network of registry) {
  assert.equal(new URL(network.rpc).protocol,'https:');
  assert.equal(network.decimals, 18);
 }
});

test('all 27 routes resolve to the deployable application entry point', async () => {
 const paths = nav.flatMap(([, items]) => items.map(([path]) => path));
 assert.equal(paths.length, 27);
 assert.equal(new Set(paths).size, paths.length);
 const index = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
 for (const path of paths.filter(path => path !== 'overview')) {
  const route = await readFile(new URL('../dist/'+path+'/index.html', import.meta.url), 'utf8');
  assert.equal(route,index);
 }
});

test('the static application renders every route with no transaction or signing methods', async () => {
 const root = { innerHTML: '', addEventListener() {} };
 globalThis.document = {querySelector: () => root, documentElement: {dataset:{}}};
 globalThis.window = {addEventListener() {}};
 globalThis.localStorage = {getItem: () => null};
 for (const language of ['pt-BR','en']) {
  globalThis.localStorage={getItem:key=>key==='aureon.v1.language'?language:key==='aureon.v1.theme'?'light':null};
  for (const [path,title] of nav.flatMap(([, items]) => items)) {
   globalThis.location = {pathname:'/'+path};
   await import('../dist/app.mjs?route='+path+'&language='+language);
   assert.equal(globalThis.document.documentElement.lang,language);
   assert.equal(globalThis.document.documentElement.dataset.theme,'light');
   assert.ok(root.innerHTML.includes('<h1>'+title+'</h1>'));
   assert.ok(root.innerHTML.includes('Research Only'));
   if(path==='overview') {
    assert.match(root.innerHTML,language==='en'?/Show demo/:/Exibir demonstração/);
    assert.doesNotMatch(root.innerHTML,/124[.,]582[.,]36/);
   }
   if (path==='autopilot') assert.match(root.innerHTML,language==='en'?/Autopilot is disabled/:/Autopilot desativado/);
   if (path==='settings' || path==='on-chain') {
    assert.match(root.innerHTML,/Network Information/);
    assert.match(root.innerHTML,language==='en'?/Last successful check/:/Última verificação bem-sucedida/);
    assert.equal([...root.innerHTML.matchAll(/>Unverified</g)].length,3);
    assert.doesNotMatch(root.innerHTML,/>Connected</);
   }
  }
 }
 assert.equal(agents.length,15);
 for (const file of ['app','rpc-read','network-status','domain','erc20-abi','token-registry','read-adapters']) {
  const code = await readFile(new URL('../dist/'+file+'.mjs', import.meta.url),'utf8');
  assert.doesNotMatch(code,/(?:eth_send\w*|eth_sign\w*|personal_sign|wallet_requestPermissions|eth_requestAccounts|api[_-]?key)/i);
 }
});
