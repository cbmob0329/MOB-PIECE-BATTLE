import assert from 'node:assert/strict';
import {towerLineupUsage,towerLineupShortages} from '../src/game/tower.js';
import * as g from '../src/game/soul-battle.js';
import {pieceStarterDeck} from '../src/game/piece-starters.js';
const decks=[{deck:['A','A','B']},null,{ids:['A','C']}],owned={A:2,B:1,C:3};
assert.deepEqual(towerLineupUsage(decks,owned),[{id:'A',needed:3,owned:2,byDeck:[2,0,1]},{id:'B',needed:1,owned:1,byDeck:[1,0,0]},{id:'C',needed:1,owned:3,byDeck:[0,0,1]}]);
assert.deepEqual(towerLineupShortages(decks,owned),[{id:'A',needed:3,owned:2}]);
assert.equal(towerLineupShortages(decks,{...owned,A:3}).length,0);
assert.deepEqual(decks,[{deck:['A','A','B']},null,{ids:['A','C']}]);
const fresh=()=>{
 const deck=pieceStarterDeck('materials-balloon');const s=g.createSoulBattle([deck,deck],undefined,{random:()=>.5});s.turn=3;s.active=0;s.phase='battle';
 for(const p of s.players){p.hand=[];p.handBonuses=[];p.field=[null,null,null];p.reserve=[];}
 return s;
};
const put=(s,side,id)=>s.players[side].field[0]={id,uid:++s.serial,summonTurn:0,attacks:0,skillTurn:-1,effects:[],attackedTargets:[],extra:0,permanentAtk:0,permanentDef:0};
const by=fn=>g.soulFigures.find(f=>!f.retired&&fn(f.passive??{}));
{
 const s=fresh(),f=by(p=>p.evadeOnce);assert(f);const a=put(s,0,'02'),d=put(s,1,f.id);a.permanentAtk=10000;
 g.attack(s,0,a.uid,d.uid);if(s.pending)g.passReaction(s,1);
 assert.equal(d.evadeTurn,3);assert(s.players[1].field.includes(d));assert.equal(s.players[1].life,400);
 assert.equal(s.events.filter(e=>e.type==='passive'&&e.id===f.id&&e.side===1&&e.label==='攻撃を回避').length,1);
}
{
 const s=fresh(),f=by(p=>p.attackGrowth);assert(f);const a=put(s,0,f.id),d=put(s,1,'01');d.permanentDef=10000;
 g.attack(s,0,a.uid,d.uid);if(s.pending)g.passReaction(s,1);
 assert.equal(a.permanentAtk,f.passive.attackGrowth.atk);
 assert.equal(a.permanentDef,f.passive.attackGrowth.def);
 assert.equal(s.events.filter(e=>e.type==='passive'&&e.id===f.id&&e.side===0).length,1);
}
{
 const s=fresh();const a=put(s,0,'02'),d=put(s,1,'01');d.permanentDef=120;
 g.attack(s,0,a.uid,d.uid);if(s.pending)g.passReaction(s,1);
 assert.equal(s.events.filter(e=>e.type==='passive').length,0);
}
console.log('PASS tower slots, exact copies, insufficient count and immutable inputs; actual evade/growth only, no fake activation.');
