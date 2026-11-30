/** @typedef {{key:string, priority:number, start:()=>void, timer:ReturnType<typeof setTimeout>}} Job */

/** @param {{global:number,perProvider:number,pending:number,timeout:number}} limits */
export function createRpcQueue(limits) {
 /** @type {Job[]} */
 const queue=[];
 /** @type {Map<string,number>} */
 const active=new Map();
 let running=0;

 function drain() {
  while(running<limits.global) {
   const index=queue.findIndex(job=>(active.get(job.key)??0)<limits.perProvider);
   if(index<0) return;
   const [job]=queue.splice(index,1);
   clearTimeout(job.timer);
   running++;
   active.set(job.key,(active.get(job.key)??0)+1);
   job.start();
  }
 }

 /** @template T @param {string} key @param {number} priority @param {()=>Promise<T>} run */
 function schedule(key,priority,run) {
  if(queue.filter(job=>job.key===key).length>=limits.pending) {
   return Promise.reject(new Error('queue-overflow'));
  }
  return new Promise((resolve,reject)=>{
   /** @type {Job} */
   const job={
    key,priority,
    start() {
     void Promise.resolve().then(run).then(resolve,reject).finally(()=>{
      running--;
      const count=(active.get(key)??1)-1;
      if(count) active.set(key,count);
      else active.delete(key);
      drain();
     });
    },
    timer:setTimeout(()=>{
     const index=queue.indexOf(job);
     if(index>=0) queue.splice(index,1);
     reject(new Error('queue-timeout'));
    },limits.timeout),
   };
   const index=queue.findIndex(waiting=>waiting.priority<priority);
   queue.splice(index<0?queue.length:index,0,job);
   drain();
  });
 }
 return {schedule};
}
