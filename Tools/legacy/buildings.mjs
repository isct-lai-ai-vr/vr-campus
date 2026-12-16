// Exterior styles of the campus buildings that were plain extrusions in V0.2, and the
// buildings V0.2 lacked. Storeys are the above-ground floor counts listed on
// https://www.ssc.titech.ac.jp/amap/home/ookayama/ ; colours and styles are read from the
// photographs on the same pages. Heights stay with PLATEAU (Tools/legacy/data/plateau-heights.json).
// Buildings already detailed by hand (West 1/8, North 1-3, South 7/8, Centennial Hall,
// ELSI, Midorigaoka 1-3/6) are not listed and keep their V0.2 geometry.

const tile = {style: 'punched', wall: 'cdbda5', sill: 'e0d6c6', plinth: '8e8272'};   // beige tiled blocks
const white = {style: 'punched', wall: 'e2e0d9'};
const lab = {style: 'punched', wall: 'dcd8cd', pitch: 3.6, window: 1.6};
export const STYLES = {
  '事務局1号館': {floors: 4, style: 'punched', wall: 'b8b5ad', fins: 1.4, finColor: 'c3c0b8', bands: 'aeaba3'},
  '事務局2号館': {floors: 4, style: 'punched', wall: 'b8b5ad', fins: 1.4, finColor: 'c3c0b8', bands: 'aeaba3'},
  '事務局3号館': {floors: 2, style: 'punched', wall: 'd7d8d4', atrium: true, atriumGlass: '7f97a6'},
  '事務局4号館': {floors: 2, style: 'gallery', wall: 'e3e1da'},
  '事務局5号館': {floors: 2, style: 'gallery', wall: 'e3e1da'},
  '事務局6号館': {floors: 4, style: 'punched', wall: 'd8d6cf'},
  '大岡山東1号館': {floors: 5, ...white, wall: 'e6e5e0', bands: 'd3d2cc'},
  '大岡山東2号館': {floors: 6, ...white, wall: 'e9e7e1', pitch: 2.6, window: 1.5},
  '情報基盤センター': {floors: 3, style: 'punched', wall: 'bcb9b1', pitch: 4.5, window: 1.4},
  '大岡山西2号館': {floors: 4, ...tile, wall: 'cbb79d', bands: 'bba68c'},
  '大岡山西3号館': {floors: 10, ...tile, wall: 'cbb79d', bands: 'bba68c'},
  '大岡山西4号館': {floors: 6, ...white, wall: 'd9d7d0'},
  '大岡山西6号館': {floors: 4, style: 'screen', wall: 'cfd1cf'},
  '大岡山西7号館': {floors: 3, style: 'punched', wall: 'a3907a', plinth: '6f6458'},
  '大岡山西講義棟1': {floors: 4, ...white, wall: 'e1dfd9', pitch: 4.4, window: 1.4},
  '大岡山西講義棟2': {floors: 4, ...white, wall: 'e4e2dc'},
  '屋内運動場': {floors: 1, style: 'ribbon', wall: 'cfc6b5', plinth: '9c9384'},
  'サークル棟2': {floors: 2, style: 'punched', wall: 'c9aa9b', plinth: '7d6a60'},
  'サークル棟3': {floors: 3, style: 'gallery', wall: 'e3e2dc'},
  '大岡山南1号館': {floors: 6, style: 'gallery', wall: 'c9cccc', rail: 'b3b9ba'},
  '大岡山南2号館': {floors: 3, style: 'ribbon', wall: 'e2e2de'},
  '大岡山南3号館': {floors: 10, style: 'punched', wall: 'bab9b2', bands: 'c9c8c1', pitch: 2.8, window: 1.6},
  '大岡山南4号館': {floors: 4, ...white, wall: 'e6e6e2'},
  '大岡山南5号館': {floors: 5, style: 'gallery', wall: 'dedfdd'},
  '大岡山南6号館': {floors: 4, ...white, wall: 'e1dfd8'},
  '大岡山南9号館': {floors: 9, ...white, wall: 'e4e3de', atrium: true},
  '大岡山南講義棟': {floors: 1, ...white, wall: 'e0dfda', pitch: 5, window: 1.2},
  '大岡山南実験棟1': {floors: 2, ...lab}, '大岡山南実験棟2': {floors: 2, ...lab}, '大岡山南実験棟3': {floors: 2, ...lab},
  '大岡山南実験棟4': {floors: 4, ...lab}, '大岡山南実験棟5': {floors: 2, ...lab},
  'サークル棟1': {floors: 4, ...white, wall: 'e6e4de'},
  '石川台1号館': {floors: 7, ...tile, atrium: true, atriumGlass: '5f86a8'},
  '石川台2号館': {floors: 3, ...tile, wall: 'd2bfa5'},
  '石川台3号館': {floors: 5, ...tile, wall: 'd4c3a9', bands: 'c7b59b'},
  '石川台4号館': {floors: 4, ...white, wall: 'd9d6cf', atrium: true},
  '石川台5号館': {floors: 3, ...tile, wall: 'd0c4b2'},
  '石川台6号館': {floors: 4, ...tile, wall: 'cdc3b3'},
  '石川台9号館': {floors: 3, ...tile, wall: 'c9b59b'},
  '石川台実験棟１': {floors: 1, ...tile, wall: 'd2bfa5'},
  '緑が丘4号館': {floors: 2, style: 'ribbon', wall: 'a9aba8'},
  '緑が丘5号館': {floors: 3, ...white, wall: 'cfd0cc'},
  '緑が丘講義棟 (M011)': {floors: 1, style: 'punched', wall: 'b5b3ad', pitch: 5},
  '緑が丘ハウス': {floors: 4, style: 'gallery', wall: 'd6cdbf'},
  '大岡山北実験棟1': {floors: 2, ...lab, wall: 'e2e0d8'}, '大岡山北実験棟2A': {floors: 2, ...lab, wall: 'ebe7da'},
  '大岡山北実験棟2B': {floors: 3, ...lab, wall: 'ebe7da'}, '大岡山北実験棟3A': {floors: 2, ...lab, wall: 'e5e2d8'},
  '大岡山北実験棟3B': {floors: 1, ...lab, wall: 'e5e2d8'}, '大岡山北実験棟4': {floors: 1, ...lab, wall: 'ecebe6'},
  '大岡山北実験棟5': {floors: 1, ...lab, wall: 'e3e2dd'}, '大岡山北実験棟6': {floors: 2, ...lab, wall: 'e4e1d8'},
  '大岡山北実験棟7': {floors: 1, ...lab, wall: 'e4e1d8'}, '大岡山北実験棟8': {floors: 2, ...lab, wall: 'a9a8a2'},
  '保健管理センター': {floors: 2, style: 'ribbon', wall: 'e1e0da'},
  '80年記念館': {floors: 2, style: 'solid', wall: 'a7714f', plinth: '6b4b37'},
  'サークル棟5': {floors: 1, ...white}, 'サークル棟6': {floors: 1, ...white, wall: 'e8e6e0'},
  '大岡山国際交流ハウス': {floors: 2, ...tile, wall: 'd6c7b0'},
  '東工大蔵前会館': {floors: 4, style: 'glass', wall: 'cfd3d4', glass: '58788a'},
};
// V0.2 'Annex' footprints that match a named building on the official list.
export const RENAME = {'Annex 100': '東工大蔵前会館', 'Annex 55': '東工大蔵前会館', 'Annex 76': '事務局6号館'};
export const DEFAULT_STYLE = {style: 'punched', wall: 'd6d3ca'};

// Buildings with no V0.2 footprint, taken from OpenStreetMap.
export const NEW_BUILDINGS = [
  {name: '石川台5号館', osm: '石川台5号館', h: 12.6, ...STYLES['石川台5号館']},
  {name: '石川台9号館', osm: '石川台9号館', h: 12.4, ...STYLES['石川台9号館']},
];
