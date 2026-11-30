# AUREON AI

Fase 1 do terminal de inteligência financeira. Abra o Overview para explorar a demonstração e use Settings para consultar os parâmetros de rede. O modo inicial é Research Only.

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

Os parâmetros foram comparados com documentação oficial. A verificação operacional do RPC, de contratos, de saldos e de provedores pertence às integrações posteriores.

## Verificação

Com Node.js 22, execute `npm ci`, `npm run build`, `npm run typecheck`, `npm run lint` e `npm test`. O build gera as entradas estáticas para recarregar qualquer seção. Os testes verificam a separação das redes, a renderização das 27 rotas e a ausência de chamadas de assinatura ou submissão no frontend.

## Limitações e próxima fase

Os valores de patrimônio, a alocação e as pautas de exemplo são demonstrativos. Cotações, carteiras, Circle, GPT, Claude, execução, pesquisa em segundo plano e auditoria persistente dependem de serviços futuros. Negociação e Autopilot permanecem desativados.

A Fase 2 implementa leituras RPC e verificação de chain ID, com limites de consulta, fallback, monitoramento de disponibilidade e expansão do registro para redes complementares. Leituras públicas devem ser tratadas como indisponíveis ou desatualizadas quando não houver resposta recente e válida.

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
