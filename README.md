# AUREON AI

Terminal de inteligência financeira em modo Research Only. A demonstração do Overview pode ser ativada explicitamente. Em Settings ou On-Chain Analytics, use **Verificar redes** para consultar a altura de bloco do ambiente selecionado.

## Arquitetura

| Arquivo | Responsabilidade |
| --- | --- |
| `src/app.mjs` | Interface, navegação, estado local e preferências |
| `src/domain.mjs` | Registro separado por rede, catálogo de agentes e rotas |
| `src/contracts.d.ts` | Contratos para blockchain, dados de mercado, pesquisa, tesouraria, risco e execução |
| `src/demo.mjs` | Dados ilustrativos do painel |
| `src/icons.mjs` e `src/style.css` | Ícones e design system responsivo |
| `scripts/build.mjs` e `src/index.html` | Entradas para rotas diretas na hospedagem estática |
| `tests/foundation.test.mjs` | Isolamento de configuração, rotas e verificação básica de segurança |
| `vercel.json` e `wrangler.jsonc` | Configuração de hospedagem |

A aplicação é estática e modular, com verificações TypeScript estritas no domínio e nos contratos. Nenhum segredo é solicitado ou armazenado. Tema, ambiente, watchlist e escolhas de provedor são preferências do navegador.

## Redes prioritárias

- [Arc](https://docs.arc.io/arc/references/connect-to-arc) · 5042 e 5042002. Gas nativo em USDC com 18 casas. O contrato futuro de saldo deve distinguir essa unidade do USDC ERC-20 de 6 casas.
- [HyperEVM](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm) · 999 e 998. Gas em HYPE. HyperCore terá adaptador próprio.
- [Robinhood Chain](https://docs.robinhood.com/chain/add-network-to-wallet/) · 4663 e 46630. Gas em ETH. O catálogo tokenizado depende de fontes, contratos e elegibilidade verificados.

Os parâmetros e a interface ERC-20 de USDC em Arc foram conferidos na documentação oficial. A leitura de saldo nativo está disponível no módulo RPC mediante endereço explícito. A interface não solicita endereços. A leitura ERC-20 pelo módulo é restrita ao USDC documentado de Arc, com verificação de decimais e cabeçalho de bloco. Em Settings, escolha Português ou English.

## Verificação

Com Node.js 22, execute `npm ci`, `npm run build`, `npm run typecheck`, `npm run lint` e `npm test`. O build gera as entradas estáticas para recarregar qualquer seção. A suíte determinística verifica as 27 rotas, preferências, isolamento de redes, validação JSON-RPC, timeout, fallback, concorrência, cache, limites, circuit breaker e precisão atômica. Execute `npm run test:rpc:live` separadamente para verificar os endpoints reais. O diagnóstico sai com código 1 se algum endpoint ficar sem verificação. Consulte o [relatório da Fase 2.2](docs/phase-2.2-rpc-integrity.md) e execute `npm run test:rpc:providers` para medir amostras dos primários e testar saldos de um endereço público de diagnóstico.

## Limitações e próxima fase

Os valores de patrimônio, a alocação e as pautas de exemplo são demonstrativos. Cotações, carteiras, Circle, GPT, Claude, execução, pesquisa em segundo plano e auditoria persistente dependem de serviços futuros. Negociação e Autopilot permanecem desativados.

As leituras usam RPCs públicos via navegador. Latência, disponibilidade e política de CORS podem variar. Cada card mostra o resultado e o horário da última verificação manual. A próxima fase pode validar a confiabilidade dos endpoints e ampliar o catálogo somente com redes e provedores documentados.

## Deploy pelo GitHub

Importe `julenosinger/aeron-test` e selecione a branch `main`.

| Configuração | Vercel | Cloudflare Pages |
| --- | --- | --- |
| Tipo de projeto | Other, detectado pelo `vercel.json` | Pages, sem preset de framework |
| Raiz | Repositório | Repositório |
| Build | `npm run build` | `npm run build` |
| Saída | `dist` | `dist` |
| Node | 22.x | 22, indicado em `.node-version` |

O build publica apenas arquivos estáticos, com um HTML por rota e sem variáveis de ambiente. A publicação nesses provedores usa as permissões do projeto configurado em cada conta.
