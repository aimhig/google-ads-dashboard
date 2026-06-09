"use strict";

/**
 * @typedef {Object} GoogleAdsRow
 * @property {string=} accountId
 * @property {string=} accountName
 * @property {string} date
 * @property {string} campaignName
 * @property {string} adGroupName
 * @property {string} adName
 * @property {string=} status
 * @property {number} cost
 * @property {number} impressions
 * @property {number} clicks
 * @property {number} conversions
 * @property {number} conversionValue
 * @property {number} ctr
 * @property {number} cpc
 * @property {number} cpm
 * @property {number} cvr
 * @property {number} cpa
 * @property {number} roas
 */

const STORAGE_ROWS_KEY = "googleAdsDashboardRowsV1";
const STORAGE_FILTERS_KEY = "googleAdsDashboardFiltersV1";
const STORAGE_MANUAL_CV_KEY = "googleAdsDashboardManualCvV1";
const STORAGE_TARGET_CPA_KEY = "googleAdsDashboardTargetCpaV1";
const STORAGE_SAVED_SETS_KEY = "googleAdsDashboardSavedSetsV1";

const metricDefinitions = [
  { key: "spend", label: "広告費", type: "currency" },
  { key: "impressions", label: "表示回数", type: "integer" },
  { key: "clicks", label: "クリック数", type: "integer" },
  { key: "ctr", label: "CTR", type: "percent" },
  { key: "cpc", label: "CPC", type: "currency", lowerIsBetter: true },
  { key: "cpm", label: "CPM", type: "currency", lowerIsBetter: true },
  { key: "conversions", label: "Google広告CV", type: "integer" },
  { key: "cpa", label: "CPA", type: "currency", lowerIsBetter: true },
  { key: "cvr", label: "CVR", type: "percent" },
  { key: "revenue", label: "コンバージョン値", type: "currency" },
  { key: "roas", label: "ROAS", type: "percent" },
  { key: "realCv", label: "実CV", type: "integer" },
  { key: "totalCv", label: "総CV", type: "integer" },
  { key: "realCpa", label: "実CPA", type: "currency", lowerIsBetter: true },
];

const trendMetrics = [
  { key: "spend", label: "広告費" },
  { key: "conversions", label: "Google広告CV" },
  { key: "realCv", label: "実CV" },
  { key: "cpa", label: "CPA" },
  { key: "roas", label: "ROAS" },
];

const performanceOverviewMetrics = [
  { key: "spend", label: "費用", type: "currency", color: "#1a73e8", className: "blue" },
  { key: "cpc", label: "クリック単価", type: "currency", color: "#d93025", className: "red" },
  { key: "clicks", label: "クリック数", type: "integer", color: "#f9ab00", className: "amber" },
  { key: "cpa", label: "コンバージョン単価", type: "currency", color: "#9334e6", className: "purple" },
  { key: "conversions", label: "コンバージョン数", type: "integer", color: "#188038", className: "green" },
];

const detailTableColumns = {
  adset: [
    { key: "month", label: "月", type: "text" },
    { key: "date", label: "日付", type: "text" },
    { key: "accountName", label: "アカウント", type: "text" },
    { key: "campaignName", label: "キャンペーン", type: "text" },
    { key: "adsetName", label: "広告グループ", type: "text" },
    { key: "budgetType", label: "種別", type: "text" },
    { key: "spend", label: "広告費", type: "currency" },
    { key: "impressions", label: "表示回数", type: "integer" },
    { key: "clicks", label: "クリック", type: "integer" },
    { key: "ctr", label: "CTR", type: "percent" },
    { key: "cpc", label: "CPC", type: "currency" },
    { key: "cpm", label: "CPM", type: "currency" },
    { key: "conversions", label: "Google広告CV", type: "integer" },
    { key: "cpa", label: "CPA", type: "currency" },
    { key: "cvr", label: "CVR", type: "percent" },
    { key: "revenue", label: "コンバージョン値", type: "currency" },
    { key: "roas", label: "ROAS", type: "percent" },
    { key: "lineCv", label: "LINE登録", type: "integer" },
    { key: "phoneCv", label: "電話", type: "integer" },
    { key: "emailCv", label: "メール", type: "integer" },
    { key: "formCv", label: "フォーム", type: "integer" },
    { key: "otherCv", label: "その他", type: "integer" },
    { key: "realCv", label: "実CV", type: "integer" },
    { key: "memo", label: "メモ", type: "text" },
  ],
  ad: [
    { key: "month", label: "月", type: "text" },
    { key: "date", label: "日付", type: "text" },
    { key: "accountName", label: "アカウント", type: "text" },
    { key: "campaignName", label: "キャンペーン", type: "text" },
    { key: "adsetName", label: "広告グループ", type: "text" },
    { key: "adName", label: "広告", type: "text" },
    { key: "status", label: "ステータス", type: "status" },
    { key: "budgetType", label: "種別", type: "text" },
    { key: "spend", label: "広告費", type: "currency" },
    { key: "impressions", label: "表示回数", type: "integer" },
    { key: "clicks", label: "クリック", type: "integer" },
    { key: "ctr", label: "CTR", type: "percent" },
    { key: "cpc", label: "CPC", type: "currency" },
    { key: "cpm", label: "CPM", type: "currency" },
    { key: "conversions", label: "Google広告CV", type: "integer" },
    { key: "cpa", label: "CPA", type: "currency" },
    { key: "cvr", label: "CVR", type: "percent" },
    { key: "revenue", label: "コンバージョン値", type: "currency" },
    { key: "roas", label: "ROAS", type: "percent" },
  ],
};

const csvAliases = {
  accountName: ["account_name", "Account name", "広告アカウント名", "アカウント名"],
  accountId: ["account_id", "Account ID", "広告アカウントID", "アカウントID"],
  date: ["date", "Date", "日付", "配信日", "day"],
  campaignName: ["campaign_name", "Campaign name", "キャンペーン名", "キャンペーン", "campaign", "Campaign"],
  adsetName: ["ad_group_name", "Ad group name", "広告グループ名", "広告グループ", "adgroup"],
  adName: ["ad_name", "Ad name", "広告名", "広告", "ad", "Ad", "ad_type", "Ad type"],
  spend: ["cost", "Cost", "spend", "Amount spent", "消化金額", "広告費", "費用"],
  currentBudget: [],
  budgetType: ["ad_type", "Ad type", "種別", "広告タイプ", "広告の種類"],
  impressions: ["impressions", "Impressions", "インプレッション", "表示回数"],
  reach: [],
  clicks: ["clicks", "Clicks", "リンククリック", "クリック数", "インタラクション", "link clicks", "Link clicks"],
  conversions: [
    "conversions",
    "Conversions",
    "CV",
    "CV数",
    "コンバージョン",
    "purchases",
    "purchase",
    "Purchases",
  ],
  revenue: [
    "revenue",
    "Revenue",
    "売上",
    "コンバージョン値",
    "購入金額",
    "purchase_value",
    "conversion_value",
    "Purchase conversion value",
  ],
  status: ["status", "Status", "ステータス", "配信ステータス", "広告のステータス"],
  ctr: ["ctr", "CTR", "click through rate", "Click-through rate"],
  cpc: ["cpc", "CPC", "cost per click", "平均費用"],
  cpm: ["cpm", "CPM"],
  cvr: ["cvr", "CVR", "conversion rate", "コンバージョン率"],
  cpa: ["cpa", "CPA", "cost per conversion", "cost per purchase", "コンバージョン単価"],
  roas: ["roas", "ROAS", "return on ad spend"],
};

const state = {
  rows: [],
  manualEntries: [],
  targetCpas: {},
  savedSets: [],
  activeSavedSetId: "",
  lastCsv: { content: "", filename: "" },
  source: "sample",
  filters: {
    account: "all",
    accounts: [],
    activeAccountsOnly: true,
    dateStart: "",
    dateEnd: "",
    campaign: "all",
    campaigns: [],
    activeCampaignsOnly: true,
    adset: "all",
    ad: "all",
    status: "all",
    cpaMax: "",
    roasMin: "",
    search: "",
  },
  sort: { key: "spend", direction: "desc" },
  page: 1,
  pageSize: 25,
  trendMetric: "spend",
  detailMode: "adset",
  selectedMonth: "",
  api: {
    checked: false,
    connected: false,
    accounts: [],
    missing: [],
    lastFetchedAt: "",
  },
};

const elements = {};

document.addEventListener("DOMContentLoaded", () => {
  bindElements();
  initTrendButtons();
  initMonthSelect();
  loadInitialData();
  bindEvents();
  render();
  hydrateManualEntries();
  hydrateFromGoogleAdsApi();
});

function bindElements() {
  [
    "csvInput",
    "monthSelect",
    "dateStart",
    "dateEnd",
    "rangePresetButtons",
    "resetSampleBtn",
    "refreshApiBtn",
    "importCsvBtn",
    "exportCsvBtn",
    "dataStatus",
    "summaryCount",
    "performanceScope",
    "performanceOverviewMetrics",
    "performanceOverviewChart",
    "kpiGrid",
    "activeAccountsOnly",
    "accountMultiButton",
    "accountMultiMenu",
    "activeCampaignsOnly",
    "campaignMultiButton",
    "campaignMultiMenu",
    "savedSetSelect",
    "saveSetBtn",
    "deleteSetBtn",
    "adsetFilter",
    "adFilter",
    "statusFilter",
    "cpaMaxFilter",
    "roasMinFilter",
    "clearFiltersBtn",
    "exportSelectedCsvBtn",
    "csvOutputPanel",
    "csvOutputFilename",
    "csvOutputText",
    "downloadCsvAgainBtn",
    "closeCsvOutputBtn",
    "trendMetricButtons",
    "trendChart",
    "campaignCount",
    "campaignPerformance",
    "campaignCompareScope",
    "campaignComparisonTable",
    "detailModeButtons",
    "detailTitle",
    "manualSummary",
    "manualDateInput",
    "manualAccountInput",
    "manualCampaignInput",
    "manualLineInput",
    "manualPhoneInput",
    "manualEmailInput",
    "manualFormInput",
    "manualOtherInput",
    "manualMemoInput",
    "manualSaveBtn",
    "manualTable",
    "searchInput",
    "pageSizeSelect",
    "dataTable",
    "prevPageBtn",
    "nextPageBtn",
    "pageInfo",
  ].forEach((id) => {
    elements[id] = document.getElementById(id);
  });
}

function initTrendButtons() {
  elements.trendMetricButtons.innerHTML = trendMetrics
    .map((metric) => {
      const active = metric.key === state.trendMetric ? " active" : "";
      return `<button type="button" class="metric-tab${active}" data-metric="${metric.key}">${metric.label}</button>`;
    })
    .join("");
}

function initMonthSelect() {
  const months = buildMonthOptions(14);
  state.selectedMonth = months[0].value;
  elements.monthSelect.innerHTML = months
    .map((month) => `<option value="${month.value}">${month.label}</option>`)
    .join("");
  elements.monthSelect.value = state.selectedMonth;
}

