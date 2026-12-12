import {wardrobeScreen,handleWardrobe,resetWardrobeDraft} from './screens/wardrobe.js';
import {playerWardrobe} from './components/wardrobe-avatar.js';
import {openRuleGuide,RULE_GUIDE_VERSION} from './components/rule-guide.js';
import {openDeckExpansion} from './screens/deckExpansion.js';
import {plusBonus} from './game/inventory.js';
import {recordProgressBattle} from './game/progression.js';
import {openDeckReplace} from './screens/deckReplace.js';
import {openDeckBuilder,openDeckClear} from './screens/deckBuilder.js';
import {mountTowerDepth} from './components/tower-depth.js';
import {openSaveReset} from './screens/saveReset.js';
import {selectDeckView} from './screens/deckWorkshop.js';
import {towerShopScreen,handleTowerShop} from './screens/towerShop.js';
import {watchScreenImages} from './components/loading.js';
import {towerStarters} from './data/tower.js';
import {towerScreen,handleTower,handleTowerChange} from './screens/tower.js';
import {towerRematchRequest} from './game/tower-rematch.js';
import {filterRematches,selectRival} from './screens/towerRematch.js';
import {prepareTowerRewards} from './game/tower-rewards.js';
import {prepareTowerStartup} from './game/tower.js';
import {prepareFavoriteToggle} from './game/favorites.js';
import {prepareFamilyCollection} from './game/family-collection.js';
import {prepareElementCollection} from './game/element-collection.js';
import {release,initializeInitialRelease,prepareInitialChoice} from './game/initial-release.js';
import {initialStarterScreen} from './screens/initialStarter.js';
import {sound} from './audio/audio.js';
import {installSoundUi,soundGalleryScreen} from './audio/ui.js';
import {handleDeckAssist} from './screens/soulDeckAssist.js';
import {applyPieceStarter} from './game/piece-starters.js';
import {applyStarter} from './game/soul-starters.js';
import {battleCustomizeScreen} from './screens/battleCustomize.js';
import {setBattleStyle} from './data/battle-style.js';
import {figureSkillInfo} from './components/figure-skill-info.js?v=7.3.0';
import './namespace.js?v=7.3.0';
import {displayScreen} from './screens/display.js?v=7.3.0';
import {calendarScreen} from './screens/calendar.js?v=7.3.0';
import {menuArt,iconArt,rankArt,criticalUiUrls,preloadUrls} from './components/uiAssets.js?v=7.3.0';
import {usableFigure,OWN_CAP} from './data/gacha.js?v=7.3.0';
import {gachaScreen,initGacha,bindGacha,handleGacha} from './screens/gacha.js?v=7.3.0';
import './components/icons.js?v=7.3.0';
import {figures, tags, byId, imagePath, modes} from './data/catalog.js?v=7.3.0';
import {profile,saveProfile,commitProfile,storageAvailable,isNewProfile} from './game/profile.js?v=7.3.0';
import {homeScreen} from './screens/showroom.js?v=7.3.0';
import {infoScreen} from './screens/library.js?v=7.3.0';
import {collectionScreen,deckScreen,battleScreen,soulInfo} from './screens/soulLibrary.js';
import {soulById,soulDeckAddStatus,ensureSoulDecks,setSoulDeck,prepareSoulDeck,validateSoulDeck,autoSoulDeck} from './game/soul-battle.js';
import {towerWeekReceipt} from './game/tower-week.js';
import {competitionScreen} from './screens/competition.js?v=7.3.0';
import {missionScreen,selectMissionRank,selectMissionCategory} from './screens/mission.js?v=7.3.0';
import {historyScreen,hallOfFameScreen} from './screens/records.js?v=7.3.0';
import {
  syncCompetition,recordQualifierResult,chooseRankUpTournament,recordRankUpResult,
  recordLeagueFinalResult,recordMasterChallengeResult,advanceWeek,dismissCompetitionNotice,
  getCompetitionNotice,isPlayerMaster,ensureQualifier,currentRankUp,currentLeagueMatches,getMasterChallenge,getLeagueFinal,
  testEnterRankUpTournament,testEnterLeague,testEnterMasterMatch,restoreCompetitionFromTest
} from './game/competition.js?v=7.3.0';
import {labelDate,MASTER_PRIZE,CPU_NAMES,RANKS} from './data/competition.js?v=7.3.0';
import {launchBattle} from './screens/soulDuelRuntime.js';
import {battleReward,normalizeBattleProgress,randomMatchStatus,recordRandomMatch} from './game/battle.js?v=7.3.0';
import {testSettings} from './data/test-settings.js?v=7.3.0';
import {claimMission,claimAllMissions} from './game/missions.js?v=7.3.0';
import {applyBattleFigureRecords,enrichedHistoryRow,figureRecord} from './game/records.js?v=7.3.0';

