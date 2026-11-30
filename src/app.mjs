import {nav, networksFor, agents, providers} from './domain.mjs';
import {metrics, allocations, periods, history} from './demo.mjs';
import {icon} from './icons.mjs';

const root = document.querySelector('#app');
const preferences = new Map();
function get(key) {
 if (preferences.has(key)) return preferences.get(key);
 try { return localStorage.getItem('aureon.v1.' + key); }
 catch { return null; }
}
function put(key, value) {
 preferences.set(key, value);
 try { localStorage.setItem('aureon.v1.' + key, value); }
 catch { /* Keep the preference in memory when storage is unavailable. */ }
}
let environment = get('environment') === 'testnet' ? 'testnet' : 'mainnet';
let theme = get('theme') === 'light' ? 'light' : 'dark';
let sample = get('sample') !== 'off';
let compact = get('compact') === 'on';
let period = periods.includes(get('period')) ? get('period') : '30D';
let drawer = false;
let drawerOpener;
let message = '';
const sections = new Map(nav.flatMap(([group, links]) => links.map(([path, title, glyph]) => [path,{group,title,glyph}])));
const route = () => {
 const path = location.pathname.replace(/^\/+|\/+$/g,'');
 return sections.has(path) ? path : 'overview';
};
const href = page => page === 'overview' ? '/' : '/' + page;
const link = (page, label) => '<a class="nav-action" data-page href="'+href(page)+'">'+label+'</a>';
const btn = (action,label,css='') => '<button type="button" class="'+css+'" data-action="'+action+'">'+label+'</button>';
const panel = (name, body, subtitle='', action='') => '<section class="card panel"><div class="panel-head"><div><h2>'+name+'</h2>'+(subtitle ? '<p class="panel-sub">'+subtitle+'</p>' : '')+'</div>'+action+'</div>'+body+'</section>';
const empty = copy => '<div class="empty">'+copy+'</div>';
const badge = text => '<span class="tag">'+text+'</span>';

function plot() {
 if (!sample) return empty('Conecte uma fonte de portfólio para acompanhar a evolução do patrimônio.');
 const values = history[periods.indexOf(period)];
 const points = values.map((value,index) => [51 + index* (573/(values.length-1)), 175 - value * 0.96]);
 const line = points.map(([x,y],index)=>(index?'L':'M')+x.toFixed(2)+' '+y).join(' ');
 const ticks = [['150k',35],['125k',70],['100k',105],['75k',140],['50k',175]];
 const labels = {'24H':['00h','06h','12h','18h','Agora'],'7D':['Seg','Ter','Qui','Sáb','Dom'],'30D':['01 nov','07 nov','14 nov','21 nov','28 nov'],'90D':['Set','20 set','Out','20 out','Nov']};
 return '<svg role="img" aria-label="Série ilustrativa de patrimônio em USDC" class="plot" viewBox="0 0 637 206"><defs><linearGradient id="chartFill" x2="0%" y2="100%"><stop stop-color="#746dff" stop-opacity=".29"/><stop offset="1" stop-color="#746dff" stop-opacity="0"/></linearGradient></defs>'+
 ticks.map(([name,y])=>'<path class="gridline" d="M51 '+y+'H624"/><text x="0" y="'+(y+4)+'">'+name+'</text>').join('')+
 '<path d="'+line+' L624 175 H51 Z" fill="url(#chartFill)"/><path d="'+line+'" fill="none" stroke="#8984ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'+
 labels[period].map((label,i)=>'<text text-anchor="'+['start','middle','middle','middle','end'][i]+'" x="'+(51+i*143.25)+'" y="199">'+label+'</text>').join('')+'</svg>';
}

