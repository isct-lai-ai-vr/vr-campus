// Real photographs, introductions and stamps of the sightseeing mode (観光モード) of the web page.
// The pictures lie in Preview/photos and are loaded when they are looked at. They come from the
// Science Tokyo stock: only slight cropping and added text are allowed, and the credit has to be shown.
// After a change run:  node Tools/preview.mjs && node Tools/verify.mjs
export const CREDIT = '提供：東京科学大学';

// Why a photo is only shown and not laid over the model.
export const REASONS = {
  shape: '3D モデルの形が実物と異なるため、写真だけを表示します。',
  hidden: '3D では手前の木に隠れるため、写真だけを表示します。',
  inside: '室内の写真です。',
  detail: '細部の写真です。',
  view: '同じ構図を 3D で再現できないため、写真だけを表示します。',
};

// file (without .jpg): size, title, when it was taken (EXIF, or the date in the name of the original), and either
//  pose  where the camera stood, found by matching corners in the photo with the same corners of the model:
//        pos x, y, z (m); turn = yaw, pitch, roll (rad, order YXZ); fov = vertical angle of the whole photo (deg);
//        off = mean distance of the matched points, in thousandths of the width of the photo
//        cut = where the slider starts (0 to 1, normally the middle)
//  why   a key of REASONS
export const PHOTOS = {
  'overview-1': {size: [1920, 1278], title: '上空から見た本館と図書館', when: '2021.04', pose: {pos: [185.639, 55.11, 154.055], turn: [.7297, -.4018, 0], fov: 53.13, off: 21}, note: '図書館と Taki Plaza の形は、写真と異なります。'},
  'overview-2': {size: [1920, 1280], title: 'Taki Plaza の屋根と図書館', when: '2020.12', why: 'shape'},
  'gate-1': {size: [1920, 1280], title: '校名の銘板とツツジ', when: '2026.04', why: 'shape'},
  'gate-2': {size: [1920, 1280], title: '正門からの眺め', when: '2022.05', why: 'shape'},
  'gate-3': {size: [1920, 1280], title: '正門の銘板', when: '2025.07', why: 'detail'},
  'taki-1': {size: [1920, 1280], title: 'Taki Plaza の大屋根', when: '2020.12', why: 'shape'},
  'taki-2': {size: [1920, 1280], title: 'Taki Plaza の外観', when: '2020.12', why: 'shape'},
  'plaza-1': {size: [1920, 1281], title: 'Taki Plaza の中', when: '2021.06', why: 'inside'},
  'plaza-2': {size: [1920, 1281], title: 'Taki Plaza の階段', when: '2021.06', why: 'inside'},
  'hall-1': {size: [1920, 1280], title: '百年記念館', when: '2025.04', why: 'shape'},
  'hall-2': {size: [1920, 1301], title: '百年記念館の外観', when: '2026.10', why: 'shape'},
  'library-1': {size: [1920, 1280], title: '附属図書館', when: '2018.04', why: 'shape'},
  'library-2': {size: [1920, 1280], title: '秋の附属図書館', when: '2025.11', why: 'shape'},
  'library-3': {size: [1920, 1280], title: '桜と附属図書館', when: '2025.03', why: 'shape'},
  'run-1': {size: [1920, 1277], title: '階段から見た広場と本館', when: '2022.12', why: 'shape'},
  'run-2': {size: [1920, 1280], title: '図書館の横から本館へ', when: '2022.05', why: 'shape'},
  'cherry-1': {size: [1920, 1277], title: '満開の桜並木', when: '2022.03', pose: {pos: [110.3, 1.62, 43], turn: [.216, .122, -.024], fov: 22.6, off: 6}},
  'cherry-2': {size: [1920, 1280], title: '秋の桜並木', when: '2025.11', pose: {pos: [106.719, 1.614, 52.959], turn: [.166, .1367, -.0044], fov: 26.99, off: 2}, note: '写真は秋、3D は春の景色です。'},
  'cherry-3': {size: [1920, 1277], title: 'ウッドデッキ', when: '2022.05', why: 'view'},
  'honkan-1': {size: [1920, 1276], title: '本館の正面', when: '2012.07', pose: {pos: [96.8, 4.8, -9.4], turn: [.165, .216, .003], fov: 47.9, off: 12}},
  'honkan-2': {size: [1920, 1280], title: '夕暮れの本館', when: '2025.08', night: true, pose: {pos: [97.027, 1.681, -7.753], turn: [.1731, .194, 0], fov: 53.13, off: 16}, note: '夕暮れの写真です。3D は夜の景色で表示します。'},
  'honkan-3': {size: [1920, 1280], title: 'イチョウと本館', when: '2025.11', pose: {pos: [106.991, 1.656, -25.468], turn: [.9126, .3371, .0078], fov: 53.13, off: 18}, cut: .3, note: '写真は秋、3D は春の景色です。'},
  'honkan-4': {size: [1920, 1280], title: '冬のイチョウと本館', when: '2024.12', why: 'hidden'},
  'lawn-1': {size: [1920, 1280], title: '桜と芝生広場', when: '2022.03', pose: {pos: [37.411, -1.45, -4.54], turn: [-.7572, .1532, -.0323], fov: 70.44, off: 9}, note: '手前の桜の木は、3D にはありません。'},
  'lawn-2': {size: [1920, 1275], title: '夏の芝生広場', when: '2007.08', pose: {pos: [49.241, -2.66, 20.28], turn: [-.4743, .1988, .0088], fov: 31.19, off: 14}, note: '木の位置は、写真と異なります。'},
  'hall70-1': {size: [1920, 1280], title: '芝生から見た講堂', when: '2018.04', why: 'view'},
  'hall70-2': {size: [1920, 1280], title: 'ツツジと講堂', when: '2026.04', why: 'view'},
  'hall70-3': {size: [1920, 1280], title: '講堂の南西の角', when: '2023.03', pose: {pos: [20.5, -2.9, 32.4], turn: [-2.44, .321, -.036], fov: 39.97, off: 39}, note: '外壁の仕上げは、写真と一部異なります。'},
  'hall70-4': {size: [1920, 1280], title: '講堂の中', when: '2023.03', why: 'inside'},
  'west9-1': {size: [1920, 1280], title: 'デジタル多目的ホール', when: '2015.01', why: 'inside'},
  'west8-1': {size: [1920, 1282], title: '桜と西８号館', when: '2026.03', why: 'view'},
  'west8-2': {size: [1920, 1280], title: '雪と梅の花', when: '2026.02', why: 'view'},
  'west1-1': {size: [1280, 1920], title: '西１号館', when: '2015.01', why: 'detail'},
  'field-1': {size: [1920, 1276], title: 'グラウンドと線路', when: '2012.05', why: 'view'},
  'train-1': {size: [1920, 1280], title: '電車と環境エネルギーイノベーション棟', when: '2025.11', why: 'view'},
  'north-1': {size: [1920, 1280], title: '桜と北３号館', when: '2026.03', why: 'view'},
  'south-1': {size: [1920, 1280], title: '南地区のイチョウ並木', when: '2025.11', why: 'view'},
};