function bindEvents() {
  elements.importCsvBtn.addEventListener("click", () => elements.csvInput.click());
  elements.csvInput.addEventListener("change", handleCsvUpload);
  elements.monthSelect.addEventListener("change", handleMonthChange);
  elements.refreshApiBtn.addEventListener("click", () => fetchGoogleAdsApiRows({ refresh: true }));
  elements.resetSampleBtn.addEventListener("click", resetToSampleData);
  elements.exportCsvBtn.addEventListener("click", exportCurrentCsv);
  elements.exportSelectedCsvBtn.addEventListener("click", exportSelectedCampaignCsv);
  elements.downloadCsvAgainBtn.addEventListener("click", () => {
    if (!state.lastCsv.content || !state.lastCsv.filename) return;
    downloadCsv(state.lastCsv.content, state.lastCsv.filename);
  });
  elements.closeCsvOutputBtn.addEventListener("click", () => {
    elements.csvOutputPanel.hidden = true;
  });
  elements.clearFiltersBtn.addEventListener("click", clearFilters);
  elements.saveSetBtn.addEventListener("click", saveCurrentSelectionSet);
  elements.deleteSetBtn.addEventListener("click", deleteSelectedSet);
  elements.savedSetSelect.addEventListener("change", (event) => applySavedSet(event.target.value));
  bindMultiSelectFilter({
    button: elements.accountMultiButton,
    menu: elements.accountMultiMenu,
    key: "accounts",
    dependentKey: "account",
  });
  bindMultiSelectFilter({
    button: elements.campaignMultiButton,
    menu: elements.campaignMultiMenu,
    key: "campaigns",
    dependentKey: "campaign",
  });
  elements.activeAccountsOnly.addEventListener("change", () => {
    state.filters.activeAccountsOnly = elements.activeAccountsOnly.checked;
    state.filters.accounts = [];
    state.filters.account = "all";
    state.activeSavedSetId = "";
    resetDependentFilters("account");
    state.page = 1;
    saveFilters();
    render();
  });
  elements.activeCampaignsOnly.addEventListener("change", () => {
    state.filters.activeCampaignsOnly = elements.activeCampaignsOnly.checked;
    state.filters.campaigns = [];
    state.filters.campaign = "all";
    state.activeSavedSetId = "";
    resetDependentFilters("campaign");
    state.page = 1;
    saveFilters();
    render();
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".multi-filter-field")) {
      elements.accountMultiMenu.hidden = true;
      elements.campaignMultiMenu.hidden = true;
    }
  });

  [
    ["dateStart", "dateStart"],
    ["dateEnd", "dateEnd"],
    ["adsetFilter", "adset"],
    ["adFilter", "ad"],
    ["statusFilter", "status"],
    ["cpaMaxFilter", "cpaMax"],
    ["roasMinFilter", "roasMin"],
    ["searchInput", "search"],
  ].forEach(([elementId, filterKey]) => {
    elements[elementId].addEventListener("input", (event) => {
      state.filters[filterKey] = event.target.value;
      state.activeSavedSetId = "";
      resetDependentFilters(filterKey);
      state.page = 1;
      saveFilters();
      render();
    });
  });
  elements.dateStart.addEventListener("change", handleDateRangeChange);
  elements.dateEnd.addEventListener("change", handleDateRangeChange);
  elements.rangePresetButtons.addEventListener("click", (event) => {
    const button = event.target.closest("[data-range-preset]");
    if (!button) return;
    applyDateRangePreset(button.dataset.rangePreset);
  });

  elements.pageSizeSelect.addEventListener("change", (event) => {
    state.pageSize = Number(event.target.value);
    state.page = 1;
    renderTable(getFilteredRows());
  });

  elements.trendMetricButtons.addEventListener("click", (event) => {
    const button = event.target.closest("[data-metric]");
    if (!button) return;
    state.trendMetric = button.dataset.metric;
    initTrendButtons();
    renderTrendChart(getFilteredRows());
  });

  elements.detailModeButtons.addEventListener("click", (event) => {
    const button = event.target.closest("[data-detail-mode]");
    if (!button) return;
    state.detailMode = button.dataset.detailMode;
    state.sort = { key: "spend", direction: "desc" };
    state.page = 1;
    syncDetailTabs();
    renderTable(getFilteredRows());
  });

  elements.manualSaveBtn.addEventListener("click", saveManualEntry);
  elements.manualAccountInput.addEventListener("change", () => {
    syncManualCampaignOptions();
  });
  elements.manualTable.addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-manual-id]");
    if (!button) return;
    deleteManualEntry(button.dataset.deleteManualId);
  });
  elements.campaignComparisonTable.addEventListener("input", handleTargetCpaInput);

  elements.dataTable.addEventListener("click", (event) => {
    const button = event.target.closest("[data-sort-key]");
    if (!button) return;
    const key = button.dataset.sortKey;
    if (state.sort.key === key) {
      state.sort.direction = state.sort.direction === "asc" ? "desc" : "asc";
    } else {
      state.sort.key = key;
      state.sort.direction = key === "date" ? "desc" : "asc";
    }
    state.page = 1;
    renderTable(getFilteredRows());
  });

  elements.prevPageBtn.addEventListener("click", () => {
    state.page = Math.max(1, state.page - 1);
    renderTable(getFilteredRows());
  });

  elements.nextPageBtn.addEventListener("click", () => {
    const totalPages = Math.max(1, Math.ceil(getFilteredRows().length / state.pageSize));
    state.page = Math.min(totalPages, state.page + 1);
    renderTable(getFilteredRows());
  });
}

function bindMultiSelectFilter({ button, menu, key, dependentKey }) {
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const wasHidden = menu.hidden;
    elements.accountMultiMenu.hidden = true;
    elements.campaignMultiMenu.hidden = true;
    menu.hidden = !wasHidden;
  });

  menu.addEventListener("click", (event) => {
    event.stopPropagation();
    const action = event.target.closest("[data-multi-action]")?.dataset.multiAction;
    if (action) {
      const values = getMultiMenuValues(menu);
      state.filters[key] = action === "select-all" ? values : [];
      state.filters[dependentKey] = "all";
      state.activeSavedSetId = "";
      resetDependentFilters(dependentKey);
      state.page = 1;
      saveFilters();
      renderPreservingPosition({ menu, restoreMenu: true });
      return;
    }

    const checkbox = event.target.closest("input[type='checkbox'][data-filter-value]");
    if (!checkbox) return;
    const selected = new Set(Array.isArray(state.filters[key]) ? state.filters[key] : []);
    if (checkbox.checked) {
      selected.add(checkbox.value);
    } else {
      selected.delete(checkbox.value);
    }
    state.filters[key] = [...selected];
    state.filters[dependentKey] = "all";
    state.activeSavedSetId = "";
    resetDependentFilters(dependentKey);
    state.page = 1;
    saveFilters();
    renderPreservingPosition({ menu, restoreMenu: true });
  });
}

function renderPreservingPosition({ menu = null, restoreMenu = false } = {}) {
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const menuScrollTop = menu?.querySelector(".multi-select-list")?.scrollTop || 0;
  render();
  if (menu && restoreMenu) {
    menu.hidden = false;
    const list = menu.querySelector(".multi-select-list");
    if (list) list.scrollTop = menuScrollTop;
  }
  window.scrollTo(scrollX, scrollY);
  requestAnimationFrame(() => window.scrollTo(scrollX, scrollY));
}

function getMultiMenuValues(menu) {
  return [...menu.querySelectorAll("input[type='checkbox'][data-filter-value]")]
    .map((input) => input.value)
    .filter(Boolean);
}

function resetDependentFilters(filterKey) {
  if (filterKey === "account") {
    state.filters.campaigns = [];
    state.filters.campaign = "all";
    state.filters.adset = "all";
    state.filters.ad = "all";
  }
  if (filterKey === "campaign") {
    state.filters.adset = "all";
    state.filters.ad = "all";
  }
  if (filterKey === "adset") {
    state.filters.ad = "all";
  }
}

async function handleDateRangeChange() {
  if (!state.filters.dateStart || !state.filters.dateEnd || !state.api.connected) return;
  await fetchGoogleAdsApiRows({ refresh: false });
}

async function applyDateRangePreset(preset) {
  const range = getPresetDateRange(preset);
  if (!range?.start || !range?.end) return;
  state.filters.dateStart = range.start;
  state.filters.dateEnd = range.end;
  state.page = 1;
  saveFilters();
  syncControls();

  if (state.api.connected) {
    await fetchGoogleAdsApiRows({ refresh: false });
  } else {
    render();
  }
}

function getPresetDateRange(preset) {
  const bounds = getAvailableDateBounds();
  const end = parseIsoDate(state.filters.dateEnd) || parseIsoDate(bounds.end);
  if (!end) return bounds;

  if (preset === "all") return bounds;

  if (preset === "month") {
    return {
      start: toIsoDate(new Date(end.getFullYear(), end.getMonth(), 1)),
      end: toIsoDate(end),
    };
  }

  const days = { "1d": 1, "3d": 3, "7d": 7 }[preset];
  if (!days) return null;
  return {
    start: toIsoDate(addDays(end, -(days - 1))),
    end: toIsoDate(end),
  };
}

function getAvailableDateBounds() {
  const seedRange = state.api?.seedRange;
  if (seedRange?.since && seedRange?.until) {
    return { start: seedRange.since, end: seedRange.until };
  }
  return getDateBounds(state.rows);
}

async function handleMonthChange(event) {
  state.selectedMonth = event.target.value;
  const range = getMonthRange(state.selectedMonth);
  state.filters.dateStart = range.start;
  state.filters.dateEnd = range.end;
  state.page = 1;
  saveFilters();
  syncControls();

  if (state.api.connected) {
    await fetchGoogleAdsApiRows({ refresh: false });
  } else {
    render();
  }
}

function loadInitialData() {
  const savedRows = getJson(STORAGE_ROWS_KEY);
  const savedFilters = getJson(STORAGE_FILTERS_KEY);
  const savedManualEntries = getJson(STORAGE_MANUAL_CV_KEY);
  const savedTargetCpas = getJson(STORAGE_TARGET_CPA_KEY);
  const savedSets = getJson(STORAGE_SAVED_SETS_KEY);

  if (Array.isArray(savedRows) && savedRows.length > 0) {
    state.rows = savedRows.map(normalizeStoredRow).filter(Boolean);
    state.source = "csv";
  } else {
    state.rows = [];
    state.source = "loading";
  }

  if (savedFilters && typeof savedFilters === "object") {
    state.filters = { ...state.filters, ...savedFilters };
    state.filters.accounts = normalizeFilterArray(state.filters.accounts);
    state.filters.campaigns = normalizeFilterArray(state.filters.campaigns);
    if (state.filters.account && state.filters.account !== "all" && !state.filters.accounts.length) {
      state.filters.accounts = [state.filters.account];
      state.filters.account = "all";
    }
    if (state.filters.campaign && state.filters.campaign !== "all" && !state.filters.campaigns.length) {
      state.filters.campaigns = [state.filters.campaign];
      state.filters.campaign = "all";
    }
    state.filters.activeAccountsOnly = state.filters.activeAccountsOnly !== false;
    state.filters.activeCampaignsOnly = state.filters.activeCampaignsOnly !== false;
  }

  if (Array.isArray(savedManualEntries)) {
    state.manualEntries = savedManualEntries.map(normalizeManualEntry).filter(Boolean);
  }
  if (savedTargetCpas && typeof savedTargetCpas === "object" && !Array.isArray(savedTargetCpas)) {
    state.targetCpas = Object.fromEntries(
      Object.entries(savedTargetCpas)
        .map(([key, value]) => [cleanText(key), Math.max(0, Math.round(Number(value) || 0))])
        .filter(([key, value]) => key && value > 0),
    );
  }
  if (Array.isArray(savedSets)) {
    state.savedSets = savedSets.map(normalizeSavedSet).filter(Boolean);
  }

  if (!state.filters.dateStart || !state.filters.dateEnd) {
    const range = state.selectedMonth ? getMonthRange(state.selectedMonth) : getDateBounds(state.rows);
    state.filters.dateStart = range.start;
    state.filters.dateEnd = range.end;
  }
}

async function hydrateFromGoogleAdsApi() {
  const config = await fetchGoogleAdsApiConfig();
  state.api = { ...state.api, ...config, checked: true };
  if (!config.connected) {
    render();
    return;
  }
  applySeedRangeDefault(config);
  const previousRows = state.rows.slice();
  const previousSource = state.source;
  state.source = "loading";
  render();
  await fetchGoogleAdsApiRows({ refresh: false, fallbackRows: previousRows, fallbackSource: previousSource });
}

