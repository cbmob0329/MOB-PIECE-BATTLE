import {advanceWeek,canAdvanceWeek,normalizeCompetition} from './competition.js';
import {prepareCampaignResult} from './tower-campaign.js';
import {recordProgressBattle} from './progression.js';

// Work on the same clone as the result and its figure payout. The UI performs
// one persistence operation; opening/reopening the receipt never awards anything.
export function prepareTowerSettlement(profile,request,result){
 const out=prepareCampaignResult(profile,request.towerToken,result.won);
 const next=out.next;recordProgressBattle(next,result,{...request,masterSeriesWon:request.floor===5&&out.finished&&result.won===true});
 if(!out.finished)return out;
 normalizeCompetition(next);
 const from={...next.competition.date},gate=canAdvanceWeek(next);
 if(!gate.ok){
  next.towerWeekReceipt={version:1,token:request.towerToken,from,to:null,rank:next.rank,rewards:[],reason:gate.reason,stage:'held',battleDeck:[...request.playerDeck]};
  return {...out,week:next.towerWeekReceipt};
 }
 next.towerWeekReceipt=awardTowerWeek(next,request.towerToken,from);
 return {...out,week:next.towerWeekReceipt};
}
function awardTowerWeek(next,token,from){
 const prior=next.competition.notices.length;
 advanceWeek(next);
 const added=next.competition.notices.splice(prior);
 const weekAwards=added.filter(item=>item.type==='weekly-rank'||item.type==='bonus');
 // Preserve unrelated competitions' announcements, including annual prize events.
 next.competition.notices.push(...added.filter(item=>!weekAwards.includes(item)));
 return {
  version:1,token,from,to:{...next.competition.date},rank:next.rank,
  rewards:weekAwards.map(({type,title,coins,diamonds})=>({type,title,coins,diamonds})),reason:'',stage:'calendar'
 };
}
export function towerWeekReceipt(profile){
 const r=profile.towerWeekReceipt;
 return r?.version===1&&['calendar','bonus','held'].includes(r.stage)&&r.from&&Array.isArray(r.rewards)?r:null;
}
export function setTowerWeekReceiptStage(profile,stage){
 const receipt=towerWeekReceipt(profile);
 if(!receipt)return null;
 if(stage==='resume'&&receipt.stage==='held'){
  const next=structuredClone(profile),from=receipt.from,d=next.competition.date;
  if(from.year!==d.year||from.month!==d.month||from.week!==d.week)throw Error('元の週と一致しません。手動で進んだ週にもう一度加算はしません。');
  const gate=canAdvanceWeek(next);
  if(!gate.ok)throw Error(gate.reason);
  next.towerWeekReceipt=awardTowerWeek(next,receipt.token,{...from});
  return next;
 }
 if(stage==='bonus'&&receipt.stage!=='calendar'||stage==='dismissed'&&receipt.stage!=='bonus'||!['bonus','dismissed'].includes(stage))return null;
 return {...profile,towerWeekReceipt:{...receipt,stage}};
}
