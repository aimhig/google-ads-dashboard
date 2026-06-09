"use strict";

(function () {
  const baseUrl = trimTrailingSlash(window.GOOGLE_ADS_DASHBOARD_BASE_URL || "http://127.0.0.1:4174");
  const accounts = Array.isArray(window.GOOGLE_ADS_DASHBOARD_ACCOUNTS) ? window.GOOGLE_ADS_DASHBOARD_ACCOUNTS : [];

  function trimTrailingSlash(value) {
    return String(value || "").replace(/\/+$/, "");
  }

  function dashboardUrl() {
    return `${baseUrl}/`;
  }

  function submitUrl(account) {
    if (!account || account.pending || !account.accountId || !account.key || account.key === "未発行") return "";
    const params = new URLSearchParams({
      account: account.accountId,
      key: account.key,
    });
    return `${baseUrl}/submit.html?${params.toString()}`;
  }

  function createCard({ kicker, title, copy, href, action = "開く", disabled = false, secondary = false }) {
    const card = document.createElement(disabled ? "div" : "a");
    card.className = "square-card";
    if (!disabled) {
      card.href = href;
      card.target = "_blank";
      card.rel = "noopener";
    }
    card.innerHTML = `
      <div>
        <div class="card-kicker">${escapeHtml(kicker || "")}</div>
        <div class="card-title">${escapeHtml(title || "")}</div>
        <p class="card-copy">${escapeHtml(copy || "")}</p>
      </div>
      <span class="card-action${secondary ? " secondary" : ""}${disabled ? " disabled" : ""}">${escapeHtml(disabled ? "未設定" : action)}</span>
    `;
    return card;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function renderPortal() {
    const root = document.querySelector("[data-portal-cards]");
    if (!root) return;
    const cards = [
      {
        kicker: "管理者用",
        title: "Google広告ダッシュボード",
        copy: "全アカウントの広告費、Google広告CV、実CV、CPA、ROASを確認します。",
        href: dashboardUrl(),
        action: "管理画面を開く",
        secondary: true,
      },
      {
        kicker: "Google Ads API",
        title: "Google広告用ダッシュボード",
        copy: "Google Ads API取得データを中心に確認するページです。表示元は同じ管理画面です。",
        href: dashboardUrl(),
        action: "Google広告集計を開く",
      },
      {
        kicker: "担当者用",
        title: "実CV入力URL一覧",
        copy: "各広告担当者へ送る入力専用URLをアカウント別に管理します。",
        href: "./03_実CV入力URL一覧.html",
        action: "URL一覧を見る",
      },
      {
        kicker: "LINE/問い合わせ",
        title: "LINE登録管理ページ",
        copy: "LINE登録、電話、メール、フォーム、その他の実数入力をまとめます。",
        href: "./04_LINE登録管理ページ.html",
        action: "入力管理を見る",
      },
    ];
    root.replaceChildren(...cards.map(createCard));
  }

  function renderAccountCards() {
    const root = document.querySelector("[data-account-cards]");
    if (!root) return;
    const cards = accounts.map((account) => {
      const url = submitUrl(account);
      return createCard({
        kicker: account.pending ? "追加予定" : account.accountId,
        title: account.name,
        copy: account.pending
          ? "Google広告アカウントIDが確認できたら、設定ファイルにIDとキーを追記します。"
          : `${account.owner || "担当者"}向けの実CV入力フォームです。`,
        href: url,
        action: "入力URLを開く",
        disabled: !url,
      });
    });
    root.replaceChildren(...cards);
  }

  function renderLineCards() {
    const root = document.querySelector("[data-line-cards]");
    if (!root) return;
    const cards = accounts.map((account) => {
      const url = submitUrl(account);
      return createCard({
        kicker: account.pending ? "未連携" : "LINE登録/実CV",
        title: account.name,
        copy: account.pending
          ? "広告アカウント連携後に入力URLを発行します。"
          : "LINE登録、電話、メール、フォーム、その他を日付・キャンペーン別に入力します。",
        href: url,
        action: "入力フォームへ",
        disabled: !url,
      });
    });
    root.replaceChildren(...cards);
  }

  function setFrames() {
    document.querySelectorAll("[data-dashboard-frame]").forEach((frame) => {
      frame.src = dashboardUrl();
    });
    document.querySelectorAll("[data-dashboard-link]").forEach((link) => {
      link.href = dashboardUrl();
    });
  }

  function setUrlFields() {
    document.querySelectorAll("[data-base-url]").forEach((element) => {
      element.value = baseUrl;
    });
    document.querySelectorAll("[data-dashboard-url]").forEach((element) => {
      element.value = dashboardUrl();
    });
  }

  function setupCopyButtons() {
    document.querySelectorAll("[data-copy-target]").forEach((button) => {
      button.addEventListener("click", async () => {
        const target = document.querySelector(button.getAttribute("data-copy-target"));
        const value = target?.value || target?.textContent || "";
        if (!value) return;
        try {
          await navigator.clipboard.writeText(value);
          button.textContent = "コピー済み";
          setTimeout(() => {
            button.textContent = "コピー";
          }, 1400);
        } catch {
          window.prompt("コピーしてください", value);
        }
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderPortal();
    renderAccountCards();
    renderLineCards();
    setFrames();
    setUrlFields();
    setupCopyButtons();
  });
})();
