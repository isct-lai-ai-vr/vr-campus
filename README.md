# vr-campus

3D スキャンをもとに再現したキャンパスの部屋を、ブラウザで歩いて見学できる静的サイトです（GitHub Pages で公開）。
現在の部屋：**コラボルーム（Collaboration Room）**。

## 構成

```
vr-campus/
├── index.html            トップページ（部屋の一覧）
├── assets/               トップページの画像
├── collaboration-room/   コラボルームの Web 版（Unity WebGL ビルド）
│   ├── index.html
│   └── Build/
└── .nojekyll             GitHub Pages に Jekyll 処理をさせない
```

## GitHub Pages で公開する

1. このリポジトリを push する。
2. GitHub の **Settings → Pages** で、Source を **Deploy from a branch**、Branch を **main / (root)** にして保存。
3. 数分後に `https://<組織名>.github.io/vr-campus/` で公開されます。コラボルームは `…/vr-campus/collaboration-room/`。

ビルドは gzip 圧縮＋decompression fallback 付きなので、GitHub Pages のように `Content-Encoding` を付けないサーバーでもそのまま動きます。
`index.html` を直接ダブルクリックしても Web 版は動きません（ブラウザの制限）。ローカルで確認するときは何らかの HTTP サーバー経由で開いてください。

## コラボルームの操作

| 操作 | キー |
|---|---|
| 見回す | マウス（画面をクリックして開始、Esc で解除） |
| 移動 / 走る / ジャンプ | WASD・矢印 / Shift / Space |
| 照明 ON/OFF | スイッチ（配電盤の扉）を狙ってクリック |
| 椅子 | 歩いて押しのける。C で元の位置に戻す |
| 飛行モード | F（Q/E で下降/上昇） |
| リスポーン | R |
| 3D スキャンと比較 | G |
| 操作説明の表示切替 | H |

## Web 版の更新

`collaboration-room/` は Unity プロジェクト（このリポジトリには含めていません）からビルドした結果です。
更新するときは Unity 6000.6.11f1 で WebGL ビルドし、出力の `index.html` と `Build/` を `collaboration-room/` に上書きしてください。
プロジェクトの WebGL ビルドは出力先を直接指定できます：

```powershell
& "<Unity のパス>\Unity.exe" -batchmode -quit -projectPath "<Unity プロジェクト>" -buildTarget WebGL `
  -executeMethod CollabRoom.EditorTools.WebBuild.BuildWebGL -siteDir "<このリポジトリ>\collaboration-room"
```