function allocation() {
 if (!sample) return empty('A distribuição será exibida após a integração dos saldos.');
 return '<div class="donut" aria-hidden="true"><div>3<small>Redes</small></div></div>'+allocations.map(([chain,gas,share,value,color,glyph])=>
 '<div class="row"><span class="coin" style="color:'+color+'">'+glyph+'</span><span><strong>'+chain+'</strong><small>Gas · '+gas+'</small></span><span class="end"><strong>'+share+'</strong><small>'+value+' USDC</small></span></div>').join('');
}
function overview(){
 return '<div class="metrics">'+metrics.map(([label,value,unit,delta,glyph],i)=>'<section class="card metric"><div class="metric-top">'+label+icon(glyph)+'</div><div class="amount">'+(sample?value:'—')+' <small>'+unit+'</small></div><div class="'+(sample && (i===0||i===3)?'delta':'muted delta')+'">'+(sample?delta:'Sem fonte conectada')+'</div></section>').join('')+
 '</div><div class="columns">'+panel('Evolução do patrimônio',plot(),sample?'Série ilustrativa em USDC':'Dados de portfólio',sample?'<div class="periods" aria-label="Período do gráfico">'+periods.map(p=>'<button data-period="'+p+'" aria-pressed="'+(p===period)+'">'+p+'</button>').join('')+'</div>':'')+
 panel('Distribuição por rede',allocation(),sample?'Alocação demonstrativa':'Exposição multichain')+'</div><div class="columns">'+
 panel('Market Intelligence Feed',sample ? '<div class="row"><span class="tile-icon">'+icon('network')+'</span><span><strong>Fluxos de stablecoins em Arc</strong><small>On-Chain Intelligence · Exemplo de pauta</small></span></div><div class="row"><span class="tile-icon">'+icon('wave')+'</span><span><strong>Liquidez spot e profundidade de mercado</strong><small>Hyperliquid Intelligence · Exemplo de pauta</small></span></div>' : empty('Nenhuma fonte de mercado conectada.'),'',link('market-radar','Abrir radar'))+
 panel('Operação e risco','<div class="row">'+icon('shield')+'<span>Modo operacional</span><span class="end">'+badge('Research Only')+'</span></div><div class="row">'+icon('spark')+'<span>Autopilot</span><span class="end muted">Desativado</span></div><div class="row">'+icon('wave')+'<span>Agentes conectados</span><span class="end muted">0 de '+agents.length+'</span></div>','',link('risk','Ver controles'))+'</div>'+
 '<div class="columns">'+panel('Oportunidades recentes',empty('Nenhuma tese validada.'),'',link('opportunities','Ver oportunidades'))+panel('Calendário e alertas',empty('Nenhuma fonte de eventos conectada.'))+'</div>';
}

