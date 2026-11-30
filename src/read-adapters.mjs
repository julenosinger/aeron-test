import {networksFor} from './domain.mjs';

/** @param {ReturnType<typeof import('./rpc-read.mjs').createRpcReader>} reader
 * @param {import('./contracts.js').ReadAdapter['network']} network
 * @param {import('./contracts.js').Environment} environment
 * @returns {import('./contracts.js').ReadAdapter} */
export function createReadAdapter(reader,network,environment) {
 const names={arc:'Arc',hyperevm:'HyperEVM',robinhood:'Robinhood Chain'};
 const chain=networksFor(environment).find(item=>item.name===names[network]);
 if(!chain) throw new RangeError('Unsupported read adapter.');
 const id=chain.id;
 return Object.freeze({
  network,environment,chainId:id,
  blockHeight:()=>reader.blockHeight(id,environment),
  nativeBalance:address=>reader.nativeBalance(id,environment,address),
  tokenBalance:(contract,address)=>reader.tokenBalance(id,environment,contract,address),
 });
}