function applySeedRangeDefault(config) {
  const seedRange = config?.seedRange;
  if (!seedRange?.since || !seedRange?.until) return;
  const errorText = String(config.error || "");
  if (errorText && !errorText.includes("前回取得済みデータ") && !errorText.includes("受信データ")) return;

  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!datePattern.test(seedRange.since) || !datePattern.test(seedRange.until)) return;

  const outsideSeedRange = !state.filters.dateStart ||
    !state.filters.dateEnd ||
    state.filters.dateEnd < seedRange.since ||
    state.filters.dateStart > seedRange.until;
  if (!outsideSeedRange) return;

  const seedMonth = seedRange.until.slice(0, 7);
  const range = getMonthRange(seedMonth);
  state.selectedMonth = seedMonth;
  state.filters.dateStart = range.start < seedRange.since ? seedRange.since : range.start;
  state.filters.dateEnd = range.end > seedRange.until ? seedRange.until : range.end;
  state.page = 1;
  saveFilters();
  syncControls();
}

async function hydrateManualEntries() {
  try {
    const response = await fetch("./api/manual-cv");
    if (!response.ok) throw new Error(`manual-cv ${response.status}`);
    const payload = await response.json();
    if (Array.isArray(payload.entries)) {
      state.manualEntries = payload.entries.map(normalizeManualEntry).filter(Boolean);
      localStorage.removeItem(STORAGE_MANUAL_CV_KEY);
      render();
    }
  } catch (error) {
    console.warn("手入力CVのサーバー保存データを読み込めませんでした", error);
  }
}

async function fetchGoogleAdsApiConfig() {
  if (window.location.protocol === "file:") {
    return {
      connected: false,
      missing: ["サーバー起動"],
      error: "file直開きではGoogle Ads APIに接続できません。npm run startで起動し、http://127.0.0.1:4174/ を開いてください。",
    };
  }
  try {
    const response = await fetch("./api/google-ads/config");
    if (!response.ok) throw new Error(`config ${response.status}`);
    return await response.json();
  } catch (error) {
    return {
      connected: false,
      missing: ["サーバー起動"],
      error: "Google Ads APIサーバーに接続できません。http://127.0.0.1:4174/ で開いているか確認してください。",
    };
  }
}

async function fetchGoogleAdsApiRows({ refresh, fallbackRows = null, fallbackSource = "" }) {
  if (!state.filters.dateStart || !state.filters.dateEnd) return;
  elements.refreshApiBtn.disabled = true;
  elements.refreshApiBtn.textContent = "取得中...";
  elements.dataStatus.textContent = "Google Ads APIから最新データを取得中...";

  try {
    const params = new URLSearchParams({
      since: state.filters.dateStart,
      until: state.filters.dateEnd,
      account: getSelectedAccountId(),
      refresh: refresh ? "1" : "0",
    });
    const response = await fetch(`./api/google-ads/insights?${params.toString()}`);
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.message || payload.error || `insights ${response.status}`);
    }

    state.rows = payload.rows.map(normalizeStoredRow).filter(Boolean);
    state.source = payload.source === "seed-cache" ? "seed-cache" : "api";
    state.api.lastFetchedAt = payload.fetchedAt || "";
    state.api.error = payload.warning || state.api.error || "";
    state.page = 1;
    localStorage.removeItem(STORAGE_ROWS_KEY);
    render();
  } catch (error) {
    console.error(error);
    if (Array.isArray(fallbackRows) && fallbackRows.length > 0) {
      state.rows = fallbackRows;
      state.source = fallbackSource || "sample";
      render();
    }
    elements.dataStatus.textContent = `Google Ads API取得エラー: ${error.message}`;
  } finally {
    elements.refreshApiBtn.disabled = false;
    elements.refreshApiBtn.textContent = "更新";
  }
}

function getSelectedAccountId() {
  const selectedAccounts = normalizeFilterArray(state.filters.accounts);
  if (selectedAccounts.length !== 1) return "all";
  const selectedAccount = selectedAccounts[0];
  const apiAccount = (state.api.accounts || []).find((account) => account.name === selectedAccount);
  if (apiAccount?.id) return apiAccount.id;
  const rowAccount = state.rows.find((row) => row.accountName === selectedAccount && row.accountId);
  return rowAccount?.accountId || "all";
}

function render() {
  normalizeFilterSelections();
  syncControls();
  syncDetailTabs();
  renderFilterOptions();
  const filteredRows = getFilteredRows();
  elements.campaignCount.textContent = `${formatInteger(groupByCampaign(filteredRows).length)}件`;
  renderStatus(filteredRows.length);
  renderPerformanceOverview(filteredRows);
  renderKpis(filteredRows);
  renderTrendChart(filteredRows);
  renderCampaignPerformance(filteredRows);
  renderCampaignComparison(filteredRows);
  renderManualConversions(filteredRows);
  renderTable(filteredRows);
}

function syncDetailTabs() {
  elements.detailModeButtons.querySelectorAll("[data-detail-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.detailMode === state.detailMode);
  });
  elements.detailTitle.textContent = state.detailMode === "ad" ? "広告別 詳細" : "広告グループ別 詳細";
}

function normalizeFilterSelections() {
  state.filters.accounts = normalizeFilterArray(state.filters.accounts);
  state.filters.campaigns = normalizeFilterArray(state.filters.campaigns);
  state.filters.account = "all";
  state.filters.campaign = "all";
  state.filters.activeAccountsOnly = state.filters.activeAccountsOnly !== false;
  state.filters.activeCampaignsOnly = state.filters.activeCampaignsOnly !== false;

  const accountValues = getAccountOptionNames();
  state.filters.accounts = state.filters.accounts.filter((value) => accountValues.includes(value));

  const campaignValues = uniqueValues(getRowsForFilterOptions("campaign"), "campaignName");
  state.filters.campaigns = state.filters.campaigns.filter((value) => campaignValues.includes(value));

  [
    ["adset", "adsetName"],
    ["ad", "adName"],
    ["status", "status"],
  ].forEach(([filterKey, rowKey]) => {
    const values = uniqueValues(getRowsForFilterOptions(filterKey), rowKey);
    if (state.filters[filterKey] !== "all" && !values.includes(state.filters[filterKey])) {
      state.filters[filterKey] = "all";
    }
  });
}

function syncControls() {
  elements.monthSelect.value = state.selectedMonth;
  elements.dateStart.value = state.filters.dateStart;
  elements.dateEnd.value = state.filters.dateEnd;
  elements.cpaMaxFilter.value = state.filters.cpaMax;
  elements.roasMinFilter.value = state.filters.roasMin;
  elements.searchInput.value = state.filters.search;
  elements.activeAccountsOnly.checked = state.filters.activeAccountsOnly !== false;
  elements.activeCampaignsOnly.checked = state.filters.activeCampaignsOnly !== false;
  elements.pageSizeSelect.value = String(state.pageSize);
  if (!elements.manualDateInput.value) {
    elements.manualDateInput.value = state.filters.dateEnd || state.filters.dateStart || toIsoDate(new Date());
  }
}

function renderFilterOptions() {
  const accountNames = getAccountOptionNames();
  const campaignNames = uniqueValues(getRowsForFilterOptions("campaign"), "campaignName");
  const adsetNames = uniqueValues(getRowsForFilterOptions("adset"), "adsetName");
  const adNames = uniqueValues(getRowsForFilterOptions("ad"), "adName");
  const statusNames = uniqueValues(getRowsForFilterOptions("status"), "status");
  renderMultiSelectOptions({
    button: elements.accountMultiButton,
    menu: elements.accountMultiMenu,
    values: accountNames,
    selected: state.filters.accounts,
    emptyLabel: "アカウントなし",
  });
  renderMultiSelectOptions({
    button: elements.campaignMultiButton,
    menu: elements.campaignMultiMenu,
    values: campaignNames,
    selected: state.filters.campaigns,
    emptyLabel: "キャンペーンなし",
  });
  renderSavedSetOptions();
  setSelectOptions(elements.adsetFilter, adsetNames, state.filters.adset);
  setSelectOptions(elements.adFilter, adNames, state.filters.ad);
  setSelectOptions(elements.statusFilter, statusNames, state.filters.status);
  syncManualSelectOptions(accountNames);
}

function getAccountOptionNames() {
  const namesFromRows = uniqueValues(
    state.rows.filter((row) => state.filters.activeAccountsOnly === false || hasGoogleAdsActivity(row)),
    "accountName",
  );
  if (state.filters.activeAccountsOnly !== false) return namesFromRows;
  return [
    ...new Set([
      ...namesFromRows,
      ...(state.api.accounts || []).map((account) => account.name).filter(Boolean),
    ]),
  ].sort((a, b) => a.localeCompare(b, "ja"));
}

function renderMultiSelectOptions({ button, menu, values, selected, emptyLabel }) {
  const safeValues = values.filter(Boolean);
  const safeSelected = normalizeFilterArray(selected).filter((value) => safeValues.includes(value));
  const selectedSet = new Set(safeSelected);
  const allSelected = safeValues.length > 0 && safeSelected.length === safeValues.length;
  button.textContent = safeSelected.length
    ? `${safeSelected.length}件選択`
    : `すべて (${safeValues.length})`;
  button.title = safeSelected.length ? safeSelected.join(" / ") : "すべて";
  if (!safeValues.length) {
    menu.innerHTML = `<div class="multi-empty">${escapeHtml(emptyLabel)}</div>`;
    return;
  }
  menu.innerHTML = `
    <div class="multi-select-actions">
      <button type="button" data-multi-action="select-all">${allSelected ? "全選択中" : "すべて選択"}</button>
      <button type="button" data-multi-action="clear">解除</button>
    </div>
    <div class="multi-select-list">
      ${safeValues.map((value) => `
        <label class="multi-option">
          <input type="checkbox" data-filter-value value="${escapeAttribute(value)}" ${selectedSet.has(value) ? "checked" : ""}>
          <span>${escapeHtml(value)}</span>
        </label>
      `).join("")}
    </div>
  `;
}

function renderSavedSetOptions() {
  const safeSets = state.savedSets.slice().sort((a, b) => a.name.localeCompare(b.name, "ja"));
  elements.savedSetSelect.innerHTML = [
    `<option value="">保存済みセットを選択</option>`,
    ...safeSets.map((set) => {
      const label = `${set.name} (${set.campaigns.length || set.accounts.length}件)`;
      return `<option value="${escapeAttribute(set.id)}">${escapeHtml(label)}</option>`;
    }),
  ].join("");
  elements.savedSetSelect.value = safeSets.some((set) => set.id === state.activeSavedSetId)
    ? state.activeSavedSetId
    : "";
  elements.deleteSetBtn.disabled = !elements.savedSetSelect.value;
}

function saveCurrentSelectionSet() {
  const accounts = normalizeFilterArray(state.filters.accounts);
  const campaigns = normalizeFilterArray(state.filters.campaigns);
  if (!accounts.length && !campaigns.length) {
    elements.dataStatus.textContent = "先にアカウントかキャンペーンをチェックしてから「今の選択を保存」を押してください。";
    return;
  }

  const suggestedName = campaigns[0] || accounts[0] || "固定セット";
  const name = cleanText(window.prompt("この固定セットの名前を入力してください", suggestedName));
  if (!name) return;

  const existing = state.savedSets.find((set) => set.name === name);
  if (existing && !window.confirm(`「${name}」を現在の選択内容で上書きしますか？`)) return;

  const savedSet = normalizeSavedSet({
    id: existing?.id || `set-${Date.now()}`,
    name,
    accounts,
    campaigns,
    activeAccountsOnly: state.filters.activeAccountsOnly !== false,
    activeCampaignsOnly: state.filters.activeCampaignsOnly !== false,
    updatedAt: new Date().toISOString(),
  });
  if (!savedSet) return;

  state.savedSets = [
    ...state.savedSets.filter((set) => set.id !== savedSet.id),
    savedSet,
  ];
  state.activeSavedSetId = savedSet.id;
  saveSavedSets();
  render();
  elements.dataStatus.textContent = `固定セット「${savedSet.name}」を保存しました。次回から「保存済みセットを選択」で呼び出せます。`;
}

