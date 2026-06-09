# Google広告ダッシュボード

Google Ads APIから広告実績を自動取得し、広告費、表示回数、クリック、Google広告CV、CPA、ROAS、実CVを確認するための単体ダッシュボードです。

API設定がない場合でも、直近30日分のサンプルデータで画面確認できます。実CV入力フォームは、管理者用ダッシュボードとは別URLで担当者へ共有できます。

## 起動方法

```bash
cd tools/google-ads-dashboard
npm run start
```

ブラウザで `http://localhost:4174` を開きます。

`index.html` を `file://` で直接開くと、Google Ads APIへ接続できません。必ず `npm run start` でNodeサーバーを起動し、`http://127.0.0.1:4174/` または公開URLから開いてください。

## 公開時のログイン保護

公開URLで使う場合は、Renderなどのサーバー環境変数に以下を設定します。

```env
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=任意の強いパスワード
```

`DASHBOARD_PASSWORD` が空のローカル環境ではログインなしで開けます。値を設定した本番環境では、管理ダッシュボード、設定画面、Google Ads API取得画面がBasic認証で保護されます。

Google Ads Scriptの送信先 `/api/google-ads/push` は `GOOGLE_ADS_PUSH_KEY`、実CV入力フォームは `MANUAL_FORM_KEYS` の共有キーで別途保護します。

Renderへ公開する手順は [RENDER_DEPLOY.md](./RENDER_DEPLOY.md) を確認してください。

## Google Ads API設定

`.env.example` を `.env` にコピーして、必要項目を設定します。

```bash
cd tools/google-ads-dashboard
cp .env.example .env
```

必須:

- `GOOGLE_ADS_DEVELOPER_TOKEN`
- `GOOGLE_ADS_CLIENT_ID`
- `GOOGLE_ADS_CLIENT_SECRET`
- `GOOGLE_ADS_REFRESH_TOKEN`

推奨:

- `GOOGLE_ADS_LOGIN_CUSTOMER_ID`: エイムハイ株式会社のMCCから対象アカウントを見る場合に設定
- `GOOGLE_ADS_CUSTOMER_IDS`: 取得したいGoogle広告アカウントIDをカンマ区切りで指定
- `GOOGLE_ADS_API_VERSION`: 未設定時は `v24`
- `GOOGLE_ADS_CACHE_TTL_MS`: 未設定時は15分

顧客IDはハイフンなしの数字で入れます。

```env
GOOGLE_ADS_LOGIN_CUSTOMER_ID=1234567890
GOOGLE_ADS_CUSTOMER_IDS=1112223334,2223334445
```

## 取得仕様

- サーバー側でOAuth refresh tokenからaccess tokenを発行します。
- ブラウザ側にはdeveloper tokenやOAuth情報を出しません。
- `GOOGLE_ADS_CUSTOMER_IDS` がある場合は、そのアカウントだけ取得します。
- 未指定の場合は `customers:listAccessibleCustomers` で見えるアカウントを取得し、取得できる範囲で表示します。
- 取得粒度は `segments.date` × キャンペーン × 広告グループ × 広告です。
- Google Ads APIの `metrics.cost_micros` は `cost_micros / 1,000,000` で通常通貨単位に変換します。

## 実CV入力フォーム

入力できる項目:

- LINE登録
- 電話
- メール
- お問い合わせフォーム
- その他
- メモ

`.env` の `MANUAL_FORM_KEYS` に `Google広告顧客ID:共有キー:表示名` を設定すると、そのキー付きURLでは該当アカウントのキャンペーンだけが表示されます。

```env
MANUAL_FORM_KEYS=1112223334:client-a-key:エイムハイ株式会社,2223334445:client-b-key:株式会社雅
```

URL形式:

```txt
http://127.0.0.1:4174/submit.html?account=1112223334&key=client-a-key
```

送信された実CVは `data/manual-cv.json` に保存され、管理者用ダッシュボードの `実CV`、`総CV`、`実CPA` に反映されます。

## チェック

```bash
cd tools/google-ads-dashboard
npm run build
```

## CSV列名

日本語と英語の代表的な列名に対応しています。

- 日付: `date`, `Date`, `日付`, `配信日`, `day`
- アカウント名: `account_name`, `Account name`, `広告アカウント名`
- キャンペーン名: `campaign_name`, `Campaign name`, `キャンペーン名`
- 広告グループ名: `ad_group_name`, `Ad group name`, `広告グループ名`
- 広告名/広告タイプ: `ad_name`, `Ad name`, `ad_type`, `Ad type`
- 広告費: `cost`, `Cost`, `spend`, `広告費`
- 表示回数: `impressions`, `Impressions`, `インプレッション`
- クリック数: `clicks`, `Clicks`, `クリック数`
- CV数: `conversions`, `Conversions`, `CV`, `コンバージョン`
- コンバージョン値: `conversion_value`, `Purchase conversion value`, `コンバージョン値`
- ステータス: `status`, `Status`, `ステータス`
