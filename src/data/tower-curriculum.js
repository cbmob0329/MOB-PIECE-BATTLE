/* Tower-only pacing and opponent identities. No global card stats, draw rules, rewards or player decks. */
const music=[
 [['BFX001','draw','手札を補うカセット'],['BFX008','support','同じ属性を強める鍵盤'],['BFX007','control','攻撃を止めるポケベル']],
 [['BFX019','draw','次のドローを見極めるポータブル'],['BFX010','control','フュージョンを止めるメトロノーム'],['BFX012','support','撃破されたシードを戻すケーブル']],
 [['BFX009','draw','欲しい属性を探すアンテナ'],['BFX013','attack','攻めに回るトーストビート'],['BFX014','support','撃破されたシードを戻すディスクマン']],
 [['BFX015','support','仲間を支えるシンセ'],['BFX027','attack','弱点を作るテレキャスター'],['BFX030','control','シードを戻すテレポップ']]
];
export const musicLeaderIds=music.flat().map(x=>x[0]);
export const grassResponseIds=['04','05','08','09'];
export const amelonPartners=['NS2_045','mq:eventfig/64'];
export function campaignTactics(tower,floor,slot=0){
 const id=typeof tower==='string'?tower:tower?.id;
 if(id==='grass'&&floor===3&&slot===1)return {lesson:'reaction-timing',note:'攻撃対応で、最初の一撃を止めてくる。先に守りを使わせて、次の一手を通そう。',focus:grassResponseIds,strategy:{skillLimit:0,fusionLimit:0,reactionTotalLimit:1}};
 if(id==='grass'&&floor===4)return [
  {reserve:['piece:002'],note:'融合素材を残すとミドルが出てくる。相手のシードを先に崩そう。',strategy:{skillEvery:3,skillLimit:1}},
  {reserve:['16'],note:'守りの固いミドルが登場。正面で止まるより、攻めやすい相手から狙おう。',strategy:{skillEvery:2,skillLimit:1,target:'threat'}},
  {reserve:['96'],note:'攻撃型のミドルが出てくる。相手のATKと味方のDEFを見比べよう。',strategy:{skillEvery:2,skillLimit:1}}
 ][slot];
 if(id==='magma'&&floor<5)return {
  seedTarget:[195,213,232,251][floor-1],reserveLimit:[3,4,5,5][floor-1],
  note:'火の攻防は階ごとに激しくなる。早い階で手札と融合素材を整えよう。',
  strategy:floor===1?{fusionEvery:2,fusionLimit:2,skillEvery:2,skillLimit:1}:floor===2?{fusionLimit:2,skillLimit:1}:{}
 };
 if(id==='music'&&floor>=1&&floor<=4&&music[floor-1]?.[slot]){
  const [leader,skill,note]=music[floor-1][slot];
  return {leader,note:note+'。相手の得意な流れを見て、攻める順を変えよう。',seedTarget:180+(floor-1)*10,theme:['bfx-day','bfx-night','bfx-remix'][slot],strategy:{skill,skillFocusIds:[leader],responsePriorityIds:[leader]}};
 }
 if(id==='mob'&&floor===5)return {
  note:'アメコットンとネコマカロンが揃う前に崩そう。アメロンは強化を裏返し、スイーツの仲間を強くする。',
  reserveLimit:11,focus:amelonPartners,strategy:{skill:'control',target:'threat',responsePriorityIds:['NS2_055'],prioritySpecialFusion:{target:'NS2_055',partners:amelonPartners,normalFallbackTurn:13},fusionPriorities:{NS2_045:170,'mq:eventfig/64':170,NS2_055:290}}
 };
 return null;
}
