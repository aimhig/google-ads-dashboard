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
const SINCE = "2026-04-15";
const UNTIL = "2026-06-07";

let oauthCache = { accessToken: "", expiresAt: 0 };

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});

async function main() {
  assertConfig();
  const query = `
    SELECT
      search_term_view.search_term,
      search_term_view.status,
      segments.keyword.info.text,
      segments.keyword.info.match_type,
      metrics.impressions,
      metrics.clicks,
      metrics.cost_micros,
      metrics.conversions
    FROM search_term_view
    WHERE campaign.id = ${CAMPAIGN_ID}
      AND segments.date BETWEEN '${SINCE}' AND '${UNTIL}'
    ORDER BY metrics.cost_micros DESC
    LIMIT 300
  `;
  const results = await searchStream(CUSTOMER_ID, query);
  const rows = results.map((result) => ({
    term: result.searchTermView?.searchTerm || "",
    status: result.searchTermView?.status || "",
    keyword: result.segments?.keyword?.info?.text || "",
    matchType: result.segments?.keyword?.info?.matchType || "",
    impressions: Number(result.metrics?.impressions || 0),
    clicks: Number(result.metrics?.clicks || 0),
    cost: Math.round(Number(result.metrics?.costMicros || 0) / 1_000_000),
    conversions: Number(result.metrics?.conversions || 0),
  }));

  const interesting = rows.filter((row) => isPotentialNegative(row.term));
  console.log(JSON.stringify({
    campaignId: CAMPAIGN_ID,
    since: SINCE,
    until: UNTIL,
    totalRows: rows.length,
    potentialNegativeRows: interesting.length,
    potentialNegatives: interesting,
    topAllTerms: rows.slice(0, 80),
  }, null, 2));
}

function isPotentialNegative(term) {
  const value = String(term || "").toLowerCase();
  return [
    "洗車",
    "ウロコ",
    "うろこ",
    "鱗",
    "油膜",
    "水垢",
    "水あか",
    "ウォータースポット",
    "イオンデポジット",
    "オートバックス",
    "イエローハット",
    "ジェームス",
    "キーパー",
    "keeper",
    "リバティ",
    "トヨペット",
    "カローラ",
    "ホンダカーズ",
    "ホワイトピット",
    "オートック",
    "シュアラスター",
    "surluster",
    "ワックス",
    "スプレー",
    "diy",
    "自分で",
    "コーティング剤",
    "簡易",
    "半額",
    "激安",
    "無料",
    "中古車",
    "u-car",
    "ユーカー",
    "ディーラー",
  ].some((needle) => value.includes(needle));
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

function normalizeCustomerId(customerId) {
  return String(customerId || "").replace(/\D/g, "");
}