export const icon=window.MPB.components.icon;
export const art=(f,cls='')=>{if(!f)return `<span class="missing ${cls}">画像準備中</span>`;return `<img class="${cls}" src="${imagePath(f)}" alt="${String(f.name||'FIGURE').replace(/"/g,'&quot;')}" loading="lazy"><span class="missing" hidden>画像準備中<br>${f.displayNo||''}</span>`;};
installSoundUi(profile.battleStyle?.sound);
export const ctx={figures,tags,byId,profile,icon,art,modes,menuArt,iconArt,rankArt};
let initialSelection=null;
let deckQuery='',deckTag='ALL',deckRarity='ALL',deckSeries='ALL';let collectionFavorites=false;let collectionGroup='main';let query='';let rarity='ALL';let collectionStatus='ALL';let collectionSort='DEX_ASC';let collectionTag='ALL';let displaySlot=0;let displayQuery='';let historyFilter='ALL';let calendarView='year';let calendarMonth=null;
const app=document.querySelector('#app');
if(!app)throw new Error('APP_ROOT_NOT_FOUND');
const nav=[['home','home','HOME','home'],['figure','figure','FIGURE','figure'],['deck','deck','DECK','deck'],['battle','battle','BATTLE','battle'],['gacha','gacha','GACHA','gacha']];
const compact=n=>{const v=Number(n||0);if(v>=1000000)return `${(v/1000000).toFixed(v>=10000000?0:1)}M`;if(v>=10000)return `${Math.floor(v/1000)}K`;return v.toLocaleString('ja-JP');};

try{if(!profile.towerProgress?.starterGranted||(profile.towerProgress?.starterVersion||0)<4){if(!commitProfile(prepareTowerStartup(profile)))throw Error('スターターを保存できませんでした');if(!profile.towerProgress?.starterGranted)location.hash='initial-starter';}const towerRewards=prepareTowerRewards(profile);if(JSON.stringify(towerRewards.next.towerOpponentRewards)!==JSON.stringify(profile.towerOpponentRewards)||JSON.stringify(towerRewards.next.towerMasterRewards)!==JSON.stringify(profile.towerMasterRewards)){if(!commitProfile(towerRewards.next))throw Error('タワー報酬を保存できませんでした');}normalizeBattleProgress(profile);}catch(err){console.error('[MPB] profile bootstrap failed',err);}

