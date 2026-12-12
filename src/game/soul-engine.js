import {statEffectUntil} from './stat-duration.js';
import {applyOct14,oct14Death,oct14Event,finishDrawBatch} from './oct14-effects.js';
import {plusBonus} from './inventory.js';
import {actionChoices,cardMatchesAction} from './oct07-action-choices.js';
import {targetableBySkill,affectedBySkill,consumeSkillShield} from './skill-protection.js';
import {oct07Event} from './oct07-events.js';
import {bindUnit,bindBattle,passiveBonus,combatBonus,isStatRaisingPlan,reverseStatIncreases} from './oct06-passives.js';
import {cpuActionAllowed,recordCpuAction} from './free-enemy-ai.js';
import {skillUseLimits,usedSkills,usageRecord,storedUsage,rememberUsage,takeStoredCard,putStoredCard,moveStoredCard} from './skill-budget.js';
import {capturePresentation} from './battle-presentation.js';
import {matchesMaterial,recipeStageMatches,recipePairMatches} from './fusion-rules.js';
import {soulFigures,soulById,recipes,validateSoulDeck} from './soul-battle.js';
import programs from './soul-skill-programs.js';
import {elementChoices,validateElement,applyElement,elementDefinition} from './element-skill-runtime.js';
import {handPlan,handSkillDescription} from './hand-skill-plan.js';
export {handSkillDescription};
import {soulOverrides} from '../data/soul-overrides.js';
const fail=m=>{throw Error(m);};
const log=(s,t)=>{s.log.push(t);s.log=s.log.slice(-100);};
// Presentation events observe the rules; they never decide a battle outcome.
const emit=(s,type,data={})=>{if(type==='fusion'){s.missionCombat??={fusions:[0,0],lifeLost:[false,false]};s.missionCombat.fusions[data.side]++;}oct07Event(s,{type,...data},soulById);oct14Event(s,{type,...data},soulById);for(let owner=0;owner<2;owner++)for(const f of [...s.players[owner].field.filter(Boolean)]){const q=f.passiveLost?{}:soulById.get(f.id).passive||{};if(type==='skill'&&data.side!==owner&&q.enemySkillDraw)draw(s,owner);}bindBattle(s,soulById,true);s.events??=[];s.eventSerial=(s.eventSerial||0)+1;const event={seq:s.eventSerial,type,...data};s.events.push(event);capturePresentation(s,event);s.events=s.events.slice(-180);};
const loseLife=(s,side,amount)=>{if(amount>0){s.missionCombat??={fusions:[0,0],lifeLost:[false,false]};s.missionCombat.lifeLost[side]=true;}s.players[side].life=Math.max(0,s.players[side].life-amount);};
const info=p=>soulById.get(p.id);
const passive=p=>p.passiveLost?{}:info(p).passive||{};
// Presentation-only receipt. Do not call the rule-event pipeline for a notice:
// an already-resolved passive must not trigger other mechanics a second time.
const passiveReceipt=(s,p,side,label)=>{
 const name=info(p).name;
 log(s,name+'のパッシブ：'+label);
 const event={seq:(s.eventSerial||0)+1,type:'passive',id:p.id,side,name,label};
 s.events??=[];s.eventSerial=event.seq;s.events.push(event);
 capturePresentation(s,event);s.events=s.events.slice(-180);
};
const statDelta=(n)=>n>0?'＋'+n:'−'+Math.abs(n);

