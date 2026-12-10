import assert from 'node:assert/strict';
import * as g from '../src/game/soul-battle.js';
import {bindBattle} from '../src/game/oct06-passives.js';
import {fillMobPassives} from '../src/data/mob-missing-passives.js';
import {soulInfo} from '../src/screens/soulLibrary.js';

const by=g.soulById;
const seed=g.soulFigures.filter(f=>f.soulClass==='seed').slice(0,15).flatMap(f=>[f.id,f.id,f.id]);
function setup(own,other){
  const s=g.createSoulBattle([seed,seed],undefined,{random:()=>.4});
  s.turn=3;s.active=0;s.phase='main';
  for(const [side,ids] of [own,other].entries()){
    const p=s.players[side];p.hand=[];p.handBonuses=[];p.field=Array(3).fill(null);
    ids.forEach((id,i)=>{p.field[i]={id,uid:++s.serial,summonTurn:s.turn,skillTurn:-1,skillUsesUsed:0,attacks:0,effects:[],attackedTargets:[],extra:0,permanentAtk:0,permanentDef:0};});
  }
  bindBattle(s,by);
  return s;
}
function settle(s){for(let i=0;i<12&&s.pending;i++)g.passReaction(s,1-s.pending.side);assert(!s.pending);}
const targets=g.soulFigures.filter(f=>f.rarity==='MOB');
assert.deepEqual(targets.filter(f=>!Object.keys(f.passive??{}).length).map(f=>f.id),[]);
for(const id of ['58','BFX046','NS2_053','NS2_054']){
  const f=by.get(id);
  assert(soulInfo({id}).includes(f.passive.description));
  assert(f.soulSkill.description.includes(f.passive.name));
  assert(f.soulSkill.effect.includes(f.passive.name));
}
const marked=by.get('58');assert.equal(fillMobPassives({figures:[marked]}).figures[0],marked);
assert.deepEqual(by.get('SPI_B01').passive,{});
assert.match(by.get('SPI_B01').soulSkill.description,/80.*40/);
assert.deepEqual(g.soulFigures.filter(f=>f.soulClass==='mob'&&!Object.keys(f.passive??{}).length).map(f=>f.id),['SPI_B01']);
{
  const s=setup(['NS2_053','10','02'],['10']),[nature,ally]=s.players[0].field;
  assert.equal(by.get(ally.id).attribute,'地');
  assert.equal(g.stats(nature).atk,by.get(nature.id).atk+20);
  assert.equal(g.stats(ally).atk,by.get(ally.id).atk);
  s.players[0].field[1]=null;
  assert.equal(g.stats(nature).atk,by.get(nature.id).atk+10);
  nature.passiveLost=true;
  assert.equal(g.stats(nature).atk,by.get(nature.id).atk);
}
{
  const s=setup(['58','01','02'],['01']);
  const [logo,ally,second]=s.players[0].field;
  assert.equal(g.stats(logo).def,by.get(logo.id).def);
  assert.equal(g.stats(ally).def,by.get(ally.id).def+10);
  assert.equal(g.stats(second).def,by.get(second.id).def+10);
  assert.equal(g.stats(s.players[1].field[0]).def,by.get('01').def);
  logo.passiveLost=true;assert.equal(g.stats(ally).def,by.get(ally.id).def);
  logo.passiveLost=false;s.players[0].field[0]=null;assert.equal(g.stats(ally).def,by.get(ally.id).def);
}
{
  const s=setup(['NS2_054','NS2_053','01'],['NS2_053']);
  const [queen,ame,nonAme]=s.players[0].field;
  assert.equal(g.stats(queen).def,by.get(queen.id).def);
  assert.equal(g.stats(ame).def,by.get(ame.id).def+20);
  assert.equal(g.stats(nonAme).def,by.get(nonAme.id).def);
  assert.equal(g.stats(s.players[1].field[0]).def,by.get(ame.id).def);
  queen.passiveLost=true;assert.equal(g.stats(ame).def,by.get(ame.id).def);
}
{
  const s=setup(['BFX046'],['01']),a=s.players[0].field[0],d=s.players[1].field[0];
  d.permanentDef=1000;
  g.useSkill(s,0,a.uid,g.cpuOptions(s,0,a.uid));settle(s);
  assert.equal(g.attackLimit(a),2);
  s.phase='battle';
  g.attack(s,0,a.uid,d.uid);settle(s);
  assert.equal(a.permanentAtk,0);assert.equal(g.stats(a).atk,by.get(a.id).atk+30);
  g.attack(s,0,a.uid,d.uid);settle(s);
  assert.equal(a.permanentAtk,0);assert.equal(g.stats(a).atk,by.get(a.id).atk+60);
  assert.throws(()=>g.attack(s,0,a.uid,d.uid));
  s.active=1;g.startTurn(s);
  assert.equal(g.stats(a).atk,by.get(a.id).atk);
}
console.log(`PASS ${targets.length} MOB figures have passives; 4 displayed in Figure; real effects, conditions and active-skill budget verified.`);
