import {nav, agents, providers} from './domain.mjs';
import {metrics, allocations, periods, history} from './demo.mjs';
import {icon} from './icons.mjs';

import {translate} from './locale.mjs';
import {get, put} from './preferences.mjs';
import {networkCards, isCheckingNetworks, refreshNetworks} from './network-status.mjs';

const root = document.querySelector('#app');
if (!root) throw new Error('Elemento raiz do app ausente.');
/** @type {import('./domain.mjs').Environment} */
let environment = get('environment') === 'testnet' ? 'testnet' : 'mainnet';
/** @type {import('./locale.mjs').Language} */
let language = get('language')==='en'?'en':'pt-BR';
/** @param {string} text */
const t = text => translate(language,text);
let theme = get('theme') === 'light' ? 'light' : 'dark';
let sample = get('sample') === 'on';
let compact = get('compact') === 'on';
let period = periods.find(value => value === get('period')) ?? '30D';
let drawer = false;

let message = '';
const sections = new Map(nav.flatMap(([group, links]) => links.map(([path, title, glyph]) => [path,{group,title,glyph}])));
const route = () => {
 const path = location.pathname.replace(/^\/+|\/+$/g,'');
 return sections.has(path) ? path : 'overview';
};
/** @param {string} page */
const href = page => page === 'overview' ? '/' : '/' + page;
/** @param {string} page @param {string} label */
const link = (page, label) => '<a class="nav-action" data-page href="'+href(page)+'">'+label+'</a>';
/** @param {string} action @param {string} label */
const btn = (action,label,css='') => '<button type="button" class="'+css+'" data-action="'+action+'">'+label+'</button>';
/** @param {string} name @param {string} body */
const panel = (name, body, subtitle='', action='') => '<section class="card panel"><div class="panel-head"><div><h2>'+name+'</h2>'+(subtitle ? '<p class="panel-sub">'+subtitle+'</p>' : '')+'</div>'+action+'</div>'+body+'</section>';
/** @param {string} copy */
const empty = copy => '<div class="empty">'+copy+'</div>';
/** @param {string} text */
const badge = text => '<span class="tag">'+text+'</span>';

function languageSetting() {
 return '<div class="settings-line"><label for="language">'+t('Idioma')+'</label>'+
  '<select id="language"><option value="pt-BR"'+(language==='pt-BR'?' selected':'')+'>Português</option>'+
  '<option value="en"'+(language==='en'?' selected':'')+'>English</option></select></div>';
}

/** @param {string} value */
function demoNumber(value) {
 if(language!=='en') return value;
 return value.replace(/^[+]?\d[\d.]*,\d+/,number=>number.replace(/[.,]/g,separator=>separator==='.'?',':'.'));
}

function plot() {
 if (!sample) return empty(t('Conecte uma fonte de portfólio para acompanhar a evolução do patrimônio.'));
 const values = history[periods.indexOf(period)];
 const points = values.map((value,index) => [51 + index* (573/(values.length-1)), 175 - value * 0.96]);
 const line = points.map(([x,y],index)=>(index?'L':'M')+x.toFixed(2)+' '+y).join(' ');
 /** @type {[string,number][]} */
 const ticks = [['150k',35],['125k',70],['100k',105],['75k',140],['50k',175]];
 const labels = {'24H':['00h','06h','12h','18h',t('Agora')],'7D':[t('Seg'),t('Ter'),t('Qui'),t('Sáb'),t('Dom')],'30D':[t('01 nov'),t('07 nov'),t('14 nov'),t('21 nov'),t('28 nov')],'90D':[t('Set'),t('20 set'),t('Out'),t('20 out'),'Nov']};
 return '<svg role="img" aria-label="' + t('Série ilustrativa de patrimônio em USDC') + '" class="plot" viewBox="0 0 637 206"><defs><linearGradient id="chartFill" x2="0%" y2="100%"><stop stop-color="#746dff" stop-opacity=".29"/><stop offset="1" stop-color="#746dff" stop-opacity="0"/></linearGradient></defs>'+
 ticks.map(([name,y])=>'<path class="gridline" d="M51 '+y+'H624"/><text x="0" y="'+(y+4)+'">'+name+'</text>').join('')+
 '<path d="'+line+' L624 175 H51 Z" fill="url(#chartFill)"/><path d="'+line+'" fill="none" stroke="#8984ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'+
 labels[period].map((label,i)=>'<text text-anchor="'+['start','middle','middle','middle','end'][i]+'" x="'+(51+i*143.25)+'" y="199">'+label+'</text>').join('')+'</svg>';
}