export const skillPlan=p=>{const plan=p.reactionPlan||info(p).soulSkill.runtimePlan||soulOverrides[p.id]?.plan||programs[info(p).soulSkill.program];return p.handOrigin?handPlan(plan,info(p).soulSkill.timing):plan;};
const sharesAttribute=(a,b)=>a.split('/').some(x=>b.split('/').includes(x));
const live=(s,side)=>s.players[side].field.filter(Boolean).map(f=>bindUnit(s,f));
const piece=(s,side,uid)=>live(s,side).find(p=>p.uid===uid)||fail('フィールドのフィギュアを選んでください');
const strengthened=p=>p.strengthened===true||(p.resonanceAtk||0)>0||(p.resonanceDef||0)>0;
function restoreStrength(f,usage){if(Number.isInteger(usage?.mobFusionTurn))f.mobFusionTurn=usage.mobFusionTurn;f.skillLost=!!usage?.skillLost;f.reviveCount=usage?.reviveCount||0;f.collectionPlus=usage?.collectionPlus||0;if(usage?.passiveLost)f.passiveLost=true;if(!strengthened(usage||{}))return;f.strengthened=true;f.resonanceAtk=usage.resonanceAtk||0;f.resonanceDef=usage.resonanceDef||0;f.permanentAtk+=f.resonanceAtk;f.permanentDef+=f.resonanceDef;f.fusionStyle=usage.fusionStyle||'legacy';f.fusionPartnerIds=[...(usage.fusionPartnerIds||[])];}
const effect=(p,key,value,until)=>{if(passive(p)?.defLowerImmune&&['def','defUntilAttack'].includes(key)&&value<0)return;if(passive(p)?.lowerImmune&&((['atk','def','defUntilAttack'].includes(key)&&value<0)||key==='turnPoison'||key==='atkSet'&&value<stats(p).atk))return;p.effects.push({key,value,until});};
const values=(p,key)=>p.effects.filter(e=>e.key===key).map(e=>e.value);
const value=(p,key)=>values(p,key).at(-1);
const has=(p,key)=>!!value(p,key);
const sum=(p,key)=>values(p,key).reduce((a,b)=>a+b,0);
const clear=(p,key)=>{p.effects=p.effects.filter(e=>e.key!==key);};
function instance(s,id){return bindUnit(s,{uid:++s.serial,id,summonTurn:s.turn,attacks:0,skillTurn:-1,skillUsesUsed:0,effects:[...(soulById.get(id)?.passive?.skillImmune?[{key:'skillImmune',value:true,until:Infinity}]:[]),...(soulById.get(id)?.passive?.shieldCharges?[{key:'shieldCharges',value:soulById.get(id).passive.shieldCharges,until:Infinity}]:[])],attackedTargets:[],lastTarget:null,extra:0,mobFusion:false,permanentAtk:0,permanentDef:0});}
function statValue(p,k){const fixed=value(p,k+'Set');if(fixed!==undefined)return Math.max(0,fixed);const bonus=passiveBonus(p,soulById),parts=[k==='atk'?p.permanentAtk:p.permanentDef,bonus[k],...values(p,k),...(k==='def'?values(p,'defUntilAttack'):[])];return Math.max(0,info(p)[k]+plusBonus(p.collectionPlus)+parts.reduce((n,v)=>n+(has(p,'suppressBuff')||k==='def'&&has(p,'suppressDefBuff')?Math.min(0,v):v),0));}
export const stats=p=>({atk:statValue(p,'atk'),def:statValue(p,'def')});
export const currentTags=p=>[...new Set([...info(p).tags,...values(p,'addTag')])].filter(t=>!values(p,'removeTag').includes(t));
export const attribute=p=>value(p,'attribute')||info(p).attribute;
const expiresNextOpponent=(s,side)=>s.turn+(s.active===side?1:0);
function main(s,side){if(s.winner!==null)fail('対戦は終了しています');if(s.evolutionQueue?.length)fail('条件進化を選んでください');if(s.pending)fail('対応スキルの確認を完了してください');if(s.phase!=='main'||s.active!==side)fail('自分のメインフェイズでのみ行えます');}
function finish(s,side,reason){if(s.winner!==null)return;if(s.evolutionQueue?.length){s.deferredResult??={side,reason};return;}delete s.deferredResult;s.winner=side;s.reason=reason;s.phase='finished';s.pending=null;log(s,reason);emit(s,'result',{side,reason});}
function draw(s,side){const p=s.players[side];if(!p.deck.length){finish(s,1-side,'山札切れ');return;}const id=moveStoredCard(p,'deck',0,'hand');emit(s,'draw',{side,id});}
export function startTurn(s){
 restoreControlSwaps(s);s.phase='draw';s.turn++;emit(s,'turn',{side:s.active,turn:s.turn});
 for(const p of s.players){p.skillUsed=false;p.teamEffects=p.teamEffects.filter(e=>e.until>=s.turn);for(const f of p.field.filter(Boolean)){f.effects=f.effects.filter(e=>e.until===null||e.until>=s.turn);for(const e of f.effects)if(e.key==='futureAtk'&&e.starts<=s.turn)e.key='atk';for(const e of f.effects.filter(e=>e.key==='turnPoison')){f.permanentAtk-=e.value;f.permanentDef-=e.value;}f.attacks=0;f.targetedAttacks=0;f.attackedTargets=[];f.lastTarget=null;f.extra=0;f.chainOnly=false;}}
 for(const f of s.players.flatMap(p=>p.field.filter(Boolean)))f.permanentAtk+=passive(f)?.eachTurnGrowth||0;for(const f of live(s,s.active))f.permanentAtk+=passive(f)?.ownTurnGrowth||0;bindBattle(s,soulById);
 const p=s.players[s.active];s.drawBatch={side:s.active,ids:[],discard:false};for(let n=Math.max(0,Math.min(5,...s.players.flatMap(p=>p.field.filter(Boolean)).map(f=>passive(f)?.handMax||5))-p.hand.length);n>0&&s.winner===null;n--)draw(s,s.active);
 finishDrawBatch(s);if(s.winner===null){s.phase='main';log(s,`TURN ${s.turn} · ${p.name}のメインフェイズ`);}
}
function shuffled(ids,random){
 const deck=[...ids];
 for(let i=deck.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
 return deck;
}
export function createSoulBattle(decks,names=['PLAYER','CPU'],{random=Math.random,startingSide=0,collectionLevels=[]}={}){
 for(const d of decks)if(!validateSoulDeck(d).valid)fail('合計45体のデッキが必要です');
 const s={version:2,missionCombat:{fusions:[0,0],lifeLost:[false,false]},active:startingSide===1?1:0,turn:0,phase:'draw',winner:null,reason:'',serial:0,log:[],pending:null,players:decks.map((d,i)=>({name:names[i],life:400,original:[...d],deck:d.filter(id=>soulById.get(id).soulClass==='seed'),reserve:d.filter(id=>soulById.get(id).soulClass!=='seed'),hand:[],used:[],field:[null,null,null],grave:[],destroyed:[],skillUsed:false,teamEffects:[],handBonuses:[],fusionBonus:null,revealed:[]}))};for(let side=0;side<s.players.length;side++){const p=s.players[side],counts={};for(const zone of ['deck','reserve']){const ids=decks[side].filter(id=>(soulById.get(id).soulClass==='seed')===(zone==='deck'));let cards=ids.map(id=>({id,collectionPlus:collectionLevels[side]?.[id]?.[counts[id]=(counts[id]??-1)+1]||0}));if(zone==='deck')cards=shuffled(cards,random);p[zone]=cards.map(c=>c.id);cards.forEach((c,index)=>rememberUsage(p,zone,index,c));}}startTurn(s);return s;
}
export const canSummonHand=(s,side,index)=>{const p=s.players[side],id=p.hand[index];return !!id&&(soulById.get(id).soulClass==='seed'||p.handBonuses.some(b=>b.index===index&&b.direct));};
function takeHand(p,index){const bonus=p.handBonuses.find(b=>b.index===index);p.handBonuses=p.handBonuses.filter(b=>b.index!==index);for(const b of p.handBonuses)if(b.index>index)b.index--;return {id:p.hand.splice(index,1)[0],bonus};}
function place(s,side,index,slot){
 const p=s.players[side],id=p.hand[index];if(!canSummonHand(s,side,index))fail('シード、または帰還スキルで直接召喚可能なフィギュアを選んでください');
 if(!Number.isInteger(slot)||slot<0||slot>2||p.field[slot])fail('空き枠が必要です');
 const {bonus}=takeHand(p,index);p.used.push(id);const f=instance(s,id);
 if(bonus){if(bonus.def)effect(f,'def',bonus.def,Infinity);Object.assign(f,usageRecord(bonus));restoreStrength(f,bonus);}
 p.field[slot]=f;log(s,info(f).name+'を召喚');emit(s,'summon',{side,slot,id,attribute:attribute(f),attackType:info(f).attackType,uid:f.uid,...stats(f)});return f;
}
export function summon(s,side,index,slot){main(s,side);return place(s,side,index,slot);}
export const mobFusionAttackLocked=(s,f)=>!!f&&info(f).soulClass==='mob'&&f.mobFusionTurn===s.turn;
const freshMiddle=(s,f)=>info(f).soulClass==='middle'&&(f.summonTurn===s.turn||f.lastSummonedTurn===s.turn);
const fusionTurnAllowed=(s,r,pair)=>soulById.get(r.target)?.soulClass!=='mob'||!pair.some(f=>freshMiddle(s,f));
const matches=(p,m)=>matchesMaterial(info(p),m,{tags:currentTags(p),attribute:attribute(p),wildAttribute:has(p,'wildAttribute')});
export function missingFusionTargets(s,side,refs){const pair=refs.map(ref=>fusionMaterial(s,side,ref));if(pair.length!==2||pair.some(p=>!p))return [];return [...new Set(recipes.filter(r=>fusionTurnAllowed(s,r,pair)&&!s.players[side].reserve.includes(r.target)&&recipeStageMatches(r,pair.map(info),soulById)&&recipePairMatches(r,pair.map(info),pair.map(p=>({tags:currentTags(p),attribute:attribute(p),wildAttribute:has(p,'wildAttribute')})))).map(r=>r.target))];}
export function fusionOptions(s,side,uids){if(s.players[side].teamEffects.some(e=>e.key==='teamFusionLock'&&e.until>=s.turn))return [];
 if(s.winner!==null||s.evolutionQueue?.length||s.pending||s.phase!=='main'||s.active!==side||uids.length!==2||uids[0]===uids[1])return [];
 if(uids.every(ref=>typeof ref==='object'))return [];
 const pair=uids.map(ref=>fusionMaterial(s,side,ref));
 if(pair.some(p=>!p||has(p,'fusionLock')||(has(p,'attackOrFuse')&&p.attacks>0)||(p.skillTurn===s.turn&&!has(p,'wildAttribute'))))return [];
 const explicit=recipes.filter(r=>fusionTurnAllowed(s,r,pair)&&s.players[side].reserve.includes(r.target)&&recipeStageMatches(r,pair.map(info),soulById)&&recipePairMatches(r,pair.map(info),pair.map(p=>({tags:currentTags(p),attribute:attribute(p),wildAttribute:has(p,'wildAttribute')}))));
 // Dedicated evolution and strengthening coexist; never hide a legal recipe.
 const same=pair[0].id===pair[1].id,sharedAttribute=sharesAttribute(attribute(pair[0]),attribute(pair[1])),sharedTag=currentTags(pair[0]).some(t=>currentTags(pair[1]).includes(t));
 const kind=same?'same':sharedAttribute&&sharedTag?'mix':sharedTag?'tag':sharedAttribute?'attribute':null;
 const bonus=({same:30,mix:25,tag:20,attribute:15})[kind]||0,baseIndex=pair[1].graveIndex!==undefined?0:1,base=pair[baseIndex];
 const strength=bonus&&!pair.some(f=>f.graveIndex!==undefined)&&info(pair[0]).soulClass===info(pair[1]).soulClass&&!strengthened(base)?[{id:'resonance:'+baseIndex+':'+(base.uid??'hand-'+base.handIndex),target:base.id,fromClass:info(base).soulClass,materials:pair.map(f=>({id:f.id})),special:false,resonance:true,sameId:same,baseIndex,baseUid:base.uid,bonusATK:bonus,bonusDEF:bonus,fusionStyle:kind,label:({same:'同名',mix:'属性＋タグ一致',tag:'タグ一致',attribute:'属性一致'})[kind]+' · '+info(base).name+'を強化 · ATK/DEF +'+bonus+' · '+(same?'スキル回数リセット':'残スキル回数を引き継ぐ')}]:[];
 return [...explicit].sort((a,b)=>Number(b.special)-Number(a.special)).concat(strength);
}
// Existing numeric references identify field instances; hand references identify a copy by index.
export function fusionMaterial(s,side,ref){
 if(typeof ref==='number')return live(s,side).find(p=>p.uid===ref);
 const p=s.players[side];if(Number.isInteger(ref?.graveIndex)){const id=p.grave[ref.graveIndex];return soulById.get(id)?.passive?.graveFusion?{id,graveIndex:ref.graveIndex,effects:[],attacks:0,...usageRecord(storedUsage(p,'grave',ref.graveIndex)),permanentAtk:0,permanentDef:0}:null;}const i=ref?.handIndex,id=p.hand[i];
 if(!Number.isInteger(i)||i<0||!id)return null;
 const bonus=p.handBonuses.find(b=>b.index===i)||{};return {id,handIndex:i,effects:[],attacks:0,...usageRecord(bonus),skillTurn:bonus.skillTurn??-1,permanentAtk:(bonus.atk||0)+(bonus.resonanceAtk||0),permanentDef:(bonus.def||0)+(bonus.resonanceDef||0)};
}
export function fusionPairs(s,side){const field=live(s,side).map(f=>f.uid),out=[];for(let i=0;i<field.length;i++){for(let j=i+1;j<field.length;j++)out.push([field[i],field[j]]);for(let j=0;j<s.players[side].hand.length;j++)out.push([field[i],{handIndex:j}]);for(let j=0;j<s.players[side].grave.length;j++)if(soulById.get(s.players[side].grave[j])?.passive?.graveFusion)out.push([field[i],{graveIndex:j}]);}return out;}
function remove(s,side,f,destroyed=false,cause='skill',source=null,bypassReplacement=false){const p=s.players[side],i=p.field.findIndex(x=>x?.uid===f.uid);if(i<0)return;if(destroyed&&(has(f,'indestructible')||cause==='battle'&&has(f,'battleImmune')))return;if(destroyed&&cause==='skill'&&passive(f)?.skillDestructionImmune)return;if(destroyed&&passive(f)?.summonGuard&&f.summonTurn===s.turn)return;if(destroyed&&!bypassReplacement&&passive(f).reserveReplacement&&p.reserve.filter(id=>info({id}).soulClass==='middle').length>=2){s.evolutionQueue??=[];s.evolutionQueue.push({kind:'replacement',side,source:f.id,target:f.id,uid:f.uid,cost:2,cause,attacker:source});return true;}p.field[i]=null;if(f.token)return;putStoredCard(p,'grave',f.id,f);if(destroyed){p.destroyed.push(f.id);emit(s,'defeat',{side,id:f.id,uid:f.uid,slot:i});deathPassive(s,side,f,source);}}
function deathPassive(s,side,f,source=null){const p=s.players[side],q=passive(f);if(!q)return;oct14Death(s,side,f,{passive,info});if(q.deathPoison&&source){const t=live(s,source.side).find(t=>t.uid===source.uid);if(t)effect(t,'turnPoison',q.deathPoison,Infinity);}if(q.deathAction)queueAction(s,side,f.id,q.deathAction);for(const rule of q.deathActions||[])queueAction(s,side,f.id,rule);
 if(q.phoenixOnce&&!f.phoenixRevived&&p.field.includes(null)){const i=p.grave.length-1;takeStoredCard(p,'grave',i);const j=p.destroyed.lastIndexOf(f.id);if(j>=0)p.destroyed.splice(j,1);const unit=instance(s,f.id);restoreStrength(unit,f);unit.phoenixRevived=true;if(q.reviveStats){effect(unit,'atkSet',q.reviveStats.atk,Infinity);effect(unit,'defSet',q.reviveStats.def,Infinity);}unit.permanentAtk+=q.reviveBonus?.atk||0;unit.permanentDef+=q.reviveBonus?.def||0;const slot=p.field.indexOf(null);p.field[slot]=unit;p.life=Math.min(400,p.life+(q.reviveHeal||0));emit(s,'summon',{side,id:f.id,uid:unit.uid,slot,...stats(unit)});return;}
 if(q.deathGraveAttribute&&p.field.includes(null)){const choices=p.grave.filter(id=>id!==f.id&&soulById.get(id).attribute.split('/').includes(q.deathGraveAttribute));if(choices.length){s.evolutionQueue??=[];s.evolutionQueue.push({kind:'revive',side,source:f.id,target:f.id,cost:1,attribute:q.deathGraveAttribute});}}
const summonId=(id,usage)=>{const slot=p.field.indexOf(null);if(slot<0)return false;const unit=instance(s,id);if(usage?.phoenixRevived)unit.phoenixRevived=true;restoreStrength(unit,usage);p.field[slot]=unit;p.used.push(id);emit(s,'summon',{side,slot,id,uid:unit.uid,...stats(unit)});return true;};if(q.deathReserve&&p.field.includes(null)){const i=p.reserve.indexOf(q.deathReserve);if(i>=0){summonId(q.deathReserve,takeStoredCard(p,'reserve',i).usage);}}if(q.evolve&&p.reserve.includes(q.evolve.target)){s.evolutionQueue??=[];s.evolutionQueue.push({side,source:f.id,...q.evolve});if(evolutionOptions(s).costs.length<q.evolve.cost)s.evolutionQueue.pop();}if(q.deathId&&p.field.includes(null)){const i=p.deck.indexOf(q.deathId);if(i>=0){summonId(q.deathId,takeStoredCard(p,'deck',i).usage);}}if(q.deathRandomTag){const choices=p.deck.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).tags.includes(q.deathRandomTag));if(choices.length&&p.field.includes(null)){const selected=choices[Math.floor(Math.random()*choices.length)];summonId(selected.id,takeStoredCard(p,'deck',selected.i).usage);}}if(q.deathRevive){for(let n=0;n<q.deathRevive&&p.field.includes(null);n++){const i=p.grave.findIndex(id=>soulById.get(id).soulClass==='seed');if(i<0)break;const {id,usage}=takeStoredCard(p,'grave',i),j=p.destroyed.indexOf(id);if(j>=0)p.destroyed.splice(j,1);summonId(id,usage);}}}
function bounce(s,side,f,def=0){const p=s.players[side];p.field[p.field.findIndex(x=>x?.uid===f.uid)]=null;if(f.token)return;p.handBonuses.push({id:f.id,index:p.hand.length,def,...usageRecord(f),direct:!!def});p.hand.push(f.id);}
export function fuse(s,side,uids,recipeId){
 main(s,side);const r=fusionOptions(s,side,uids).find(r=>r.id===recipeId);if(!r)fail('この素材ではフュージョンできません');
 const p=s.players[side],pair=uids.map(ref=>fusionMaterial(s,side,ref)),base=r.resonance?pair[r.baseIndex]:null;
 const fieldUid=base?.uid??uids.find(ref=>typeof ref==='number'),slot=p.field.findIndex(f=>f?.uid===fieldUid),materialIds=pair.map(f=>f.id);
 const original=base?{...base,effects:base.effects.map(e=>({...e})),attackedTargets:[...(base.attackedTargets||[])]}:null;
 for(let i=0;i<uids.length;i++){const ref=uids[i],keep=r.resonance&&i===r.baseIndex;
  if(typeof ref==='number'){if(!keep)remove(s,side,piece(s,side,ref));}
  else if(ref.graveIndex!==undefined){const {id,usage}=takeStoredCard(p,'grave',ref.graveIndex);const j=p.destroyed.indexOf(id);if(j>=0)p.destroyed.splice(j,1);putStoredCard(p,'grave',id,usage);p.used.push(id);}
  else{const {id,bonus}=takeHand(p,ref.handIndex);if(!keep)putStoredCard(p,'grave',id,bonus);p.used.push(id);}
 }
 const reserveUsage=!r.resonance?takeStoredCard(p,'reserve',p.reserve.indexOf(r.target)).usage:null;p.used.push(r.target);const f=instance(s,r.target);if(reserveUsage)restoreStrength(f,reserveUsage);if(!r.resonance&&info(f).soulClass==='mob')f.mobFusionTurn=s.turn;
 if(r.resonance){const freshUid=f.uid;Object.assign(f,original,{uid:freshUid,id:r.target});delete f.handIndex;delete f.graveIndex;f.summonTurn=original.summonTurn??s.turn;f.permanentAtk=(original.permanentAtk||0)+r.bonusATK;f.permanentDef=(original.permanentDef||0)+r.bonusDEF;f.resonanceAtk=r.bonusATK;f.resonanceDef=r.bonusDEF;f.strengthened=true;if(r.sameId){f.skillUsesUsed=0;f.skillTurn=-1;}}
 p.field[slot]=f;
 f.fusionStyle=r.resonance?r.fusionStyle:r.special?'mob':'soul';f.fusionPartnerIds=r.resonance?[pair[1-r.baseIndex].id]:[...materialIds];
 if(r.special){f.mobFusion=true;f.permanentAtk=25;f.permanentDef=25;s.fusionBanner={serial:f.uid,name:info(f).name,special:true};}
 else s.fusionBanner={serial:f.uid,name:info(f).name,special:false};
 if(p.fusionBonus&&(p.fusionBonus.expires===null||p.fusionBonus.expires>=s.turn)){const until=p.fusionBonus.persistent!==false?Infinity:s.turn;effect(f,'atk',p.fusionBonus.atk,until);effect(f,'def',p.fusionBonus.def,until);p.fusionBonus=null;}
 log(s,(r.resonance?'強化召喚 · ':r.special?'MOB SOUL FUSION · ':'SOUL FUSION · ')+info(f).name+(r.resonance?' · ATK/DEF +'+r.bonusATK:r.special?' · ATK +25 / DEF +25':''));
 if(!r.resonance){f.soulFusionTurn=s.turn;if(p.fusionAura?.turn===s.turn){effect(f,'atk',p.fusionAura.atk,s.turn);effect(f,'def',p.fusionAura.def,s.turn);}}
 emit(s,'fusion',{side,slot,uid:f.uid,id:f.id,attribute:attribute(f),attackType:info(f).attackType,materialIds,partnerIds:[...f.fusionPartnerIds],fusionStyle:f.fusionStyle,bonusATK:r.resonance?r.bonusATK:r.special?25:0,bonusDEF:r.resonance?r.bonusDEF:r.special?25:0,special:r.special,resonance:!!r.resonance,...stats(f)});
}
function reactionEligible(s,side,f){
 const p=s.pending;if(!p||p.side===side)return false;if(p.kind==='attack'&&has(piece(s,p.side,p.uid),'noAttackResponse'))return false;const timing=info(f).soulSkill.timing,q=skillPlan(f);if(q.selfAttackOnly&&p.kind==='attack'&&p.targetUid!==f.uid)return false;
 if(q.mixedResponse){if(p.kind==='attack')return p.targetUid===f.uid;if(p.kind==='skill'){const caster=p.caster||piece(s,p.side,p.uid),plan=skillPlan(caster);const elemental=plan.element?elementDefinition(info(caster)):undefined;return plan.target==='enemies'||plan.specified==='tagBuff'&&plan.both&&currentTags(f).includes(plan.tag)||elemental?.ops.some(op=>op.to==='enemies')||['targetUid','secondUid','selectedEnemyUid','swapEnemyUid',...(elemental?elemental.choices.filter(c=>c.zone==='enemy').map(c=>'el_'+c.key):[])].some(k=>String(p.options?.[k])===String(f.uid));}}
 if(p.kind==='skill')return timing==='skill-response'&&(!q.reverseBuffs||isStatRaisingPlan(skillPlan(p.caster||piece(s,p.side,p.uid)),elementDefinition(info(p.caster||piece(s,p.side,p.uid)))));
 if(p.kind==='defeat')return timing==='defeat-response'&&p.targetUid===f.uid;
 if(p.kind!=='attack'||timing!=='attack-response')return false;
 if(q.onlySelfResponse&&p.targetUid!==f.uid)return false;
 if(q.revision==='oct07'&&!q.redirectSelf&&!q.redirectOther)return live(s,side).some(x=>x.uid===p.targetUid);
 const a=piece(s,p.side,p.uid);if(has(a,'pierceGuard')&&(q.redirectSelf||q.redirectOther))return false;
 if(q.anyAttack)return true;if(q.guardAlly)return !!live(s,side).find(x=>x.uid===p.targetUid);if(q.redirectSelf)return true;
 if(q.redirectOther)return live(s,side).some(x=>x.uid!==p.targetUid)||!!q.fallbackDef;
 if(q.returnSelf&&q.cancelAttack)return true;
 return p.targetUid===f.uid;
}
export function skillSource(s,side,ref){
 if(typeof ref==='number'){const f=live(s,side).find(f=>f.uid===ref);if(f&&passive(f).handAttackCancel&&s.pending?.kind==='attack'&&s.pending.side!==side&&s.pending.targetUid===f.uid)return {...f,passiveReaction:true,reactionPlan:{revision:'oct07',cancelAttack:true,discardCost:1,duration:'turn'}};return f||null;}
 const i=ref?.handIndex,p=s.players[side],id=p.hand[i];if(!Number.isInteger(i)||i<0||!id||ref.id&&id!==ref.id)return null;
 return {id,uid:-(i+1),handIndex:i,handOrigin:true,effects:[],...usageRecord(storedUsage(p,'hand',i)),permanentAtk:0,permanentDef:0};
}
export const skillReference=f=>f.handOrigin?{handIndex:f.handIndex,id:f.id}:f.uid;
function resourcesAvailable(s,side,f){const rule=skillPlan(f);if(f.handOrigin&&['selfDestroyReviveMob','destroyRevive','clone'].includes(rule.oct15))return false;if(rule.handOnly&&!f.handOrigin)return false;if(rule.oct14==='randomDiscardBoth'&&(s.players[side].hand.length-(f.handOrigin?1:0)<1||!s.players[1-side].hand.length))return false;if(skillPlan(f).onlyFirstAttack&&(f.handOrigin?live(s,side).find(x=>x.uid===s.pending?.targetUid):f)?.targetedAttacks>1)return false;if(f.handOrigin&&['blood','promoteSelf'].includes(skillPlan(f).specified))return false;const q=skillPlan(f),p=s.players[side];if(q.summonLoneReserve&&(f.handOrigin||p.field.filter(Boolean).length!==1||!p.reserve.some(id=>soulById.get(id).soulClass===q.summonLoneReserve.class&&soulById.get(id).tags.includes(q.summonLoneReserve.tag))))return false;if(q.lifeCost&&p.life<=q.lifeCost)return false;if(q.discardCost&&p.hand.length-(f.handOrigin?1:0)<q.discardCost)return false;if(f.handOrigin&&q.draw&&p.deck.length<q.draw)return false;if((q.attributeSearch||q.scout)&&!p.deck.length)return false;if(q.recoverSeed&&!p.grave.some(id=>soulById.get(id).soulClass==='seed'))return false;return true;}
function skillTimingAllowed(s,side,f){if(skillPlan(f).selfAttackResponse&&(f.handOrigin||s.pending?.targetUid!==f.uid))return false;if(f.passiveReaction)return s.pending?.kind==='attack'&&s.pending.side!==side;
 if(s.pending?.kind==='attack'&&has(piece(s,s.pending.side,s.pending.uid),'noAttackResponse'))return false;
 if(s.pending){if(f.handOrigin){const pending=s.pending,t=info(f).soulSkill.timing;if(pending.side===side)return false;if(skillPlan(f).mixedResponse)return pending.kind==='attack'||pending.kind==='skill';if(pending.kind==='skill')return t==='skill-response'&&(!skillPlan(f).reverseBuffs||isStatRaisingPlan(skillPlan(pending.caster||piece(s,pending.side,pending.uid)),elementDefinition(info(pending.caster||piece(s,pending.side,pending.uid)))));if(pending.kind==='defeat')return t==='defeat-response'&&!!live(s,side).find(x=>x.uid===pending.targetUid);if(pending.kind==='attack'&&skillPlan(f).redirectOther&&has(piece(s,pending.side,pending.uid),'pierceGuard'))return false;return pending.kind==='attack'&&t==='attack-response'&&!!live(s,side).find(x=>x.uid===pending.targetUid);}return reactionEligible(s,side,f);}
 return s.phase==='main'&&s.active===side&&info(f).soulSkill.timing==='own-main';
}
export function skillBudget(s,side,ref){bindBattle(s,soulById);const f=skillSource(s,side,ref);if(!f)return null;if(f.passiveReaction)return {passive:false,reactivePassive:true,limit:0,used:0,remaining:Infinity};const passive=!!skillPlan(f).passive||info(f).soulSkill.timing==='passive',limit=skillUseLimits[info(f).soulClass]||1,used=usedSkills(f);return {passive,limit,used,remaining:Math.max(0,limit-used)};}
export function skillUnavailableReason(s,side,ref){const f=skillSource(s,side,ref);if(!f)return '発動元がありません';if(f.skillLost)return 'この個体はスキルを失っています';if(f.passiveLost)return 'この個体はスキルとパッシブを失っています';const budget=skillBudget(s,side,ref);if(budget.passive)return '自動発動（手動回数を消費しません）';if(s.winner!==null)return '対戦は終了しています';if(s.evolutionQueue?.length)return '条件進化を先に解決してください';if(!f.passiveReaction&&f.skillTurn===s.turn)return 'この個体はこのターン使用済み';if(!budget.remaining)return 'この個体の残り回数は0です';if(!f.passiveReaction&&f.effects.some(e=>e.key==='skillLock'&&(e.starts??0)<=s.turn))return 'スキル使用禁止中です';if(!f.passiveReaction&&s.players[side].teamEffects.some(e=>e.key==='skillRule'&&(e.starts??0)<=s.turn&&e.until>=s.turn&&(e.value==='all'||e.value==='field'&&!f.handOrigin||e.value==='hand'&&f.handOrigin||e.value==='attribute'&&!attribute(f).split('/').includes(e.attribute)||e.value==='destruction'&&!!(skillPlan(f).destroyTarget||skillPlan(f).instantKill||skillPlan(f).destroyTrigger))))return 'このターンのスキル制限中です';if(!resourcesAvailable(s,side,f))return '手札・ライフ等のコストまたは発動条件が不足しています';if(!skillTimingAllowed(s,side,f))return '今は発動タイミングではありません';if(skillChoices(s,side,ref).some(c=>!c.choices.length))return '条件を満たす対象がありません';return '';}
export const canSkill=(s,side,ref)=>!skillUnavailableReason(s,side,ref);
export const reactionOptions=(s,side)=>[...live(s,side),...s.players[side].hand.map((id,handIndex)=>skillSource(s,side,{handIndex,id}))].filter(f=>canSkill(s,side,skillReference(f)));
const option=(value,label)=>({value:String(value),label});
export function skillChoices(s,side,uid,selected={}){
 const f=skillSource(s,side,uid)||fail('発動するフィギュアがありません'),p=s.players[side],out=[];let q=skillPlan(f);
 const add=(key,label,choices)=>out.push({key,label,choices});
 if(q.echoGrave){const candidates=p.grave.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).soulSkill.timing==='attack-response'&&!skillPlan({id:x.id}).echoGrave);add('echoIndex','発動する墓地の攻撃対応スキル',candidates.map(x=>option(x.i,soulById.get(x.id).name)));const index=Number(selected.echoIndex??candidates[0]?.i),id=p.grave[index];if(id)q={...handPlan(skillPlan({id}),'attack-response'),echoSourceId:id};}
 if(['swapSelectedStat','pairedBuff'].includes(q.oct14)||q.oct14==='selfEnemySwapDef'&&f.handOrigin)add('allyUid','味方を選択',live(s,side).map(x=>option(x.uid,info(x).name)));
 if(['swapSelectedStat','pairedBuff','selfEnemySwapDef'].includes(q.oct14))add('targetUid','相手を選択',live(s,1-side).map(x=>option(x.uid,info(x).name)));
 if(['randomDiscardBoth','recycleSeeds'].includes(q.oct14)&&f.handOrigin)add('allyUid','強化する味方',live(s,side).map(x=>option(x.uid,info(x).name)));
 if(q.oct14==='recycleSeeds')for(const [i,id]of p.grave.entries())if(info({id}).soulClass==='seed')add('recycle'+i,info({id}).name+'を戻す',[option(0,'戻さない'),option(1,'デッキの下へ戻す')]);

 if(q.element)return [...out,...elementChoices(s,side,q.echoSourceId?{...f,id:q.echoSourceId,handOrigin:true}:f,soulById,selected)];if(q.specified==='promoteSelf')add('promoteId','召喚する主人公パーティーのミドル',p.reserve.filter(id=>soulById.get(id).soulClass===q.class&&soulById.get(id).tags.includes(q.tag)).map(id=>option(id,soulById.get(id).name)));
 if(q.summonLoneReserve)add('reserveId','召喚する草原のミドル',p.reserve.filter(id=>soulById.get(id).soulClass===q.summonLoneReserve.class&&soulById.get(id).tags.includes(q.summonLoneReserve.tag)).map(id=>option(id,soulById.get(id).name)));
 if(q.summon)add('summonRef','召喚するフィギュア',actionChoices(s,side,{mode:'summon',...q.summon},soulById,{ignoreSpace:q.selfSacrifice&&!f.handOrigin}).map(c=>option(c.value,c.label)));
 if(q.summonMany&&actionChoices(s,side,{mode:'summon',...q.summonMany},soulById,{ignoreSpace:!f.handOrigin}).length===0)add('summonRef','召喚可能な対象',[]);
 if(q.redirectEnemy)add('redirectUid','代わりに攻撃を受ける相手',live(s,1-side).filter(t=>t.uid!==s.pending?.uid).map(t=>option(t.uid,info(t).name)));
 if(q.controlSwap){add('swapAllyUid','入れ替える味方',live(s,side).filter(t=>q.swapSelfAllowed||t.uid!==f.uid).map(t=>option(t.uid,info(t).name)));add('swapEnemyUid','入れ替える相手',live(s,1-side).filter(t=>side!==1||!(s.cpuThemeTags?.length||s.cpuStrategy?.campaign)||s.players[side].original.includes(t.id)).map(t=>option(t.uid,info(t).name)));}
 if(q.multiSelect){const pool=live(s,q.target==='selectedEnemies'?1-side:side);add('targetUid','1体目（選択しないことも可能）',[...pool.map(t=>option(t.uid,info(t).name)),option(-1,'選択しない')]);add('secondUid','2体目（省略可）',[...pool.filter(t=>String(t.uid)!==String(selected.targetUid??pool[0]?.uid)).map(t=>option(t.uid,info(t).name)),option(-1,'選択しない')]);}
 if(q.fireCost)add('fireCostRef','墓地へ送る火属性', [...p.hand.map((id,i)=>({id,i})).filter(x=>(!f.handOrigin||x.i!==f.handIndex)&&soulById.get(x.id).attribute.split('/').includes('火')).map(x=>option('hand:'+x.i,soulById.get(x.id).name)),...live(s,side).filter(x=>attribute(x).split('/').includes('火')).map(x=>option('field:'+x.uid,info(x).name))]);
 if(q.selectedEnemyAtk)add('selectedEnemyUid','ATKを下げる相手',live(s,1-side).map(x=>option(x.uid,info(x).name)));
 if(q.transferStats)add('transferAmount','渡すATK / DEF',q.transferStats.map(n=>option(n,'+'+n+' / 自分 −'+n)));
 if(q.target==='ally')add('targetUid','味方を選択',live(s,side).map(x=>option(x.uid,info(x).name)));
 if(q.target==='enemySeed')add('targetUid','相手のシードを選択',live(s,1-side).filter(x=>info(x).soulClass==='seed').map(x=>option(x.uid,info(x).name)));
 if(q.supportCaster)add('allyUid','追加強化を受ける味方',live(s,side).map(x=>option(x.uid,info(x).name)));
 if(q.target==='enemy')add('targetUid','相手を選択',live(s,1-side).map(x=>option(x.uid,info(x).name)));
 if(q.redirectOther){const xs=live(s,side).filter(x=>x.uid!==s.pending?.targetUid);if(xs.length)add('targetUid','攻撃を受ける味方',xs.map(x=>option(x.uid,info(x).name)));}
 if(q.banishMiddleCost){for(let n=0;n<q.banishMiddleCost;n++)add('banish'+n,'除外するミドル '+(n+1),p.grave.map((id,i)=>({id,i})).filter(x=>info(x).soulClass==='middle'&&!Array.from({length:n},(_,k)=>String(selected['banish'+k])).includes(String(x.i))).map(x=>option(x.i,info(x).name)));}if(q.oct15==='clone'&&!p.field.includes(null))add('cloneSpace','クローンの空き枠',[]);
 if(q.discardCost)add('costHandIndex','追加コスト：墓地へ送る手札',p.hand.map((id,i)=>({id,i})).filter(x=>(!f.handOrigin||x.i!==f.handIndex)&&(!q.discardSeedOnly||info(x).soulClass==='seed')).map(x=>option(x.i,soulById.get(x.id).name)));
 if(q.recoverSeed)add('recoverIndex','墓地から戻すシード',p.grave.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).soulClass==='seed').map(x=>option(x.i,soulById.get(x.id).name)));
 if(q.attributeSearch)add('deckIndex','同じ属性のシードを探す',p.deck.map((id,i)=>({id,i})).filter(x=>sharesAttribute(soulById.get(x.id).attribute,info(f).attribute)).map(x=>option(x.i,soulById.get(x.id).name)));
 if(q.scout)add('deckIndex','上から3体の中から選択',p.deck.slice(0,3).map((id,i)=>option(i,soulById.get(id).name)));
 if(q.recycle){const candidates=p.destroyed.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).soulClass==='seed').map(x=>option(x.i,soulById.get(x.id).name));add('graveIndex','デッキに戻す撃破済みシード',candidates.length?candidates:[option(-1,'撃破済みのシードなし')]);}
 if(q.search){const seeds=p.hand.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).soulClass==='seed'&&(!f.handOrigin||x.i!==f.handIndex));add('handIndex','デッキ下へ戻すシード',seeds.map(x=>option(x.i,soulById.get(x.id).name)));const h=soulById.get(p.hand[Number(selected.handIndex??seeds[0]?.i)]);add('deckIndex','手札に加えるシード',p.deck.map((id,i)=>({f:soulById.get(id),i})).filter(({f})=>h&&(q.search==='attribute'?sharesAttribute(f.attribute,h.attribute):f.tags.some(t=>h.tags.includes(t)))).map(({f,i})=>option(i,f.name)));}
 if(q.replaceSeed)add('handIndex','代わりに召喚するシード',[option(-1,'召喚しない'),...p.hand.map((id,i)=>({id,i})).filter(x=>soulById.get(x.id).soulClass==='seed').map(x=>option(x.i,soulById.get(x.id).name))]);
 if(q.addTag)add('tag','追加するタグ',currentTags(f).map(t=>option(t,t)));
 if(q.removeTag){const target=live(s,1-side).find(x=>x.uid===Number(selected.targetUid))||live(s,1-side)[0];add('tag','無効にするタグ',target?currentTags(target).map(t=>option(t,t)):[]);}
 if(q.move)add('slot','移動先',p.field.map((x,i)=>option(i,(i+1)+'枠目'+(x?' · '+info(x).name:''))));
 for(const c of out)if(['targetUid','secondUid','allyUid','selectedEnemyUid','swapAllyUid','swapEnemyUid','redirectUid'].includes(c.key))c.choices=c.choices.filter(o=>{const target=s.players.flatMap(p=>p.field.filter(Boolean)).find(t=>String(t.uid)===o.value);return !target||targetableBySkill(target,side,s.players.findIndex(p=>p.field.includes(target)));});
 return out;
}
function checkedOptions(s,side,uid,options){const out={...options};for(const c of skillChoices(s,side,uid,out)){if(out[c.key]===undefined&&c.choices.length===1)out[c.key]=c.choices[0].value;if(out[c.key]===undefined&&['graveIndex','handIndex'].includes(c.key)&&c.choices.some(x=>x.value==='-1'))out[c.key]=-1;if(!c.choices.some(x=>x.value===String(out[c.key])))fail(c.label+'を選んでください');}return out;}
function debit(s,side,f){if(skillPlan(f).onceLost)f.skillLost=true;s.players[side].skillUsed=true;f.skillUsesUsed=usedSkills(f)+1;f.skillTurn=s.turn;if(f.handOrigin)rememberUsage(s.players[side],'grave',f.spentGraveIndex,f);log(s,info(f).name+'：'+info(f).soulSkill.name+' — '+(f.handOrigin?handSkillDescription(info(f)):info(f).soulSkill.description));emit(s,'skill',{side,id:f.id,attribute:attribute(f),attackType:info(f).attackType,uid:f.uid,name:info(f).soulSkill.name,effect:f.handOrigin?handSkillDescription(info(f)):info(f).soulSkill.description,fromHand:!!f.handOrigin});}
export function useSkill(s,side,uid,options={}){
 const reason=skillUnavailableReason(s,side,uid);if(reason)fail(reason);
 if(typeof options!=='object'||options===null)options={targetUid:options};
 const f=skillSource(s,side,uid),opts=checkedOptions(s,side,uid,options),p=s.players[side];let q=skillPlan(f);if(q.echoGrave){const id=p.grave[Number(opts.echoIndex)];q={...handPlan(skillPlan({id}),'attack-response'),echoSourceId:id};if(q.lifeCost&&p.life<=q.lifeCost)fail('ライフが不足しています');if(q.discardCost&&p.hand.length-(f.handOrigin?1:0)<q.discardCost)fail('手札コストが不足しています');}
 if(f.handOrigin&&q.target==='center'&&!p.field[1])fail('センターの味方が必要です');
 if(f.handOrigin&&q.target==='allies'&&!live(s,side).length)fail('場の味方が必要です');
 if(q.target==='attributeAllies'&&!q.heal&&!live(s,side).some(x=>sharesAttribute(attribute(x),info(f).attribute)))fail('同じ属性の味方が必要です');
 if(q.element){validateElement(s,side,q.echoSourceId?{...f,id:q.echoSourceId,handOrigin:true}:f,soulById,opts);opts.el_graveSeeds=p.grave.filter(id=>soulById.get(id).soulClass==='seed').length;}
 opts.graveSeedsBefore=p.grave.filter(id=>soulById.get(id).soulClass==='seed').length;if(q.discardAtkFactor)opts.discardedAtk=soulById.get(p.hand[Number(opts.costHandIndex)]).atk;
 // All validation precedes costs; no await or callback can interleave this commit.
 if(q.banishMiddleCost){const ix=Array.from({length:q.banishMiddleCost},(_,n)=>Number(opts['banish'+n]));if(new Set(ix).size!==ix.length)fail('異なるミドルを選んでください');for(const i of ix.sort((a,b)=>b-a)){const card=takeStoredCard(p,'grave',i);(p.banished??=[]).push(card.id);const j=p.destroyed.indexOf(card.id);if(j>=0)p.destroyed.splice(j,1);}}
 const removals=[...(f.handOrigin?[f.handIndex]:[]),...(q.discardCost?[Number(opts.costHandIndex)]:[]),...(q.fireCost&&opts.fireCostRef.startsWith('hand:')?[Number(opts.fireCostRef.slice(5))]:[])].sort((a,b)=>b-a);
 for(const index of removals){const card=takeHand(p,index);const gi=putStoredCard(p,'grave',card.id,card.bonus);if(f.handOrigin&&index===f.handIndex)f.spentGraveIndex=gi;p.used.push(card.id);}
 if(opts.handIndex!==undefined&&Number(opts.handIndex)>=0)opts.handIndex=Number(opts.handIndex)-removals.filter(i=>i<Number(opts.handIndex)).length;
 if(q.fireCost&&opts.fireCostRef.startsWith('field:'))remove(s,side,piece(s,side,Number(opts.fireCostRef.slice(6))));
 if(q.lifeCost)loseLife(s,side,q.lifeCost);
 if(f.handOrigin)f.uid=++s.serial;
 if(s.pending){if(f.passiveReaction){log(s,info(f).name+'：手札1枚で攻撃を無効化');emit(s,'passive',{side,id:f.id,uid:f.uid});}else debit(s,side,f);if(s.winner!==null)return;respond(s,side,q.echoSourceId?{...f,reactionPlan:q}:f,opts);return;}
 debit(s,side,f);if(s.winner!==null)return;s.pending={kind:'skill',side,uid:f.uid,caster:f.handOrigin||!live(s,side).includes(f)?f:null,options:opts};
 if(!reactionOptions(s,1-side).length)passReaction(s,1-side);
}
function applySkill(s,side,f,o){
 const applyEffect=effect;
 const skillEffect=(target,key,value,until)=>{const skill=info({id:skillPlan(f).echoSourceId||f.id}).soulSkill;applyEffect(target,key,value,statEffectUntil(skill,key,until));if(key==='ramp')target.effects.at(-1).statUntil=statEffectUntil(skill,'atk',s.turn);};
 if((!info(f).soulSkill.runtimePlan||skillPlan(f).element)&&applyElement(s,side,skillPlan(f).echoSourceId?{...f,id:skillPlan(f).echoSourceId,handOrigin:true}:f,soulById,o)){bindBattle(s,soulById);return;}
 const specified=skillPlan(f);if(specified.specified){const p=s.players[side];if(specified.specified==='promoteSelf'){const slot=p.field.indexOf(f),i=p.reserve.indexOf(o.promoteId);if(slot<0||i<0)return;remove(s,side,f,true);const stored=takeStoredCard(p,'reserve',i);const next=instance(s,o.promoteId);restoreStrength(next,stored.usage);p.field[slot]=next;p.used.push(next.id);emit(s,'summon',{side,id:next.id,slot,uid:next.uid,...stats(next)});return;}if(specified.specified==='blood'){skillEffect(f,'atk',s.players[1-side].grave.length*10,s.turn);remove(s,side,f,true);return;}if(['tagBuff','rain'].includes(specified.specified)){const tagged=(specified.both?[0,1]:[side]).flatMap(owner=>live(s,owner).filter(t=>currentTags(t).includes(specified.tag)&&affectedBySkill(t,side,owner)));if(consumeSkillShield(s,side,tagged))return;if(specified.specified==='rain')p.life=Math.min(400,p.life+p.hand.length*10);for(const t of tagged){if(specified.atk)skillEffect(t,'atk',specified.atk,s.turn);if(specified.def)skillEffect(t,'def',specified.def,s.turn);}return;}}
 const q=skillPlan(f),p=s.players[side],enemy=s.players[1-side];
 if(q.oct15==='destroyRevive'){for(let owner=0;owner<2;owner++)for(const t of [...live(s,owner)])if(affectedBySkill(t,side,owner)&&!consumeSkillShield(s,side,[t]))remove(s,owner,t,true,'skill',{side,uid:f.uid});queueAction(s,side,f.id,{mode:'summon',zones:['grave']});}
 if(q.oct15==='selfDestroyReviveMob'){remove(s,side,f,true,'skill',{side,uid:f.uid});if(!live(s,side).includes(f))queueAction(s,side,f.id,{mode:'summon',zones:['grave'],classes:['mob']});}
 if(q.oct15==='randomDestroy'){const pool=live(s,1-side).filter(t=>affectedBySkill(t,side,1-side));if(pool.length){const t=pool[Math.floor(Math.random()*pool.length)];if(!consumeSkillShield(s,side,[t]))remove(s,1-side,t,true,'skill',{side,uid:f.uid});}}
 if(q.oct15==='clone'&&p.field.includes(null)){const t=instance(s,f.id);t.token=true;t.permanentAtk=190-info(t).atk;t.permanentDef=190-info(t).def;p.field[p.field.indexOf(null)]=t;emit(s,'summon',{side,id:t.id,uid:t.uid,...stats(t)});}
 if(q.oct15==='enemyDrawFive'){const count=Math.max(0,5-enemy.hand.length);s.drawBatch={side:1-side,ids:[],discard:false};for(let i=0;i<count&&s.winner===null;i++)draw(s,1-side);finishDrawBatch(s);}
 if(q.enemyHeal)enemy.life=Math.min(400,enemy.life+q.enemyHeal);
 if(q.fusionAura){p.fusionAura={...q.fusionAura,turn:s.turn};for(const t of live(s,side))if(t.soulFusionTurn===s.turn){skillEffect(t,'atk',q.fusionAura.atk,s.turn);skillEffect(t,'def',q.fusionAura.def,s.turn);}}
 if(q.teamFusionLock)enemy.teamEffects.push({key:'teamFusionLock',until:expiresNextOpponent(s,side),starts:s.turn});
 if(q.oct14){const affected=['swapSelectedStat','selfEnemySwapDef','pairedBuff'].includes(q.oct14)?live(s,1-side).filter(t=>t.uid===Number(o.targetUid)):q.oct14==='mutualDestroyReturn'?live(s,1-side).filter(t=>t.uid===o.triggerUid):['lockAllAttackers','destroyLowDef','swapAllStats','destroyAll','lockOtherAttackers'].includes(q.oct14)?live(s,1-side).filter(t=>q.oct14!=='destroyLowDef'||stats(t).def<=q.threshold):[];if(consumeSkillShield(s,side,affected.filter(t=>affectedBySkill(t,side,1-side))))return;}if(q.oct14)applyOct14(s,side,f,q,o,{live,info,effect:skillEffect,stats,remove,draw,loseLife,finish,emit,affectedBySkill});const until=q.duration==='persistent'?Infinity:q.duration==='next-opponent'?expiresNextOpponent(s,side):s.turn;
 let targets=['selectedAllies','selectedEnemies'].includes(q.target)?live(s,q.target==='selectedAllies'?side:1-side).filter(t=>[Number(o.targetUid),Number(o.secondUid)].includes(t.uid)):q.target==='trigger'?live(s,1-side).filter(x=>x.uid===o.triggerUid):q.target==='ally'?live(s,side).filter(t=>t.uid===Number(o.targetUid)):['enemy','enemySeed'].includes(q.target)?live(s,1-side).filter(t=>t.uid===Number(o.targetUid)):q.target==='attributeAllies'?live(s,side).filter(x=>sharesAttribute(attribute(x),info(f).attribute)):q.target==='allies'?live(s,side):q.target==='enemies'?live(s,1-side):q.target==='center'?[p.field[1]].filter(Boolean):[f];
 targets=targets.filter(t=>affectedBySkill(t,side,s.players.findIndex(p=>p.field.includes(t))));
 if(q.filterAttributes)targets=targets.filter(t=>q.filterAttributes.some(a=>attribute(t).split('/').includes(a)));
 if(q.filterTag)targets=targets.filter(t=>currentTags(t).includes(q.filterTag));if(q.filterAttribute)targets=targets.filter(t=>attribute(t).split('/').includes(q.filterAttribute));
 const extraHostile=q.handDefDebuff?live(s,1-side):q.selectedEnemyAtk?live(s,1-side).filter(t=>t.uid===Number(o.selectedEnemyUid)):q.controlSwap?live(s,1-side).filter(t=>t.uid===Number(o.swapEnemyUid)):[];if(consumeSkillShield(s,side,[...targets,...extraHostile]))return;
 // A one-use team barrier cancels the hostile lowering skill as specified.
 if(targets.length&&(q.atk<0||q.def<0)){const i=enemy.teamEffects.findIndex(e=>e.key==='debuffShield'&&e.starts<=s.turn&&e.until>=s.turn&&(e.value==='both'||q.def<0));if(i>=0){enemy.teamEffects.splice(i,1);log(s,'低下スキルを無効化');return;}}
 if(q.discardAllHands)for(const owner of s.players)while(owner.hand.length){const card=takeHand(owner,0);putStoredCard(owner,'grave',card.id,card.bonus);}
 if(q.healIfFieldTag&&live(s,side).some(t=>currentTags(t).includes(q.healIfFieldTag.tag)))p.life=Math.min(400,p.life+q.healIfFieldTag.heal);if(q.suppressEnemyDefBuff)for(const t of live(s,1-side))if(affectedBySkill(t,side,1-side))skillEffect(t,'suppressDefBuff',true,s.turn);if(q.millEnemy&&enemy.deck.length)moveStoredCard(enemy,'deck',0,'grave');if(q.heal)p.life=Math.min(400,p.life+q.heal);
 const lockUntil=q.lockDuration==='persistent'?Infinity:q.lockDuration==='next-opponent'?expiresNextOpponent(s,side):typeof q.lockDuration==='number'?s.turn+q.lockDuration-1:s.turn;
 if(q.teamLock)for(const targetSide of q.lockSide==='both'?[0,1]:q.lockSide==='enemy'?[1-side]:[side])s.players[targetSide].teamEffects.push({key:'skillRule',value:q.teamLock,attribute:q.onlyAttribute,starts:s.turn,until:lockUntil});
 if(q.discardEnemyOne&&enemy.hand.length){const index=Math.floor(Math.random()*enemy.hand.length),card=takeHand(enemy,index);putStoredCard(enemy,'grave',card.id,card.bonus);}
 if(q.graveSeedHeal&&o.graveSeedsBefore>=q.graveSeedHeal.count)p.life=Math.min(400,p.life+q.graveSeedHeal.heal);
 const pairBonus=q.attributePairBonus&&q.attributePairBonus.attributes.every(a=>live(s,side).some(x=>attribute(x).split('/').includes(a)))?q.attributePairBonus:null;
 for(const t of live(s,side).filter(t=>affectedBySkill(t,side,side))){if(q.teamAtk)skillEffect(t,'atk',q.teamAtk,until);if(q.teamDef)skillEffect(t,'def',q.teamDef,until);}
 for(const t of targets){
  if(q.targetSkillLost){t.skillLost=true;log(s,info(t).name+'はスキルを失った');}
  if(q.tagBonus&&currentTags(t).includes(q.tagBonus.tag)){if(q.tagBonus.atk)skillEffect(t,'atk',q.tagBonus.atk,until);if(q.tagBonus.def)skillEffect(t,'def',q.tagBonus.def,until);}
  if(q.attackTeamGrowth)skillEffect(t,'attackTeamGrowth',q.attackTeamGrowth,s.turn);if(q.attackedGrowthTurn){skillEffect(t,'attackedGrowthTurn',q.attackedGrowthTurn,s.turn);t.permanentAtk+=q.attackedGrowthTurn.atk||0;t.permanentDef+=q.attackedGrowthTurn.def||0;}if(q.atk)skillEffect(t,'atk',q.atk,until);if(q.def)skillEffect(t,'def',q.def,until);if(pairBonus?.def)skillEffect(t,'def',pairBonus.def,until);if(q.setAtk!==undefined)skillEffect(t,'atkSet',q.setAtk,until);if(q.suppressBuff)skillEffect(t,'suppressBuff',true,until);
  const protectionUntil=q.protectionDuration==='turn'?s.turn:until;for(const key of ['skillUntargetable','skillImmune','attackHidden','indestructible','battleImmune'])if(q[key])skillEffect(t,key,q[key],protectionUntil);if(q.shieldCharges)skillEffect(t,'shieldCharges',q.shieldCharges,s.turn);if(q.firstGuardTurns)skillEffect(t,'firstAttackGuard',true,s.turn+q.firstGuardTurns-1);if(q.instantKill)skillEffect(t,'instantKill',true,until);if(q.killDiscard)skillEffect(t,'killDiscard',true,until);
  if(q.turnPoison)skillEffect(t,'turnPoison',q.turnPoison,Infinity);if(q.currentSkillLock)skillEffect(t,'skillLock',true,s.turn);
  if(q.untilAttackDef)skillEffect(t,'defUntilAttack',q.untilAttackDef,Infinity);
  if(q.cleanse)t.effects=t.effects.filter(e=>!(['atk','def','defUntilAttack'].includes(e.key)&&e.value<0));
  for(const k of ['pierceGuard','ignoreDef','ignoreDefOnTarget','equalKill','wildAttribute','eachTarget','laterAtk','ramp','killChain','firstKillChain','killBreak','killDraw','postMove','attribute'])if(q[k])skillEffect(t,k,q[k],q.revision==='oct07'&&k==='ramp'&&q.rampDuration==='persistent'?Infinity:s.turn);
  if(q.attacks)skillEffect(t,'maxAttacks',Math.max(q.attacks,...values(t,'maxAttacks')), q.attackDuration==='persistent'?Infinity:s.turn);if(q.sameTarget)skillEffect(t,'sameTarget',true,until);if(q.rampDuration==='persistent')skillEffect(t,'rampPersistent',true,until);if(q.noAttackResponse)skillEffect(t,'noAttackResponse',true,q.responseDuration==='turn'?s.turn:until);if(q.killHeal)skillEffect(t,'killHeal',q.killHeal,until);
  if(q.damageBonus){skillEffect(t,'damageBonus',q.damageBonus,s.turn);if(q.threshold)skillEffect(t,'threshold',q.threshold,s.turn);}
  if(q.survive)skillEffect(t,'survive',1,q.survivePersistent?Infinity:s.turn);
  for(const k of ['skillLock','fusionLock','attackOrFuse','skipBattle','lastAttack'])if(q[k]){skillEffect(t,k,true,q.revision==='oct07'?lockUntil:expiresNextOpponent(s,side));if(k==='skillLock'&&q.revision!=='oct07'&&q.duration!=='next-opponent')t.effects.at(-1).starts=s.turn+1;}
  if(q.addTag)skillEffect(t,'addTag',o.tag,s.turn);if(q.removeTag)skillEffect(t,'removeTag',o.tag,s.turn);
  if(q.musicFreedom&&currentTags(t).some(t=>['12','78'].includes(t)))skillEffect(t,'pierceGuard',true,s.turn);
  if(q.musicAtk&&currentTags(t).some(tag=>['12','78'].includes(tag)))skillEffect(t,'atk',q.musicAtk,s.turn);
 }
 if(q.transferStats&&targets[0]){const n=Number(o.transferAmount);for(const key of ['atk','def']){skillEffect(targets[0],key,n,until);skillEffect(f,key,-n,until);}}
 const support=q.supportCaster?(live(s,side).find(t=>t.uid===Number(o.allyUid))||f):f;
 if(q.copyStats&&targets[0]){const from=stats(targets[0]),to=stats(support);skillEffect(support,'atk',from.atk-to.atk,s.turn);skillEffect(support,'def',from.def-to.def,s.turn);}
 if(q.casterSkillImmune)skillEffect(support,'skillImmune',true,s.turn);if(q.skipOtherAllies)for(const t of live(s,side))if(t!==support)skillEffect(t,'skipBattle',true,s.turn);if(q.destroyTarget)for(const t of targets)remove(s,s.players.findIndex(p=>p.field.includes(t)),t,true,'skill',{side,uid:f.uid});
 if(q.selfDef)skillEffect(support,'def',q.selfDef,until);if(q.casterAttackHidden)skillEffect(support,'attackHidden',true,q.casterAttackHidden==='next-own'?s.turn+1:s.turn);if(q.casterIndestructible)skillEffect(support,'indestructible',true,expiresNextOpponent(s,side));if(q.triggerAtk){const t=live(s,1-side).find(t=>t.uid===o.triggerUid);if(t)skillEffect(t,'atk',q.triggerAtk,until);}if(q.selfAtk)skillEffect(support,'atk',q.selfAtk,until);if(q.skipCaster)skillEffect(support,'skipBattle',true,s.turn);
 if(q.nextOwnAtk){const next=s.turn+(s.active===side?2:1);support.effects.push({key:'futureAtk',value:q.nextOwnAtk,starts:next,until:next});}
 if(q.discardAtkFactor)skillEffect(support,'atk',o.discardedAtk*q.discardAtkFactor,until);
 if(q.ownCount){const rule=q.ownCount,n=live(s,side).filter(t=>rule.tag?currentTags(t).includes(rule.tag):attribute(t).split('/').includes(rule.attribute)).length;if(rule.atk)skillEffect(support,'atk',n*rule.atk,until);if(rule.def)skillEffect(support,'def',n*rule.def,until);}
 if(q.activateAura){const anchor=f.handOrigin?targets[0]:f;if(anchor)anchor.activatedAura=structuredClone(q.activateAura);}
 if(q.selectedEnemyAtk){const t=live(s,1-side).find(t=>t.uid===Number(o.selectedEnemyUid));if(t)skillEffect(t,'atk',q.selectedEnemyAtk,expiresNextOpponent(s,side));}
 if(q.casterEach)skillEffect(support,'eachTarget',true,s.turn);if(q.casterDamage)skillEffect(support,'damageBonus',q.casterDamage,s.turn);
 for(const key of ['debuffShield','damageShield','teamSurvive'])if(q[key])p.teamEffects.push({key,value:q[key],until:key==='teamSurvive'?s.turn:expiresNextOpponent(s,side),starts:key==='teamSurvive'||q.shieldNow?s.turn:s.turn+1});
 if(q.recycle&&Number(o.graveIndex)>=0){const id=p.destroyed.splice(Number(o.graveIndex),1)[0];moveStoredCard(p,'grave',p.grave.indexOf(id),'deck');}
 if(q.recoverSeed){const {id,usage}=takeStoredCard(p,'grave',Number(o.recoverIndex));const destroyed=p.destroyed.indexOf(id);if(destroyed>=0)p.destroyed.splice(destroyed,1);putStoredCard(p,'hand',id,usage);}
 if(q.attributeSearch||q.scout)moveStoredCard(p,'deck',Number(o.deckIndex),'hand');
 if(q.returnTargetDeck){const t=live(s,1-side).find(t=>t.uid===Number(o.targetUid));if(t&&affectedBySkill(t,side,1-side)){enemy.field[enemy.field.indexOf(t)]=null;if(!t.token)putStoredCard(enemy,info(t).soulClass==='seed'?'deck':'reserve',t.id,t);}}
 if(q.bounceEnemy)bounce(s,1-side,piece(s,1-side,Number(o.targetUid)));
 if(q.lifeDamage){loseLife(s,1-side,q.lifeDamage);emit(s,'hit',{side,id:f.id,damage:q.lifeDamage,life:enemy.life});if(enemy.life===0)finish(s,side,'スキルでライフ0');}
 if(q.draw){s.drawBatch={side,ids:[],discard:false};for(let i=0;i<q.draw&&s.winner===null;i++)draw(s,side);finishDrawBatch(s);}
 if(q.drawIfLow&&p.hand.length<=4)draw(s,side);
 if(q.search){const {id,usage}=takeStoredCard(p,'deck',Number(o.deckIndex)),back=takeHand(p,Number(o.handIndex));putStoredCard(p,'deck',back.id,back.bonus);putStoredCard(p,'hand',id,usage);}
 if(q.returnSelf){const slot=p.field.indexOf(f);bounce(s,side,f);if(q.replaceSeed&&Number(o.handIndex)>=0)place(s,side,Number(o.handIndex),slot);}
 if(q.discardEnemyHand)while(enemy.hand.length){const card=takeHand(enemy,0);putStoredCard(enemy,'grave',card.id,card.bonus);enemy.destroyed.push(card.id);}
 if(q.taunt)for(const t of targets)skillEffect(t,'taunt',true,s.turn);if(q.attackSkillLock)for(const t of targets)skillEffect(t,'attackSkillLock',true,s.turn);if(q.evadeTurn)skillEffect(f,'evadeAll',true,s.turn);
 if(q.graveTagBuff){const n=s.players.flatMap(p=>p.grave).filter(id=>soulById.get(id).tags.includes(q.graveTagBuff.tag)).length;const t=q.target==='ally'?targets[0]:f;skillEffect(t,'atk',n*q.graveTagBuff.atk,s.turn);skillEffect(t,'def',n*q.graveTagBuff.def,s.turn);}
 if(q.summonLoneReserve){const i=p.reserve.indexOf(o.reserveId),slot=p.field.indexOf(null);if(i>=0&&slot>=0&&live(s,side).length===1){const stored=takeStoredCard(p,'reserve',i);const unit=instance(s,o.reserveId);restoreStrength(unit,stored.usage);p.field[slot]=unit;p.used.push(unit.id);emit(s,'summon',{side,id:unit.id,uid:unit.uid,slot,...stats(unit)});}}
 if(q.handDefDebuff)for(const t of live(s,1-side))if(affectedBySkill(t,side,1-side))skillEffect(t,'def',-p.hand.length*q.handDefDebuff,until);
 if(q.controlSwap){const a=live(s,side).find(t=>t.uid===Number(o.swapAllyUid)),b=live(s,1-side).find(t=>t.uid===Number(o.swapEnemyUid));if(a&&b&&affectedBySkill(a,side,side)&&affectedBySkill(b,side,1-side)){const i=p.field.indexOf(a),j=enemy.field.indexOf(b);[p.field[i],enemy.field[j]]=[b,a];s.controlSwaps??=[];s.controlSwaps.push({until:s.turn,units:[{uid:a.uid,owner:side,slot:i},{uid:b.uid,owner:1-side,slot:j}]});bindBattle(s,soulById);}}
 if(q.selfSacrifice&&!f.handOrigin)remove(s,side,f);
 if(q.summon){const c=actionChoices(s,side,{mode:'summon',...q.summon},soulById).find(c=>c.value===o.summonRef);if(c)spawnActionCard(s,side,c,q.summon.bonus,q.summon.resetSkills);}
 if(q.summonMany)queueAction(s,side,f.id,{mode:'summon',...q.summonMany});
 if(q.evolveSelf&&p.reserve.includes(q.evolveSelf)){const slot=f.handOrigin?p.field.indexOf(null):p.field.indexOf(f);if(slot>=0){if(!f.handOrigin)remove(s,side,f);const stored=takeStoredCard(p,'reserve',p.reserve.indexOf(q.evolveSelf));const next=instance(s,q.evolveSelf);restoreStrength(next,stored.usage);p.field[slot]=next;p.used.push(next.id);emit(s,'summon',{side,id:next.id,uid:next.uid,slot,...stats(next)});}}
 if(q.loseAbilities){f.passiveLost=true;delete f.activatedAura;if(f.handOrigin)rememberUsage(p,'grave',f.spentGraveIndex,f);}
 if(q.fusionBonus)p.fusionBonus={...q.fusionBonus,persistent:statEffectUntil(info(f).soulSkill,'atk',s.turn)===Infinity,expires:q.fusionBonus.turnOnly?s.turn:Infinity};
 if(q.revealFusion){const found=fusionPairs(s,side).flatMap(pair=>fusionOptions(s,side,pair));p.revealed=[...new Set(found.map(r=>r.target))];p.revealTurn=s.turn;}
}
export function passReaction(s,side){
 const pending=s.pending;if(!pending||side===pending.side)fail('対応の確認待ちではありません');s.pending=null;
 if(pending.kind==='skill')applySkill(s,pending.side,pending.caster||piece(s,pending.side,pending.uid),pending.options);
 else if(pending.kind==='attack')resolveCombat(s,pending);
 else if(pending.kind==='defeat'){const targetSide=pending.targetSide??side,d=piece(s,targetSide,pending.targetUid);const waiting=remove(s,targetSide,d,true,'battle',{side:pending.side,uid:pending.uid});if(waiting)s.evolutionQueue.at(-1).combat=pending;else afterCombat(s,pending,!live(s,targetSide).some(f=>f.uid===d.uid));}
}
function respond(s,side,f,o){
 const pending=s.pending,q=skillPlan(f),opposingCaster=pending.kind==='skill'?(pending.caster||piece(s,pending.side,pending.uid)):null;s.pending=null;
 if(q.revision==='oct07'){
  applySkill(s,side,f,{...o,triggerUid:pending.uid});
  if(s.winner!==null)return;
  if(pending.kind==='skill'&&q.cancelSkill){if(q.copyCancelledBuff){const original=skillPlan(opposingCaster);for(const key of ['atk','def','attacks','ramp','survive'])if(original[key]>0)effect(f,key==='attacks'?'maxAttacks':key,original[key],statEffectUntil(info(opposingCaster).soulSkill,key,s.turn));}if(passive(opposingCaster)?.cancelledDef)opposingCaster.permanentDef+=passive(opposingCaster).cancelledDef;log(s,'相手のソウルスキルを無効化');return;}
  if(pending.kind==='attack'&&q.cancelAttack){log(s,'攻撃を無効化');emit(s,'guard',{side,id:f.id,label:'攻撃を無効化！'});afterCombat(s,pending,false);if(q.endEnemyBattle)forceEndBattle(s);return;}
  if(pending.kind==='attack'){if(!live(s,pending.side).some(a=>a.uid===pending.uid)){afterCombat(s,pending,false);return;}if(q.redirectEnemy){pending.targetUid=Number(o.redirectUid);pending.targetSide=1-side;pending.damageBoth=!!q.damageBoth;}if(q.redirectSelf)pending.targetUid=f.uid;pending.combatDef=q.combatDef||0;pending.noDamage=!!q.noDamage;resolveCombat(s,pending);return;}
  if(pending.kind==='skill'){applySkill(s,pending.side,opposingCaster,pending.options);return;}
 }

 if(pending.kind==='skill'&&q.reverseBuffs){const caster=pending.caster||piece(s,pending.side,pending.uid);reverseStatIncreases(s,()=>applySkill(s,pending.side,caster,pending.options));bindBattle(s,soulById);return;}
 if(pending.kind==='attack'&&(q.guardAlly||q.evadeTurn)){const target=piece(s,side,pending.targetUid);if(q.guardAlly)effect(target,'def',q.guardAlly,Infinity);if(q.evadeTurn)effect(target,'evadeAll',true,s.turn);resolveCombat(s,pending);return;}
 if(pending.kind==='skill'){
  if(q.cancelSkill){applySkill(s,side,f,o);log(s,'相手のソウルスキルを無効化');return;}
  const caster=pending.caster||piece(s,pending.side,pending.uid),original=skillPlan(caster);
  if(q.redirectSkill&&original.target==='enemy'){pending.options.targetUid=f.uid;applySkill(s,pending.side,caster,pending.options);}
  else log(s,'対象変更できないスキルを無効化');return;
 }
 if(pending.kind==='defeat'){bounce(s,side,f.handOrigin?piece(s,side,pending.targetUid):f,q.nextSummonDef||0);afterCombat(s,pending,true);return;}
 if(q.returnSelf)bounce(s,side,f);
 if(q.move){const p=s.players[side],i=p.field.indexOf(f),j=Number(o.slot);[p.field[i],p.field[j]]=[p.field[j],p.field[i]];}
 if(q.heal)s.players[side].life=Math.min(400,s.players[side].life+q.heal);
 if(q.lifeDamage){const enemy=s.players[1-side];loseLife(s,1-side,q.lifeDamage);emit(s,'hit',{side,id:f.id,damage:q.lifeDamage,life:enemy.life});if(!enemy.life){finish(s,side,'反撃でライフ0');return;}}
 if(q.cancelAttack){log(s,'攻撃を無効化');emit(s,'guard',{side,id:f.id,label:'攻撃を無効化！'});afterCombat(s,pending,false);return;}
 if(q.redirectSelf)pending.targetUid=f.uid;
 if(q.redirectOther&&o.targetUid!==undefined)pending.targetUid=Number(o.targetUid);
 if(q.specified==='counterAtk')effect(piece(s,pending.side,pending.uid),'atk',q.atk,s.turn);
 pending.combatDef=q.combatDef||(q.fallbackDef&&o.targetUid===undefined?q.fallbackDef:0)||0;
 pending.noDamage=!!q.noDamage;pending.survive=!!q.combatSurvive;resolveCombat(s,pending);
}
export const canBeginBattle=(s,side)=>s.turn>1&&s.winner===null&&!s.pending&&!s.evolutionQueue?.length&&s.phase==='main'&&s.active===side;
export function beginBattle(s,side){main(s,side);if(s.turn<=1)fail('先攻の最初のターンはバトルフェイズへ進めません');s.phase='battle';log(s,s.players[side].name+'のバトルフェイズ');emit(s,'battle',{side});}
// Explicit caps remain binding when other skills grant more attacks or kill-chain credit.
export const attackLimit=p=>Math.min(...values(p,'attackCap'),has(p,'eachTarget')?3:Math.max(Number(value(p,'maxAttacks')||passive(p)?.attacks||1),passiveBonus(p,soulById).attacks||1)+p.extra);
export function canAttack(s,side,a,d){bindBattle(s,soulById);
 if(s.turn<=1||s.winner!==null||s.pending||s.evolutionQueue?.length||s.phase!=='battle'||s.active!==side||!a||!d||has(a,'skipBattle')||has(d,'attackHidden')||passive(d)?.hiddenWithAllies&&live(s,1-side).length>1)return false;
 if(mobFusionAttackLocked(s,a))return false;
 if(has(a,'eachTarget')&&a.attackedTargets.includes(d.uid))return false;
 if((!has(a,'eachTarget')||has(a,'attackCap'))&&a.attacks>=attackLimit(a))return false;
 if(live(s,1-side).some(t=>has(t,'taunt')||passive(t)?.taunt)&&!has(d,'taunt')&&!passive(d)?.taunt)return false;
 if(a.chainOnly&&a.lastTarget===d.uid)return false;if(has(a,'sameTarget')&&a.lastTarget!==null&&a.lastTarget!==undefined&&a.lastTarget!==d.uid)return false;
 if(has(a,'lastAttack')&&live(s,side).some(x=>x.uid!==a.uid&&!has(x,'skipBattle')&&!has(x,'lastAttack')&&live(s,1-side).some(t=>canAttack(s,side,x,t))))return false;
 return true;
}
export function attack(s,side,uid,targetUid){
 const a=piece(s,side,uid),d=piece(s,1-side,targetUid);if(!canAttack(s,side,a,d))fail('この攻撃はできません（攻撃回数・対象・行動制限を確認）');
 s.moveChoice=null;d.targetedAttacks=(d.targetedAttacks||0)+1;a.attacks++;a.attackedTargets.push(d.uid);a.lastTarget=d.uid;clear(a,'defUntilAttack');
 const growth=passive(a)?.attackGrowth;
 if(growth){a.permanentAtk+=growth.atk;a.permanentDef+=growth.def;}if(has(a,'attackSkillLock'))effect(d,'skillLock',true,s.turn);
 if(has(a,'ramp')){const ramp=a.effects.filter(e=>e.key==='ramp').at(-1);effect(a,'atk',ramp.value,ramp.statUntil===null?Infinity:ramp.statUntil??(has(a,'rampPersistent')?Infinity:s.turn));}if(passive(a)?.attackRamp)effect(a,'atk',info(a).passive.attackRamp,s.turn);
 s.pending={kind:'attack',side,uid,targetUid,combatDef:0,noDamage:false,survive:false};
 emit(s,'attack',{side,id:a.id,attribute:attribute(a),targetId:d.id,uid,targetUid,slot:s.players[side].field.indexOf(a),targetSlot:s.players[1-side].field.indexOf(d),atk:stats(a).atk+(a.attacks>=2?Number(value(a,'laterAtk')||0):0),def:stats(d).def,attackType:info(a).attackType});
 if(growth&&(growth.atk||growth.def))passiveReceipt(s,a,side,[growth.atk?'ATK '+statDelta(growth.atk):'',growth.def?'DEF '+statDelta(growth.def):''].filter(Boolean).join(' / '));
 log(s,info(a).name+' → '+info(d).name+'へ攻撃宣言');if(!reactionOptions(s,1-side).length)passReaction(s,1-side);
}
function resolveCombat(s,event){
 const defenderSide=event.targetSide??1-event.side,a=piece(s,event.side,event.uid),d=piece(s,defenderSide,event.targetUid),enemy=s.players[defenderSide];
 const atk=stats(a).atk+combatBonus(a,d,soulById)+(a.attacks>=2?Number(value(a,'laterAtk')||0):0);
 const ignore=has(a,'ignoreDef')||has(d,'ignoreDefOnTarget');
 const def=Math.max(0,(ignore?info(d).def+d.permanentDef+values(d,'def').filter(v=>v<0).reduce((a,b)=>a+b,0)+sum(d,'defUntilAttack')+passiveBonus(d,soulById).def:stats(d).def)+(ignore?0:event.combatDef||0));
 const ward=d.effects.find(e=>e.key==='shieldCharges'&&e.value>0);if(ward){ward.value--;emit(s,'guard',{side:defenderSide,id:d.id,label:'残り '+ward.value+'回 · 無効化'});afterCombat(s,event,false);return;}
 if(has(d,'evadeAll')){log(s,info(d).name+'は攻撃を回避');afterCombat(s,event,false);return;}
 if(passive(d)?.evadeOnce&&d.evadeTurn!==s.turn){d.evadeTurn=s.turn;passiveReceipt(s,d,defenderSide,'攻撃を回避');afterCombat(s,event,false);return;}
 event.attackConnected=true;if(passive(a)?.hitDefDown)effect(d,'def',-passive(a).hitDefDown,Infinity);const firstGuard=(passive(d)?.firstAttackGuard||has(d,'firstAttackGuard'))&&d.receivedAttackTurn!==s.turn;d.receivedAttackTurn=s.turn;
 if(has(a,'instantKill')){remove(s,defenderSide,d,true,'skill',{side:event.side,uid:a.uid});afterCombat(s,event,!live(s,defenderSide).includes(d));return;}
 const destroyed=atk>def||(atk===def&&has(d,'equalKill'));
 if(!destroyed){const loss=def>atk?Math.min(10,stats(d).def):0;d.permanentDef-=loss;for(const e of d.effects)if(e.key==='defSet')e.value=Math.max(0,e.value-loss);log(s,info(d).name+'が防御 · ダメージ0'+(loss?' / DEF −'+loss:''));emit(s,'guard',{side:1-event.side,id:d.id,label:loss?'ガード！ DEF −'+loss:'ガード！',atk,def,defLoss:loss,remainingDef:stats(d).def});afterCombat(s,event,false);return;}
 const difference=Math.max(0,atk-def);let damage=difference+(difference>=Number(value(a,'threshold')||0)?Number(value(a,'damageBonus')||0):0);
 const shield=enemy.teamEffects.findIndex(e=>e.key==='damageShield'&&e.starts<=s.turn&&e.until>=s.turn);
 if(event.noDamage||shield>=0){damage=0;if(!event.noDamage&&shield>=0)enemy.teamEffects.splice(shield,1);}
 const reduction=enemy.teamEffects.findIndex(e=>e.key==='damageReduce'&&e.starts<=s.turn&&e.until>=s.turn);if(damage>0&&reduction>=0){damage=Math.max(0,damage-enemy.teamEffects[reduction].value);enemy.teamEffects.splice(reduction,1);}
 loseLife(s,defenderSide,damage);if(event.damageBoth)loseLife(s,1-defenderSide,damage);log(s,`${info(a).name} → ${info(d).name} · 差分 ${difference} / LIFE −${damage}`);emit(s,'hit',{side:event.side,id:a.id,targetId:d.id,targetUid:d.uid,targetSlot:enemy.field.indexOf(d),damage,life:enemy.life,atk,def});
 if(passive(d)?.battleSurviveCost&&d.survivedTurn!==s.turn){d.survivedTurn=s.turn;d.permanentDef-=passive(d).battleSurviveCost;passiveReceipt(s,d,defenderSide,'DEF −'+passive(d).battleSurviveCost+'で場に残る');afterCombat(s,event,false);return;}const team=enemy.teamEffects.findIndex(e=>e.key==='teamSurvive'&&e.until>=s.turn);
 const auraGuard=passiveBonus(d,soulById).battleGuard&&d.guardUsedTurn!==s.turn;if(auraGuard)d.guardUsedTurn=s.turn;
 if(passive(d).surviveStrongerAtk&&stats(a).atk>stats(d).atk){afterCombat(s,event,false);return;}if(auraGuard||has(d,'indestructible')||has(d,'battleImmune')||firstGuard||(passive(d)?.summonGuard&&d.summonTurn===s.turn)||event.survive||has(d,'survive')||team>=0){if(!event.survive&&!has(d,'indestructible')&&!has(d,'battleImmune')&&!firstGuard){if(has(d,'survive'))clear(d,'survive');else if(team>=0)enemy.teamEffects.splice(team,1);}log(s,info(d).name+'の撃破を無効化');afterCombat(s,event,false);return;}
 s.pending={...event,kind:'defeat',defeatHeal:d.effects.find(e=>e.key==='defeatHeal')||null};
 if(!reactionOptions(s,1-event.side).length)passReaction(s,1-event.side);
}
function afterCombat(s,event,destroyed){
 const hurtSide=event.targetSide??1-event.side,defender=live(s,hurtSide).find(f=>f.uid===event.targetUid);
 if(event.attackConnected&&defender){const g=passive(defender)?.hurtGrowth||0;defender.permanentAtk+=g;if(g)passiveReceipt(s,defender,hurtSide,'被弾で ATK '+statDelta(g));}
 bindBattle(s,soulById);
 const a=live(s,event.side).find(x=>x.uid===event.uid);if(a){
  if((event.attackConnected&&passive(a)?.attackDiscard||destroyed&&has(a,'killDiscard'))&&s.players[1-event.side].hand.length){const p=s.players[1-event.side],card=takeHand(p,0);putStoredCard(p,'grave',card.id,card.bonus);}
  if(destroyed){const g=passive(a).killGrowth;if(g){a.permanentAtk+=g.atk;a.permanentDef+=g.def;loseLife(s,1-event.side,g.damage);if(s.players[1-event.side].life===0)finish(s,event.side,'スキルでライフ0');}if(passive(a)?.killAction)queueAction(s,event.side,a.id,passive(a).killAction);if(passive(a)?.killDraw&&s.players[1-event.side].life>0)draw(s,event.side);if(passive(a)?.killEvolve){a.killCount=(a.killCount||0)+1;const rule=passive(a).killEvolve,p=s.players[event.side];if(a.killCount>=rule.count&&p.reserve.includes(rule.target)){const slot=p.field.indexOf(a);remove(s,event.side,a);const stored=takeStoredCard(p,'reserve',p.reserve.indexOf(rule.target));const next=instance(s,rule.target);restoreStrength(next,stored.usage);p.field[slot]=next;p.used.push(next.id);emit(s,'summon',{side:event.side,id:next.id,uid:next.uid,slot,...stats(next)});}}const heal=Number(passive(a)?.killHeal||0)+Number(value(a,'killHeal')||0)+Number(value(a,'nextAttackHeal')||0)+Number(value(a,'nextKillHeal')||0);if(heal)s.players[event.side].life=Math.min(400,s.players[event.side].life+heal);clear(a,'nextKillHeal');if(event.defeatHeal){const p=s.players[event.defeatHeal.sourceSide];p.life=Math.min(400,p.life+event.defeatHeal.value);}
   if(has(a,'killChain')||(has(a,'firstKillChain')&&a.attacks===1)){a.extra++;a.chainOnly=true;}
   if(has(a,'killBreak'))for(const t of live(s,1-event.side))effect(t,'def',-value(a,'killBreak'),s.turn);
   if(has(a,'killDraw')&&s.players[1-event.side].life>0)draw(s,event.side);
  }
  clear(a,'nextAttackHeal');
  if(has(a,'postMove')){s.moveChoice={side:event.side,uid:a.uid,mode:value(a,'postMove')};}
 }
 if(s.endBattleAfterActions&&!s.evolutionQueue?.length&&!s.pending){delete s.endBattleAfterActions;forceEndBattle(s);}if(s.winner===null&&s.players[1-event.side].life<=0)finish(s,event.side,'ライフ0');else if(s.winner===null&&s.players[event.side].life<=0)finish(s,1-event.side,'ライフ0');
}
export function moveAfterAttack(s,side,uid,slot){
 const m=s.moveChoice;if(!m||m.side!==side||m.uid!==uid||s.pending)fail('攻撃後の移動タイミングではありません');
 const p=s.players[side],f=piece(s,side,uid),other=p.field[slot];if(slot<0||slot>2||!Number.isInteger(slot))fail('移動先を選択してください');
 if(m.mode==='unattacked'&&(!other||other.uid===uid||other.attacks>0))fail('まだ攻撃していない別の味方を選んでください');
 const i=p.field.indexOf(f);[p.field[i],p.field[slot]]=[p.field[slot],p.field[i]];s.moveChoice=null;log(s,info(f).name+'の位置を変更');
}
function forceEndBattle(s){if(s.winner!==null||s.phase!=='battle')return;if(s.pending||s.evolutionQueue?.length){s.endBattleAfterActions=true;return;}s.players[s.active].teamEffects=s.players[s.active].teamEffects.filter(e=>e.key!=='mustAttack');endTurn(s,s.active);}
export function canEndTurn(s,side){if(s.players[side].teamEffects.some(e=>e.key==='mustAttack'&&e.starts<=s.turn&&e.until>=s.turn)&&live(s,side).some(a=>a.attacks===0&&live(s,1-side).some(d=>canAttack(s,side,a,d))))return false;return s.winner===null&&!s.pending&&!s.evolutionQueue?.length&&s.active===side&&(s.phase==='battle'||(s.turn===1&&s.phase==='main'));}
export function endTurn(s,side){if(!canEndTurn(s,side))fail('対応完了後、バトルフェイズから終了できます（先攻1ターン目はメインから終了可能）');for(const owner of [0,1]){const p=s.players[owner];for(const t of [...live(s,owner)])if(has(t,'destroyAtEnd'))remove(s,owner,t,true);for(const i of (p.handBonuses||[]).filter(b=>b.expiresHandTurn===s.turn).map(b=>b.index).sort((a,b)=>b-a)){const card=takeHand(p,i);putStoredCard(p,'grave',card.id,card.bonus);}}emit(s,'end',{side});s.moveChoice=null;s.active=1-side;startTurn(s);}
export function fusionReadyMaterials(s,side){const field=new Set(),hand=new Set();for(const pair of fusionPairs(s,side))if(fusionOptions(s,side,pair).length)for(const ref of pair){if(typeof ref==='number')field.add(ref);else if(Number.isInteger(ref.handIndex))hand.add(ref.handIndex);}return {field,hand};}
export function fusionReadyUids(s,side){const ready=new Set(),field=live(s,side);for(let i=0;i<field.length;i++)for(let j=i+1;j<field.length;j++)if(fusionOptions(s,side,[field[i].uid,field[j].uid]).length){ready.add(field[i].uid);ready.add(field[j].uid);}return ready;}
export function cpuOptions(s,side,uid){const o={};for(const spec of skillChoices(s,side,uid,o)){const c=skillChoices(s,side,uid,o).find(c=>c.key===spec.key);o[c.key]=(c.choices.find(x=>x.value!=='-1')||c.choices[0])?.value;}return o;}
export function cpuRespond(s){if(!s.pending||s.pending.side===1)return;if(!cpuActionAllowed(s,'reaction')){passReaction(s,1);return;}const options=reactionOptions(s,1),priority=s.cpuStrategy?.responsePriorityIds;if(priority?.length)options.sort((a,b)=>Number(priority.includes(b.id))-Number(priority.includes(a.id)));for(const f of options){if(s.cpuStrategy?.lesson==='reaction-timing'&&!skillPlan(f).cancelAttack)continue;try{useSkill(s,1,skillReference(f),cpuOptions(s,1,skillReference(f)));recordCpuAction(s,'reaction');return;}catch{}}passReaction(s,1);}
function cpuValue(s,f){const q=s.cpuStrategy||{atk:1,def:1};return (q.focusIds?.includes(f.id)?300:0)+f.atk*q.atk+f.def*q.def+f.tags.filter(t=>(s.cpuThemeTags||[]).includes(t)).length*25;}
function cpuSkillValue(s,f){const q=skillPlan(f),kind=s.cpuStrategy?.skill;return (kind==='heal'&&(q.heal||passive(f)?.killHeal)?100:kind==='draw'&&(q.draw||q.scout||q.attributeSearch)?100:kind==='control'&&(q.fusionLock||q.skillLock||q.targetSkillLost||q.returnTargetDeck||q.bounceEnemy||q.atk<0||q.def<0)?100:kind==='support'&&(q.target==='allies'||q.specified==='tagBuff'||q.specified==='rain')?100:kind==='attack'&&(q.atk>0||q.attacks||q.lifeDamage)?100:0)+cpuValue(s,info(f))/10+(s.cpuStrategy?.skillFocusIds?.includes(f.id)?95:0);}
export function cpuMain(s){
 main(s,1);const p=s.players[1];let actions=0;
 while(actions++<20){while(p.hand.some((id,i)=>canSummonHand(s,1,i))&&p.field.includes(null))summon(s,1,p.hand.map((id,i)=>({id,i})).filter(x=>canSummonHand(s,1,x.i)).sort((a,b)=>cpuValue(s,soulById.get(b.id))-cpuValue(s,soulById.get(a.id)))[0].i,p.field.indexOf(null));let best=null;
  if(!cpuActionAllowed(s,'fusion'))break;for(const uids of fusionPairs(s,1))for(const r of fusionOptions(s,1,uids)){if(s.cpuStrategy?.seedOnly&&(!r.resonance||soulById.get(r.target).soulClass!=='seed'))continue;const f=soulById.get(r.target),q=s.cpuStrategy,plan=q?.prioritySpecialFusion;
   if(plan&&s.turn<plan.normalFallbackTurn&&p.life>=120){
    if(r.target===plan.target&&!r.special||r.target!==plan.target&&uids.some(ref=>plan.partners.includes(fusionMaterial(s,1,ref)?.id)))continue;
   }
   const score=cpuValue(s,f)+(r.resonance?r.bonusATK+r.bonusDEF:(r.special?240:180))+(q?.fusionPriorities?.[r.target]||0)+(r.special&&plan?.target===r.target?200:0);if(!best||score>best.score)best={r,uids,score};}
  if(!best)break;fuse(s,1,best.uids,best.r.id);recordCpuAction(s,'fusion');
 }
 cpuSkill(s);
}
export function cpuSkill(s){if(!cpuActionAllowed(s,'skill'))return false;const p=s.players[1];if(s.winner!==null||s.pending||s.evolutionQueue?.length||s.active!==1||s.phase!=='main')return false;
 const casters=[...live(s,1),...p.hand.map((id,handIndex)=>skillSource(s,1,{handIndex,id}))].filter(f=>canSkill(s,1,skillReference(f)));
 for(const f of casters.sort((a,b)=>cpuSkillValue(s,b)-cpuSkillValue(s,a)||Number(a.handOrigin)-Number(b.handOrigin))){try{useSkill(s,1,skillReference(f),cpuOptions(s,1,skillReference(f)));recordCpuAction(s,'skill');return true;}catch{}}return false;
}
export function cpuAttack(s){
 if(s.pending)fail('対応スキルを確認してください');
 for(const a of live(s,1).sort((a,b)=>stats(b).atk-stats(a).atk))for(const d of live(s,0).sort((a,b)=>s.cpuStrategy?.target==='threat'?stats(b).atk-stats(a).atk:stats(a).def-stats(b).def))if(canAttack(s,1,a,d)){attack(s,1,a.uid,d.uid);return;}
 endTurn(s,1);
}

