# vr-campus

3D スキャンをもとに再現したキャンパスの部屋を、ブラウザで歩いて見学できる静的サイトです（GitHub Pages で公開）。
現在の部屋：**コラボルーム（Collaboration Room）**。

## 構成

```
vr-campus/
├── index.html               トップページ（部屋の一覧）
├── assets/                  トップページの画像
├── collaboration-room/      コラボルームの Web 版（Unity WebGL ビルド。これがそのまま公開される）
│   ├── index.html
│   └── Build/
├── unity/CollaborationRoom/ コラボルームの Unity プロジェクト（ソース）
├── tools/serve.bat          ローカルでサイト全体をプレビュー
├── .nojekyll                GitHub Pages に Jekyll 処理をさせない
└── .gitignore               Unity の Library などを除外
```

## ローカルで見る

`tools/serve.bat` をダブルクリック → ブラウザで <http://localhost:8080/> が開きます。
（`index.html` を直接ダブルクリックしても Web 版は動きません。必ずサーバー経由で開いてください。）

## GitHub Pages で公開する

1. このリポジトリを push する。
2. GitHub の **Settings → Pages** で、Source を **Deploy from a branch**、Branch を **main / (root)** にして保存。
3. 数分後に `https://<組織名>.github.io/vr-campus/` で公開されます。コラボルームは `…/vr-campus/collaboration-room/`。

ビルドは gzip 圧縮＋decompression fallback 付きなので、GitHub Pages のように `Content-Encoding` を付けないサーバーでもそのまま動きます。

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

## Unity プロジェクトを編集・再ビルドする

- Unity **6000.6.11f1**（URP）。Unity Hub の **Add → Add project from disk** で `unity/CollaborationRoom` を開きます。
- ⚠️ **Box などの同期フォルダの中で開かないでください。** Unity が `Library/` に数 GB のキャッシュを作り、同期が止まらなくなります。GitHub からローカル（例：`D:\UnityProjects`）に clone して開くのがおすすめです。
- 部屋の生成・ライトのベイク：メニュー **Collab Room → Rebuilt → All**（約 1 分）。
- Web 版のビルド：メニュー **Collab Room → Build Web (WebGL)**。
  プロジェクトがこのリポジトリの `unity/CollaborationRoom` にある場合、ビルド結果は自動で `collaboration-room/` にコピーされます。
  別の場所で開いている場合は、バッチモードで出力先を指定できます：

  ```powershell
  & "<Unity のパス>\Unity.exe" -batchmode -quit -projectPath "<プロジェクト>" -buildTarget WebGL `
    -executeMethod CollabRoom.EditorTools.WebBuild.BuildWebGL -siteDir "<このリポジトリ>\collaboration-room"
  ```

詳しくは `unity/CollaborationRoom/README.md` を参照してください。
