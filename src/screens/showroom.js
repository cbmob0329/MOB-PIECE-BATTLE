import {publicAsset} from '../data/public-assets.js';
import {towerPortal} from '../components/tower-atrium.js';
import {wardrobeHomeButton} from '../components/wardrobe-avatar.js';
import {missionHomeButton} from '../components/mission-art.js';
import {battleStyleHome} from './battleCustomize.js';
import {ensureSoulDecks} from '../game/soul-battle.js';

const tileLabels={battle:'対戦',figure:'図鑑',deck:'デッキ編成',gacha:'ガチャ',history:'戦績',shop:'ショップ',player:'プレイヤー',settings:'設定',collection:'コレクション',partner:'パートナー',boss:'ボス',quest:'クエスト',original:'オリジナル'};
const menuTile=(art,label,sub,route,extra='')=>`<button class="home-menu-tile ${extra}" data-go="${route}" aria-label="${label}${sub?'・'+sub:''}"><span class="piece-tile-art" aria-hidden="true">${art}</span><span class="piece-tile-name">${tileLabels[route]||label}</span></button>`;
const shelfRow=(items,extra='')=>`<div class="home-menu-shelf-row ${extra}"><i class="home-shelf-board" aria-hidden="true"></i>${items.join('')}</div>`;

export function homeScreen({figures,byId,profile,icon,art,menuArt,iconArt}){
 const f=byId.get(profile.centerId)||figures.find(x=>!x.pending)||figures[0];
 if(!f)return '<section class="library"><div class="page-heading"><h1>MOB PIECE BATTLE</h1><p>フィギュアデータを読み込めませんでした。</p></div></section>';
 if(profile.centerId!==f.sourceId)profile.centerId=f.sourceId;
 const mainShelves = [
  shelfRow([
    menuTile(menuArt('battle','home-menu-art','BATTLE'),'BATTLE','バトル','battle','highlight'),
    menuTile(menuArt('figure','home-menu-art','FIGURE'),'FIGURE','フィギュア一覧','figure'),
    menuTile(iconArt('deck','home-menu-art deck-menu-art','DECK'),'DECK','デッキ編成','deck'),
    menuTile(menuArt('gacha','home-menu-art','GACHA'),'GACHA','ガチャ','gacha')
  ]),
  shelfRow([
    missionHomeButton(),
    wardrobeHomeButton(),
    menuTile(menuArt('history','home-menu-art','HISTORY'),'HISTORY','全戦績を見る','history'),
    menuTile(menuArt('shop','home-menu-art','MOB SHOP'),'MOB SHOP','ショップ','shop')
  ]),
  shelfRow([
    menuTile(menuArt('player','home-menu-art','PLAYER'),'PLAYER','アバター変更・戦績','player'),
    menuTile(menuArt('settings','home-menu-art','SETTINGS'),'SETTINGS','テストモード・設定','settings'),
    menuTile(menuArt('collection','home-menu-art','COLLECTION'),'COLLECTION','後日実装予定','collection')
  ],'compact')
 ];
 const futureShelves = [
  shelfRow([
    menuTile(menuArt('partner','home-menu-art','PARTNER'),'PARTNER','後日','partner','future'),
    menuTile(menuArt('boss','home-menu-art','BOSS'),'BOSS','後日','boss','future'),
    menuTile(menuArt('quest','home-menu-art','QUEST'),'QUEST','スペシャルバトル','quest','future')
  ]),
  shelfRow([
    menuTile(menuArt('original','home-menu-art','ORIGINAL'),'ORIGINAL','オリジナルフィギュア','original','future')
  ],'compact')
 ];

 return `<section class="showroom"><div class="room-heading"><div><span class="eyebrow">YOUR OWN LITTLE UNIVERSE</span><h1>MOB PIECE<span>BATTLE</span></h1></div><button class="edition" data-go="display" aria-label="展示フィギュアを選ぶ">COLLECTION<br><b>ROOM 01</b><i>展示を変更 ↗</i></button></div><div class="room-lines" aria-hidden="true"></div><button class="shelf left-shelf" data-go="display" data-edit-shelf="0" aria-label="左の展示フィギュアを変更"><span>MY COLLECTION</span><div class="shelf-piece">${art(byId.get(profile.displayIds[0]))}</div><div class="shelf-piece">${art(byId.get(profile.displayIds[1]))}</div></button><button class="shelf right-shelf" data-go="display" data-edit-shelf="2" aria-label="右の展示フィギュアを変更"><span>THE MOB CLUB</span><div class="shelf-piece">${art(byId.get(profile.displayIds[2]))}</div><div class="shelf-piece">${art(byId.get(profile.displayIds[3]))}</div></button><div class="vertical-label">COLLECT. BUILD. BATTLE.</div><button class="room-action" data-go="figure">${menuArt('figure','room-menu-art','FIGURE')}<span>図鑑</span><b>↗</b></button><div class="spotlight" aria-hidden="true"></div><div class="hero-piece">${art(f,'hero-art')}</div><div class="plinth" aria-hidden="true"><span>MOB PIECE COLLECTION</span></div><span class="rarity-badge">${f.rarity}<small>FIGURE</small></span><button class="rotate-piece" data-action="center-next" aria-label="次のセンターフィギュア">↻</button><div class="hero-label"><span>${f.displayNo} <i>•</i> CENTER FIGURE</span><h2>${f.name}</h2><button data-go="figure">フィギュアを変更 ${icon('arrow')}</button></div></section><section class="home-controls"><button class="battle-cta battle-cta-image" style="--home-arena:url('${new URL(publicAsset('assets/towers/layers/versus-arena-retro-oct09.png'),document.baseURI).href}')" data-go="battle"><span class="battle-image">${menuArt('battle','battle-home-art','BATTLE')}</span><span><small>対戦・再戦</small><strong>BATTLE</strong><em>対戦ロビーへ</em></span><b>↗</b></button>${towerPortal()}<div class="deck-status"><span><i></i> MY TEAM <b>デッキを組んで、アリーナへ。</b></span><button data-go="deck">${iconArt('deck','deck-status-art','DECK')}${ensureSoulDecks(profile).length}<small>/45</small> ${icon('arrow')}</button></div>${battleStyleHome(profile)}<h2 class="home-menu-heading">MOB MENU <span>棚に並んだ素材ボタンから各機能へ</span></h2><div class="home-shelf-display">${mainShelves.join('')}</div><h2 class="home-menu-heading future">FUTURE <span>後日追加予定</span></h2><div class="home-shelf-display future-display">${futureShelves.join('')}</div><div class="home-footnote">あなただけのコレクションから、バトルが始まる。</div></section>`;
}
