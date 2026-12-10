import assert from 'node:assert/strict';
import {campaignTowers,campaignEnemy,campaignAllowed,campaignOpponentCount} from '../src/data/tower-campaign.js';
import {campaignTactics,amelonPartners,musicLeaderIds} from '../src/data/tower-curriculum.js';
import * as g from '../src/game/soul-battle.js';
import {release,prepareInitialChoice} from '../src/game/initial-release.js';
import {prepareTowerStartup} from '../src/game/tower.js';
import {prepareCampaignStart,campaignMatchRequest,prepareCampaignResult} from '../src/game/tower-campaign.js';
import {cpuActionAllowed,recordCpuAction} from '../src/game/free-enemy-ai.js';
const tower=id=>campaignTowers.find(t=>t.id===id);
const at=(id,f,s=0)=>campaignEnemy(tower(id),f,s);
const rarity=(x,cls)=>x.deck.filter(id=>g.soulById.get(id).soulClass===cls);
const average=x=>x.deck.reduce((tot,id)=>{const f=g.soulById.get(id);return tot+f.atk+f.def;},0)/x.deck.length;
const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
let catalogue=0;
for(const t of campaignTowers)for(let f=1;f<=5;f++)for(let n=0;n<campaignOpponentCount(t,f);n++){
 const enemy=campaignEnemy(t,f,n);assert(g.validateSoulDeck(enemy.deck).valid,enemy.id);
 assert(enemy.deck.every(id=>campaignAllowed(g.soulById.get(id),t,f)),enemy.id);catalogue++;
}
assert.equal(catalogue,239);
const normal=at('grass',3,0),lesson=at('grass',3,1);
assert.equal(lesson.strategy.fusionLimit,0);
assert.equal(lesson.strategy.reactionTotalLimit,1);
assert.equal(lesson.strategy.skillLimit,0);
assert.equal(normal.strategy.reactionTotalLimit,undefined);
const route=prepareInitialChoice(prepareTowerStartup({coins:0,diamonds:0,owned:{},soulDecks:[],soulDeckSlot:0,towerProgress:{cleared:[1,2]}}),'mb-grass');
const desk=prepareCampaignStart(route,3,['slot:0'],null,1),request=campaignMatchRequest(desk);
assert.equal(request.mode,'tower');assert.equal(request.enemy.strategy.lesson,'reaction-timing');assert.equal(request.playerDeck.length,45);
assert.deepEqual(prepareCampaignResult(desk,request.towerToken,true).next.towerCampaign.regions.grass.defeated[3],[1]);
assert.equal(prepareCampaignResult(desk,request.towerToken,false).next.towerCampaign.regions.grass.defeated[3],undefined);

for(let i=0;i<3;i++){
 const e=at('grass',4,i),expected=campaignTactics('grass',4,i).reserve;
 assert.deepEqual(rarity(e,'middle'),expected);assert.equal(e.rank,'E');
}
const magma=[1,2,3,4].map(f=>average(at('magma',f)));
assert(magma.every((v,i)=>i===0||v>magma[i-1]));assert(magma[0]/average(at('neon',5))<1.10);assert.equal(at('magma',5).strategy.fusionLimit,4);
const music=Array.from({length:4},(_,f)=>Array.from({length:3},(_,i)=>at('music',f+1,i))).flat();
assert.deepEqual(music.map(x=>x.strategy.focusIds[0]),musicLeaderIds);
assert.equal(new Set(music.map(x=>[...x.deck].sort().join())).size,12,'each has a different composition, not just shuffled order');
assert.equal(new Set(music.map(x=>x.strategy.skill)).size,4);
const boss=at('mob',5),plain=at('mob',4);
assert(boss.deck.includes('NS2_055')&&amelonPartners.every(id=>boss.deck.includes(id)));
assert(boss.strategy.prioritySpecialFusion&&!plain.strategy.prioritySpecialFusion);
assert.equal(boss.strategy.atk,1);assert.equal(boss.strategy.def,1);assert.equal(g.soulById.get('NS2_055').atk,315);
const sandboxState={turn:2,cpuStrategy:lesson.strategy};
assert.equal(cpuActionAllowed(sandboxState,'reaction'),true);
assert.equal(cpuActionAllowed(sandboxState,'skill'),false);
recordCpuAction(sandboxState,'reaction');sandboxState.turn=5;
assert.equal(cpuActionAllowed(sandboxState,'reaction'),false);
const vanilla={turn:2,cpuStrategy:{skillEvery:2,skillLimit:1}};
assert.equal(cpuActionAllowed(vanilla,'reaction'),false);vanilla.turn=3;
assert.equal(cpuActionAllowed(vanilla,'reaction'),true);recordCpuAction(vanilla,'reaction');assert.equal(cpuActionAllowed(vanilla,'skill'),false);