function allocation() {
 if (!sample) return empty(t('A distribuição será exibida após a integração dos saldos.'));
 return '<div class="donut" aria-hidden="true"><div>3<small>' + t('Redes') + '</small></div></div>'+allocations.map(([chain,gas,share,value,color,glyph])=>
 '<div class="row"><span class="coin" style="color:'+color+'">'+glyph+'</span><span><strong>'+chain+'</strong><small>Gas · '+gas+'</small></span><span class="end"><strong>'+demoNumber(share)+'</strong><small>'+demoNumber(value)+' USDC</small></span></div>').join('');
}
function overview(){
 return '<div class="metrics">'+metrics.map(([label,value,unit,delta,glyph],i)=>'<section class="card metric"><div class="metric-top">'+t(label)+icon(glyph)+'</div><div class="amount">'+(sample?demoNumber(value):'—')+' <small>'+unit+'</small></div><div class="'+(sample && (i===0||i===3)?'delta':'muted delta')+'">'+(sample?demoNumber(t(delta)):t('Sem fonte conectada'))+'</div></section>').join('')+
 '</div><div class="columns">'+panel(t('Evolução do patrimônio'),plot(),sample?t('Série ilustrativa em USDC'):t('Dados de portfólio'),sample?'<div class="periods" aria-label="' + t('Período do gráfico') + '">'+periods.map(p=>'<button data-period="'+p+'" aria-pressed="'+(p===period)+'">'+p+'</button>').join('')+'</div>':'')+
 panel(t('Distribuição por rede'),allocation(),sample?t('Alocação demonstrativa'):t('Exposição multichain'))+'</div><div class="columns">'+
 panel('Market Intelligence Feed',sample ? '<div class="row"><span class="tile-icon">'+icon('network')+'</span><span><strong>' + t('Fluxos de stablecoins em Arc') + '</strong><small>' + t('On-Chain Intelligence · Exemplo de pauta') + '</small></span></div><div class="row"><span class="tile-icon">'+icon('wave')+'</span><span><strong>' + t('Liquidez spot e profundidade de mercado') + '</strong><small>' + t('Hyperliquid Intelligence · Exemplo de pauta') + '</small></span></div>' : empty(t('Nenhuma fonte de mercado conectada.')),'',link('market-radar',t('Abrir radar')))+
 panel(t('Operação e risco'),'<div class="row">'+icon('shield')+'<span>' + t('Modo operacional') + '</span><span class="end">'+badge('Research Only')+'</span></div><div class="row">'+icon('spark')+'<span>Autopilot</span><span class="end muted">' + t('Desativado') + '</span></div><div class="row">'+icon('wave')+'<span>' + t('Agentes conectados') + '</span><span class="end muted">' + t('0 de ') + agents.length+'</span></div>','',link('risk',t('Ver controles')))+'</div>'+
 '<div class="columns">'+panel(t('Oportunidades recentes'),empty(t('Nenhuma tese validada.')),'',link('opportunities',t('Ver oportunidades')))+panel(t('Calendário e alertas'),empty(t('Nenhuma fonte de eventos conectada.')))+'</div>';
}

function networkPanel() {
 return panel('Network Information',
  '<div data-network-cards>'+networkCards(environment,language)+'</div>'+
  '<p data-network-announcement class="sr-only" role="status"></p>',
  t('Último resultado da verificação sob demanda'),
  '<button class="verify-networks" type="button" data-action="verify" aria-disabled="'+isCheckingNetworks(environment)+'">'+
  (isCheckingNetworks(environment)?t('Verificando…'):t('Verificar redes'))+'</button>');
}

