"use strict";

const elements = {};

document.addEventListener("DOMContentLoaded", () => {
  [
    "setupStatus",
    "developerToken",
    "clientId",
    "clientSecret",
    "loginCustomerId",
    "customerIds",
    "apiVersion",
    "publicBaseUrl",
    "savePublicUrlBtn",
    "refreshScriptBtn",
    "pushEndpoint",
    "copyPushEndpointBtn",
    "scriptWarning",
    "scriptCode",
    "copyScriptBtn",
    "scriptReceivedStatus",
    "saveSettingsBtn",
    "refreshStatusBtn",
    "redirectUri",
    "copyRedirectBtn",
    "oauthBtn",
    "testConnectionBtn",
    "testResult",
    "statusGrid",
  ].forEach((id) => {
    elements[id] = document.getElementById(id);
  });

  elements.saveSettingsBtn.addEventListener("click", saveSettings);
  elements.savePublicUrlBtn.addEventListener("click", saveSettings);
  elements.refreshScriptBtn.addEventListener("click", loadScript);
  elements.refreshStatusBtn.addEventListener("click", loadStatus);
  elements.copyRedirectBtn.addEventListener("click", copyRedirectUri);
  elements.copyPushEndpointBtn.addEventListener("click", () => copyElementText(elements.pushEndpoint, elements.copyPushEndpointBtn));
  elements.copyScriptBtn.addEventListener("click", () => copyElementText(elements.scriptCode, elements.copyScriptBtn, "スクリプト全文をコピー"));
  elements.oauthBtn.addEventListener("click", startOauth);
  elements.testConnectionBtn.addEventListener("click", testConnection);

  loadStatus();
  loadScript();
});

async function loadStatus() {
  try {
    const response = await fetch("./api/setup/status");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "設定状態を取得できませんでした");
    elements.redirectUri.value = payload.redirectUri || "";
    elements.apiVersion.value = payload.apiVersion || "v24";
    elements.publicBaseUrl.value = payload.masked?.PUBLIC_BASE_URL || elements.publicBaseUrl.value || "";
    renderStatus(payload);
    elements.setupStatus.textContent = payload.missing?.length
      ? `API未設定: ${payload.missing.join(", ")}`
      : "Google Ads API設定は揃っています";
  } catch (error) {
    elements.setupStatus.textContent = error.message;
  }
}

async function loadScript() {
  elements.refreshScriptBtn.disabled = true;
  try {
    const response = await fetch("./api/setup/script");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "スクリプトを作成できませんでした");
    elements.pushEndpoint.value = payload.endpoint || "";
    elements.scriptCode.value = payload.script || "";
    elements.publicBaseUrl.value = payload.publicBaseUrl || elements.publicBaseUrl.value || "";
    renderScriptWarning(payload);
    renderReceivedStatus(payload.received);
    loadStatus();
  } catch (error) {
    elements.scriptReceivedStatus.innerHTML = `<div class="setup-error">${escapeHtml(error.message)}</div>`;
  } finally {
    elements.refreshScriptBtn.disabled = false;
  }
}

async function saveSettings() {
  elements.saveSettingsBtn.disabled = true;
  elements.savePublicUrlBtn.disabled = true;
  elements.setupStatus.textContent = "保存中...";
  try {
    const body = {
      GOOGLE_ADS_DEVELOPER_TOKEN: elements.developerToken.value,
      GOOGLE_ADS_CLIENT_ID: elements.clientId.value,
      GOOGLE_ADS_CLIENT_SECRET: elements.clientSecret.value,
      GOOGLE_ADS_LOGIN_CUSTOMER_ID: elements.loginCustomerId.value,
      GOOGLE_ADS_CUSTOMER_IDS: elements.customerIds.value,
      GOOGLE_ADS_API_VERSION: elements.apiVersion.value || "v24",
      PUBLIC_BASE_URL: elements.publicBaseUrl.value,
    };
    const response = await fetch("./api/setup/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "保存できませんでした");
    clearSecretInputs();
    renderStatus(payload.status);
    elements.setupStatus.textContent = payload.message || "保存しました";
    await loadScript();
  } catch (error) {
    elements.setupStatus.textContent = error.message;
  } finally {
    elements.saveSettingsBtn.disabled = false;
    elements.savePublicUrlBtn.disabled = false;
  }
}

async function startOauth() {
  elements.oauthBtn.disabled = true;
  elements.setupStatus.textContent = "Google認証URLを作成中...";
  try {
    const response = await fetch("./api/setup/oauth-url");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "認証URLを作成できませんでした");
    window.location.href = payload.url;
  } catch (error) {
    elements.setupStatus.textContent = error.message;
    elements.oauthBtn.disabled = false;
  }
}

