# AUREON AI · Phase 2.2

**APPROVED FOR ISOLATED DEVELOPMENT**

Baseline `4b1adf4dddbec0037999c564cb77aecea7dcf8c6`, branch `work/aureon-phase-2-read-infrastructure`, clean tree. Node 22.23.5 passed npm ci, build, lint, strict typecheck and all 15 baseline tests. The final branch is `work/aureon-phase-2.2-rpc-integrity`. No merge or application deployment.

## Provider matrix

Measurements are a small development sample taken on 29 November 2026 (São Paulo). Browser CORS means the chain health probe succeeded from the development preview origin. CLI latency includes both chain ID and block height calls, plus executor network overhead. These are three ordered samples per primary, not an SLA or a statistically representative percentile. Browser CORS for balance and contract methods was not tested separately. CLI verified the pinned native read on each primary and the ERC-20 decimals and balance reads on both Arc networks using the public zero address.

| Network | Chain ID | Provider and endpoint | Auth · browser CORS | CLI health samples in ms | Verified live read scope |
| --- | ---: | --- | --- | --- | --- |
| Arc Mainnet | 5042 | Circle · `https://rpc.mainnet.arc.io` | Anonymous · observed, officially open | 8,569 / 10,055 / 10,190 | Chain ID, height, header, native and Arc USDC ERC-20 |
| Arc Testnet | 5042002 | Circle · `https://rpc.testnet.arc.io` | Anonymous · observed | 306 / 4,009 / 11,321 | Chain ID, height, header, native and Arc USDC ERC-20 |
| HyperEVM Mainnet | 999 | Hyperliquid · `https://rpc.hyperliquid.xyz/evm` | Anonymous · observed | 10,469 / 10,592 / 12,131 | Chain ID, height, header and native |
| HyperEVM Testnet | 998 | Hyperliquid · `https://rpc.hyperliquid-testnet.xyz/evm` | Anonymous · observed | 10,758 / 11,742 / 12,920 | Chain ID, height, header and native |
| Robinhood Mainnet | 4663 | Robinhood · `https://rpc.mainnet.chain.robinhood.com` | Anonymous · observed | 314 / 325 / 5,622 | Chain ID, height, header and native |
| Robinhood Testnet | 46630 | Robinhood · `https://rpc.testnet.chain.robinhood.com` | Anonymous · observed | 429 / 436 / 4,923 | Chain ID, height, header and native |
| Arc Mainnet fallback | 5042 | dRPC · `https://rpc.drpc.mainnet.arc.io` | Anonymous in CLI · browser UNVERIFIED | 4,822 (one fallback probe) | Chain ID and height |
| Arc Testnet fallback | 5042002 | dRPC · `https://rpc.drpc.testnet.arc.io` | Anonymous in CLI · browser UNVERIFIED | 5,896 (one fallback probe) | Chain ID and height |

CLI succeeded on 18/18 primary health samples with a 9 s deadline per request. In an independent browser run, health latency ranged from 562 to 2,730 ms. Fallback probes used a simulated primary HTTP 503 ahead of the actual dRPC request. No sustained load test was performed. Public provider rate limits vary and no fixed provider quota was verified. Robinhood officially describes its public endpoints as rate-limited and advises using a provider for production. The public Circle, Hyperliquid and dRPC endpoints are suitable for development and exploratory monitoring. Production availability and quotas remain UNVERIFIED. HyperEVM and Robinhood have no automatic fallback enabled in this phase.

| Authenticated candidate | Documented chain IDs | Endpoint templates |
| --- | --- | --- |
| Alchemy Arc | 5042 / 5042002 | `https://arc-mainnet.g.alchemy.com/v2/{key}` / `https://arc-testnet.g.alchemy.com/v2/{key}` |
| Alchemy HyperEVM | 999 / 998 | `https://hyperliquid-mainnet.g.alchemy.com/v2/{key}` / `https://hyperliquid-testnet.g.alchemy.com/v2/{key}` |
| Alchemy Robinhood | 4663 / 46630 | `https://robinhood-mainnet.g.alchemy.com/v2/{key}` / `https://robinhood-testnet.g.alchemy.com/v2/{key}` |

