import {networksFor} from './domain.mjs';
import {createRpcQueue} from './rpc-queue.mjs';
import {evmAddress,verifiedContract} from './token-registry.mjs';
import {encodeTokenRead,decodeUint,decodeTokenText} from './erc20-abi.mjs';

/** @typedef {import('./domain.mjs').Environment} Environment */
/** @typedef {import('./domain.mjs').Chain} Chain */
/** @typedef {import('./domain.mjs').RpcProvider} Provider */
/** @typedef {'eth_chainId'|'eth_blockNumber'|'eth_getBalance'|'eth_call'|'eth_getBlockByNumber'} ReadMethod */
/** @typedef {'timeout'|'network'|'http'|'rpc'|'malformed'|'chain-mismatch'|'height-regression'|'rate-limit'|'circuit-open'|'queue-timeout'|'queue-overflow'|'stale'|'token-decimals'|'invalid-abi'|'block-conflict'} FailureCode */
/** @typedef {{provider:string,code:FailureCode}} Failure */
/** @typedef {{status:'Connected'|'Degraded',provider:string,height:bigint,latencyMs:number,updatedAt:number,lastSuccessAt:number|null,failures:readonly Failure[]} | {status:'Offline',provider:string,height:null,latencyMs:null,updatedAt:number,lastSuccessAt:number|null,failures:readonly Failure[]}} NetworkStatus */
/** @typedef {{requests:number[],failures:number,openUntil:number,successes:number,totalFailures:number,lastLatencyMs:number|null,lastSuccessAt:number|null,lastError:FailureCode|null}} ProviderState */
/** @typedef {{fetch?:typeof fetch, now?:()=>number, timeoutMs?:number, retries?:number, backoffMs?:number, ttlMs?:number, maxRequests?:number, windowMs?:number, failureThreshold?:number, cooldownMs?:number, globalConcurrency?:number, providerConcurrency?:number, queueSize?:number, queueTimeoutMs?:number, blockLagTolerance?:number, staleMs?:number, random?:()=>number}} Options */
/** @typedef {import('./contracts.js').AtomicAmount & {environment:Environment,chainId:number,kind:'native'}} NativeAmount */

class RpcError extends Error {
 /** @param {FailureCode} code @param {boolean} [retryable] @param {boolean} [local] */
 constructor(code, retryable = false, local = false) {
  super(code);
  this.code = code;
  this.retryable = retryable;
  this.local = local;
 }
}

/** @param {unknown} value */
function quantity(value) {
 if (typeof value !== 'string' || !/^0x(?:0|[1-9a-f][0-9a-f]{0,63})$/i.test(value)) {
  throw new RpcError('malformed');
 }
 return BigInt(value);
}

/** @param {Environment} environment @param {number} chainId */
function lookup(environment, chainId) {
 const chain = networksFor(environment).find(item => item.id === chainId);
 if (!chain) throw new RangeError('Chain ID fora do ambiente selecionado.');
 return chain;
}

