import assert from 'node:assert/strict';
import {soulFigures} from '../src/game/soul-battle.js';
import {prepareCampaignStart,campaignMatchRequest,prepareCampaignResult,prepareCampaignAbandon} from '../src/game/tower-campaign.js';
import {prepareTowerStart} from '../src/game/tower.js';
import {recordProgressBattle} from '../src/game/progression.js';

const ids=soulFigures.filter(f=>f.soulClass==='seed'&&!f.retired&&!f.pending).slice(0,135).map(f=>f.id);
const base=()=>({rank:'F',highestRank:'F',owned:Object.fromEntries(ids.map(id=>[id,1])),
 soulDecks:[ids.slice(0,45),ids.slice(45,90),ids.slice(90)],towerProgress:{cleared:[1,2,3,4]},
 towerCampaign:{version:1,current:'grass',regions:{grass:{cleared:[1,2,3,4],defeated:{}}},active:null,last:null}});
const keys=['slot:0','slot:1','slot:2'],order=[0,1,2,0,1];
function submit(p,won){
 const request=campaignMatchRequest(p);
 const out=prepareCampaignResult(p,request.towerToken,won),result={won,match:{playerDeckOriginal:request.playerDeck}};
 recordProgressBattle(out.next,result,{...request,masterSeriesWon:request.floor===5&&out.finished&&result.won===true});
 assert.equal(out.next.battleStats.wins,out.next.battleHistory.filter(h=>h.won).length);
 return JSON.parse(JSON.stringify(out.next));
}
for(const start of [prepareCampaignStart,prepareTowerStart]){
 const initial=start(base(),5,keys,order),first=submit(initial,true);
 assert.equal(first.rank,'F');assert.equal(first.battleStats.wins,1);
 const abandoned=prepareCampaignAbandon(first);assert.equal(abandoned.rank,'F');
 let lost=first;for(let n=0;n<3;n++)lost=submit(lost,false);assert.equal(lost.rank,'F');assert.equal(lost.battleStats.wins,1);
 let won=first;for(const w of [false,true,false,true])won=submit(won,w);assert.equal(won.rank,'D');assert.equal(won.highestRank,'D');assert.equal(won.battleStats.wins,3);
 const existing=base();existing.rank=existing.highestRank='C';let cleared=start(existing,5,keys,order);
 for(let n=0;n<3;n++)cleared=submit(cleared,true);assert.equal(cleared.rank,'C');
}
console.log('PASS current and legacy 5F: 1–0 no promotion, withdraw no promotion, 1–3 no promotion, 3–2 promotes F→D, saved higher ranks preserved.');
