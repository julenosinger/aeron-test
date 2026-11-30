# AUREON AI · Fase 2.0/2.1

**APPROVED FOR ISOLATED DEVELOPMENT**

Branch `work/aureon-phase-2-read-infrastructure` a partir de `main`, HEAD inicial `ce1150fc3e37ed02b110640540f0dd7c7328e7c6`. A árvore inicial estava limpa. Em Node.js 22.23.5, instalação, build, typecheck, lint e os três testes do baseline passaram. A aplicação era estática, em JavaScript ES Modules, com TypeScript para análise estática e ESLint. Não há novas dependências.

## Arquivos e arquitetura

| Arquivo | Mudança |
| --- | --- |
| `src/domain.mjs` | Provedores, fallback documentado de Arc separado por ambiente, capacidades e metadados USDC ERC-20 de Arc |
| `src/rpc-read.mjs` | Leitura com lista fechada de métodos, validação de rede e envelopes, cache de status, deduplicação, timeout e circuit breaker |
| `src/network-status.mjs` | Cards e estados da última consulta em cada ambiente |
| `src/preferences.mjs` | Preferências compatíveis com as chaves anteriores e fallback em memória |
| `src/app.mjs` e `src/style.css` | Integração em Settings e On-Chain Analytics, estados acessíveis do drawer e demonstração sob opção explícita |
| `src/demo.mjs`, `src/icons.mjs` e `package.json` | Typecheck estrito de todos os módulos do frontend |
| `tests/foundation.test.mjs`, `tests/preferences.test.mjs` e `tests/rpc-read.test.mjs` | Cobertura de regressão e RPC com respostas simuladas |
| `scripts/check-rpc.mjs` | Diagnóstico RPC ao vivo, separado da suíte determinística |
| `README.md` e este relatório | Operação e verificação da fase |

O motor confirma `eth_chainId` antes de cada leitura de altura ou saldo. A configuração padrão usa timeout de 4 s por chamada, um retry transitório com backoff de 250 ms, até oito requisições por segundo por provedor e por instância, cache de status de 15 s, e pausa de 30 s após duas falhas consecutivas ou uma divergência de Chain ID. A primeira consulta após a pausa valida novamente a rede. Uma verificação manual solicita uma atualização, respeitando os limites e o circuito. Não há polling. Uma leitura de saldo exige endereço explícito e preserva os átomos como BigInt.

Arc usa USDC nativo com 18 casas. A interface ERC-20 documentada para Arc usa 6 casas e representa o mesmo saldo subjacente. A interface ERC-20 tem metadados no registro, sem implementação de leitura nesta fase. HYPE e ETH nativos usam 18 casas. Não há solicitações de assinatura, chaves privadas, submissões ou operações financeiras executáveis. Research Only e Autopilot desativado foram preservados.

## Evidência de RPC ao vivo

O navegador confirmou `eth_chainId` e `eth_blockNumber` pelo endpoint primário nas seis redes. Alturas observadas em 29/11/2026, horário de Brasília. São amostras da verificação, não alturas atuais.

| Rede | Ambiente | Chain ID | Altura observada | Estado |
| --- | --- | ---: | ---: | --- |
| Arc | Mainnet | 5042 | 33.841.022 | Connected |
| HyperEVM | Mainnet | 999 | 52.604.991 | Connected |
| Robinhood Chain | Mainnet | 4663 | 126.140.028 | Connected |
| Arc | Testnet | 5042002 | 74.803.631 | Connected |
| HyperEVM | Testnet | 998 | 70.961.335 | Connected |
| Robinhood Chain | Testnet | 46630 | 159.292.617 | Connected |

Na CLI, uma execução paralela de 5 s por chamada confirmou as duas Robinhood e Arc Testnet por dRPC. Arc Mainnet e as duas HyperEVM ficaram sem confirmação nessa execução. Uma execução sequencial de 8 s por chamada confirmou cinco redes, com timeout em HyperEVM Testnet. Os dois resultados da CLI indicam variação de transporte e latência. O navegador confirmou as seis em uma rodada independente. Nenhuma leitura de saldo ao vivo foi necessária para essa verificação.

Fontes oficiais do registro e das unidades: [Arc](https://docs.arc.io/arc/references/connect-to-arc), [RPCs Arc](https://docs.arc.io/arc/references/rpc-endpoints), [USDC em Arc](https://docs.arc.io/arc/references/contract-addresses#usdc), [HyperEVM](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm), [explorer HyperEVM Mainnet](https://hyperliquid.gitbook.io/hyperliquid-docs/onboarding/how-to-use-the-hyperevm) e [Robinhood Chain](https://docs.robinhood.com/chain/add-network-to-wallet/). HyperEVM Testnet continua sem explorer no registro.

## Regressão e continuidade

- A suíte cobre as 27 rotas e os 15 agentes. A verificação no navegador cobriu links diretos, refresh em Settings e On-Chain Analytics, tema, ambiente, sidebar e opção persistente de demonstração.
- A verificação responsiva em 320 e 375 px cobriu ausência de rolagem horizontal em Settings e Overview, abertura pelo botão, transferência e ciclo de foco, fechamento com Escape e retorno de foco.
- Os limites são locais a cada instância. RPCs públicos podem ficar indisponíveis ou recusar CORS. A verificação confirma a resposta do provedor e o Chain ID esperado. Ela não prova independentemente que o provedor está na ponta da rede. Alturas regressivas são descartadas e uma sessão longa pode precisar de atualização manual.
- Próxima etapa recomendada: medir disponibilidade por provedor e ambiente, documentar alternativas para HyperEVM e Robinhood e avaliar limites compartilhados antes de conectar saldos reais à tesouraria.
