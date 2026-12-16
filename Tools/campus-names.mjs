// Which object of the imported scene is which building, and where it sits on the official map.
// Found by laying the scene over the 107 named footprints of the previous map (OpenStreetMap /
// PLATEAU): after the rotation and offset below the outlines coincide to about a metre.
// Key: path in the scene without the root; a trailing * matches everything that starts like it.
export const ALIGN = {deg: 10.096, x: -87.047, z: -54.986, y: 25.6}; // scene = turn(deg) * campus + (x, z), y raised by 25.6 m

// The six the menus, the number keys and the tour use. Order matters (see CampusTour.titles).
export const LANDMARKS = [
  ['本館', ['Honkan/*']],
  ['70周年記念講堂', ['CampusHall70/Hall70*']],
  ['大岡山図書館', ['図書館_ver2/*', 'CampusLibrary/LibBuilding*']],
  ['Taki Plaza', ['TakiNew/*', 'CampusTakiPlaza/TakiPlaza*']],
  ['西9号館', ['titech_west9/*']],
  ['つばめテラス', ['titech_tsubame_terrace/*']],
];
export const BUILDINGS = [
  ['百年記念館', ['MuseumNew/*', 'CampusHall/Hall_*']],
  ['西1号館', ['CampusWestSide/West1*']],
  ['西2号館', ['CampusLecture/LectureC*']],
  ['西3号館', ['CampusLecture/LectureD*', 'CampusWestSide/West8W*']],
  ['西4号館', ['CampusLecture/LectureW7*']],
  ['西7号館', ['CampusLecture/LectureF*']],
  ['西8号館(E)', ['CampusWestSide/West8E*', 'CampusWestSide/West8NW*']],
  ['西8号館(W)', ['CampusLecture/LectureA*']],
  ['西講義棟1', ['CampusLecture/LectureB1*']],
  ['西講義棟2', ['CampusLecture/LectureB2*']],
  ['屋内運動場', ['CampusWestSide/Gym*']],
  ['情報基盤センター', ['CampusEastSide/East1*']],
  ['事務局1号館', ['CampusEastSide/EastAdmin*']],
  ['事務局2号館', ['CampusEastSide/EastConnector*']],
  ['事務局3号館', ['CampusEastSide/EastAux4*']],
  ['事務局5号館', ['CampusEastSide/EastAux1*']],
  ['東1号館', ['CampusMinamiNorth/MinamiNB03b*']],
  ['東2号館', ['CampusMinamiNorth/MinamiNB03a*']],
  ['南1号館', ['CampusMinamiNorth/MinamiNB02*']],
  ['南2号館', ['CampusMinamiEast/MinamiEB11*']],
  ['南3号館', ['CampusMinamiEast/MinamiEB09*']],
  ['サークル棟1', ['CampusMinamiEast/MinamiEB10n*']],
  ['南4号館', ['CampusMinamiEast/MinamiEB10*']],
  ['南講義棟', ['CampusMinamiEast/MinamiEB12e*']],
  ['南5号館', ['CampusMinamiEast/MinamiEB12*']],
  ['南6号館', ['CampusMinamiEast/MinamiEB13b*']],
  ['南7号館', ['CampusMinamiNorth/MinamiNB04*']],
  ['南8号館', ['CampusMinamiCentral/MinamiCB06*']],
  ['南9号館', ['CampusMinamiCentral/MinamiCB07*']],
  ['南実験棟1', ['CampusMinamiCentral/MinamiCB08*']],
  ['南実験棟2', ['CampusMinamiEast/MinamiEB13a*']],
  ['南実験棟4', ['CampusMinamiNorth/MinamiNB05*']],
  ['南実験棟5', ['CampusMinamiNorth/MinamiNB00a*']],
  ['北1号館', ['CampusKita3/Kita3N16*']],
  ['北2号館', ['CampusKita3/Kita3N08*']],
  ['北3号館', ['CampusKita3/Kita3Main*']],
  ['北実験棟1', ['CampusKita3/Kita3N05*', 'CampusKita3/Kita3N06*']],
  ['北実験棟2A', ['CampusKita3/Kita3N04*']],
  ['北実験棟2B', ['CampusKita3/Kita3N03*']],
  ['北実験棟3A', ['CampusKita3/Kita3N02*']],
  ['北実験棟4', ['CampusKita3/Kita3N09*', 'CampusKita3/Kita3N10*']],
  ['北実験棟5', ['CampusKita3/Kita3N11*']],
  ['北実験棟6', ['CampusKita3/Kita3N13*', 'CampusKita3/Kita3N14*']],
  ['北実験棟7', ['CampusKita3/Kita3N01*']],
  ['北実験棟8', ['CampusKita3/Kita3N12*']],
  ['80年記念館', ['CampusKitaEast/KitaEastBldg*']],
  ['保健管理センター', ['CampusKuramaeHouses/KHW2*']],
  ['サークル棟2', ['CampusLibRoad/Circle02*']],
  ['東工大蔵前会館', ['CampusKuramae/KuramaeCS*', 'CampusKuramae/KuramaeN*', 'CampusKuramae/KuramaeSE*', 'CampusKuramae/KuramaeWR*', 'CampusKuramae/KuramaePergola*']],
  ['東急ストア', ['CampusTokyuStore/TokyuBuilding*']],
  ['大岡山駅・東急病院', ['CampusStation/StationMain*', 'CampusStation/StationGate*']],
];
// Everything else, first match wins.
export const LANDSCAPE = [
  [/Trees\/|植栽/, 'Trees'],
  [/^GapCover\/Underlay|^Underlay/, 'Underlay'],
  [/^CampusOuter|Houses|^CampusStreet|FieldSchool|SouthEdgeSchool|StationBg|StationPointA/, 'District'],
  [/^CampusRailway\/(Railway|RailBridge)/, 'Railway'],
  [/./, 'Ground'],
];
// Colours for the library, whose materials could not be read (see Tools/unity/ExportCampus.cs).
// Linear RGB + alpha, roughness, metalness.
export const MISSING = {
  図書館_コンクリート: [.39, .38, .35, 1, .85, 0],
  図書館_アルミフィン: [.71, .73, .73, 1, .5, .3],
  図書館_パンチングスクリーン: [.27, .29, .3, 1, .6, .4],
  図書館_内部ガラス_濃色: [.012, .022, .028, 1, .15, 0],
  図書館_外装ガラス_青緑: [.23, .5, .5, .45, .1, 0],
  図書館_支持構造_白: [.83, .83, .81, 1, .7, 0],
  図書館_鉄骨_濃灰: [.033, .036, .043, 1, .6, .4],
};
