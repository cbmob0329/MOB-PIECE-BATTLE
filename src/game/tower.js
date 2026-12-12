import {grantTowerMatchFigures} from './tower-figure-rewards.js';
import {release,initializeInitialRelease} from './initial-release.js';
import {deckSlotCount} from './deck-slots.js';
import {masterDeckLocked,MASTER_DECK_LOCK_MESSAGE} from './master-deck-lock.js';
import starterV2 from '../data/oct10-starter-v2.json' with {type:'json'};
import {towerVersion,towerStarters,towerMix,grassTower,towerEnemy} from '../data/tower.js';
import {validateSoulDeck} from './soul-battle.js';
import {prepareTowerRewards,applyTowerOpponentRewards} from './tower-rewards.js';
export function towerState(profile){const p=profile.towerProgress||{};return {...p,version:towerVersion,cleared:[...new Set((p.cleared||[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=5))],starterGranted:p.starterGranted===true,starterVersion:p.starterVersion||0,active:p.active||null,last:p.last||null};}
export function prepareTowerStartup(profile){const next=structuredClone(profile);initializeInitialRelease(next);return next;}
export function towerDeckOptions(profile){
 const saved=Array.from({length:deckSlotCount(profile)},(_,i)=>({key:'slot:'+i,name:'DECK '+(i+1),deck:profile.soulDecks?.[i]||[],slot:i}));
 const templates=release.starters.map(s=>({key:'starter:'+s.id,name:s.name,deck:s.deck,slot:2}));
 return [...saved,...templates].map(o=>({...o,check:validateSoulDeck(o.deck,profile.owned,{profile,slot:o.slot})}));
}
// A tower lineup reserves physical copies by exact figure ID. Normal deck presets are independent.
export function towerLineupUsage(decks,owned){
 const groups=new Map(),slots=decks.length;
 decks.forEach((d,i)=>{
  for(const id of d?.ids??d?.deck??[]){
   const g=groups.get(id)??{id,needed:0,owned:owned?.[id]||0,byDeck:Array(slots).fill(0)};
   g.byDeck[i]++;g.needed++;groups.set(id,g);
  }
 });
 return [...groups.values()];
}
export function towerLineupShortages(decks,owned){
 return towerLineupUsage(decks,owned).filter(g=>g.needed>g.owned)
  .map(({id,needed,owned})=>({id,needed,owned}));
}
export function towerMasterDeckOptions(profile){return towerDeckOptions(profile).filter(o=>o.key.startsWith('slot:'));}
export function towerMasterDecks(profile,keys){
 const options=towerMasterDeckOptions(profile);
 if(!Array.isArray(keys)||keys.length!==3||new Set(keys).size!==3)throw Error('保存した45体のデッキを3枠選んでください');
 const selected=keys.map(key=>{const o=options.find(o=>o.key===key);if(!o?.check.valid)throw Error('保存した45体のデッキを3枠選んでください');return {key,name:o.name,ids:[...o.deck]};});
 allocateTowerCopies(profile,selected);
 return selected;
}
function allocateTowerCopies(profile,decks){
 if(towerLineupShortages(decks,profile.owned).length)throw Error('3デッキの合計で所持数を超えています。同じフィギュアを使うには、その数だけ所持している必要があります。');
 const used=new Map();
 for(const d of decks){
  d.collectionLevels={};
  for(const id of d.ids){
   const i=used.get(id)||0; used.set(id,i+1);
   (d.collectionLevels[id]??=[]).push(profile.figurePlus?.[id]?.[i]??0);
  }
 }
}
// Old in-progress runs also can't resume with one physical figure in multiple decks.
export function masterDeckLevels(profile,decks,index){
 const d=decks[index];
 if(Array.isArray(decks)&&decks.every(x=>x.collectionLevels&&typeof x.collectionLevels==='object'))return structuredClone(d.collectionLevels);
 const copy=structuredClone(decks);allocateTowerCopies(profile,copy);return copy[index].collectionLevels;
}
export function prepareTowerThirdDeck(profile){if(masterDeckLocked(profile))throw Error(MASTER_DECK_LOCK_MESSAGE);const next=structuredClone(profile);const slot=[2,3,4].find(i=>!next.soulDecks?.[i]?.length);if(slot===undefined)throw Error('空き枠がありません。既存のデッキ、または組み替えCを選べます。');next.soulDecks??=[];const check=validateSoulDeck(towerMix.deck,next.owned,{profile:next,slot});if(!check.valid)throw Error(check.errors[0]||'カードが不足しています');next.soulDecks[slot]=[...towerMix.deck];next.soulDeckSlot=slot;return next;}
export function prepareTowerStart(profile,floor,keys,assignment){
 const next=structuredClone(profile),t=towerState(next);next.towerProgress=t;if(t.active)throw Error('進行中の対戦を再開してください');
 const spec=grassTower.floors.find(f=>f.id===floor);if(!spec||floor>1&&!t.cleared.includes(floor-1))throw Error('前の階をクリアしてください');
 const wanted=floor===5?3:1;if(keys.length!==wanted||new Set(keys).size!==wanted)throw Error('使用するデッキを選んでください');
 const options=towerDeckOptions(next),decks=floor===5?towerMasterDecks(next,keys):keys.map(k=>{const o=options.find(o=>o.key===k);if(!o?.check.valid)throw Error('選んだデッキを45枚の合法な編成にしてください');return {key:k,name:o.name,ids:[...o.deck]};});
 const order=floor===5?assignment:[0,0,0];if(!Array.isArray(order)||order.length!==(floor===5?5:3)||order.some(n=>!Number.isInteger(n)||n<0||n>=wanted))throw Error('全試合にデッキを割り当ててください');
 if(floor===5&&[0,1,2].some(i=>order.filter(n=>n===i).length>2))throw Error('同じデッキは2回までです');
 t.active={id:globalThis.crypto.randomUUID(),floor,rank:spec.rank,opponent:spec.opponent,need:floor===5?3:2,decks,assignment:[...order],results:[],enemy:towerEnemy(floor)};t.last=null;return next;
}
export function towerMatchRequest(profile){const a=towerState(profile).active;if(!a)throw Error('進行中の対戦がありません');const index=a.results.length,wins=a.results.filter(Boolean).length,losses=index-wins;if(wins>=a.need||losses>=a.need)throw Error('この連戦は終了しています');return {mode:'tower',towerId:'grass',floor:a.floor,title:grassTower.name+' '+a.floor+'F · MATCH '+(index+1),opponentName:a.opponent,playerDeck:[...a.decks[a.assignment[index]].ids],...(a.floor===5?{playerCollectionLevels:masterDeckLevels(profile,a.decks,a.assignment[index])}:{}),enemy:structuredClone(a.enemy),towerToken:a.id+':'+index,seriesLabel:a.floor+'F · MATCH '+(index+1)+' / '+a.assignment.length+' · '+wins+' − '+losses,returnLabel:'塔のスコアへ →'};}
export function prepareTowerResult(profile,token,won){
 const next=prepareTowerRewards(profile).next,t=towerState(next);next.towerProgress=t;const a=t.active;if(!a||token!==a.id+':'+a.results.length)throw Error('この試合の結果は記録済みです');
 a.results.push(won===true);const wins=a.results.filter(Boolean).length,losses=a.results.length-wins,finished=wins>=a.need||losses>=a.need;const figureRewards=grantTowerMatchFigures(next,a,{won,victory:wins>=a.need});let reward=figureRewards.length?{coins:0,diamonds:0,figures:figureRewards}:null;
 if(finished){const cleared=wins>=a.need,first=cleared&&!t.cleared.includes(a.floor);if(first){t.cleared.push(a.floor);reward={coins:0,diamonds:0,...applyTowerOpponentRewards(next),figures:figureRewards};}t.last={floor:a.floor,won:cleared,wins,losses,reward,unlockedBanners:false};t.active=null;}
 return {next,reward,finished,message:(finished?(wins>=a.need?'FLOOR CLEAR!':'また挑戦しよう。ペナルティはありません。'):'MATCH FINISHED')+' · '+wins+' − '+losses};
}
export function prepareTowerAbandon(profile){const next=structuredClone(profile);next.towerProgress=towerState(next);next.towerProgress.active=null;return next;}
