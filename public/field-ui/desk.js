import { coverKey, findPhoto, photoTile, showPhoto } from "./photos.js";
import { btn, el, n, opt } from "./dom.js";
import {
  allowImport,
  allowTrial,
  broken,
  canRecover,
  catalog,
  confirmRestore,
  demo,
  exampleDeck,
  original,
  persist,
  recoverState,
  replaceBook,
  s,
  stored,
  trialKey,
} from "./storage.js";
import {
  block,
  createFor,
  currentEvent,
  displayTime,
  matchFocus,
  readPartSelection,
  renderBuildList,
  renderMatchPicks,
  tab,
  update,
} from "./score.js";
import {
  collectResults,
  configKey,
  nextPick,
  preferredDeck,
  exact,
  matchLabel,
  norm,
  partIndex,
  percent,
  reachedTarget,
  remainingOrder,
  scoreMatch,
  sourceDeck,
  summarize,
  winLine,
} from "./rules.js";
import { archiveActions } from "./archive.js";
import { parseBackup, serializeBackup } from "./book.js";
const glyphs = {
  match:
    "M4 5l2 5 13 12 3-3L10 6 4 5Zm12 10 4-4 2-7-6 2-4 4M8 15l-6 5 3 2 6-5M3 13l7 7m4 0 7-7",
  bolt: "M13 2 3.5 14H11l-1 8L21 9h-8z",
  chart: "M4 20v-7h3v7zm7 0V5h3v15zm7 0V9h3v11z",
  stack: "m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  cup: "M6 3h12v6c0 9-12 9-12 0V3Zm0 2H2c0 5 1 7 5 7m11-7h4c0 5-1 7-5 7M12 16v4m-5 1h10",
  close: "M5 5l14 14M19 5 5 19",
  settings:
    "M5 9 3 8l2-4 3 1 2-1 1-2h3l1 3 2 1 3-1 2 4-2 2v3l1.5 2-2 4-3-1-2 1-1 2h-4l-1-3-2-1-3 1-2-4 2-2v-3Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  play: "M6 3v18l15-9Z",
  download: "M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5",
  upload: "M4 16v4h16v-4M12 15V3M7 8l5-5 5 5",
  reset: "M3 11a9 9 0 1 1 3 8M3 5v6h6",
  shield: "M12 2 3 6v5c0 4 4 9 9 11 5-2 9-7 9-11V6l-9-4Zm-4 9 3 3 5-6",
  timer: "M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M9 2h6m-3 0v4m0 4v4l3 2m3-8 2-2",
};
function icon(type) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg"),
    path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("glyph");
  path.setAttribute("d", glyphs[type]);
  svg.append(path);
  return svg;
}
for (const item of document.querySelectorAll("[data-icon]"))
  item.prepend(icon(item.dataset.icon));
