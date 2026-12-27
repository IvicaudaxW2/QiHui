// No network, storage or account access. Allow cancellation while searching.
import {judge} from './judge.mjs'
self.onmessage=({data})=>{
 try{self.postMessage({games:judge(data,data.map(g=>g.raw12))})}
 catch(error){self.postMessage({error:error.message})}
}
