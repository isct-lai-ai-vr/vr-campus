# vr-campus

3D スキャンや高精細モデルをもとに再現したキャンパスの建物・部屋を、ブラウザで歩いて見学できる静的サイトです（GitHub Pages で公開）。

現在の展示：
- **コラボルーム（Collaboration Room）** — Unity WebGL
- **つばめテラス（Tsubame Terrace）** — Three.js Web 3D（`titech_tsubame_terrace.blend` + 周辺キャンパス建築群）
- **大岡山図書館（Ookayama Library）** — Three.js Web 3D（`Library_HighQ.unitypackage` より分離）
- **Taki Plaza（Hisao & Hiroko Taki Plaza）** — Three.js Web 3D（`TakiPlaza_HighQ.unitypackage` より分離）
- **西9号館（West 9 Building）** — Three.js Web 3D（`West9_2026-10-28.unitypackage` より構築）

## 構成

```
vr-campus/
├── index.html                  トップページ（建物・部屋の一覧）
├── assets/                     トップページのサムネイル画像
├── campus/                     コラボルーム（Unity WebGL ビルド）
│   ├── index.html
│   └── Build/
├── collaboration-room/         コラボルーム単体版（Unity WebGL ビルド）
├── tsubame-terrace/            つばめテラス＆周辺建築群の Web 3D 展示ページ
│   ├── index.html
│   └── models/tsubame_terrace.json
├── library/                    大岡山図書館の Web 3D 展示ページ
│   ├── index.html
│   ├── models/Library_HighQ.fbx
│   └── textures/
├── taki-plaza/                 Taki Plaza の Web 3D 展示ページ
│   ├── index.html
│   └── models/TakiPlaza_HighQ.fbx
├── west9/                      西9号館の Web 3D 展示ページ
│   ├── index.html
│   ├── models/West9.fbx
│   └── textures/
├── viewer/                     共通 Web 3D ウォークスルービューア（ローカル Three.js 同梱）
├── Library_HighQ.unitypackage  分離済み大岡山図書館 Unity パッケージ
├── TakiPlaza_HighQ.unitypackage 分離済み Taki Plaza Unity パッケージ
└── .nojekyll                   GitHub Pages に Jekyll 処理をさせない
```

## GitHub Pages で公開する

1. このリポジトリを push する。
2. GitHub の **Settings → Pages** で、Source を **Deploy from a branch**、Branch を **main / (root)** にして保存。
3. 数分後に `https://<組織名>.github.io/vr-campus/` で公開されます。

ビルドは gzip 圧縮＋decompression fallback 付き、Web 3D ページもローカル Three.js を同梱しているため、GitHub Pages 上でそのまま動作します。
`index.html` を直接ダブルクリックしてもブラウザの制限で動きません。ローカルで確認するときは何らかの HTTP サーバー経由で開いてください。

## 操作

| 操作 | キー |
|---|---|
| 見回す | マウス（画面をクリックして開始、Esc で解除） |
| 移動 / 走る / ジャンプ | WASD・矢印 / Shift / Space |
| 照明 ON/OFF（コラボルーム） | スイッチ（配電盤の扉）を狙ってクリック |
| 椅子（コラボルーム） | 歩いて押しのける。C で元の位置に戻す |
| 飛行モード | F（Q/E で下降/上昇） |
| リスポーン | R |
| 3D スキャンと比較（コラボルーム） | G |
| 操作説明の表示切替 | H |
| 建物の切替 | 画面左下のボタン |

## Web 版の更新（Unity WebGL 側）

`campus/` および `collaboration-room/` は Unity プロジェクト（このリポジトリには含めていません）からビルドした結果です。
更新するときは Unity 6000.6.11f1 で WebGL ビルドし、出力の `index.html` と `Build/` を上書きしてください。

```powershell
& "<Unity のパス>\Unity.exe" -batchmode -quit -projectPath "<Unity プロジェクト>" -buildTarget WebGL `
  -executeMethod CollabRoom.EditorTools.WebBuild.BuildWebGL -siteDir "<このリポジトリ>\collaboration-room"
```