/** @param {Options} [options] */
export function createRpcReader(options = {}) {
 const transport = options.fetch ?? globalThis.fetch.bind(globalThis);
 const now = options.now ?? Date.now;
 const random = options.random ?? Math.random;
 /** @param {number} value @param {number} min @param {number} max */
 function bounded(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new RangeError('Configuração RPC inválida.');
  return value;
 }
 const timeout = bounded(options.timeoutMs ?? 4000, 1, 30000);
 const retries = bounded(options.retries ?? 1, 0, 2);
 const backoff = bounded(options.backoffMs ?? 250, 0, 5000);
 const ttl = bounded(options.ttlMs ?? 15000, 0, 300000);
 const maxRequests = bounded(options.maxRequests ?? 8, 2, 100);
 const windowMs = bounded(options.windowMs ?? 1000, 1, 60000);
 const threshold = bounded(options.failureThreshold ?? 2, 1, 10);
 const cooldown = bounded(options.cooldownMs ?? 30000, 1, 300000);
 const staleMs = bounded(options.staleMs ?? 120000,1,600000);
 const lagTolerance = BigInt(bounded(options.blockLagTolerance ?? 0,0,100));
 const queue = createRpcQueue({
  global:bounded(options.globalConcurrency ?? 4,1,24),
  perProvider:bounded(options.providerConcurrency ?? 1,1,4),
  pending:bounded(options.queueSize ?? 8,1,48),
  timeout:bounded(options.queueTimeoutMs ?? 10000,1,60000),
 });
 /** @type {Map<string,ProviderState>} */
 const states = new Map();
 /** @type {Map<number,NetworkStatus>} */
 const cache = new Map();
 /** @type {Map<number,{height:bigint,advancedAt:number}>} */
 const latestHeight = new Map();
 /** @type {Map<number,Promise<NetworkStatus>>} */
 const statusRequests = new Map();
 /** @type {Map<string,Promise<NativeAmount>>} */
 const balanceRequests = new Map();
 /** @type {Map<string,Promise<import('./contracts.js').AtomicAmount & {token:Readonly<import('./token-registry.mjs').Token> }>>} */
 const tokenRequests = new Map();
 /** @type {Set<string>} */
 const recoveringProviders = new Set();
 /** @type {Map<string,Promise<string>>} */
 const textRequests=new Map();
 /** @type {Map<number,{height:bigint,hash:string}>} */
 const verifiedHeaders=new Map();
 let nextId = 0;

 /** @param {Provider} provider @param {ProviderState} state @param {ReadMethod} method @param {Array<string|boolean|{to:string,data:string}>} params */
 async function request(provider, state, method, params = []) {
  // Admission is synchronous between awaits so concurrent requests share one window.
  const rateDeadline=performance.now()+windowMs;
  for (;;) {
   const timestamp=performance.now();
   state.requests=state.requests.filter(time=>timestamp-time<windowMs);
   if(state.requests.length<maxRequests) {
    state.requests.push(timestamp);
    break;
   }
   const wait=windowMs-(timestamp-state.requests[0]);
   if(timestamp+wait>rateDeadline) throw new RpcError('rate-limit',false,true);
   await new Promise(resolve=>setTimeout(resolve,Math.max(1,Math.ceil(wait))));
  }
  const id = ++nextId;
  const controller = new AbortController();
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;
  const deadline = new Promise((/** @type {(value:never)=>void} */ _, reject) => {
   timer = setTimeout(() => {
    reject(new RpcError('timeout', true));
    controller.abort();
   }, timeout);
  });
  const perform = async () => {
   /** @type {Response} */
   let response;
   try {
    response = await transport(provider.url, {
     method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit',
     redirect:'error', cache:'no-store', referrerPolicy:'no-referrer',
     body:JSON.stringify({jsonrpc:'2.0',id,method,params}), signal:controller.signal,
    });
   } catch { throw new RpcError('network', true); }
   if (!response.ok) {
    if (response.status === 429) throw new RpcError('rate-limit',true);
    throw new RpcError('http', response.status === 408 || response.status >= 500);
   }
   /** @type {unknown} */
   let payload;
   try { payload = await response.json(); } catch { throw new RpcError('malformed'); }
   if (!payload || typeof payload !== 'object' || Array.isArray(payload)
    || !('jsonrpc' in payload) || payload.jsonrpc !== '2.0' || !('id' in payload) || payload.id !== id) {
    throw new RpcError('malformed');
   }
   if ('error' in payload) {
    const error = payload.error;
    if ('result' in payload || !error || typeof error !== 'object' || !('code' in error)
     || !Number.isSafeInteger(error.code) || !('message' in error) || typeof error.message !== 'string') {
     throw new RpcError('malformed');
    }
    if(error.code === -32005 || error.code === -32016 || error.code === 429) throw new RpcError('rate-limit',true);
    throw new RpcError('rpc', error.code === -32014 || error.code === -32603);
   }
   const value='result' in payload ? payload.result : undefined;
   if(method==='eth_getBlockByNumber') {
    if(!value||typeof value!=='object'||!('hash' in value)||typeof value.hash!=='string'||
     !/^0x[0-9a-f]{64}$/i.test(value.hash)||!('number' in value)||!('timestamp' in value)) throw new RpcError('malformed');
    return {hash:value.hash.toLowerCase(),height:quantity(value.number),timestamp:quantity(value.timestamp)};
   }
   if(method==='eth_call') {
    if(typeof value!=='string'||!/^0x(?:[0-9a-f]{2}){0,192}$/i.test(value)) throw new RpcError('invalid-abi');
    return value;
   }
   return quantity(value);
  };
  try { return await Promise.race([deadline, perform()]); }
  finally { clearTimeout(timer); }
 }

 /** @param {Chain} chain @param {Provider} provider */
 function providerState(chain,provider) {
  const key=chain.environment+':'+chain.id+':'+provider.url;
  const state=states.get(key)??{requests:[],failures:0,openUntil:0,successes:0,totalFailures:0,lastLatencyMs:null,lastSuccessAt:null,lastError:null};
  states.set(key,state);
  return {key,state};
 }

 /** @param {Chain} chain @param {bigint} height @param {boolean} [record] */
 function validateHeight(chain,height,record=false) {
  const previous=latestHeight.get(chain.id);
  const time=now();
  if(previous&&height+lagTolerance<previous.height) throw new RpcError('height-regression',true);
  if(previous&&height<=previous.height) {
   if(time-previous.advancedAt>=staleMs) throw new RpcError('stale',true);
   return height<previous.height;
  }
  if(record) latestHeight.set(chain.id,{height,advancedAt:time});
  return false;
 }

 /** @typedef {(method:ReadMethod,params?:Array<string|boolean|{to:string,data:string}>)=>Promise<bigint|string|{hash:string,height:bigint,timestamp:bigint}>} Call */
 /** @param {Call} call @param {string} block @param {bigint} height */
 async function blockHash(call,block,height) {
  const header=await call('eth_getBlockByNumber',[block,false]);
  if(typeof header!=='object'||header.height!==height) throw new RpcError('block-conflict');
  const age=BigInt(Math.trunc(now()))-header.timestamp*1000n;
  if(age < -30000n || age>=BigInt(staleMs)) throw new RpcError('stale');
  return header.hash;
 }

 /** @template T @param {Chain} chain @param {number} priority @param {(call:Call,block:string,height:bigint)=>Promise<T>} execute */
 async function read(chain,priority,execute) {
  /** @type {Failure[]} */
  const failures=[];
  const providers=[{name:chain.rpcProvider,url:chain.rpc},...(chain.fallback?[chain.fallback]:[])];
  for(const provider of providers) {
   const {key,state}=providerState(chain,provider);
   try {
    const result=await queue.schedule(key,priority,async()=>{
     if(state.openUntil>now()||recoveringProviders.has(key)) throw new RpcError('circuit-open',false,true);
     const recovering=state.openUntil!==0;
     if(recovering) recoveringProviders.add(key);
     const started=now();
     try {
      for(let attempt=0;;attempt++) {
       try {
        /** @type {Call} */
        const call=(method,params)=>request(provider,state,method,params);
        if(await call('eth_chainId')!==BigInt(chain.id)) throw new RpcError('chain-mismatch');
        const height=await call('eth_blockNumber');
        if(typeof height!=='bigint') throw new RpcError('malformed');
        const lagging=validateHeight(chain,height);
        const block='0x'+height.toString(16);
        const hash=priority===0?await blockHash(call,block,height):null;
        const value=await execute(call,block,height);
        if(hash!==null) {
         const confirmedHash=await blockHash(call,block,height);
         const previous=verifiedHeaders.get(chain.id);
         if(confirmedHash!==hash||(previous?.height===height&&previous.hash!==hash)) {
          throw new RpcError('block-conflict');
         }
         if(!previous||height>=previous.height) verifiedHeaders.set(chain.id,{height,hash});
        }
        if(validateHeight(chain,height,true)&&!lagging) throw new RpcError('height-regression',true);
        state.failures=0;
        state.openUntil=0;
        state.successes++;
        state.lastSuccessAt=now();
        state.lastLatencyMs=Math.max(0,now()-started);
        return {value,latencyMs:state.lastLatencyMs,updatedAt:state.lastSuccessAt,
         degraded:recovering||lagging||attempt>0||failures.length>0};
       } catch(error) {
        const failure=error instanceof RpcError?error:new RpcError('network');
        if(!failure.local) {
         state.totalFailures++;
         state.lastError=failure.code;
        }
        if(!failure.retryable||attempt>=retries) {
         if(failure.code==='chain-mismatch'&&cache.get(chain.id)?.provider===provider.name) cache.delete(chain.id);
         if(!failure.local&&(++state.failures>=threshold||recovering||failure.code==='chain-mismatch')) state.openUntil=now()+cooldown;
         throw failure;
        }
        const delay=Math.min(5000,backoff*2**attempt*(0.5+random()));
        await new Promise(resolve=>setTimeout(resolve,delay));
       }
      }
     } finally {
      recoveringProviders.delete(key);
     }
    });
    return {ok:/** @type {const} */ (true),provider:provider.name,failures,...result};
   } catch(error) {
    const code=error instanceof RpcError?error.code:error instanceof Error&&error.message==='queue-overflow'?'queue-overflow':
     error instanceof Error&&error.message==='queue-timeout'?'queue-timeout':'network';
    failures.push({provider:provider.name,code});
   }
  }
  return {ok:/** @type {const} */ (false),provider:failures.at(-1)?.provider??chain.rpcProvider,failures,updatedAt:now()};
 }

 /** @param {number} chainId @param {Environment} environment @param {{refresh?:boolean}} [settings] */
 function status(chainId, environment, {refresh = false} = {}) {
  const chain = lookup(environment,chainId);
  const pending = statusRequests.get(chain.id);
  if (pending) return pending;
  const cached = cache.get(chain.id);
  if (!refresh && cached && cached.status !== 'Offline' && now() - cached.updatedAt < Math.min(ttl,staleMs)) {
   return Promise.resolve(cached);
  }
  /** @type {Promise<NetworkStatus>} */
  const query = read(chain, 1, async (_call,_block,height) => height).then(result => {
   /** @type {NetworkStatus} */
   const snapshot = result.ok
    ? {status:result.degraded?'Degraded':'Connected', height:result.value, provider:result.provider,
       latencyMs:result.latencyMs,updatedAt:result.updatedAt,lastSuccessAt:result.updatedAt,failures:result.failures}
    : {status:'Offline',height:null,provider:result.provider,latencyMs:null,
       updatedAt:result.updatedAt,lastSuccessAt:cache.get(chain.id)?.lastSuccessAt??null,failures:result.failures};
   Object.freeze(snapshot.failures);
   cache.set(chain.id,Object.freeze(snapshot));
   return snapshot;
  }).finally(() => statusRequests.delete(chain.id));
  statusRequests.set(chain.id,query);
  return query;
 }

 /** @param {number} chainId @param {Environment} environment */
 async function blockHeight(chainId,environment) {
  const result = await status(chainId,environment);
  if (result.height === null) throw new RpcError(result.failures.at(-1)?.code ?? 'network');
  return result.height;
 }

 /** @param {number} chainId @param {Environment} environment @param {string} address */
 async function nativeBalance(chainId,environment,address) {
  const chain = lookup(environment,chainId);
  const account=evmAddress(address);
  const key = chain.id + ':' + account;
  const pending = balanceRequests.get(key);
  if (pending) return pending;
  if (balanceRequests.size >= 64) throw new RpcError('queue-overflow');
  /** @type {Promise<NativeAmount>} */
  const query = read(chain,0,async (call,block)=>{
   const value=await call('eth_getBalance',[account,block]);
   if(typeof value!=='bigint') throw new RpcError('malformed');
   return value;
  }).then(result => {
   if (!result.ok) throw new RpcError(result.failures.at(-1)?.code ?? 'network');
   return {atoms:result.value,asset:chain.gas,decimals:chain.decimals,environment,chainId,kind:/** @type {const} */ ('native')};
  }).finally(() => balanceRequests.delete(key));
  balanceRequests.set(key,query);
  return query;
 }

 /** @param {Call} call @param {string} block @param {Readonly<import('./token-registry.mjs').Token>} token @param {import('./erc20-abi.mjs').TokenMethod} method @param {string} [account] */
 async function contractRead(call,block,token,method,account) {
  const value=await call('eth_call',[{to:token.contract??'',data:encodeTokenRead(method,account)},block]);
  try {
   return method==='name'||method==='symbol'?decodeTokenText(value):decodeUint(value);
  } catch { throw new RpcError('invalid-abi'); }
 }

 /** @param {number} chainId @param {Environment} environment @param {string} contract @param {string} address */
 async function tokenBalance(chainId,environment,contract,address) {
  const chain=lookup(environment,chainId);
  const token=verifiedContract(chainId,environment,contract);
  const account=evmAddress(address);
  const key=token.assetId+':'+account;
  const pending=tokenRequests.get(key);
  if(pending) return pending;
  if(tokenRequests.size>=64) throw new RpcError('queue-overflow');
  const query=read(chain,0,async (call,block)=>{
   const decimals=await contractRead(call,block,token,'decimals');
   if(decimals!==BigInt(token.decimals)) throw new RpcError('token-decimals');
   const atoms=await contractRead(call,block,token,'balanceOf',account);
   if(typeof atoms!=='bigint') throw new RpcError('invalid-abi');
   return {atoms,asset:token.symbol,decimals:token.decimals,token};
  }).then(result=>{
   if(!result.ok) throw new RpcError(result.failures.at(-1)?.code??'network');
   return result.value;
  }).finally(()=>tokenRequests.delete(key));
  tokenRequests.set(key,query);
  return query;
 }

 /** @param {number} chainId @param {Environment} environment @param {string} contract @param {'name'|'symbol'} method */
 async function tokenText(chainId,environment,contract,method) {
  if(method!=='name'&&method!=='symbol') throw new RangeError('Unsupported token text read.');
  const chain=lookup(environment,chainId);
  const token=verifiedContract(chainId,environment,contract);
  const key=token.assetId+':'+method;
  const pending=textRequests.get(key);
  if(pending) return pending;
  const query=read(chain,0,async (call,block)=>{
   if(await contractRead(call,block,token,'decimals')!==BigInt(token.decimals)) throw new RpcError('token-decimals');
   const value=await contractRead(call,block,token,method);
   if(typeof value!=='string') throw new RpcError('invalid-abi');
   return value;
  }).then(result=>{
   if(!result.ok) throw new RpcError(result.failures.at(-1)?.code??'network');
   return result.value;
  }).finally(()=>textRequests.delete(key));
  textRequests.set(key,query);
  return query;
 }

 /** @param {number} chainId @param {Environment} environment */
 function providerHealth(chainId,environment) {
  const chain=lookup(environment,chainId);
  return [{name:chain.rpcProvider,url:chain.rpc},...(chain.fallback?[chain.fallback]:[])].map(provider=>{
   const {state}=providerState(chain,provider);
   const {successes,totalFailures,lastLatencyMs,lastSuccessAt,lastError,openUntil}=state;
   return {provider:provider.name,successes,totalFailures,lastLatencyMs,lastSuccessAt,lastError,openUntil};
  });
 }
 return {status,blockHeight,nativeBalance,tokenBalance,tokenText,providerHealth};
}
