# UTAGE設置手順

このフォルダは、今回作成したGoogle広告ダッシュボードをUTAGE側で管理しやすくするためのページ一式です。

## ファイル構成

- `index.html`: UTAGE管理ポータル
- `01_Google広告ダッシュボード.html`: 管理者用ダッシュボード埋め込み
- `02_Google広告用ダッシュボード.html`: Google Ads API集計確認ページ
- `03_実CV入力URL一覧.html`: 担当者へ送る入力URL一覧
- `04_LINE登録管理ページ.html`: LINE登録/問い合わせ入力管理ページ
- `utage-config.js`: サーバーURLとアカウント別入力キーの一元管理
- `utage-common.css`: 共通デザイン
- `utage-pages.js`: カードとリンクを自動生成する共通処理

## UTAGEで作るページ

UTAGEでは以下を別々のページとして作成してください。

1. `UTAGE管理ポータル`
2. `Google広告ダッシュボード`
3. `Google広告用ダッシュボード`
4. `実CV入力URL一覧`
5. `LINE登録管理ページ`

## 設置の考え方

UTAGEページには、各HTMLの内容をカスタムHTMLとして貼り込むか、サーバー上にこのフォルダをアップロードしてリンクしてください。

サーバー公開後は `utage-config.js` の下記だけ変更します。

```js
window.GOOGLE_ADS_DASHBOARD_BASE_URL = "https://公開したドメイン";
```

## 担当者に送るURL

`03_実CV入力URL一覧.html` または `04_LINE登録管理ページ.html` を開き、該当アカウントのカードからURLを開いて担当者へ共有します。

担当者が入力できる項目は以下です。

- LINE登録
- 電話
- メール
- お問い合わせフォーム
- その他

## 注意点

- Google Ads APIのdeveloper token、OAuth client secret、refresh tokenはUTAGE側に貼らないでください。トークン類はサーバーの `.env` のみに置きます。
- `utage-config.js` にある入力キーは、担当者用の共有URLキーです。Google Ads APIトークンではありません。
- 未設定アカウントは、Google広告の顧客IDと共有キーが決まった後に `utage-config.js` へ追記します。
