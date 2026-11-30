import {networksFor} from './domain.mjs';
import {translate} from './locale.mjs';
import {createRpcReader} from './rpc-read.mjs';

/** @typedef {import('./domain.mjs').Environment} Environment */
/** @typedef {import('./rpc-read.mjs').NetworkStatus} NetworkStatus */
const reader = createRpcReader();
/** @type {Map<number,NetworkStatus>} */
const results = new Map();
const displayTtlMs=30000;
/** @type {Map<Environment,ReturnType<typeof setTimeout>>} */
const expiryTimers=new Map();
/** @type {Set<Environment>} */
const checking = new Set();
const reasons = {
 timeout:'Tempo limite excedido',network:'Falha de rede ou CORS',http:'Erro HTTP do provedor',
 rpc:'Erro JSON-RPC',malformed:'Resposta JSON-RPC inválida','chain-mismatch':'Chain ID divergente',
 'height-regression':'Altura inferior à última leitura validada','rate-limit':'Limite de consultas',
 'circuit-open':'Provedor em pausa após falhas',
 'queue-overflow':'Fila cheia','queue-timeout':'Espera na fila excedida',stale:'Altura sem avanço',
 'token-decimals':'Decimais do contrato divergentes','invalid-abi':'Retorno ABI inválido',
 'block-conflict':'Conflito no hash do bloco',

};


/** @param {Environment} environment @param {import('./locale.mjs').Language} language */
export function networkCards(environment,language) {
 const integer=new Intl.NumberFormat(language);
 const timestamp=new Intl.DateTimeFormat(language,{dateStyle:'short',timeStyle:'medium'});
 /** @param {string} text */
 const t=text=>translate(language,text);
 const loading = checking.has(environment);
 return '<div class="plain-grid">'+networksFor(environment).map(chain => {
  const result = results.get(chain.id);
  const status = !result?'Unverified':
   result.failures.some(failure=>failure.code==='stale')&&result.status==='Offline'||
   result.height!==null&&Date.now()-result.updatedAt>=displayTtlMs?'Stale':result.status;
  const provider = result?.provider ?? chain.rpcProvider;
  const endpoint = chain.fallback?.name === provider ? chain.fallback.url : chain.rpc;
  const errors = result?.failures.map(failure => t(reasons[failure.code])).join(' · ');
  return '<section class="card panel network-card"><div class="panel-head"><h3>'+chain.name+'</h3>'+
   '<span class="tag network-'+status.toLowerCase()+'">'+status+'</span></div>'+
   '<dl><dt>'+t('Ambiente')+'</dt><dd>'+(environment === 'mainnet'?'Mainnet':'Testnet')+'</dd>'+
   '<dt>Chain ID</dt><dd>'+chain.id+'</dd><dt>Gas</dt><dd>'+chain.gas+' · '+chain.decimals+' '+t('casas')+'</dd>'+
   '<dt>'+t('Provedor RPC')+'</dt><dd>'+provider+'</dd>'+
   '<dt>'+t('Altura do bloco')+'</dt><dd>'+(result?.height == null?'—':integer.format(result.height))+'</dd>'+
   '<dt>'+t('Latência')+'</dt><dd>'+(result?.latencyMs == null?'—':integer.format(result.latencyMs)+' ms')+'</dd>'+
   '<dt>'+t('Última verificação bem-sucedida')+'</dt><dd>'+(result?.lastSuccessAt!=null?timestamp.format(result.lastSuccessAt):'—')+'</dd></dl>'+
   '<p class="panel-sub"><strong>'+t('Leituras RPC')+'</strong> · '+t('Rede e bloco · saldo nativo sob demanda')+'</p>'+
   '<p class="panel-sub"><strong>'+t('Leitura de contrato')+'</strong> · '+t(chain.usdc?'USDC elegível · contrato não testado nesta verificação':'Nenhum contrato habilitado')+'</p>'+
   (loading?'<p class="panel-sub">'+t('Verificação em andamento…')+'</p>':'')+
   (errors?'<p class="panel-sub amber">'+errors+'</p>':'')+
   '<p class="panel-sub">'+endpoint+'</p><div class="row"><a class="nav-action" href="'+chain.docs+
   '" target="_blank" rel="noopener noreferrer">'+t('Documentação')+'</a>'+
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
 clearTimeout(expiryTimers.get(environment));
 try {
  update();
  await Promise.all(networksFor(environment).map(async chain => {
   results.set(chain.id,await reader.status(chain.id,environment,{refresh:true}));
  }));
 } finally {
  checking.delete(environment);
  update();
  const expires=networksFor(environment).map(chain=>results.get(chain.id)?.updatedAt??0)
   .map(at=>at+displayTtlMs).filter(at=>at>Date.now()).sort((a,b)=>a-b);
  // At most one timer per successful card, without issuing more RPC requests.
  function expire() {
   update();
   const next=expires.find(at=>at>Date.now());
   if(next!==undefined) expiryTimers.set(environment,setTimeout(expire,next-Date.now()));
   else expiryTimers.delete(environment);
  }
  const next=expires[0];
  if(next!==undefined) expiryTimers.set(environment,setTimeout(expire,next-Date.now()));
 }
}
