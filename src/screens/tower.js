import {campaignTactics} from '../data/tower-curriculum.js';
import {masterDialogue} from '../data/tower-master-dialogue.js';
import {towerCpuArt} from '../data/tower-cpu-art.js';
import {prepareTowerSettlement,towerWeekReceipt,setTowerWeekReceiptStage} from '../game/tower-week.js';
import {versusStage} from '../components/versus-stage.js';
import {towerScene} from '../components/tower-scene.js';
import {campaignTowers} from '../data/tower-campaign.js';
import {practicePanel,handlePractice} from './practice.js';
import {campaignOpponent,campaignOpponentCount} from '../data/tower-campaign.js';
import {TOWER_OPPONENT_REWARD,TOWER_MASTER_DIAMONDS} from '../game/tower-rewards.js';
import {sound} from '../audio/audio.js';
import {campaignView as towerState,currentCampaignTower,prepareCampaignStart as prepareTowerStart,campaignMatchRequest as towerMatchRequest,prepareCampaignAbandon as prepareTowerAbandon} from '../game/tower-campaign.js';
import {towerDeckOptions,towerMasterDeckOptions,towerLineupShortages,towerLineupUsage} from '../game/tower.js';
import {launchBattle} from './soulDuelRuntime.js';
import {commitProfile,saveProfile} from '../game/profile.js?v=7.3.0';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let mapFloor=1,mapTower='',renderLatest=null,sheetHistory=false;
window.addEventListener('popstate',()=>{if(sheetHistory){floor=null;abandon=false;sheetHistory=false;renderLatest?.();}});
let opponentSlot=0;const seenUnlocks=new Set();
let floor=null,keys=[],order=[0,1,2,0,1],abandon=false,locked=false;
window.addEventListener('hashchange',()=>{floor=null;abandon=false;sheetHistory=false;});
const score=a=>{const w=a.results.filter(Boolean).length;return `${w}勝 / ${a.results.length-w}敗`;};
const floorOpen=(profile,n)=>Number.isInteger(n)&&n>=1&&n<=5&&(n===1||towerState(profile).cleared.includes(n-1));
const lockedFloor=(n,next)=>`<section class="tower-locked"><span aria-hidden="true">♙</span><div><h3>${n}階は未解放</h3><p>${n-1}階をクリアすると解放されます。</p>${next?`<button data-tower-level="${next}">挑戦できる${next}階へ →</button>`:''}</div></section>`;
const representative=(ctx,deck=[])=>deck.includes(ctx.profile.centerId)?ctx.profile.centerId:deck.find(id=>ctx.byId.has(id))||ctx.profile.centerId;
const options=(rows,key)=>'<option value="" '+(key?'':'selected')+'>デッキを選ぶ</option>'+rows.map(o=>`<option value="${o.key}" ${o.key===key?'selected':''} ${o.check.valid?'':'disabled'}>${esc(o.name)}${o.check.valid?' · 45枚':' · 要編集'}</option>`).join('');
export function towerScreen(ctx){
 const grassTower=towerDefinition(ctx),t=towerState(ctx.profile),a=t.active,last=t.last;
 const week=towerWeekReceipt(ctx.profile);
 if(!a&&week)return weekMarkup(ctx,week);
 const top=`<header class="tower-heading"><button data-go="home" aria-label="ホームに戻る">‹</button><div><h1>${grassTower.title}</h1></div><button data-go="shop" aria-label="ショップ">ショップ</button></header>`;
 let content='';
 if(a){const deck=a.decks[a.assignment[a.results.length]]?.ids||a.decks[0]?.ids||[],enemyId=a.enemy?.strategy?.focusIds?.[0]||a.enemy?.deck?.[0]||campaignOpponent(grassTower,a.floor,a.slot||0);content=`<section class="tower-series ${a.floor===5?'master-series':''}"><small>${a.floor}階 · 第${a.results.length+1}戦</small>${versusStage({playerId:representative(ctx,deck),enemyId,enemyArt:towerCpuArt(grassTower,a.floor,a.slot||0),enemyLabel:'対戦相手',caption:towerCpuArt(grassTower,a.floor,a.slot||0)?.name||a.opponent})}<div class="tower-series-status"><strong>${score(a)}</strong><span>${a.need}勝でクリア</span></div><div class="tower-match-track">${a.assignment.map((d,i)=>`<div class="${i<a.results.length?(a.results[i]?'won':'lost'):i===a.results.length?'current':''}"><small>第${i+1}戦</small><b>${a.floor===5?'ABC'[d]:'◆'}</b><span>${i<a.results.length?(a.results[i]?'勝利':'敗北'):i===a.results.length?'次の対戦':'待機'}</span></div>`).join('')}</div><div class="tower-dock"><button class="tower-primary" data-tower-play>第${a.results.length+1}戦をはじめる</button><button data-tower-abandon>この連戦をやり直す</button></div></section>`;}
 else content=campaignMap(ctx,t,grassTower);
 const setup=floor?setupMarkup(ctx):'';
 return `<section class="tower-page">${top}${content}${practicePanel(ctx.profile)}${setup}${abandon?`<div class="tower-modal" role="dialog" aria-modal="true" aria-label="連戦のやり直し"><div class="tower-sheet"><h2>この連戦をやり直す？</h2><p>現在の連戦スコアをリセットします。所持品とクリア済みの階は変わりません。</p><button data-tower-abandon-confirm>はい、やり直す</button><button data-tower-cancel>戻る</button></div></div>`:''}</section>`;
}
export function towerUsageMarkup(ctx,decks){
 const rows=towerLineupUsage(decks,ctx.profile.owned);
 if(!rows.length)return '';
 const short=rows.filter(o=>o.needed>o.owned);
 rows.sort((a,b)=>(b.needed>b.owned)-(a.needed>a.owned)||b.needed-a.needed||a.id.localeCompare(b.id));
 return `<details class="tower-usage" ${short.length?'open':''}><summary>所持数とデッキ別の使用数 <b>${short.length?'不足 '+short.length+'種':rows.length+'種'}</b></summary>
 <p>5階では3つのデッキで所持数を共有します。A・B・Cに使う数を確認できます。</p>
 <div class="tower-usage-scroll" tabindex="0" role="region" aria-label="フィギュアの所持数と使用数">
 <table><thead><tr><th scope="col">フィギュア</th><th scope="col">所持</th><th scope="col">A</th><th scope="col">B</th><th scope="col">C</th><th scope="col">合計</th></tr></thead>
 <tbody>${rows.map(o=>`<tr class="${o.needed>o.owned?'short':''}"><th scope="row">${esc(ctx.byId.get(o.id)?.name||o.id)}${o.needed>o.owned?'<small>不足 '+(o.needed-o.owned)+'体</small>':''}</th><td>${o.owned}</td>${o.byDeck.map(n=>`<td>${n||'–'}</td>`).join('')}<td>${o.needed}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function setupMarkup(ctx){
 if(!floorOpen(ctx.profile,floor))return lockedFloor(floor);
 const tower=towerDefinition(ctx),f=tower.floors.find(f=>f.id===floor),boss=floor===5,deck=towerDeckOptions(ctx.profile).find(o=>o.key===keys[0])?.deck||[],enemyId=campaignOpponent(tower,floor,opponentSlot),count=i=>order.filter(x=>x===i).length;
 const rows=boss?towerMasterDeckOptions(ctx.profile):towerDeckOptions(ctx.profile);
 const tactic=campaignTactics(tower,floor,opponentSlot)?.note;
 const selected=keys.map(k=>rows.find(o=>o.key===k&&o.check.valid));
 const allPicked=selected.length===(boss?3:1)&&selected.every(Boolean)&&new Set(keys).size===keys.length;
 const shortages=boss&&allPicked?towerLineupShortages(selected,ctx.profile.owned):[];
 const legal=allPicked&&!shortages.length&&(!boss||[0,1,2].every(i=>count(i)<=2));
 const warnings=boss?('<p class="tower-note">保存したデッキから3枠。3枠の合計で、所持している体数まで使えます。</p>'+
 (shortages.length?'<p class="tower-note" role="alert"><strong>所持数が足りません：</strong>'+shortages.slice(0,4).map(o=>esc(ctx.byId.get(o.id)?.name||o.id)+'（必要'+o.needed+'／所持'+o.owned+'）').join('、')+(shortages.length>4?' ほか'+(shortages.length-4)+'種':'')+'</p>':!allPicked?'<p class="tower-note">別々のデッキ枠を選んでください。<button data-go="deck">デッキ編成へ</button></p>':'')) : '';
 return `<div class="tower-modal" role="dialog" aria-modal="true" aria-label="${floor}階への挑戦"><section class="tower-sheet tower-duel-sheet ${boss?'boss':''}"><header><div><small>${tower.name} · ${floor}階</small><h2>${boss?'タワーマスターに挑戦':'この相手と対戦'}</h2></div><button data-tower-cancel aria-label="閉じる">×</button></header>${versusStage({playerId:representative(ctx,deck),enemyId,enemyArt:towerCpuArt(tower,floor,opponentSlot),enemyLabel:boss?'タワーマスター':'対戦相手'})}<p class="tower-opponent-line">「${esc(boss?masterDialogue(tower.id):tower.greeting)}」</p><p class="tower-battle-rule">${boss?'3つのデッキで、先に3勝。':tower.id==='mob'?'この相手に勝つと次の階へ。':'3人全員に勝つと次の階へ。'}</p><div class="tower-deck-choices">${keys.map((k,i)=>`<label><b>${boss?'デッキ'+'ABC'[i]:'使用デッキ'}</b><select data-tower-deck="${i}" aria-label="デッキ${boss?'ABC'[i]:'選択'}">${options(rows,k)}</select></label>`).join('')}</div>${tactic?`<p class="tower-note"><strong>攻略のヒント：</strong>${esc(tactic)}</p>`:''}${warnings}${boss?towerUsageMarkup(ctx,selected):''}${boss?`<p class="tower-limit">各デッキは2回まで <b>${[0,1,2].map(i=>'ABC'[i]+' '+count(i)+'/2').join('　')}</b></p><div class="tower-assignment">${order.map((d,i)=>`<div><strong>第${i+1}戦</strong><div>${[0,1,2].map(n=>`<button data-tower-assign="${i}:${n}" aria-label="第${i+1}戦 デッキ${'ABC'[n]}" aria-pressed="${d===n}" ${d!==n&&count(n)>=2?'disabled':''}>${'ABC'[n]}</button>`).join('')}</div></div>`).join('')}</div><p class="tower-note">先に3勝した時点で終了。開始後は編成を変更できません。</p>`:''}<footer class="tower-confirm"><button data-tower-cancel>戻る</button><button class="tower-primary" data-tower-start ${legal?'':'disabled'}>対戦をはじめる</button></footer></section></div>`;
}
function refreshSetup(render,attribute,value){
 const y=document.querySelector('.tower-duel-sheet')?.scrollTop||0;
 render({preserveScroll:true});
 const sheet=document.querySelector('.tower-duel-sheet');
 if(sheet){sheet.scrollTop=y;Array.from(sheet.querySelectorAll(`[${attribute}]`)).find(el=>el.getAttribute(attribute)===value)?.focus({preventScroll:true});}
}
function commit(next){if(!commitProfile(next))throw Error('保存できませんでした。操作は確定していません。');}
export function handleTowerChange(el,ctx,{render}){if(!el.hasAttribute('data-tower-deck'))return false;keys[Number(el.dataset.towerDeck)]=el.value;refreshSetup(render,'data-tower-deck',el.dataset.towerDeck);return true;}
export async function handleTower(button,ctx,{render,toast}){
 if(await handlePractice(button,ctx,{render,toast}))return true;
 renderLatest=render;
 if(![...button.attributes].some(a=>a.name.startsWith('data-tower-')))return false;if(locked)return true;
 try{
 if(button.dataset.towerLevel){mapFloor=Number(button.dataset.towerLevel);render({preserveScroll:true});document.querySelector(`.tower-route-stop[data-tower-level="${mapFloor}"]`)?.focus({preventScroll:true});}
 else if(button.dataset.towerFloor){const requested=Number(button.dataset.towerFloor);if(!floorOpen(ctx.profile,requested)){floor=null;mapFloor=Math.min(5,Math.max(1,requested||1));render();return true;}if(!sheetHistory){history.pushState({...(history.state||{}),towerSheet:true},'');sheetHistory=true;}floor=Number(button.dataset.towerFloor);sound.play(floor===5?'start':'select',{sampleId:floor===5?99:100,durationLimit:floor===5?1.4:.5});opponentSlot=Number(button.dataset.towerSlot||0);const valid=(floor===5?towerMasterDeckOptions(ctx.profile):towerDeckOptions(ctx.profile)).filter(o=>o.check.valid);keys=floor===5?[valid[0]?.key||'',valid[1]?.key||'',valid[2]?.key||'']:[(valid.find(o=>o.key==='slot:'+ctx.profile.soulDeckSlot)||valid[0])?.key];order=[0,1,2,0,1];render({preserveScroll:true});document.querySelector('.tower-duel-sheet [data-tower-cancel]')?.focus({preventScroll:true});}
 else if(button.hasAttribute('data-tower-cancel')){floor=null;abandon=false;if(sheetHistory){sheetHistory=false;history.back();}render({preserveScroll:true});document.querySelector(`.tower-roster-cta[data-tower-slot="${opponentSlot}"]:not(:disabled)`)?.focus({preventScroll:true});}
 else if(button.dataset.towerAssign){const [i,n]=button.dataset.towerAssign.split(':').map(Number);order[i]=n;refreshSetup(render,'data-tower-assign',button.dataset.towerAssign);}

 else if(button.dataset.towerWeek){const next=setTowerWeekReceiptStage(ctx.profile,button.dataset.towerWeek);if(next){commit(next);render();document.querySelector('.tower-week-receipt h1')?.focus({preventScroll:true});}}
 else if(button.hasAttribute('data-tower-abandon')){abandon=true;render();}
 else if(button.hasAttribute('data-tower-abandon-confirm')){commit(prepareTowerAbandon(ctx.profile));abandon=false;render();}
 else if(button.hasAttribute('data-tower-start')){locked=true;commit(prepareTowerStart(ctx.profile,floor,keys,order,opponentSlot));floor=null;if(sheetHistory){sheetHistory=false;history.back();}await playCurrent(ctx,render);}
 else if(button.hasAttribute('data-tower-play')){
 locked=true;await playCurrent(ctx,render);
 }
 }catch(e){toast(e.message,'error');}finally{locked=false;}return true;
}

async function playCurrent(ctx,render){const request=towerMatchRequest(ctx.profile);sound.stopAll();await launchBattle({profile:ctx.profile,request,saveProfile,onResolved:result=>{const out=prepareTowerSettlement(ctx.profile,request,result);commit(out.next);return {message:out.message,reward:out.reward,returnLabel:out.week?'週の記録へ →':'タワーへ →'};}});render();}
const weekDate=(d)=>`${d.year}年目 ${d.month}月 第${d.week}週`;
function weekMarkup(ctx,r){
 const blocked=r.stage==='held',bonus=r.stage==='bonus',heading=blocked?'今週の進行は保留':bonus?'週ボーナス明細':'新しい週へ';
 const before=weekDate(r.from),after=r.to?weekDate(r.to):before;
 const unit=(name,label,count)=>`<span class="tower-week-amount">${ctx.iconArt(name,'tower-week-icon',label)}<span>${label}</span><b>＋${Number(count||0).toLocaleString('ja-JP')}</b></span>`;
 const amounts=r.rewards.map(reward=>`<article class="tower-week-reward"><h2>${reward.type==='bonus'?'MOB MASTER 王者特典':`ランク ${esc(r.rank)} の週報酬`}</h2>${unit('coin','コイン',reward.coins)}${unit('diamond','MOB',reward.diamonds)}</article>`).join('');
 return `<section class="tower-page tower-week-page"><div class="tower-week-receipt" aria-labelledby="tower-week-title"><div class="tower-week-fog" aria-hidden="true"></div><small>TOWER · ${bonus?'REWARD RECEIPT':'WEEK RECORD'}</small><h1 id="tower-week-title" tabindex="-1">${heading}</h1>
 <div class="tower-week-calendar"><div><span>${blocked?'現在':'前の週'}</span><time>${esc(before)}</time></div>${blocked?'':`<b aria-hidden="true">›</b><div class="new-week"><span>新しい週</span><time>${esc(after)}</time></div>`}</div>
 ${blocked?`<p class="tower-week-message">${esc(r.reason)} 対戦結果は保存済みです。今週の大会を終えてから進めます。</p>`:bonus?(amounts||'<p class="tower-week-message">この週に受け取るボーナスはありません。</p>'):'<p class="tower-week-message">タワーの対戦結果は保存済みです。</p>'}
 ${blocked?'<button type="button" data-go="tower-calendar-event">今週の大会へ</button><button type="button" data-tower-week="resume">大会を終えたので週を進める</button>':`<button type="button" data-tower-week="${bonus?'dismissed':'bonus'}">${bonus?'タワー地図へ戻る':'ボーナス明細へ'}</button>`}</div></section>`;
}
function towerDefinition(ctx){const t=currentCampaignTower(ctx.profile);return {...t,floors:Array.from({length:5},(_,i)=>({id:i+1,rank:i===4?t.bossRank:t.id==='grass'&&i===3?'E':t.rank,name:i===4?'タワーマスター':(i+1)+'F',opponent:ctx.byId.get(campaignOpponent(t,i+1))?.name,dialogue:t.dialogue}))};}
const floorStatus=(n,cleared)=>cleared.includes(n)?'クリア':n===1||cleared.includes(n-1)?'挑戦可':'未解放';
function campaignMap(ctx,t,tower){
 const last=t.last;if(mapTower!==tower.id){mapTower=tower.id;mapFloor=Math.min(5,t.cleared.length+1);}
 const key=last?.unlock?last.towerId+':'+last.unlock:null,animate=key&&!seenUnlocks.has(key);if(key){seenUnlocks.add(key);if(animate)mapFloor=last.unlock;}
 const selected=mapFloor,open=floorOpen(ctx.profile,selected),done=t.cleared.includes(selected),defeated=t.defeated?.[selected]||[],count=campaignOpponentCount(tower,selected),boss=selected===5;
 const beatenCount=boss?Number(done):done?count:defeated.length;
 const portrait=slot=>{const figure=ctx.byId.get(campaignOpponent(tower,selected,slot));const cpu=towerCpuArt(tower,selected,slot);return {name:cpu?.name||figure?.name||'対戦相手',image:cpu?.full||figure?.image};};
 const rewardText=boss?'連戦勝利で相手のシード・ミドルを各1体':'勝利で対戦相手のシードを1体';
 const currency=`初${boss?'クリア':'勝利'}：${boss?TOWER_MASTER_DIAMONDS:TOWER_OPPONENT_REWARD.diamonds}ダイヤ ＋ ${TOWER_OPPONENT_REWARD.coins.toLocaleString('ja-JP')}コイン`;
 const cards=Array.from({length:count},(_,slot)=>{const f=portrait(slot),beaten=boss?done:done||defeated.includes(slot);return `<article class="tower-roster-card ${beaten?'beaten':''}"><div class="tower-roster-art">${f.image?`<img src="${esc(f.image)}" alt="" draggable="false">`:''}</div><div><small>${boss?'タワーマスター':`挑戦者 ${slot+1}`}</small><h4>${esc(f.name)}</h4></div><button class="tower-roster-cta" type="button" data-tower-floor="${selected}" data-tower-slot="${slot}" ${beaten&&selected<5?'disabled':''} aria-label="${esc(f.name)} · ${beaten?'勝利済み':'挑戦'}">${beaten?'勝利済み':'挑戦する'}${beaten?'':' <span aria-hidden="true">›</span>'}</button></article>`;}).join('');
 const opponents=!open?lockedFloor(selected,Math.min(5,t.cleared.length+1)):`<section class="tower-challengers tower-roster ${animate?'just-unlocked':''}" aria-labelledby="tower-floor-title"><header class="challenger-heading"><div><small>${floorStatus(selected,t.cleared)} · ${boss?'頂上決戦':'対戦受付'}</small><h3 id="tower-floor-title">${selected}階の${boss?'タワーマスター':'対戦相手'}</h3></div><strong class="tower-floor-fraction">${boss?done?'勝利済み':'先に3勝':beatenCount+' / '+count+' 勝利'}</strong></header><p>${boss?'3つのデッキを編成して挑戦。':count===1?'この相手に勝つと次に進めます。':'順番は自由。全員に勝つと次に進めます。'}</p><div class="tower-roster-grid">${cards}</div><div class="tower-reward-strip"><strong>挑戦報酬</strong><span>${rewardText}<br>${currency}</span></div></section>`;
 const reward=last?.reward,coins=reward?.coins||0,diamonds=reward?.diamonds||0;
 const figures=reward?.figures?.map(f=>esc(ctx.byId.get(f.id)?.name||f.id))||[];
 const receipt=[coins?coins.toLocaleString('ja-JP')+' コイン':'',diamonds?diamonds+' ダイヤ':'',...figures].filter(Boolean).join(' ／ ');
 return `<div class="tower-expedition"><section class="expedition-title"><div><small>${campaignTowers.findIndex(x=>x.id===tower.id)+1} / ${campaignTowers.length} のタワー</small><h2>${esc(tower.name)}</h2><p><b>${t.cleared.length} / 5</b> 階クリア</p></div><span class="tower-rank-pill">ランク ${esc(tower.rank)} → ${esc(tower.bossRank)}</span></section><div class="tower-scenic-view">${towerScene(tower,selected,t.cleared)}</div><nav class="tower-route-tabs" aria-label="階を選択">${[1,2,3,4,5].map(n=>`<button type="button" data-tower-level="${n}" aria-pressed="${n===selected}" class="tower-route-stop ${t.cleared.includes(n)?'is-cleared':floorOpen(ctx.profile,n)?'is-open':'is-locked'}"><strong>${n}<small>F</small></strong><span>${floorStatus(n,t.cleared)}</span></button>`).join('')}</nav>${last?`<div class="tower-last ${last.won?'won':''}" role="status"><b>${last.nextTower?'新しいタワーへ！':last.floorClear?'この階をクリア！':last.won?'勝利！':'もう一度、挑戦しよう。'}</b>${receipt?`<small>獲得報酬　${receipt}</small>`:''}${last.nextTower?`<span>${esc(last.nextTower)}</span>`:''}${last.unlockedBanners?'<button data-go="gacha">新しいガチャを見る →</button>':''}</div>`:''}${opponents}<div class="tower-links campaign-links"><button data-go="deck">デッキ編成</button><button data-go="shop">タワーショップ</button></div></div>`;
}
