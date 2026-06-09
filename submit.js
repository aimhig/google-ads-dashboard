"use strict";

const params = new URLSearchParams(window.location.search);
const formKey = params.get("key") || "";
const requestedAccount = params.get("account") || "";

const elements = {};
let accounts = [];

document.addEventListener("DOMContentLoaded", () => {
  bindElements();
  elements.submitDate.value = toIsoDate(new Date());
  bindEvents();
  loadConfig();
});

function bindElements() {
  [
    "submitStatus",
    "submitDate",
    "submitAccount",
    "submitCampaign",
    "submitLine",
    "submitPhone",
    "submitEmail",
    "submitForm",
    "submitOther",
    "submitMemo",
    "submitButton",
  ].forEach((id) => {
    elements[id] = document.getElementById(id);
  });
}

function bindEvents() {
  elements.submitAccount.addEventListener("change", renderCampaignOptions);
  elements.submitButton.addEventListener("click", submitEntry);
}

async function loadConfig() {
  if (!formKey) {
    setStatus("入力URLが無効です。管理者から発行されたURLを開いてください。", true);
    elements.submitButton.disabled = true;
    return;
  }

  try {
    const query = new URLSearchParams({ key: formKey });
    if (requestedAccount) query.set("account", requestedAccount);
    const response = await fetch(`./api/manual-form/config?${query.toString()}`);
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "入力対象を取得できませんでした");
    accounts = Array.isArray(payload.accounts) ? payload.accounts : [];
    if (!accounts.length) throw new Error("このURLで入力できるアカウントがありません");
    renderAccountOptions();
    renderCampaignOptions();
    setStatus("入力できます");
  } catch (error) {
    console.error(error);
    setStatus(error.message, true);
    elements.submitButton.disabled = true;
  }
}

function renderAccountOptions() {
  elements.submitAccount.innerHTML = accounts
    .map((account) => `<option value="${escapeAttribute(account.id)}">${escapeHtml(account.name)}</option>`)
    .join("");
  if (requestedAccount && accounts.some((account) => account.id === requestedAccount)) {
    elements.submitAccount.value = requestedAccount;
  }
}

function renderCampaignOptions() {
  const account = getSelectedAccount();
  const campaigns = account?.campaigns || [];
  elements.submitCampaign.innerHTML = campaigns.length
    ? campaigns.map((campaign) => `<option value="${escapeAttribute(campaign.id)}">${escapeHtml(campaign.name)}</option>`).join("")
    : `<option value="">キャンペーンなし</option>`;
  elements.submitButton.disabled = !campaigns.length;
  if (!campaigns.length) setStatus("キャンペーンを取得できませんでした。管理者に確認してください。", true);
}

async function submitEntry() {
  const account = getSelectedAccount();
  const campaign = getSelectedCampaign();
  if (!account || !campaign || !elements.submitDate.value) {
    setStatus("日付・アカウント・キャンペーンを確認してください。", true);
    return;
  }

  elements.submitButton.disabled = true;
  setStatus("送信中...");

  try {
    const body = {
      key: formKey,
      date: elements.submitDate.value,
      accountId: account.id,
      accountName: account.name,
      campaignId: campaign.id,
      campaignName: campaign.name,
      lineCv: elements.submitLine.value,
      phoneCv: elements.submitPhone.value,
      emailCv: elements.submitEmail.value,
      formCv: elements.submitForm.value,
      otherCv: elements.submitOther.value,
      memo: elements.submitMemo.value,
      source: "submit-form",
    };
    const response = await fetch(`./api/manual-cv?key=${encodeURIComponent(formKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "送信できませんでした");
    resetNumbers();
    setStatus("送信しました。同じ日付・キャンペーンは上書き更新されます。");
  } catch (error) {
    console.error(error);
    setStatus(error.message, true);
  } finally {
    elements.submitButton.disabled = false;
  }
}

function getSelectedAccount() {
  return accounts.find((account) => account.id === elements.submitAccount.value) || accounts[0] || null;
}

function getSelectedCampaign() {
  const account = getSelectedAccount();
  return (account?.campaigns || []).find((campaign) => campaign.id === elements.submitCampaign.value) || null;
}

function resetNumbers() {
  ["submitLine", "submitPhone", "submitEmail", "submitForm", "submitOther"].forEach((id) => {
    elements[id].value = "0";
  });
  elements.submitMemo.value = "";
}

function setStatus(message, isError = false) {
  elements.submitStatus.textContent = message;
  elements.submitStatus.classList.toggle("error-text", isError);
}

function toIsoDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}
