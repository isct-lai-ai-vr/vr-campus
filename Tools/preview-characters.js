// The characters of the avatar mode: who there is, what they look like and how they move. All of them are made
// of blocks like the people of the campus (preview-crowd.js), but hang on joints, so that every movement blends
// into the next. The screen to choose one is preview-cast.js. Tools/preview.mjs inserts this file into Preview/index.html.
const{COLOURS,CAST,MOST,chosen,personOf,lookOf,keepChoice,makeFigure}=(()=>{
const COLOURS={黒:'2a2624',こげ茶:'5b4030',茶:'a0683a',金:'d9b36a',銀:'aab3bf',赤:'b5473a',オレンジ:'f08a3c',黄:'e6b244',緑:'4f8a5b',青緑:'34857f',水色:'8fb9dd',青:'2f6fe0',紺:'2d3979',紫:'82689e',ピンク:'e08fa4',白:'f2f1ec',灰:'717784',ベージュ:'b9a47e'}
const HAIRS=['黒','こげ茶','茶','金','銀','赤','紫','ピンク'],CLOTHES=['青','紺','水色','青緑','緑','黄','オレンジ','赤','ピンク','白','黒'],LOWER=['紺','青','青緑','黒','灰','こげ茶','ベージュ','白','赤']

// ---------------------------------------------------------------- blocks
// A block hangs on a joint: [joint, x, y, z, width, height, depth, colour, turn x, y, z]. y is up, the face looks to +z.
// Colours: hex, or `hair`, `top`, `bottom` (what one chooses) and `skin`; ':.8' makes them darker.
const JOINTS=['hips','chest','head','armL','foreL','armR','foreR','legL','shinL','footL','legR','shinR','footR','sway','front','rear'],J=Object.fromEntries(JOINTS.map((n,i)=>[n,i]))
const pair=(n,x,...rest)=>[[n+'L',-x,...rest],[n+'R',x,...rest]],both=(n,x,y,z,w,h,d,c,a=0,b=0,g=0)=>[[n,-x,y,z,w,h,d,c,a,-b,-g],[n,x,y,z,w,h,d,c,a,b,g]]
const face=[['head',0,.155,0,.295,.3,.27,'skin'],...both('head',.067,.152,.137,.034,.052,.012,'2b2523'),...both('head',.067,.205,.137,.056,.013,.012,'hair:.8'),['head',0,.078,.136,.05,.012,.01,'b3705c'],['chest',0,.63,0,.13,.09,.13,'skin']]
const cap=[['head',0,.318,-.008,.325,.085,.305,'hair'],['head',0,.2,-.137,.325,.2,.06,'hair'],['head',0,.283,.137,.325,.062,.04,'hair'],...both('head',.156,.225,-.045,.03,.17,.2,'hair')]
const hairs={
 ショート:cap,
 くせ毛:[...cap,['head',-.09,.375,.06,.11,.09,.1,'hair',.3,0,.35],['head',.05,.39,.02,.12,.1,.11,'hair',-.2,.3,-.25],['head',.11,.365,-.08,.1,.09,.11,'hair',-.5,0,-.5],['head',-.06,.375,-.1,.12,.09,.11,'hair',-.6,.2,.3],['head',-.17,.27,-.1,.06,.09,.1,'hair',0,0,.5],['head',.17,.27,-.1,.06,.09,.1,'hair',0,0,-.5],['head',.06,.27,.158,.1,.07,.03,'hair',0,0,.35]],
 ボブ:[...cap,...both('head',.163,.13,-.02,.045,.24,.23,'hair'),['head',0,.12,-.15,.34,.25,.075,'hair'],...both('head',.13,.235,.146,.07,.08,.035,'hair')],
 ロング:[...cap,...both('head',.162,.1,.03,.04,.3,.11,'hair'),['sway',0,-.16,-.03,.33,.5,.075,'hair'],['sway',0,-.44,-.03,.25,.1,.06,'hair:.9']],
 ポニーテール:[...cap,['head',0,.27,-.185,.09,.09,.06,'top'],['sway',0,-.02,-.075,.13,.2,.11,'hair'],['sway',0,-.2,-.09,.1,.2,.085,'hair'],['sway',0,-.34,-.09,.06,.1,.06,'hair:.9']],
 カール:[...cap,['head',0,.375,0,.33,.12,.31,'hair'],...both('head',.13,.36,.09,.13,.13,.13,'hair',.3,.4,.2),...both('head',.14,.35,-.09,.14,.14,.14,'hair',.2,-.4,.3),...both('head',.18,.23,-.06,.1,.15,.17,'hair',0,.3,.15),['head',0,.24,-.18,.25,.19,.1,'hair'],...both('head',.06,.315,.15,.11,.09,.07,'hair',.2,0,.3)],
}
const headphones=[['head',0,.41,0,.36,.035,.07,'39404f'],...both('head',.195,.3,0,.03,.22,.05,'39404f'),...both('head',.205,.19,0,.06,.14,.14,'top')]
const arms=(upper,fore,hand='skin')=>[...pair('arm',0,-.145,0,.124,.31,.154,upper),...pair('fore',0,-.125,0,.111,.25,.125,fore),...pair('fore',0,-.29,.004,.1,.11,.115,hand)]
const legs=(thigh,shin,shoe,sole='f3efe6')=>[...pair('leg',0,-.18,0,.174,.38,.182,thigh),...pair('shin',0,-.165,0,.15,.345,.16,shin),...pair('foot',0,-.022,.05,.16,.095,.27,shoe),...pair('foot',0,-.071,.052,.17,.028,.286,sole)]
const human={hipX:.106,thigh:.37,shin:.345,sole:.085,shoulder:.53,shoulderX:.276,neck:.61,upper:.29,tall:1,swayAt:[0,.25,-.17]}

// Everyone is an original design. `parts` are the rows of the wardrobe: what it is called and its choices.
const wear=(top,bottom)=>[['style','髪型',Object.keys(hairs)],['hair','髪の色',HAIRS],['top',top,CLOTHES],['bottom',bottom,LOWER]]
const CAST=[
 {id:'haru',name:'ハル',about:'リュックひとつで歩きまわる新入生',skin:'e2b18c',body:human,parts:wear('パーカーの色','ズボンの色'),look:{style:'ショート',hair:'こげ茶',top:'青',bottom:'紺'},
  blocks:[...face,['chest',0,.31,0,.435,.6,.266,'top'],['hips',0,.01,0,.41,.13,.25,'bottom'],...arms('top','top'),...legs('bottom','bottom:1.15','f3efe6','c9ced8'),
   ['chest',0,.6,-.1,.34,.13,.16,'top:.85',.25],['chest',0,.61,.1,.26,.07,.1,'top:.85'],...both('chest',.045,.49,.138,.014,.15,.012,'f3efe6'),['chest',0,.16,.138,.27,.15,.02,'top:.88'],['chest',0,.02,0,.445,.05,.276,'top:.85'],...pair('fore',0,-.225,0,.12,.045,.134,'top:.85'),
   ['chest',0,.32,-.22,.34,.44,.17,'f08a3c'],['chest',0,.23,-.315,.25,.2,.04,'d9722a'],['chest',0,.545,-.215,.3,.04,.15,'d9722a'],...both('chest',.15,.36,.02,.05,.46,.29,'d9722a')]},
 {id:'mio',name:'ミオ',about:'図面の筒が手放せない建築好き',skin:'f0c8a6',body:{...human,thigh:.345,shin:.325,shoulder:.5,shoulderX:.25,neck:.575,upper:.275,tall:.97,knees:.62},parts:wear('上着の色','スカートの色'),look:{style:'ボブ',hair:'赤',top:'黄',bottom:'青緑'},
  blocks:[...face,['chest',0,.295,0,.33,.56,.23,'f7f3ea'],...both('chest',.15,.3,0,.11,.55,.255,'top'),['chest',0,.3,-.095,.39,.55,.07,'top'],['chest',0,.02,0,.37,.05,.245,'5b4030'],['chest',0,.53,.12,.12,.05,.02,'bottom'],
   ['hips',0,-.05,0,.38,.17,.25,'bottom'],['front',0,-.23,.05,.42,.42,.14,'bottom'],['rear',0,-.23,-.05,.43,.42,.15,'bottom'],['front',0,-.42,.05,.45,.05,.16,'bottom:.8'],['rear',0,-.42,-.05,.46,.05,.17,'bottom:.8'],
   ...arms('top','top'),...pair('fore',0,-.225,0,.12,.045,.134,'top:.85'),...legs('3a3f52','3a3f52','7a4a34','4b3226'),...pair('shin',0,-.27,0,.165,.17,.175,'7a4a34'),
   ['head',.02,.385,-.02,.36,.06,.34,'bottom',0,0,-.1],['head',.03,.42,-.03,.25,.035,.24,'bottom',0,0,-.1],['head',.035,.447,-.03,.03,.04,.03,'bottom:.8'],
   ['chest',0,.36,-.2,.13,.72,.13,'e9e2d2',0,0,.55],['chest',.2,.685,-.2,.14,.05,.14,'39404f',0,0,.55],['chest',-.2,.035,-.2,.14,.05,.14,'39404f',0,0,.55],['chest',0,.33,.133,.04,.64,.014,'39404f',0,0,.62]]},
 {id:'sou',name:'ソウ',about:'実験の合間に散歩する研究者',skin:'d9a47c',body:{...human,thigh:.395,shin:.37,shoulder:.55,neck:.63,upper:.305,tall:1},parts:wear('シャツの色','ズボンの色'),look:{style:'ポニーテール',hair:'黒',top:'水色',bottom:'灰'},
  blocks:[...face,['chest',0,.32,0,.3,.62,.25,'top'],...both('chest',.155,.32,0,.13,.62,.275,'f6f6f3'),['chest',0,.32,-.1,.44,.62,.08,'f6f6f3'],...both('chest',.085,.5,.137,.05,.24,.02,'dfe3e8',0,0,-.22),['chest',0,.43,.13,.05,.3,.012,'2d3979'],...both('chest',.15,.2,.142,.1,.11,.012,'dfe3e8'),['chest',.155,.42,.142,.075,.085,.012,'dfe3e8'],['chest',.14,.47,.15,.014,.07,.012,'2f6fe0'],['chest',.165,.465,.15,.014,.06,.012,'b5473a'],
   ['hips',0,.0,0,.37,.12,.235,'bottom'],...both('front',.155,-.17,.06,.125,.42,.13,'f6f6f3'),['rear',0,-.17,-.06,.43,.42,.13,'f6f6f3'],
   ...arms('f6f6f3','f6f6f3'),...pair('fore',0,-.225,0,.118,.045,.132,'dfe3e8'),...legs('bottom','bottom:1.1','3b2f2a','241d1a'),
   ...both('head',.069,.115,.15,.1,.009,.01,'8a6a3a'),...both('head',.069,.187,.15,.1,.009,.01,'8a6a3a'),...both('head',.115,.151,.15,.009,.08,.01,'8a6a3a'),...both('head',.023,.151,.15,.009,.08,.01,'8a6a3a'),['head',0,.165,.15,.04,.009,.01,'8a6a3a'],...both('head',.152,.172,.06,.01,.01,.18,'8a6a3a')]},
 {id:'riku',name:'リク',about:'朝の運動場がいちばん好きなランナー',skin:'9a6242',body:{...human,thigh:.385,shin:.36,shoulderX:.285,tall:1},parts:wear('ウェアの色','パンツの色'),look:{style:'くせ毛',hair:'黒',top:'赤',bottom:'黒'},
  blocks:[...face,['chest',0,.44,0,.45,.34,.27,'top'],['chest',0,.17,0,.39,.3,.24,'top'],['chest',0,.4,.138,.455,.05,.012,'f2f1ec'],['chest',0,.4,-.138,.455,.05,.012,'f2f1ec'],...both('chest',.228,.4,0,.012,.05,.27,'f2f1ec'),['chest',0,.595,.03,.2,.04,.225,'f2f1ec'],
   ['hips',0,.0,0,.4,.17,.26,'bottom'],['hips',0,.07,0,.41,.035,.27,'f2f1ec'],...pair('arm',0,-.075,0,.145,.18,.17,'top'),...pair('arm',0,-.2,0,.108,.2,.13,'skin'),...pair('fore',0,-.115,0,.098,.25,.112,'skin'),...pair('fore',0,-.205,0,.114,.055,.128,'top'),...pair('fore',0,-.285,.004,.096,.105,.11,'skin'),
   ...pair('leg',0,-.12,0,.195,.26,.21,'bottom'),['legL',-.099,-.12,0,.012,.26,.06,'f2f1ec'],['legR',.099,-.12,0,.012,.26,.06,'f2f1ec'],...pair('leg',0,-.29,0,.142,.2,.155,'skin'),...pair('shin',0,-.15,0,.128,.33,.14,'skin'),...pair('shin',0,-.285,0,.142,.09,.152,'f2f1ec'),...pair('foot',0,-.02,.05,.155,.095,.275,'top'),...pair('foot',0,-.071,.052,.17,.03,.3,'e9f06a'),
   ['head',0,.243,0,.33,.045,.312,'top']]},
 {id:'suwa',name:'スワ',about:'テラスに巣をかけたいツバメ',skin:'2d3979',fly:'wings',body:{hipX:.1,thigh:.2,shin:.2,sole:.06,shoulder:.52,shoulderX:.27,neck:.62,upper:.3,tall:1,swayAt:[0,.3,-.2]},
  parts:[['style','頭のかざり',['なし','冠羽','ベレー帽','ヘッドホン']],['hair','羽の色',['紺','青','黒','青緑','紫','赤','灰','ピンク']],['top','スカーフの色',CLOTHES],['bottom','かばんの色',LOWER]],look:{style:'冠羽',hair:'紺',top:'黄',bottom:'こげ茶'},
  styles:{なし:[],冠羽:[['head',0,.44,-.06,.06,.16,.08,'hair:1.3',-.5],['head',0,.41,-.14,.05,.17,.07,'hair:1.3',-.95],['head',0,.44,.02,.05,.11,.07,'hair:1.3',-.15]],ベレー帽:[['head',.03,.43,-.01,.41,.07,.39,'top',0,0,-.12],['head',.04,.475,-.02,.28,.04,.26,'top:.9',0,0,-.12],['head',.045,.51,-.02,.03,.05,.03,'top:.8']],ヘッドホン:headphones.map(([n,x,y,z,w,...rest])=>[n,x*1.1,y+.015,z,w*(w>.3?1.13:1),...rest])},
  blocks:[['chest',0,.27,-.01,.46,.56,.38,'hair'],['chest',0,.27,-.03,.5,.4,.3,'hair'],['chest',0,.24,.17,.36,.52,.08,'f7f4ec'],['hips',0,-.02,.0,.38,.16,.32,'f7f4ec'],
   ['head',0,.2,0,.38,.36,.35,'hair'],['head',0,.2,-.01,.42,.26,.29,'hair'],['head',0,.1,.165,.3,.14,.04,'b4573c'],['head',0,.31,.165,.2,.08,.03,'hair:1.25'],...both('head',.108,.225,.18,.07,.085,.014,'f7f4ec'),...both('head',.104,.22,.188,.042,.06,.012,'1d1b20'),...both('head',.114,.237,.195,.014,.018,.008,'ffffff'),
   ['head',0,.165,.215,.12,.05,.1,'e9a23b'],['head',0,.16,.27,.07,.035,.05,'d58a28'],
   ...pair('arm',0,-.14,-.01,.09,.34,.27,'hair:1.12'),...pair('fore',0,-.13,-.02,.07,.32,.23,'hair'),...pair('fore',0,-.32,-.05,.055,.16,.14,'hair:.85'),...pair('arm',0,-.2,-.15,.05,.24,.07,'hair:.85'),
   ...pair('leg',0,-.1,0,.15,.22,.16,'f7f4ec'),...pair('shin',0,-.1,0,.055,.22,.06,'c97a35'),...pair('foot',0,-.035,.06,.17,.05,.2,'c97a35'),...pair('foot',0,-.04,-.07,.05,.04,.08,'c97a35'),
   ...both('rear',.09,-.13,-.28,.09,.46,.045,'hair:.85',.85,0,.16),['rear',0,-.04,-.19,.22,.2,.06,'hair',.85],
   ['chest',0,.575,0,.42,.1,.4,'top'],['chest',.11,.45,.225,.1,.2,.04,'top:.88',0,0,.15],['chest',.1,.545,.215,.12,.09,.05,'top:.88'],
   ['chest',0,.3,.0,.05,.66,.44,'bottom:.8',0,0,.7],['hips',-.27,.0,.03,.1,.2,.24,'bottom'],['hips',-.325,.03,.03,.02,.11,.25,'bottom:.8'],['hips',-.34,-.01,.03,.014,.04,.05,'d9b36a']]},
 {id:'pico',name:'ピコ',about:'道案内を勉強中の小さなロボット',skin:'e9ecf2',fly:'jets',body:{hipX:.13,thigh:.21,shin:.2,sole:.1,shoulder:.4,shoulderX:.31,neck:.53,upper:.23,tall:1,swayAt:[0,.4,0]},
  parts:[['style','頭のパーツ',['アンテナ','ツイン','パラボラ','ヘッドホン']],['hair','体の色',['白','銀','水色','ピンク','黄','青緑','紺','黒']],['top','ベストの色',CLOTHES],['bottom','ライトの色',['水色','黄','ピンク','緑','オレンジ','白']]],look:{style:'アンテナ',hair:'白',top:'オレンジ',bottom:'水色'},
  styles:{アンテナ:[['head',0,.47,0,.025,.18,.025,'8b93a3'],['head',0,.58,0,.075,.075,.075,'bottom']],ツイン:[...both('head',.15,.46,0,.025,.18,.025,'8b93a3',0,0,-.35),...both('head',.185,.555,0,.065,.065,.065,'bottom')],パラボラ:[['head',.1,.43,0,.03,.1,.03,'8b93a3'],['head',.1,.51,.02,.24,.03,.24,'hair:.9',.7,0,0],['head',.1,.54,-.0,.17,.02,.17,'8b93a3',.7,0,0],['head',.1,.56,.07,.03,.1,.03,'bottom',.7]],ヘッドホン:[['head',0,.415,0,.52,.035,.08,'39404f'],...both('head',.265,.31,0,.03,.22,.06,'39404f'),...both('head',.28,.2,0,.07,.16,.16,'top')]},
  blocks:[['chest',0,.24,0,.46,.42,.34,'hair'],['chest',0,.24,0,.42,.47,.3,'hair:.92'],...both('chest',.16,.26,0,.17,.36,.37,'top'),['chest',0,.27,-.13,.45,.34,.11,'top'],['chest',0,.27,.176,.1,.1,.012,'39404f'],['chest',0,.27,.184,.055,.055,.012,'bottom'],...both('chest',.16,.15,.19,.1,.035,.012,'f2f1ec'),['hips',0,-.02,0,.34,.1,.26,'596072'],['chest',0,.495,0,.16,.09,.16,'596072'],
   ['head',0,.2,0,.5,.36,.36,'hair'],['head',0,.2,0,.46,.4,.32,'hair'],['head',0,.2,.176,.42,.27,.02,'1c2233'],...both('head',.1,.215,.19,.06,.09,.01,'bottom'),['head',0,.12,.19,.09,.02,.01,'bottom'],...both('head',.055,.13,.19,.02,.025,.01,'bottom'),...both('head',.26,.2,0,.035,.15,.15,'596072'),
   ...pair('arm',0,0,0,.14,.14,.16,'596072'),...pair('arm',0,-.12,0,.085,.2,.095,'hair:.88'),...pair('fore',0,-.09,0,.15,.2,.16,'hair'),...pair('fore',0,-.185,0,.155,.03,.165,'top'),...pair('fore',-.04,-.235,.01,.035,.09,.09,'596072'),...pair('fore',.04,-.235,.01,.035,.09,.09,'596072'),
   ...pair('leg',0,-.1,0,.1,.2,.11,'596072'),...pair('shin',0,-.09,0,.17,.2,.19,'hair'),...pair('shin',0,-.02,0,.175,.035,.195,'top'),...pair('foot',0,-.04,.04,.21,.11,.31,'hair:.9'),...pair('foot',0,-.085,.04,.22,.03,.32,'596072')],
  jets:[...pair('foot',0,-.19,.0,.13,.16,.13,'ffd66b'),...pair('foot',0,-.31,.0,.075,.16,.075,'ff8a3c')]},
]
const MOST=96 // blocks of one figure

// ---------------------------------------------------------------- what one has chosen (kept in this browser)
const KEEP='ookayama.avatar',chosen={id:CAST[0].id,looks:{}}
const personOf=id=>CAST.find(c=>c.id===id)||CAST[0]
// only choices that still exist; everything else falls back to the look the character comes with
const lookOf=(c,look)=>Object.fromEntries(c.parts.map(([key,,list])=>[key,list.includes(look?.[key])?look[key]:c.look[key]]))
try{const o=JSON.parse(localStorage.getItem(KEEP));if(o){chosen.id=personOf(o.id).id;for(const c of CAST)if(o.looks?.[c.id])chosen.looks[c.id]=lookOf(c,o.looks[c.id])}}catch{}
function keepChoice(){try{localStorage.setItem(KEEP,JSON.stringify(chosen))}catch{}}

// ---------------------------------------------------------------- movement
// Angles of the joints in radians. Limbs hang down: + swings them back, a knee bends with +, an elbow with -.
const POSE=['lean','twist','nod','look','armL','outL','elbowL','armR','outR','elbowR','legL','kneeL','footL','legR','kneeR','footR','lift'],zero=()=>Object.fromEntries(POSE.map(k=>[k,0]))
const TAU=2*Math.PI,cycle=x=>x-Math.floor(x),bump=(u,at,wide)=>{const d=Math.abs(cycle(u-at+.5)-.5)/wide;return d<1?(1+Math.cos(d*Math.PI))/2:0},blend=(a,b,f)=>a+(b-a)*f,soften=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
// A leg over one stride: on the ground it moves back steadily, then it swings forward with a bent knee.
const strideOf=(u,ground,front,rear)=>u<ground?blend(-front,rear,u/ground):blend(rear,-front,soften((u-ground)/(1-ground)))
const swing=pace=>Math.min(.56,.2+.14*pace) // how far a walker's legs open
const gaits={
 stand(o,m){const b=Math.sin(m.time*1.7),l=soften(Math.sin(m.time*.43)*3-1.8)-soften(-Math.sin(m.time*.43)*3-1.8)
  o.lean=.02+.012*b;o.nod=.01-.01*b;o.look=l*.45;o.twist=l*.06;o.armL=-.05+.015*b;o.armR=-.05-.015*b;o.outL=o.outR=.07+.012*b;o.elbowL=o.elbowR=-.2;o.legL=.02;o.legR=-.03;o.kneeL=.02;o.kneeR=.05},
 walk(o,m){const u=m.step,A=swing(m.pace)
  for(const[s,p]of[['L',u],['R',cycle(u+.5)]]){o['leg'+s]=strideOf(p,.55,A,A*.86);o['knee'+s]=.06+.2*bump(p,.13,.14)+(.55+.75*A)*bump(p,.72,.23);o['foot'+s]=-.28*bump(p,0,.12)+.62*bump(p,.6,.16)-.12*bump(p,.88,.12)
   const a=Math.cos(p*TAU);o['arm'+s]=.02+a*A*.95;o['elbow'+s]=-.32-.25*Math.max(0,-a);o['out'+s]=.07}
  o.twist=-Math.cos(u*TAU)*A*.17;o.look=-o.twist;o.lean=.03+.012*m.pace;o.nod=-.02},
 run(o,m){const u=m.step
  for(const[s,p]of[['L',u],['R',cycle(u+.5)]]){o['leg'+s]=strideOf(p,.36,.62,.6)-.42*bump(p,.8,.2);o['knee'+s]=.22+.3*bump(p,.15,.17)+1.55*bump(p,.62,.27);o['foot'+s]=-.1*bump(p,0,.1)+.75*bump(p,.42,.16)+.35*bump(p,.62,.2)
   const a=Math.cos(p*TAU);o['arm'+s]=.05+a*.85;o['elbow'+s]=-1.45-.3*Math.max(0,-a);o['out'+s]=.12}
  o.twist=-Math.cos(u*TAU)*.17;o.look=-o.twist;o.lean=.2;o.nod=-.14;o.lift=.055*(bump(u,.44,.13)+bump(u,.94,.13))},
 rise(o){o.lean=.1;o.nod=-.12;o.armL=-1.5;o.armR=-1.15;o.outL=o.outR=.3;o.elbowL=-.55;o.elbowR=-.75;o.legL=-.95;o.kneeL=1.3;o.footL=.25;o.legR=.22;o.kneeR=.42;o.footR=.75},
 fall(o,m){const w=Math.sin(m.time*9)*.08;o.lean=.1;o.nod=.16;o.armL=-.45+w;o.armR=-.45-w;o.outL=o.outR=1.05;o.elbowL=o.elbowR=-.45;o.legL=-.42;o.kneeL=.6;o.footL=.2;o.legR=-.12;o.kneeR=.38;o.footR=.3},
 land(o){o.lean=.42;o.nod=-.22;o.armL=o.armR=.3;o.outL=o.outR=.34;o.elbowL=o.elbowR=-.5;o.legL=-.86;o.kneeL=1.42;o.legR=-.74;o.kneeR=1.3},
 hover(o,m){const b=Math.sin(m.time*1.9),c=Math.sin(m.time*1.9+1.2);o.lean=.05;o.nod=-.03+.02*b;o.armL=-.16+.05*c;o.armR=-.16-.05*c;o.outL=o.outR=.5+.09*b;o.elbowL=o.elbowR=-.45;o.legL=-.24+.07*b;o.kneeL=.55+.08*c;o.footL=.7;o.legR=.1-.06*b;o.kneeR=.35-.06*c;o.footR=.8},
 soar(o,m){const b=Math.sin(m.time*3.1)*.04;o.lean=-.06;o.nod=-.62;o.armL=-3.02+b;o.armR=-2.9-b;o.outL=o.outR=.08;o.elbowL=o.elbowR=-.06;o.legL=.06+b;o.kneeL=.1-b;o.footL=1.25;o.legR=.02-b;o.kneeR=.2+b;o.footR=1.25},
}
// The swallow flies with its wings, the robot with jets under its feet.
const wings={hover(o,m){gaits.hover(o,m);const f=Math.sin(m.time*11);o.armL=o.armR=-.05;o.outL=o.outR=1.25+.5*f;o.elbowL=o.elbowR=0},soar(o,m){gaits.soar(o,m);const f=Math.sin(m.time*7)*soften(Math.sin(m.time*.8)*2+.6);o.armL=o.armR=.12;o.outL=o.outR=1.5+.34*f;o.elbowL=o.elbowR=0}}
const jets={soar(o,m){gaits.soar(o,m);o.armL=o.armR=.35;o.outL=o.outR=.2;o.elbowL=o.elbowR=-.1}}
const NAMES=Object.keys(gaits)

// A figure on a mesh of blocks: dress() gives it a body, move() makes one step of its movement, draw() puts it somewhere.
function makeFigure(mesh){
 const spot=JOINTS.map(()=>new T.Matrix4()),turn=new T.Matrix4(),angle=new T.Euler(0,0,0,'YXZ'),at=new T.Vector3(),q=new T.Quaternion(),one=new T.Vector3(1,1,1),tint=new T.Color(),out=new T.Matrix4(),flat=new T.Matrix4().makeScale(0,0,0)
 let who=CAST[0],local=[],owner=[],eyes=[],flames=0,sway=0,swaySpeed=0,flap=0,sole=1
 const weight=Object.fromEntries(NAMES.map(n=>[n,+(n==='stand')])),now=zero(),part=zero()
 const m={time:0,pace:0,step:0,land:0}
 mesh.frustumCulled=false
 function dress(c,look){
  who=c;look=lookOf(c,look);const list=[...c.blocks,...(c.styles||hairs)[look.style],...(c.jets||[])];flames=list.length-(c.jets||[]).length
  local=list.map(([,x,y,z,w,h,d,,a=0,b=0,g=0])=>new T.Matrix4().compose(at.set(x,y,z),q.setFromEuler(angle.set(a,b,g)),new T.Vector3(w,h,d)));owner=list.map(b=>J[b[0]])
  eyes=list.map((b,i)=>b[0]==='head'&&['2b2523','1d1b20'].includes(b[7])||c.id==='pico'&&b[0]==='head'&&b[7]==='bottom'&&b[5]===.09?i:-1).filter(i=>i>=0)
  list.forEach((b,i)=>{
   const[key,k]=b[7].split(':');tint.set('#'+(key==='skin'?c.skin:key in look?COLOURS[look[key]]:key));if(k)tint.multiplyScalar(+k)
   tint.r=Math.min(1,tint.r);tint.g=Math.min(1,tint.g);tint.b=Math.min(1,tint.b);mesh.setColorAt(i,tint)
  })
  mesh.count=list.length;mesh.instanceColor.needsUpdate=true
 }
 // s: {pace, vy, mode: 'ground' | 'air' | 'fly', tilt 0..1.2, hit: speed of a landing in this frame}
 function move(dt,s){
  m.time+=dt;m.pace=s.pace;const body=who.body,fast=soften((s.pace-3.4)/2),length=(body.thigh+body.shin)*body.tall,soar=soften(s.tilt/.95)
  // steps as long as the legs open, so that the feet do not slide
  const reach=blend(length*(Math.sin(swing(s.pace))+Math.sin(swing(s.pace)*.86))/.55,3.15*length/.715,fast);m.step=cycle(m.step+dt*s.pace/reach)
  if(s.hit>1.5)m.land=Math.min(1,.35+s.hit*.075);m.land*=Math.exp(-dt*(s.pace>1?11:7))
  const goal={};if(s.mode==='fly'){goal.soar=soar;goal.hover=1-soar}
  else if(s.mode==='air'){goal.rise=soften((s.vy+2)/4);goal.fall=1-goal.rise}
  else{const go=soften((s.pace-.12)/.7);goal.stand=1-go;goal.walk=go*(1-fast);goal.run=go*fast}
  const f=dt?1-Math.exp(-dt*(s.mode==='ground'?13:s.mode==='air'?16:7)):1;let sum=0;for(const n of NAMES)if(n!=='land'){weight[n]+=((goal[n]||0)-weight[n])*f;if(weight[n]<.002)weight[n]=0;sum+=weight[n]}
  for(const k of POSE)now[k]=0
  const add=(n,w)=>{for(const k of POSE)part[k]=0;const own=who.fly==='wings'?wings:who.fly==='jets'?jets:gaits;(own[n]||gaits[n])(part,m);for(const k of POSE)now[k]+=part[k]*w}
  for(const n of NAMES)if(n!=='land'&&weight[n])add(n,weight[n]/sum)
  const crouch=m.land*(s.pace>1?.45:.85)*(s.mode==='ground'?1:0);if(crouch>.01){for(const k of POSE)now[k]*=1-crouch;add('land',crouch)}
  if(body.knees&&s.mode!=='ground'){now.legL*=body.knees;now.kneeL*=.8} // in a skirt
  // hair and tails lag behind
  const want=Math.max(-.5,Math.min(1.25,s.pace*.085+Math.max(-.4,Math.min(1.5,-s.vy*.12))-now.lean*.5));swaySpeed+=((want-sway)*90-swaySpeed*9)*Math.min(dt,.04);sway=dt?sway+swaySpeed*Math.min(dt,.04):want;flap=weight.hover+weight.soar
  sole+=((s.mode==='ground')-sole)*(dt?1-Math.exp(-dt*28):1)
  bones(s)
 }
 const set=(j,parent,x,y,z,a=0,b=0,g=0)=>{turn.compose(at.set(x,y,z),q.setFromEuler(angle.set(a,b,g)),one);spot[j].multiplyMatrices(parent,turn)}
 const base=new T.Matrix4()
 function bones(s){
  const b=who.body,o=now;base.makeScale(b.tall,b.tall,b.tall)
  // The hips are as high as the lower foot allows. In the air the feet hang from them.
  let low=1e9;for(const k of['L','R']){const a=o['leg'+k],c=a+o['knee'+k],f=o['foot'+k];for(const z of[-.085,.19]){const y=-Math.cos(a)*b.thigh-Math.cos(c)*b.shin-Math.cos(f)*b.sole-Math.sin(f)*z;if(y<low)low=y}}
  const straight=b.thigh+b.shin+b.sole,hip=blend(straight-.02,-low,sole)+o.lift
  set(0,base,0,hip,0,0,o.twist*-.5);set(1,spot[0],0,0,0,o.lean,o.twist*1.5);set(2,spot[1],0,b.neck,0,o.nod-o.lean*.6,o.look)
  for(const[k,x,a,l]of[['L',-1,3,7],['R',1,5,10]]){
   set(a,spot[1],x*b.shoulderX,b.shoulder,0,o['arm'+k],0,x*o['out'+k]);set(a+1,spot[a],0,-b.upper,0,o['elbow'+k])
   set(l,spot[0],x*b.hipX,0,0,o['leg'+k],0,x*.02);set(l+1,spot[l],0,-b.thigh,0,o['knee'+k]);set(l+2,spot[l+1],0,-b.shin,0,o['foot'+k]-o['leg'+k]-o['knee'+k])
  }
  const front=Math.min(o.legL,o.legR),rear=Math.max(o.legL,o.legR);set(13,spot[2],...b.swayAt,Math.max(-.1,sway));set(14,spot[0],0,0,0,Math.min(.05,front*.86));set(15,spot[0],0,0,0,Math.max(0,rear*.86)+Math.max(0,sway)*.3)
 }
 function draw(where){
  const blink=cycle(m.time/3.7+.5)<.035||cycle(m.time/9.1+.4)<.014
  for(let i=0;i<local.length;i++){
   if(i>=flames){if(flap<.05){mesh.setMatrixAt(i,flat);continue}out.copy(local[i]).scale(at.set(1,flap*(1+.35*Math.sin(m.time*47+i*2)),1));out.premultiply(spot[owner[i]])}
   else if(blink&&eyes.includes(i))out.copy(local[i]).scale(at.set(1,.12,1)).premultiply(spot[owner[i]])
   else out.multiplyMatrices(spot[owner[i]],local[i])
   mesh.setMatrixAt(i,out.premultiply(where))
  }
  mesh.instanceMatrix.needsUpdate=true
 }
 return{dress,move,draw,mesh,rest(){for(const n of NAMES)weight[n]=+(n==='stand');m.land=0;sole=1}}
}
return{COLOURS,CAST,MOST,chosen,personOf,lookOf,keepChoice,makeFigure}
})()
