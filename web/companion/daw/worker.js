// SPDX-License-Identifier: GPL-3.0-only
import {buildExport} from './render.js?v=loop2';
self.onmessage=async({data})=>{
 try{
  let last=-1;
  const result=await buildExport(data,(value,label)=>{
   const percent=Math.floor(value*100);
   if(percent!==last){last=percent;self.postMessage({percent,label});}
  });
  self.postMessage(result);
 }catch(e){self.postMessage({error:e.message});}
};
