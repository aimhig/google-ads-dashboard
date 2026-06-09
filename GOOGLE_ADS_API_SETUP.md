# Google Ads API自動取得の設定手順

このダッシュボードは、ブラウザからGoogle Ads APIへ直接アクセスせず、ローカルNodeサーバーがGoogle Ads API RESTを呼び出します。developer token、OAuth client secret、refresh tokenは `.env` またはRender環境変数に保存し、画面側には出しません。

## 必要なもの

1. Google Ads API developer token
   - 基本はMCCで発行します。

2. Google Cloud OAuthクライアント
   - OAuth client ID
   - OAuth client secret

3. OAuth refresh token
   - 対象Google広告アカウントを見られるGoogleアカウントで発行します。

4. Google広告の顧客ID
   - エイムハイ株式会社のMCC ID
   - 取得対象の広告アカウントID
   - IDはハイフンなしの10桁数字で設定します。

## .env 設定例

```env
GOOGLE_ADS_DEVELOPER_TOKEN=
GOOGLE_ADS_CLIENT_ID=
GOOGLE_ADS_CLIENT_SECRET=
GOOGLE_ADS_REFRESH_TOKEN=
GOOGLE_ADS_LOGIN_CUSTOMER_ID=
GOOGLE_ADS_CUSTOMER_IDS=
GOOGLE_ADS_API_VERSION=v24
GOOGLE_ADS_CACHE_TTL_MS=900000
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=
MANUAL_FORM_ADMIN_KEY=
MANUAL_FORM_KEYS=
```

MCCから子アカウントを取得する場合:

```env
GOOGLE_ADS_LOGIN_CUSTOMER_ID=1234567890
GOOGLE_ADS_CUSTOMER_IDS=1112223334,2223334445
```

実CV入力URLを発行する場合:

```env
MANUAL_FORM_KEYS=1112223334:aimhigh-key:エイムハイ株式会社
```

公開URLで運用する場合は `DASHBOARD_PASSWORD` を必ず設定してください。管理ダッシュボードと設定画面はBasic認証で保護され、Google Ads Scriptの送信APIは `GOOGLE_ADS_PUSH_KEY`、実CV入力フォームは `MANUAL_FORM_KEYS` で別管理します。

## 起動

```bash
cd tools/google-ads-dashboard
npm run start
```

ブラウザで `http://localhost:4174` を開きます。

## 取得仕様

- APIバージョンは未指定時 `v24` です。
- レポートは `customers/{CUSTOMER_ID}/googleAds:searchStream` を使います。
- OAuth token取得は `https://oauth2.googleapis.com/token` を使います。
- MCC経由のアクセスでは `login-customer-id` ヘッダーにMCC IDを付けます。
- 取得対象は `GOOGLE_ADS_CUSTOMER_IDS` の指定を優先します。
- 指定がない場合は `customers:listAccessibleCustomers` で取得できるアカウントを試します。

## 取得項目

- 日付
- アカウントID / アカウント名
- キャンペーンID / キャンペーン名 / ステータス
- 広告グループID / 広告グループ名 / ステータス
- 広告ID / 広告名 / 広告タイプ / ステータス
- 広告費
- 表示回数
- クリック数
- Google広告CV
- コンバージョン値
- CTR / CPC / CPM / CVR / CPA / ROAS

## 注意点

- Google広告上のコンバージョンと、現場で確認するLINE登録・電話・メール・フォーム・その他の実CVは別集計です。
- `GOOGLE_ADS_CUSTOMER_IDS` にMCC自体を入れると、レポート取得できない場合があります。基本は子広告アカウントIDを入れてください。
- tokenやsecretはチャット、GitHub、UTAGE側HTMLには貼らず、`.env` またはRender環境変数だけに保存してください。
