import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.join(__dirname, "..", ".env");

loadEnvFile(envPath);

const config = {
  developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "",
  clientId: process.env.GOOGLE_ADS_CLIENT_ID || "",
  clientSecret: process.env.GOOGLE_ADS_CLIENT_SECRET || "",
  refreshToken: process.env.GOOGLE_ADS_REFRESH_TOKEN || "",
  loginCustomerId: normalizeCustomerId(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || ""),
  apiVersion: process.env.GOOGLE_ADS_API_VERSION || "v24",
};

const CUSTOMER_ID = "9898498286";
const CAMPAIGN_ID = "23724114927";
const AD_GROUP_ID = "195159050797";
const CAMPAIGN_RESOURCE = `customers/${CUSTOMER_ID}/campaigns/${CAMPAIGN_ID}`;
const AD_GROUP_RESOURCE = `customers/${CUSTOMER_ID}/adGroups/${AD_GROUP_ID}`;

const TARGET_BROAD_KEYWORDS_TO_PAUSE = [
  "ガラスコーティング 京都",
  "新車 カーコーティング 京都",
  "新車 ガラスコーティング 京都",
  "新車 コーティング 京都",
];

const CAMPAIGN_NEGATIVES_TO_ADD = [
  { text: "キーパー", matchType: "BROAD" },
  { text: "キーパーラボ", matchType: "BROAD" },
  { text: "keeper", matchType: "BROAD" },
  { text: "オートバックス", matchType: "BROAD" },
  { text: "イエローハット", matchType: "BROAD" },
  { text: "ジェームス", matchType: "BROAD" },
  { text: "トヨペット", matchType: "BROAD" },
  { text: "カローラ", matchType: "BROAD" },
  { text: "リバティ", matchType: "BROAD" },
  { text: "オートック", matchType: "BROAD" },
  { text: "ホンダカーズ", matchType: "BROAD" },
  { text: "honda cars", matchType: "PHRASE" },
  { text: "ホワイトピット", matchType: "BROAD" },
  { text: "ホワイト ピット", matchType: "PHRASE" },
  { text: "u mix", matchType: "PHRASE" },
  { text: "umix", matchType: "BROAD" },
  { text: "シュアラスター", matchType: "BROAD" },
  { text: "surluster", matchType: "BROAD" },
  { text: "洗車場", matchType: "BROAD" },
  { text: "手洗い洗車", matchType: "BROAD" },
  { text: "近く の 洗車", matchType: "PHRASE" },
  { text: "近くの洗車", matchType: "BROAD" },
  { text: "洗車 予約", matchType: "PHRASE" },
  { text: "車 磨き オートバックス", matchType: "PHRASE" },
  { text: "ワックス", matchType: "BROAD" },
  { text: "スプレー", matchType: "BROAD" },
  { text: "diy", matchType: "BROAD" },
  { text: "自分で", matchType: "BROAD" },
  { text: "コーティング剤", matchType: "BROAD" },
  { text: "簡易コーティング", matchType: "BROAD" },
  { text: "u-car", matchType: "BROAD" },
  { text: "ユーカー", matchType: "BROAD" },
  { text: "ディーラー", matchType: "BROAD" },
  { text: "半額", matchType: "BROAD" },
  { text: "激安", matchType: "BROAD" },
];

const CORE_KEYWORDS_TO_ADD = [
  "カーコーティング 伏見",
  "ガラスコーティング 伏見",
  "車 コーティング 京都",
  "車 コーティング 伏見",
  "コーティング 専門店 京都",
  "コーティング 専門店 伏見",
  "新車 コーティング 伏見",
].flatMap((text) => [
  { text, matchType: "EXACT" },
  { text, matchType: "PHRASE" },
]);

const mode = process.argv.includes("--apply") ? "apply" : "validate";
const validateOnly = mode !== "apply";

async function main() {
  assertConfig();

  const positives = await fetchAdGroupKeywords({ negative: false });
  const campaignNegatives = await fetchCampaignNegatives();

  const pauseOperations = buildPauseOperations(positives);
  const negativeOperations = buildCampaignNegativeOperations(campaignNegatives);
  const keywordOperations = buildKeywordCreateOperations(positives);

  printPlan({ pauseOperations, negativeOperations, keywordOperations });

  if (!pauseOperations.length && !negativeOperations.length && !keywordOperations.length) {
    console.log("No changes needed.");
    return;
  }

  const adGroupOperations = [...pauseOperations, ...keywordOperations];
  if (adGroupOperations.length) {
    console.log(`\n${validateOnly ? "Validating" : "Applying"} ad group operations: ${adGroupOperations.length}`);
    const result = await mutateAdGroupCriteria(adGroupOperations, { validateOnly });
    printMutateResult(result);
  }

  if (negativeOperations.length) {
    console.log(`\n${validateOnly ? "Validating" : "Applying"} campaign negative operations: ${negativeOperations.length}`);
    const result = await mutateCampaignCriteria(negativeOperations, { validateOnly });
    printMutateResult(result);
  }

  if (validateOnly) {
    console.log("\nValidation finished. Run again with --apply to make these changes.");
    return;
  }

  await printVerification();
}

