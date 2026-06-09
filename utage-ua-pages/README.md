# UTAGE UAページ一式

今回のGoogle広告ダッシュボードをUTAGE側で扱うためのページフォルダです。

## 最初に開くファイル

`index.html` を開くと、以下をカード型で管理できます。

- Google広告ダッシュボード
- Google広告用ダッシュボード
- 実CV入力URL一覧
- LINE登録管理ページ

すべてを1ページで管理したい場合は `99_一括管理ページ.html` を使います。

## サーバー公開後に変更する場所

`utage-config.js` のこの1行だけを変更します。

```js
window.GOOGLE_ADS_DASHBOARD_BASE_URL = "https://公開したURL";
```

## アカウント追加時

`utage-config.js` の `GOOGLE_ADS_DASHBOARD_ACCOUNTS` に、Google広告の顧客IDと共有キーを追加します。

```js
{
  name: "アカウント名",
  accountId: "1112223334",
  key: "共有キー",
  owner: "担当者名",
}
```

Google Ads APIのトークンはこのフォルダには入れません。トークンはサーバー側 `.env` のみに保存します。
