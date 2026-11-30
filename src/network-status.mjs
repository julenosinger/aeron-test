import {networksFor} from './domain.mjs';
import {createRpcReader} from './rpc-read.mjs';

/** @typedef {import('./domain.mjs').Environment} Environment */
/** @typedef {import('./rpc-read.mjs').NetworkStatus} NetworkStatus */
const reader = createRpcReader();
/** @type {Map<number,NetworkStatus>} */
const results = new Map();
/** @type {Set<Environment>} */
const checking = new Set();
const reasons = {
 timeout:'Tempo limite excedido',network:'Falha de rede ou CORS',http:'Erro HTTP do provedor',
 rpc:'Erro JSON-RPC',malformed:'Resposta JSON-RPC inválida','chain-mismatch':'Chain ID divergente',
 'height-regression':'Altura inferior à última leitura validada','rate-limit':'Limite de consultas',
 'circuit-open':'Provedor em pausa após falhas',
};
const integer = new Intl.NumberFormat('pt-BR');
const timestamp = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'medium'});

/** @param {Environment} environment */
export function networkCards(environment) {
 const loading = checking.has(environment);
 return '<div class="plain-grid">'+networksFor(environment).map(chain => {
  const result = results.get(chain.id);
  const status = result?.status ?? 'Unverified';
  const provider = result?.provider ?? chain.rpcProvider;
  const endpoint = chain.fallback?.name === provider ? chain.fallback.url : chain.rpc;
  const errors = result?.failures.map(failure => reasons[failure.code]).join(' · ');
  return '<section class="card panel network-card"><div class="panel-head"><h3>'+chain.name+'</h3>'+
   '<span class="tag network-'+status.toLowerCase()+'">'+status+'</span></div>'+
   '<dl><dt>Ambiente</dt><dd>'+(environment === 'mainnet'?'Mainnet':'Testnet')+'</dd>'+
   '<dt>Chain ID</dt><dd>'+chain.id+'</dd><dt>Gas</dt><dd>'+chain.gas+' · '+chain.decimals+' casas</dd>'+
   '<dt>Provedor RPC</dt><dd>'+provider+'</dd>'+
   '<dt>Altura do bloco</dt><dd>'+(result?.height == null?'—':integer.format(result.height))+'</dd>'+
   '<dt>Latência</dt><dd>'+(result?.latencyMs == null?'—':integer.format(result.latencyMs)+' ms')+'</dd>'+
   '<dt>Última verificação</dt><dd>'+(result?timestamp.format(result.updatedAt):'—')+'</dd></dl>'+
   (loading?'<p class="panel-sub">Verificação em andamento…</p>':'')+
   (errors?'<p class="panel-sub amber">'+errors+'</p>':'')+
   '<p class="panel-sub">'+endpoint+'</p><div class="row"><a class="nav-action" href="'+chain.docs+
   '" target="_blank" rel="noopener noreferrer">Documentação</a>'+
   (chain.explorer?'<a class="end nav-action" href="'+chain.explorer+'" target="_blank" rel="noopener noreferrer">Explorer</a>':'')+
   '</div></section>';
 }).join('')+'</div>';
}

/** @param {Environment} environment */
export const isCheckingNetworks = environment => checking.has(environment);

/** @param {Environment} environment @param {()=>void} update */
export async function refreshNetworks(environment, update) {
 if (checking.has(environment)) return;
 checking.add(environment);
 try {
  update();
  await Promise.all(networksFor(environment).map(async chain => {
   results.set(chain.id,await reader.status(chain.id,environment,{refresh:true}));
  }));
 } finally {
  checking.delete(environment);
  update();
 }
}
