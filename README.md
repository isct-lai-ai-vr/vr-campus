<div align="center">

# <a href="https://www.isct.ac.jp/ja" title="東京科学大学 公式サイト"><picture><source media="(prefers-color-scheme: dark)" srcset="Docs/images/logo-science-tokyo-dark.png"><img src="Docs/images/logo-science-tokyo.png" alt="Institute of Science Tokyo" height="70" align="middle"></picture></a>&nbsp;&nbsp;3D 大岡山キャンパス

**Institute of Science Tokyo · Ookayama Campus**

東京科学大学 大岡山キャンパスを、ブラウザと Unity で歩いて回れる 3D モデルです。

[![Unity](https://img.shields.io/badge/Unity-6000.6.11f1-222222?logo=unity&logoColor=white)](#unity-で開く)
[![Three.js](https://img.shields.io/badge/Web-Three.js-2D3979?logo=threedotjs&logoColor=white)](https://isct-lai-ai-vr.github.io/vr-campus/)
[![Node.js](https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white)](#データの再生成)
[![OpenStreetMap](https://img.shields.io/badge/Map-OpenStreetMap_ODbL-758BBC?logo=openstreetmap&logoColor=white)](#出典とライセンス)

### [▶ ブラウザで開く](https://isct-lai-ai-vr.github.io/vr-campus/)

<a href="https://isct-lai-ai-vr.github.io/vr-campus/"><img src="Docs/images/overview.jpg" alt="ブラウザ版の全景。左上にキャンパスマップ、右上に天気の切り替え" width="100%"></a>

[特徴](#特徴) · [ギャラリー](#ギャラリー) · [操作方法](#操作方法) · [スマホ・ゲームパッド](#スマホタブレットゲームパッドブラウザ版) · [URL ショートカット](#url-ショートカット) · [Unity で開く](#unity-で開く) · [データの再生成](#データの再生成) · [更新履歴](#更新履歴)

</div>

---

## 特徴

- 🏫 **高精度なキャンパス** — チームの VRChat 版シーンを元にした約 130 万ポリゴンのモデル。名前の付いた建物は 57 棟。本館の玄関、Taki Plaza、百年記念館は中にも入れます。光は Unity で焼き込んだものをそのまま使用
- 🚶 **自由に移動** — ブラウザ版は自由カメラ、Unity 版は徒歩と飛行を切り替え。左上のマップの地名や建物をクリックするとその場所へ移動。景色の中の建物をクリックすると名前を表示
- 🏢 **階を選んで中を見る**（ブラウザ版） — 本館（B1F〜4F）・Taki Plaza（B1F〜2F）・百年記念館（B1F・1F）を見ているときは、画面の下（縦向きのスマホでは右側）で階を選べます。左上のマップは行き先に合わせて拡大し、まわりの建物の名前を表示
- 🌦️ **天気・昼夜・電車・人** — 晴れ・雨・雪と昼・夜の切り替え（どの天気でも夜にできます）、線路を往復する 3 両編成の電車、キャンパスで過ごす約 330 人（通学、横断歩道、ベンチでの昼食、サッカーなど）と動く信号機
- 💡 **明るい室内と中の人** — 昼も夜もすべての照明が点いた室内に約 240 人。Taki Plaza のソファ、第一食堂の昼食、本館の廊下、博物館の見学など
- 🗻 **空と遠景** — 天気と時間帯で変わる空と雲。まわり約 1.6 km の街並みは実際の地図から、新宿・渋谷・東京タワー・スカイツリー・武蔵小杉のビル群と富士山・丹沢は実際の方角と高さで表示
- 🚶 **アバターで散策（ブラウザ版）** — 6 人のキャラクターから選んで髪型や服の色を変え、キャンパスと建物の中を歩く・走る・ジャンプする・飛ぶ
- 🌐 **日本語 / English（ブラウザ版）** — 右上のボタン（プレゼン中は上のバー）でいつでも切り替え。選んだ言語はブラウザに記憶し、初回はブラウザの言語に合わせます
- 🎞️ **プレゼンモード** — 全 14 ページのキャンパスツアー。カメラ演出つきで、ブラウザ上で編集・書き出しが可能
- 📱 **スマホ・タブレット・ゲームパッド** — ブラウザ版は仮想スティックとゲームパッドで移動できます
- ⚙️ **画質の自動調整** — 端末の性能と実際のフレームレートに合わせて、解像度や表示距離を自動で上げ下げ

## ギャラリー

<table>
  <tr>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#gate"><img src="Docs/images/gate.jpg" alt="正門の校名板と百年記念館"></a></td>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#cherry"><img src="Docs/images/cherry.jpg" alt="桜並木のウッドデッキと本館"></a></td>
  </tr>
  <tr>
    <td align="center"><b>正門</b> · <code>#gate</code></td>
    <td align="center"><b>桜並木</b> · <code>#cherry</code></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#library"><img src="Docs/images/library.jpg" alt="ガラスの三角形の附属図書館"></a></td>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#entrance"><img src="Docs/images/entrance.jpg" alt="明かりのついた本館の玄関ホール"></a></td>
  </tr>
  <tr>
    <td align="center"><b>附属図書館</b> · <code>#library</code></td>
    <td align="center"><b>本館の玄関</b> · <code>#entrance</code></td>
  </tr>
  <tr>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#train"><img src="Docs/images/train.jpg" alt="線路を走る 3 両編成の電車"></a></td>
    <td width="50%"><a href="https://isct-lai-ai-vr.github.io/vr-campus/Preview/#lawn"><img src="Docs/images/people.jpg" alt="芝生でくつろぐ人たち"></a></td>
  </tr>
  <tr>
    <td align="center"><b>電車</b> · <code>#train</code></td>
    <td align="center"><b>芝生でくつろぐ人たち</b> · <code>#lawn</code></td>
  </tr>
</table>

<sub>画像はブラウザ版を 2026-12-16 に撮影したものです。クリックするとその場所が開きます。</sub>

## 操作方法

### ブラウザ版

[isct-lai-ai-vr.github.io/vr-campus](https://isct-lai-ai-vr.github.io/vr-campus/) を開くだけで動きます（WebGL 2 対応ブラウザが必要。初回は約 33 MB を読み込みます）。手元では `Preview/index.html` をブラウザで直接開くこともできます。このページは書き出し時点のメッシュを内蔵した Three.js の単体ページなので、Unity のシーンを変更しても自動では反映されません。

### キー・マウス

| 操作 | ブラウザ版 | Unity 版 |
|---|---|---|
| 視点を回す | 左ドラッグ | 右ドラッグ |
| 平行移動 | 右ドラッグ | — |
| 前後移動 | ホイール | — |
| 移動 | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> |
| 下降 / 上昇 | <kbd>Q</kbd> / <kbd>E</kbd> | <kbd>Q</kbd> / <kbd>E</kbd>（飛行中） |
| 加速 | <kbd>Shift</kbd> | 左 <kbd>Shift</kbd> |
| 徒歩 ⇄ 飛行 | — | <kbd>F</kbd> |
| メニューの表示 / 非表示 | — | <kbd>H</kbd> |
| 全景 | 「全景」ボタン | <kbd>0</kbd> |
| 主要な建物へ | マップの地名をクリック | <kbd>1</kbd>〜<kbd>6</kbd> |
| 建物の中の階を見る | 画面の下の「B1F」「1F」…（「外観」で外へ） | — |
| 正門から歩く | <code>#gate</code> | <kbd>G</kbd> |
| 桜並木から本館を見る | マップの「桜並木」 | <kbd>B</kbd> |

<kbd>1</kbd>〜<kbd>6</kbd> は順に 本館、70 周年記念講堂、大岡山図書館、Taki Plaza、西 9 号館、つばめテラス。どちらの版でも、建物をクリックすると名前が出ます。Unity 版の衝突判定は元のシーンのものを使い、植栽などの小物は表示のみです。XR とマルチプレイには対応していません。

**プレゼン中**：<kbd>→</kbd> / <kbd>Space</kbd> / <kbd>PageDown</kbd> で次へ、<kbd>←</kbd> / <kbd>PageUp</kbd> で前へ、<kbd>Esc</kbd> で終了。

### スマホ・タブレット・ゲームパッド（ブラウザ版）

| 操作 | タッチ | ゲームパッド |
|---|---|---|
| 移動 | 左下のスティック（大きく倒すほど速い） | 左スティック |
| 視点を回す | 画面をドラッグ | 右スティック |
| 前後移動 | 2 本指で広げる / つまむ | — |
| 上昇 / 下降 | 「上昇」「下降」を押している間 | <kbd>RB</kbd>・<kbd>RT</kbd> / <kbd>LB</kbd>・<kbd>LT</kbd> |
| 加速 | 「走る」で切り替え | <kbd>A</kbd> または左スティックの押し込み（アバターでは <kbd>A</kbd> がジャンプ、<kbd>X</kbd> が加速） |

- タッチ操作のボタンは、スマホ・タブレットでは自動で表示されます。タッチパネル付きのパソコンでも、画面に触れると表示されます。スマホではマップは最初は折りたたまれています（「＋」で開く）。
- ゲームパッドはブラウザの仕様上、接続してからいずれかのボタンを 1 回押すと認識されます。Xbox 配列（standard マッピング）を想定しています。
- 実装は [Tools/preview-controls.js](Tools/preview-controls.js) で、`node Tools/preview.mjs` の実行時にページへ組み込まれます。

## URL ショートカット

アドレスの末尾に付けて再読み込みすると、その場所から始まります。

| 場所 | ハッシュ |
|---|---|
| 正門・大岡山駅側 | `#gate` `#station` |
| 桜並木・中央の芝生 | `#cherry` `#run` `#lawn` `#autumn` |
| 本館・玄関の中 | `#honkan` `#entrance` |
| 本館の西側 | `#corridor` `#westwalk` |
| 70 周年記念講堂・附属図書館 | `#hall70` `#library` |
| Taki Plaza・中 | `#taki` `#plaza` |
| 百年記念館・中 | `#hall` `#museum` |
| 西 9 号館・つばめテラス | `#west9` `#terrace` |
| 西 8 号館 | `#west8` `#lobby` `#side8` `#people` |
| 西地区・運動場 | `#west1` `#west` `#field` |
| 北地区 | `#north` `#north12` |
| 南地区 | `#south` `#south78` |
| 坂道 | `#slope` |
| 電車 | `#train` |
| プレゼンを開始 | `#tour` |

- 天気は `/rain`・`/snow` を続けて指定します（例：`#train/snow`）。`?weather=rain` でも指定できます。
- 夜にするには最後に `/night` を付けます（例：`#gate/sun/night`、`#train/snow/night`）。`?time=night` でも指定できます。
- 言語は `?lang=en` / `?lang=ja` で指定できます（例：`Preview/?lang=en#gate`）。
- 画質は自動で決まります。確認用に `?quality=low` / `?quality=high` で固定できます（ブラウザ版・Unity WebGL 版とも）。

## Unity で開く

> [!TIP]
> Box の同期フォルダのまま開くと、Unity の `Library` キャッシュまで同期されてしまいます。同期されないローカルのフォルダにコピーしてから開いてください。

1. Unity Hub で **Unity 6000.6.11f1** を用意し、このリポジトリのフォルダ（`Assets`・`Packages`・`ProjectSettings` を含むフォルダ）を追加します。ビルトインレンダーパイプラインと旧 Input Manager を使用。シーンのデータは同梱済みで、追加のパッケージは不要です。
2. `Assets/Scenes/Start.unity` を開いて **Play**。この入口シーンは実行時にモデルを生成するため、編集中は `Ookayama` のルートオブジェクトだけが表示されます。
3. 建物を編集中に移動・置き換え・確認したいときは、Play を止めてメニューの **Campus → Create editable campus** を実行します。`Assets/Scenes/Ookayama.unity` と `CampusMeshes.asset` が新しく保存されます（繰り返すと別名で保存）。変更したシーンを公開するときは、Build Profiles のシーン一覧で `Start` を新しいシーンに置き換えます。

Hierarchy の構成：

| グループ | 内容 |
|---|---|
| `Landmarks` | 主要な 6 棟（本館、70周年記念講堂、大岡山図書館、Taki Plaza、西9号館、つばめテラス） |
| `Buildings` | そのほかの名前の付いた建物 51 棟。建物ごとに 1 つの親ノード |
| `Landscape` | 周辺の街区、道路・鉄道、植栽、地面 |

WebGL ビルドには `Assets/WebGLTemplates/Campus` を使います（Player Settings → Resolution and Presentation → WebGL Template で **Campus** を選択。`ProjectSettings` に設定済み）。

## 座標系と再現範囲

- **原点**：東経 139.683・北緯 35.6054。X が東、Z が北、1 単位 = 1 m。y = 0 は標高 34 m（正門・桜並木付近）。
- **元のモデル**：VRChat チームの `LectureroomScene.unity`（`LectureroomScene_2026-12-09.unitypackage`）のキャンパス部分です。向きと位置を合わせて、以前のマップと同じ座標系に載せています（`Tools/campus-names.mjs` の `ALIGN`）。
- **圧縮**：11,895 個のオブジェクトを、材質と場所ごとに 1,184 個のメッシュへまとめました。省いた三角形は 4 mm 未満の約 2.6 万個だけです。頂点は約 4 mm 刻み、テクスチャは最大 1024 px（法線マップは 512 px）の JPEG にしています。
- **光**：元のシーンのライトマップ 7 枚をそのまま使います。直射日光だけは実行時の光源で、天気と昼夜に合わせて変わります。
- **建物の名前**：元のオブジェクト名と[大学の案内図](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama)から 57 棟を対応づけました。対応が確かでない西 6 号館と、70 周年記念講堂の南の円形の建物には名前を付けていません。
- **含まないもの**：緑が丘・石川台地区は元のモデルにありません。VRChat 用の展示・鏡・ポータル・メニューは除いています。附属図書館は元のパッケージに材質が含まれていなかったため、色は手作業で決めたものです。

## データの再生成

プロジェクトのルートで Node.js 24 を使って実行します。通常の閲覧や Unity での実行には Node は不要です。再生成すると `Assets/Resources/Ookayama` と `Preview/index.html` が上書きされます。編集用のシーンを作ってある場合は、そちらは別途更新してください。

```sh
# 1. VRChat チームの Unity プロジェクトから書き出し（モデルが更新されたときだけ）
#    Tools/unity/ の 2 ファイルをそのプロジェクトの Assets/Editor/ にコピーし、
#    環境変数 CAMPUS_EXPORT に出力先フォルダを指定して ExportCampus.Run を実行
Unity -batchmode -projectPath <VRChat のプロジェクト> -executeMethod ExportCampus.Run -quit

# 2. このリポジトリで
node --max-old-space-size=8000 Tools/campus.mjs <出力先フォルダ>   # 形状・材質・テクスチャ・ライトマップ
node --max-old-space-size=8000 Tools/preview.mjs                  # カメラ位置・マップ・人と電車・ブラウザ版
node --max-old-space-size=8000 Tools/verify.mjs                   # 出力データのチェック

# 周辺の街並みと遠景を取り直すときだけ（ネットワークが必要。そのあと preview.mjs を実行）
node --max-old-space-size=8000 Tools/campus-town.mjs
```

- 建物の名前と元のオブジェクトの対応は `Tools/campus-names.mjs`、カメラの位置・マップのラベル・人の経路は `Tools/campus-spots.mjs` にあります。後者だけを変えたときは `preview.mjs` から実行すれば十分です。
- 人の配置・行動・信号の周期は `Tools/campus-people.mjs` にあります。ブラウザ版は `Tools/preview-crowd.js`、Unity 版は `Assets/CampusTour.Crowd.cs` が同じデータを再生します。
- 室内の人は `Tools/campus-people.mjs` の `ROOMS` で、部屋の範囲・床の高さ・人数（座る／食べる／話す／眺める／歩く）を決めます。椅子とソファ、歩ける床、家具を避ける道は `Tools/campus-rooms.mjs` がモデルから自動で見つけます。`campus-spots.mjs` の視点の正面には人が立ちません。
- 室内の明るさは、`Tools/preview-map.js` の `lampLight()` と `Tools/preview-daytime.js` の `lamps`、Unity 版は `Baked.cginc` の `RoomLight` です。屋根の下にある面を室内とみなし、焼き込みの光は少しだけ残して、どの隅も同じ明るさにしています。Unity 版は屋根の高さを `Roofs.bytes`（`preview.mjs` が出力）から読みます。
- 空と遠景は、ブラウザ版が `Tools/preview-horizon.js`、Unity 版が `Assets/CampusTour.Horizon.cs` と `Horizon.cginc`・`Sky`・`Skyline`・`Neighbourhood` シェーダーです。色を変えるときは両方をそろえてください。
- `Geometry.bytes` の形式は `Tools/campus-data.mjs` の先頭に書いてあります。同じ読み込み処理が `Tools/preview-map.js`（ブラウザ）と `Assets/CampusLoader.cs`（Unity）にもあるので、形式を変えるときは 3 か所をそろえてください。
- ブラウザ版のページは `Tools/preview.html` と `Tools/preview-*.js` から組み立てます。`Preview/index.html` を直接編集しても、次の実行で上書きされます。
- 画面の文字を追加するときは日本語だけを書き、英語を `Tools/preview-lang.js` の辞書に足します（[日本語と英語](#機能の詳細)を参照）。英語のない文字は `verify.mjs` が一覧にして知らせます。
- 以前の OSM / PLATEAU 版と V0.2 の生成スクリプトは [Tools/legacy/](Tools/legacy/README.md) にあります。今のデータとは形式が違うので、実行しないでください。

### ディレクトリ構成

```text
vr-campus/
├─ index.html                     GitHub Pages の入口（Preview/ へ転送）
├─ Preview/index.html             ブラウザ版（Three.js の単体ページ）
├─ Preview/photos/                キャンパスの写真 37 枚と一覧 photos.json（まだページでは使っていない）
├─ Assets/
│  ├─ Scenes/Start.unity          Unity の入口シーン
│  ├─ CampusLoader.cs             実行時にキャンパスを生成
│  ├─ CampusTour*.cs              移動・プレゼン・タッチ操作・画質・人・空と遠景
│  ├─ Resources/Ookayama/         形状・配置・人と電車・周辺の街・スライドのデータ
│  ├─ Plugins/WebGL/              端末判定（jslib）
│  └─ WebGLTemplates/Campus/      WebGL ビルド用テンプレート
├─ Tools/                         データ生成スクリプトとブラウザ版の部品
│  ├─ preview-lang.js             ブラウザ版の英語の辞書と言語の切り替え
│  ├─ unity/                      VRChat 側のプロジェクトで使う書き出しスクリプト
│  └─ legacy/                     以前のマップの生成スクリプト（参考）
└─ Docs/images/                   README の画像
```

## 機能の詳細

<details>
<summary><b>キャンパスマップ・天気・電車</b></summary>

- 左上の平面図は X [−350, 283]・Z [258, −322] の範囲を投影しています。建物をクリックするとその建物が見える位置へ、それ以外ではいちばん近いラベルの場所へ移動します。
- ブラウザ版では、場所や建物へ移動するとマップがその周辺に拡大し、建物ごとの名前が出ます。歩いたり低く飛んだりする間は現在地を追いかけます。左下の「全体」でマップだけをキャンパス全体に戻せます（「全景」はカメラも戻ります）。実装は `Tools/preview-zoom.js`。
- 階の選択は、室内がモデルに含まれている 3 棟だけに出ます。階の名前・床の高さ・カメラの位置は `Tools/campus-spots.mjs` の `FLOORS`、表示は `Tools/preview-floors.js` です。ほかの建物は外側だけのモデルか、何もない床板だけなので対象外です。Unity 版にはまだありません。
- 右上で 晴れ・雨・雪 と 昼・夜 を切り替えます。夜は月明かりになり、窓や照明が灯ります。晴れた夜は星と月が出て、雨の夜は路面が濡れて光り、雪の夜は雪明かりで少し明るくなります。
- 昼夜の設定は `Tools/preview-daytime.js` にあり、`node Tools/preview.mjs` の実行時にページへ組み込まれます。
- 空の色と雲も天気と昼夜で変わります。雨と雪では遠くの街と山は見えません。Unity 版には昼夜の切り替えはまだありません。
- 周辺の街（`TownThings.bytes`・`TownMap.bytes`）は OSM の建物の外形を長方形に直したものです。高さは OSM に値がなければ面積からの推定で、壁や屋根の色は実物と異なります。山の稜線は国土地理院の標高から計算しています。
- 「電車」ボタンは見る位置を切り替えるだけです。電車は 3 両編成でモデルの線路の上を往復します（実際の時刻表とは無関係）。
- `Life.json` には線路、車体、全員の経路と動きのフレーム、信号の周期が入っています（`walks` が以前からの 18 人、`crowd` が追加の人、`rooms` が部屋）。室内の人は、近くにいるときだけ描きます。`CampusMap.bytes` はシーンを真上から見た PNG です。
- Unity 側は `CampusTour` が実行時にリソースを読み込みます。静的な形状を更新するときも、`Preview/index.html` の中の操作用モジュールは残してください。

</details>

<details>
<summary><b>アバターで散策（ブラウザ版）</b></summary>

- 「プレゼンを開始」の下の「アバターで散策」で始まります。URL の `#avatar`（場所を付けるなら `#honkan/avatar`）でも開けます。全景から始めたときは正門の前に、低い視点から始めたときはその場に立ちます。
- 始める前に、キャラクターを選ぶ画面が出ます。ハル（新入生）・ミオ（建築好き）・ソウ（研究者）・リク（ランナー）・スワ（ツバメ）・ピコ（小さなロボット）の 6 人で、髪型と服の色などを変えられ、「立つ」「歩く」「走る」「ジャンプ」「飛ぶ」の動きも確かめられます。どれもこのプロジェクトのための創作です。
- 途中で変えるときは「キャラクター」を押します。立っている場所はそのままです。最後の選択はブラウザの localStorage（`ookayama.avatar`）に残り、次回もその姿から始まります。
- 通常の閲覧は今までどおり一人称です。「終了」か Esc で、始める前の視点に戻ります。

| 操作 | キーボード・マウス | タッチ | ゲームパッド |
| --- | --- | --- | --- |
| 移動 | WASD（Shift で走る・速く飛ぶ） | 左下のスティック（「走る」で加速） | 左スティック（X か押し込みで加速） |
| ジャンプ | Space | 「ジャンプ」 | A |
| 視点を回す | ドラッグ | 画面をドラッグ | 右スティック |
| カメラの距離 | ホイール | 2 本指 | － |
| 飛ぶ・上がる / 下がる | E（飛行中は Space も）/ Q | 上昇 / 下降 | RB・RT（飛行中は A も）/ LB・LT |
| 歩く / 飛ぶ | F、または「歩く」「飛ぶ」 | 「歩く」「飛ぶ」 | － |

- 飛んでいるときに地面まで下りると、そのまま歩き始めます。空中で「歩く」を選ぶと地面に落ちます。
- ジャンプの高さは約 0.8 m です。段差やベンチには上がれますが、天井・壁・階段の裏・ガラス・手すりは通り抜けません。跳び移った先から歩いてもジャンプしても戻れないときは、知らせを出してジャンプする前の場所に戻します。プレゼン中の Space は今までどおり「次のページ」です。
- マップの場所や階を選ぶと、アバターがそこへ移動します。飛行中と「全景」「電車」では空中に出ます。
- 壁・床・階段の判定は `Tools/preview-solids.js`（元のシーンの衝突判定と、見えている大きな面）、動きとカメラは `Tools/preview-avatar.js` にあります。キャラクターの形・色・ポーズは `Tools/preview-characters.js`、選ぶ画面は `Tools/preview-cast.js` です。木・人にはぶつからず、ほとんどのガラスも歩いて通れます。モデルの外側の街は背景なので、歩いては出られず、飛ぶと家を通り抜けます。
- `node Tools/verify.mjs` は、屋外から本館・Taki Plaza・百年記念館のすべての階まで歩いて行けることも確認します。ジャンプで壁や天井を抜けないこと、くぼみに落ちたら戻すこと、すべての髪型と色の組み立ても調べます。

</details>

<details>
<summary><b>プレゼン（キャンパスツアー）</b></summary>

<img src="Docs/images/tour.jpg" alt="プレゼンモード。左下に説明文、下部にページ送り" width="100%">

- マップの下の「プレゼンを開始」か、URL の `#tour` で始まります。「自動」を選ぶと 1 ページ 10 秒で進みます。
- ブラウザ版の「編集」では、カメラの調整（マウスと WASD・Q / E）、文章と画像の保存、今の編集内容を新しいページとして挿入できます。保存していない変更があるときは、「戻る」や Esc の前に確認します。画像は JPEG・PNG・WebP に対応し、1 ページ 1 枚、長辺 1600 px の JPEG に変換されます。
- データは今使っているブラウザの IndexedDB（同一オリジン）にだけ保存されます。端末やポートを変える前に「書き出し」、開き直したら「読み込み」をしてください。
- Unity は `Assets/Resources/Ookayama/Deck.json` を再生します。置き換える前にバックアップを取り、ブラウザ版で書き出した同名のファイルで更新してから再ビルドします。
- ロゴはメンバーから提供されたもので、`ScienceTokyo.bytes` は透過 PNG です。テーマ色は `#2D3979` と `#758BBC`。
- ブラウザ版の読み込み画面は、デザインシステムに合わせてロゴを白地に元の色のまま置き、まわりに余白を取っています。シンボルだけを切り出して使わないでください。進み具合の棒は、70 % までがページの受信、残りが `Tools/preview-map.js` の準備です。

**ページごとの天気と時間帯（ブラウザ版）**

- 編集画面でページごとに天気（晴れ・雨・雪）と時間帯（昼・夜）を選べます。選ぶとすぐ画面に反映され、「保存」で確定します。
- 「指定なし」のページは、プレゼンを始めたときの天気と時間帯で表示します。終了すると、始める前の状態に戻ります。
- 書き出した `Deck.json` では `weather`（`sun`・`rain`・`snow`）と `time`（`day`・`night`）に入ります。どちらも省略でき、以前の原稿もそのまま読み込めます。Unity 版はこの 2 つを使いません。

**カメラ**

- 「カメラ ON / OFF」でカメラのアニメーションを切り替えます。自動送りは ON / OFF どちらでも 1 ページ 10 秒です。
- 編集画面ではページごとに motion（`auto`・`orbit`・`pan`・`push`・`still`）を選べます。高さ 12 m 未満の orbit は、その場で首を振る動きに変わります。
- 遠い場所へ切り替えるときは、ブラウザ版はクロスフェード、Unity はフェードアウト・フェードインします。
- ブラウザ版でドラッグやホイールを操作すると、カメラを手動に切り替えて自動再生を一時停止します。motion を設定していない古い原稿では、カメラの動きを自動で選びます。

</details>

<details>
<summary><b>日本語と英語（ブラウザ版）</b></summary>

- ページとスクリプトには日本語だけを書きます。`Tools/preview-lang.js` が、画面に出た文字と `title`・`aria-label`・`alt`・`placeholder`、確認のダイアログを辞書で引いて英語に置き換えます。辞書にない文字は日本語のままです。
- まず文全体を探し、なければ全角スペースか「 · 」で区切った部分ごとに探します。属性だけ別の訳にしたいときは `'読み込み@aria-label'` のように書きます。
- スライドの英語は同じファイルの `SLIDES` にあります。タイトルと説明の両方が `Deck.json` の原文と同じページだけを英語で表示し、自分で書き換えたページや追加したページはそのまま表示します。英語の画面で文章を変えずに保存すると、原稿は日本語のまま残ります。`Deck.json` の文章を変えたときは `SLIDES` も直してください。
- 文字以外に言語の切り替えで直すものは、`lang.changed(関数)` に登録します。
- 建物の英語名は[大学の英語版の案内図](https://www.isct.ac.jp/en/001/about/campuses-and-offices/ookayama)の表記です。案内図で 1 つにまとめられている 事務局 1・2 号館 と 北実験棟 2A・2B は、同じ書き方で分けました。つばめテラスと情報基盤センターは大学のほかのページ、東急ストアは同社のサイトの表記です。「大岡山駅・東急病院」は公式の英語名を確認できていません。
- 写真を選ぶボタンの文字はブラウザが表示するもので、切り替わりません。Unity 版は日本語だけです。

</details>

<details>
<summary><b>スマホ・タブレット対応と軽量モード（Unity WebGL 版）</b></summary>

- テンプレート `Campus` はキャンバスをウィンドウいっぱいに広げ、ページの拡大とスクロールを無効にしています。標準テンプレートのモバイル向け警告も表示しません。
- **タッチ操作**：左下のドラッグは仮想スティック（大きく倒すほど速く歩く）、それ以外の場所のドラッグで視点を回します。右下のボタンは順に 上昇、下降（飛行中のみ）、走る（加速の切り替え）、歩く / 飛ぶ、隠す / 表示。タッチ端末ではマップは最初は折りたたまれています。プレゼン中は左右のスワイプでページを送ります。UI はデバイスピクセル比に合わせて拡大されます。
- **画質の自動調整**：スマホ・タブレット・メモリ 4 GB 以下・CPU 2 コア以下なら軽量モードで、それ以外は標準モードで起動します。そのあとは 3 秒ごとの平均 FPS に合わせて、標準 → 標準（解像度等倍、人と電車の影なし）→ 軽量 → 軽量（解像度 0.75 倍）の 4 段階を自動で切り替えます。右上の「画質」で手動で選ぶとその画質に固定され、ブラウザの localStorage（`ookayama.quality`）に保存されます。`?quality=low` / `?quality=high` でも固定できます。
- **軽量モードで変わること**：描画解像度を CSS ピクセルと等倍に（標準は最大 2 倍）、人と電車の影とアンチエイリアスを無効化（建物と木の影は残ります）、シェーダーを LOD 100 の Lambert サブシェーダーに変更、キャンパスの部品を描く距離を 900 m に制限、遠くの街は大きめの建物だけに（端末の性能が低い場合）、30 FPS を上限に、140 m より遠くの人物を停止、雨・雪の粒子を 2400 → 800 に削減。
- **関連ファイル**：`Assets/CampusTour.Touch.cs`、`Assets/CampusTour.Quality.cs`、`Assets/CampusDevice.cs`、`Assets/Plugins/WebGL/CampusDevice.jslib`。jslib とテンプレートの端末判定は同じ内容に保ってください。

- **ブラウザ版**：同じ考え方で自動調整します。スマホや性能の低い GPU では、はじめから半分の大きさのテクスチャを使い、法線マップを省きます。実行中は FPS に合わせて解像度（最大 2 倍〜0.62 倍）と小物の表示距離を変えます。実装は `Tools/preview-quality.js`。

</details>

## 検証状況

> [!NOTE]
> 2026-12-16 に Windows のノートパソコン（Intel Iris Xe）で確認しました。ブラウザ版は、全 57 棟と全スポットの表示、天気と昼夜、プレゼン、歩行を確認し、1440×900 で多くの場所が 60 FPS 以上、全景で約 50 FPS でした。Unity 版は、一時フォルダのコピーで WebGL ビルドが通ること、標準と軽量の表示、建物の名前、雨と雪、プレゼン、歩行を確認し、全景で約 34 FPS、そのほかの場所で 42〜60 FPS でした（2520×1575）。
> スマートフォン・タブレットの実機と、Unity エディターの「Create editable campus」は未確認です。スマホの画面はブラウザの疑似表示だけで確認しています。

> [!NOTE]
> 2026-12-23 に追加したキャラクターとジャンプは、パソコンのブラウザで、屋外と室内のある 3 棟の全階を 6 人それぞれで確認しました。スマホの画面は疑似表示、ゲームパッドは模擬入力だけで、どちらも実機では未確認です。

> [!WARNING]
> 2026-12-22 に追加した人・信号・空・遠景・室内の照明は、ブラウザ版だけを確認しています（晴れ・雨・雪、昼と夜、スマホの疑似表示。GeForce RTX 3080 で 1 フレーム約 2〜6 ms）。Unity 版はエディターでまだ開いていません。人の動きの計算がブラウザ版と一致すること、追加したスクリプトとシェーダーに文法の誤りがないことだけを確かめました。

## 更新履歴

### 2026-12　キャラクターの選択とジャンプ（ブラウザ版）

- **キャラクター**：「アバターで散策」を始める前に、6 人から選んで髪型や服の色を変えられるように。立体で動きを確かめられ、選択は次回も残ります。
- **ジャンプ**：Space・「ジャンプ」ボタン・ゲームパッドの A で跳べるように。壁や天井は抜けず、出られない場所に入ったときは元の場所に戻ります。
- **動き**：歩く・走る・跳ぶ・飛ぶの姿勢を関節ごとに作り直し、なめらかにつながるように。
- **ゲームパッド**：アバターの加速は A から X（または左スティックの押し込み）に変更。

### 2026-12　英語表示（ブラウザ版）

- **言語**：日本語と英語を切り替えられるように。地図・建物・階・操作説明・プレゼンのすべての文字が対象です。
- **マップ**：英語の長い名前が重ならないように位置をずらし、拡大時は折り返して表示。
- **検査**：英語のない文字を `verify.mjs` で一覧に。

### 2026-12　階の選択とマップの拡大（ブラウザ版）

- **階の選択**：本館・Taki Plaza・百年記念館で、画面の下から階を選んで室内を見られるように。
- **マップ**：移動先に合わせて拡大し、まわりの建物の名前を表示。

### 2026-12　人・信号・空と遠景

- **人と信号**：18 人から 95 人に。信号に合わせて正門前の横断歩道を渡り、運動場ではサッカーをします。
- **室内**：灯りの届かない暗い床や天井をなくし、昼も夜も明るく。Taki Plaza・本館・第一食堂・博物館に約 240 人を追加（家具のない部屋には置いていません）。
- **空**：単色の背景を、雲のある空に変更。
- **遠景**：モデルの外側に、実際の地図による街並み、都心の高層ビル、富士山と丹沢を追加。
- **全景**：空と街が入るように、カメラを低くして少し上向きに。

### 2026-12　VRChat チームの高精度モデルへの置き換え

- **マップ**：地形・道路・建物・植栽のすべてを、VRChat チームの高精度モデルに置き換え（[座標系と再現範囲](#座標系と再現範囲)を参照）。画面の構成と操作は以前のままです。
- **建物**：57 棟に名前を対応づけ、マップと景色の中のどちらからでも選べるように変更。
- **画質**：端末の性能に合わせた自動調整を追加。
- **Unity**：新しい形式の読み込み、焼き込みの光を使うシェーダー、キャンパス全体の影を起動時に 1 回だけ描く方式に変更。WebGL で日本語が表示されない問題を、フォントの同梱で解消。
- **なくなった場所**：緑が丘・石川台（`#green` `#midori` `#ishi` `#passage`）と西 8 号館の下の階段（`#stairs`）。

### 2026-12　地形・道路・建物の作り直し（現在のマップでは使っていません）

- **地形**：実測の 5 m メッシュの地面に置き換え（[座標系と再現範囲](#座標系と再現範囲)を参照）。
- **道路・鉄道**：OSM の種別と幅から生成し直し。大井町線の高架区間は橋脚つき、目黒線の地下区間は非表示。
- **建物**：単純な押し出しだった 89 棟を写真を元に作り直し（窓、窓台、階の線、ガラスのカーテンウォール、金属ルーバーなど）。石川台 5 号館と石川台 9 号館を追加。Annex 100/55 を東工大蔵前会館、Annex 76 を事務局 6 号館に名前を変更。坂に面した側には基礎を追加。
- **Unity**：地面の判定を Terrain メッシュへのレイキャストに変更し（階段・テラス・屋上では足元のいちばん高い面）、以前の West terrace による手作業の傾斜を廃止。ランドマークの視点に Layout の各 y を加え、ショートカットの位置を新しい地形に合わせて調整。

<details>
<summary><b>V0.2 の手作業による調整（参考）</b></summary>

> 以下は V0.2 の時期の記録です。「平らな地面」「West terrace」「高低差は目視で推定」といった部分は、2026-12 の実測地形に置き換わっています。

#### 建物の外観

[動画](https://www.youtube.com/watch?v=i4AkMO3SOY8)の百年記念館のアップと校舎の屋上を参考に、金属の半円形の庇、段々のカーテンウォール、パラペット、設備室、一部の太陽光パネルを追加しました。細部の寸法や設備の位置は概略で、元の衝突判定は変えていません。V0.2 のデータを作り直すときは、`prepare.mjs` の後、`verify.mjs` の前に `Tools/legacy/` の `detail.cjs` → `site.cjs` → `west8.cjs` → `relief.cjs` → `districts.cjs` → `facades.cjs` → `entrance.cjs` の順に実行します。同じデータに二度実行しないでください。

#### 2021 年の空撮との照合

00:21 正門の外の道路と横断歩道、01:45 桜並木の夏の樹冠・舗装・中央の誘導帯、02:49 西 1 号館の屋根、03:02 運動場、03:14 北 3 号館の外付けの日よけと鉄道の高架、03:27 北地区の実験棟の屋上。中央の芝生のゆるい斜面は Unity ではメッシュで衝突判定し、ブラウザ版は自由カメラのままです。坂の高さ、橋脚、道幅、路面標示の位置は目視による推定です。

#### 西 8 号館

外観はチームの空撮（約 02:55）を参考にしました。東棟は地上 10 階、西棟は 11 階で、3 階だけでつながっています（[西 8 号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/west/bldg8e_bldg8w/)）。旧 Annex 102 の敷地は渡り廊下にしました。階高・窓割り・設備は近似で、室内はありません。`#west8` で確認できます。

#### 本館と西 8 号館の高低差

本館前と西 8 号館の 3 階を同じ地盤の高さとし、1 階はモデル 2 階分の 8.24 m 下げています。地面の衝突判定は West terrace のメッシュを使用。南側の道路と、東 1・東 2 の道路沿いの輪郭を一部調整しました。地面・階段・通路・セットバックはいずれもモデル上の推定です。`#west8` で上の入口側、`#stairs` で下の階段を確認できます。

#### 大岡山の各地区の歩行景観

動画 397246125-1-208.mp4 の 01:56・03:38・04:46・05:54・10:05・13:01 と、次の大学の資料を参考にしました。

- [大岡山キャンパス](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama)
- [各地区の坂とアクセス](https://www.ssc.titech.ac.jp/amap/home/ookayama/)
- [桜並木とウッドデッキ](https://g-www.jim.titech.ac.jp/public-relations/about/campus-maps/campus-highlights)
- [ELSI 研究棟](https://www.elsi.jp/about_elsi/overview/buildings/)

北地区の低い所は本館より 5.6 m 低く、緑が丘の高い所は北地区より 3.2 m 高くしました（いずれも目視による推定）。追加した外壁・樹木・法面・ストリートファニチャーは概略で、ストリートファニチャーには個別の衝突判定はありません。7 号館の 1 階の開口は既存の道路とつなぐためのものです。西 8 号館の地形はそのまま残しています。`#midori` `#green` `#north` `#slope` `#south` `#ishi` `#passage` で各地区へ移動できます。

#### 西 1 号館・北 1 号館・北 2 号館・南 7 号館・南 8 号館

`#west1` `#north12` `#south78` で確認できます。西 1 号館の 2 階建ての部分と屋上の突き出しは校内の実写（約 02:41）を参考にしました。北地区の 2〜4 階、南地区の 5 階の渡り廊下は外観のみで、中は通れません。寸法と窓割りは推定です。
参考：[西 1 号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/west/bldg1/) · [北 1 号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/north/bldg1/) · [南 7 号館](https://www.ssc.titech.ac.jp/amap/home/ookayama/south/bldg7/)

#### 正門・本館周辺・西 8 号館の東側

写真 IMG_2262〜IMG_2277 を参考に、正門に石畳の広場・誘導ブロック・守衛所を、百年記念館にパネルと手すりを、西 8 号館の東側にガラスのカーテンウォール・正面の階段・脇の下り階段を追加しました。3 階の入口のテラスは道路より高く、細かな高低差と段の寸法は写真からの推定です。`#gate` `#west8` `#lobby` `#side8` `#autumn` `#hall` で確認できます。写真はプロジェクトに含めていません。

#### 本館の西側

国土地理院の[全国最新写真（シームレス）](https://maps.gsi.go.jp/#18/35.60443/139.68378/&base=seamlessphoto)と、[情報理工学院のサイト](https://www.is.c.titech.ac.jp/)、[大学の資料（PDF）](https://www.titech.ac.jp/student-support/pdf/291b645057380abe690f1daee153cdde.pdf)を参考に、写真の屋根から本館の外形を推定しました（実測ではありません）。玄関ホールの中心軸はそのままに、両翼と奥行きを調整しています。西側の通路は古い路面を切り取りましたが、橋の下の高低差はまだ測っていません。`Tools/legacy/entrance.cjs` は `facades.cjs` を実行した後のデータを入力にします。`#corridor` `#westwalk` で確認できます。

</details>

## 出典とライセンス

| 内容 | 出典 |
|---|---|
| キャンパスの 3D モデル・テクスチャ・ライトマップ | VRChat チームの `LectureroomScene`（2026-12-09 版） |
| 建物の名前 | [大岡山キャンパスの案内図](https://www.isct.ac.jp/ja/001/about/campuses-and-offices/ookayama) |
| キャンパスの写真（`Preview/photos/`） | 提供：東京科学大学。学内の Science Tokyo stock から選び、長辺 1920 px に縮小。元のファイル名は `photos.json` |
| 地図データ | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)、ODbL 1.0 |
| 標高データ | [国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html)を加工して作成（周辺の地面と山の稜線） |
| 標高・周辺の建物の高さ（以前のマップ） | [国土地理院 標高タイル](https://maps.gsi.go.jp/development/ichiran.html#dem)、国土交通省 Project PLATEAU 2025 年度 [目黒区](https://www.geospatial.jp/ckan/dataset/plateau-13110-meguro-ku-2025)・[大田区](https://www.geospatial.jp/ckan/dataset/plateau-13111-ota-ku-2025) |
| Unity 版の日本語フォント | [Noto Sans JP](https://fonts.google.com/noto/specimen/Noto+Sans+JP)（SIL Open Font License 1.1） |
| 以前のマップの詳細モデル 6 棟 | チームの `vr-campus/plateau/models` の GLB |
