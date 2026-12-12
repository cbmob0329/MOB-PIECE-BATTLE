import {publicAsset} from '../data/public-assets.js';
const layerNames=['back','middle','lower','front'];
const layerPath=name=>publicAsset(`assets/towers/layers/tower-atrium-${name}.webp`);
export function towerAtrium(){
 return layerNames.map(name=>`<div class="tower-atrium tower-atrium-${name}" aria-hidden="true"><img src="${layerPath(name)}" alt="" decoding="async" draggable="false"></div>`).join('');
}
// Detached or failed layers never remove the existing scene. There are no profile writes.
export function activateTowerAtrium(){
 if(typeof document==='undefined')return;
 queueMicrotask(async()=>{
  const scene=document.querySelector('.tower-expedition .tower-world');
  if(!scene)return;
  const images=Array.from(scene.querySelectorAll('.tower-atrium img'));
  if(images.length!==layerNames.length)return;
  try{
   await Promise.all(images.map(img=>img.decode()));
   if(scene.isConnected&&images.every(img=>img.naturalWidth))scene.classList.add('atrium-ready');
  }catch{}
 });
}
