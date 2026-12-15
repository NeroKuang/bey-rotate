import { blankBook, examplesFor, readBook } from "./book.js";
// The authenticated book comes from a private, uncached response. Only the
// explicit trial mode ever persists to browser storage on the account site.
const {
  account,
  parts: PARTS,
  bladeNames,
  productKeys,
  fieldProducts,
  book,
  demo,
} = JSON.parse(document.getElementById("field-data").textContent);
const catalog = { PARTS, bladeNames, productKeys, fieldProducts };
const { testBook, exampleDeck } = examplesFor(catalog);
const trialKey = "field-trial-v2-" + account;
const saveWarning = "尚未同步，離開前請先下載備份。";
const confirmRestore = "這會取代目前登入帳號的戰績，還原前會先下載現有紀錄。";
let stored = null,
  original = null,
  broken = false,
  dirty = false,
  conflict = false;
let version = book.version,
  queued = null,
  saving = false,
  retryTimer;
const notice = document.getElementById("syncNotice");
const syncMark = document.getElementById("syncMark");
function syncState(message) {
  syncMark.textContent = message;
  syncMark.hidden = !!demo || !message;
}
function storageNotice(message, lock = false) {
  if (lock) {
    document.querySelector("main").inert = true;
    document.querySelector("nav").inert = true;
    for (const modal of document.querySelectorAll("dialog[open]"))
      modal.close("cancel");
  }
  notice.hidden = false;
  notice.replaceChildren(document.createTextNode(message + " "));
  const link = document.createElement("button");
  link.textContent = broken ? "下載原檔" : "下載備份";
  link.onclick = () => document.getElementById("backup").click();
  const action = document.createElement("button");
  action.textContent = lock ? "重新載入" : "重試";
  action.onclick = () => {
    if (lock) {
      location.reload();
      return;
    }
    if (demo) persist();
    else void flush();
  };
  notice.append(link, action);
}
function openState() {
  try {
    if (demo) {
      stored = sessionStorage.getItem(trialKey);
      original = stored;
      return stored === null ? testBook() : readBook(JSON.parse(stored));
    }
    const current = readBook(book.state);
    stored = JSON.stringify(current);
    syncState("已同步");
    return current;
  } catch {
    original = demo ? stored : JSON.stringify(book.state);
    broken = true;
    storageNotice("無法讀取戰績。已停止寫入，請先備份原檔。", true);
    return blankBook();
  }
}
let s = openState();
const canRecover = () => false;
const allowImport = !demo;
function recoverState() {
  throw Error("請選擇之前下載的備份。");
}
function allowTrial() {
  return !saving && !dirty && !broken && !queued && !conflict;
}
async function replaceBook(next) {
  if (!allowTrial() || demo) throw Error("還有未完成的同步，請稍後再試。");
  // The PUT is version-checked even if another device changed this book while
  // the file chooser or confirmation was open. Do not replace the screen on error.
  saving = true;
  syncState("還原中");
  const dialog = document.getElementById("dataDialog");
  const waitForRestore = (event) => event.preventDefault();
  dialog.addEventListener("cancel", waitForRestore);
  dialog.inert = true;
  document.getElementById("backupStatus").textContent = "還原中，請稍候…";
  try {
    await sendSnapshot(JSON.stringify(next));
    saving = false;
    location.reload();
  } catch (error) {
    syncState("");
    if (conflict) storageNotice(error.message, true);
    throw error;
  } finally {
    dialog.inert = false;
    dialog.removeEventListener("cancel", waitForRestore);
    saving = false;
  }
}
function persist() {
  if (broken || conflict) return false;
  const serial = JSON.stringify(s);
  if (demo) {
    try {
      sessionStorage.setItem(trialKey, serial);
      stored = serial;
      dirty = false;
      notice.hidden = true;
      return true;
    } catch {
      dirty = true;
      storageNotice("試打暫存失敗，離開此頁可能遺失。");
      return false;
    }
  }
  if (!saving && !queued && serial === stored) return true;
  queued = serial;
  void flush();
  return true;
}
async function sendSnapshot(serial) {
  const res = await fetch("/field-score", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, version, state: JSON.parse(serial) }),
    redirect: "error",
    signal: AbortSignal.timeout(18000),
  });
  if (res.status === 204) {
    version++;
    stored = serial;
    return;
  }
  const stop = {
    400: "資料未通過驗證，請先下載備份。",
    401: "登入已失效。請先備份，再重新登入。",
    403: "登入帳號已變更。請先備份，再重新載入。",
    409: "其他分頁或裝置已更新。已停止覆寫，請先備份再重新載入。",
    413: "戰績超過同步上限。請先下載備份。",
    415: "同步格式不符。請備份並重新載入。",
  };
  if (stop[res.status]) {
    conflict = true;
    throw Error(stop[res.status]);
  }
  throw Error("尚未同步，恢復連線會自動重試。");
}
async function flush() {
  if (saving || conflict || !queued || demo) return;
  clearTimeout(retryTimer);
  saving = true;
  syncState("同步中");
  try {
    // Only one request in flight. The most recent complete state wins within
    // this tab. A stale database version cannot win across tabs or accounts.
    while (queued) {
      const serial = queued;
      queued = null;
      try {
        await sendSnapshot(serial);
      } catch (error) {
        queued = queued || serial;
        throw error;
      }
    }
    dirty = false;
    notice.hidden = true;
    syncState("已同步");
  } catch (error) {
    dirty = true;
    syncState("未同步");
    storageNotice(
      conflict ? error.message : "暫時無法同步，重新連線後自動重試。",
      conflict,
    );
    if (!conflict) retryTimer = setTimeout(flush, 5000);
  } finally {
    saving = false;
  }
}
window.addEventListener("online", flush);
window.addEventListener("beforeunload", (e) => {
  if (saving || queued || dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
});
// Avoid restoring another player's private book through back/forward cache.
window.addEventListener("pageshow", (e) => {
  if (e.persisted && !demo && !dirty && !queued) location.reload();
});

export {
  PARTS,
  allowImport,
  allowTrial,
  bladeNames,
  broken,
  canRecover,
  catalog,
  confirmRestore,
  demo,
  dirty,
  exampleDeck,
  original,
  persist,
  recoverState,
  replaceBook,
  s,
  saveWarning,
  stored,
  trialKey,
};