function networks(){
 return '<div class="plain-grid">'+networksFor(environment).map(n=>'<section class="card panel network-card"><div class="panel-head"><h2>'+n.name+'</h2>'+badge(n.name==='Arc'?'Rede principal':'EVM')+'</div><dl><dt>Chain ID</dt><dd>'+n.id+'</dd><dt>Gas</dt><dd>'+n.gas+'</dd><dt>Casas decimais</dt><dd>'+n.decimals+'</dd></dl><p>'+n.rpc+'</p><div class="row"><a class="nav-action" href="'+n.docs+'" target="_blank" rel="noopener noreferrer">Documentação</a>'+(n.explorer?'<a class="end nav-action" href="'+n.explorer+'" target="_blank" rel="noopener noreferrer">Explorer</a>':'')+'</div></section>').join('')+'</div>';
}
function agentCards(){
 return '<div class="plain-grid">'+agents.map(([name,description],i)=>panel(name,
 '<p>'+description+'</p><div class="settings-line"><label for="provider-'+i+'">Provedor preferido</label><select id="provider-'+i+'" data-agent="'+i+'"><option value="">Selecionar</option>'+providers.map(provider=>'<option'+(get('agent.'+i)===provider?' selected':'')+'>'+provider+'</option>').join('')+'</select></div>', 'Integração pendente')).join('')+'</div>';
}
const modules = {
 'assistant':['Assistente financeiro','A conexão com um provedor de IA está pendente.'],
 'deep-research':['Investigações','Sem pesquisas executadas.'],
 'market-radar':['Fontes de mercado','Sem fontes conectadas.'],
 'rumor-intelligence':['Verificação de evidências','Nenhum rumor registrado.'],
 'on-chain':['Atividade on-chain','Nenhum indexador conectado.'],
 'macro':['Calendário econômico','Nenhum provedor de indicadores conectado.'],
 'opportunities':['Teses de investimento','Nenhuma oportunidade validada.'],
 'crypto-markets':['Cotações spot','Nenhum feed de preços conectado.'],
 'hyperliquid':['HyperEVM e HyperCore','O registro HyperEVM está disponível em Configurações. Dados spot e livros de ordens dependem do adaptador HyperCore.'],
 'tokenized':['Ativos tokenizados','O registro Robinhood Chain está disponível em Configurações. O catálogo depende de emissor, liquidez e elegibilidade verificados.'],
 'defi':['Protocolos e liquidez','Nenhum protocolo integrado.'],
 'terminal':['Mesa de negociação','Ordens e cotações aguardam adaptadores de mercado e execução.'],
 'strategies':['Estratégias versionadas','Nenhuma estratégia cadastrada.'],
 'paper-trading':['Sessões de simulação','A simulação com cotações verificáveis será integrada na Fase 10.'],
 'autopilot':['Execução autônoma','Autopilot desativado. A habilitação depende da validação do motor de risco e da autorização operacional.'],
 'transactions':['Histórico financeiro','Nenhuma transação registrada.'],
 'audit':['Atividades','Nenhuma atividade de execução registrada. A auditoria persistente integra uma fase posterior.'],
};
function body(page){
 if(page==='overview') return overview();
 if(page==='settings') return '<div class="stack">'+panel('Preferências','<div class="settings-line"><span>Tema</span>'+btn('theme',theme==='dark'?'Mudar para claro':'Mudar para escuro')+'</div><div class="settings-line"><span>Dados do Overview</span>'+btn('sample',sample?'Ocultar exemplos':'Exibir exemplos')+'</div><div class="settings-line"><span>Moeda de referência</span><strong>USDC</strong></div>')+panel('Registro de redes',networks(),environment==='mainnet'?'Mainnet · Configuração documentada':'Testnet · Configuração documentada')+'</div>';
 if(page==='agents') return agentCards();
 if(page==='command-center') return '<div class="stack">'+panel('Pipeline de decisão','<div class="settings-line"><span>Pesquisa, verificação e análise</span>'+badge('Aguardando dados')+'</div><div class="settings-line"><span>Risco, autorização e simulação</span>'+badge('Integração pendente')+'</div><div class="settings-line"><span>Execução e reconciliação</span>'+badge('Desativado')+'</div>','0 agentes conectados',link('agents','Preferências dos agentes'))+agentCards()+'</div>';
 if(page==='risk') return panel('Controles operacionais','<div class="settings-line"><span>Modo atual</span>'+badge('Research Only')+'</div><div class="settings-line"><span>Ordens e assinaturas</span>'+badge('Indisponíveis')+'</div><div class="settings-line"><span>Autopilot</span>'+badge('Desativado')+'</div><p>Limites, autorizações e parada de emergência serão integrados ao motor de execução.</p>');
 if(['treasury','balance','cross-chain'].includes(page)) return '<div class="stack">'+panel('Arc · Centro financeiro',empty('Nenhuma carteira ou saldo conectado. Moeda de referência: USDC.'))+networks()+'</div>';
 if(page==='portfolio') return panel(sample?'Alocação demonstrativa':'Alocação por rede',allocation());
 if(page==='watchlist') return watchlist();
 const [title,copy] = modules[page];
 return panel(title,empty(copy));
}
const symbols = ['BTC','ETH','HYPE','USDC'];
function watchlist(){
 return panel('Lista de acompanhamento',symbols.map(symbol=>{
 const selected = get('watch.'+environment+'.'+symbol)==='on';
 return '<div class="settings-line"><strong>'+symbol+'</strong><button data-symbol="'+symbol+'" aria-pressed="'+selected+'">'+(selected?'Remover':'Acompanhar')+'</button></div>';
 }).join(''),environment==='mainnet'?'Mainnet · Preferências locais':'Testnet · Preferências locais');
}

