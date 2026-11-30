import {registry} from '../src/domain.mjs';
import {createRpcReader} from '../src/rpc-read.mjs';

const reader = createRpcReader({timeoutMs:5000,retries:0});
const rows = await Promise.all(registry.map(async chain => {
 const result = await reader.status(chain.id,chain.environment);
 return {
  network:chain.name,environment:chain.environment,chainId:chain.id,
  status:result.height===null?'UNVERIFIED':result.status,
  provider:result.provider,block:result.height?.toString() ?? '—',
  latencyMs:result.latencyMs ?? '—',errors:result.failures.map(failure=>failure.provider+': '+failure.code).join(', '),
 };
}));
console.table(rows);
if (rows.some(row=>row.status==='UNVERIFIED')) process.exitCode=1;