function buildPauseOperations(positives) {
  const targetSet = new Set(TARGET_BROAD_KEYWORDS_TO_PAUSE.map(normalizeKeywordKeyText));
  return positives
    .filter((row) => row.matchType === "BROAD")
    .filter((row) => row.status === "ENABLED")
    .filter((row) => targetSet.has(normalizeKeywordKeyText(row.text)))
    .map((row) => ({
      update: {
        resourceName: row.resourceName,
        status: "PAUSED",
      },
      updateMask: "status",
    }));
}

function buildCampaignNegativeOperations(existingNegatives) {
  const existing = new Set(existingNegatives.map((row) => keywordKey(row.text, row.matchType)));
  return CAMPAIGN_NEGATIVES_TO_ADD
    .filter((keyword) => !existing.has(keywordKey(keyword.text, keyword.matchType)))
    .map((keyword) => ({
      create: {
        campaign: CAMPAIGN_RESOURCE,
        negative: true,
        keyword: {
          text: keyword.text,
          matchType: keyword.matchType,
        },
      },
    }));
}

function buildKeywordCreateOperations(positives) {
  const existing = new Set(
    positives
      .filter((row) => row.status !== "REMOVED")
      .map((row) => keywordKey(row.text, row.matchType)),
  );
  return CORE_KEYWORDS_TO_ADD
    .filter((keyword) => !existing.has(keywordKey(keyword.text, keyword.matchType)))
    .map((keyword) => ({
      create: {
        adGroup: AD_GROUP_RESOURCE,
        status: "ENABLED",
        keyword: {
          text: keyword.text,
          matchType: keyword.matchType,
        },
      },
    }));
}

async function fetchAdGroupKeywords({ negative }) {
  const query = `
    SELECT
      ad_group_criterion.resource_name,
      ad_group_criterion.status,
      ad_group_criterion.negative,
      ad_group_criterion.keyword.text,
      ad_group_criterion.keyword.match_type
    FROM keyword_view
    WHERE campaign.id = ${CAMPAIGN_ID}
      AND ad_group.id = ${AD_GROUP_ID}
      AND ad_group_criterion.type = KEYWORD
      AND ad_group_criterion.negative = ${negative ? "TRUE" : "FALSE"}
      AND ad_group_criterion.status != REMOVED
    ORDER BY ad_group_criterion.keyword.text
  `;
  const results = await searchStream(CUSTOMER_ID, query);
  return results.map((result) => {
    const criterion = result.adGroupCriterion;
    return {
      resourceName: criterion.resourceName,
      status: criterion.status,
      negative: Boolean(criterion.negative),
      text: criterion.keyword.text,
      matchType: criterion.keyword.matchType,
    };
  });
}

async function fetchCampaignNegatives() {
  const query = `
    SELECT
      campaign_criterion.resource_name,
      campaign_criterion.status,
      campaign_criterion.negative,
      campaign_criterion.keyword.text,
      campaign_criterion.keyword.match_type
    FROM campaign_criterion
    WHERE campaign.id = ${CAMPAIGN_ID}
      AND campaign_criterion.type = KEYWORD
      AND campaign_criterion.negative = TRUE
      AND campaign_criterion.status != REMOVED
    ORDER BY campaign_criterion.keyword.text
  `;
  const results = await searchStream(CUSTOMER_ID, query);
  return results.map((result) => {
    const criterion = result.campaignCriterion;
    return {
      resourceName: criterion.resourceName,
      status: criterion.status,
      negative: Boolean(criterion.negative),
      text: criterion.keyword.text,
      matchType: criterion.keyword.matchType,
    };
  });
}

async function printVerification() {
  const positives = await fetchAdGroupKeywords({ negative: false });
  const campaignNegatives = await fetchCampaignNegatives();
  const broadTargets = positives.filter((row) =>
    TARGET_BROAD_KEYWORDS_TO_PAUSE.some((target) => normalizeKeywordKeyText(target) === normalizeKeywordKeyText(row.text)) &&
    row.matchType === "BROAD"
  );
  const addedKeywords = positives.filter((row) =>
    CORE_KEYWORDS_TO_ADD.some((keyword) => keywordKey(keyword.text, keyword.matchType) === keywordKey(row.text, row.matchType))
  );
  const addedNegatives = campaignNegatives.filter((row) =>
    CAMPAIGN_NEGATIVES_TO_ADD.some((keyword) => keywordKey(keyword.text, keyword.matchType) === keywordKey(row.text, row.matchType))
  );

  console.log("\nVerification: broad targets");
  for (const row of broadTargets) {
    console.log(`- ${row.text} [${row.matchType}] => ${row.status}`);
  }

  console.log(`\nVerification: core keywords present ${addedKeywords.length}/${CORE_KEYWORDS_TO_ADD.length}`);
  for (const row of addedKeywords) {
    console.log(`- ${row.text} [${row.matchType}] => ${row.status}`);
  }

  console.log(`\nVerification: campaign negatives present ${addedNegatives.length}/${CAMPAIGN_NEGATIVES_TO_ADD.length}`);
  for (const row of addedNegatives) {
    console.log(`- ${row.text} [${row.matchType}]`);
  }
}