function render(){
 const page = route();
 const section = sections.get(page);
 document.title = section.title + ' · AUREON AI';
 document.documentElement.dataset.theme = theme;
 root.innerHTML = '<div class="shell'+(compact?' collapsed':'')+(drawer?' drawer':'')+'"><button class="shade" tabindex="-1" data-action="menu" aria-label="Fechar menu"></button><aside class="sidebar" id="sidebar"><a href="/" data-page class="brand" aria-label="Aureon AI"><span class="logo">'+icon('logo')+'</span><span class="brand-text">AUREON <em>AI</em></span></a><nav aria-label="Navegação principal">'+nav.map(([title,items])=>'<div class="group"><div class="group-label">'+title+'</div>'+items.map(([path,label,glyph])=>'<a data-page class="nav-link" href="'+href(path)+'" title="'+label+'" '+(page===path?'aria-current="page"':'')+'>'+icon(glyph)+'<span class="nav-label">'+label+'</span></a>').join('')+'</div>').join('')+'</nav><div class="side-footer"><button data-action="collapse" aria-label="Recolher ou expandir menu">'+icon('panel')+'<span>Recolher menu</span></button></div></aside><div><header class="topbar"><div class="crumb"><button class="mobile-menu" data-action="menu" aria-label="Menu" aria-controls="sidebar" aria-expanded="'+drawer+'">'+icon('menu')+'</button>'+icon(section.glyph)+'<span>'+section.group+' /</span><b>'+section.title+'</b></div><div class="tools"><a class="mode" data-page href="/risk">Research Only</a><select id="environment" aria-label="Ambiente"><option value="mainnet"'+(environment==='mainnet'?' selected':'')+'>Mainnet</option><option value="testnet"'+(environment==='testnet'?' selected':'')+'>Testnet</option></select><button data-action="theme" aria-label="Alternar tema">'+icon(theme==='dark'?'sun':'moon')+'</button></div></header><main id="main" tabindex="-1"><div class="heading"><div><h1>'+section.title+'</h1><p>'+(page==='overview'?'Visão geral da inteligência financeira multichain':section.group+' · AUREON AI')+'</p></div>'+(page==='overview'?btn('sample',sample?'◈ Dados demonstrativos':'Exibir demonstração','demo-button'):'')+'</div>'+(message?'<div class="message" role="status">'+message+'</div>':'')+body(page)+'</main></div></div>';
}

root.addEventListener('click',event=>{
 const anchor = event.target.closest('a[data-page]');
 if(anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey){
  event.preventDefault(); historyApi(anchor.pathname); return;
 }
 const button = event.target.closest('button');
 if(!button) return;
 const {action, period: selection,symbol} = button.dataset;
 message = '';
 if(action==='theme'){theme=theme==='light'?'dark':'light';put('theme',theme);}
 if(action==='sample'){sample=!sample;put('sample',sample?'on':'off');}
 if(action==='collapse'){
  if(drawer) drawer=false;
  else {compact=!compact;put('compact',compact?'on':'off');}
 }
 if(action==='menu'){drawer=!drawer;drawerOpener=drawer;}
 if(selection && periods.includes(selection)){period=selection;put('period',period);}
 if(symbols.includes(symbol)){
  const key='watch.'+environment+'.'+symbol;
  put(key,get(key)==='on'?'off':'on');
 }
 render();
 if(drawer && action==='menu') root.querySelector('.sidebar a').focus();
 else if(drawerOpener && ['menu','collapse'].includes(action)){root.querySelector('.mobile-menu').focus();drawerOpener=false;}
 else {
  const key = action ? 'action' : selection ? 'period' : 'symbol';
  const value = action || selection || symbol;
  if(value) [...root.querySelectorAll('button')].find(item=>item.dataset[key]===value)?.focus({preventScroll:true});
 }
});
root.addEventListener('change',event=>{
 const select = event.target;
 if(select.id==='environment'){
  environment = select.value==='testnet'?'testnet':'mainnet';
  put('environment',environment);
  message = 'Ambiente selecionado: '+(environment==='mainnet'?'Mainnet':'Testnet')+'.';
  render();root.querySelector('#environment').focus();
 }
 if(select.dataset.agent!==undefined && (select.value===''||providers.includes(select.value))){
  put('agent.'+select.dataset.agent,select.value);
 }
});
function historyApi(path){
 window.history.pushState(null,'',path);
 drawer=false;drawerOpener=false;message='';render();
 window.scrollTo(0,0);
 root.querySelector('main').focus({preventScroll:true});
}
window.addEventListener('popstate',()=>{drawer=false;message='';render();});
window.addEventListener('keydown',event=>{
 if(event.key==='Escape' && drawer){drawer=false;drawerOpener=false;render();root.querySelector('.mobile-menu').focus();}
 if(event.key==='Tab' && drawer){
  const links=[...root.querySelectorAll('.sidebar a,.sidebar button')];
  if(event.shiftKey && document.activeElement===links[0]){event.preventDefault();links.at(-1).focus();}
  if(!event.shiftKey && document.activeElement===links.at(-1)){event.preventDefault();links[0].focus();}
 }
});
render();