Alchemy documents JSON-RPC support and API-key authentication for these networks. Method-level compatibility, runtime chain identity, CORS, latency and plan-specific quotas for these authenticated endpoints are UNVERIFIED. They are candidates for a production server-side proxy only. That proxy should resolve endpoints from a server-owned chain/environment allowlist, validate methods and parameters, keep keys in server secrets, and enforce caller quotas. No authenticated RPC configuration or browser credential was added.

Sources: [Arc RPC endpoints](https://docs.arc.io/arc/references/rpc-endpoints), [Arc USDC interface](https://docs.arc.io/arc/references/contract-addresses#usdc), [HyperEVM documentation](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm), [Robinhood developer endpoints](https://docs.robinhood.com/chain/connecting/), [Alchemy Arc](https://www.alchemy.com/docs/reference/arc-api-faq), [Alchemy HyperEVM Mainnet](https://www.alchemy.com/rpc/hyperliquid), [Alchemy HyperEVM Testnet](https://www.alchemy.com/rpc/hyperliquid-testnet).

## Implementation and verification

| Files | Change |
| --- | --- |
| `src/rpc-read.mjs`, `src/rpc-queue.mjs` | Bounded per-provider priority queues, concurrency limits, deduplication, circuit recovery, metrics, rate-limit classification and jittered retry |
| `src/token-registry.mjs`, `src/erc20-abi.mjs` | Verified contract identity, scoped metadata, strict ABI encoding and decoding, decimal mismatch rejection and underlying-asset deduplication |
| `src/domain.mjs`, `src/contracts.d.ts`, `src/read-adapters.mjs` | Immutable registry, capability metadata and environment-bound adapter contracts for Arc, HyperEVM and Robinhood |
| `src/app.mjs`, `src/locale.mjs`, `src/network-status.mjs`, `src/style.css` | Persistent Portuguese/English settings, accessible labels, localized diagnostics, freshness and separate chain/contract capabilities |
| `tests/foundation.test.mjs`, `tests/rpc-read.test.mjs`, `tests/token-integrity.test.mjs`, `tests/network-status.test.mjs` | Deterministic regressions and financial integrity checks |
| `scripts/probe-providers.mjs`, `package.json`, `README.md` | Separate opt-in live diagnostics and operating instructions |

Node 22.23.5 final build, lint, strict typecheck and 27 tests passed. The previous native test now expects pinned block parameters, and the previous rate-limit test expects queued pacing. Test coverage includes both languages on all 27 routes and the 15 cataloged agents. In the browser, refresh preserved language, environment and theme. The English drawer at 320 and 375 px preserved focus, Escape and width. The deterministic UI test proves transitions to Stale with no new RPC request.

The reader validates the chain ID before each operation. Health checks use observed height and local freshness; a health response alone does not certify current consensus head. Financial reads pin the block number, check header timestamp and hash before and after reading, and reject stale, regressing or conflicting observations. Default block-lag tolerance is zero. These checks cannot independently prove that an RPC is honest or that an intermediate response came from the same backend. Limits and circuit metrics are local to the reader instance.

ERC-20 allows only `balanceOf`, `decimals`, `symbol` and `name` on verified contracts. Only the Arc USDC interface is registered. The account balance stays BigInt. Symbol and name decoding is tested with mocks. Arc gas USDC (18) and the ERC-20 interface (6) refer to one underlying asset per environment and are deduplicated when supplied for the same account and snapshot. Disagreeing observations fail closed. HyperCore remains separate. Robinhood instruments require issuer, instrument and eligibility verification before they can be cataloged.

Research Only remains active, Autopilot is disabled and no trading, bridge, signature or submission is exposed. Treasury and Unified Balance still have no real balances. Phase 2.3 can evaluate authenticated providers through the server boundary, take longer reliability samples and validate a separately sourced chain-head reference before connecting balances to user-facing financial pages.