function updateNetworkPanel() {
 const cards = root?.querySelector('[data-network-cards]');
 const button = root?.querySelector('[data-action="verify"]');
 const announcement = root?.querySelector('[data-network-announcement]');
 const loading = isCheckingNetworks(environment);
 if (cards) cards.innerHTML = networkCards(environment,language);
 if (button) {
  button.setAttribute('aria-disabled',String(loading));
  button.textContent = loading?t('Verificando…'):t('Verificar redes');
 }
 if (announcement) announcement.textContent = loading?t('Verificação de redes em andamento.'):t('Verificação de redes concluída.');
}

function agentCards(){
 return '<div class="plain-grid">'+agents.map(([name,description],i)=>panel(name,
 '<p>'+t(description)+'</p><div class="settings-line"><label for="provider-'+i+'">' + t('Provedor preferido') + '</label><select id="provider-'+i+'" data-agent="'+i+'"><option value="">' + t('Selecionar') + '</option>'+providers.map(provider=>'<option'+(get('agent.'+i)===provider?' selected':'')+'>'+provider+'</option>').join('')+'</select></div>', t('Integração pendente'))).join('')+'</div>';
}
/** @type {()=>Record<string,[string,string]>} */
const modules = () => ({
 'assistant':[t('Assistente financeiro'),t('A conexão com um provedor de IA está pendente.')],
 'deep-research':[t('Investigações'),t('Sem pesquisas executadas.')],
 'market-radar':[t('Fontes de mercado'),t('Sem fontes conectadas.')],
 'rumor-intelligence':[t('Verificação de evidências'),t('Nenhum rumor registrado.')],
 'on-chain':[t('Atividade on-chain'),t('Nenhum indexador conectado.')],
 'macro':[t('Calendário econômico'),t('Nenhum provedor de indicadores conectado.')],
 'opportunities':[t('Teses de investimento'),t('Nenhuma oportunidade validada.')],
 'crypto-markets':[t('Cotações spot'),t('Nenhum feed de preços conectado.')],
 'hyperliquid':[t('HyperEVM e HyperCore'),t('O registro HyperEVM está disponível em Configurações. Dados spot e livros de ordens dependem do adaptador HyperCore.')],
 'tokenized':[t('Ativos tokenizados'),t('O registro Robinhood Chain está disponível em Configurações. O catálogo depende de emissor, liquidez e elegibilidade verificados.')],
 'defi':[t('Protocolos e liquidez'),t('Nenhum protocolo integrado.')],
 'terminal':[t('Mesa de negociação'),t('Ordens e cotações aguardam adaptadores de mercado e execução.')],
 'strategies':[t('Estratégias versionadas'),t('Nenhuma estratégia cadastrada.')],
 'paper-trading':[t('Sessões de simulação'),t('A simulação com cotações verificáveis será integrada na Fase 10.')],
 'autopilot':[t('Execução autônoma'),t('Autopilot desativado. A habilitação depende da validação do motor de risco e da autorização operacional.')],
 'transactions':[t('Histórico financeiro'),t('Nenhuma transação registrada.')],
 'audit':[t('Atividades'),t('Nenhuma atividade de execução registrada. A auditoria persistente integra uma fase posterior.')],
});
/** @param {string} page */
function body(page){
 if(page==='overview') return overview();
 if(page==='settings') return '<div class="stack">'+panel(t('Preferências'),languageSetting()+'<div class="settings-line"><span>' + t('Tema') + '</span>'+btn('theme',theme==='dark'?t('Mudar para claro'):t('Mudar para escuro'))+'</div><div class="settings-line"><span>' + t('Dados do Overview') + '</span>'+btn('sample',sample?t('Ocultar exemplos'):t('Exibir exemplos'))+'</div><div class="settings-line"><span>' + t('Moeda de referência') + '</span><strong>USDC</strong></div>')+networkPanel()+'</div>';
 if(page==='agents') return agentCards();
 if(page==='command-center') return '<div class="stack">'+panel(t('Pipeline de decisão'),'<div class="settings-line"><span>' + t('Pesquisa, verificação e análise') + '</span>'+badge(t('Aguardando dados'))+'</div><div class="settings-line"><span>' + t('Risco, autorização e simulação') + '</span>'+badge(t('Integração pendente'))+'</div><div class="settings-line"><span>' + t('Execução e reconciliação') + '</span>'+badge(t('Desativado'))+'</div>',t('0 agentes conectados'),link('agents',t('Preferências dos agentes')))+agentCards()+'</div>';
 if(page==='risk') return panel(t('Controles operacionais'),'<div class="settings-line"><span>' + t('Modo atual') + '</span>'+badge('Research Only')+'</div><div class="settings-line"><span>' + t('Ordens e assinaturas') + '</span>'+badge(t('Indisponíveis'))+'</div><div class="settings-line"><span>Autopilot</span>'+badge(t('Desativado'))+'</div><p>' + t('Limites, autorizações e parada de emergência serão integrados ao motor de execução.') + '</p>');
 if(['treasury','balance','cross-chain'].includes(page)) return '<div class="stack">'+panel(t('Arc · Centro financeiro'),empty(t('Nenhuma carteira ou saldo conectado. Moeda de referência: USDC.')))+networkCards(environment,language)+'</div>';
 if(page==='portfolio') return panel(sample?t('Alocação demonstrativa'):t('Alocação por rede'),allocation());
 if(page==='on-chain') return '<div class="stack">'+networkPanel()+panel(t('Atividade on-chain'),empty(modules()['on-chain'][1]))+'</div>';
 if(page==='watchlist') return watchlist();
 const [title,copy] = modules()[page];
 return panel(title,empty(copy));
}
const symbols = ['BTC','ETH','HYPE','USDC'];
function watchlist(){
 return panel(t('Lista de acompanhamento'),symbols.map(symbol=>{
 const selected = get('watch.'+environment+'.'+symbol)==='on';
 return '<div class="settings-line"><strong>'+symbol+'</strong><button data-symbol="'+symbol+'" aria-pressed="'+selected+'">'+(selected?t('Remover'):t('Acompanhar'))+'</button></div>';
 }).join(''),environment==='mainnet'?t('Mainnet · Preferências locais'):t('Testnet · Preferências locais'));
}