async function mutateAdGroupCriteria(operations, { validateOnly }) {
  return googleAdsRequest(`/customers/${CUSTOMER_ID}/adGroupCriteria:mutate`, {
    method: "POST",
    body: {
      customerId: CUSTOMER_ID,
      operations,
      partialFailure: true,
      validateOnly,
    },
  });
}

async function mutateCampaignCriteria(operations, { validateOnly }) {
  return googleAdsRequest(`/customers/${CUSTOMER_ID}/campaignCriteria:mutate`, {
    method: "POST",
    body: {
      customerId: CUSTOMER_ID,
      operations,
      partialFailure: true,
      validateOnly,
    },
  });
}

async function searchStream(customerId, query) {
  const chunks = await googleAdsRequest(`/customers/${normalizeCustomerId(customerId)}/googleAds:searchStream`, {
    method: "POST",
    body: { query },
  });
  return chunks.flatMap((chunk) => chunk.results || []);
}

async function googleAdsRequest(route, options = {}) {
  const accessToken = await getAccessToken();
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    "developer-token": config.developerToken,
    "Content-Type": "application/json",
  };
  if (config.loginCustomerId) headers["login-customer-id"] = config.loginCustomerId;

  const response = await fetch(`https://googleads.googleapis.com/${config.apiVersion}${route}`, {
    method: options.method || "POST",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Google Ads API error ${response.status}`;
    throw new Error(message);
  }
  return payload;
}

let oauthCache = { accessToken: "", expiresAt: 0 };

async function getAccessToken() {
  if (oauthCache.accessToken && oauthCache.expiresAt > Date.now() + 60_000) {
    return oauthCache.accessToken;
  }
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    refresh_token: config.refreshToken,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.access_token) {
    throw new Error(payload.error_description || payload.error || `OAuth token error ${response.status}`);
  }
  oauthCache = {
    accessToken: payload.access_token,
    expiresAt: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
  };
  return oauthCache.accessToken;
}

function printPlan({ pauseOperations, negativeOperations, keywordOperations }) {
  console.log(`Mode: ${mode}`);
  console.log(`Campaign: ${CAMPAIGN_ID}`);
  console.log(`Ad group: ${AD_GROUP_ID}`);
  console.log(`Pause broad keywords: ${pauseOperations.length}`);
  for (const operation of pauseOperations) {
    console.log(`- pause ${operation.update.resourceName}`);
  }
  console.log(`Campaign negatives to add: ${negativeOperations.length}`);
  for (const operation of negativeOperations) {
    const keyword = operation.create.keyword;
    console.log(`- ${keyword.text} [${keyword.matchType}]`);
  }
  console.log(`Core keywords to add: ${keywordOperations.length}`);
  for (const operation of keywordOperations) {
    const keyword = operation.create.keyword;
    console.log(`- ${keyword.text} [${keyword.matchType}]`);
  }
}

function printMutateResult(result) {
  if (result.partialFailureError) {
    console.log("Partial failure:");
    console.log(JSON.stringify(result.partialFailureError, null, 2));
  }
  const results = result.results || [];
  console.log(`Returned results: ${results.length}`);
  for (const row of results) {
    if (row.resourceName) console.log(`- ${row.resourceName}`);
  }
}

function assertConfig() {
  const missing = [];
  if (!config.developerToken) missing.push("GOOGLE_ADS_DEVELOPER_TOKEN");
  if (!config.clientId) missing.push("GOOGLE_ADS_CLIENT_ID");
  if (!config.clientSecret) missing.push("GOOGLE_ADS_CLIENT_SECRET");
  if (!config.refreshToken) missing.push("GOOGLE_ADS_REFRESH_TOKEN");
  if (missing.length) {
    throw new Error(`Missing Google Ads config: ${missing.join(", ")}`);
  }
}

function loadEnvFile(filePath) {
  const raw = readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

function keywordKey(text, matchType) {
  return `${normalizeKeywordKeyText(text)}|${String(matchType || "").toUpperCase()}`;
}

function normalizeKeywordKeyText(text) {
  return String(text || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function normalizeCustomerId(customerId) {
  return String(customerId || "").replace(/\D/g, "");
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
