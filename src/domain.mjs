// @ts-check
/** @typedef {'mainnet'|'testnet'} Environment */
/** @typedef {{name:string, id:number, gas:string, decimals:18, environment:Environment, rpc:string, explorer:string, docs:string}} Chain */
const arc = 'https://docs.arc.io/arc/references/connect-to-arc';
const hyper = 'https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm';
const robin = 'https://docs.robinhood.com/chain/add-network-to-wallet/';
/** @type {ReadonlyArray<Chain>} */
export const registry = [
  {name:'Arc',id:5042,gas:'USDC',decimals:18,environment:'mainnet',rpc:'https://rpc.mainnet.arc.io',explorer:'https://explorer.arc.io',docs:arc},
  {name:'HyperEVM',id:999,gas:'HYPE',decimals:18,environment:'mainnet',rpc:'https://rpc.hyperliquid.xyz/evm',explorer:'https://hyperevmscan.io',docs:hyper},
  {name:'Robinhood Chain',id:4663,gas:'ETH',decimals:18,environment:'mainnet',rpc:'https://rpc.mainnet.chain.robinhood.com',explorer:'https://robinhoodchain.blockscout.com',docs:robin},
  {name:'Arc',id:5042002,gas:'USDC',decimals:18,environment:'testnet',rpc:'https://rpc.testnet.arc.io',explorer:'https://explorer.testnet.arc.io',docs:arc},
  {name:'HyperEVM',id:998,gas:'HYPE',decimals:18,environment:'testnet',rpc:'https://rpc.hyperliquid-testnet.xyz/evm',explorer:'',docs:hyper},
  {name:'Robinhood Chain',id:46630,gas:'ETH',decimals:18,environment:'testnet',rpc:'https://rpc.testnet.chain.robinhood.com',explorer:'https://explorer.testnet.chain.robinhood.com',docs:robin},
];
/** @param {Environment} environment */
export const networksFor = environment => registry.filter(network => network.environment === environment);
export const providers = ['OpenAI GPT', 'Anthropic Claude', 'Circle Agent Stack'];
export const agents = [
 ['Chief Investment','Coordenação de agentes e consolidação de teses'],
 ['Deep Research','Pesquisa de mercado e verificação de fontes'],
 ['Rumor Intelligence','Corroboração de rumores e evidências'],
 ['Market Intelligence','Preços, volumes e liquidez'],
 ['On-Chain Intelligence','Atividade de carteiras e contratos'],
 ['Hyperliquid Intelligence','Mercados spot, HyperEVM e HyperCore'],
 ['Institutional & RWA','Ativos tokenizados e eventos corporativos'],
 ['Macro Intelligence','Juros, inflação e indicadores globais'],
 ['Quantitative Strategy','Estratégias e avaliação quantitativa'],
 ['Cross-Chain Intelligence','Liquidez e rotas entre redes'],
 ['Portfolio Management','Exposição e alocação de capital'],
 ['Risk Management','Avaliação independente de propostas'],
 ['Execution','Submissão de operações autorizadas'],
 ['Security & Compliance','Permissões, elegibilidade e contratos'],
 ['Performance Review','Avaliação retrospectiva de decisões'],
];
export const nav = [
 ['Workspace',[['overview','Overview','grid'],['command-center','AI Command Center','spark'],['assistant','AI Assistant','chat']]],
 ['Intelligence',[['deep-research','Deep Research','search'],['market-radar','Market Radar','radar'],['rumor-intelligence','Rumor Intelligence','radio'],['on-chain','On-Chain Analytics','network'],['macro','Macro Intelligence','globe'],['opportunities','Opportunities','target']]],
 ['Markets',[['crypto-markets','Crypto Markets','chart'],['hyperliquid','Hyperliquid Markets','wave'],['tokenized','Tokenized Markets','layers'],['defi','DeFi Markets','network'],['watchlist','Watchlist','star']]],
 ['Investments',[['terminal','Trading Terminal','chart'],['strategies','Strategies','layers'],['paper-trading','Paper Trading','file'],['portfolio','Portfolio','pie'],['autopilot','Autopilot','spark']]],
 ['Finance',[['treasury','Treasury','wallet'],['balance','Unified Balance','layers'],['cross-chain','Cross-Chain','network'],['transactions','Transactions','file']]],
 ['Management',[['agents','AI Agents','spark'],['risk','Risk Center','shield'],['audit','Activity & Audit','file'],['settings','Settings','settings']]],
];
