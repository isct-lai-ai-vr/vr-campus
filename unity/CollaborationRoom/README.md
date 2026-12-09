# CollaborationRoom（Unity プロジェクト）

研究室のコラボルームを Scaniverse の 3D スキャンから実寸で測り、クリーンな 3D モデルとして再構築した Unity プロジェクトです。

- Unity **6000.6.11f1** / URP 17.6 / 旧 Input Manager
- ⚠️ Box などの同期フォルダの中で開かないこと（`Library/` が数 GB になる）。ローカルに clone して開いてください。

## シーン

| シーン | 内容 |
|---|---|
| `Assets/CollabRoom/Scenes/CollaborationRoom_Rebuilt.unity` | **再構築版**（Web 版で使うシーン） |
| `Assets/CollabRoom/Scenes/CollaborationRoom.unity` | スキャンメッシュをそのまま歩けるプロトタイプ |

## 主なフォルダ

| パス | 内容 |
|---|---|
| `ScanData/` | 元の 3D スキャン（`room.glb` = 2025-10、`colaborate_room.glb` = 2025-11）。Assets の外に置き、生成ツールだけが読む |
| `Assets/CollabRoom/Editor/Rebuild/` | 部屋の生成ツール：`RoomRebuilder`（壁・窓・家具・照明・ベイク・プレビュー）、`MeshKit`（形状）、`MatKit`（手続き的テクスチャと URP マテリアル）、`FurnitureKit`（椅子・机・TV など） |
| `Assets/CollabRoom/Editor/CollabRoomBuilder.cs` | スキャン GLB の読み込みとプロトタイプシーンの生成 |
| `Assets/CollabRoom/Editor/WebBuild.cs` | WebGL ビルド |
| `Assets/CollabRoom/Scripts/` | 実行時スクリプト：一人称移動、照明スイッチ（2 種類のベイク結果を切り替え）、椅子を押しのける処理、HUD など |
| `Assets/CollabRoom/Rebuilt/` | 生成されたメッシュ・テクスチャ・マテリアル・プレハブ・照明データ（再生成可能） |
| `Assets/WebGLTemplates/CollabRoom/` | Web 版のページ（全画面キャンバス＋スタート画面） |
| `Assets/Settings/` | URP 設定 |
| `Tools/serve.bat` | ビルド結果をローカルで確認する簡易サーバー |

## 再生成・ビルド（メニュー **Collab Room**）

| メニュー | 内容 |
|---|---|
| Rebuilt → All | 再構築シーンの生成 → 照明 2 種類（ON/OFF）のベイク → プレビュー画像（約 1 分） |
| Rebuilt → Check Walkways | 椅子の後ろの通路をプレイヤーが通れるか検査 |
| Build Web (WebGL) | Web 版をビルド。このプロジェクトがリポジトリの `unity/CollaborationRoom` にあれば `../../collaboration-room/` にも自動コピー |
| Rebuild Scene From Scans | スキャン版プロトタイプシーンの再生成 |

寸法は Scan A（`room.glb`）を床・壁に合わせた座標系で測ったものです（室内 5.20 × 8.23 m、天井 2.78 m）。値は `RoomRebuilder.cs` の先頭にまとまっています。
