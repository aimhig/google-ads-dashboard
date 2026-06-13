import { createServer } from "node:http";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 4174);

loadEnvFile(path.join(__dirname, ".env"));

const CACHE_TTL_MS = Number(process.env.GOOGLE_ADS_CACHE_TTL_MS || 15 * 60 * 1000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const MANUAL_CV_FILE = path.join(DATA_DIR, "manual-cv.json");
const RUNTIME_SEED_DATA_FILE = process.env.GOOGLE_ADS_RUNTIME_SEED_DATA_FILE || path.join(DATA_DIR, "google-ads-cache.json");
const SEED_DATA_FILE = process.env.GOOGLE_ADS_SEED_DATA_FILE || path.join(__dirname, "seed", "google-ads-cache.json");
const RENDER_SECRET_SEED_DATA_FILE = process.env.GOOGLE_ADS_SEED_SECRET_FILE || "/etc/secrets/google-ads-cache.json";
const DASHBOARD_SESSION_COOKIE = "gads_dashboard_session";
const DASHBOARD_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

const config = {
  developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "",
  clientId: process.env.GOOGLE_ADS_CLIENT_ID || "",
  clientSecret: process.env.GOOGLE_ADS_CLIENT_SECRET || "",
  refreshToken: process.env.GOOGLE_ADS_REFRESH_TOKEN || "",
  loginCustomerId: normalizeCustomerId(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || ""),
  customerIds: splitCsv(process.env.GOOGLE_ADS_CUSTOMER_IDS || "").map(normalizeCustomerId).filter(Boolean),
  apiVersion: process.env.GOOGLE_ADS_API_VERSION || "v24",
  pushKey: process.env.GOOGLE_ADS_PUSH_KEY || "",
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "",
};

const manualFormKeys = parseManualFormKeys(process.env.MANUAL_FORM_KEYS || "");
const manualAdminKey = process.env.MANUAL_FORM_ADMIN_KEY || "";
let oauthCache = { accessToken: "", expiresAt: 0 };
let oauthTokenPromise = null;
const ENV_FILE = path.join(__dirname, ".env");

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (requiresDashboardAuth(req, url)) {
      const authSource = getDashboardAuthSource(req);
      if (!authSource) return sendAuthChallenge(res);
      if (authSource === "basic" && canPersistDashboardSession(req)) {
        return sendDashboardSessionRedirect(req, res, url);
      }
    }

    if (url.pathname === "/api/google-ads/config") {
      return sendJson(res, await buildPublicConfig());
    }

    if (url.pathname === "/api/google-ads/health") {
      return await handleGoogleAdsHealth(req, url, res);
    }

    if (url.pathname === "/api/google-ads/insights") {
      return await handleInsights(url, res);
    }

    if (url.pathname === "/api/google-ads/push") {
      return await handleGoogleAdsPush(req, url, res);
    }

    if (url.pathname === "/api/setup/status") {
      return sendJson(res, buildSetupStatus(req));
    }

    if (url.pathname === "/api/setup/script") {
      return await handleSetupScript(req, res);
    }

    if (url.pathname === "/api/setup/save") {
      return await handleSetupSave(req, res);
    }

    if (url.pathname === "/api/setup/oauth-url") {
      return handleSetupOauthUrl(req, res);
    }

    if (url.pathname === "/api/setup/test") {
      return await handleSetupTest(res);
    }

    if (url.pathname === "/oauth/callback") {
      return await handleOauthCallback(url, req, res);
    }

    if (url.pathname === "/api/manual-cv") {
      return await handleManualCv(req, url, res);
    }

    if (url.pathname === "/api/manual-form/config") {
      return await handleManualFormConfig(url, res);
    }

    if (url.pathname === "/api/manual-form/links") {
      return await handleManualFormLinks(res);
    }

    if (url.pathname === "/api/admin/seed") {
      return await handleAdminSeed(req, url, res);
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    console.error(error);
    return sendJson(res, { error: "server_error", message: error.message }, 500);
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Google広告ダッシュボード: http://${HOST}:${PORT}`);
});

function requiresDashboardAuth(req, url) {
  if (!getDashboardAuthConfig().password) return false;

  const pathname = url.pathname;
  if (pathname === "/api/google-ads/health") return false;
  if (pathname === "/api/google-ads/push") return false;
  if (pathname === "/api/admin/seed") return false;
  if (pathname === "/api/manual-form/config") return false;
  if (pathname === "/api/manual-cv" && req.method === "POST" && url.searchParams.has("key")) return false;
  if (pathname === "/submit.html" || pathname === "/submit.js" || pathname === "/styles.css" || pathname === "/favicon.ico") {
    return false;
  }
  return true;
}

function getDashboardAuthConfig() {
  return {
    username: process.env.DASHBOARD_USERNAME || process.env.DASHBOARD_BASIC_AUTH_USERNAME || "admin",
    password: process.env.DASHBOARD_PASSWORD || process.env.DASHBOARD_BASIC_AUTH_PASSWORD || "",
  };
}

function resetOauthCache() {
  oauthCache = { accessToken: "", expiresAt: 0 };
  oauthTokenPromise = null;
}

function getDashboardAuthSource(req) {
  if (hasValidDashboardSession(req)) return "cookie";
  if (hasValidDashboardBasicAuth(req)) return "basic";
  return "";
}

function hasValidDashboardAuth(req) {
  return Boolean(getDashboardAuthSource(req));
}

function hasValidDashboardBasicAuth(req) {
  const header = req.headers.authorization || "";
  const [scheme, encoded] = header.split(/\s+/, 2);
  if (scheme !== "Basic" || !encoded) return false;

  let decoded = "";
  try {
    decoded = Buffer.from(encoded, "base64").toString("utf8");
  } catch {
    return false;
  }

  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex < 0) return false;
  const username = decoded.slice(0, separatorIndex);
  const password = decoded.slice(separatorIndex + 1);
  const expected = getDashboardAuthConfig();
  return secureTextEqual(username, expected.username) && secureTextEqual(password, expected.password);
}

function hasValidDashboardSession(req) {
  const value = getCookie(req, DASHBOARD_SESSION_COOKIE);
  if (!value) return false;
  const [version, expiresAtText, signature] = value.split(".", 3);
  const expiresAt = Number(expiresAtText);
  if (version !== "v1" || !Number.isFinite(expiresAt) || expiresAt <= Date.now() || !signature) return false;
  const expectedSignature = signDashboardSession(expiresAt);
  return secureTextEqual(signature, expectedSignature);
}

function signDashboardSession(expiresAt) {
  const auth = getDashboardAuthConfig();
  return createHmac("sha256", getDashboardSessionSecret())
    .update(`${auth.username}:${expiresAt}`)
    .digest("base64url");
}

function getDashboardSessionSecret() {
  const auth = getDashboardAuthConfig();
  return createHash("sha256").update(`google-ads-dashboard:${auth.username}:${auth.password}`).digest();
}

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || "").split(/;\s*/);
  const prefix = `${name}=`;
  const item = cookies.find((cookie) => cookie.startsWith(prefix));
  if (!item) return "";
  return item.slice(prefix.length);
}

function canPersistDashboardSession(req) {
  return req.method === "GET" || req.method === "HEAD";
}

function sendDashboardSessionRedirect(req, res, url) {
  const location = `${url.pathname || "/"}${url.search || ""}`;
  res.writeHead(303, {
    "Set-Cookie": buildDashboardSessionCookie(req),
    Location: location,
    "Cache-Control": "no-store",
  });
  res.end("ログイン状態を保存しました。");
}

