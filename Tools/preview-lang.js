// Japanese / English. The page and its scripts are written in Japanese only; this file looks every visible
// text up in the dictionary below and shows the English one instead. New texts need no call: whatever appears
// in the page (text, title, aria-label, alt, placeholder, confirm) is replaced by itself. A text that is not in the
// dictionary stays Japanese, and Tools/verify.mjs lists it. Tools/preview.mjs inserts this file into Preview/index.html.
//  - texts are looked up as a whole first, then piece by piece between full-width spaces or ' · '
//  - 'text@attribute' is used for an attribute when the same word means something else there
//  - slides are only translated while both title and text are those of Deck.json (SLIDES): pages of the visitor stay
const lang=(()=>{
const EN={
 // page, map and buttons
 '大岡山キャンパス散策':'Ookayama Campus Walk','大岡山キャンパスを読み込んでいます…':'Loading the Ookayama Campus…',
 '読み込めませんでした。WebGL 2 対応ブラウザをご利用ください。':'The page could not be loaded. Please use a browser that supports WebGL 2.',
 '読み込み@aria-label':'Loading','大岡山':'Ookayama','キャンパス':'Campus','マップ':'Map','全景':'Overview','電車':'Train',
 '地図の開閉':'Open or close the map','キャンパスマップ':'Campus map','拡大':'Zoom in','全体':'Whole map',
 '地図を今の場所に拡大':'Zoom the map in on this place','地図をキャンパス全体に戻す':'Show the whole campus on the map',
 'プレゼンを開始':'Start the tour','アバターで散策':'Walk as an avatar','アバター':'Avatar','歩く':'Walk','飛ぶ':'Fly','終了':'Exit','F キーで切り替え':'Press F to switch',
 '天気':'Weather','晴れ':'Sunny','雨':'Rain','雪':'Snow','時間帯':'Time','昼':'Day','夜':'Night',
 '階の選択':'Floors','階を選択':'Choose a floor','外観':'Outside','建物の外から見る':'See the building from outside',
 // operating hints
 '左ドラッグで視点回転':'Left-drag to look','右ドラッグで平行移動':'Right-drag to pan','ホイールで前後移動':'Wheel to move ahead or back','WASD 移動':'WASD to move','Q / E 昇降':'Q / E down / up','Shift 加速':'Shift to speed up',
 'E 上昇（飛ぶ）':'E up (fly)','Q 下降':'Q down','F 歩く / 飛ぶ':'F walk / fly','ドラッグで視点回転':'Drag to look','ホイールで距離':'Wheel for distance','Esc 終了':'Esc to exit',
 '左下のスティックで移動':'Move with the stick','画面をドラッグで視点回転':'Drag to look','2 本指で前後移動':'Two fingers to move ahead or back','2 本指で距離の調整':'Two fingers for distance',
 '© OpenStreetMap contributors / MLIT PLATEAU / 国土地理院':'© OpenStreetMap contributors / MLIT PLATEAU / Geospatial Information Authority of Japan',
 '移動スティック':'Movement stick','上昇':'Up','下降':'Down','走る':'Run',
 // campus tour and its editor
 'キャンパスツアー':'Campus Tour','カメラ ON':'Camera on','カメラ OFF':'Camera off','編集':'Edit','紹介写真':'Photo of this place','前へ':'Previous','次へ':'Next','ページ選択':'Choose a page','▶ 自動':'▶ Auto','Ⅱ 停止':'Ⅱ Stop',
 'スライドを編集':'Edit slide','タイトル':'Title','説明':'Text','カメラの動き':'Camera movement','おまかせ':'Automatic','回り込み（低い視点ではパン）':'Orbit (pans when near the ground)','左右にパン':'Pan','ズームイン':'Zoom in','固定':'Still',
 '指定なし':'Not set','「指定なし」のページは、プレゼンを始めたときの天気と時間帯で表示します。':'“Not set” keeps the weather and time that were on when the tour started.',
 '写真を追加・変更':'Add or change the photo','画像プレビュー':'Preview of the photo','写真を外す':'Remove photo','今の視点を保存':'Save the current view',
 '構図はマウスと WASD・Q / E で調整できます。新規ページは今の視点から始まります。':'Adjust the view with the mouse and WASD, Q / E. A new page starts from the current view.',
 '保存':'Save','新規ページ':'New page','戻る':'Back','書き出し':'Export','読み込み':'Import','削除':'Delete','新しいページ':'New page',
 'このブラウザには保存できません。':'This browser cannot save the slides.','保存していない変更があります。破棄して戻りますか？':'There are unsaved changes. Discard them and go back?',
 '保存すると反映されます。':'Save to apply the photo.','画像を開けません。JPEG、PNG または WebP を選択してください。':'The image could not be opened. Please choose a JPEG, PNG or WebP file.',
 '保存できません。空き容量を確認するか、書き出してください。':'The slides could not be saved. Check the free space, or export them.','このページを削除しますか？':'Delete this page?',
 '現在のプレゼンを読み込んだ内容に置き換えますか？':'Replace the current tour with the imported one?','Deck.json を確認してください。':'Please check the Deck.json file.',
 // places on the map
 '正門':'Main Gate','桜並木':'Cherry Trees','講堂':'Auditorium','図書館':'Library','西9':'West 9','テラス':'Terrace','西8':'West 8','芝生':'Lawn','運動場':'Sports Field','北地区':'North Area','南地区':'South Area','西地区':'West Area',
 // storeys
 '第一食堂':'First Cafeteria','玄関ホール':'Entrance Hall','吹き抜けの回廊':'Gallery','廊下':'Corridor','塔の広間':'Tower Hall','ラウンジ':'Lounge','エントランス':'Entrance','ワークスペース':'Workspace','博物館':'Museum',
 // Buildings, as on the English campus map of the university:
 // https://www.isct.ac.jp/en/001/about/campuses-and-offices/ookayama
 '本館':'Main Bldg.','70周年記念講堂':'70th Anniversary Auditorium','大岡山図書館':'Institute Library','百年記念館':'Centennial Hall','80年記念館':'80th Anniversary Hall','屋内運動場':'Sports Center','保健管理センター':'Health Service Center','東工大蔵前会館':'Science Tokyo Front',
 '西1号館':'West Bldg. 1','西2号館':'West Bldg. 2','西3号館':'West Bldg. 3','西4号館':'West Bldg. 4','西7号館':'West Bldg. 7','西8号館(E)':'West Bldg. 8E','西8号館(W)':'West Bldg. 8W','西9号館':'West Bldg. 9','西講義棟1':'West Lecture Bldg. 1','西講義棟2':'West Lecture Bldg. 2',
 '東1号館':'East Bldg. 1','東2号館':'East Bldg. 2','事務局3号館':'Administration Bureau Bldg. 3','事務局5号館':'Administration Bureau Bldg. 5','サークル棟1':'Extracurricular Bldg. 1','サークル棟2':'Extracurricular Bldg. 2',
 '南1号館':'South Bldg. 1','南2号館':'South Bldg. 2','南3号館':'South Bldg. 3','南4号館':'South Bldg. 4','南5号館':'South Bldg. 5','南6号館':'South Bldg. 6','南7号館':'South Bldg. 7','南8号館':'South Bldg. 8','南9号館':'South Bldg. 9','南講義棟':'South Lecture Bldg.',
 '南実験棟1':'South Lab Bldg. 1','南実験棟2':'South Lab Bldg. 2','南実験棟4':'South Lab Bldg. 4','南実験棟5':'South Lab Bldg. 5','北1号館':'North Bldg. 1','北2号館':'North Bldg. 2','北3号館':'North Bldg. 3',
 '北実験棟1':'North Lab Bldg. 1','北実験棟3A':'North Lab Bldg. 3A','北実験棟4':'North Lab Bldg. 4','北実験棟5':'North Lab Bldg. 5','北実験棟6':'North Lab Bldg. 6','北実験棟7':'North Lab Bldg. 7','北実験棟8':'North Lab Bldg. 8',
 // the map only has "Administration Bureau Bldgs. 1&2" and "North Lab Bldg. 2A&2B"
 '事務局1号館':'Administration Bureau Bldg. 1','事務局2号館':'Administration Bureau Bldg. 2','北実験棟2A':'North Lab Bldg. 2A','北実験棟2B':'North Lab Bldg. 2B',
 // not on that map: other pages of the university, the site of the shop, and the last one is our own wording
 'つばめテラス':'Tsubame Terrace','情報基盤センター':'Center for Information Infrastructure','東急ストア':'Tokyu Store','大岡山駅・東急病院':'Ookayama Station / Tokyu Hospital',
}
for(const k in EN)EN[k]=EN[k].replace(/Bldg\. (?=\d)/,'Bldg.\u00a0') // the number stays with its word
// Titles and texts of Assets/Resources/Ookayama/Deck.json
const SLIDES={
 '大岡山キャンパス':'Ookayama Campus','正門から桜並木を抜け、本館へ。建物の中や西地区の高低差、線路の先に広がる北地区も訪ねます。':'From the Main Gate along the cherry trees to the Main Building. We also look inside some buildings, explore the slopes of the West Area and visit the North Area beyond the railway.',
 '正門':'Main Gate','大岡山駅を出て横断歩道を渡ると、校名の銘板と赤い舗装が迎えます。正面の建物は百年記念館です。':'Leave Ookayama Station, cross the street, and the university’s nameplate and red paving welcome you. The building in front of you is Centennial Hall.',
 'Taki Plaza':'Taki Plaza','地面から続くような屋根が目印です。正門とキャンパスの中心をつなぐ交流の場です。':'Look for the roof that seems to rise out of the ground. This meeting place links the Main Gate with the heart of the campus.',
 'Taki Plaza の中':'Inside Taki Plaza','建物の中にも入れます。段々の天井は、外から見た緑の大屋根の裏側です。':'You can go inside, too. The stepped ceiling is the underside of the large green roof you saw from outside.',
 '附属図書館':'Institute Library','正門に近い図書館を上から眺めます。周囲の広場と建物の位置関係を見てみましょう。':'The library near the Main Gate, seen from above. See how it sits among the open spaces and buildings around it.',
 '桜並木':'Cherry Trees','まっすぐな並木道の先に本館が見えます。ここから本館前の広場へ進みましょう。':'The Main Building stands at the end of the straight, tree-lined path. Let’s walk on to the open space in front of it.',
 '芝生広場':'The Lawn','並木を離れて芝生へ。緩やかな起伏の上では、晴れた日に学生たちが思い思いに休んでいます。':'From the trees we step onto the lawn. On sunny days, students relax here on the gentle slopes.',
 '本館':'Main Building','中央の時計と玄関を中心に、左右に長い校舎が広がります。屋根の内側には中庭があります。':'Long wings stretch out on both sides of the central clock and entrance. Behind the front there are inner courtyards.',
 '本館の玄関':'Main Building Entrance','玄関ホールも作り込まれています。扉の奥へ進むと、一階の廊下につながります。':'The entrance hall is modeled in detail as well. Beyond the doors you reach the corridor of the first floor.',
 '西８号館':'West Bldg. 8','本館側の道から、れんがの階段を上がって入ります。建物の反対側は一段低い西地区です。':'From the path beside the Main Building, brick steps lead up to the entrance. On the far side of the building lies the West Area, one level lower.',
 '西地区と本館':'West Area and Main Building','左の本館と右の西地区の間を、南へ延びる道がつないでいます。歩道と各棟の入口を見比べてください。':'A road runs south between the Main Building on the left and the West Area on the right. Compare the footpaths and the entrances of the buildings.',
 '南地区':'South Area','本館の南側にも講義棟や研究室が集まっています。建物の間を縫う通路を上からたどります。':'More lecture halls and laboratories stand south of the Main Building. From above, we follow the paths that wind between them.',
 'グラウンドと線路':'Sports Field and Railway','グラウンドの向こうを電車が通ります。線路を境に変わる街並みと、キャンパスの広がりを見てみましょう。':'Trains pass beyond the sports field. See how the town changes at the railway and how far the campus reaches.',
 '北地区':'North Area','最後は線路の向こうの北地区へ。自由に歩いて、気になった場所をもう一度訪ねてみてください。':'Our last stop is the North Area, across the railway. Now explore on your own and return to any place that caught your eye.',
}
const JAPANESE=/[\u3005-\u3007\u3041-\u30fa\u30fc-\u30ff\u3400-\u9fff]/,missing=new Set()
let now='ja'
// The words for one Japanese text in the present language; `attribute` when it is the value of one.
function tr(text,attribute){
 if(now==='ja'||!JAPANESE.test(text))return text
 const find=s=>EN[s+'@'+attribute]??EN[s],all=text.trim(),whole=find(all)
 if(whole!==undefined)return text.replace(all,()=>whole)
 return text.split(/(　+| · )/).map(part=>{
  const s=part.trim();if(!JAPANESE.test(s))return part
  const [,storey='',room=s]=/^(B?\d+F )(.+)$/.exec(s)||[],en=find(room) // '1F 廊下'
  if(en===undefined){missing.add(s);return part}
  return part.replace(s,()=>storey+en)
 }).join('')
}
const slide=({title,text})=>now!=='ja'&&SLIDES[title]&&SLIDES[text]!==undefined?{title:SLIDES[title],text:SLIDES[text]}:{title,text}
const lang={tr,slide,missing,EN,SLIDES,JAPANESE,get now(){return now},use(l){now=l}}
if(typeof document==='undefined')return lang // Tools/verify.mjs

// ---------------------------------------------------------------- the page
const ATTRIBUTES=['title','aria-label','alt','placeholder'],KEEP='script,style,#title,#story,#jump,.language' // the slides are written with lang.slide()
const written=new WeakMap() // text node or element: what was Japanese there, and what stands there now
function swap(node,key,value){
 const all=written.get(node),old=all?.[key];if(!old&&!JAPANESE.test(value))return value
 const ja=old&&old.shown===value?old.ja:value,shown=tr(ja,key)
 written.set(node,{...all,[key]:{ja,shown}});return shown
}
function put(text){const p=text.parentElement;if(!p||p.closest(KEEP))return;const s=swap(text,'text',text.data);if(s!==text.data)text.data=s}
function label(el,name){const v=el.getAttribute(name);if(v===null||el.matches('.language'))return;const s=swap(el,name,v);if(s!==v)el.setAttribute(name,s)}
lang.apply=root=>{
 if(root.nodeType===3)return put(root)
 if(root.nodeType!==1||root.matches('script,style'))return
 for(const el of[root,...root.querySelectorAll(ATTRIBUTES.map(a=>`[${a}]`).join())])for(const a of ATTRIBUTES)label(el,a)
 for(const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);walk.nextNode();)put(walk.currentNode)
}
// the Japanese text of an element, whatever language it is in now
lang.source=el=>{let s='';for(const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);walk.nextNode();){const n=walk.currentNode,o=written.get(n)?.text;s+=o&&o.shown===n.data?o.ja:n.data}return s}
const after=[],buttons=[]
lang.changed=f=>after.push(f) // called after a switch, for what is not plain text
lang.set=l=>{
 now=l;document.documentElement.lang=l;lang.apply(document.documentElement)
 for(const b of buttons)name(b);for(const f of after)f()
}
// The button shows the language it leads to, in that language.
function name(b){
 const en=now==='ja';b.lang=en?'en':'ja';b.textContent=en?'EN':'日本語';b.title=en?'Switch to English':'日本語に切り替え';b.setAttribute('aria-label',b.title)
}
lang.button=()=>{
 const b=document.createElement('button');b.className='language';buttons.push(b);name(b)
 b.onclick=()=>{lang.set(now==='ja'?'en':'ja');try{localStorage.setItem('ookayamaLanguage',now)}catch{}b.blur()};return b
}
document.head.append(Object.assign(document.createElement('style'),{textContent:`html[lang=en] #brand em{display:none}#climate .language{margin-left:10px;padding:0 9px;height:32px;min-width:0;font-size:12px;vertical-align:middle}
@media(max-width:760px){#climate .language{position:absolute;left:8px;bottom:8px;margin:0}}
@media(max-width:550px){#climate .language{width:37px;padding:0;font-size:11px}html[lang=en] #floors button{font-size:11px}}
html[lang=en] body.touch footer{white-space:normal;text-align:center;line-height:1.3;width:max-content}`}))
for(const ask of['confirm','alert']){const plain=window[ask].bind(window);window[ask]=s=>plain(tr(String(s)))}
new MutationObserver(list=>{for(const m of list)if(m.type==='attributes')label(m.target,m.attributeName);else for(const n of m.addedNodes)lang.apply(n)}).observe(document.documentElement,{subtree:true,childList:true,attributeFilter:ATTRIBUTES})
// ?lang=en or ?lang=ja, the last choice, or the language of the browser
let choice=new URLSearchParams(location.search).get('lang');try{choice??=localStorage.getItem('ookayamaLanguage')}catch{}
lang.set(['ja','en'].includes(choice)?choice:/^ja\b/i.test(navigator.language||'ja')?'ja':'en')
return lang
})()
