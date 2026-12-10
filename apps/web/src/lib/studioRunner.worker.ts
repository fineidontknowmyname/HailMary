import { runStudioCode } from './studioRunner';

self.addEventListener('message',(event: MessageEvent<unknown>)=>{
  if (typeof event.data === 'string') self.postMessage(runStudioCode(event.data));
});