function play(player,enemy,seed,{strong=false}={}){
 const s=g.createSoulBattle([player,enemy.deck],undefined,{random:seeded(seed)});
 s.cpuStrategy=enemy.strategy;s.cpuThemeTags=enemy.themeTagIds;
 const specials=[];let seen=0;
 const resolve=()=>{for(let i=0;i<25&&s.pending;i++){if(s.pending.side===0)g.cpuRespond(s);else g.passReaction(s,0);}for(let i=0;i<5&&g.evolutionOptions(s).event;i++){const o=g.evolutionOptions(s);g.resolveEvolution(s,o.event.side,null);}};
 for(let step=0;step<1200&&s.winner===null;step++){
  resolve();if(s.winner!==null)break;
  if(s.active===1){
   if(s.phase==='main'){g.cpuMain(s);resolve();for(let i=0;strong&&i<7&&g.cpuSkill(s);i++)resolve();if(s.winner===null){if(g.canBeginBattle(s,1))g.beginBattle(s,1);else g.endTurn(s,1);}}
   else g.cpuAttack(s);
  }else if(s.phase==='main'){
   const a=s.players[0];
   while(a.field.includes(null)&&a.hand.some((_,i)=>g.canSummonHand(s,0,i)))g.summon(s,0,a.hand.findIndex((_,i)=>g.canSummonHand(s,0,i)),a.field.indexOf(null));
   const options=[];for(const uids of g.fusionPairs(s,0))for(const r of g.fusionOptions(s,0,uids)){const f=g.soulById.get(r.target);options.push({uids,r,score:f.atk+f.def+(r.resonance?0:100)});}
   options.sort((a,b)=>b.score-a.score);
   if(options[0]){g.fuse(s,0,options[0].uids,options[0].r.id);resolve();}
   if(s.winner===null){if(g.canBeginBattle(s,0))g.beginBattle(s,0);else g.endTurn(s,0);}
  }else{
   let pair;for(const a of s.players[0].field.filter(Boolean))for(const d of s.players[1].field.filter(Boolean))if(!pair&&g.canAttack(s,0,a,d))pair=[a,d];
   if(pair)g.attack(s,0,pair[0].uid,pair[1].uid);else g.endTurn(s,0);
  }
  for(const event of s.events||[])if(event.seq>seen&&event.type==='fusion'&&event.side===1&&event.id==='NS2_055')specials.push({special:event.special,materialIds:event.materialIds});
  seen=s.eventSerial||0;
 }
 assert.notEqual(s.winner,null,enemy.id+' never resolved');
 return {winner:s.winner,turn:s.turn,lessonReactions:s.cpuLessonReactions||0,specials};
}
const sample=(decks,e,count,options)=>decks.flatMap(deck=>Array.from({length:count},(_,seed)=>play(deck,e,seed+1,options)));
const starters=release.starters.map(x=>x.deck),teaching=sample(starters,lesson,6);
assert(teaching.some(s=>s.lessonReactions===1),'must reach the live engine response');
assert(teaching.every(s=>s.lessonReactions<=1));
const bossOpponents=[at('mob',3).deck,at('mob',4).deck,at('shadow',5).deck];
const summit=sample(bossOpponents,boss,8,{strong:true});
const emphatic=summit.flatMap(r=>r.specials).find(r=>r.special&&amelonPartners.every(id=>r.materialIds.includes(id)));
assert(emphatic,'must reach real Amelon special fusion, not only have the cards');
const stats=r=>[r.filter(a=>a.winner===0).length,r.length,Math.round(r.reduce((n,x)=>n+x.turn,0)/r.length*10)/10];
console.log('PASS',catalogue,'legal enemies; music 12/12 unique; Magma',magma.map(n=>n.toFixed(1)),'vs Neon boss',average(at('neon',5)).toFixed(1));
console.log('Grass 3F real lesson',teaching.filter(s=>s.lessonReactions===1).length,'/',teaching.length,'; starters Grass4F',stats(sample(starters,at('grass',4),6)));
console.log('Amelon boss special',summit.filter(s=>s.specials.some(x=>x.special)).length,'/',summit.length,'; opponent wins/rounds/mean turns',stats(summit),'materials',emphatic.materialIds);