function emblem(label, view = "") {
  const photo = findPhoto(label);
  if (!photo || !view) return photoTile(photo);
  const name = catalog.bladeNames[photo.id] || photo.code;
  return photoTile(photo, {
    name,
    show: showPhoto,
    large: true,
    caption: view === "hero",
  });
}
let toastHandle;
function toast(msg) {
  const notice = el("toast");
  notice.textContent = msg;
  notice.hidden = false;
  clearTimeout(toastHandle);
  toastHandle = setTimeout(() => (notice.hidden = true), 2900);
}
function ask(title, description, confirmText, danger = false) {
  const dialog = el("ask");
  el("askTitle").textContent = title;
  el("askDescription").textContent = description;
  el("doAsk").textContent = confirmText;
  el("doAsk").className = danger ? "destructive" : "primary";
  return new Promise((resolve) => {
    dialog.returnValue = "";
    el("cancelAsk").onclick = () => dialog.close("cancel");
    el("doAsk").onclick = () => dialog.close("ok");
    dialog.onclose = () => resolve(dialog.returnValue === "ok");
    dialog.showModal();
  });
}
function titleLine(text, glyph, action, fn) {
  const row = n("div", "", "row titleLine"),
    h = n("h2", text);
  h.prepend(icon(glyph));
  row.append(h);
  if (fn) {
    const b = btn(action, fn);
    b.className = "link";
    row.append(b);
  }
  return row;
}
function ratio(win, total) {
  return total ? Math.round((win / total) * 100) + "%" : "—";
}
function metrics(e, rows, mode) {
  const w = rows.filter((r) => r.outcome === "勝").length;
  const group = n("div", "", "metrics");
  for (const [value, label] of [
    [ratio(w, rows.length), "整場勝率"],
    [rows.length, "場次"],
    [w, "勝"],
    [rows.length - w, "敗"],
  ]) {
    const col = n("div", "");
    col.append(n("strong", value), n("small", label));
    group.append(col);
  }
  if (mode === "day") group.classList.add("daily");
  e.append(group);
}
function dashboard() {
  const today = el("today"),
    deck = el("deckPreview");
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  const matches = s.matches.filter((m) => m.at >= +since);
  today.replaceChildren(
    titleLine("今日戰況", "chart", "所有紀錄", () => openGames("")),
  );
  metrics(today, matches, "day");
  if (!matches.length)
    today.append(n("p", "完成對戰或補登比分後，這裡會更新。", "tip"));
  else {
    const streak = n("div", "", "streak");
    for (const m of matches.slice(0, 10))
      streak.append(n("span", m.outcome, m.outcome === "勝" ? "win" : "bad"));
    today.append(
      n("small", "最近 " + streak.childElementCount + " 場 · 左側最新"),
      streak,
    );
  }
  const personal = !!s.builds.length;
  deck.replaceChildren(
    titleLine(
      personal ? "常用配置" : "建議配置",
      "stack",
      personal ? "管理配置" : "自行建立",
      () => (personal ? tab("builds") : createFor("matches")),
    ),
  );
  const groups = collectResults(s, "", 0);
  const examples = personal ? [] : exampleDeck(3);
  const builds = personal
    ? s.builds
        .slice()
        .sort(
          (a, b) =>
            groups.get(exact(b)).rows.length - groups.get(exact(a)).rows.length,
        )
        .slice(0, 4)
    : examples;
  for (const b of builds) {
    const row = personal ? btn("", () => showBuildStats(b)) : n("div", "");
    row.className = "deckItem";
    const copy = n("div", "");
    const [blade, ...rest] = summarize(b).split("／");
    copy.append(n("strong", blade), n("small", rest.join("  ·  ")));
    row.append(emblem(exact(b)), copy);
    if (personal) {
      const g = groups.get(exact(b));
      const value = n("div", "", "deckPct");
      value.append(
        n("strong", percent(g)),
        n("small", g.rows.length ? g.rows.length + " 局" : "尚未出戰"),
      );
      row.append(value);
    }
    deck.append(row);
  }
  if (!personal && examples.length) {
    const add = btn("加入這 " + examples.length + " 套配置", () =>
      addStarters(3, false),
    );
    add.className = "wide";
    add.prepend(icon("plus"));
    deck.append(add);
  }
}
function configureHome(match, item) {
  const reuse = el("reuseDeck");
  const live = match?.ready && matchFocus;
  document.body.classList.toggle("banMode", !!match && !match.ready);
  if (live || (match && !match.ready)) {
    reuse.hidden = true;
    return;
  }
  dashboard();
  el("heroSub").textContent = match
    ? "暫停中 · " + scoreMatch(match).join(" : ")
    : item?.name || "選好配置，記下每局勝負";
  el("resumeMatch").textContent = match
    ? "繼續計分　" + scoreMatch(match).join(" : ")
    : "回到計分板";
  showFormat();
}
function showFormat() {
  const format = el("preset").value;
  for (const b of el("formats").children)
    b.setAttribute("aria-pressed", String(b.dataset.format === format));
  const size = Number(el("deckSize").value);
  const previous = s.matches.find((m) => !m.finalScore);
  const members = sourceDeck(previous);
  const reuse = el("reuseDeck");
  const available =
    !s.draft && !currentEvent()?.endedAt && members.length === size;
  const opener = available
    ? members[0]
    : preferredDeck(size)[0] || (!s.builds.length && exampleDeck(1)[0]);
  const key = coverKey(s.draft, opener, {
    nextPick,
    reachedTarget,
    exact,
    configKey,
  });
  el("heroArt").replaceChildren(emblem(key, "hero"));
  reuse.hidden = !available;
  reuse.textContent = Number(el("banSize").value)
    ? "沿用上場陣容，重新選 Ban"
    : "沿用上場陣容開打";
  el("nextMatch").textContent = available ? "調整陣容" : "選擇出戰配置";
  el("nextMatch").classList.toggle("primary", !available);
  reuse.onclick = () => {
    if (!available || s.draft) return;
    el("nextMatch").click();
    if (el("stageRoster").hidden) return;
    const picks = [...el("homeSlots").querySelectorAll("select")];
    picks.forEach((pick, i) => {
      pick.value = "";
      pick.dataset.previous = members[i].id;
    });
    renderMatchPicks();
    el("awaySlots")
      .querySelectorAll("input")
      .forEach((x) => (x.value = ""));
    updateLineup();
    el("newMatch").requestSubmit();
  };
  el("presetSummary").hidden = !["limited", "five"].includes(format);
}
for (const b of el("formats").children)
  b.onclick = () => {
    el("preset").value = b.dataset.format;
    el("preset").onchange();
    el("setupIssue").textContent = "";
  };
