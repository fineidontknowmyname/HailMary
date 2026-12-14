// Shared, immutable aggregate cache. Never use this for private learner/account data.
export class AggregateCache<T> {
  private entries=new Map<string,{value:T;expires:number}>();
  private pending=new Map<string,Promise<T>>();
  private counts={hits:0,misses:0,coalesced:0,rejected:0};
  constructor(private capacity=128,private ttlMs=15*60_000,private maxPending=8,private now=Date.now){}
  async get(key:string,load:()=>Promise<T>):Promise<T> {
    const result=this.entries.get(key);
    if(result&&result.expires>this.now()){
      this.entries.delete(key);this.entries.set(key,result);this.counts.hits++;return result.value;
    }
    this.entries.delete(key);
    const existing=this.pending.get(key);if(existing){this.counts.coalesced++;return existing;}
    if(this.pending.size>=this.maxPending){this.counts.rejected++;throw new AggregateBusyError();}
    this.counts.misses++;
    const promise=Promise.resolve().then(load).then(value=>{
      for(const [k,entry] of this.entries)if(entry.expires<=this.now())this.entries.delete(k);
      if(this.entries.size>=this.capacity)this.entries.delete(this.entries.keys().next().value!);
      this.entries.set(key,{value,expires:this.now()+this.ttlMs});return value;
    }).finally(()=>this.pending.delete(key));
    this.pending.set(key,promise);return promise;
  }
  stats(){return {...this.counts,entries:this.entries.size,inFlight:this.pending.size};}
}
export class AggregateBusyError extends Error {constructor(){super('Market aggregate capacity reached');}}