function applySavedSet(id) {
  const savedSet = state.savedSets.find((set) => set.id === id);
  if (!savedSet) {
    state.activeSavedSetId = "";
    renderSavedSetOptions();
    return;
  }

  state.filters.accounts = normalizeFilterArray(savedSet.accounts);
  state.filters.campaigns = normalizeFilterArray(savedSet.campaigns);
  state.filters.account = "all";
  state.filters.campaign = "all";
  state.filters.activeAccountsOnly = savedSet.activeAccountsOnly !== false;
  state.filters.activeCampaignsOnly = savedSet.activeCampaignsOnly !== false;
  state.filters.adset = "all";
  state.filters.ad = "all";
  state.activeSavedSetId = savedSet.id;
  state.page = 1;
  saveFilters();
  render();
  elements.dataStatus.textContent = `固定セット「${savedSet.name}」を適用しました。`;
}

function deleteSelectedSet() {
  const id = elements.savedSetSelect.value;
  const savedSet = state.savedSets.find((set) => set.id === id);
  if (!savedSet) return;
  if (!window.confirm(`固定セット「${savedSet.name}」を削除しますか？`)) return;
  state.savedSets = state.savedSets.filter((set) => set.id !== id);
  if (state.activeSavedSetId === id) state.activeSavedSetId = "";
  saveSavedSets();
  render();
  elements.dataStatus.textContent = `固定セット「${savedSet.name}」を削除しました。`;
}

function getRowsForFilterOptions(filterKey) {
  const dependencies = {
    campaign: ["account"],
    adset: ["account", "campaign"],
    ad: ["account", "campaign", "adset"],
    status: ["account", "campaign", "adset", "ad"],
  }[filterKey] || [];
  const selectedAccounts = normalizeFilterArray(state.filters.accounts);
  const selectedCampaigns = normalizeFilterArray(state.filters.campaigns);

  return state.rows.filter((row) => {
    if (state.filters.dateStart && row.date < state.filters.dateStart) return false;
    if (state.filters.dateEnd && row.date > state.filters.dateEnd) return false;
    if (state.filters.activeAccountsOnly !== false && !hasGoogleAdsActivity(row)) return false;
    if (state.filters.activeCampaignsOnly !== false && !isCampaignActive(row)) return false;
    if (dependencies.includes("account") && selectedAccounts.length && !selectedAccounts.includes(row.accountName)) return false;
    if (dependencies.includes("campaign") && selectedCampaigns.length && !selectedCampaigns.includes(row.campaignName)) return false;
    if (dependencies.includes("adset") && state.filters.adset !== "all" && row.adsetName !== state.filters.adset) return false;
    if (dependencies.includes("ad") && state.filters.ad !== "all" && row.adName !== state.filters.ad) return false;
    return true;
  });
}

function syncManualSelectOptions(accountNames) {
  const selectedAccounts = normalizeFilterArray(state.filters.accounts);
  const selectedAccount = selectedAccounts.length === 1 && accountNames.includes(selectedAccounts[0])
    ? selectedAccounts[0]
    : elements.manualAccountInput.value || accountNames[0] || "";
  elements.manualAccountInput.innerHTML = accountNames.length
    ? accountNames.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`).join("")
    : `<option value="">アカウントなし</option>`;
  if (accountNames.includes(selectedAccount)) elements.manualAccountInput.value = selectedAccount;
  syncManualCampaignOptions();
}

function syncManualCampaignOptions() {
  const accountName = elements.manualAccountInput.value;
  const rows = state.rows.filter((row) => {
    if (accountName && row.accountName !== accountName) return false;
    if (state.filters.dateStart && row.date < state.filters.dateStart) return false;
    if (state.filters.dateEnd && row.date > state.filters.dateEnd) return false;
    return true;
  });
  const campaignNames = uniqueValues(rows, "campaignName");
  const selectedCampaigns = normalizeFilterArray(state.filters.campaigns);
  const selectedCampaign = selectedCampaigns.length === 1 && campaignNames.includes(selectedCampaigns[0])
    ? selectedCampaigns[0]
    : elements.manualCampaignInput.value || campaignNames[0] || "";
  elements.manualCampaignInput.innerHTML = campaignNames.length
    ? campaignNames.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`).join("")
    : `<option value="">キャンペーンなし</option>`;
  if (campaignNames.includes(selectedCampaign)) elements.manualCampaignInput.value = selectedCampaign;
}

function renderStatus(filteredCount) {
  const updatedAt = (state.source === "api" || state.source === "seed-cache") && state.api.lastFetchedAt
    ? formatDetailedFetchedAt(state.api.lastFetchedAt)
    : formatDetailedFetchedAt(new Date().toISOString());
  const suffix = state.source === "seed-cache"
    ? "CSV/取込データ表示中"
    : state.source === "api"
    ? "Google Ads API自動連携中"
    : state.source === "csv"
      ? "CSV表示中"
      : state.source === "loading"
        ? "Google Ads API取得中"
      : state.api.checked && state.api.error
        ? `API接続待ち: ${state.api.error}`
      : state.api.checked && !state.api.connected
        ? `Google Ads API認証未設定: ${state.api.missing.join(", ")}`
        : "サンプル表示中";
  elements.dataStatus.textContent = `${formatInteger(filteredCount)}行 / 更新 ${updatedAt} / ${suffix}`;
}

function renderKpis(currentRows) {
  const manualTotals = aggregateManualEntries(getManualEntriesForFilters());
  const realCv = getManualTotal(manualTotals);
  const baseTotals = aggregateRows(currentRows);
  const current = {
    ...baseTotals,
    realCv,
    totalCv: (baseTotals.conversions || 0) + realCv,
    realCpa: realCv ? (baseTotals.spend || 0) / realCv : 0,
  };

  elements.kpiGrid.innerHTML = metricDefinitions
    .map((metric) => {
      const currentValue = current[metric.key] || 0;
      const accent = metric.key === "ctr" ? " accent" : "";
      return `
        <article class="kpi-card">
          <div class="kpi-label">
            <span>${metric.label}</span>
          </div>
          <div class="kpi-value${accent}">${formatMetric(metric.key, currentValue)}</div>
        </article>
      `;
    })
    .join("");
}

function renderPerformanceOverview(rows) {
  const totals = aggregateRows(rows);
  const campaigns = groupCampaignsByAccount(rows);
  const accounts = uniqueValues(rows, "accountName");
  const selectedCampaigns = normalizeFilterArray(state.filters.campaigns);
  const scopeCampaignCount = selectedCampaigns.length || campaigns.length;
  elements.performanceScope.textContent = `${formatInteger(accounts.length)}アカウント / ${formatInteger(scopeCampaignCount)}キャンペーン`;

  elements.performanceOverviewMetrics.innerHTML = performanceOverviewMetrics
    .map((metric) => `
      <article class="overview-metric ${metric.className}">
        <span>${metric.label}</span>
        <strong>${formatOverviewMetric(metric, totals[metric.key] || 0)}</strong>
      </article>
    `)
    .join("");

  renderPerformanceOverviewChart(rows);
}

function renderPerformanceOverviewChart(rows) {
  const dailyRows = aggregateByDate(rows);
  if (!dailyRows.length) {
    elements.performanceOverviewChart.innerHTML = `<div class="chart-empty">表示できるデータがありません</div>`;
    return;
  }

  const width = 1120;
  const height = 300;
  const padding = { top: 24, right: 24, bottom: 36, left: 26 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const scaleX = (index) => padding.left + (dailyRows.length === 1 ? plotWidth / 2 : (plotWidth * index) / (dailyRows.length - 1));
  const scaleY = (value, maxValue) => {
    const range = maxValue || 1;
    return padding.top + plotHeight - (value / range) * plotHeight;
  };
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const y = padding.top + plotHeight - ratio * plotHeight;
    return `<line x1="${padding.left}" x2="${width - padding.right}" y1="${y}" y2="${y}" class="overview-grid-line"></line>`;
  }).join("");

  const series = performanceOverviewMetrics.map((metric) => {
    const values = dailyRows.map((row) => Number(row[metric.key]) || 0);
    const maxValue = Math.max(...values, 0);
    const points = dailyRows.map((row, index) => `${scaleX(index)},${scaleY(Number(row[metric.key]) || 0, maxValue)}`);
    const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point}`).join(" ");
    return `
      <path d="${path}" fill="none" stroke="${metric.color}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"></path>
    `;
  }).join("");

  const legend = performanceOverviewMetrics.map((metric) => `
    <span class="overview-legend-item"><i style="background:${metric.color}"></i>${metric.label}</span>
  `).join("");

  elements.performanceOverviewChart.innerHTML = `
    <div class="overview-legend">${legend}</div>
    <svg class="overview-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="選択キャンペーンの5指標推移">
      ${gridLines}
      ${series}
      <text class="axis-label" x="${padding.left}" y="${height - 10}" text-anchor="start">${formatJapaneseDate(dailyRows[0]?.date || "")}</text>
      <text class="axis-label" x="${width - padding.right}" y="${height - 10}" text-anchor="end">${formatJapaneseDate(dailyRows[dailyRows.length - 1]?.date || "")}</text>
    </svg>
  `;
}

function renderTrendChart(rows) {
  const dailyRows = state.trendMetric === "realCv"
    ? aggregateManualByDate(getManualEntriesForFilters())
    : aggregateByDate(rows);
  const metric = metricDefinitions.find((item) => item.key === state.trendMetric);
  if (!dailyRows.length || !metric) {
    elements.trendChart.innerHTML = `<div class="chart-empty">表示できるデータがありません</div>`;
    return;
  }

  const values = dailyRows.map((row) => row[state.trendMetric] || 0);
  const maxValue = Math.max(...values, 0);
  const minValue = Math.min(...values, 0);
  const paddedMax = maxValue === minValue ? maxValue + 1 : maxValue * 1.12;
  const paddedMin = minValue < 0 ? minValue * 1.12 : 0;
  const width = 860;
  const height = 300;
  const padding = { top: 34, right: 24, bottom: 36, left: 26 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const scaleX = (index) => padding.left + (dailyRows.length === 1 ? plotWidth / 2 : (plotWidth * index) / (dailyRows.length - 1));
  const scaleY = (value) => {
    const range = paddedMax - paddedMin || 1;
    return padding.top + plotHeight - ((value - paddedMin) / range) * plotHeight;
  };
  const points = dailyRows.map((row, index) => `${scaleX(index)},${scaleY(row[state.trendMetric] || 0)}`);
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point}`).join(" ");
  const area = `${path} L ${scaleX(dailyRows.length - 1)},${padding.top + plotHeight} L ${scaleX(0)},${padding.top + plotHeight} Z`;

  elements.trendChart.innerHTML = `
    <svg class="trend-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${metric.label}の日別推移">
      <defs>
        <linearGradient id="trendArea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stop-color="#2f6fdd" stop-opacity="0.18"></stop>
          <stop offset="100%" stop-color="#2f6fdd" stop-opacity="0.10"></stop>
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#trendArea)"></path>
      <path d="${path}" fill="none" stroke="#2f6fdd" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"></path>
      <text x="${padding.left}" y="18" fill="#667085" font-size="12" font-weight="800">最大 ${formatMetric(state.trendMetric, maxValue)}</text>
      <text class="axis-label" x="${padding.left}" y="${height - 10}" text-anchor="start">${dailyRows[0]?.date || ""}</text>
      <text class="axis-label" x="${width - padding.right}" y="${height - 10}" text-anchor="end">${dailyRows[dailyRows.length - 1]?.date || ""}</text>
    </svg>
  `;
}