let cancelScreenLoad=()=>{},cancelTowerDepth=()=>{};
function settleScreenImages(){cancelScreenLoad();cancelScreenLoad=watchScreenImages(app,app.querySelector('[data-screen-loader]'));}
window.addEventListener('mpb:screen-images-changed',settleScreenImages);
function render({preserveScroll=false}={}){
  cancelScreenLoad();cancelTowerDepth();
  const scroll=preserveScroll?(app.querySelector('#main')?.scrollTop||0):0;
  const deckScroll=preserveScroll?(app.querySelector('.deck-panel-scroll')?.scrollTop||0):0;
  const focused=preserveScroll?document.activeElement?.getAttribute('data-add'):null;
  const requestedRoute=location.hash.slice(1)||'home';const held=towerWeekReceipt(profile)?.stage==='held';const route=requestedRoute==='tower-calendar-event'?(held?requestedRoute:'tower'):['tournament','rankTournament','mobLeague','calendar','hall'].includes(requestedRoute)?'battle':requestedRoute;
  document.documentElement.classList.toggle('reduce-motion',profile.reducedMotion);
  if(route!=='wardrobe')resetWardrobeDraft();
  const page=route==='wardrobe'?wardrobeScreen(ctx):route==='initial-starter'?initialStarterScreen(ctx,initialSelection):route==='tower'?towerScreen(ctx):route==='sound'?soundGalleryScreen():route==='home'?homeScreen(ctx):route==='battle-style'?battleCustomizeScreen(ctx):route==='display'?displayScreen(ctx,displaySlot,displayQuery):route==='figure'?collectionScreen(ctx,query,rarity,collectionStatus,collectionSort,collectionTag,collectionGroup,collectionFavorites):route==='deck'?deckScreen(ctx,{query:deckQuery,tag:deckTag,rarity:deckRarity,series:deckSeries}):route==='battle'?battleScreen(ctx):route==='tower-calendar-event'?'<div class="tower-held-return"><button data-go="tower">タワーの週報告へ戻る</button></div>'+competitionScreen(ctx,profile.competition.date.week===2&&[4,7,11].includes(profile.competition.date.month)?'rank':'league'):route==='tournament'?competitionScreen(ctx,'all'):route==='rankTournament'?competitionScreen(ctx,'rank'):route==='mobLeague'?competitionScreen(ctx,'league'):route==='calendar'?calendarScreen(ctx,calendarView,calendarMonth):route==='shop'?towerShopScreen(ctx):route==='gacha'?gachaScreen(ctx):route==='mission'?missionScreen(ctx):route==='history'?historyScreen(ctx,historyFilter):route==='hall'?hallOfFameScreen(ctx):infoScreen(ctx,route);
  const battleRoute=['battle','tournament','rankTournament','mobLeague'].includes(route);
  const master=false;const rankKey=profile.rank;
  const avatarFigure=byId.get(profile.avatarId)||byId.get(profile.centerId)||figures.find(f=>!f.pending);
  const avatarMarkup=profile.wardrobe?.enabled?`<span class="avatar avatar-figure">${playerWardrobe(profile)}</span>`:avatarFigure?`<span class="avatar avatar-figure">${art(avatarFigure,'top-avatar-art')}</span>`:`<span class="avatar">M<span>01</span></span>`;
  app.innerHTML=`<div class="game-shell"><header class="topbar"><button class="player" data-go="player">${avatarMarkup}<span class="player-copy"><b>PLAYER</b><small class="player-rank-line">${iconArt('rank','top-rank-symbol','RANK')}${rankArt(rankKey,'top-rank-art',rankKey)}<i>${master?'MOB MASTER':'CHALLENGER'}</i></small></span></button><div class="wallet wallet-v6"><span title="${Number(profile.coins||0).toLocaleString('ja-JP')} COIN">${iconArt('coin','wallet-art','COIN')}<b>${compact(profile.coins)}</b></span><span title="${Number(profile.diamonds||0).toLocaleString('ja-JP')} DIAMOND">${iconArt('diamond','wallet-art','DIAMOND')}<b>${compact(profile.diamonds)}</b></span><span title="${Number(profile.rubies||0).toLocaleString('ja-JP')} RUBY">${iconArt('ruby','wallet-art','RUBY')}<b>${compact(profile.rubies)}</b></span></div><button class="guide-help" data-open-guide aria-label="遊び方ヘルプ">？<small>ヘルプ</small></button><button class="settings" data-go="settings" aria-label="設定">${menuArt('settings','top-settings-art','SETTINGS')}</button></header><main id="main">${!profile.towerProgress?.starterGranted&&route!=='initial-starter'?'<section class="initial-invite"><b>冒険の最初の仲間を選ぼう</b><button data-go="initial-starter">3つのスターターを見る</button></section>':''}${page}</main><nav aria-label="メインナビゲーション">${nav.map(([id,ic,label,menuKey])=>{const active=route===id||(battleRoute&&id==='battle');const artMarkup=id==='deck'?iconArt('deck','bottom-menu-icon-art',label):(menuKey?menuArt(menuKey,'bottom-menu-art',label):icon(ic));return `<button data-go="${id}" class="${active?'active':''}" ${active?'aria-current="page"':''} aria-label="${label}"><span class="nav-art">${artMarkup}</span>${active?'<i></i>':''}</button>`;}).join('')}</nav><div class="screen-loader" data-screen-loader hidden><div><b>MOB PIECE BATTLE</b><span></span><small>IMAGE LOADING...</small></div></div><div class="toast" role="status"></div></div>`;
  if(route==='gacha')bindGacha();
  app.querySelector('#main').scrollTop=scroll;
  if(route==='deck'&&app.querySelector('.deck-panel-scroll'))app.querySelector('.deck-panel-scroll').scrollTop=deckScroll;
  if(focused)app.querySelector('[data-add="'+focused+'"]')?.focus({preventScroll:true});
  if(route==='figure')app.querySelector('#figure-search').value=query;
  if(route==='display')app.querySelector('#display-search').value=displayQuery;
  app.querySelectorAll('img').forEach(img=>{const fallback=()=>{img.hidden=true;if(img.nextElementSibling?.classList.contains('missing'))img.nextElementSibling.hidden=false;};if(img.complete&&!img.naturalWidth)fallback();else img.addEventListener('error',fallback,{once:true});});
  settleScreenImages();cancelTowerDepth=mountTowerDepth(app);
}
export function toast(msg,tone){if(tone==='error')sound.play('error');const el=app.querySelector('.toast');if(!el)return;el.textContent=msg;el.classList.add('visible');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('visible'),2400);}
function commitDeck(deck){if(!commitProfile(prepareSoulDeck(profile,deck)))throw Error('保存できませんでした。編成は変更していません。');}
function persist(){if(!saveProfile())toast('この環境では保存できません。現在の画面内で保持します。');}
function competitionAction(action){try{
  if(action==='dismiss-notice'){dismissCompetitionNotice(profile);persist();render();return true;}
  if(action==='cup-join'||action==='cup-skip'){chooseRankUpTournament(profile,action==='cup-join');persist();render();return true;}
}catch(err){toast(err.message,'error');return true;}return false;}

