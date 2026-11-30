import {registry} from '../src/domain.mjs';
import {createRpcReader} from '../src/rpc-read.mjs';

const account='0x'+'0'.repeat(40);
const samples=3;
const timeoutMs=9000;
const rows=await Promise.all(registry.map(async chain=>{
 const overrides={timeoutMs,retries:0,ttlMs:0};
 const reader=createRpcReader(overrides);
 const primaries=[], fallbacks=[];
 const failures=new Set();
 for(let i=0;i<samples;i++){
  const result=await reader.status(chain.id,chain.environment,{refresh:true});
  if(result.height!==null){
   (result.provider===chain.rpcProvider?primaries:fallbacks).push(result.latencyMs);
  }
  for(const failure of result.failures) failures.add(failure.provider+':'+failure.code);
 }
 const result={chain:chain.id,primary:chain.rpcProvider,successes:primaries.length,primaryMs:primaries.sort((a,b)=>a-b),
  fallbackMs:fallbacks.sort((a,b)=>a-b),failures:[...failures],native:'UNVERIFIED',erc20:chain.usdc?'UNVERIFIED':'NOT ENABLED'};
 try {await reader.nativeBalance(chain.id,chain.environment,account); result.native='VERIFIED';}
 catch(error){result.nativeError=error.message;}
 if(chain.usdc){
  try {await reader.tokenBalance(chain.id,chain.environment,chain.usdc.address,account);result.erc20='VERIFIED';}
  catch(error){result.erc20Error=error.message;}
 }
 return result;
}));
console.log(JSON.stringify(rows,null,2));
if(rows.some(row=>row.successes===0||row.native==='UNVERIFIED'||row.erc20==='UNVERIFIED')) process.exitCode=1;
