import type { RequestHandler } from 'express';

// Bounded sliding window. Never evict a live bucket to admit a new client.
export function createIpLimiter({limit=100,windowMs=60_000,capacity=10_000,now=Date.now}={}):RequestHandler {
  const requests=new Map<string,number[]>();let nextSweep=0;
  return (req,res,next)=>{
    const time=now(),cutoff=time-windowMs,ip=req.ip??'unknown';
    if(time>=nextSweep){for(const [key,times] of requests)if(times[times.length-1]<=cutoff)requests.delete(key);nextSweep=time+windowMs;}
    const times=(requests.get(ip)??[]).filter(t=>t>cutoff);
    if(times.length>=limit||(!requests.has(ip)&&requests.size>=capacity)){
      const retry=Math.max(1,Math.ceil((times.length?times[0]+windowMs-time:nextSweep-time)/1000));
      res.set('Retry-After',String(retry));res.status(429).json({success:false,code:'RATE_LIMITED',error:'Too many requests. Wait before trying again.'});return;
    }
    times.push(time);requests.set(ip,times);next();
  };
}
export const rateLimit=createIpLimiter();