let battleBusy=false;
function recordHistory(target,result,request,extra={}){target.battleHistory=Array.isArray(target.battleHistory)?target.battleHistory:[];target.battleStats=target.battleStats||{battles:0,wins:0,qualifierBattles:0,leagueBattles:0,rankUpWins:0,masterWins:0};target.battleStats.battles++;if(result.won)target.battleStats.wins++;if(String(extra.mode||'').startsWith('qualifier'))target.battleStats.qualifierBattles++;if(String(extra.mode||'').startsWith('mob-league'))target.battleStats.leagueBattles++;if(String(extra.mode||'').startsWith('rankup-tournament')&&result.won)target.battleStats.rankUpWins++;if(String(extra.mode||'').startsWith('mob-master')&&result.won)target.battleStats.masterWins++;applyBattleFigureRecords(target,result);target.battleHistory.push({...enrichedHistoryRow(result,request,extra),at:Date.now()});if(target.battleHistory.length>200)target.battleHistory.splice(0,target.battleHistory.length-200);}
function competitionBattleRequest(type){
  if(type==='qualifier'){
    const q=ensureQualifier(profile);if(!q||q.results.length>=2)throw new Error('今週のMOBリーグ予選は終了しています。');const o=q.opponents[q.results.length];
    return {request:{mode:'competition',title:'MOB LEAGUE QUALIFIER',opponentName:o?.name||'CPU',cpuRank:q.rank,context:{type},forfeitCountsLoss:true},resolve:(result,target)=>{const r=recordQualifierResult(target,result.won);recordHistory(target,result,{title:'MOB LEAGUE QUALIFIER',opponentName:o?.name||'CPU'},{mode:'qualifier',rank:q.rank});return {reward:r.reward,message:`予選 ${result.won?'WIN':'LOSE'} · ${r.points>0?'+':''}${r.points}PT`};}};
  }
  if(type==='cup'){
    const t=currentRankUp(profile);if(!t||t.status!=='active')throw new Error('現在プレイできるランクアップトーナメントはありません。');const name=t.opponents[t.round]||'CPU';
    return {request:{mode:'competition',title:'RANK UP TOURNAMENT',opponentName:name,cpuRank:t.rankAtEntry,context:{type},forfeitCountsLoss:true},resolve:(result,target)=>{const r=recordRankUpResult(target,result.won);recordHistory(target,result,{title:'RANK UP TOURNAMENT',opponentName:name},{mode:'rankup-tournament',rank:t.rankAtEntry});return {reward:r.reward||null,message:r.finished?(r.winner?'TOURNAMENT WIN':'TOURNAMENT FINISH'):`${result.won?'NEXT ROUND':'TOURNAMENT LOSE'}`};}};
  }
  if(type==='league'){
    const lf=getLeagueFinal(profile),matches=currentLeagueMatches(profile);if(!lf||!matches.some(x=>!x.result))throw new Error('現在プレイできるMOBリーグの試合はありません。');const nextMatch=matches.find(x=>!x.result);
    return {request:{mode:'competition',title:'MOB LEAGUE',opponentName:nextMatch?.name||'CPU',cpuRank:profile.rank,context:{type},forfeitCountsLoss:true},resolve:(result,target)=>{const r=recordLeagueFinalResult(target,result.won);recordHistory(target,result,{title:'MOB LEAGUE',opponentName:nextMatch?.name||'CPU'},{mode:'mob-league',rank:profile.rank});return {reward:r.reward||null,message:`MOB LEAGUE ${result.won?'WIN':'LOSE'}`};}};
  }
  if(type==='master'){
    const mc=getMasterChallenge(profile);if(!mc||mc.winner)throw new Error('現在プレイできるMOB MASTER決定戦はありません。');const opponentName=mc.defender==='PLAYER'?mc.challenger:mc.defender;
    return {request:{mode:'competition',title:'MOB MASTER MATCH',opponentName:opponentName||'CPU',cpuRank:'SS',context:{type},forfeitCountsLoss:true},resolve:(result,target)=>{const r=recordMasterChallengeResult(target,result.won);recordHistory(target,result,{title:'MOB MASTER MATCH',opponentName:opponentName||'CPU'},{mode:'mob-master',rank:'SS'});return {reward:r.reward||null,message:r.winner?`${r.winner==='PLAYER'?'MOB MASTER!':'決定戦終了'}`:`MOB MASTER MATCH ${result.won?'WIN':'LOSE'}`};}};
  }
  throw new Error('UNKNOWN_COMPETITION_BATTLE');
}
async function startBattleFromUi(spec){
  if(battleBusy)return; battleBusy=true;
  try{
    let request,onResolved;
    if(spec.startsWith('tower-calendar:')){
      if(location.hash!=='#tower-calendar-event'||towerWeekReceipt(profile)?.stage!=='held')throw Error('タワーの週報告から今週の大会を開いてください。');
      const game=competitionBattleRequest(spec.slice('tower-calendar:'.length));request=game.request;
      const deck=towerWeekReceipt(profile).battleDeck;
      if(Array.isArray(deck)&&validateSoulDeck(deck,profile.owned,{}).valid)request.playerDeck=[...deck];
      onResolved=result=>{const next=structuredClone(profile),out=game.resolve(result,next);if(!commitProfile(next))throw Error('大会結果を保存できませんでした。');return out;};
    }else if(spec.startsWith('rematch:')){
      request=towerRematchRequest(profile,spec.slice('rematch:'.length));
      onResolved=result=>{const next=structuredClone(profile),out=recordProgressBattle(next,result,request);if(!commitProfile(next))throw Error('対戦結果を保存できませんでした');return {reward:out.reward,message:out.reward?'初回対戦報酬！ ダイヤ10＋1,000コイン':result.won?'再戦に勝利！':'何度でも挑戦できます'};};
    }else{throw Error('タワーで勝利済みの相手を選んでください');}
    const result=await launchBattle({profile,request,onResolved,saveProfile,testMode:testSettings.enabled&&profile.testMode});if(!result?.cancelled){render();}
  }catch(err){render();toast(err?.message||'バトルを開始できませんでした。','error');}
  finally{battleBusy=false;}
}

