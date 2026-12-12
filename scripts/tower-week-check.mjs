import assert from 'node:assert/strict';
import {soulFigures} from '../src/game/soul-battle.js';
import {prepareCampaignStart,campaignMatchRequest,prepareCampaignAbandon} from '../src/game/tower-campaign.js';
import {prepareTowerStart} from '../src/game/tower.js';
import {prepareTowerSettlement,setTowerWeekReceiptStage,towerWeekReceipt} from '../src/game/tower-week.js';
import {normalizeCompetition,recordQualifierResult,chooseRankUpTournament,syncCompetition,advanceWeek} from '../src/game/competition.js';

import {selectCpuStarter} from '../src/game/piece-starters.js';
import {validateSoulDeck} from '../src/game/soul-battle.js';
for(const n of [0,.24,.34,.5,.66,.99,1])assert.equal(validateSoulDeck(selectCpuStarter('normal',()=>n).deck).valid,true);
const ids=soulFigures.filter(f=>f.soulClass==='seed'&&!f.retired&&!f.pending).slice(0,135).map(f=>f.id);
const base=(date={year:1,month:1,week:2},floor=5)=>({rank:'F',highestRank:'F',owned:Object.fromEntries(ids.map(id=>[id,1])),coins:0,diamonds:0,
 soulDecks:[ids.slice(0,45),ids.slice(45,90),ids.slice(90)],towerProgress:{cleared:floor===5?[1,2,3,4]:[]},
 towerCampaign:{version:1,current:'grass',regions:{grass:{cleared:floor===5?[1,2,3,4]:[],defeated:{}}},active:null,last:null},competition:{date}});
const keys=['slot:0','slot:1','slot:2'],order=[0,1,2,0,1],clone=x=>JSON.parse(JSON.stringify(x));
const req=(p)=>campaignMatchRequest(p);
const finish=(p,w)=>{const token=req(p);return prepareTowerSettlement(p,token,{won:w,match:{playerDeckOriginal:token.playerDeck}});};
for(const start of [prepareCampaignStart,prepareTowerStart]){
 const initial=start(base(),5,keys,order),first=finish(initial,true);
 assert.equal(first.week,undefined);assert.equal(first.next.rank,'F');assert.deepEqual(first.next.competition.date,{year:1,month:1,week:2});
 const abandoned=prepareCampaignAbandon(clone(first.next));
 assert.deepEqual(abandoned.competition.date,initial.competition.date);assert.equal(towerWeekReceipt(abandoned),null);
 let q=clone(first.next);for(const w of [false,true,false])q=clone(finish(q,w).next);
 const old=clone(q),token=req(q),out=finish(q,true);
 assert.deepEqual(q,old);assert.equal(out.next.rank,'D');assert.equal(out.week.rewards[0].coins,5000);assert.equal(out.week.rewards[0].diamonds,15);assert.equal(out.week.rewards[0].type,'weekly-rank');
 assert.equal(out.next.coins-q.coins,5000+(out.reward?.coins||0));
 assert.equal(out.next.diamonds-q.diamonds,15+(out.reward?.diamonds||0));
 assert.throws(()=>prepareTowerSettlement(out.next,token,{won:true,match:{playerDeckOriginal:token.playerDeck}}),/記録済/);
 const saved=clone(out.next),receipt=setTowerWeekReceiptStage(saved,'bonus'),dismiss=setTowerWeekReceiptStage(clone(receipt),'dismissed');
 assert.equal(receipt.coins,saved.coins);assert.equal(dismiss.diamonds,saved.diamonds);assert.equal(towerWeekReceipt(dismiss),null);
 const beforeSync=dismiss.coins;syncCompetition(dismiss);assert.equal(dismiss.coins,beforeSync);
 let loss=start(base(),5,keys,order);for(const w of [true,false,false])loss=finish(loss,w).next;
 const end=finish(loss,false);assert.equal(end.next.rank,'F');assert.equal(end.week.rewards[0].coins,3000);assert.equal(end.week.rewards[0].diamonds,10);assert.equal(end.reward,null);
}
const f1=(p)=>prepareCampaignStart(p,1,['slot:0'],[0]);
const fresh=base({year:1,month:1,week:1},1),run=f1(fresh),hold=finish(run,false);
assert.equal(hold.week.stage,'held');assert.equal(hold.next.coins,0);assert.deepEqual(hold.next.competition.date,fresh.competition.date);
assert.throws(()=>setTowerWeekReceiptStage(hold.next,'resume'),/予選/);
const one=clone(hold.next);recordQualifierResult(one,false);assert.throws(()=>setTowerWeekReceiptStage(one,'resume'),/予選/);
recordQualifierResult(one,false);const resumed=setTowerWeekReceiptStage(one,'resume');assert.equal(resumed.competition.date.week,2);assert.equal(resumed.coins,3000);assert.equal(resumed.diamonds,10);assert.equal(setTowerWeekReceiptStage(resumed,'resume'),null);
const april=finish(f1(base({year:1,month:4,week:2},1)),false).next;assert.equal(towerWeekReceipt(april).stage,'held');
chooseRankUpTournament(april,false);assert.equal(setTowerWeekReceiptStage(april,'resume').competition.date.week,3);
const champ=base({year:1,month:1,week:2},1);normalizeCompetition(champ);champ.competition.masterHolder='PLAYER';
const crowned=finish(f1(champ),false);assert.equal(crowned.week.rewards.length,1);assert.equal(crowned.week.rewards[0].type,'bonus');assert.equal(crowned.week.rewards[0].coins,20000);assert.equal(crowned.week.rewards[0].diamonds,30);
const nonBonus=finish(f1(crowned.next),false);assert.equal(nonBonus.week.rewards.length,0);
const rollover=base({year:1,month:12,week:4},1);const year2=finish(f1(rollover),false);
assert.deepEqual(year2.week.to,{year:2,month:1,week:1});
const lockedClone=clone(hold.next);recordQualifierResult(lockedClone,false);recordQualifierResult(lockedClone,false);advanceWeek(lockedClone);
assert.throws(()=>setTowerWeekReceiptStage(lockedClone,'resume'),/元の週と一致しません/);
console.log('PASS tower 1F calendar hold/resume, April choice, Master/no-stack, year rollover, canonical & legacy 5F 3–2 F→D, loss, withdrawal/reload/duplicates and immutable atomic receipts');
