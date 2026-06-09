import { readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.dirname(__dirname);
const inputPath = process.argv[2] || path.join(rootDir, "data", "google-ads-report.csv");
const outputPath = process.argv[3] || path.join(rootDir, "data", "google-ads-cache.json");

const buffer = await readFile(inputPath);
const text = decodeText(buffer);
const payload = parseGoogleAdsReport(text);

if (!payload.rows.length) {
  throw new Error("Google広告CSVから行を読み取れませんでした。");
}

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
console.log(`Imported ${payload.rows.length} rows / ${payload.accounts.length} accounts`);
console.log(`${payload.since} - ${payload.until}`);

function decodeText(buffer) {
  if (buffer[0] === 0xff && buffer[1] === 0xfe) return new TextDecoder("utf-16le").decode(buffer);
  if (buffer[0] === 0xfe && buffer[1] === 0xff) return new TextDecoder("utf-16be").decode(buffer);
  return new TextDecoder("utf-8").decode(buffer);
}

function parseGoogleAdsReport(text) {
  const clean = text.replace(/^\uFEFF/, "").trim();
  const delimiter = detectDelimiter(clean);
  const rows = parseDelimitedText(clean, delimiter).filter((row) => row.some((cell) => cleanText(cell)));
  const headerIndex = findHeaderRow(rows);
  if (headerIndex < 0) return { generatedAt: new Date().toISOString(), since: "", until: "", accounts: [], rows: [] };

  const headers = rows[headerIndex].map(cleanText);
  const range = parseReportRange(rows.slice(0, headerIndex));
  const indexes = buildIndexes(headers);
  const importedRows = rows
    .slice(headerIndex + 1)
    .map((cells) => normalizeReportRow(cells, indexes, range))
    .filter(Boolean);
  const accounts = [{
    id: "9372113842",
    name: "エイムハイ MCC",
    status: "csv-import",
  }];
  return {
    generatedAt: new Date().toISOString(),
    since: range.since || range.until,
    until: range.until || range.since,
    accounts,
    rows: importedRows,
  };
}

function detectDelimiter(text) {
  const line = text.split(/\r?\n/).find((item) => item.trim()) || "";
  const candidates = ["\t", ",", ";"];
  return candidates
    .map((delimiter) => ({ delimiter, count: parseDelimitedText(line, delimiter)[0]?.length || 0 }))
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

function findHeaderRow(rows) {
  return rows.findIndex((row) => {
    const headers = row.map(normalizeHeader);
    return headers.includes(normalizeHeader("キャンペーン")) &&
      headers.includes(normalizeHeader("広告グループ")) &&
      headers.includes(normalizeHeader("費用"));
  });
}

function parseReportRange(rows) {
  const joined = rows.flat().map(cleanText).join(" ");
  const match = joined.match(/(\d{4}年\d{1,2}月\d{1,2}日)\s*[-〜～]\s*(\d{4}年\d{1,2}月\d{1,2}日)/);
  if (!match) return { since: "", until: "" };
  return { since: parseDateValue(match[1]), until: parseDateValue(match[2]) };
}

function buildIndexes(headers) {
  const normalized = headers.map(normalizeHeader);
  const find = (...labels) => {
    for (const label of labels) {
      const index = normalized.indexOf(normalizeHeader(label));
      if (index !== -1) return index;
    }
    return -1;
  };
  return {
    status: find("広告のステータス", "ステータス"),
    longHeadline: find("長い広告見出し"),
    headline1: find("広告見出し 1"),
    adName: find("広告名"),
    campaignName: find("キャンペーン"),
    adGroupName: find("広告グループ"),
    adType: find("広告の種類"),
    impressions: find("表示回数", "インプレッション"),
    clicks: find("インタラクション", "クリック数"),
    cpc: find("平均費用"),
    spend: find("費用"),
    cvr: find("コンバージョン率"),
    conversions: find("コンバージョン"),
    cpa: find("コンバージョン単価"),
  };
}

function normalizeReportRow(cells, indexes, range) {
  if (cells.some((cell) => cleanText(cell).startsWith("合計:"))) return null;
  const get = (key) => indexes[key] >= 0 ? cleanText(cells[indexes[key]]) : "";
  const campaignName = get("campaignName");
  const adGroupName = get("adGroupName");
  const adName = get("adName") || get("headline1") || get("longHeadline") || get("adType") || "広告";
  if (!campaignName && !adGroupName && !adName) return null;

  const spend = parseNumber(get("spend"));
  const impressions = parseNumber(get("impressions"));
  const clicks = parseNumber(get("clicks"));
  const conversions = parseNumber(get("conversions"));
  const cpc = parseNumber(get("cpc"));
  const cvr = parseNumber(get("cvr"));
  const cpa = parseNumber(get("cpa"));

  return completeMetrics({
    date: range.until || range.since,
    accountId: "9372113842",
    accountName: "エイムハイ MCC",
    campaignId: "",
    campaignName: campaignName || "(未設定キャンペーン)",
    adGroupId: "",
    adGroupName: adGroupName || "(未設定広告グループ)",
    adsetId: "",
    adsetName: adGroupName || "(未設定広告グループ)",
    adId: "",
    adName,
    adType: get("adType"),
    status: get("status") || "-",
    spend,
    cost: spend,
    impressions,
    clicks,
    conversions,
    revenue: 0,
    conversionValue: 0,
    cpc,
    cvr,
    cpa,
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
    currentBudget: 0,
    budgetType: row.adType || "-",
    impressions,
    reach: 0,
    clicks,
    conversions,
    revenue,
    conversionValue: revenue,
    ctr: safeDivide(clicks, impressions) * 100,
    cpc: toNumber(row.cpc) || safeDivide(spend, clicks),
    cpm: safeDivide(spend, impressions) * 1000,
    cvr: toNumber(row.cvr) || safeDivide(conversions, clicks) * 100,
    cpa: toNumber(row.cpa) || safeDivide(spend, conversions),
    roas: safeDivide(revenue, spend) * 100,
  };
}

function parseDateValue(value) {
  const match = cleanText(value).match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
  if (!match) return "";
  return [match[1], match[2].padStart(2, "0"), match[3].padStart(2, "0")].join("-");
}

function parseNumber(value) {
  const text = cleanText(value).replace(/[￥¥円,\s]/g, "").replace(/%$/, "");
  if (!text || text === "--" || text === "-") return 0;
  const number = Number(text);
  return Number.isFinite(number) ? number : 0;
}

function toNumber(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

function safeDivide(numerator, denominator) {
  return denominator ? numerator / denominator : 0;
}

function cleanText(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function normalizeHeader(value) {
  return cleanText(value)
    .toLowerCase()
    .replace(/[＿_\-\s　./\\()[\]{}【】「」『』:：]/g, "");
}