for (const name of ["banSize", "deckSize"])
  el(name).addEventListener("input", showFormat);
const target = el("matchTarget"),
  stepper = n("div", "", "stepper");
const down = btn("", () => target.stepDown()),
  up = btn("", () => target.stepUp());
down.setAttribute("aria-label", "目標減一分");
up.setAttribute("aria-label", "目標加一分");
down.append(icon("minus"));
up.append(icon("plus"));
const targetLabel = target.parentElement;
targetLabel.setAttribute("for", "matchTarget");
stepper.append(down, target, up);
targetLabel.after(stepper);
el("stageSetup").insertBefore(
  el("reuseDeck"),
  el("stageSetup").querySelector(".entryChoices"),
);
el("reuseDeck").className = "primary wide";
el("newEventBtn").className = "link";
el("eventForm").addEventListener("submit", () => window.scrollTo(0, 0));
document
  .querySelector(".brand[href='#matches']")
  ?.addEventListener("click", (e) => {
    e.preventDefault();
    tab("matches");
  });

let swapFrom = null;
const picks = () => [...el("homeSlots").querySelectorAll("select")];
function updateLineup() {
  const slots = picks(),
    rail = el("autoLineup");
  rail.replaceChildren();
  const selected = slots.map((x) => x.value).filter(Boolean);
  const starters = exampleDeck().filter(
    (b) => !s.builds.some((other) => exact(other) === exact(b)),
  );
  if (s.builds.length < slots.length && starters.length) {
    const limit = Math.min(slots.length - s.builds.length, starters.length);
    const add = btn("加入 " + limit + " 套建議配置", () =>
      addStarters(limit, true),
    );
    add.className = "wide";
    add.prepend(icon("plus"));
    rail.append(add);
  }
  const used = new Set(selected);
  for (const [i, select] of slots.entries()) {
    const label = select.parentElement;
    select.onchange = () => {
      swapFrom = null;
      updateLineup();
      el("setupIssue").textContent = "";
    };
    const taken =
      select.value && selected.filter((x) => x === select.value).length > 1;
    select.setAttribute("aria-invalid", String(!!taken));
    if (label.querySelector("button")) continue;
    label.firstChild.remove();
    const tag = btn(String(i + 1), () => {
      if (swapFrom === null) swapFrom = i;
      else {
        const other = slots[swapFrom];
        if (other && other !== select) {
          const a = other.value;
          const b = select.value;
          other.value = "";
          select.value = "";
          other.dataset.previous = b;
          select.dataset.previous = a;
          renderMatchPicks();
        }
        swapFrom = null;
      }
      updateLineup();
    });
    tag.setAttribute("aria-label", "交換第 " + (i + 1) + " 順位");
    label.prepend(tag);
  }
  slots.forEach((select, i) =>
    select.parentElement
      .querySelector("button")
      .setAttribute("aria-pressed", String(swapFrom === i)),
  );
  if (swapFrom !== null)
    rail.append(
      n(
        "p",
        "已選第 " + (swapFrom + 1) + " 順位，再點一個順位交換。",
        "swapHelp",
      ),
    );
  if (selected.length !== used.size)
    rail.append(n("p", "有重複的配置，請改選其中一套。", "bad"));
}
function addStarters(count, inRoster) {
  const additions = exampleDeck()
    .filter((b) => !s.builds.some((old) => exact(old) === exact(b)))
    .slice(0, count);
  if (!additions.length) {
    toast("沒有其他建議配置，請自行挑選零件");
    return;
  }
  s.builds.push(...additions);
  if (!s.selected) s.selected = additions[0].id;
  el("matchBuildQuery").value = "";
  if (persist()) toast("已加入 " + additions.length + " 套配置");
  update();
  if (inRoster) {
    const reserved = new Set(picks().map((i) => i.value));
    const available = s.builds.filter((b) => !reserved.has(b.id));
    for (const p of picks())
      if (!p.value && available.length) p.value = available.shift().id;
    updateLineup();
    el("setupIssue").textContent = "";
  }
  dashboard();
}
el("backMatch").addEventListener("click", () => {
  swapFrom = null;
  showFormat();
});
el("nextMatch").addEventListener("click", () => {
  swapFrom = null;
  updateLineup();
});
el("quickHome").setAttribute("aria-label", "我方比分");
el("quickAway").setAttribute("aria-label", "對手比分");
el("startMatch").addEventListener("click", () => (swapFrom = null));
function renderPair(container, m, i, j) {
  const old = container.querySelector(".pairNote");
  if (old) old.remove();
  const parts = [];
  const next =
    remainingOrder(m, "home").filter((x) => x !== i)[0] ??
    m.lineup.home.slots.find((x) => !m.banHome.includes(x));
  if (next != null && next !== i) parts.push("下一顆 " + (next + 1) + " 號");
  if (j >= 0 && m.away[j]) parts.push("對手 " + m.away[j]);
  if (parts.length)
    container.append(n("small", parts.join("　·　"), "pairNote"));
}
function decorateMatch(box, m) {
  if (!m.ready) {
    const confirm = box.querySelector("button.primary");
    const lists = box.querySelectorAll(".banPanel");
    const track = () => {
      let remaining = 0;
      lists.forEach((panel, i) => {
        const total = panel.querySelectorAll("input:checked").length;
        remaining += m.bans - total;
        panel.querySelector("h3").textContent =
          (i ? "對手" : "我方") + "被 Ban　" + total + " / " + m.bans;
      });
      confirm.disabled = remaining !== 0;
    };
    lists.forEach((col) => col.addEventListener("change", track));
    track();
    return;
  }
  const board = box.querySelector(".scoreBoard");
  const [a, b] = scoreMatch(m);
  board.querySelectorAll(".scoreSide").forEach((col, i) => {
    if (i === 1 && m.opponentName)
      col.querySelector("span").textContent = m.opponentName;
    const marks = n("div", "", "pip");
    if (m.target > 0 && m.target <= 12) {
      for (let k = 0; k < m.target; k++)
        marks.append(n("i", "", k < (i ? b : a) ? "on" : ""));
      col.append(marks);
    }
  });
  const focus = box.querySelector(".activeTop"),
    tools = box.querySelector(".liveTools");
  const done = reachedTarget(m);
  if (done) {
    focus.hidden = true;
    tools.lastElementChild.hidden = true;
    tools.firstElementChild.classList.add("wide");
    box.querySelector(".matchMast > button").textContent = "稍後儲存";
  }
  tools.firstElementChild.prepend(icon("reset"));
  if (!done) tools.lastElementChild.prepend(icon("match"));
  const msg = box.querySelector(".liveStamp");
  if (m.rounds.length && !done) {
    const last = m.rounds.at(-1);
    if (last.replay)
      msg.textContent =
        (last.side === "home" ? "我方" : "對手") + "判罰得分 +1 · 原顆重發";
  }
  if (!done) {
    const who = box.querySelector(".matchMast .eyebrow");
    who.textContent = [m.matchRound, who.textContent]
      .filter(Boolean)
      .join(" · ");
  }
}
function emptyBuilds(list) {
  const has = s.builds.length;
  list.append(
    n(
      "p",
      has
        ? "查無符合的配置。"
        : "還沒有配置。可自行選零件，或先加入三套建議配置。",
      "tip",
    ),
  );
  if (has)
    list.append(
      btn("清除搜尋", () => {
        el("buildQuery").value = "";
        renderBuildList();
      }),
    );
  else list.append(btn("加入 3 套建議配置", () => addStarters(3, false)));
}
function practiceSummary(b) {
  const panel = el("practiceCard");
  panel.replaceChildren();
  for (const q of ["#log .card", "#extras", "#log .results"])
    document.querySelector(q).hidden = !s.builds.length;
  if (!b) {
    if (!s.builds.length)
      panel.append(btn("加入建議配置", () => addStarters(3, false)));
    return;
  }
  const g = collectResults(s, "", 0).get(exact(b));
  const line = n("div", "", "deckItem");
  const copy = n("div", "");
  copy.append(
    n("strong", summarize(b)),
    n("small", winLine(g) + " · 全部來源"),
  );
  line.append(emblem(exact(b)), copy, n("strong", percent(g)));
  panel.append(line);
}
function buildPreview() {
  const box = el("buildPreview");
  const ids = readPartSelection();
  if (!ids) {
    box.textContent = "";
    return;
  }
  const parts = ids.map((id) => partIndex.get(id).name).join("／");
  const build = { parts, partIds: ids };
  box.replaceChildren(
    emblem(exact(build), "preview"),
    n("span", summarize(build)),
  );
}
function showBuildStats(b) {
  el("scope").value = "";
  el("days").value = "0";
  tab("history");
  showInsight("parts");
  const row = Array.from(el("rankings").children).find(
    (item) => item.dataset.key === exact(b),
  );
  if (row) {
    row.open = true;
    row.scrollIntoView({ block: "start" });
  }
}
function showInsight(name) {
  for (const t of el("statsTabs").children)
    t.setAttribute("aria-pressed", String(t.dataset.insight === name));
  el("partsView").hidden = name !== "parts";
  el("gamesView").hidden = name !== "games";
  el("singleHistory").hidden = name !== "entries";
}
for (const t of el("statsTabs").children)
  t.onclick = () => showInsight(t.dataset.insight);
