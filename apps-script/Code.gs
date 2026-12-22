/**
 * 《董董追愛大作戰》共用排行榜 Google Apps Script Web App
 *
 * 使用步驟（約 30 秒）：
 * 1. 打開試算表「董董追愛大作戰・共用排行榜」
 * 2. 點選上方選單：擴充功能 → Apps Script
 * 3. 刪除編輯器原本內容，貼上整份 Code.gs 後按 Ctrl+S 儲存
 * 4. 點右上角「部署」→「新增部署作業」
 *    - 類型選擇「網頁應用程式」
 *    - 執行身分：「我」
 *    - 誰可以存取：「所有人」
 * 5. 複製產生的 Web App URL（結尾為 /exec），貼進 js/constants.js 的 LEADERBOARD_API_URL
 */

const SHEET_NAME = "Scores";
const MAX_RETURN = 30;
const MAX_SCORE = 500000;

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(["時間", "暱稱", "分數", "評級", "模式", "難度", "波數/關卡", "三振K", "耗時(秒)", "是否過關", "關卡名稱"]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sanitizeText_(value, fallback, maxLen) {
  const s = String(value == null ? "" : value)
    .replace(/[\r\n\t]+/g, " ")
    .replace(/^[=+\-@]+/, "") // 避免試算表公式注入
    .trim()
    .slice(0, maxLen);
  return s || fallback;
}

function doGet(e) {
  try {
    const sheet = getSheet_();
    const lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return jsonOut_({ ok: true, rows: [] });
    }
    const values = sheet.getRange(2, 1, lastRow - 1, 11).getValues();
    const rows = values
      .filter((r) => String(r[1] || "").trim() !== "")
      .map((r) => ({
        at: String(r[0] || ""),
        name: String(r[1] || "董董"),
        score: Number(r[2]) || 0,
        rank: String(r[3] || "B"),
        mode: String(r[4] || "破關"),
        diff: String(r[5] || "標準"),
        wave: Number(r[6]) || 1,
        strikeouts: Number(r[7]) || 0,
        timeSec: Number(r[8]) || 0,
        won: r[9] === true || String(r[9]).toUpperCase() === "TRUE" || String(r[9]) === "是",
        stageName: String(r[10] || ""),
      }))
      .sort((a, b) => (b.score - a.score) || ((b.wave || 0) - (a.wave || 0)) || (a.timeSec - b.timeSec))
      .slice(0, MAX_RETURN);

    return jsonOut_({ ok: true, rows });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(5000);
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    const body = JSON.parse(raw);

    const name = sanitizeText_(body.name, "董庭維", 12);
    const score = Math.max(0, Math.min(MAX_SCORE, Math.round(Number(body.score) || 0)));
    const rank = sanitizeText_(body.rank, "C", 4);
    const mode = body.mode === "無限" ? "無限" : "破關";
    const diff = ["輕鬆", "標準", "地獄"].includes(String(body.diff)) ? String(body.diff) : "標準";
    const wave = Math.max(1, Math.min(999, Math.round(Number(body.wave) || 1)));
    const strikeouts = Math.max(0, Math.min(9999, Math.round(Number(body.strikeouts) || 0)));
    const timeSec = Math.max(0, Math.min(99999, Math.round((Number(body.timeSec) || 0) * 10) / 10));
    const won = Boolean(body.won);
    const stageName = sanitizeText_(body.stageName, mode === "無限" ? `Wave ${wave}` : "校園", 20);
    const nowText = Utilities.formatDate(new Date(), "Asia/Taipei", "yyyy-MM-dd HH:mm");

    const sheet = getSheet_();
    sheet.appendRow([nowText, name, score, rank, mode, diff, wave, strikeouts, timeSec, won, stageName]);

    return jsonOut_({ ok: true, saved: { at: nowText, name, score, rank, mode, diff, wave, strikeouts, timeSec, won, stageName } });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}