// Where the sentences come from. `tour` are the texts of Deck.json, the others are pages of the university.
const old = 'https://www.titech.ac.jp/', highlights = old + 'public-relations/about/campus-maps/campus-highlights/';
export const SOURCES = {
  tour: ['キャンパスツアーの説明文', ''],
  main: ['大学公式サイト「本館」', highlights + 'main'],
  cultural: ['大学公式サイト「登録有形文化財」', highlights + 'cultural-properties'],
  library: ['大学公式サイト「附属図書館」', highlights + 'library'],
  museum: ['大学公式サイト「博物館・百年記念館」', highlights + 'museum'],
  sights: ['大学公式サイト「キャンパス見どころ紹介」', highlights.slice(0, -1)],
  taki: ['大学公式サイト「Taki Plaza」', old + 'student-support/students/facilities/takiplaza'],
  tsubame: ['東工大ニュース「つばめテラス」', old + 'news/2023/067907'],
  eei: ['大学公式サイト「環境エネルギーイノベーション棟」', old + 'public-relations/research/stories/eei-building'],
};

// key = camera spot of campus-spots.mjs (`train` is the ride along the railway, made by the page itself).
//  text    two or three sentences, only what the sources say;  from  keys of SOURCES
//  photos  the first one is the picture of the card;  also  the one of them that is a view from the air and gets a button of its own
//  stamp   a stamp is given within 15 m of the building of ABOUT, or inside this area: x from, to, z from, to
export const CARDS = {
  gate: {name: '正門', stamp: [165, 215, 140, 192], photos: ['gate-1', 'gate-2', 'gate-3'], from: ['tour'],
    text: '大岡山駅を出て横断歩道を渡ると、校名の銘板と赤い舗装が迎えます。正面の建物は百年記念館です。'},
  hall: {name: '百年記念館', stamp: true, photos: ['hall-1', 'hall-2'], from: ['museum'],
    text: '大学の創立 100 周年記念事業として計画され、1987 年 11 月に開館しました。設計は建築家の篠原一男です。大岡山駅前から本館の方向へ伸びる、折れ曲がった半円筒が目印です。'},
  taki: {name: 'Taki Plaza', stamp: true, photos: ['taki-1', 'taki-2', 'overview-2', 'plaza-1', 'plaza-2', 'overview-1'], also: 'overview-1', from: ['taki'],
    text: '学生のための国際交流拠点として、2020 年 11 月に完成しました。卒業生の滝久雄氏の寄附によるもので、設計は隈研吾建築都市設計事務所です。半分以上が地下に埋まり、緑の斜面のような建物です。'},
  library: {name: '附属図書館', stamp: true, photos: ['library-1', 'library-2', 'library-3', 'run-2', 'run-1', 'overview-1'], also: 'overview-1', from: ['library'],
    text: '三角形の形から「チーズケーキ」の愛称で親しまれ、2011 年 7 月に開館しました。ガラス張りの 2 階と 3 階は学習室で、書架は広場の下の地下 1 階と地下 2 階にあります。'},
  cherry: {name: '桜並木', stamp: [76, 100, -42, 56], photos: ['cherry-1', 'cherry-2', 'cherry-3'], from: ['tour', 'sights'],
    text: 'まっすぐな並木道の先に本館が見えます。桜並木の中のウッドデッキでは、春のお花見をはじめ四季の風景を楽しめます。'},
  honkan: {name: '本館', stamp: true, photos: ['honkan-1', 'honkan-3', 'honkan-2', 'honkan-4'], from: ['main', 'cultural'],
    text: '関東大震災のあとの復興事業として建てられ、1934 年に完成しました。設計は学内に置かれた「復興部」です。正面の長さは 127.4 m で、時計塔はキャンパスのシンボルです。'},
  lawn: {name: '芝生広場', stamp: [25, 72, -28, 32], photos: ['lawn-1', 'lawn-2'], from: ['tour'],
    text: '並木を離れて芝生へ。緩やかな起伏の上では、晴れた日に学生たちが思い思いに休んでいます。'},
  hall70: {name: '70周年記念講堂', stamp: true, photos: ['hall70-3', 'hall70-1', 'hall70-2', 'hall70-4'], from: ['cultural'],
    text: '1950 年代後半に竣工した講堂で、設計は谷口吉郎です。建築費はすべて、卒業生らの寄付によるものでした。本館前広場の西の斜面に建ち、南には芝のスロープが広がります。'},
  west9: {name: '西9号館', stamp: true, photos: ['west9-1'], from: [], text: ''},
  terrace: {name: 'つばめテラス', stamp: true, photos: [], from: ['tsubame'],
    text: '西 5 号館の 2 階にある食堂で、2023 年 10 月にオープンしました。「つばめテラス」の名前は、学内公募で決まりました。'},
  west1: {name: '西1号館', photos: ['west1-1'], from: ['cultural'],
    text: '1931 年に竣工した、大岡山キャンパスの歴史を伝える建物です。外壁は白色の横長タイル貼りで、本館との共通点も見られます。'},
  west8: {name: '西8号館', photos: ['west8-1', 'west8-2'], from: ['tour'],
    text: '本館側の道から、れんがの階段を上がって入ります。建物の反対側は一段低い西地区です。'},
  field: {name: 'グラウンド', photos: ['field-1'], from: ['tour'],
    text: 'グラウンドの向こうを電車が通ります。線路を境に、街並みが変わります。'},
  south: {name: '南地区', photos: ['south-1'], from: ['tour'], text: '本館の南側にも、講義棟や研究室が集まっています。'},
  north: {name: '北地区', photos: ['north-1'], from: ['tour'], text: '線路の向こうに広がる地区です。'},
  train: {name: '電車', photos: ['train-1'], from: ['eei'],
    text: '写真の奥は環境エネルギーイノベーション棟です。約 4570 枚の太陽電池パネルを備え、棟内で消費する電力をほぼ自給自足できるように設計されています。'},
  overview: {name: '全景', photos: ['overview-1', 'overview-2'], from: ['tour'], text: '正門から桜並木を抜け、本館へ。線路の先には北地区が広がります。'},
};