function renderCampaignPerformance(rows) {
  const campaigns = groupByCampaign(rows).slice(0, 10);
  if (!campaigns.length) {
    elements.campaignPerformance.innerHTML = `<div class="chart-empty">表示できるデータがありません</div>`;
    return;
  }

  const maxSpend = Math.max(...campaigns.map((row) => row.spend), 1);

  elements.campaignPerformance.innerHTML = campaigns
    .map((campaign) => {
      const width = Math.max(3, Math.min(100, (campaign.spend / maxSpend) * 100));
      const manualCv = aggregateManualEntries(
        getManualEntriesForFilters().filter((entry) => entry.campaignName === campaign.campaignName),
      );
      return `
        <article class="campaign-bar-row">
          <div class="campaign-bar-name" title="${escapeHtml(campaign.campaignName)}">${escapeHtml(campaign.campaignName)}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
          <div class="campaign-bar-value" title="Google広告CV ${formatInteger(campaign.conversions)} / 実CV ${formatInteger(getManualTotal(manualCv))}">
            ${formatCurrency(campaign.spend)}
          </div>
        </article>
      `;
    })
    .join("");
}

function renderCampaignComparison(rows) {
  const campaigns = groupCampaignsByAccount(rows);
  const selectedCampaigns = normalizeFilterArray(state.filters.campaigns);
  const campaignCountLabel = selectedCampaigns.length
    ? `${formatInteger(campaigns.length)}件選択`
    : `${formatInteger(campaigns.length)}件表示`;
  elements.campaignCompareScope.innerHTML = `
    <span class="comparison-period">比較期間 ${escapeHtml(getSelectedDateRangeLabel())}</span>
    <span>${escapeHtml(campaignCountLabel)}</span>
  `;

  if (!campaigns.length) {
    elements.campaignComparisonTable.innerHTML = `
      <tbody>
        <tr><td><div class="table-empty">表示できるデータがありません</div></td></tr>
      </tbody>
    `;
    return;
  }

  const maxSpend = Math.max(...campaigns.map((campaign) => campaign.spend), 1);
  const maxClicks = Math.max(...campaigns.map((campaign) => campaign.clicks), 1);
  const maxConversions = Math.max(...campaigns.map((campaign) => campaign.conversions), 1);

  elements.campaignComparisonTable.innerHTML = `
    <thead>
      <tr>
        <th>キャンペーン</th>
        <th>費用</th>
        <th>クリック単価</th>
        <th>クリック数</th>
        <th>コンバージョン単価</th>
        <th>目標コンバージョン単価</th>
        <th>コンバージョン数</th>
      </tr>
    </thead>
    <tbody>
      ${campaigns.map((campaign) => {
        const targetKey = buildCampaignTargetKey(campaign);
        const targetCpa = state.targetCpas[targetKey] || "";
        const isOverTarget = Number(targetCpa) > 0 && campaign.cpa > Number(targetCpa);
        return `
          <tr data-target-cpa-row="${escapeAttribute(targetKey)}" data-current-cpa="${campaign.cpa}">
            <td class="comparison-name-cell">
              <strong title="${escapeAttribute(campaign.campaignName)}">${escapeHtml(campaign.campaignName)}</strong>
              <span title="${escapeAttribute(campaign.accountName)}">${escapeHtml(campaign.accountName)}</span>
            </td>
            <td class="number-cell">
              ${renderComparisonValue(formatCurrency(campaign.spend), (campaign.spend / maxSpend) * 100, "blue")}
            </td>
            <td class="number-cell">${formatCurrency(campaign.cpc)}</td>
            <td class="number-cell">
              ${renderComparisonValue(formatInteger(campaign.clicks), (campaign.clicks / maxClicks) * 100, "amber")}
            </td>
            <td class="number-cell comparison-cpa-cell${isOverTarget ? " is-over-target" : ""}" data-cpa-warning-cell>
              ${renderCpaStatus(campaign.cpa, targetCpa)}
            </td>
            <td class="target-cpa-cell">
              <label class="target-cpa-input-wrap">
                <span>¥</span>
                <input
                  type="number"
                  min="0"
                  step="100"
                  inputmode="numeric"
                  placeholder="例 8000"
                  value="${targetCpa ? escapeAttribute(String(targetCpa)) : ""}"
                  data-target-cpa-input
                  data-target-cpa-key="${escapeAttribute(targetKey)}"
                  data-current-cpa="${campaign.cpa}"
                  aria-label="${escapeAttribute(campaign.campaignName)}の目標コンバージョン単価"
                >
              </label>
            </td>
            <td class="number-cell">
              ${renderComparisonValue(formatNumber(campaign.conversions, campaign.conversions % 1 ? 1 : 0), (campaign.conversions / maxConversions) * 100, "green")}
            </td>
          </tr>
        `;
      }).join("")}
    </tbody>
  `;
}

function handleTargetCpaInput(event) {
  const input = event.target.closest("[data-target-cpa-input]");
  if (!input) return;
  const key = cleanText(input.dataset.targetCpaKey);
  if (!key) return;
  const value = Math.max(0, Math.round(Number(input.value) || 0));
  if (value > 0) {
    state.targetCpas[key] = value;
  } else {
    delete state.targetCpas[key];
  }
  saveTargetCpas();
  updateTargetCpaWarning(input);
}

function updateTargetCpaWarning(input) {
  const row = input.closest("[data-target-cpa-row]");
  const cell = row?.querySelector("[data-cpa-warning-cell]");
  if (!row || !cell) return;
  const currentCpa = Number(input.dataset.currentCpa || row.dataset.currentCpa) || 0;
  const targetCpa = Math.max(0, Math.round(Number(input.value) || 0));
  const isOverTarget = targetCpa > 0 && currentCpa > targetCpa;
  cell.classList.toggle("is-over-target", isOverTarget);
  cell.innerHTML = renderCpaStatus(currentCpa, targetCpa);
}

function renderCpaStatus(currentCpa, targetCpa) {
  const isOverTarget = Number(targetCpa) > 0 && Number(currentCpa) > Number(targetCpa);
  return `
    <div class="cpa-status">
      <strong>${formatCurrency(currentCpa)}</strong>
      ${isOverTarget ? `<span>目標超過 注意</span>` : ""}
    </div>
  `;
}

function renderComparisonValue(value, width, tone) {
  const safeWidth = Math.max(2, Math.min(100, Number.isFinite(width) ? width : 0));
  return `
    <div class="comparison-value">
      <strong>${value}</strong>
      <span class="comparison-track"><i class="${tone}" style="width:${safeWidth}%"></i></span>
    </div>
  `;
}

function renderBarMetric(label, value, width, tone) {
  const safeWidth = Math.max(3, Math.min(100, Number.isFinite(width) ? width : 0));
  return `
    <div class="bar-metric">
      <div class="bar-label"><span>${label}</span><strong>${value}</strong></div>
      <div class="bar-track"><div class="bar-fill ${tone}" style="width:${safeWidth}%"></div></div>
    </div>
  `;
}

function renderManualConversions(filteredRows) {
  const entries = getManualEntriesForFilters();
  const manualTotals = aggregateManualEntries(entries);
  const googleAdsCv = filteredRows.reduce((sum, row) => sum + (Number(row.conversions) || 0), 0);
  const manualTotal = getManualTotal(manualTotals);
  const cards = [
    ["Google広告CV", googleAdsCv],
    ["実CV合計", manualTotal],
    ["総CV", googleAdsCv + manualTotal],
    ["LINE登録", manualTotals.lineCv],
    ["電話", manualTotals.phoneCv],
    ["メール", manualTotals.emailCv],
    ["フォーム", manualTotals.formCv],
    ["その他", manualTotals.otherCv],
  ];
  elements.manualSummary.innerHTML = cards
    .map(([label, value]) => `
      <article class="manual-summary-card">
        <span>${label}</span>
        <strong>${formatInteger(value)}</strong>
      </article>
    `)
    .join("");

  const googleAdsCvByKey = new Map();
  filteredRows.forEach((row) => {
    const key = buildManualKey(row.date, row.accountName, row.campaignName);
    googleAdsCvByKey.set(key, (googleAdsCvByKey.get(key) || 0) + (Number(row.conversions) || 0));
  });

  const rows = [...entries].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate) return byDate;
    return `${a.accountName}${a.campaignName}`.localeCompare(`${b.accountName}${b.campaignName}`, "ja");
  });

  const body = rows.length
    ? rows.map((entry) => {
        const key = buildManualKey(entry.date, entry.accountName, entry.campaignName);
        const entryManualTotal = getManualTotal(entry);
        const entryGoogleAdsCv = googleAdsCvByKey.get(key) || 0;
        return `
          <tr>
            <td>${escapeHtml(entry.date)}</td>
            <td>${escapeHtml(entry.accountName)}</td>
            <td>${escapeHtml(entry.campaignName)}</td>
            <td class="number-cell">${formatInteger(entryGoogleAdsCv)}</td>
            <td class="number-cell">${formatInteger(entry.lineCv)}</td>
            <td class="number-cell">${formatInteger(entry.phoneCv)}</td>
            <td class="number-cell">${formatInteger(entry.emailCv)}</td>
            <td class="number-cell">${formatInteger(entry.formCv)}</td>
            <td class="number-cell">${formatInteger(entry.otherCv)}</td>
            <td class="number-cell">${formatInteger(entryManualTotal)}</td>
            <td class="number-cell">${formatInteger(entryGoogleAdsCv + entryManualTotal)}</td>
            <td>${escapeHtml(entry.memo || "-")}</td>
            <td><button type="button" class="delete-entry-button" data-delete-manual-id="${escapeAttribute(entry.id)}">削除</button></td>
          </tr>
        `;
      }).join("")
    : `<tr><td colspan="13"><div class="table-empty">この期間の実CV入力はまだありません</div></td></tr>`;

  elements.manualTable.innerHTML = `
    <thead>
      <tr>
        <th>日付</th>
        <th>アカウント</th>
        <th>キャンペーン</th>
        <th>Google広告CV</th>
        <th>LINE登録</th>
        <th>電話</th>
        <th>メール</th>
        <th>フォーム</th>
        <th>その他</th>
        <th>実CV合計</th>
        <th>総CV</th>
        <th>メモ</th>
        <th></th>
      </tr>
    </thead>
    <tbody>${body}</tbody>
  `;
}