function openGames(key) {
  tab("history");
  showInsight("games");
  el("gameEvent").value = key;
  el("gameQuery").value = "";
  renderGames();
}
function paintGames(container, games) {
  container.replaceChildren();
  for (const m of games) {
    const details = n("details", "", "gameLine");
    const head = n("summary", "");
    const body = n("div", "");
    const group = s.events.find((x) => x.id === m.eventId);
    body.append(
      n(
        "strong",
        [m.matchRound, m.opponentName || group?.name || "自由對戰"]
          .filter(Boolean)
          .join(" · "),
      ),
      n(
        "small",
        [
          m.opponentName && group?.name,
          matchLabel[m.format],
          displayTime(m.at),
          m.finalScore ? "補登" : null,
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    head.append(
      n("span", m.outcome, "outcome " + (m.outcome === "勝" ? "win" : "bad")),
      body,
      n("b", scoreMatch(m).join(" : ")),
    );
    details.append(head);
    details.ontoggle = () => {
      if (!details.open || details.children.length > 1) return;
      details.append(block(m, true), archiveActions(m));
    };
    container.append(details);
  }
}
let gameLimit = 30;
function renderGames() {
  const picker = el("gameEvent"),
    filter = picker.value;
  picker.replaceChildren(
    opt("全部賽事", ""),
    opt("自由對戰", "free"),
    ...s.events.map((e) => opt(e.name, e.id)),
  );
  picker.value = filter;
  if (picker.selectedIndex < 0) picker.value = "";
  const query = norm(el("gameQuery").value).trim();
  const matches = s.matches.filter(
    (m) =>
      (!picker.value || (m.eventId || "free") === picker.value) &&
      norm([m.matchRound, m.opponentName].join(" ")).includes(query),
  );
  el("gameOverview").replaceChildren();
  metrics(el("gameOverview"), matches);
  const list = el("gamesList");
  paintGames(list, matches.slice(0, gameLimit));
  if (matches.length > gameLimit)
    list.append(
      btn("更多對戰", () => {
        gameLimit += 30;
        renderGames();
      }),
    );
  if (!matches.length)
    list.append(
      n(
        "p",
        query || picker.value
          ? "查無符合條件的對戰。"
          : "還沒有整場紀錄。完成計分或補登比分後即可在此查看。",
        "tip",
      ),
    );
}
el("gameEvent").onchange = el("gameQuery").oninput = () => {
  gameLimit = 30;
  renderGames();
};

const fileDate = () => new Date().toISOString().slice(0, 10);
function saveFile(name, contents, type) {
  const href = URL.createObjectURL(new Blob([contents], { type }));
  const link = n("a", "");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
function downloadBook() {
  const data = broken ? original : serializeBackup(s, demo);
  saveFile(
    "BeyRotate-" +
      (demo ? "trial-" : broken ? "original-" : "") +
      fileDate() +
      ".json",
    data,
    "application/json",
  );
}
function bookCounts(b) {
  return [
    b.builds.length + " 套配置",
    b.events.length + " 個賽事",
    b.matches.length + " 場對戰",
    b.records.length + " 筆單局快記",
    b.draft ? "含未完成對戰" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
el("manageData").onclick = () => {
  el("dataCounts").textContent = (demo ? "試打範例 · " : "") + bookCounts(s);
  el("backupStatus").textContent = "";
  el("restore").hidden = demo || !allowImport;
  el("emergency").hidden = !canRecover();
  el("dataDialog").showModal();
};
el("closeData").onclick = () => el("dataDialog").close();
el("backup").onclick = downloadBook;
el("restore").onclick = () => el("openBackup").click();
el("openBackup").onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file || demo || !allowImport) return;
  const status = el("backupStatus");
  status.textContent = "";
  try {
    if (file.size > 12 * 1024 * 1024)
      throw Error("檔案過大，請使用 12 MB 以下的 JSON 備份。");
    const next = parseBackup(await file.text());

    if (
      !(await ask(
        "還原這份備份？",
        bookCounts(next) + "。" + confirmRestore,
        "備份並還原",
        true,
      ))
    )
      return;

    if (
      original !== null ||
      stored ||
      s.draft ||
      s.matches.length ||
      s.records.length ||
      s.builds.length ||
      s.events.length
    )
      downloadBook();
    await replaceBook(next);
  } catch (error) {
    status.textContent =
      error.name === "QuotaExceededError"
        ? "裝置空間不足，原有戰績未變更。"
        : error instanceof SyntaxError
          ? "無法讀取 JSON，原有戰績未變更。"
          : error.message;
  }
};
el("emergency").onclick = async () => {
  try {
    if (!canRecover()) return;
    const next = recoverState();
    if (
      !(await ask(
        "復原上次還原前的戰績？",
        bookCounts(next) + "。會先下載目前的紀錄再復原。",
        "備份並復原",
        true,
      ))
    )
      return;
    downloadBook();
    await replaceBook(next);
  } catch {
    el("backupStatus").textContent = "無法復原，請保留備份並重新載入。";
  }
};
el("exportStats").onclick = () => {
  const csv = (v) => {
    let value = String(v);
    if (/^\s*[=+\-@\t\r]/.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  };
  const data = [
    [
      "配置",
      "狀態",
      "勝",
      "敗",
      "有效局",
      "單局勝率",
      "近十局（左側最新）",
      "計分局淨得分",
    ],
  ];
  for (const g of collectResults(s, "", 0).values()) {
    const scored = g.rows.filter((r) => r.match);
    data.push([
      g.label,
      g.current ? "現有" : "歷史",
      g.wins,
      g.rows.length - g.wins,
      g.rows.length,
      percent(g),
      g.rows
        .slice(0, 10)
        .map((r) => (r.win ? "勝" : "敗"))
        .join(""),
      scored.length
        ? scored.reduce((v, r) => v + (r.win ? r.points : -r.points), 0)
        : "",
    ]);
  }
  saveFile(
    "BeyRotate-" + (demo ? "trial-" : "") + "stats-" + fileDate() + ".csv",
    "\uFEFF" + data.map((row) => row.map(csv).join(",")).join("\r\n"),
    "text/csv;charset=utf-8",
  );
};
const trial = el("trial");
trial.hidden = demo;
el("demoBar").hidden = !demo;
document.body.classList.toggle("demo", demo);
function exitTrial() {
  try {
    sessionStorage.removeItem(trialKey);
  } catch {}
  location.replace(location.pathname);
}
el("exitDemo").onclick = exitTrial;
trial.onclick = () => {
  if (!allowTrial()) {
    toast("請先完成儲存或備份");
    return;
  }
  try {
    sessionStorage.removeItem(trialKey);
    location.href = "?mode=trial";
  } catch {
    toast("瀏覽器無法使用暫存空間");
  }
};

export {
  ask,
  buildPreview,
  configureHome,
  decorateMatch,
  emblem,
  emptyBuilds,
  openGames,
  paintGames,
  practiceSummary,
  renderGames,
  renderPair,
  showBuildStats,
  showFormat,
  showInsight,
  toast,
  updateLineup,
};
