export type Environment = 'mainnet' | 'testnet';
export type AtomicAmount = { atoms: bigint; decimals: number; asset: string };
export type Evidence = { url: string; publishedAt: string | null; observedAt: string; summary: string };
export type Market = { environment: Environment; venue: 'evm' | 'hypercore' | 'rwa'; chainId?: number; symbol: string };
export type Quote = { market: Market; price: AtomicAmount; observedAt: string; expiresAt: string; source: string };
export interface ChainReader { blockHeight(chainId: number, environment: Environment): Promise<bigint> }
export interface MarketReader { quote(market: Market): Promise<Quote> }
export interface ResearchProvider { research(topic: string, evidence: readonly Evidence[]): Promise<{ thesis: string; sources: Evidence[] }> }
export interface TreasuryReader { balances(environment: Environment, owner: string): Promise<readonly AtomicAmount[]> }
export type Proposal = { id: string; version: string; expiresAt: string; quote: Quote; evidence: Evidence[] };
export interface RiskEngine { evaluate(proposal: Proposal): Promise<{ allowed: boolean; reasons: string[] }> }
export type OperationStatus = 'pending' | 'confirmed' | 'failed' | 'unknown';
export interface ExecutionAdapter { status(environment: Environment, operationId: string): Promise<OperationStatus> }

export type ReadAdapter = {
  network: 'arc' | 'hyperevm' | 'robinhood';
  environment: Environment;
  chainId: number;
  blockHeight(): Promise<bigint>;
  nativeBalance(address: string): Promise<AtomicAmount>;
  tokenBalance(contract: string, address: string): Promise<AtomicAmount>;
};