function render(){
 const page = route();
 const section = sections.get(page);
 if (!section || !root) return;
 document.title = section.title + ' · AUREON AI';
 document.documentElement.dataset.theme = theme;
 document.documentElement.lang = language;
 const skip=document.querySelector('.skip');
 if(skip) skip.textContent=t('Pular para o conteúdo');
 root.innerHTML = '<div class="shell'+(compact?' collapsed':'')+(drawer?' drawer':'')+'"><button class="shade" tabindex="-1" data-action="menu" aria-label="' + t('Fechar menu') + '"></button><aside class="sidebar" id="sidebar"'+(drawer?' role="dialog" aria-modal="true" aria-label="' + t('Menu principal') + '"':'')+'><a href="/" data-page class="brand" aria-label="Aureon AI"><span class="logo">'+icon('logo')+'</span><span class="brand-text">AUREON <em>AI</em></span></a><nav aria-label="' + t('Navegação principal') + '">'+nav.map(([title,items])=>'<div class="group"><div class="group-label">'+title+'</div>'+items.map(([path,label,glyph])=>'<a data-page class="nav-link" href="'+href(path)+'" title="'+label+'" '+(page===path?'aria-current="page"':'')+'>'+icon(glyph)+'<span class="nav-label">'+label+'</span></a>').join('')+'</div>').join('')+'</nav><div class="side-footer"><button data-action="collapse" aria-label="' + t('Recolher ou expandir menu') + '">'+icon('panel')+'<span>' + t('Recolher menu') + '</span></button></div></aside><div'+(drawer?' inert':'')+'><header class="topbar"><div class="crumb"><button class="mobile-menu" data-action="menu" aria-label="Menu" aria-controls="sidebar" aria-expanded="'+drawer+'">'+icon('menu')+'</button>'+icon(section.glyph)+'<span>'+section.group+' /</span><b>'+section.title+'</b></div><div class="tools"><a class="mode" data-page href="/risk">Research Only</a><select id="environment" aria-label="' + t('Ambiente') + '"><option value="mainnet"'+(environment==='mainnet'?' selected':'')+'>Mainnet</option><option value="testnet"'+(environment==='testnet'?' selected':'')+'>Testnet</option></select><button data-action="theme" aria-label="' + t('Alternar tema') + '">'+icon(theme==='dark'?'sun':'moon')+'</button></div></header><main id="main" tabindex="-1"><div class="heading"><div><h1>'+section.title+'</h1><p>'+(page==='overview'?t('Visão geral da inteligência financeira multichain'):section.group+' · AUREON AI')+'</p></div>'+(page==='overview'?btn('sample',sample?t('◈ Dados demonstrativos'):t('Exibir demonstração'),'demo-button'):'')+'</div>'+(message?'<div class="message" role="status">'+message+'</div>':'')+body(page)+'</main></div></div>';
}

