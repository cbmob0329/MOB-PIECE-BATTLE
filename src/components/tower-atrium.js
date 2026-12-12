import {publicAsset} from '../data/public-assets.js';
const layerNames=['back','middle','lower','front'];
export const towerLayerPath=name=>publicAsset(`assets/towers/layers/tower-atrium-${name}.webp`);
export function towerAtrium(){
 return layerNames.map(name=>`<div class="tower-atrium tower-atrium-${name}" aria-hidden="true"><img src="${towerLayerPath(name)}" alt="" decoding="async" draggable="false"></div>`).join('');
}
// Detached or failed layers never remove the illustrated landscape fallback. There are no profile writes.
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

export function towerPortal(kicker='冒険を進める'){
 return `<button class="tower-entry piece-tower-portal" data-go="tower"><div class="piece-portal-illustration" aria-hidden="true">${towerAtrium()}</div><div class="piece-portal-copy"><small>${kicker}</small><strong>モブタワーマスターへの道</strong></div><span class="piece-portal-arrow" aria-hidden="true">↗</span></button>`;
}