export function evolutionOptions(s){const e=s.evolutionQueue?.[0];if(!e||s.winner!==null)return {event:null,costs:[]};const p=s.players[e.side];if(e.kind==='replacement')return {event:e,costs:p.reserve.map((id,i)=>({id,value:'reserve:'+i})).filter(x=>info(x).soulClass==='middle')};if(e.kind==='oct07')return {event:e,costs:actionChoices(s,e.side,e.rule,soulById)};if(e.kind==='revive')return {event:e,costs:p.grave.map((id,i)=>({id,value:'grave:'+i})).filter(x=>x.id!==e.source&&soulById.get(x.id).attribute.split('/').includes(e.attribute))};const valid=id=>!e.tag||soulById.get(id).tags.includes(e.tag);const costs=p.hand.map((id,i)=>({value:'hand:'+i,id})).filter(x=>valid(x.id));if(e.field)for(const f of p.field.filter(Boolean))if(valid(f.id))costs.push({value:'field:'+f.uid,id:f.id});return {event:e,costs};}
function finishDeferred(s){if(!s.evolutionQueue?.length&&s.endBattleAfterActions&&!s.pending){delete s.endBattleAfterActions;forceEndBattle(s);}if(!s.evolutionQueue?.length&&s.deferredResult){const {side,reason}=s.deferredResult;finish(s,side,reason);}}
export function resolveEvolution(s,side,costs=null){const {event:e,costs:allowed}=evolutionOptions(s);if(!e||e.side!==side)fail('条件進化の選択待ちではありません');if(e.kind==='replacement'){if(costs!==null&&(!Array.isArray(costs)||costs.length!==2||new Set(costs).size!==2||costs.some(v=>!allowed.some(c=>c.value===v))))fail('肩代わりするミドルを2体選んでください');s.evolutionQueue.shift();const t=live(s,side).find(f=>f.uid===e.uid);if(t){if(costs===null)remove(s,side,t,true,e.cause,e.attacker,true);else for(const i of costs.map(v=>Number(v.slice(8))).sort((a,b)=>b-a)){const c=takeStoredCard(s.players[side],'reserve',i);putStoredCard(s.players[side],'grave',c.id,c.usage);s.players[side].destroyed.push(c.id);}}if(e.combat)afterCombat(s,e.combat,costs===null&&!live(s,side).some(f=>f.uid===e.uid));finishDeferred(s);return;}if(costs===null){s.evolutionQueue.shift();finishDeferred(s);return;}const p=s.players[side];if(e.kind==='oct07'){if(!Array.isArray(costs)||costs.length!==1||!allowed.some(c=>c.value===costs[0]))fail('対象を選んでください');const c=allowed.find(c=>c.value===costs[0]);s.evolutionQueue.shift();if(c.zone==='field'){const target=live(s,c.owner).find(t=>t.uid===c.uid);if(e.rule.mode==='destroy')remove(s,c.owner,target,true,'skill',{side,uid:null});else{effect(target,'atk',e.rule.atk||0,Infinity);effect(target,'def',e.rule.def||0,Infinity);}}else spawnActionCard(s,side,c,e.rule.bonus);if((e.rule.remaining||1)>1)queueAction(s,side,e.source,{...e.rule,remaining:e.rule.remaining-1,excludeIds:e.rule.unique?[...(e.rule.excludeIds||[]),c.id]:e.rule.excludeIds});pruneActionQueue(s);finishDeferred(s);return;}if(e.kind==='revive'){if(!Array.isArray(costs)||costs.length!==1||!allowed.some(a=>a.value===costs[0])||!p.field.includes(null))fail('蘇生する火属性を1体選んでください');const {id,usage}=takeStoredCard(p,'grave',Number(costs[0].slice(6))),j=p.destroyed.indexOf(id);if(j>=0)p.destroyed.splice(j,1);const unit=instance(s,id);if(usage?.phoenixRevived)unit.phoenixRevived=true;restoreStrength(unit,usage);const slot=p.field.indexOf(null);p.field[slot]=unit;p.used.push(id);s.evolutionQueue.shift();emit(s,'summon',{side,id,uid:unit.uid,slot,...stats(unit)});finishDeferred(s);return;}if(!Array.isArray(costs)||costs.length!==e.cost||new Set(costs).size!==costs.length||costs.some(x=>!allowed.some(a=>a.value===x))||!p.reserve.includes(e.target)||!p.field.includes(null))fail('条件進化のコストを選んでください');const hand=costs.filter(x=>x.startsWith('hand:')).map(x=>Number(x.slice(5))).sort((a,b)=>b-a);for(const i of hand){const {id,bonus}=takeHand(p,i);putStoredCard(p,'grave',id,bonus);p.used.push(id);}for(const x of costs.filter(x=>x.startsWith('field:')))remove(s,side,piece(s,side,Number(x.slice(6))));const stored=takeStoredCard(p,'reserve',p.reserve.indexOf(e.target));const slot=p.field.indexOf(null),f=instance(s,e.target);restoreStrength(f,stored.usage);p.field[slot]=f;p.used.push(f.id);s.evolutionQueue.shift();log(s,info(f).name+'へ条件進化');emit(s,'summon',{side,id:f.id,uid:f.uid,slot,...stats(f)});finishDeferred(s);}

