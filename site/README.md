# SHIROK TECH LAB 開発版

Astro でトップページと公開年別の一覧を静的に生成します。開発ブランチは redesign-v2 です。ルートの既存サイト、CNAME、Pages 設定は変更しません。

## 動かし方

Node.js 24 と npm を用意し、リポジトリのルートから実行します。

```sh
cd site
npm ci
npm test
npm run build
```

dist/index.html はブラウザで直接確認できます。art フォルダーと archive フォルダーも同じ階層に置きます。開発中は npm run dev を使います。ビルド時に ../preview/index.html の承認済みの通常版と月替わりのイラストを抽出します。月は日本時間で判定し、手動選択はページを読み直すと解除されます。

## 記事を更新する

- npm run sync で Qiita の公開記事を 100 件ずつ取得し、data/qiita.json を更新します。認証情報は不要です。npm run refresh で取得からビルドまで実行できます。
- 公開記事の ID、タイトル、タグ、作成日時、更新日時だけを保存します。総数不一致や重複、取得失敗時は異常終了します。検証後のスナップショットを使う npm run build は Qiita に接続しません。
- キーワード検索はタイトル、タグ、分類、カード見出しを対象にします。本文の全文検索や OCI のベクトル索引更新は含みません。「AIに質問」のみ従来の OCI API を呼び出し、開発元のオリジンによっては接続できません。
- src/featured.json に記事 ID ごとのカード見出しや動画 ID、src/components/Series.astro に連載順を定義します。新規記事には src/catalog.mjs が分類と表紙を割り当てます。動画は手動の対応表を使います。

## 自動ビルド

.github/workflows/tech-lab.yml は開発ブランチの site、原画を含む preview/index.html、ワークフローの変更で起動します。Chromium で 1440px と 390px の両方を検査します。すべて成功した場合だけ検証済みデータと preview/astro の静的プレビューを開発ブランチに保存します。Actions の shirok-tech-lab 成果物は 14 日間ダウンロードできます。

スケジュールは日本時間 03:17、09:17、15:17、21:17 です。GitHub の仕様上、既定ブランチにワークフローが入るまで定期実行は開始しません。定期実行は成果物の生成までです。本番への自動配信や Pages の設定変更は行いません。