/** @param {string} selector */
function focus(selector) {
 const element = root?.querySelector(selector);
 if (element instanceof HTMLElement) element.focus({preventScroll:true});
}

root.addEventListener('click',event=>{
 const target = event.target;
 if (!(target instanceof Element) || !(event instanceof MouseEvent)) return;
 const anchor = target.closest('a[data-page]');
 if(anchor instanceof HTMLAnchorElement && event.button===0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey){
  event.preventDefault(); historyApi(anchor.pathname); return;
 }
 const button = target.closest('button');
 if(!button) return;
 const {action, period: selection,symbol} = button.dataset;
 if (action==='verify') {
  const selected = environment;
  void refreshNetworks(selected,() => {
   if (environment === selected) updateNetworkPanel();
  });
  return;
 }
 const previousDrawer = drawer;
 message = '';
 if(action==='theme'){theme=theme==='light'?'dark':'light';put('theme',theme);}
 if(action==='sample'){sample=!sample;put('sample',sample?'on':'off');}
 if(action==='collapse'){
  if(drawer) drawer=false;
  else {compact=!compact;put('compact',compact?'on':'off');}
 }
 if(action==='menu') drawer=!drawer;
 const selectedPeriod = periods.find(value => value === selection);
 if(selectedPeriod){period=selectedPeriod;put('period',period);}
 if(symbol && symbols.includes(symbol)){
  const key='watch.'+environment+'.'+symbol;
  put(key,get(key)==='on'?'off':'on');
 }
 render();
 if(drawer && action==='menu') focus('.sidebar a');
 else if(previousDrawer && !drawer) focus('.mobile-menu');
 else {
  const key = action ? 'action' : selection ? 'period' : 'symbol';
  const value = action || selection || symbol;
  if(value) [...root.querySelectorAll('button')].find(item=>item.dataset[key]===value && item.parentElement?.className===button.parentElement?.className)?.focus({preventScroll:true});
 }
});
root.addEventListener('change',event=>{
 const select = event.target;
 if (!(select instanceof HTMLSelectElement)) return;
 if(select.id==='language'){
  language=select.value==='en'?'en':'pt-BR';
  put('language',language);
  message='';
  render();focus('#language');
 }
 if(select.id==='environment'){
  environment = select.value==='testnet'?'testnet':'mainnet';
  put('environment',environment);
  message = t('Ambiente selecionado: ')+(environment==='mainnet'?'Mainnet':'Testnet')+'.';
  render();focus('#environment');
 }
 if(select.dataset.agent!==undefined && (select.value===''||providers.includes(select.value))){
  put('agent.'+select.dataset.agent,select.value);
 }
});
/** @param {string} path */
function historyApi(path){
 window.history.pushState(null,'',path);
 drawer=false;message='';render();
 window.scrollTo(0,0);
 focus('main');
}
window.addEventListener('popstate',()=>{drawer=false;message='';render();focus('main');});
window.matchMedia?.('(max-width: 760px)').addEventListener('change',event=>{
 if (!event.matches && drawer) {drawer=false;render();focus('main');}
});
window.addEventListener('keydown',event=>{
 if(event.key==='Escape' && drawer){drawer=false;render();focus('.mobile-menu');}
 if(event.key==='Tab' && drawer){
  const links=[...root.querySelectorAll('.sidebar a,.sidebar button')];
  const first=links[0];
  const last=links.at(-1);
  if(event.shiftKey && document.activeElement===first && last instanceof HTMLElement){event.preventDefault();last.focus();}
  if(!event.shiftKey && document.activeElement===last && first instanceof HTMLElement){event.preventDefault();first.focus();}
 }
});
render();
