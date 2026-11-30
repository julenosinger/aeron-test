import {networksFor} from './domain.mjs';

/** @typedef {import('./domain.mjs').Environment} Environment */
/** @typedef {import('./domain.mjs').Chain} Chain */
/** @typedef {import('./domain.mjs').RpcProvider} Provider */
/** @typedef {'eth_chainId'|'eth_blockNumber'|'eth_getBalance'} ReadMethod */
/** @typedef {'timeout'|'network'|'http'|'rpc'|'malformed'|'chain-mismatch'|'height-regression'|'rate-limit'|'circuit-open'} FailureCode */
/** @typedef {{provider:string,code:FailureCode}} Failure */
/** @typedef {{status:'Connected'|'Degraded',provider:string,height:bigint,latencyMs:number,updatedAt:number,failures:Failure[]} | {status:'Offline',provider:string,height:null,latencyMs:null,updatedAt:number,failures:Failure[]}} NetworkStatus */
/** @typedef {{requests:number[],failures:number,openUntil:number,active:boolean}} ProviderState */
/** @typedef {{fetch?:typeof fetch, now?:()=>number, timeoutMs?:number, retries?:number, backoffMs?:number, ttlMs?:number, maxRequests?:number, windowMs?:number, failureThreshold?:number, cooldownMs?:number}} Options */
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
 /** @type {Map<string,ProviderState>} */
 const states = new Map();
 /** @type {Map<number,NetworkStatus>} */
 const cache = new Map();
 /** @type {Map<number,bigint>} */
 const latestHeight = new Map();
 /** @type {Map<number,Promise<NetworkStatus>>} */
 const statusRequests = new Map();
 /** @type {Map<string,Promise<NativeAmount>>} */
 const balanceRequests = new Map();
 let nextId = 0;

 /** @param {Provider} provider @param {ProviderState} state @param {ReadMethod} method @param {string[]} params */
 async function request(provider, state, method, params = []) {
  const timestamp = now();
  state.requests = state.requests.filter(time => timestamp - time < windowMs);
  if (state.requests.length >= maxRequests) throw new RpcError('rate-limit',false,true);
  state.requests.push(timestamp);
  const id = ++nextId;
  const controller = new AbortController();
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let timer;
  const deadline = new Promise((_, reject) => {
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
    if (response.status === 429) throw new RpcError('rate-limit');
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
    throw new RpcError('rpc', error.code === -32014 || error.code === -32603);
   }
   return quantity('result' in payload ? payload.result : undefined);
  };
  try { return /** @type {bigint} */ (await Promise.race([deadline, perform()])); }
  finally { clearTimeout(timer); }
 }

 /** @param {Chain} chain @param {ReadMethod} method @param {string[]} params */
 async function read(chain, method, params = []) {
  /** @type {Failure[]} */
  const failures = [];
  const providers = [{name:chain.rpcProvider,url:chain.rpc}, ...(chain.fallback ? [chain.fallback] : [])];
  for (const provider of providers) {
   const key = chain.environment + ':' + chain.id + ':' + provider.url;
   const state = states.get(key) ?? {requests:[],failures:0,openUntil:0,active:false};
   states.set(key,state);
   if (state.openUntil > now() || (state.openUntil !== 0 && state.active)) {
    failures.push({provider:provider.name,code:'circuit-open'});
    continue;
   }
   const started = now();
   const recovering = state.openUntil !== 0;
   // Serialize operations per provider, including the first probe after cooldown.
   if (state.active) {
    failures.push({provider:provider.name,code:'rate-limit'});
    continue;
   }
   state.active = true;
   /** @type {RpcError|undefined} */
   let failure;
   try {
    for (let attempt = 0; attempt <= retries; attempt++) {
     try {
      const id = await request(provider,state,'eth_chainId');
      if (id !== BigInt(chain.id)) throw new RpcError('chain-mismatch');
      const value = await request(provider,state,method,params);
      if (method === 'eth_blockNumber') {
       const previous = latestHeight.get(chain.id);
       if (previous !== undefined && value < previous) throw new RpcError('height-regression', true);
       latestHeight.set(chain.id,value);
      }
      state.failures = 0;
      state.openUntil = 0;
      return {ok:/** @type {const} */ (true),value,provider:provider.name,
       latencyMs:Math.max(0,now()-started),updatedAt:now(),degraded:recovering || attempt > 0 || failures.length > 0,failures};
     } catch (error) {
      failure = error instanceof RpcError ? error : new RpcError('network');
      if (!failure.retryable || attempt === retries) break;
      await new Promise(resolve => setTimeout(resolve,backoff * 2 ** attempt));
     }
    }
   } finally {
    state.active = false;
   }
   if (!failure) continue;
   failures.push({provider:provider.name,code:failure.code});
   if (failure.code === 'chain-mismatch' && cache.get(chain.id)?.provider === provider.name) cache.delete(chain.id);
   if (!failure.local && (++state.failures >= threshold || recovering || failure.code === 'chain-mismatch')) {
    state.openUntil = now() + cooldown;
   }
  }
  return {ok:/** @type {const} */ (false),provider:failures.at(-1)?.provider ?? chain.rpcProvider,failures,updatedAt:now()};
 }

 /** @param {number} chainId @param {Environment} environment @param {{refresh?:boolean}} [settings] */
 function status(chainId, environment, {refresh = false} = {}) {
  const chain = lookup(environment,chainId);
  const pending = statusRequests.get(chain.id);
  if (pending) return pending;
  const cached = cache.get(chain.id);
  if (!refresh && cached && cached.status !== 'Offline' && now() - cached.updatedAt < ttl) {
   return Promise.resolve(cached);
  }
  /** @type {Promise<NetworkStatus>} */
  const query = read(chain,'eth_blockNumber').then(result => {
   /** @type {NetworkStatus} */
   const snapshot = result.ok
    ? {status:result.degraded?'Degraded':'Connected', height:result.value, provider:result.provider,
       latencyMs:result.latencyMs,updatedAt:result.updatedAt,failures:result.failures}
    : {status:'Offline',height:null,provider:result.provider,latencyMs:null,
       updatedAt:result.updatedAt,failures:result.failures};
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
  if (!/^0x[0-9a-f]{40}$/i.test(address)) throw new TypeError('Endereço EVM inválido.');
  const account = address.toLowerCase();
  const key = chain.id + ':' + account;
  const pending = balanceRequests.get(key);
  if (pending) return pending;
  if (balanceRequests.size >= 12) throw new RpcError('rate-limit');
  /** @type {Promise<NativeAmount>} */
  const query = read(chain,'eth_getBalance',[account,'latest']).then(result => {
   if (!result.ok) throw new RpcError(result.failures.at(-1)?.code ?? 'network');
   return {atoms:result.value,asset:chain.gas,decimals:chain.decimals,environment,chainId,kind:/** @type {const} */ ('native')};
  }).finally(() => balanceRequests.delete(key));
  balanceRequests.set(key,query);
  return query;
 }

 return {status,blockHeight,nativeBalance};
}
