// Fill gaps without overriding an existing or subsequently authored passive.
const missingPassives = {
  '58': {
    name:'CBの結束',
    description:'このフィギュアが場にいる間、自分の場の他のフィギュアのDEFを10アップする。',
    aura:{excludeSelf:true,def:10},
  },
  'BFX046': {
    name:'リミックス・グルーヴ',
    description:'このフィギュアが攻撃を宣言するたび、このターン中、自身のATKを10アップする（累積）。',
    attackRamp:10,
  },
  'NS2_053': {
    name:'大地のアメ結晶',
    description:'自分の場の地属性フィギュア1体につき、自身のATKを10アップする（自身も数える）。',
    fieldScale:{scope:'own',attribute:'地',atk:10},
  },
  'NS2_054': {
    name:'琥珀の飴衣',
    description:'このフィギュアが場にいる間、自分の場の他の「アメ戦士」タグを持つフィギュアのDEFを20アップする。',
    aura:{tags:['ns2-ame'],excludeSelf:true,def:20},
  },
};

export function fillMobPassives(catalog){
  return {...catalog,figures:catalog.figures.map(f=>{
    const passive=Object.hasOwn(missingPassives,f.id)?missingPassives[f.id]:null;
    if(!passive||(f.rarity!=='MOB'&&f.soulClass!=='mob')||Object.keys(f.passive??{}).length)return f;
    const line=`【パッシブ：${passive.name}】${passive.description}`;
    const skill=f.soulSkill;
    return {...f,passive:{...passive},soulSkill:{
      ...skill,
      description:`${skill.description}\n${line}`,
      effect:`${skill.effect??skill.description}\n${line}`,
    }};
  })};
}
