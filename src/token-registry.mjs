import {registry} from './domain.mjs';

/** @typedef {import('./domain.mjs').Environment} Environment */
/** @typedef {{chainId:number,environment:Environment,assetId:string,contract:string|null,representation:'native'|'erc20',decimals:number,underlyingAssetId:string,verificationSource:string,symbol:string}} Token */

/** @type {readonly Readonly<Token>[]} */
export const tokens=Object.freeze(registry.flatMap(chain=>{
 const underlyingAssetId=chain.environment+':'+chain.id+':'+chain.gas.toLowerCase();
 /** @type {Token} */
 const native={chainId:chain.id,environment:chain.environment,assetId:underlyingAssetId+':native',
  contract:null,representation:'native',decimals:chain.decimals,underlyingAssetId,
  verificationSource:chain.docs,symbol:chain.gas};
 if(!chain.usdc) return [Object.freeze(native)];
 const usdc=chain.usdc;
 /** @type {Token} */
 const erc20={...native,assetId:underlyingAssetId+':erc20',contract:usdc.address,representation:'erc20',
  decimals:usdc.decimals,verificationSource:usdc.source,symbol:usdc.symbol};
 return [Object.freeze(native),Object.freeze(erc20)];
}));

/** @param {unknown} address */
export function evmAddress(address) {
 if(typeof address!=='string'||!/^0x[0-9a-f]{40}$/i.test(address)) throw new TypeError('Invalid EVM address.');
 return address.toLowerCase();
}

/** @param {number} chainId @param {Environment} environment @param {string} address */
export function verifiedContract(chainId,environment,address) {
 const contract=evmAddress(address);
 const token=tokens.find(item=>item.chainId===chainId&&item.environment===environment&&item.contract===contract);
 if(!token) throw new RangeError('Unverified token contract for this chain and environment.');
 return token;
}

/** Deduplicate observations for one account and one snapshot.
 * @param {readonly {token:Readonly<Token>,atoms:bigint}[]} observations */

export function uniqueUnderlyingBalances(observations) {
 /** @type {Map<string,{token:Readonly<Token>,atoms:bigint}>} */
 const selected=new Map();
 for(const observation of observations) {
  const {token,atoms}=observation;
  if(!tokens.includes(token)||typeof atoms!=='bigint'||atoms<0n) throw new TypeError('Invalid balance observation.');
  const previous=selected.get(token.underlyingAssetId);
  if(!previous) {
   selected.set(token.underlyingAssetId,observation);
   continue;
  }
  const native=token.representation==='native'?observation:previous;
  const other=native===observation?previous:observation;
  const factor=10n**BigInt(native.token.decimals-other.token.decimals);
  if(native.atoms/factor!==other.atoms) throw new RangeError('Conflicting underlying balance observations.');
  // The native Arc view retains precision that the ERC-20 interface truncates.
  selected.set(token.underlyingAssetId,native);
 }
 return [...selected.values()];
}