async function testConnection() {
  elements.testConnectionBtn.disabled = true;
  elements.testResult.innerHTML = `<div class="setup-loading">接続確認中...</div>`;
  try {
    const response = await fetch("./api/setup/test");
    const payload = await response.json();
    if (!response.ok || !payload.ok) throw new Error(payload.message || "接続テストに失敗しました");
    elements.testResult.innerHTML = `
      <div class="setup-success">${escapeHtml(payload.message)}</div>
      <div class="setup-account-list">
        ${(payload.accounts || []).map((account) => `
          <article>
            <strong>${escapeHtml(account.name || account.id)}</strong>
            <span>${escapeHtml(account.maskedId || account.id)} / ${escapeHtml(account.status || "-")}</span>
          </article>
        `).join("")}
      </div>
    `;
  } catch (error) {
    elements.testResult.innerHTML = `<div class="setup-error">${escapeHtml(error.message)}</div>`;
  } finally {
    elements.testConnectionBtn.disabled = false;
    loadStatus();
  }
}

async function copyRedirectUri() {
  await copyElementText(elements.redirectUri, elements.copyRedirectBtn);
}

async function copyElementText(source, button, defaultLabel = "コピー") {
  const value = source.value || source.textContent || "";
  if (!value) return;
  try {
    await navigator.clipboard.writeText(value);
    button.textContent = "コピー済み";
    setTimeout(() => {
      button.textContent = defaultLabel;
    }, 1300);
  } catch {
    window.prompt("コピーしてください", value);
  }
}

function renderScriptWarning(payload) {
  if (!payload.requiresPublicUrl) {
    elements.scriptWarning.hidden = true;
    elements.scriptWarning.textContent = "";
    return;
  }
  elements.scriptWarning.hidden = false;
  elements.scriptWarning.textContent = payload.note || "Google広告スクリプトから送信するには公開URLが必要です。";
}

function renderReceivedStatus(received) {
  if (!received?.exists) {
    elements.scriptReceivedStatus.innerHTML = `<div class="setup-loading">まだGoogle広告スクリプトからデータを受信していません。</div>`;
    return;
  }
  const range = received.range ? `${received.range.since} - ${received.range.until}` : "-";
  elements.scriptReceivedStatus.innerHTML = `
    <div class="setup-success">受信済み: ${escapeHtml(String(received.rows || 0))}行 / ${escapeHtml(String(received.accounts || 0))}アカウント / ${escapeHtml(range)}</div>
  `;
}

function renderStatus(payload) {
  const labels = {
    GOOGLE_ADS_DEVELOPER_TOKEN: "Developer token",
    GOOGLE_ADS_CLIENT_ID: "OAuth client ID",
    GOOGLE_ADS_CLIENT_SECRET: "OAuth client secret",
    GOOGLE_ADS_REFRESH_TOKEN: "Refresh token",
    GOOGLE_ADS_LOGIN_CUSTOMER_ID: "エイムハイ MCC顧客ID",
    GOOGLE_ADS_CUSTOMER_IDS: "取得対象アカウントID",
    GOOGLE_ADS_PUSH_KEY: "スクリプト送信キー",
    PUBLIC_BASE_URL: "公開URL",
  };
  elements.statusGrid.innerHTML = Object.entries(labels)
    .map(([key, label]) => {
      const ok = Boolean(payload.fields?.[key]);
      return `
        <article class="${ok ? "is-set" : ""}">
          <span>${escapeHtml(label)}</span>
          <strong>${ok ? "設定済み" : "未設定"}</strong>
        </article>
      `;
    })
    .join("");
}

function clearSecretInputs() {
  ["developerToken", "clientId", "clientSecret", "loginCustomerId", "customerIds"].forEach((id) => {
    elements[id].value = "";
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