function openFigureInfo(id){
 const route=location.hash.slice(1);
 const f=byId.get(id);if(!f)return;
 const dlg=document.createElement('dialog');dlg.className='figure-dex-dialog';
 dlg.innerHTML='<section><button class="figure-dex-close" aria-label="閉じる">×</button><div class="figure-dex-hero">'+art(f)+'</div><h2>'+f.name+'</h2><p>所持 '+(profile.owned[id]||0)+'</p><p>入手順：'+(profile.figurePlus?.[id]||[]).map((n,i)=>`${i+1}体目 ＋${n}（ATK・DEF ＋${plusBonus(n)}）`).join('<br>')+'</p>'+soulInfo(f)+(route==='deck'?`<div class="figure-deck-actions"><button data-info-add>＋ 1体追加</button><button data-info-replace>入れ替え</button>${soulById.get(id)?.soulClass!=='seed'?'<button data-info-materials>おすすめの融合素材を見る</button>':''}<p role="status" class="deck-add-reason"></p></div>`:'')+'</section>';
 document.body.appendChild(dlg);dlg.showModal();const close=()=>{dlg.close();dlg.remove();};
 if(route==='deck'){
  const add=dlg.querySelector('[data-info-add]'),status=soulDeckAddStatus(profile,id);add.disabled=!status.allowed;dlg.querySelector('.deck-add-reason').textContent=status.reasons.join(' / ');dlg.querySelector('[data-info-replace]').disabled=!ensureSoulDecks(profile).length;
  add.onclick=()=>{try{commitDeck([...ensureSoulDecks(profile),id]);close();render({preserveScroll:true});toast('1体追加して保存しました');}catch(error){dlg.querySelector('.deck-add-reason').textContent=error.message;}};
  dlg.querySelector('[data-info-replace]').onclick=()=>{close();openDeckReplace(ctx,id,{render,toast});};
  dlg.querySelector('[data-info-materials]')?.addEventListener('click',()=>{close();const b=document.createElement('button');b.dataset.soulRecommend=id;handleDeckAssist(b,ctx,{render,persist,toast});});
 }
dlg.querySelector('.figure-dex-close').onclick=close;dlg.addEventListener('click',e=>{if(e.target===dlg)close();});dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
}

function setRank(rank){
  if(!RANKS.includes(rank))throw new Error('不正なランクです。');
  profile.rank=rank;
  if(!profile.highestRank||RANKS.indexOf(rank)>RANKS.indexOf(profile.highestRank))profile.highestRank=rank;
}
function grantAllFigures(){
  profile.owned=profile.owned||{};
  figures.filter(f=>!f.pending).forEach(f=>{profile.owned[f.sourceId]=Math.max(profile.owned[f.sourceId]||0,OWN_CAP[f.rarity]||1);});
  if(!profile.centerId||!byId.has(profile.centerId))profile.centerId=figures.find(f=>!f.pending)?.sourceId||'01';
  if(!profile.avatarId||!byId.has(profile.avatarId))profile.avatarId=profile.centerId;
}

