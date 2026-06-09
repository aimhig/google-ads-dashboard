"use strict";

// サーバー公開後は、ここを本番ドメインに変更してください。
// 例: https://google-ads-dashboard.example.com
window.GOOGLE_ADS_DASHBOARD_BASE_URL = "http://127.0.0.1:4174";

window.GOOGLE_ADS_DASHBOARD_ACCOUNTS = [
  {
    name: "エイムハイ株式会社",
    accountId: "1112223334",
    key: "aimhigh-form-key",
    owner: "管理者/担当者",
  },
  {
    name: "株式会社雅",
    accountId: "2223334445",
    key: "miyabi-form-key",
    owner: "管理者/担当者",
  },
  {
    name: "追加アカウント",
    accountId: "未設定",
    key: "未発行",
    owner: "追加予定",
    pending: true,
  },
];
