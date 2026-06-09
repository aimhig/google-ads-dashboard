# Render公開手順

Google広告ダッシュボードを無料枠のRenderへ公開する手順です。Google Ads APIの秘密情報はHTMLやGitHubへ入れず、Renderの環境変数だけに保存します。

## 1. 事前に入れる環境変数

RenderのWeb Serviceで以下を設定します。

```env
DASHBOARD_USERNAME=admin
DASHBOARD_PASSWORD=任意の強いパスワード
GOOGLE_ADS_DEVELOPER_TOKEN=
GOOGLE_ADS_CLIENT_ID=
GOOGLE_ADS_CLIENT_SECRET=
GOOGLE_ADS_REFRESH_TOKEN=
GOOGLE_ADS_LOGIN_CUSTOMER_ID=エイムハイのMCC顧客ID
GOOGLE_ADS_CUSTOMER_IDS=
GOOGLE_ADS_API_VERSION=v24
GOOGLE_ADS_CACHE_TTL_MS=900000
GOOGLE_ADS_PUSH_KEY=
PUBLIC_BASE_URL=https://発行されたRenderのURL
MANUAL_FORM_ADMIN_KEY=
MANUAL_FORM_KEYS=
```

`GOOGLE_ADS_CUSTOMER_IDS` は空でも動きます。特定アカウントだけ見たい場合は、ハイフンなしのGoogle広告顧客IDをカンマ区切りで指定します。

## 2. Renderで作成するサービス

`render.yaml` を使う場合は Blueprint として作成します。Renderは通常リポジトリ直下の `render.yaml` を見に行くため、このファイルをリポジトリ直下に置いていない場合は、Blueprint Pathに `tools/google-ads-dashboard/render.yaml` を指定します。

手動でWeb Serviceを作る場合は以下です。

- Runtime: Node
- Build Command: `npm install && npm run build`
- Start Command: `npm run start`
- Plan: Free

リポジトリ全体をRenderへ接続する場合は、Root Directoryに `tools/google-ads-dashboard` を指定します。このフォルダだけを単独リポジトリにする場合は、Root Directoryは空で大丈夫です。

公開後、Renderが発行したURLを `PUBLIC_BASE_URL` に入れて、サービスを再起動します。

## 3. Google OAuthの戻り先

公開URLが決まったら、Google CloudのOAuthクライアントへ以下のリダイレクトURIを追加します。

```txt
https://発行されたRenderのURL/oauth/callback
```

ローカルでも認証する場合は、以下も残しておきます。

```txt
http://127.0.0.1:4174/oauth/callback
```

## 4. Google Ads Script連携

公開URLで `/setup.html` を開き、Google Ads Script用の送信先を確認します。`PUBLIC_BASE_URL` が正しく入っていれば、送信先は以下の形式になります。

```txt
https://発行されたRenderのURL/api/google-ads/push?key=送信キー
```

Google Ads Scriptから送るAPIは `GOOGLE_ADS_PUSH_KEY` で守ります。ダッシュボード本体は `DASHBOARD_USERNAME` と `DASHBOARD_PASSWORD` で守ります。

## 5. 注意点

- `.env` はGitHubへ入れません。
- Render無料枠はアクセスがないとスリープします。開く直後だけ起動に時間がかかることがあります。
- `data/manual-cv.json` やキャッシュはRender無料枠では永続保存向きではありません。長期運用で実CV入力を確実に残す場合は、Render Diskや外部DBへ移すのが安全です。
- パスワードを忘れた場合は、RenderのEnvironment Variablesで `DASHBOARD_PASSWORD` を変更して再起動します。