app.addEventListener('input',e=>{if(e.target.id==='rematch-search')filterRematches(app);});
app.addEventListener('change',e=>{if(e.target.id==='rematch-area')filterRematches(app);if(e.target.id==='mission-rank-view'){selectMissionRank(e.target.value);render({preserveScroll:true});}});
app.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
if(handleWardrobe(b,{profile,commitProfile,render,toast}))return;
if(b.hasAttribute('data-save-reset')){openSaveReset({onDeleted:()=>{sound.stopAll();location.reload();}});return;}
if(handleTowerShop(b,ctx,{render,toast}))return;
if(await handleTower(b,ctx,{render,toast}))return;
if(b.hasAttribute('data-figure-favorites')){collectionFavorites=!collectionFavorites;b.setAttribute('aria-pressed',String(collectionFavorites));refreshSearch(app.querySelector('#figure-search'));return;}
if(b.dataset.figureFavorite){e.preventDefault();e.stopPropagation();const id=b.dataset.figureFavorite;if(!commitProfile(prepareFavoriteToggle(profile,id))){toast('保存できませんでした。お気に入りは変更していません。','error');return;}refreshSearch(app.querySelector('#figure-search'));const replacement=[...app.querySelectorAll('[data-figure-favorite]')].find(el=>el.dataset.figureFavorite===id);(replacement||app.querySelector('[data-figure-favorites]'))?.focus({preventScroll:true});return;}
if(b.dataset.battleCube||b.dataset.battleMat){setBattleStyle(profile,b.dataset.battleCube?'cube':'mat',b.dataset.battleCube||b.dataset.battleMat);persist();render({preserveScroll:true});toast('バトルデザインを変更しました');return;}
if(b.hasAttribute('data-deck-view')){selectDeckView(b.dataset.deckView);render();return;}
if(b.hasAttribute('data-deck-done')){const check=validateSoulDeck(ensureSoulDecks(profile),profile.owned,{profile});if(!check.valid){toast(check.errors[0]||'45体の編成を確認してください','error');return;}location.hash='battle';toast('このデッキで準備できました');return;}
if(b.hasAttribute('data-deck-build-new')){openDeckBuilder(ctx,{render,toast});return;}
if(b.hasAttribute('data-soul-clear')){openDeckClear(ctx,{render,toast});return;}
if(b.dataset.deckReplace){openDeckReplace(ctx,b.dataset.deckReplace,{render,toast});return;}
if(handleDeckAssist(b,ctx,{render,persist,toast}))return;
if(b.hasAttribute('data-deck-reset-filters')){deckQuery='';deckTag='ALL';deckRarity='ALL';deckSeries='ALL';profile.soulDeckFilter='all';render({preserveScroll:true});return;}
if(b.hasAttribute('data-open-guide')){openRuleGuide({profile,saveProfile});return;}
if(b.hasAttribute('data-deck-expand')){openDeckExpansion({profile,commitProfile,onPurchased:()=>{render({preserveScroll:true});toast('デッキ保存枠を1つ追加しました');}});return;}
if(b.hasAttribute('data-soul-slot')){ensureSoulDecks(profile);profile.soulDeckSlot=Number(b.dataset.soulSlot);persist();render({preserveScroll:true});return;}
if(b.hasAttribute('data-soul-filter')){profile.soulDeckFilter=b.dataset.soulFilter;persist();render({preserveScroll:true});return;}


if(b.dataset.initialReview){initialSelection=b.dataset.initialReview;render();return;}
  if(b.hasAttribute('data-initial-back')){initialSelection=null;render();return;}
  if(b.dataset.initialConfirm){try{const next=prepareInitialChoice(profile,b.dataset.initialConfirm);if(!commitProfile(next))throw Error('保存できませんでした。スターターは未受領です。もう一度お試しください。');initialSelection=null;sound.play('starter');location.hash='deck';render();toast(next.initialChoice.deckSlot<0?'所持品に追加しました。保存済みデッキは維持しています。':'スターターを受け取りました');}catch(err){toast(err.message,'error');}return;}
  if(b.hasAttribute('data-piece-starter')){try{const starter=towerStarters.find(s=>s.id===b.dataset.pieceStarter);if(!starter)throw Error('スターターが見つかりません');const check=validateSoulDeck(starter.deck,profile.owned,{profile});if(!check.valid)throw Error(check.errors[0]||'45体の編成を確認してください');commitDeck(starter.deck);render({preserveScroll:true});sound.play('starter');toast('スターターをセットしました');}catch(err){toast(err.message,'error');}return;}