function buildDashboardSessionCookie(req) {
  const expiresAt = Date.now() + DASHBOARD_SESSION_MAX_AGE_SECONDS * 1000;
  const value = `v1.${expiresAt}.${signDashboardSession(expiresAt)}`;
  const parts = [
    `${DASHBOARD_SESSION_COOKIE}=${value}`,
    `Max-Age=${DASHBOARD_SESSION_MAX_AGE_SECONDS}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (isSecureRequest(req)) parts.push("Secure");
  return parts.join("; ");
}

function isSecureRequest(req) {
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  if (forwardedProto) return forwardedProto === "https";
  const host = String(req.headers.host || "");
  return !host.includes("localhost") && !host.includes("127.0.0.1");
}

function secureTextEqual(actual, expected) {
  const actualBuffer = Buffer.from(String(actual));
  const expectedBuffer = Buffer.from(String(expected));
  if (actualBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(actualBuffer, expectedBuffer);
}

function sendAuthChallenge(res) {
  res.writeHead(401, {
    "WWW-Authenticate": 'Basic realm="Google Ads Dashboard", charset="UTF-8"',
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end("ログインが必要です。");
}

function buildSetupStatus(req) {
  refreshRuntimeConfig();
  const origin = getRequestOrigin(req);
  return {
    redirectUri: `${origin}/oauth/callback`,
    apiVersion: config.apiVersion,
    fields: {
      GOOGLE_ADS_DEVELOPER_TOKEN: Boolean(config.developerToken),
      GOOGLE_ADS_CLIENT_ID: Boolean(config.clientId),
      GOOGLE_ADS_CLIENT_SECRET: Boolean(config.clientSecret),
      GOOGLE_ADS_REFRESH_TOKEN: Boolean(config.refreshToken),
      GOOGLE_ADS_LOGIN_CUSTOMER_ID: Boolean(config.loginCustomerId),
      GOOGLE_ADS_CUSTOMER_IDS: Boolean(config.customerIds.length),
      GOOGLE_ADS_PUSH_KEY: Boolean(config.pushKey),
      PUBLIC_BASE_URL: Boolean(config.publicBaseUrl),
    },
    masked: {
      GOOGLE_ADS_CLIENT_ID: maskSecret(config.clientId),
      GOOGLE_ADS_LOGIN_CUSTOMER_ID: config.loginCustomerId ? maskCustomerId(config.loginCustomerId) : "",
      GOOGLE_ADS_CUSTOMER_IDS: config.customerIds.map(maskCustomerId),
      GOOGLE_ADS_PUSH_KEY: maskSecret(config.pushKey),
      PUBLIC_BASE_URL: config.publicBaseUrl,
    },
    missing: getMissingConfig(),
  };
}

async function handleSetupScript(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, { error: "method_not_allowed", message: "GETのみ対応しています。" }, 405);
  }
  await ensurePushKey();
  const origin = normalizeBaseUrl(config.publicBaseUrl) || getRequestOrigin(req);
  const endpoint = `${origin}/api/google-ads/push?key=${encodeURIComponent(config.pushKey)}`;
  const seed = readSeedData();
  const requiresPublicUrl = isLocalUrl(endpoint);
  return sendJson(res, {
    endpoint,
    pushKeySet: Boolean(config.pushKey),
    requiresPublicUrl,
    publicBaseUrl: config.publicBaseUrl,
    note: requiresPublicUrl
      ? "Google広告スクリプトから送るには、PUBLIC_BASE_URL に外部からアクセスできるHTTPS URLを設定してください。"
      : "",
    script: buildGoogleAdsScript(endpoint),
    received: {
      exists: Boolean(seed?.rows?.length),
      rows: seed?.rows?.length || 0,
      accounts: seed?.accounts?.length || 0,
      range: getSeedDateRange(),
      generatedAt: seed?.generatedAt || "",
    },
  });
}

async function handleSetupSave(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, { error: "method_not_allowed", message: "POSTのみ対応しています。" }, 405);
  }
  const body = await readRequestJson(req);
  const updates = {};
  [
    "GOOGLE_ADS_DEVELOPER_TOKEN",
    "GOOGLE_ADS_CLIENT_ID",
    "GOOGLE_ADS_CLIENT_SECRET",
    "GOOGLE_ADS_LOGIN_CUSTOMER_ID",
    "GOOGLE_ADS_CUSTOMER_IDS",
    "GOOGLE_ADS_API_VERSION",
    "PUBLIC_BASE_URL",
  ].forEach((key) => {
    if (!(key in body)) return;
    const value = cleanText(body[key]);
    if (!value) return;
    updates[key] = key.includes("CUSTOMER_ID") ? normalizeCustomerList(value) : value;
  });
  if (!Object.keys(updates).length) {
    return sendJson(res, { ok: true, message: "保存する新しい値はありません。", status: buildSetupStatus(req) });
  }
  await updateEnvFile(updates);
  refreshRuntimeConfig();
  resetOauthCache();
  return sendJson(res, { ok: true, message: "Google Ads API設定を保存しました。", status: buildSetupStatus(req) });
}

function handleSetupOauthUrl(req, res) {
  refreshRuntimeConfig();
  const missing = [];
  if (!config.clientId) missing.push("GOOGLE_ADS_CLIENT_ID");
  if (!config.clientSecret) missing.push("GOOGLE_ADS_CLIENT_SECRET");
  if (missing.length) {
    return sendJson(res, { error: "missing_oauth_config", message: `${missing.join(", ")} を先に保存してください。`, missing }, 400);
  }
  const redirectUri = `${getRequestOrigin(req)}/oauth/callback`;
  const params = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/adwords",
    access_type: "offline",
    prompt: "consent",
  });
  return sendJson(res, {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    redirectUri,
  });
}

async function handleOauthCallback(url, req, res) {
  refreshRuntimeConfig();
  const code = cleanText(url.searchParams.get("code") || "");
  const error = cleanText(url.searchParams.get("error") || "");
  if (error) {
    return sendHtml(res, buildSetupResultHtml("Google認証がキャンセルされました", error, false), 400);
  }
  if (!code) {
    return sendHtml(res, buildSetupResultHtml("認証コードがありません", "Google認証をもう一度実行してください。", false), 400);
  }
  try {
    const redirectUri = `${getRequestOrigin(req)}/oauth/callback`;
    const tokenPayload = await exchangeAuthCodeForToken(code, redirectUri);
    if (!tokenPayload.refresh_token) {
      return sendHtml(
        res,
        buildSetupResultHtml(
          "refresh tokenが返りませんでした",
          "同じGoogleアカウントで既に許可済みの場合があります。もう一度「Google認証」を押して、権限確認画面で許可してください。",
          false,
        ),
        400,
      );
    }
    await updateEnvFile({ GOOGLE_ADS_REFRESH_TOKEN: tokenPayload.refresh_token });
    refreshRuntimeConfig();
    resetOauthCache();
    return sendHtml(res, buildSetupResultHtml("Google認証が完了しました", "refresh tokenを.envへ保存しました。接続テストへ進んでください。", true));
  } catch (error) {
    return sendHtml(res, buildSetupResultHtml("Google認証に失敗しました", error.message, false), 500);
  }
}

async function handleSetupTest(res) {
  refreshRuntimeConfig();
  const missing = getMissingConfig();
  if (missing.length) {
    return sendJson(res, { ok: false, error: "missing_config", message: `未設定: ${missing.join(", ")}`, missing }, 400);
  }
  try {
    const accounts = await resolveAdAccounts("all");
    return sendJson(res, {
      ok: true,
      message: `${accounts.length}件のGoogle広告アカウントを確認しました。`,
      accounts: accounts.map((account) => ({
        ...account,
        maskedId: maskCustomerId(account.id),
      })),
    });
  } catch (error) {
    return sendJson(res, { ok: false, error: "connection_failed", message: error.message }, 500);
  }
}

async function handleInsights(url, res) {
  const since = url.searchParams.get("since");
  const until = url.searchParams.get("until");
  const refresh = url.searchParams.get("refresh") === "1";
  if (!isIsoDate(since) || !isIsoDate(until)) {
    return sendJson(res, { error: "invalid_date", message: "since/until は YYYY-MM-DD で指定してください。" }, 400);
  }

  const accountParam = url.searchParams.get("account") || "all";
  const missing = getMissingConfig();
  if (missing.length) {
    const seedPayload = await buildSeedInsightsPayload(since, until, accountParam);
    if (seedPayload) return sendJson(res, seedPayload);
    return sendJson(
      res,
      {
        error: "missing_google_ads_config",
        message: `Google Ads API設定が不足しています: ${missing.join(", ")}`,
        missing,
      },
      503,
    );
  }

  const accounts = await resolveAdAccounts(accountParam);
  if (!accounts.length) {
    const seedPayload = await buildSeedInsightsPayload(since, until, accountParam);
    if (seedPayload) return sendJson(res, seedPayload);
    return sendJson(
      res,
      {
        error: "no_google_ads_accounts",
        message: "対象Google広告アカウントを取得できませんでした。GOOGLE_ADS_CUSTOMER_IDS を確認してください。",
      },
      503,
    );
  }

  const cacheKey = `${since}_${until}_${config.apiVersion}_${accountParam}_${accounts.map((account) => account.id).join("_")}`;
  if (!refresh) {
    const cached = await readCache(cacheKey);
    if (cached) return sendJson(res, cached);
  }

  const accountResults = await Promise.allSettled(
    accounts.map(async (account) => {
      const rawRows = await fetchGoogleAdsRows(since, until, account.id);
      return {
        account,
        rows: rawRows.map((row) => normalizeGoogleAdsInsight(row, account)),
      };
    }),
  );
  const accountPayloads = accountResults
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);
  const accountErrors = accountResults
    .map((result, index) => ({ result, account: accounts[index] }))
    .filter((item) => item.result.status === "rejected")
    .map(({ result, account }) => ({
      accountId: account.id,
      accountName: account.name,
      message: getPublicGoogleAdsErrorMessage(result.reason),
    }));

  if (!accountPayloads.length && accountErrors.length) {
    const error = new Error(accountErrors[0].message);
    const seedPayload = await buildSeedInsightsPayload(since, until, accountParam, error);
    if (seedPayload) return sendJson(res, seedPayload);
    return sendJson(
      res,
      {
        error: "google_ads_api_error",
        message: getPublicGoogleAdsErrorMessage(error),
        failedAccounts: accountErrors,
      },
      502,
    );
  }

  const rows = accountPayloads.flatMap((payload) => payload.rows);
  const payload = {
    source: "google-ads-api",
    fetchedAt: new Date().toISOString(),
    since,
    until,
    accounts,
    rows,
    warnings: accountErrors,
  };

  await writeCache(cacheKey, payload);
  return sendJson(res, payload);
}

async function handleGoogleAdsHealth(req, url, res) {
  if (req.method !== "GET") {
    return sendJson(res, { error: "method_not_allowed", message: "GETのみ対応しています。" }, 405);
  }

  refreshRuntimeConfig();
  const submittedKey = cleanText(url.searchParams.get("key") || req.headers["x-push-key"] || "");
  if (!config.pushKey || submittedKey !== config.pushKey) {
    return sendJson(res, { ok: false, error: "forbidden", message: "接続確認キーが一致しません。" }, 403);
  }

  const missing = getMissingConfig();
  if (missing.length) {
    return sendJson(res, { ok: false, error: "missing_config", message: `未設定: ${missing.join(", ")}`, missing }, 503);
  }

  const today = new Date();
  const defaultUntil = today.toISOString().slice(0, 10);
  const defaultSinceDate = new Date(today);
  defaultSinceDate.setDate(defaultSinceDate.getDate() - 7);
  const defaultSince = defaultSinceDate.toISOString().slice(0, 10);
  const since = isIsoDate(url.searchParams.get("since")) ? url.searchParams.get("since") : defaultSince;
  const until = isIsoDate(url.searchParams.get("until")) ? url.searchParams.get("until") : defaultUntil;

  try {
    await getAccessToken();
    const accounts = await resolveAdAccounts("all");
    const probeAccounts = accounts.slice(0, 3);
    const probeResults = await Promise.allSettled(
      probeAccounts.map(async (account) => ({
        account,
        rows: await fetchGoogleAdsRows(since, until, account.id),
      })),
    );
    const successfulProbes = probeResults.filter((result) => result.status === "fulfilled").map((result) => result.value);
    const failedProbes = probeResults
      .map((result, index) => ({ result, account: probeAccounts[index] }))
      .filter((item) => item.result.status === "rejected")
      .map(({ result, account }) => ({
        accountId: maskCustomerId(account?.id || ""),
        accountName: account?.name || "",
        message: getPublicGoogleAdsErrorMessage(result.reason),
      }));

    if (probeAccounts.length && !successfulProbes.length) {
      const firstError = failedProbes[0]?.message || "Google Ads APIの疎通確認に失敗しました。";
      return sendJson(res, { ok: false, error: "google_ads_probe_failed", message: firstError, failedProbes }, 502);
    }

    return sendJson(res, {
      ok: true,
      source: "google-ads-api",
      checkedAt: new Date().toISOString(),
      since,
      until,
      accountsCount: accounts.length,
      accounts: accounts.slice(0, 12).map((account) => ({
        id: maskCustomerId(account.id),
        name: account.name,
        status: account.status || "",
      })),
      probe: {
        checkedAccounts: probeAccounts.length,
        rows: successfulProbes.reduce((sum, item) => sum + item.rows.length, 0),
        warnings: failedProbes,
      },
    });
  } catch (error) {
    return sendJson(
      res,
      {
        ok: false,
        error: "google_ads_health_failed",
        message: getPublicGoogleAdsErrorMessage(error),
      },
      502,
    );
  }
}

async function handleGoogleAdsPush(req, url, res) {
  if (req.method !== "POST") {
    return sendJson(res, { error: "method_not_allowed", message: "POSTのみ対応しています。" }, 405);
  }
  refreshRuntimeConfig();
  if (!config.pushKey) {
    return sendJson(res, { error: "push_key_missing", message: "GOOGLE_ADS_PUSH_KEY が未設定です。設定画面を開いてキーを作成してください。" }, 403);
  }

  const body = await readRequestJson(req);
  const submittedKey = cleanText(url.searchParams.get("key") || body.key || req.headers["x-push-key"] || "");
  if (submittedKey !== config.pushKey) {
    return sendJson(res, { error: "forbidden", message: "送信キーが一致しません。" }, 403);
  }

  const seed = normalizeSeedPayload(body);
  if (!seed) {
    return sendJson(res, { error: "invalid_payload", message: "Google広告データの形式が不正です。" }, 400);
  }

  await saveSeedPayload(seed);
  return sendJson(res, {
    ok: true,
    message: "Google広告データを受信しました。",
    rows: seed.rows.length,
    accounts: seed.accounts.length,
    range: { since: seed.since, until: seed.until },
  });
}

async function handleManualCv(req, url, res) {
  if (req.method === "GET") {
    const entries = (await readManualEntries()).filter((entry) => manualEntryMatchesQuery(entry, url));
    return sendJson(res, { entries });
  }

  if (req.method === "POST") {
    const body = await readRequestJson(req);
    const submittedKey = cleanText(url.searchParams.get("key") || body.key || "");
    const access = getManualAccess(url, body.key || "");
    if (submittedKey && !access.hasKey) {
      return sendJson(res, { error: "invalid_key", message: "入力URLのキーが無効です。" }, 403);
    }
    const entry = normalizeManualCvEntry({
      ...body,
      source: body.source || (access.hasKey ? "submit-form" : "admin-dashboard"),
      updatedAt: new Date().toISOString(),
    });
    if (!entry) {
      return sendJson(res, { error: "invalid_manual_cv", message: "日付・アカウント・キャンペーンを確認してください。" }, 400);
    }
    if (access.hasKey && !canAccessAccount(access, entry.accountId)) {
      return sendJson(res, { error: "forbidden", message: "この入力URLでは選択したアカウントへ登録できません。" }, 403);
    }

    const entries = await readManualEntries();
    const nextEntries = entries.filter((item) => item.id !== entry.id);
    nextEntries.push(entry);
    await writeManualEntries(nextEntries);
    return sendJson(res, { entry, entries: nextEntries });
  }

  if (req.method === "DELETE") {
    const id = url.searchParams.get("id") || "";
    if (!id) return sendJson(res, { error: "missing_id", message: "削除対象IDがありません。" }, 400);
    const entries = await readManualEntries();
    const nextEntries = entries.filter((entry) => entry.id !== id);
    await writeManualEntries(nextEntries);
    return sendJson(res, { entries: nextEntries });
  }

  return sendJson(res, { error: "method_not_allowed" }, 405);
}

async function handleManualFormConfig(url, res) {
  const access = getManualAccess(url, "");
  if (!access.hasKey) {
    return sendJson(res, { error: "invalid_key", message: "入力URLのキーが無効です。" }, 403);
  }

  const accountParam = normalizeCustomerId(url.searchParams.get("account") || "");
  if (accountParam && !canAccessAccount(access, accountParam)) {
    return sendJson(res, { error: "forbidden", message: "この入力URLでは指定アカウントを表示できません。" }, 403);
  }

  const availableAccounts = await resolveAdAccounts("all");
  const accounts = availableAccounts
    .filter((account) => canAccessAccount(access, account.id))
    .filter((account) => !accountParam || account.id === accountParam);

  const accountPayloads = await Promise.all(
    accounts.map(async (account) => ({
      ...account,
      campaigns: await fetchCampaignChoices(account.id),
    })),
  );

  return sendJson(res, {
    accounts: accountPayloads,
    generatedAt: new Date().toISOString(),
  });
}

async function handleManualFormLinks(res) {
  const availableAccounts = await resolveAdAccounts("all").catch(() => []);
  const accounts = availableAccounts.map((account) => {
    const keyItem = manualFormKeys.find((item) => item.accountId === account.id);
    return {
      ...account,
      hasKey: Boolean(keyItem),
      url: keyItem ? `/submit.html?account=${encodeURIComponent(account.id)}&key=${encodeURIComponent(keyItem.key)}` : "",
    };
  });
  return sendJson(res, { accounts });
}

async function handleAdminSeed(req, url, res) {
  const submittedKey = cleanText(url.searchParams.get("key") || req.headers["x-admin-key"] || "");
  if (!manualAdminKey || submittedKey !== manualAdminKey) {
    return sendJson(res, { error: "forbidden", message: "管理者キーが必要です。" }, 403);
  }

  if (req.method === "GET") {
    const seed = readSeedData();
    return sendJson(res, {
      exists: Boolean(seed?.rows?.length),
      rows: seed?.rows?.length || 0,
      accounts: seed?.accounts?.length || 0,
      range: getSeedDateRange(),
    });
  }

  if (req.method !== "POST") {
    return sendJson(res, { error: "method_not_allowed", message: "POSTのみ対応しています。" }, 405);
  }

  const body = await readRequestJson(req);
  const seed = normalizeSeedPayload(body);
  if (!seed) {
    return sendJson(res, { error: "invalid_seed", message: "前回データの形式が不正です。" }, 400);
  }

  await saveSeedPayload(seed);
  return sendJson(res, {
    ok: true,
    rows: seed.rows.length,
    accounts: seed.accounts.length,
    range: { since: seed.since, until: seed.until },
  });
}

async function resolveAdAccounts(accountParam = "all") {
  if (accountParam && accountParam !== "all") {
    const id = normalizeCustomerId(accountParam);
    const configured = getConfiguredManualAccounts().find((account) => account.id === id);
    const metadata = await fetchCustomerMetadata(id).catch(() => null);
    return [metadata || configured || { id, name: id, status: "configured" }];
  }

  if (!config.customerIds.length && config.loginCustomerId) {
    const managedAccounts = await fetchManagedCustomerAccounts(config.loginCustomerId).catch((error) => {
      console.warn(`MCC配下アカウント取得をスキップしました: ${error.message}`);
      return [];
    });
    if (managedAccounts.length) return managedAccounts;
  }

  const configuredIds = config.customerIds.length
    ? config.customerIds
    : await fetchAccessibleCustomerIds().catch(() => []);

  if (configuredIds.length) {
    const manualAccounts = getConfiguredManualAccounts();
    const accounts = await Promise.all(
      configuredIds.map(async (id) => {
        const metadata = await fetchCustomerMetadata(id).catch(() => null);
        return metadata || manualAccounts.find((account) => account.id === id) || { id, name: id, status: "configured" };
      }),
    );
    return accounts
      .filter((account) => account.id)
      .filter((account, index, self) => self.findIndex((item) => item.id === account.id) === index)
      .sort((a, b) => a.name.localeCompare(b.name, "ja"));
  }

  const seedAccounts = readSeedData()?.accounts || [];
  return seedAccounts.length ? seedAccounts : getConfiguredManualAccounts();
}

function getConfiguredManualAccounts() {
  const accounts = new Map();
  manualFormKeys.forEach((item) => {
    if (!item.accountId) return;
    accounts.set(item.accountId, {
      id: item.accountId,
      name: item.label || item.accountId,
      status: "manual-config",
    });
  });
  return [...accounts.values()].sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

async function fetchAccessibleCustomerIds() {
  const missing = getMissingConfig();
  if (missing.length) return [];
  const payload = await googleAdsRequest("/customers:listAccessibleCustomers", { method: "GET" });
  return (payload.resourceNames || [])
    .map((resourceName) => normalizeCustomerId(String(resourceName).replace(/^customers\//, "")))
    .filter(Boolean);
}

async function fetchManagedCustomerAccounts(managerCustomerId) {
  const query = `
    SELECT
      customer_client.client_customer,
      customer_client.id,
      customer_client.descriptive_name,
      customer_client.manager,
      customer_client.status,
      customer_client.level
    FROM customer_client
    WHERE customer_client.status != 'CANCELED'
    ORDER BY customer_client.level, customer_client.descriptive_name
  `;
  const chunks = await searchStream(managerCustomerId, query);
  const accounts = new Map();
  chunks
    .flatMap((chunk) => chunk.results || [])
    .forEach((row) => {
      const client = row.customerClient || row.customer_client || {};
      const id = normalizeCustomerId(client.id || client.clientCustomer || client.client_customer || "");
      if (!id || id === normalizeCustomerId(managerCustomerId) || client.manager) return;
      accounts.set(id, {
        id,
        name: cleanText(client.descriptiveName || client.descriptive_name || id),
        status: cleanText(client.status || ""),
        level: Number(client.level) || 0,
      });
    });
  return [...accounts.values()].sort((a, b) => {
    const levelSort = (a.level || 0) - (b.level || 0);
    if (levelSort) return levelSort;
    return a.name.localeCompare(b.name, "ja");
  });
}

async function fetchCustomerMetadata(customerId) {
  if (!customerId) return null;
  const query = `
    SELECT
      customer.id,
      customer.descriptive_name,
      customer.manager,
      customer.status
    FROM customer
    LIMIT 1
  `;
  const chunks = await searchStream(customerId, query);
  const result = chunks.flatMap((chunk) => chunk.results || [])[0];
  const customer = result?.customer || {};
  const id = normalizeCustomerId(customer.id || customerId);
  if (!id) return null;
  return {
    id,
    name: cleanText(customer.descriptiveName || customer.descriptive_name || id),
    status: customer.status || (customer.manager ? "MANAGER" : "ENABLED"),
    isManager: Boolean(customer.manager),
  };
}

async function fetchCampaignChoices(customerId) {
  const missing = getMissingConfig();
  if (missing.length) return getSeedCampaignChoices(customerId);
  const query = `
    SELECT
      campaign.id,
      campaign.name,
      campaign.status
    FROM campaign
    WHERE campaign.status != 'REMOVED'
    ORDER BY campaign.name
  `;
  try {
    const chunks = await searchStream(customerId, query);
    return chunks
      .flatMap((chunk) => chunk.results || [])
      .map((row) => ({
        id: cleanText(row.campaign?.id || ""),
        name: cleanText(row.campaign?.name || "(未設定キャンペーン)"),
        status: cleanText(row.campaign?.status || ""),
      }))
      .filter((campaign) => campaign.id || campaign.name)
      .sort((a, b) => a.name.localeCompare(b.name, "ja"));
  } catch (error) {
    const seedCampaigns = getSeedCampaignChoices(customerId);
    if (seedCampaigns.length) return seedCampaigns;
    console.warn(`入力フォーム用キャンペーン取得をスキップしました: ${error.message}`);
    return [];
  }
}

function getSeedCampaignChoices(customerId) {
  const normalizedAccountId = normalizeCustomerId(customerId || "");
  const seed = readSeedData();
  if (!normalizedAccountId || !Array.isArray(seed?.rows)) return [];

  const campaigns = new Map();
  seed.rows.forEach((row) => {
    if (normalizeCustomerId(row.accountId || "") !== normalizedAccountId) return;
    const id = cleanText(row.campaignId || row.campaignName || "");
    const name = cleanText(row.campaignName || row.campaignId || "");
    if (!id || !name) return;
    campaigns.set(id, { id, name, status: cleanText(row.campaignStatus || row.status || "seed-cache") });
  });

  return [...campaigns.values()].sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

async function fetchGoogleAdsRows(since, until, customerId) {
  const query = `
    SELECT
      segments.date,
      customer.id,
      customer.descriptive_name,
      campaign.id,
      campaign.name,
      campaign.status,
      ad_group.id,
      ad_group.name,
      ad_group.status,
      ad_group_ad.ad.id,
      ad_group_ad.ad.name,
      ad_group_ad.ad.type,
      ad_group_ad.status,
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.conversions,
      metrics.conversions_value
    FROM ad_group_ad
    WHERE segments.date BETWEEN '${since}' AND '${until}'
      AND campaign.status != 'REMOVED'
      AND ad_group.status != 'REMOVED'
      AND ad_group_ad.status != 'REMOVED'
    ORDER BY segments.date DESC
  `;
  const chunks = await searchStream(customerId, query);
  return chunks.flatMap((chunk) => chunk.results || []);
}

async function searchStream(customerId, query) {
  return googleAdsRequest(`/customers/${normalizeCustomerId(customerId)}/googleAds:searchStream`, {
    method: "POST",
    body: { query },
  });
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
  if (oauthTokenPromise) return oauthTokenPromise;

  oauthTokenPromise = refreshAccessToken().finally(() => {
    oauthTokenPromise = null;
  });
  return oauthTokenPromise;
}

async function refreshAccessToken() {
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
    throw new Error(getPublicOAuthErrorMessage(payload, response.status));
  }
  oauthCache = {
    accessToken: payload.access_token,
    expiresAt: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
  };
  return oauthCache.accessToken;
}

function getPublicOAuthErrorMessage(payload = {}, status = 0) {
  const rawMessage = cleanText(payload.error_description || payload.error || `OAuth token error ${status}`);
  if (/invalid_grant/i.test(rawMessage)) {
    return "Google認証の有効期限が切れている可能性があります。setup.html からAMHiのGoogleアカウントで再認証してください。";
  }
  if (/invalid_client/i.test(rawMessage)) {
    return "Google OAuthのクライアントIDまたはシークレットを確認してください。";
  }
  if (/Bad Request/i.test(rawMessage)) {
    return "Google OAuthトークンを更新できませんでした。AMHiのGoogleアカウントで再認証してください。";
  }
  return rawMessage || "Google OAuthトークンを更新できませんでした。";
}

function getPublicGoogleAdsErrorMessage(error) {
  const message = cleanText(error?.message || String(error || ""));
  if (!message) return "Google Ads APIの取得に失敗しました。";
  if (/OAuth|トークン|認証|Bad Request/i.test(message)) return message;
  if (/permission|denied|access|forbidden/i.test(message)) {
    return "このGoogle広告アカウントへの権限がありません。MCCまたは顧客IDの権限を確認してください。";
  }
  return message;
}

async function exchangeAuthCodeForToken(code, redirectUri) {
  const body = new URLSearchParams({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error_description || payload.error || `OAuth code exchange error ${response.status}`);
  }
  return payload;
}

function normalizeGoogleAdsInsight(row, fallbackAccount) {
  const metrics = row.metrics || {};
  const customer = row.customer || {};
  const campaign = row.campaign || {};
  const adGroup = row.adGroup || row.ad_group || {};
  const adGroupAd = row.adGroupAd || row.ad_group_ad || {};
  const ad = adGroupAd.ad || {};
  const segments = row.segments || {};
  const cost = toNumber(metrics.costMicros || metrics.cost_micros) / 1_000_000;
  const impressions = toNumber(metrics.impressions);
  const clicks = toNumber(metrics.clicks);
  const conversions = toNumber(metrics.conversions);
  const conversionValue = toNumber(metrics.conversionsValue || metrics.conversions_value);
  const adName = cleanText(ad.name || ad.type || ad.id || "(未設定広告)");

  return completeMetrics({
    accountId: normalizeCustomerId(customer.id || fallbackAccount.id),
    accountName: cleanText(customer.descriptiveName || customer.descriptive_name || fallbackAccount.name || fallbackAccount.id),
    campaignId: cleanText(campaign.id || ""),
    campaignName: cleanText(campaign.name || "(未設定キャンペーン)"),
    adGroupId: cleanText(adGroup.id || ""),
    adGroupName: cleanText(adGroup.name || "(未設定広告グループ)"),
    adsetId: cleanText(adGroup.id || ""),
    adsetName: cleanText(adGroup.name || "(未設定広告グループ)"),
    adId: cleanText(ad.id || ""),
    adName,
    adType: cleanText(ad.type || ""),
    campaignStatus: cleanText(campaign.status || "-"),
    adGroupStatus: cleanText(adGroup.status || "-"),
    adStatus: cleanText(adGroupAd.status || "-"),
    status: cleanText(adGroupAd.status || adGroup.status || campaign.status || "-"),
    budgetType: cleanText(ad.type || "-"),
    currentBudget: 0,
    date: cleanText(segments.date || ""),
    spend: cost,
    cost,
    impressions,
    reach: 0,
    clicks,
    conversions,
    revenue: conversionValue,
    conversionValue,
  });
}

function completeMetrics(row) {
  const spend = toNumber(row.spend ?? row.cost);
  const impressions = toNumber(row.impressions);
  const clicks = toNumber(row.clicks);
  const conversions = toNumber(row.conversions);
  const revenue = toNumber(row.revenue ?? row.conversionValue);
  return {
    ...row,
    spend,
    cost: spend,
    currentBudget: toNumber(row.currentBudget),
    budgetType: String(row.budgetType || "-"),
    impressions,
    reach: toNumber(row.reach),
    clicks,
    conversions,
    revenue,
    conversionValue: revenue,
    ctr: toNumber(row.ctr) || safeDivide(clicks, impressions) * 100,
    cpc: toNumber(row.cpc) || safeDivide(spend, clicks),
    cpm: toNumber(row.cpm) || safeDivide(spend, impressions) * 1000,
    cvr: toNumber(row.cvr) || safeDivide(conversions, clicks) * 100,
    cpa: toNumber(row.cpa) || safeDivide(spend, conversions),
    roas: toNumber(row.roas) || safeDivide(revenue, spend) * 100,
  };
}

function getMissingConfig() {
  const missing = [];
  if (!config.developerToken) missing.push("GOOGLE_ADS_DEVELOPER_TOKEN");
  if (!config.clientId) missing.push("GOOGLE_ADS_CLIENT_ID");
  if (!config.clientSecret) missing.push("GOOGLE_ADS_CLIENT_SECRET");
  if (!config.refreshToken) missing.push("GOOGLE_ADS_REFRESH_TOKEN");
  return missing;
}

async function buildPublicConfig() {
  const missing = getMissingConfig();
  const apiAccounts = missing.length ? [] : await resolveAdAccounts("all").catch(() => []);
  const seedAccounts = readSeedData()?.accounts || [];
  const seedRange = getSeedDateRange();
  const fallbackAccounts = seedAccounts.length ? seedAccounts : getConfiguredManualAccounts();
  const accounts = apiAccounts.length ? apiAccounts : fallbackAccounts;
  const hasAccountAccess = missing.length === 0 && apiAccounts.length > 0;
  const hasSeedData = seedAccounts.length > 0 && Boolean(seedRange);
  const hasSeedFallback = !hasAccountAccess && hasSeedData;
  return {
    connected: hasAccountAccess || hasSeedData,
    missing,
    error: hasSeedFallback
      ? "Google Ads APIは未接続ですが、CSV/スクリプト取込データを表示しています。"
      : missing.length === 0 && !hasAccountAccess
        ? "Google Ads APIで広告アカウントを取得できません。GOOGLE_ADS_CUSTOMER_IDS または権限を確認してください。"
        : "",
    apiVersion: config.apiVersion,
    loginCustomerId: config.loginCustomerId ? maskCustomerId(config.loginCustomerId) : "",
    configuredCustomerIds: config.customerIds.map(maskCustomerId),
    accounts: accounts.map((account) => ({
      ...account,
      maskedId: maskCustomerId(account.id),
    })),
    seedRange,
    cacheTtlMinutes: Math.round(CACHE_TTL_MS / 60000),
  };
}

async function buildSeedInsightsPayload(since, until, accountParam = "all", apiError = null) {
  const seed = readSeedData();
  if (!seed?.rows?.length) return null;
  const accountId = accountParam && accountParam !== "all" ? normalizeCustomerId(accountParam) : "";
  const rows = seed.rows.filter((row) => {
    if (isIsoDate(since) && row.date < since) return false;
    if (isIsoDate(until) && row.date > until) return false;
    if (accountId && row.accountId !== accountId) return false;
    return true;
  });
  if (!rows.length) return null;
  const accountIds = new Set(rows.map((row) => row.accountId).filter(Boolean));
  const accounts = (seed.accounts || []).filter((account) => !accountIds.size || accountIds.has(account.id));
  return {
    source: "seed-cache",
    fetchedAt: seed.generatedAt || new Date().toISOString(),
    since,
    until,
    accounts,
    rows,
    warning: apiError
      ? `Google Ads API取得不可のため前回取得済みデータを表示しています: ${apiError.message}`
      : "Google Ads API取得不可のため前回取得済みデータを表示しています。",
  };
}

function readSeedData() {
  const filePath = [RUNTIME_SEED_DATA_FILE, SEED_DATA_FILE, RENDER_SECRET_SEED_DATA_FILE]
    .find((candidate) => candidate && existsSync(candidate));
  if (!filePath) return null;
  try {
    const payload = JSON.parse(readFileSync(filePath, "utf8"));
    return {
      ...payload,
      accounts: Array.isArray(payload.accounts) ? payload.accounts : [],
      rows: Array.isArray(payload.rows) ? payload.rows.map(normalizeSeedRow).filter(Boolean) : [],
    };
  } catch (error) {
    console.warn(`シードデータを読み込めませんでした: ${error.message}`);
    return null;
  }
}

function normalizeSeedPayload(payload) {
  if (!payload || typeof payload !== "object") return null;
  const rows = Array.isArray(payload.rows) ? payload.rows.map(normalizeSeedRow).filter(Boolean) : [];
  if (!rows.length) return null;
  const accountMap = new Map();
  if (Array.isArray(payload.accounts)) {
    payload.accounts.forEach((account) => {
      const id = normalizeCustomerId(account?.id || "");
      if (!id) return;
      accountMap.set(id, {
        id,
        name: cleanText(account.name || id),
        status: cleanText(account.status || ""),
      });
    });
  }
  rows.forEach((row) => {
    if (!row.accountId || accountMap.has(row.accountId)) return;
    accountMap.set(row.accountId, {
      id: row.accountId,
      name: row.accountName || row.accountId,
      status: "",
    });
  });
  const dates = rows.map((row) => row.date).filter(isIsoDate).sort();
  return {
    generatedAt: cleanText(payload.generatedAt) || new Date().toISOString(),
    since: payload.since && isIsoDate(payload.since) ? payload.since : dates[0],
    until: payload.until && isIsoDate(payload.until) ? payload.until : dates[dates.length - 1],
    accounts: [...accountMap.values()].sort((a, b) => a.name.localeCompare(b.name, "ja")),
    rows,
  };
}

async function saveSeedPayload(seed) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(RUNTIME_SEED_DATA_FILE, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
}

async function ensurePushKey() {
  refreshRuntimeConfig();
  if (config.pushKey) return config.pushKey;
  const pushKey = `${randomUUID().replace(/-/g, "")}${randomUUID().replace(/-/g, "")}`;
  await updateEnvFile({ GOOGLE_ADS_PUSH_KEY: pushKey });
  refreshRuntimeConfig();
  return config.pushKey;
}

function buildGoogleAdsScript(endpoint) {
  return `/**
 * Google広告ダッシュボード送信用スクリプト
 * Google広告の「ツール」 > 「一括操作」 > 「スクリプト」へ貼り付けて実行します。
 */
var DASHBOARD_ENDPOINT = ${JSON.stringify(endpoint)};
var LOOKBACK_DAYS = 30;

function main() {
  var rows = [];

  if (typeof AdsManagerApp !== "undefined") {
    var accountIterator = AdsManagerApp.accounts().withCondition("CanManageClients = FALSE").get();
    while (accountIterator.hasNext()) {
      var account = accountIterator.next();
      AdsManagerApp.select(account);
      rows = rows.concat(fetchRowsForCurrentAccount());
    }
  } else {
    rows = fetchRowsForCurrentAccount();
  }

  postRows(rows);
}

function fetchRowsForCurrentAccount() {
  var account = AdsApp.currentAccount();
  var accountId = String(account.getCustomerId()).replace(/\\D/g, "");
  var accountName = account.getName();
  var rows = [];
  var query = [
    "SELECT",
    "  segments.date,",
    "  campaign.id,",
    "  campaign.name,",
    "  campaign.status,",
    "  ad_group.id,",
    "  ad_group.name,",
    "  ad_group.status,",
    "  ad_group_ad.ad.id,",
    "  ad_group_ad.ad.name,",
    "  ad_group_ad.ad.type,",
    "  ad_group_ad.status,",
    "  metrics.cost_micros,",
    "  metrics.impressions,",
    "  metrics.clicks,",
    "  metrics.conversions,",
    "  metrics.conversions_value",
    "FROM ad_group_ad",
    "WHERE segments.date DURING LAST_" + LOOKBACK_DAYS + "_DAYS",
    "  AND campaign.status != 'REMOVED'",
    "  AND ad_group.status != 'REMOVED'",
    "  AND ad_group_ad.status != 'REMOVED'"
  ].join("\\n");

  var report = AdsApp.report(query);
  var iterator = report.rows();
  while (iterator.hasNext()) {
    var row = iterator.next();
    var cost = toNumber(row["metrics.cost_micros"]) / 1000000;
    var conversionValue = toNumber(row["metrics.conversions_value"]);
    var adGroupId = String(row["ad_group.id"] || "");
    var adGroupName = String(row["ad_group.name"] || "-");
    rows.push({
      date: String(row["segments.date"] || ""),
      accountId: accountId,
      accountName: accountName,
      campaignId: String(row["campaign.id"] || ""),
      campaignName: String(row["campaign.name"] || "-"),
      adGroupId: adGroupId,
      adGroupName: adGroupName,
      adsetId: adGroupId,
      adsetName: adGroupName,
      adId: String(row["ad_group_ad.ad.id"] || ""),
      adName: String(row["ad_group_ad.ad.name"] || row["ad_group_ad.ad.type"] || "-"),
      adType: String(row["ad_group_ad.ad.type"] || ""),
      campaignStatus: String(row["campaign.status"] || "-"),
      adGroupStatus: String(row["ad_group.status"] || "-"),
      adStatus: String(row["ad_group_ad.status"] || "-"),
      status: String(row["ad_group_ad.status"] || row["ad_group.status"] || row["campaign.status"] || "-"),
      spend: cost,
      cost: cost,
      impressions: toNumber(row["metrics.impressions"]),
      clicks: toNumber(row["metrics.clicks"]),
      conversions: toNumber(row["metrics.conversions"]),
      revenue: conversionValue,
      conversionValue: conversionValue
    });
  }
  return rows;
}

function postRows(rows) {
  var payload = {
    generatedAt: new Date().toISOString(),
    rows: rows
  };
  var response = UrlFetchApp.fetch(DASHBOARD_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  Logger.log(response.getResponseCode());
  Logger.log(response.getContentText());
}

function toNumber(value) {
  var number = Number(value || 0);
  return isFinite(number) ? number : 0;
}`;
}

function getSeedDateRange() {
  const seed = readSeedData();
  if (!seed?.rows?.length) return null;
  const dates = seed.rows.map((row) => row.date).filter(isIsoDate).sort();
  if (!dates.length) return null;
  return {
    since: seed.since && isIsoDate(seed.since) ? seed.since : dates[0],
    until: seed.until && isIsoDate(seed.until) ? seed.until : dates[dates.length - 1],
  };
}

function normalizeSeedRow(row) {
  if (!row || typeof row !== "object" || !isIsoDate(row.date)) return null;
  return completeMetrics({
    ...row,
    accountId: normalizeCustomerId(row.accountId || ""),
    accountName: cleanText(row.accountName || row.accountId || "-"),
    campaignId: cleanText(row.campaignId || ""),
    campaignName: cleanText(row.campaignName || "-"),
    adGroupId: cleanText(row.adGroupId || row.adsetId || ""),
    adGroupName: cleanText(row.adGroupName || row.adsetName || "-"),
    adsetId: cleanText(row.adGroupId || row.adsetId || ""),
    adsetName: cleanText(row.adGroupName || row.adsetName || "-"),
    adId: cleanText(row.adId || ""),
    adName: cleanText(row.adName || row.adType || "-"),
    adType: cleanText(row.adType || ""),
    campaignStatus: cleanText(row.campaignStatus || row.status || "-"),
    adGroupStatus: cleanText(row.adGroupStatus || row.status || "-"),
    adStatus: cleanText(row.adStatus || row.status || "-"),
    status: cleanText(row.status || "-"),
    spend: toNumber(row.spend ?? row.cost),
    currentBudget: toNumber(row.currentBudget),
    impressions: toNumber(row.impressions),
    reach: toNumber(row.reach),
    clicks: toNumber(row.clicks),
    conversions: toNumber(row.conversions),
    revenue: toNumber(row.revenue ?? row.conversionValue),
    ctr: toNumber(row.ctr),
    cpc: toNumber(row.cpc),
    cpm: toNumber(row.cpm),
    cvr: toNumber(row.cvr),
    cpa: toNumber(row.cpa),
    roas: toNumber(row.roas),
  });
}

async function readManualEntries() {
  if (!existsSync(MANUAL_CV_FILE)) return [];
  try {
    const raw = JSON.parse(await readFile(MANUAL_CV_FILE, "utf8"));
    return Array.isArray(raw) ? raw.map(normalizeManualCvEntry).filter(Boolean) : [];
  } catch (error) {
    console.warn(`手入力CVファイルを読み込めませんでした: ${error.message}`);
    return [];
  }
}

async function writeManualEntries(entries) {
  await mkdir(DATA_DIR, { recursive: true });
  const normalized = entries
    .map(normalizeManualCvEntry)
    .filter(Boolean)
    .sort((a, b) => {
      const dateSort = a.date.localeCompare(b.date);
      if (dateSort) return dateSort;
      return `${a.accountName}${a.campaignName}`.localeCompare(`${b.accountName}${b.campaignName}`, "ja");
    });
  await writeFile(MANUAL_CV_FILE, `${JSON.stringify(normalized, null, 2)}\n`, "utf8");
}

async function readRequestJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text.trim()) return {};
  return JSON.parse(text);
}

function normalizeManualCvEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const date = parseDateValue(entry.date);
  const accountId = normalizeCustomerId(entry.accountId || "");
  const accountName = cleanText(entry.accountName || accountId);
  const campaignId = cleanText(entry.campaignId || "");
  const campaignName = cleanText(entry.campaignName || campaignId);
  if (!isIsoDate(date) || !accountName || !campaignName) return null;

  const normalized = {
    id: cleanText(entry.id),
    date,
    accountId,
    accountName,
    campaignId,
    campaignName,
    lineCv: nonNegativeInteger(entry.lineCv),
    phoneCv: nonNegativeInteger(entry.phoneCv),
    emailCv: nonNegativeInteger(entry.emailCv),
    formCv: nonNegativeInteger(entry.formCv),
    otherCv: nonNegativeInteger(entry.otherCv),
    memo: cleanText(entry.memo),
    source: cleanText(entry.source || "admin-dashboard"),
    updatedAt: cleanText(entry.updatedAt) || new Date().toISOString(),
  };
  normalized.id = normalized.id || buildManualEntryId(normalized);
  return normalized;
}

function manualEntryMatchesQuery(entry, url) {
  const since = url.searchParams.get("since") || "";
  const until = url.searchParams.get("until") || "";
  const account = url.searchParams.get("account") || "";
  const campaign = url.searchParams.get("campaign") || "";
  if (isIsoDate(since) && entry.date < since) return false;
  if (isIsoDate(until) && entry.date > until) return false;
  if (account && account !== "all" && ![entry.accountId, entry.accountName].includes(account)) return false;
  if (campaign && campaign !== "all" && ![entry.campaignId, entry.campaignName].includes(campaign)) return false;
  return true;
}

function buildManualEntryId(entry) {
  return [entry.date, entry.accountId || entry.accountName, entry.campaignId || entry.campaignName]
    .map((value) => String(value || "-").trim())
    .join("||");
}

function parseManualFormKeys(value) {
  return splitCsv(value)
    .map((item) => {
      const [accountId, key, ...labelParts] = item.split(":");
      return {
        accountId: normalizeCustomerId(accountId),
        key: cleanText(key),
        label: cleanText(labelParts.join(":")),
      };
    })
    .filter((item) => item.accountId && item.key);
}

function getManualAccess(url, bodyKey) {
  const key = cleanText(url.searchParams.get("key") || bodyKey || "");
  if (manualAdminKey && key && key === manualAdminKey) {
    return { hasKey: true, isAdmin: true, accountIds: null };
  }
  const matched = manualFormKeys.filter((item) => item.key === key);
  return {
    hasKey: Boolean(key && matched.length),
    isAdmin: false,
    accountIds: new Set(matched.map((item) => item.accountId)),
  };
}

function canAccessAccount(access, accountId) {
  if (access.isAdmin) return true;
  const normalized = normalizeCustomerId(accountId || "");
  return Boolean(normalized && access.accountIds?.has(normalized));
}

async function serveStatic(requestPath, res) {
  const safePath = requestPath === "/" ? "/index.html" : decodeURIComponent(requestPath);
  const filePath = path.normalize(path.join(__dirname, safePath));
  if (!filePath.startsWith(__dirname)) {
    return sendText(res, "Forbidden", 403);
  }

  try {
    const file = await readFile(filePath);
    res.writeHead(200, { "Content-Type": contentType(filePath) });
    return res.end(file);
  } catch (error) {
    return sendText(res, "Not Found", 404);
  }
}

function sendJson(res, payload, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

function sendText(res, text, status = 200) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

function sendHtml(res, html, status = 200) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
}

function contentType(filePath) {
  const ext = path.extname(filePath);
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
  }[ext] || "application/octet-stream";
}

async function readCache(key) {
  const filePath = cachePath(key);
  if (!existsSync(filePath)) return null;
  const fileStat = await stat(filePath);
  if (Date.now() - fileStat.mtimeMs > CACHE_TTL_MS) return null;
  return JSON.parse(await readFile(filePath, "utf8"));
}

async function writeCache(key, payload) {
  const dir = cacheDir();
  await mkdir(dir, { recursive: true });
  await writeFile(cachePath(key), JSON.stringify(payload), "utf8");
}

function cachePath(key) {
  const digest = createHash("sha256").update(key).digest("hex").slice(0, 24);
  return path.join(cacheDir(), `${digest}.json`);
}

function cacheDir() {
  return process.env.CACHE_DIR || path.join(__dirname, ".cache");
}

function loadEnvFile(filePath, options = {}) {
  if (!existsSync(filePath)) return;
  const text = readFileSync(filePath, "utf8");
  text.split(/\r?\n/).forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const match = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) return;
    if (!options.override && process.env[match[1]]) return;
    process.env[match[1]] = unquote(match[2].trim());
  });
}

function refreshRuntimeConfig() {
  loadEnvFile(ENV_FILE, { override: true });
  config.developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN || "";
  config.clientId = process.env.GOOGLE_ADS_CLIENT_ID || "";
  config.clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET || "";
  config.refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN || "";
  config.loginCustomerId = normalizeCustomerId(process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID || "");
  config.customerIds = splitCsv(process.env.GOOGLE_ADS_CUSTOMER_IDS || "").map(normalizeCustomerId).filter(Boolean);
  config.apiVersion = process.env.GOOGLE_ADS_API_VERSION || "v24";
  config.pushKey = process.env.GOOGLE_ADS_PUSH_KEY || "";
  config.publicBaseUrl = process.env.PUBLIC_BASE_URL || "";
}

async function updateEnvFile(updates) {
  const existing = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const lines = existing.split(/\r?\n/);
  const seen = new Set();
  const nextLines = lines.map((line) => {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match) return line;
    const key = match[1];
    if (!(key in updates)) return line;
    seen.add(key);
    return `${key}=${escapeEnvValue(updates[key])}`;
  });
  Object.entries(updates).forEach(([key, value]) => {
    if (!seen.has(key)) nextLines.push(`${key}=${escapeEnvValue(value)}`);
  });
  await writeFile(ENV_FILE, `${nextLines.join("\n").replace(/\n+$/, "")}\n`, "utf8");
  Object.entries(updates).forEach(([key, value]) => {
    process.env[key] = String(value);
  });
}

function escapeEnvValue(value) {
  const text = String(value ?? "");
  return /[\s"'#]/.test(text) ? JSON.stringify(text) : text;
}

function unquote(value) {
  if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function normalizeCustomerId(value) {
  return String(value || "").replace(/\D/g, "");
}

function normalizeCustomerList(value) {
  return splitCsv(value)
    .map(normalizeCustomerId)
    .filter(Boolean)
    .join(",");
}

function maskCustomerId(value) {
  return String(value || "").replace(/(\d{3})\d+(\d{3})$/, "$1******$2");
}

function maskSecret(value) {
  const text = String(value || "");
  if (!text) return "";
  if (text.length <= 8) return "設定済み";
  return `${text.slice(0, 4)}...${text.slice(-4)}`;
}

function splitCsv(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function isIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
}

function toNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

function safeDivide(numerator, denominator) {
  return denominator ? numerator / denominator : 0;
}

function nonNegativeInteger(value) {
  return Math.max(0, Math.round(toNumber(value)));
}

function cleanText(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function parseDateValue(value) {
  const text = cleanText(value);
  if (!text) return "";

  const ymd = text.match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?$/);
  if (ymd) return [ymd[1], String(ymd[2]).padStart(2, "0"), String(ymd[3]).padStart(2, "0")].join("-");

  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slash) {
    const year = slash[3].length === 2 ? `20${slash[3]}` : slash[3];
    return [year, String(slash[1]).padStart(2, "0"), String(slash[2]).padStart(2, "0")].join("-");
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return [
      parsed.getFullYear(),
      String(parsed.getMonth() + 1).padStart(2, "0"),
      String(parsed.getDate()).padStart(2, "0"),
    ].join("-");
  }
  return text;
}

function getRequestOrigin(req) {
  const host = req.headers.host || `127.0.0.1:${PORT}`;
  const forwardedProto = req.headers["x-forwarded-proto"];
  const local = String(host).includes("localhost") || String(host).includes("127.0.0.1");
  const protocol = forwardedProto || (local ? "http" : "https");
  return `${protocol}://${host}`;
}

function normalizeBaseUrl(value) {
  const text = cleanText(value);
  if (!text) return "";
  return text.replace(/\/+$/, "");
}

function isLocalUrl(value) {
  try {
    const url = new URL(value);
    return ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  } catch {
    return false;
  }
}

function buildSetupResultHtml(title, message, ok) {
  const tone = ok ? "#1d7f4f" : "#b42318";
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f7fb;color:#162033;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    main{width:min(520px,calc(100% - 32px));padding:28px;border:1px solid #d8e0ec;border-radius:8px;background:#fff;box-shadow:0 12px 32px rgba(22,32,51,.10)}
    h1{margin:0 0 12px;color:${tone};font-size:23px}
    p{line-height:1.7;color:#5c6a7d}
    a{display:inline-flex;margin-top:12px;padding:11px 16px;border-radius:7px;background:#2563eb;color:#fff;text-decoration:none;font-weight:700}
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <a href="/setup.html">設定画面へ戻る</a>
  </main>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
