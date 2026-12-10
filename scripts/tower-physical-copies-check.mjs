import assert from 'node:assert/strict';
import {prepareTowerStartup,prepareTowerStart,towerMatchRequest,towerLineupShortages} from '../src/game/tower.js';
import {prepareInitialChoice,release} from '../src/game/initial-release.js';
import {prepareCampaignStart,prepareCampaignResult,campaignMatchRequest,campaignView} from '../src/game/tower-campaign.js';
import {storedUsage} from '../src/game/skill-budget.js';
import {createSoulBattle} from '../src/game/soul-engine.js';
const fresh=()=>prepareInitialChoice(prepareTowerStartup({owned:{},coins:0,diamonds:0,soulDecks:[],soulDeckSlot:0}),release.starters[0].id);
let p=fresh();
assert.equal(p.towerProgress.cleared,undefined);
for(const slot of [2,0,1]){
 p=prepareCampaignStart(p,1,['slot:0'],null,slot);
 p=prepareCampaignResult(p,campaignMatchRequest(p).towerToken,true).next;
}
assert.deepEqual(p.towerProgress.cleared,[1]);
assert.deepEqual(campaignView(p).cleared,[1]);
p=structuredClone(p);p.towerCampaign.regions.grass.cleared=[1,2,3,4];p.towerProgress.cleared=[1,2,3,4];
const a=p.soulDecks[0], counts={};for(const id of a)counts[id]=(counts[id]||0)+1;
p.soulDecks[1]=[...a];p.soulDecks[2]=[...a];
const keys=['slot:0','slot:1','slot:2'],order=[0,1,2,0,1];
const before=structuredClone(p);
assert.throws(()=>prepareCampaignStart(p,5,keys,order),/所持数/);assert.deepEqual(p,before);
assert.throws(()=>prepareTowerStart(p,5,keys,order),/所持数/);
assert.throws(()=>prepareCampaignStart(p,5,['slot:0','slot:1','starter:'+release.starters[0].id],order),/3枠/);
assert.throws(()=>prepareCampaignStart(p,5,['slot:0','slot:1','slot:1'],order),/デッキ/);
const old=structuredClone(p);old.towerCampaign.active={towerId:"grass",floor:5,need:3,results:[],assignment:order,decks:keys.map(key=>({key,ids:[...a]}))};
assert.throws(()=>campaignMatchRequest(old),/所持数/);
const twice=[{ids:['a']},{ids:['a']},{ids:['b']}];
assert.deepEqual(towerLineupShortages(twice,{a:1,b:1}),[{id:'a',needed:2,owned:1}]);
assert.deepEqual(towerLineupShortages(twice,{a:2,b:1}),[]);
p.figurePlus={};
for(const [id,n] of Object.entries(counts)){
 p.owned[id]=n*3;p.figurePlus[id]=[...Array(n).fill(99),...Array(n).fill(50),...Array(n).fill(10)];
}
const origCounts=structuredClone(p.owned), origDecks=structuredClone(p.soulDecks);
let series=prepareCampaignStart(p,5,keys,order),legacy=prepareTowerStart(p,5,keys,order);
assert.deepEqual(series.owned,origCounts);assert.deepEqual(series.soulDecks,origDecks);
assert.deepEqual(campaignMatchRequest(series).playerCollectionLevels,towerMatchRequest(legacy).playerCollectionLevels);
for(const level of [99,50,10]){
 series=JSON.parse(JSON.stringify(series));series.figurePlus={};
 const req=campaignMatchRequest(series);
 assert(Object.values(req.playerCollectionLevels).every(ls=>ls.every(n=>n===level)));
 const s=createSoulBattle([req.playerDeck,req.enemy.deck],undefined,{collectionLevels:[req.playerCollectionLevels,{}]});
 assert(['hand','deck','reserve'].every(zone=>s.players[0][zone].every((id,i)=>storedUsage(s.players[0],zone,i)?.collectionPlus===level)));
 series=prepareCampaignResult(series,req.towerToken,true).next;
}
assert.equal(series.towerCampaign.active,null);assert.notEqual(series.towerCampaign.current,'grass');
console.log('PASS: fresh 1F completion; 1 copy rejected; 2 accepted; 3 saved slots; no starter aliases; no mutation on failure; legacy and current + snapshots; battle runtime; master win');