if(b.hasAttribute('data-soul-starter')&&testSettings.enabled&&profile.testMode){try{applyStarter(profile,b.dataset.soulStarter);persist();render({preserveScroll:true});sound.play('starter');toast('テスト用スターターデッキをセットしました');}catch(err){toast(err.message,'error');}return;}
if(['data-soul-add','data-soul-remove','data-soul-auto','data-soul-clear'].some(a=>b.hasAttribute(a))){try{let deck=[...ensureSoulDecks(profile)];if(b.hasAttribute('data-soul-add'))deck.push(b.dataset.soulAdd);if(b.hasAttribute('data-soul-remove'))deck.splice(Number(b.dataset.soulRemove),1);if(b.hasAttribute('data-soul-auto'))deck=autoSoulDeck(profile.owned,{profile});if(b.hasAttribute('data-soul-clear'))deck=[];commitDeck(deck);sound.play(b.hasAttribute('data-soul-add')?'deckAdd':b.hasAttribute('data-soul-remove')?'deckRemove':'deckArrange');render({preserveScroll:true});}catch(err){toast(err.message,'error');}return;}
if(b.hasAttribute('data-week-open')){const modal=app.querySelector('[data-week-modal]');if(modal)modal.hidden=false;return;}
if(b.hasAttribute('data-week-close')){const modal=app.querySelector('[data-week-modal]');if(modal)modal.hidden=true;return;}
if(b.hasAttribute('data-week-confirm')){if(towerWeekReceipt(profile)){toast('タワーの週報告から進めてください。','error');return;}try{advanceWeek(profile);persist();render();}catch(err){toast(err.message,'error');}return;}
if(b.dataset.testComp){if(!profile.testMode){toast('TEST MODEをONにしてください。');return;}try{const v=b.dataset.testComp;if(v.startsWith('cup:'))testEnterRankUpTournament(profile,v.split(':')[1]);else if(v==='league')testEnterLeague(profile);else if(v==='master')testEnterMasterMatch(profile);else if(v==='restore'){if(!restoreCompetitionFromTest(profile))throw new Error('戻せるテスト前データがありません。');}persist();render();toast(v==='restore'?'通常の大会進行へ戻しました':'TEST MODEへ移動しました');}catch(err){toast(err.message,'error');}return;}
if(b.hasAttribute('data-collection-reset')){query='';rarity='ALL';collectionStatus='ALL';collectionSort='DEX_ASC';collectionTag='ALL';render();return;}
if(b.dataset.historyFilter){historyFilter=b.dataset.historyFilter;render({preserveScroll:true});return;}
if(b.dataset.calendarView){calendarView=b.dataset.calendarView;render({preserveScroll:true});return;}
if(b.dataset.calendarMonth){calendarMonth=Number(b.dataset.calendarMonth);calendarView='month';render({preserveScroll:true});return;}
if(b.dataset.calendarOpenMonth){calendarMonth=Number(b.dataset.calendarOpenMonth);calendarView='month';render();return;}
if(b.dataset.collectionStatus){collectionStatus=b.dataset.collectionStatus;render();return;}
if(b.dataset.figureInfo){openFigureInfo(b.dataset.figureInfo);return;}
if(b.dataset.playerAvatar){profile.avatarId=b.dataset.playerAvatar;if(profile.wardrobe)profile.wardrobe.enabled=false;persist();render({preserveScroll:true});toast('プレイヤーアバターを変更しました');return;}
if(b.hasAttribute('data-mission-claim-all')){try{const next=structuredClone(profile),reward=claimAllMissions(next,{figures,byId});if(!commitProfile(next))throw Error('保存できませんでした');sound.play('reward');render();toast(`MISSION ALL CLEAR！ ${reward.coins.toLocaleString('ja-JP')} COIN + ${reward.diamonds} DIAMOND · ${reward.count}件`);}catch(err){toast(err.message,'error');}return;}
if(b.dataset.rivalSelect){selectRival(app,profile,b.dataset.rivalSelect);sound.play('select');return;}
if(b.dataset.missionCategory){selectMissionCategory(b.dataset.missionCategory);render({preserveScroll:true});return;}
if(b.dataset.missionClaim){try{const next=structuredClone(profile),reward=claimMission(next,b.dataset.missionClaim,{figures,byId});if(!commitProfile(next))throw Error('保存できませんでした');sound.play('reward');render();toast(`MISSION CLEAR！ ${reward.coins.toLocaleString('ja-JP')} COIN + ${reward.diamonds} DIAMOND`);}catch(err){toast(err.message,'error');}return;}
if(b.dataset.testAction){
  try{
    const action=b.dataset.testAction;
    if(action==='toggle-mode'){profile.testMode=!profile.testMode;if(!profile.testMode)for(const [id,n] of Object.entries(profile.owned)){const f=byId.get(id);if(f)profile.owned[id]=Math.min(n,OWN_CAP[f.rarity]);}if(profile.testMode){profile.coins=testSettings.maxCurrency;profile.diamonds=testSettings.maxCurrency;profile.rubies=testSettings.maxCurrency;}persist();render();toast(`TEST MODE ${profile.testMode?'ON':'OFF'}`);return;}
    if(!profile.testMode)throw new Error('先にTEST MODEをONにしてください。');
    if(action==='coins-max')profile.coins=testSettings.maxCurrency;
    else if(action==='diamonds-max')profile.diamonds=testSettings.maxCurrency;
    else if(action==='rubies-max')profile.rubies=testSettings.maxCurrency;
    else if(action==='figures-max')grantAllFigures();
    else if(action==='figure-25'){const id=document.querySelector('#test-figure-select')?.value;const f=byId.get(id);if(!f||f.pending)throw new Error('フィギュアを選んでください。');profile.owned[id]=25;profile.testFigureId=id;}
    persist();render({preserveScroll:true});toast('テスト用データを適用しました');
  }catch(err){toast(err.message,'error');}return;
}
if(b.dataset.testRank){try{if(!profile.testMode)throw new Error('先にTEST MODEをONにしてください。');setRank(b.dataset.testRank);persist();render({preserveScroll:true});toast(`テストランクを ${b.dataset.testRank} に変更しました`);}catch(err){toast(err.message,'error');}return;}
if(b.dataset.comp&&competitionAction(b.dataset.comp))return;if(b.dataset.compBattle){await startBattleFromUi('tower-calendar:'+b.dataset.compBattle);return;}if(b.dataset.battleStart){await startBattleFromUi(b.dataset.battleStart);return;}handleGacha(b);if(b.dataset.editShelf!==undefined)displaySlot=Number(b.dataset.editShelf);if(b.dataset.go){location.hash=b.dataset.go;return;}if(b.dataset.displaySlot!==undefined){displaySlot=Number(b.dataset.displaySlot);render({preserveScroll:true});}if(b.dataset.displayFigure){const f=byId.get(b.dataset.displayFigure);if(!usableFigure(f))return;profile.displayIds[displaySlot]=f.sourceId;persist();render({preserveScroll:true});toast('展示フィギュアを変更しました');}if(b.dataset.center){profile.centerId=b.dataset.center;persist();render();toast('センターフィギュアを変更しました');}if(b.dataset.filter){rarity=b.dataset.filter;render();}if(b.dataset.action==='motion'){profile.reducedMotion=!profile.reducedMotion;persist();render();}if(b.dataset.action==='center-next'){const released=figures.filter(f=>!f.pending);profile.centerId=released[(released.findIndex(f=>f.sourceId===profile.centerId)+1)%released.length].sourceId;persist();render();}if(b.dataset.mode){const mode=modes.find(m=>m.id===b.dataset.mode);if(mode?.id==='tournament'){location.hash='tournament';return;}if(mode?.id==='random'){await startBattleFromUi('random');return;}if(mode?.id==='free'){await startBattleFromUi('free:easy');return;}toast(`${mode.label}：${mode.status}`);}});
// Search only replaces results. Keep the native input node, IME composition and keyboard alive.
const composingSearch=new Set();
function refreshSearch(input){
 const id=input.id;let markup,selectors;
 if(id==='figure-search'){query=input.value;markup=collectionScreen(ctx,query,rarity,collectionStatus,collectionSort,collectionTag,collectionGroup,collectionFavorites);selectors=['.soul-grid','[data-figure-count]'];}
 else if(id==='deck-search'){deckQuery=input.value;markup=deckScreen(ctx,{query:deckQuery,tag:deckTag,rarity:deckRarity,series:deckSeries});selectors=['#deck-inventory'];}
 else if(id==='display-search'){displayQuery=input.value;markup=displayScreen(ctx,displaySlot,displayQuery);selectors=['.figure-grid','.count'];}else return;
 const fragment=document.createElement('template');fragment.innerHTML=markup;
 for(const selector of selectors){const current=app.querySelector(selector),next=fragment.content.querySelector(selector);if(current&&next)current.replaceWith(next);}
}
app.addEventListener('compositionstart',e=>composingSearch.add(e.target));
app.addEventListener('compositionend',e=>{composingSearch.delete(e.target);refreshSearch(e.target);});
app.addEventListener('input',e=>{if(!e.isComposing&&!composingSearch.has(e.target))refreshSearch(e.target);});
app.addEventListener('search',e=>{if(!composingSearch.has(e.target))refreshSearch(e.target);});
app.addEventListener('change',e=>{if(handleTowerChange(e.target,ctx,{render}))return;if(e.target.id==='deck-series-filter'){deckSeries=e.target.value;refreshSearch(app.querySelector('#deck-search'));}if(e.target.id==='deck-rarity-filter'){deckRarity=e.target.value;refreshSearch(app.querySelector('#deck-search'));}if(e.target.id==='deck-tag-filter'){deckTag=e.target.value;refreshSearch(app.querySelector('#deck-search'));}});