function queueAction(s,side,source,rule){const choices=actionChoices(s,side,rule,soulById);if(!choices.length)return;s.evolutionQueue??=[];s.evolutionQueue.push({kind:'oct07',side,source,target:source,cost:1,rule:structuredClone(choices[0].rule||rule)});}
function pruneActionQueue(s){while(s.evolutionQueue?.[0]?.kind==='oct07'&&!actionChoices(s,s.evolutionQueue[0].side,s.evolutionQueue[0].rule,soulById).length)s.evolutionQueue.shift();}
function spawnActionCard(s,side,c,bonuses,resetSkills=false){const p=s.players[side],owner=s.players[c.owner],slot=p.field.indexOf(null);if(slot<0)return false;const {id,usage}=takeStoredCard(owner,c.zone,c.index);if(c.zone==='grave'){const i=owner.destroyed.indexOf(id);if(i>=0)owner.destroyed.splice(i,1);}const f=instance(s,id);restoreStrength(f,usage);if(resetSkills){f.skillUsesUsed=0;f.skillTurn=-1;}if(usage?.phoenixRevived)f.phoenixRevived=true;if(bonuses){const bonus=bonuses[info(f).soulClass]||0;f.permanentAtk+=bonus;f.permanentDef+=bonus;}if(c.zone==='grave'&&passive(f).reviveGrowth){f.reviveCount++;f.permanentAtk+=f.reviveCount*passive(f).reviveGrowth;f.permanentDef+=f.reviveCount*passive(f).reviveGrowth;}if(c.rule?.defBonus)f.permanentDef+=c.rule.defBonus;if(c.rule?.indestructible)effect(f,'indestructible',true,s.turn);if(c.rule?.attackHidden)effect(f,'attackHidden',true,s.turn);p.field[slot]=f;p.used.push(id);emit(s,'summon',{side,id,uid:f.uid,slot,...stats(f)});return true;}
function restoreControlSwaps(s){const due=(s.controlSwaps||[]).filter(x=>x.until<=s.turn).reverse();s.controlSwaps=(s.controlSwaps||[]).filter(x=>x.until>s.turn);for(const swap of due){const returning=swap.units.map(o=>({...o,unit:s.players.flatMap(p=>p.field.filter(Boolean)).find(f=>f.uid===o.uid)})).filter(o=>o.unit);for(const o of returning)for(const p of s.players){const i=p.field.indexOf(o.unit);if(i>=0)p.field[i]=null;}for(const o of returning){const p=s.players[o.owner],slot=p.field[o.slot]===null?o.slot:p.field.indexOf(null);if(slot>=0)p.field[slot]=o.unit;else{p.handBonuses.push({id:o.unit.id,index:p.hand.length,direct:true,...usageRecord(o.unit)});p.hand.push(o.unit.id);log(s,info(o.unit).name+'は返却先が満員のため手札へ戻った');}}}bindBattle(s,soulById);}

