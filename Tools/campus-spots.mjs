// Camera spots, mini map labels and walking lanes, shared by the web page and Unity through
// Layout.json and Life.json. After a change run:  node Tools/preview.mjs
export const MAP = {x: -350, z: 258, w: 632.7, h: 580}; // the area of CampusMap.bytes: west edge, north edge, width, height (m)

// key (also the #hash of the web page): [camera x, y, z], [looking at x, y, z]
export const SPOTS = {
  overview: [[-70, 167.7, 223], [55, -3, 7]],
  gate: [[199, 1.75, 182], [175, 7, 150]],
  station: [[222, 2, 196], [178, 9, 150]],
  cherry: [[93.5, 1.75, 20], [84, 5, -60]],
  run: [[99, 1.75, 50], [88, 5, -60]],
  honkan: [[60, 45, 10], [80, 8, -103]],
  entrance: [[88, 1.8, -52], [87, 2.6, -72]],
  hall70: [[28, 22, 10], [50, 0, 56]],
  library: [[64, 26, 74], [91, 9, 110]],
  taki: [[104, 24, 122], [146, 3, 84]],
  plaza: [[146, 1.7, 80], [140, 1, 104]],
  hall: [[164, 2, 130], [167, 6, 148]],
  museum: [[176, -2.2, 166], [183, -2.9, 160]],
  west9: [[69.7, 25.5, 4.6], [16.1, 15, 29.5]],
  terrace: [[24, 12, 66], [-29.6, 2.2, 92.3]],
  west8: [[12, -2.5, -73], [-14, 1.5, -55]],
  people: [[5, -2.5, -55], [2, -4, -67]],
  lobby: [[9, -2.8, -70], [-12, 0, -58]],
  side8: [[1, -2.7, -46], [-15, -8.5, -48]],
  corridor: [[25, 51.8, 13], [1, -6, -95]],
  westwalk: [[4, -2.9, -64], [-3, -3, -120]],
  west1: [[32, 3.6, -11], [-3, -4.2, -5]],
  west: [[-142, 43.5, -62], [-60, -8, -100]],
  field: [[-116, 26, 68], [-117, -13.5, 0]],
  lawn: [[61, 2.1, 15], [54.6, -2.1, 20]],
  autumn: [[67, 0.4, 11], [30, -3, -27]],
  slope: [[79, 1.6, 115], [68, 0, 150]],
  north: [[-285, 42, 240], [-200, -8, 130]],
  north12: [[-150, -11, 126], [-232, -8, 126]],
  south: [[60, 75, -165], [75, 0, -270]],
  south78: [[80, 48, -205], [30, 10, -236]],
};
// label, spot, label position (x, z)
export const PLACES = [
  ['正門', 'gate', 205, 142], ['桜並木', 'cherry', 122, 34], ['本館', 'honkan', 80, -104], ['講堂', 'hall70', 48, 84], ['図書館', 'library', 85, 140],
  ['Taki Plaza', 'taki', 175, 88], ['西9', 'west9', -47, 56], ['テラス', 'terrace', -42, 110], ['西8', 'west8', -30, -50], ['北地区', 'north', -200, 150],
  ['南地区', 'south', 58, -242], ['芝生', 'lawn', 28, 30], ['運動場', 'field', -122, 4], ['西地区', 'west', -70, -108],
];
// people: [from x, z], [to x, z]; the height comes from the ground under them. 12-14 rest on the lawn.
const cherry = u => [[u + .7, -42], [u + 14.3, 56]]; // along the cherry trees, which stand at u = 85..88.5
export const LANES = {
  0: [[6.4, -54], [1, -118]], 1: [[7.2, -54], [2, -118]], 2: [[8, -54], [3, -118]], 3: [[8.8, -54], [4, -118]],
  4: cherry(79), 5: cherry(78), 6: cherry(91), 7: cherry(92.2), 8: cherry(93.5), 15: cherry(95), 16: cherry(90), 17: cherry(96),
  9: [[22, -45], [62, -47.5]], 10: [[22, -44.2], [62, -46.7]], 11: [[22, -45.8], [62, -48.3]],
};
