import assert from 'node:assert/strict';
import {test} from 'node:test';
import {campaignMatchRequest,prepareCampaignResult,prepareCampaignAbandon} from '../src/game/tower-campaign.js';
import {campaignEnemy,campaignTowers} from '../src/data/tower-campaign.js';
import {prepareTowerRewards} from '../src/game/tower-rewards.js';
import {towerEnemy} from '../src/data/tower.js';
import {towerShopItems} from '../src/data/tower-shop.js';
import {prepareShopPurchase,shopUnavailable} from '../src/game/tower-shop.js';
import {soulById} from '../src/game/soul-battle.js';

function inProgress({legacy=false,floor=5,results=[],cleared=floor===5?[1,2,3,4]:[],owned={}}={}){
 const towerId=legacy?'grass':'desert',tower=campaignTowers.find(t=>t.id===towerId);
 const enemy=legacy?towerEnemy(floor):campaignEnemy(tower,floor,0);
 const figures=[...soulById.values()].filter(f=>!f.pending&&!f.retired&&f.soulClass==='seed').slice(0,135);
 const deckOwned=floor===5?Object.fromEntries(figures.map(f=>[f.id,1])):{};
 const decks=floor===5?[0,1,2].map(i=>({key:'slot:'+i,ids:figures.slice(45*i,45*(i+1)).map(f=>f.id)})):[{ids:enemy.deck}];
 const active={id:'audit-'+floor,floor,towerId,slot:0,need:floor===5?3:legacy?2:1,decks,assignment:floor===5?[0,1,2,0,1]:[0,0,0],enemy,results:[...results]};
 const base={owned:{...deckOwned,...owned},coins:0,diamonds:0,rubies:0};
 if(legacy)base.towerProgress={cleared,active};
 else base.towerCampaign={current:towerId,regions:{[towerId]:{cleared,defeated:{}}},active};
 return prepareTowerRewards(base).next;
}
const submit=(p,won)=>prepareCampaignResult(p,campaignMatchRequest(p).towerToken,won);
for(const legacy of [false,true]){
 const mode=legacy?'旧セーブ経路':'現行タワー';
 // The preserved legacy Grass 5F snapshot contains no eligible Middle.
 const finalStages=legacy?['seed']:['seed','middle'];
 test(mode+' 5F: 途中2勝と中断後にはフィギュアも追加通貨も付かない',()=>{
  let p=inProgress({legacy});
  const p0=structuredClone(p);
  for(const won of [true,false,true]){
   const r=submit(p,won);assert.equal(r.finished,false);assert.equal(r.reward,null);assert.deepEqual(r.next.owned,p0.owned);assert.equal(r.next.diamonds,p.diamonds);p=r.next;
  }
  assert.deepEqual(prepareCampaignAbandon(p).owned,p0.owned);
 });
 test(mode+' 5F: 既存の途中セーブを保護し、確定勝利だけ保存済み相手デッキから配布',()=>{
  const p=inProgress({legacy,results:[true,false,true],owned:{'02':2}});
  const token=campaignMatchRequest(p).towerToken;
  const saved=JSON.parse(JSON.stringify(p)),r=prepareCampaignResult(saved,token,true);
  assert.equal(r.finished,true);
  assert.equal(r.reward.diamonds,50);
  assert.deepEqual(r.reward.figures.map(x=>x.stage),finalStages);
  assert(r.reward.figures.every(f=>soulById.has(f.id)));
  assert.equal(Object.values(r.next.owned).reduce((n,x)=>n+x,0),Object.values(p.owned).reduce((n,x)=>n+x,0)+finalStages.length);
  assert.deepEqual(saved,p);
  assert.throws(()=>prepareCampaignResult(r.next,token,true),/記録済み/);
 });
 test(mode+' 5F: 2勝していてもシリーズ敗北なら報酬なし',()=>{
  const p=inProgress({legacy,results:[true,false,true,false]});
  const r=submit(p,false);assert.equal(r.finished,true);assert.equal(r.reward,null);assert.deepEqual(r.next.owned,p.owned);
 });
 test(mode+' 1F: 既存の対戦勝利シード報酬は維持',()=>{
  const p=inProgress({legacy,floor:1});const r=submit(p,true);
  assert.deepEqual(r.reward.figures.map(x=>x.stage),['seed']);
 });
 test(mode+' 5F: 再度シリーズに勝てばフィギュアだけ、初回通貨を二重受領しない',()=>{
  const p=inProgress({legacy,results:[true,true],cleared:[1,2,3,4,5]});
  const r=submit(p,true);assert.equal(r.finished,true);assert.equal(r.reward.diamonds,0);assert.deepEqual(r.reward.figures.map(x=>x.stage),finalStages);
 });
}
test('砂漠バルーン4種: 到達後各650コインで1体、MOBとセーブ元は不変',()=>{
 const ids=['026','027','028','029'], locked={coins:2600,diamonds:50,owned:{}};
 for(const n of ids)assert.throws(()=>prepareShopPurchase(locked,'balloon-'+n,0),/砂漠タワー到達/);
 const unlocked={...locked,towerCampaign:{regions:{desert:{}}}},before=structuredClone(unlocked);
 let p=unlocked;
 for(const n of ids){
  const id='balloon-'+n,item=towerShopItems.find(i=>i.id===id);
  assert.equal(shopUnavailable(p,item),'');
  assert.throws(()=>prepareShopPurchase({...p,coins:649},id,0),/コイン不足/);
  p=prepareShopPurchase(p,id,0);assert.equal(p.owned['piece:'+n],1);
  assert.throws(()=>prepareShopPurchase(p,id,0),/購入済み/);
 }
 assert.equal(p.coins,0);assert.equal(p.diamonds,50); assert.deepEqual(unlocked,before);
 const legacy={...locked,towerProgress:{cleared:[1,2,3,4,5]}};
 assert.equal(prepareShopPurchase(legacy,'balloon-026',0).coins,1950);
});