app.addEventListener('change',e=>{if(e.target.id==='figure-collection'){collectionGroup=e.target.value;render({preserveScroll:true});}if(e.target.id==='figure-sort'){collectionSort=e.target.value;render({preserveScroll:true});}if(e.target.id==='figure-tag-filter'){collectionTag=e.target.value;render({preserveScroll:true});}});
async function boot(){try{initGacha(ctx,render,toast);const center=byId.get(profile.centerId)||figures.find(f=>!f.pending);const centerImage=center?imagePath(center):null;const missing=await preloadUrls(criticalUiUrls(profile,centerImage),(done,total)=>window.mpbBootProgress?.(done,total,'UI / FIGURE'));if(missing.length)throw Error('起動用画像 '+missing.length+'件を読み込めませんでした。再読み込みしてください。');window.addEventListener('hashchange',()=>{try{render();}catch(err){showBootError(err);}});render();document.documentElement.dataset.mpbReady='1';window.dispatchEvent(new CustomEvent('mpb:ready'));if(profile.ruleGuideVersion!==RULE_GUIDE_VERSION)openRuleGuide({profile,saveProfile});if(!storageAvailable)toast('ブラウザ保存を利用できません','error');}catch(err){showBootError(err);}}
function showBootError(err){window.dispatchEvent(new CustomEvent('mpb:boot-error',{detail:String(err?.message||err)}));console.error('[MPB] boot error',err);document.documentElement.dataset.mpbReady='error';const msg=String(err?.message||err||'UNKNOWN_ERROR');app.innerHTML=`<div class="boot-error"><div><small>MOB PIECE BATTLE</small><h1>起動エラー</h1><p>ゲームの読み込みに失敗しました。</p><code>${msg.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))}</code><button onclick="location.reload()">再読み込み</button></div></div>`;}
boot();