async function saveManualEntry() {
  const date = elements.manualDateInput.value;
  const accountName = elements.manualAccountInput.value;
  const campaignName = elements.manualCampaignInput.value;
  if (!date || !accountName || !campaignName) {
    elements.dataStatus.textContent = "手入力CVの日付・アカウント・キャンペーンを選んでください。";
    return;
  }
  const entry = normalizeManualEntry({
    id: buildManualKey(date, accountName, campaignName),
    date,
    accountName,
    campaignName,
    lineCv: elements.manualLineInput.value,
    phoneCv: elements.manualPhoneInput.value,
    emailCv: elements.manualEmailInput.value,
    formCv: elements.manualFormInput.value,
    otherCv: elements.manualOtherInput.value,
    memo: elements.manualMemoInput.value,
    updatedAt: new Date().toISOString(),
  });
  if (!entry) {
    elements.dataStatus.textContent = "実CVの日付・アカウント・キャンペーンを確認してください。";
    return;
  }
  elements.manualSaveBtn.disabled = true;
  try {
    const response = await fetch("./api/manual-cv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "保存に失敗しました");
    state.manualEntries = Array.isArray(payload.entries)
      ? payload.entries.map(normalizeManualEntry).filter(Boolean)
      : [...state.manualEntries.filter((item) => item.id !== entry.id), entry];
    localStorage.removeItem(STORAGE_MANUAL_CV_KEY);
  } catch (error) {
    console.error(error);
    elements.dataStatus.textContent = `実CV保存エラー: ${error.message}`;
    return;
  } finally {
    elements.manualSaveBtn.disabled = false;
  }
  elements.manualLineInput.value = "0";
  elements.manualPhoneInput.value = "0";
  elements.manualEmailInput.value = "0";
  elements.manualFormInput.value = "0";
  elements.manualOtherInput.value = "0";
  elements.manualMemoInput.value = "";
  render();
}

async function deleteManualEntry(id) {
  try {
    const response = await fetch(`./api/manual-cv?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "削除に失敗しました");
    state.manualEntries = Array.isArray(payload.entries)
      ? payload.entries.map(normalizeManualEntry).filter(Boolean)
      : state.manualEntries.filter((entry) => entry.id !== id);
    localStorage.removeItem(STORAGE_MANUAL_CV_KEY);
    render();
  } catch (error) {
    console.error(error);
    elements.dataStatus.textContent = `実CV削除エラー: ${error.message}`;
  }
}

function getManualEntriesForFilters() {
  const selectedAccounts = normalizeFilterArray(state.filters.accounts);
  const selectedCampaigns = normalizeFilterArray(state.filters.campaigns);
  return state.manualEntries.filter((entry) => {
    if (state.filters.dateStart && entry.date < state.filters.dateStart) return false;
    if (state.filters.dateEnd && entry.date > state.filters.dateEnd) return false;
    if (selectedAccounts.length && !selectedAccounts.includes(entry.accountName)) return false;
    if (selectedCampaigns.length && !selectedCampaigns.includes(entry.campaignName)) return false;
    if (state.filters.search) {
      const haystack = [entry.date, entry.accountName, entry.campaignName, entry.memo].join(" ").toLowerCase();
      if (!haystack.includes(state.filters.search.toLowerCase())) return false;
    }
    return true;
  });
}

function aggregateManualEntries(entries) {
  return entries.reduce(
    (acc, entry) => {
      acc.lineCv += entry.lineCv;
      acc.phoneCv += entry.phoneCv;
      acc.emailCv += entry.emailCv;
      acc.formCv += entry.formCv;
      acc.otherCv += entry.otherCv;
      return acc;
    },
    { lineCv: 0, phoneCv: 0, emailCv: 0, formCv: 0, otherCv: 0 },
  );
}

function aggregateManualByDate(entries) {
  const map = new Map();
  entries.forEach((entry) => {
    if (!entry.date) return;
    if (!map.has(entry.date)) {
      map.set(entry.date, { date: entry.date, realCv: 0 });
    }
    map.get(entry.date).realCv += getManualTotal(entry);
  });
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function getManualTotal(entry) {
  return (Number(entry.lineCv) || 0)
    + (Number(entry.phoneCv) || 0)
    + (Number(entry.emailCv) || 0)
    + (Number(entry.formCv) || 0)
    + (Number(entry.otherCv) || 0);
}

function normalizeManualEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const date = parseDateValue(entry.date);
  const accountName = cleanText(entry.accountName);
  const campaignName = cleanText(entry.campaignName);
  if (!date || !accountName || !campaignName) return null;
  return {
    id: cleanText(entry.id) || buildManualKey(date, accountName, campaignName),
    date,
    accountId: cleanText(entry.accountId),
    accountName,
    campaignId: cleanText(entry.campaignId),
    campaignName,
    lineCv: Math.max(0, Math.round(Number(entry.lineCv) || 0)),
    phoneCv: Math.max(0, Math.round(Number(entry.phoneCv) || 0)),
    emailCv: Math.max(0, Math.round(Number(entry.emailCv) || 0)),
    formCv: Math.max(0, Math.round(Number(entry.formCv) || 0)),
    otherCv: Math.max(0, Math.round(Number(entry.otherCv) || 0)),
    memo: cleanText(entry.memo),
    updatedAt: cleanText(entry.updatedAt) || new Date().toISOString(),
  };
}

function buildManualKey(date, accountName, campaignName) {
  return [date, accountName || "-", campaignName || "-"].map((value) => String(value).trim()).join("||");
}

function getDetailRows(rows) {
  const mode = state.detailMode === "ad" ? "ad" : "adset";
  const manualByKey = new Map();
  getManualEntriesForFilters().forEach((entry) => {
    const key = buildManualKey(entry.date, entry.accountName, entry.campaignName);
    const current = manualByKey.get(key) || {
      lineCv: 0,
      phoneCv: 0,
      emailCv: 0,
      formCv: 0,
      otherCv: 0,
      memo: "",
    };
    current.lineCv += entry.lineCv || 0;
    current.phoneCv += entry.phoneCv || 0;
    current.emailCv += entry.emailCv || 0;
    current.formCv += entry.formCv || 0;
    current.otherCv += entry.otherCv || 0;
    current.memo = [current.memo, entry.memo].filter(Boolean).join(" / ");
    manualByKey.set(key, current);
  });

  const map = new Map();
  rows.forEach((row) => {
    const month = (row.date || "").slice(0, 7) || state.selectedMonth || "-";
    const parts = mode === "ad"
      ? [row.date, row.accountName, row.campaignName, row.adsetName, row.adName, row.status]
      : [row.date, row.accountName, row.campaignName, row.adsetName];
    const key = parts.map((part) => part || "-").join("||");
    if (!map.has(key)) {
      const manualKey = buildManualKey(row.date, row.accountName, row.campaignName);
      const manual = manualByKey.get(manualKey) || {};
      map.set(key, {
        month,
        date: row.date || "-",
        accountName: row.accountName || "-",
        campaignName: row.campaignName || "-",
        adsetName: row.adsetName || "-",
        adName: row.adName || "-",
        status: row.status || "-",
        budgetType: row.budgetType || "-",
        currentBudget: 0,
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
        lineCv: manual.lineCv || 0,
        phoneCv: manual.phoneCv || 0,
        emailCv: manual.emailCv || 0,
        formCv: manual.formCv || 0,
        otherCv: manual.otherCv || 0,
        memo: manual.memo || "",
      });
    }
    const item = map.get(key);
    item.currentBudget = Math.max(item.currentBudget || 0, Number(row.currentBudget) || 0);
    if ((!item.budgetType || item.budgetType === "-") && row.budgetType) item.budgetType = row.budgetType;
    item.spend += row.spend || 0;
    item.impressions += row.impressions || 0;
    item.reach += row.reach || 0;
    item.clicks += row.clicks || 0;
    item.conversions += row.conversions || 0;
    item.revenue += row.revenue || 0;
  });

  return [...map.values()].map((row) => {
    const completed = completeMetrics(row);
    const realCv = getManualTotal(row);
    return {
      ...completed,
      realCv,
    };
  });
}

function renderTable(rows) {
  const tableColumns = detailTableColumns[state.detailMode] || detailTableColumns.adset;
  const detailRows = getDetailRows(rows);
  const sortedRows = getSortedRows(detailRows);
  const totalRows = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / state.pageSize));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const start = (state.page - 1) * state.pageSize;
  const pageRows = sortedRows.slice(start, start + state.pageSize);

  const headerHtml = tableColumns
    .map((column) => {
      const active = state.sort.key === column.key;
      const arrow = active ? (state.sort.direction === "asc" ? "▲" : "▼") : "";
      return `<th><button type="button" class="sort-button" data-sort-key="${column.key}">${column.label}<span>${arrow}</span></button></th>`;
    })
    .join("");

  const bodyHtml = pageRows.length
    ? pageRows
        .map((row) => {
          const cells = tableColumns
            .map((column) => {
              const value = row[column.key];
              const isNumber = ["currency", "integer", "percent"].includes(column.type);
              return `<td class="${isNumber ? "number-cell" : ""}">${formatTableCell(column, value)}</td>`;
            })
            .join("");
          return `<tr>${cells}</tr>`;
        })
        .join("")
    : `<tr><td colspan="${tableColumns.length}"><div class="table-empty">表示できるデータがありません</div></td></tr>`;

  elements.dataTable.innerHTML = `
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  `;

  const visibleStart = totalRows === 0 ? 0 : start + 1;
  const visibleEnd = Math.min(start + state.pageSize, totalRows);
  elements.pageInfo.textContent = `${formatInteger(visibleStart)}-${formatInteger(visibleEnd)} / ${formatInteger(totalRows)}`;
  elements.summaryCount.textContent = `${formatInteger(totalRows)}件`;
  elements.prevPageBtn.disabled = state.page <= 1;
  elements.nextPageBtn.disabled = state.page >= totalPages;
}

function formatTableCell(column, value) {
  if (column.type === "status") {
    const label = value || "-";
    const className = isEnabledStatus(label)
      ? "active"
      : isPausedStatus(label)
        ? "paused"
        : "";
    return `<span class="status-pill ${className}">${escapeHtml(label)}</span>`;
  }
  if (column.type === "currency") return formatCurrency(Number(value) || 0);
  if (column.type === "integer") return formatInteger(Number(value) || 0);
  if (column.type === "percent") return formatPercent(Number(value) || 0);
  return escapeHtml(value || "-");
}

function buildChange(metric, currentValue, previousValue) {
  const diff = currentValue - previousValue;
  const hasPrevious = Math.abs(previousValue) > 0.000001;
  if (!hasPrevious) {
    return { className: "neutral", diffLabel: "前期間比 -", rateLabel: "前期間なし" };
  }
  const pct = hasPrevious ? (diff / Math.abs(previousValue)) * 100 : null;
  const improved = metric.lowerIsBetter ? diff <= 0 : diff >= 0;
  const className = improved ? "good" : "bad";
  const sign = diff > 0 ? "+" : "";
  const diffLabel = `前期間比 ${sign}${formatMetric(metric.key, diff)}`;
  const rateLabel = pct === null ? "前期間なし" : `${pct > 0 ? "+" : ""}${formatNumber(pct, 1)}%`;
  return { className, diffLabel, rateLabel };
}

function getFilteredRows(customFilters = state.filters) {
  return state.rows.filter((row) => doesRowMatchFilters(row, customFilters, true));
}

function getPreviousPeriodRows() {
  if (!state.filters.dateStart || !state.filters.dateEnd) return [];
  const start = parseIsoDate(state.filters.dateStart);
  const end = parseIsoDate(state.filters.dateEnd);
  if (!start || !end || end < start) return [];

  const days = Math.floor((end - start) / 86400000) + 1;
  const previousEnd = addDays(start, -1);
  const previousStart = addDays(previousEnd, -(days - 1));
  const filters = {
    ...state.filters,
    dateStart: toIsoDate(previousStart),
    dateEnd: toIsoDate(previousEnd),
  };
  return state.rows.filter((row) => doesRowMatchFilters(row, filters, true));
}

function doesRowMatchFilters(row, filters, includeDate) {
  const selectedAccounts = normalizeFilterArray(filters.accounts);
  const selectedCampaigns = normalizeFilterArray(filters.campaigns);
  if (includeDate && filters.dateStart && row.date < filters.dateStart) return false;
  if (includeDate && filters.dateEnd && row.date > filters.dateEnd) return false;
  if (filters.activeAccountsOnly !== false && !hasGoogleAdsActivity(row)) return false;
  if (filters.activeCampaignsOnly !== false && !isCampaignActive(row)) return false;
  if (selectedAccounts.length && !selectedAccounts.includes(row.accountName)) return false;
  if (selectedCampaigns.length && !selectedCampaigns.includes(row.campaignName)) return false;
  if (filters.adset !== "all" && row.adsetName !== filters.adset) return false;
  if (filters.ad !== "all" && row.adName !== filters.ad) return false;
  if (filters.status !== "all" && (row.status || "-") !== filters.status) return false;
  if (filters.cpaMax !== "" && row.cpa > Number(filters.cpaMax)) return false;
  if (filters.roasMin !== "" && row.roas < Number(filters.roasMin)) return false;
  if (filters.search) {
    const haystack = [row.date, row.accountName, row.campaignName, row.adsetName, row.adName, row.status]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(filters.search.toLowerCase())) return false;
  }
  return true;
}

function hasGoogleAdsActivity(row) {
  return [
    row.spend,
    row.cost,
    row.impressions,
    row.clicks,
    row.conversions,
    row.revenue,
    row.conversionValue,
  ].some((value) => Number(value) > 0);
}

function isCampaignActive(row) {
  return isEnabledStatus(row.campaignStatus || row.status);
}

function isEnabledStatus(value) {
  const normalized = normalizeStatusText(value);
  return normalized === "enabled" ||
    normalized === "active" ||
    normalized.includes("eligible") ||
    normalized.includes("serving") ||
    normalized.includes("配信") ||
    normalized.includes("有効") ||
    normalized.includes("運用中");
}

function isPausedStatus(value) {
  const normalized = normalizeStatusText(value);
  return normalized.includes("paused") ||
    normalized.includes("pause") ||
    normalized.includes("停止") ||
    normalized.includes("休止");
}

function normalizeStatusText(value) {
  return String(value || "").trim().toLowerCase();
}

function getSortedRows(rows) {
  const key = state.sort.key;
  const direction = state.sort.direction === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    const aValue = a[key] ?? "";
    const bValue = b[key] ?? "";
    if (typeof aValue === "number" && typeof bValue === "number") {
      return (aValue - bValue) * direction;
    }
    return String(aValue).localeCompare(String(bValue), "ja") * direction;
  });
}

function aggregateRows(rows) {
  const totals = rows.reduce(
    (acc, row) => {
      acc.spend += row.spend || 0;
      acc.impressions += row.impressions || 0;
      acc.reach += row.reach || 0;
      acc.clicks += row.clicks || 0;
      acc.conversions += row.conversions || 0;
      acc.revenue += row.revenue || 0;
      return acc;
    },
    {
      spend: 0,
      impressions: 0,
      reach: 0,
      clicks: 0,
      conversions: 0,
      revenue: 0,
    },
  );
  const budgetMap = new Map();
  rows.forEach((row) => {
    const budget = Number(row.currentBudget) || 0;
    if (!budget) return;
    const key = row.adsetId || `${row.accountId || row.accountName || "-"}::${row.adsetName || "-"}`;
    budgetMap.set(key, Math.max(budgetMap.get(key) || 0, budget));
  });
  totals.currentBudget = [...budgetMap.values()].reduce((sum, value) => sum + value, 0);
  return completeMetrics(totals);
}

function aggregateByDate(rows) {
  const map = new Map();
  rows.forEach((row) => {
    if (!row.date) return;
    if (!map.has(row.date)) {
      map.set(row.date, {
        date: row.date,
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
      });
    }
    const item = map.get(row.date);
    item.spend += row.spend || 0;
    item.impressions += row.impressions || 0;
    item.reach += row.reach || 0;
    item.clicks += row.clicks || 0;
    item.conversions += row.conversions || 0;
    item.revenue += row.revenue || 0;
  });
  return [...map.values()]
    .map((item) => completeMetrics(item))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function groupByCampaign(rows) {
  const map = new Map();
  rows.forEach((row) => {
    const key = row.campaignName || "(未設定)";
    if (!map.has(key)) {
      map.set(key, {
        campaignName: key,
        spend: 0,
        impressions: 0,
        reach: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
        rowCount: 0,
        ads: new Set(),
      });
    }
    const item = map.get(key);
    item.spend += row.spend || 0;
    item.impressions += row.impressions || 0;
    item.reach += row.reach || 0;
    item.clicks += row.clicks || 0;
    item.conversions += row.conversions || 0;
    item.revenue += row.revenue || 0;
    item.rowCount += 1;
    item.ads.add(row.adName || "(未設定)");
  });

  return [...map.values()]
    .map((item) => {
      const completed = completeMetrics(item);
      return {
        ...completed,
        campaignName: item.campaignName,
        rowCount: item.rowCount,
        activeAds: item.ads.size,
      };
    })
    .sort((a, b) => b.spend - a.spend);
}

function getSelectedDateRangeLabel() {
  const start = state.filters.dateStart ? formatJapaneseDate(state.filters.dateStart) : "";
  const end = state.filters.dateEnd ? formatJapaneseDate(state.filters.dateEnd) : "";
  if (start && end && start !== end) return `${start}〜${end}`;
  return start || end || "未指定";
}

function buildCampaignTargetKey(campaign) {
  return [campaign.accountName || "-", campaign.campaignName || "-"].map((value) => cleanText(value)).join("||");
}

function groupCampaignsByAccount(rows) {
  const map = new Map();
  rows.forEach((row) => {
    const key = [row.accountName || "-", row.campaignName || "(未設定)"].join("||");
    if (!map.has(key)) {
      map.set(key, {
        accountName: row.accountName || "-",
        campaignName: row.campaignName || "(未設定)",
        spend: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        revenue: 0,
        currentBudget: 0,
      });
    }
    const item = map.get(key);
    item.spend += row.spend || 0;
    item.impressions += row.impressions || 0;
    item.clicks += row.clicks || 0;
    item.conversions += row.conversions || 0;
    item.revenue += row.revenue || 0;
    item.currentBudget = Math.max(item.currentBudget || 0, Number(row.currentBudget) || 0);
  });

  return [...map.values()]
    .map((item) => completeMetrics(item))
    .sort((a, b) => b.spend - a.spend);
}

function completeMetrics(row) {
  const spend = Number(row.spend ?? row.cost) || 0;
  const impressions = Number(row.impressions) || 0;
  const clicks = Number(row.clicks) || 0;
  const conversions = Number(row.conversions) || 0;
  const revenue = Number(row.revenue ?? row.conversionValue) || 0;
  return {
    ...row,
    spend,
    cost: spend,
    currentBudget: Number(row.currentBudget) || 0,
    budgetType: cleanText(row.budgetType) || "-",
    impressions,
    reach: Number(row.reach) || 0,
    clicks,
    conversions,
    revenue,
    conversionValue: revenue,
    adGroupId: cleanText(row.adGroupId || row.adsetId),
    adGroupName: cleanText(row.adGroupName || row.adsetName),
    ctr: safeDivide(clicks, impressions) * 100,
    cpc: safeDivide(spend, clicks),
    cpm: safeDivide(spend, impressions) * 1000,
    cvr: safeDivide(conversions, clicks) * 100,
    cpa: safeDivide(spend, conversions),
    roas: safeDivide(revenue, spend) * 100,
  };
}

function safeDivide(numerator, denominator) {
  return denominator ? numerator / denominator : 0;
}

async function handleCsvUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const text = await readTextFile(file);
    const parsedRows = parseGoogleAdsCsv(text);
    if (!parsedRows.length) {
      elements.dataStatus.textContent = "CSVを読み取れませんでした。列名とデータ行を確認してください。";
      return;
    }

    state.rows = parsedRows;
    state.source = "csv";
    const range = getDateBounds(state.rows);
    state.filters = {
      ...state.filters,
      dateStart: range.start,
      dateEnd: range.end,
      account: "all",
      accounts: [],
      activeAccountsOnly: true,
      campaign: "all",
      campaigns: [],
      activeCampaignsOnly: true,
      adset: "all",
      ad: "all",
      status: "all",
      cpaMax: "",
      roasMin: "",
      search: "",
    };
    state.page = 1;
    localStorage.setItem(STORAGE_ROWS_KEY, JSON.stringify(state.rows));
    saveFilters();
    render();
  } catch (error) {
    console.error(error);
    elements.dataStatus.textContent = "CSV読み込み中にエラーが発生しました。";
  } finally {
    event.target.value = "";
  }
}

async function readTextFile(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder("utf-16le").decode(buffer);
  }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder("utf-16be").decode(buffer);
  }
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  const replacementCount = (utf8.match(/\uFFFD/g) || []).length;
  if (replacementCount > 0 && "TextDecoder" in window) {
    try {
      return new TextDecoder("shift-jis").decode(buffer);
    } catch (error) {
      return utf8;
    }
  }
  return utf8;
}

function parseGoogleAdsCsv(text) {
  const cleanText = text.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return [];
  const delimiter = detectDelimiter(cleanText);
  const rows = parseDelimitedText(cleanText, delimiter).filter((row) => row.some((cell) => String(cell).trim() !== ""));
  const headerIndex = findGoogleAdsHeaderRow(rows);
  if (headerIndex < 0 || rows.length <= headerIndex + 1) return [];
  const fallbackDate = getGoogleAdsCsvFallbackDate(rows.slice(0, headerIndex));
  const headers = rows[headerIndex].map((header) => String(header || "").trim());
  const index = buildColumnIndex(headers);
  return rows
    .slice(headerIndex + 1)
    .map((cells) => normalizeCsvRow(cells, index, { fallbackDate }))
    .filter(Boolean);
}

function findGoogleAdsHeaderRow(rows) {
  return rows.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    return headers.includes(normalizeHeader("キャンペーン")) &&
      headers.includes(normalizeHeader("費用")) &&
      (headers.includes(normalizeHeader("広告")) || headers.includes(normalizeHeader("広告名")));
  });
}

function getGoogleAdsCsvFallbackDate(rows) {
  const joined = rows.flat().map(cleanText).join(" ");
  const range = joined.match(/(\d{4}年\d{1,2}月\d{1,2}日)\s*[-〜～]\s*(\d{4}年\d{1,2}月\d{1,2}日)/);
  if (range) return parseDateValue(range[2]);
  return "";
}

function detectDelimiter(text) {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim()) || "";
  const delimiters = [",", "\t", ";"];
  return delimiters
    .map((delimiter) => ({ delimiter, count: parseDelimitedText(firstLine, delimiter)[0].length }))
    .sort((a, b) => b.count - a.count)[0].delimiter;
}

function parseDelimitedText(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === "\"") {
      if (inQuotes && next === "\"") {
        field += "\"";
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === delimiter && !inQuotes) {
      row.push(field);
      field = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }

    field += char;
  }

  row.push(field);
  rows.push(row);
  return rows;
}

function buildColumnIndex(headers) {
  return Object.fromEntries(
    Object.entries(csvAliases).map(([field, aliases]) => [field, findColumnIndex(headers, aliases, field)]),
  );
}

function findColumnIndex(headers, aliases, field) {
  const normalizedHeaders = headers.map(normalizeHeader);
  const normalizedAliases = aliases.map(normalizeHeader);
  for (const alias of normalizedAliases) {
    const exactIndex = normalizedHeaders.indexOf(alias);
    if (exactIndex !== -1) return exactIndex;
  }

  const allowShortFuzzy = ["ctr", "cpc", "cpm", "cvr", "cpa", "roas"].includes(field);
  for (let i = 0; i < normalizedHeaders.length; i += 1) {
    const header = normalizedHeaders[i];
    for (const alias of normalizedAliases) {
      if (alias.length < (allowShortFuzzy ? 3 : 4)) continue;
      if (header.includes(alias) || alias.includes(header)) return i;
    }
  }
  return -1;
}

function normalizeCsvRow(cells, index, options = {}) {
  if (cells.some((cell) => cleanText(cell).startsWith("合計:"))) return null;
  const get = (field) => {
    const columnIndex = index[field];
    return columnIndex >= 0 ? cells[columnIndex] : "";
  };
  const date = parseDateValue(get("date")) || options.fallbackDate || "";
  const spend = parseNumber(get("spend"));
  const currentBudget = parseNumber(get("currentBudget"));
  const impressions = parseNumber(get("impressions"));
  const reach = parseNumber(get("reach"));
  const clicks = parseNumber(get("clicks"));
  const conversions = parseNumber(get("conversions"));
  const revenue = parseNumber(get("revenue"));

  const row = {
    accountId: cleanText(get("accountId")) || "",
    accountName: cleanText(get("accountName")) || "CSVアップロード",
    date,
    campaignName: cleanText(get("campaignName")) || "(未設定キャンペーン)",
    adGroupName: cleanText(get("adsetName")) || "(未設定広告グループ)",
    adsetName: cleanText(get("adsetName")) || "(未設定広告グループ)",
    adName: cleanText(get("adName")) || "(未設定広告)",
    campaignStatus: cleanText(get("status")) || "-",
    adGroupStatus: cleanText(get("status")) || "-",
    adStatus: cleanText(get("status")) || "-",
    status: cleanText(get("status")) || "-",
    spend,
    currentBudget,
    budgetType: cleanText(get("budgetType")) || "-",
    impressions,
    reach,
    clicks,
    conversions,
    revenue,
    ctr: parseNumber(get("ctr")),
    cpc: parseNumber(get("cpc")),
    cpm: parseNumber(get("cpm")),
    cvr: parseNumber(get("cvr")),
    cpa: parseNumber(get("cpa")),
    roas: parseNumber(get("roas")),
  };

  if (!row.date && !row.campaignName && !row.adName) return null;

  const calculated = completeMetrics(row);
  return {
    ...calculated,
    ctr: row.ctr || calculated.ctr,
    cpc: row.cpc || calculated.cpc,
    cpm: row.cpm || calculated.cpm,
    cvr: row.cvr || calculated.cvr,
    cpa: row.cpa || calculated.cpa,
    roas: row.roas || calculated.roas,
  };
}

function normalizeStoredRow(row) {
  if (!row || typeof row !== "object") return null;
  const adGroupId = cleanText(row.adGroupId || row.adsetId) || "";
  const adGroupName = cleanText(row.adGroupName || row.adsetName) || "(未設定広告グループ)";
  const spend = Number(row.spend ?? row.cost) || 0;
  const revenue = Number(row.revenue ?? row.conversionValue) || 0;
  return completeMetrics({
    accountId: cleanText(row.accountId) || "",
    accountName: cleanText(row.accountName) || "Google広告アカウント",
    campaignId: cleanText(row.campaignId) || "",
    campaignStatus: cleanText(row.campaignStatus || row.status) || "-",
    adGroupId,
    adGroupName,
    adGroupStatus: cleanText(row.adGroupStatus || row.status) || "-",
    adsetId: adGroupId,
    adId: cleanText(row.adId) || "",
    adStatus: cleanText(row.adStatus || row.status) || "-",
    date: parseDateValue(row.date),
    campaignName: cleanText(row.campaignName) || "(未設定キャンペーン)",
    adsetName: adGroupName,
    adName: cleanText(row.adName || row.adType) || "(未設定広告)",
    adType: cleanText(row.adType),
    status: cleanText(row.status || row.adStatus || row.adGroupStatus || row.campaignStatus) || "-",
    spend,
    cost: spend,
    currentBudget: Number(row.currentBudget) || 0,
    budgetType: cleanText(row.budgetType) || "-",
    impressions: Number(row.impressions) || 0,
    reach: Number(row.reach) || 0,
    clicks: Number(row.clicks) || 0,
    conversions: Number(row.conversions) || 0,
    revenue,
    conversionValue: revenue,
  });
}

function resetToSampleData() {
  localStorage.removeItem(STORAGE_ROWS_KEY);
  state.rows = [];
  state.source = state.api.connected ? "loading" : "sample";
  clearFilters(false);
  const range = getMonthRange(state.selectedMonth);
  state.filters.dateStart = range.start;
  state.filters.dateEnd = range.end;
  state.page = 1;
  saveFilters();
  render();
  if (state.api.connected) fetchGoogleAdsApiRows({ refresh: true });
}

function clearFilters(shouldRender = true) {
  const range = getDateBounds(state.rows);
  state.filters = {
    dateStart: range.start,
    dateEnd: range.end,
    account: "all",
    accounts: [],
    activeAccountsOnly: true,
    campaign: "all",
    campaigns: [],
    activeCampaignsOnly: true,
    adset: "all",
    ad: "all",
    status: "all",
    cpaMax: "",
    roasMin: "",
    search: "",
  };
  state.activeSavedSetId = "";
  state.page = 1;
  saveFilters();
  if (shouldRender) render();
}

function exportCurrentCsv() {
  const rows = getSortedRows(getDetailRows(getFilteredRows()));
  const csv = buildCsvContent(rows);
  downloadCsv(csv, `google-ads-dashboard-${new Date().toISOString().slice(0, 10)}.csv`);
}

function exportSelectedCampaignCsv() {
  const campaigns = groupCampaignsByAccount(getFilteredRows());
  if (!campaigns.length) {
    elements.dataStatus.textContent = "CSV出力できるキャンペーンがありません。アカウントやキャンペーンのチェックを確認してください。";
    return;
  }
  const headers = [
    "開始日",
    "終了日",
    "アカウント",
    "キャンペーン",
    "予算",
    "費用",
    "クリック単価",
    "クリック数",
    "コンバージョン単価",
    "目標コンバージョン単価",
    "目標超過",
    "コンバージョン数",
    "表示回数",
    "CTR",
    "CVR",
    "コンバージョン値",
    "ROAS",
  ];
  const lines = [
    headers,
    ...campaigns.map((campaign) => {
      const targetCpa = state.targetCpas[buildCampaignTargetKey(campaign)] || 0;
      return [
        state.filters.dateStart || "",
        state.filters.dateEnd || "",
        campaign.accountName,
        campaign.campaignName,
        Math.round(Number(campaign.currentBudget) || 0),
        Math.round(campaign.spend),
        Math.round(campaign.cpc),
        Math.round(campaign.clicks),
        Math.round(campaign.cpa),
        targetCpa || "",
        targetCpa > 0 && campaign.cpa > targetCpa ? "目標超過" : "",
        formatNumber(campaign.conversions, campaign.conversions % 1 ? 1 : 0),
        Math.round(campaign.impressions),
        formatNumber(campaign.ctr, 2),
        formatNumber(campaign.cvr, 2),
        Math.round(campaign.revenue),
        formatNumber(campaign.roas, 2),
      ];
    }),
  ];
  const csv = lines.map((line) => line.map(csvEscape).join(",")).join("\n");
  const dateLabel = [state.filters.dateStart, state.filters.dateEnd].filter(Boolean).join("_");
  const filename = `google-ads-selected-campaigns-${dateLabel || new Date().toISOString().slice(0, 10)}.csv`;
  showCsvOutput(csv, filename);
  downloadCsv(csv, filename);
  elements.dataStatus.textContent = `${formatInteger(campaigns.length)}件の選択キャンペーンCSVを出力しました。`;
}

function showCsvOutput(csv, filename) {
  state.lastCsv = { content: csv, filename };
  elements.csvOutputFilename.textContent = filename;
  elements.csvOutputText.value = csv;
  elements.csvOutputPanel.hidden = false;
}

function downloadCsv(csv, filename) {
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function buildCsvContent(rows) {
  const tableColumns = detailTableColumns[state.detailMode] || detailTableColumns.adset;
  const headers = tableColumns.map((column) => column.label);
  const lines = [
    headers,
    ...rows.map((row) => tableColumns.map((column) => rawExportValue(column, row[column.key]))),
  ];
  return lines.map((line) => line.map(csvEscape).join(",")).join("\n");
}

function rawExportValue(column, value) {
  if (["currency", "integer", "percent"].includes(column.type)) {
    return Number(value) || 0;
  }
  return value || "";
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function setSelectOptions(select, values, selected) {
  const safeValues = values.filter(Boolean);
  if (selected !== "all" && !safeValues.includes(selected)) {
    selected = "all";
  }
  select.innerHTML = [
    `<option value="all">すべて</option>`,
    ...safeValues.map((value) => `<option value="${escapeAttribute(value)}">${escapeHtml(value)}</option>`),
  ].join("");
  select.value = selected;
}

function uniqueValues(rows, key) {
  return [...new Set(rows.map((row) => row[key] || "-"))].sort((a, b) => a.localeCompare(b, "ja"));
}

function saveFilters() {
  localStorage.setItem(STORAGE_FILTERS_KEY, JSON.stringify(state.filters));
}

function saveTargetCpas() {
  localStorage.setItem(STORAGE_TARGET_CPA_KEY, JSON.stringify(state.targetCpas));
}

function saveSavedSets() {
  localStorage.setItem(STORAGE_SAVED_SETS_KEY, JSON.stringify(state.savedSets));
}

function getJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch (error) {
    return null;
  }
}

function normalizeFilterArray(value) {
  if (Array.isArray(value)) return value.map(cleanText).filter(Boolean);
  return [];
}

function normalizeSavedSet(value) {
  if (!value || typeof value !== "object") return null;
  const id = cleanText(value.id) || `set-${Date.now()}`;
  const name = cleanText(value.name);
  const accounts = normalizeFilterArray(value.accounts);
  const campaigns = normalizeFilterArray(value.campaigns);
  if (!id || !name || (!accounts.length && !campaigns.length)) return null;
  return {
    id,
    name,
    accounts,
    campaigns,
    activeAccountsOnly: value.activeAccountsOnly !== false,
    activeCampaignsOnly: value.activeCampaignsOnly !== false,
    updatedAt: cleanText(value.updatedAt) || new Date().toISOString(),
  };
}

function generateSampleData() {
  return [];
}

function getDateBounds(rows) {
  const dates = rows.map((row) => row.date).filter(Boolean).sort();
  return {
    start: dates[0] || "",
    end: dates[dates.length - 1] || "",
  };
}

function buildMonthOptions(count) {
  const today = new Date();
  const options = [];
  for (let index = 0; index < count; index += 1) {
    const date = new Date(today.getFullYear(), today.getMonth() - index, 1);
    const value = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
    const label = value;
    options.push({ value, label });
  }
  return options;
}

function getMonthRange(monthValue) {
  const match = String(monthValue || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return getDateBounds(state.rows);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

function parseDateValue(value) {
  const text = cleanText(value);
  if (!text) return "";

  const ymd = text.match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?$/);
  if (ymd) return [ymd[1], pad2(ymd[2]), pad2(ymd[3])].join("-");

  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slash) {
    const year = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    return [year, pad2(slash[1]), pad2(slash[2])].join("-");
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return toIsoDate(parsed);
  return text;
}

function parseIsoDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function toIsoDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function parseNumber(value) {
  const text = cleanText(value)
    .replace(/[￥¥円,\s]/g, "")
    .replace(/%$/, "");
  if (!text || text === "-") return 0;
  const negative = /^\(.+\)$/.test(text);
  const number = Number(text.replace(/[()]/g, ""));
  if (!Number.isFinite(number)) return 0;
  return negative ? -number : number;
}

function cleanText(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function normalizeHeader(value) {
  return cleanText(value)
    .toLowerCase()
    .replace(/[＿_\-\s　./\\()[\]{}【】「」『』:：]/g, "");
}

function normalizeText(value) {
  return cleanText(value).toLowerCase().replace(/\s+/g, "");
}

function buildTicks(min, max, count) {
  const ticks = [];
  const step = (max - min) / Math.max(1, count - 1);
  for (let index = 0; index < count; index += 1) {
    ticks.push(min + step * index);
  }
  return ticks;
}

function formatMetric(key, value) {
  const metric = metricDefinitions.find((item) => item.key === key);
  if (!metric) return formatNumber(value, 0);
  if (metric.type === "currency") return formatCurrency(value);
  if (metric.type === "integer") return formatInteger(value);
  if (metric.type === "percent") return formatPercent(value);
  return formatNumber(value, 0);
}

function formatOverviewMetric(metric, value) {
  if (metric.type === "currency") return formatCurrency(value);
  if (metric.type === "integer") return formatInteger(value);
  if (metric.type === "percent") return formatPercent(value);
  return formatNumber(value, 0);
}

function formatCurrency(value) {
  const number = Number(value) || 0;
  const sign = number < 0 ? "-" : "";
  return `${sign}¥${formatInteger(Math.abs(number))}`;
}

function formatInteger(value) {
  return new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function formatPercent(value) {
  return `${formatNumber(value, Math.abs(value) >= 100 ? 0 : 1)}%`;
}

function formatNumber(value, digits) {
  return new Intl.NumberFormat("ja-JP", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number(value) || 0);
}

function formatShortDate(value) {
  const date = parseIsoDate(value);
  if (!date) return value;
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function formatJapaneseDate(value) {
  const date = parseIsoDate(value);
  if (!date) return value;
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

function formatFetchedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatDetailedFetchedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const parts = new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type) => parts.find((part) => part.type === type)?.value || "";
  return `${get("year")}/${get("month")}/${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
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
