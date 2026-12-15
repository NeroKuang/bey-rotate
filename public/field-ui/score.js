import { btn, el, n, opt } from "./dom.js";
import {
  PARTS,
  bladeNames,
  broken,
  demo,
  dirty,
  persist,
  s,
  saveWarning,
  stored,
} from "./storage.js";
import {
  addBout,
  addFinish,
  assemblyType,
  builtInRatchet,
  collectResults,
  completeSuggestions,
  configKey,
  configMatches,
  defaultEventRules,
  endMatch,
  ensureHomeOrder,
  exact,
  fieldsByForm,
  finalizeLineup,
  finishLabel,
  finishOptions,
  labels,
  makeFinalScore,
  matchLabel,
  nextPick,
  normalizeSettings,
  optionLabel,
  orderSideNames,
  partIndex,
  partSuggestions,
  percent,
  preferredDeck,
  reachedTarget,
  remainingOrder,
  scoreMatch,
  selectableSlots,
  setBans,
  setupMatch,
  shiftOrder,
  shortLabel,
  singleFinishLabel,
  slotLabel,
  startOrder,
  summarize,
  uid,
  undoBout,
  winLine,
} from "./rules.js";
import {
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
  toast,
  updateLineup,
} from "./desk.js";
import { renderInsights } from "./insights.js";
let entryLimit = 30,
  orderOpen = false;
let edit = null,
  last = null,
  lastSave = 0,
  editingRecord = null,
  deleteArmed = null;
let visibleBuilds = 24,
  pendingBuildDelete = null;
function renderPicker() {
  el("firstBuild").hidden = !!s.builds.length;
  el("quickSearch").hidden = s.builds.length < 5;
  if (el("quickSearch").hidden) el("quickBuildQuery").value = "";
  const p = el("picker"),
    b = s.builds.find((x) => x.id === s.selected),
    matches = configMatches(el("quickBuildQuery").value),
    shown = matches.slice(0, 40);
  if (b && !shown.some((x) => x.id === b.id)) shown.unshift(b);
  p.replaceChildren(
    ...(shown.length
      ? shown.map((x) => opt(summarize(x), x.id))
      : [opt("先新增配置", "")]),
  );
  p.value = b?.id || "";
  el("quickBuildCount").textContent = el("quickBuildQuery").value
    ? matches.length +
      " 筆符合" +
      (matches.length > 40 ? "，請再縮小搜尋" : "") +
      "；目前配置不會被自動換掉。"
    : "";
  el("won").disabled = el("lost").disabled = !b;
  practiceSummary(b);
}
function renderBuildList() {
  const stats = collectResults(s, "", 0);
  const list = el("buildList"),
    shown = configMatches(el("buildQuery").value);
  list.replaceChildren();
  el("buildCount").textContent = shown.length + " 筆配置";
  if (!shown.length) emptyBuilds(list);
  for (const b of shown.slice(0, visibleBuilds)) {
    const row = n("div", "", "card configRow");
    const body = n("div", "");
    body.append(
      n("h2", summarize(b)),
      n(
        "small",
        percent(stats.get(exact(b))) + " · " + winLine(stats.get(exact(b))),
      ),
    );
    const actions = n("div", "", "actions");
    actions.append(
      btn("編輯", () => openBuild(b)),
      btn(pendingBuildDelete === b.id ? "確認刪除" : "刪除", () => {
        if (pendingBuildDelete !== b.id) {
          pendingBuildDelete = b.id;
          renderBuildList();
          return;
        }
        s.builds = s.builds.filter((x) => x.id !== b.id);
        if (s.selected === b.id) s.selected = s.builds[0]?.id || "";
        if (edit === b.id) clearForm();
        pendingBuildDelete = null;
        el("buildStatus").textContent = persist()
          ? "已刪除配置，舊戰績保留。"
          : saveWarning;
        update();
      }),
    );
    if (pendingBuildDelete === b.id)
      actions.append(
        btn("取消", () => {
          pendingBuildDelete = null;
          renderBuildList();
        }),
      );
    const summary = btn("", () => showBuildStats(b));
    summary.className = "buildSummary";
    summary.append(emblem(exact(b)), body);
    row.append(summary, actions);
    list.append(row);
  }
  if (shown.length > visibleBuilds)
    list.append(
      btn("載入更多配置", () => {
        visibleBuilds += 24;
        renderBuildList();
      }),
    );
}
let suggestionId = 0;
function autocomplete(input, parent, items, commit, onInput = () => {}) {
  const box = n("div", "", "suggestions"),
    status = n("span", "", "visuallyHidden");
  box.id = "suggestions-" + ++suggestionId;
  box.hidden = true;
  box.setAttribute("role", "listbox");
  status.setAttribute("role", "status");
  parent.append(box, status);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-controls", box.id);
  input.setAttribute("aria-expanded", "false");
  input.autocomplete = "off";
  let list = [],
    active = -1;
  function close() {
    box.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }
  function choose(item) {
    if (!item) return;
    input.value = item.value ?? item.label;
    commit(item);
    if (input.id.startsWith("search-")) buildPreview();
    close();
  }
  function highlight(next) {
    if (!list.length) return;
    active = (next + list.length) % list.length;
    [...box.children].forEach((e, i) =>
      e.setAttribute("aria-selected", String(i === active)),
    );
    const e = box.children[active];
    input.setAttribute("aria-activedescendant", e.id);
    e.scrollIntoView?.({ block: "nearest" });
  }
  function show() {
    if (
      input.disabled ||
      (!input.value.trim() && !input.id.startsWith("search-"))
    ) {
      close();
      return;
    }
    list = input.value.trim()
      ? items(input.value).slice(0, 12)
      : (PARTS[input.id.slice(7)] || [])
          .slice()
          .sort(([a], [b]) => Number(!!bladeNames[b]) - Number(!!bladeNames[a]))
          .map(([id, value]) => ({
            id,
            value: shortLabel(id, value),
            label: optionLabel(id, value),
          }));
    active = -1;
    input.removeAttribute("aria-activedescendant");
    box.replaceChildren();
    if (!list.length) {
      const msg = n("div", "找不到符合的選項", "suggestEmpty");
      msg.setAttribute("role", "presentation");
      box.append(msg);
    }
    for (const [i, item] of list.entries()) {
      const line = n("div", item.label, "suggestOption");
      line.id = box.id + "-" + i;
      line.setAttribute("role", "option");
      line.setAttribute("aria-selected", "false");
      line.onpointerdown = (e) => e.preventDefault();
      line.onclick = () => choose(item);
      box.append(line);
    }
    box.hidden = false;
    box.scrollTop = 0;
    const available =
      (window.visualViewport?.height || innerHeight) +
      (window.visualViewport?.offsetTop || 0) -
      input.getBoundingClientRect().bottom;
    box.classList.toggle(
      "above",
      available < 185 && input.getBoundingClientRect().top > 225,
    );
    input.setAttribute("aria-expanded", "true");
    status.textContent = list.length
      ? list.length + " 個建議"
      : "找不到符合的選項";
  }
  input.addEventListener("input", (e) => {
    onInput();
    if (!e.isComposing) show();
  });
  input.addEventListener("compositionend", show);
  input.addEventListener("focus", () => {
    if (input.id.startsWith("search-") && input.value) input.select();
    show();
  });
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape" && !box.hidden) {
      e.preventDefault();
      close();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (box.hidden) show();
      highlight(
        active < 0
          ? e.key === "ArrowDown"
            ? 0
            : list.length - 1
          : active + (e.key === "ArrowDown" ? 1 : -1),
      );
    }
    if (e.key === "Enter" && !box.hidden) {
      e.preventDefault();
      if (active >= 0 || list.length === 1 || list[0]?.rank === 0)
        choose(list[Math.max(active, 0)]);
    }
  });
  return close;
}
function syncRatchet() {
  const b = document.getElementById("part-blade"),
    r = document.getElementById("part-ratchet"),
    q = document.getElementById("search-ratchet");
  if (!r || !q) return;
  const family = assemblyType(b?.value, el("part-bit")?.value);
  if (family !== "standard") {
    if (r.value && r.value !== builtInRatchet) r.dataset.normal = r.value;
    r.value = builtInRatchet;
    q.value =
      family === "incompatible" ? "不相容" : partIndex.get(builtInRatchet).name;
    if (family === "incompatible")
      el("partIssue").textContent =
        "一體型戰刃無法裝上一體型軸心，請更換其中一項。";
    q.disabled = true;
    q.closeSuggest?.();
  } else {
    if (r.value === builtInRatchet) {
      r.value = r.dataset.normal || "";
      q.value = partIndex.get(r.value)?.name || "";
      delete r.dataset.normal;
    }
    q.disabled = false;
  }
}
function renderPartFields(existing = []) {
  const form = el("partFields"),
    types = fieldsByForm[el("partSystem").value] || fieldsByForm.standard;
  form.replaceChildren();
  for (const slot of types) {
    const wrap = n("div", "", "partField"),
      l = n(
        "label",
        types === fieldsByForm.cxMetal
          ? labels[slot].replace("（選填）", "")
          : labels[slot],
      ),
      saved = n("input", ""),
      q = n("input", "");
    saved.type = "hidden";
    saved.id = "part-" + slot;
    q.id = "search-" + slot;
    l.htmlFor = q.id;
    q.type = "search";
    q.placeholder =
      {
        blade: "戰刃、商品編號或整套配置",
        bit: "例 R 軸、Rush",
        ratchet: "例 9-60、960",
      }[slot] || "名稱或代碼";
    q.setAttribute("aria-describedby", "pickerHelp");
    saved.value = existing.find((id) => partIndex.get(id)?.slot === slot) || "";
    q.value = shortLabel(saved.value, partIndex.get(saved.value)?.name || "");
    wrap.append(l, q, saved);
    q.closeSuggest = autocomplete(
      q,
      wrap,
      (query) =>
        slot === "blade"
          ? completeSuggestions(query)
          : partSuggestions(slot, query),
      (item) => {
        if (item.full) {
          const ids = item.full.slice();
          if (
            item.system !== "standard" &&
            !ids.some((id) => id.startsWith("bit|"))
          ) {
            for (const name of ["ratchet", "bit"]) {
              const keep = el("part-" + name)?.value;
              if (keep && keep !== builtInRatchet) ids.push(keep);
            }
          }
          el("partSystem").value = item.system;
          el("partIssue").textContent = "";
          renderPartFields(ids);
          return;
        }
        saved.value = item.id;
        el("partIssue").textContent = "";
        if (slot === "blade" || slot === "bit") syncRatchet();
      },
      () => {
        saved.value = "";
        el("partIssue").textContent = "";
        if (slot === "blade" || slot === "bit") syncRatchet();
        buildPreview();
      },
    );
    form.append(wrap);
  }
  syncRatchet();
  buildPreview();
}
function openBuild(b) {
  edit = b?.id || null;
  el("setupForm").hidden = false;
  el("buildStatus").textContent = "";
  el("partIssue").textContent = "";
  el("legacyBuild").textContent =
    b && !b.partIds?.length ? "原配置：" + b.parts + "，請從選項重選。" : "";
  el("formTitle").textContent = b ? "編輯配置" : "新增配置";
  const slots = b?.partIds?.map((i) => partIndex.get(i)?.slot) || [];
  el("partSystem").value = !slots.includes("chip")
    ? "standard"
    : slots.includes("metal") && !slots.includes("main")
      ? "cxMetal"
      : "cx";
  renderPartFields(b?.partIds);
  window.scrollTo(0, 0);
  el("formTitle").tabIndex = -1;
  el("formTitle").focus({ preventScroll: true });
}
function readPartSelection() {
  const fields = fieldsByForm[el("partSystem").value];
  const family = assemblyType(el("part-blade")?.value, el("part-bit")?.value);
  if (family === "incompatible") return null;
  const ids = [];
  for (const f of fields) {
    const id = el("part-" + f).value;
    if (
      partIndex.get(id)?.slot !== f ||
      (f === "ratchet" && (id === builtInRatchet) !== (family === "integrated"))
    )
      return null;
    ids.push(id);
  }
  return ids;
}
function update() {
  if (!el("log").hidden) renderPicker();
  if (!el("builds").hidden) renderBuildList();
  if (!el("stageRoster").hidden) renderMatchPicks();
  if (el("history").hidden) return;
  renderInsights();
  renderGames();
  const f = el("filter"),
    prev = f.value,
    seen = new Map(s.records.map((r) => [exact(r), r]));
  f.replaceChildren(
    opt("全部配置", ""),
    ...[...seen].map(([k, r]) =>
      opt(
        r.partIds?.length
          ? summarize(r)
          : "舊文字 · " + r.name + " · " + r.parts,
        k,
      ),
    ),
  );
  f.value = seen.has(prev) ? prev : "";
  renderRecordList();
}
const displayTime = (t) =>
  t
    ? new Intl.DateTimeFormat("zh-TW", {
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(t)
    : "時間未記";
function rowsForHistory() {
  const f = el("filter").value,
    mode = el("modeFilter").value,
    outcome = el("outcome").value,
    q = el("query").value.trim().toLowerCase(),
    r = el("range").value;
  const now = new Date();
  const cutoff = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - (r === "week" ? 6 : 0),
  ).getTime();
  return s.records.filter(
    (x) =>
      x.id !== "example" &&
      (!f || exact(x) === f) &&
      (!r || x.at >= cutoff) &&
      (!mode || x.mode === mode) &&
      (!outcome || (outcome === "win") === x.win) &&
      (!q ||
        [x.opponent, x.memo].some((t) => (t || "").toLowerCase().includes(q))),
  );
}
function renderRecordList() {
  const rows = rowsForHistory(),
    wins = rows.filter((r) => r.win).length;
  el("statLabel").textContent = el("outcome").value
    ? "篩選結果 · 已限定勝負"
    : "篩選後 · 單局勝率";
  el("stats").textContent = rows.length
    ? el("outcome").value
      ? rows.length + " 筆"
      : Math.round((100 * wins) / rows.length) +
        "% · " +
        wins +
        " 勝 " +
        (rows.length - wins) +
        " 敗"
    : "沒有符合的紀錄";
  el("sample").textContent = rows.length
    ? rows.length +
      " 局" +
      (rows.length < 10 ? " · 樣本還少，先看每局" : "") +
      (rows.some((r) => r.id === "example") ? " · 含範例" : "") +
      (el("outcome").value ? " · 已按勝負篩選" : "") +
      "。"
    : "試著清除篩選，或先記一局。";
  const dest = el("records");
  dest.replaceChildren();
  for (const r of rows.slice(0, entryLimit)) {
    const x = n("article", "", "card record");
    const line = n("div", "", "row");
    line.append(
      n("strong", summarize(r), "parts"),
      n("span", r.win ? "勝" : "敗", "result " + (r.win ? "win" : "bad")),
    );
    x.append(
      line,
      n(
        "small",
        [
          !r.partIds?.length && r.name !== r.parts ? r.name : "",
          r.id === "example" ? "範例" : displayTime(r.at),
          r.mode,
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    if (r.opponent || r.finish || r.memo)
      x.append(
        n(
          "p",
          [
            r.opponent ? "對手：" + r.opponent : "",
            r.finish ? "收尾：" + singleFinishLabel(r.finish) : "",
            r.memo ? "備註：" + r.memo : "",
          ]
            .filter(Boolean)
            .join(" ｜ "),
          "detailsLine",
        ),
      );
    if (r.id !== "example") {
      const a = n("div", "", "actions");
      const e = btn("編輯", () => editEntry(r));
      e.className = "mini";
      const d = btn(deleteArmed === r.id ? "確認刪除" : "刪除", () => {
        if (deleteArmed !== r.id) {
          deleteArmed = r.id;
          renderRecordList();
          return;
        }
        s.records = s.records.filter((x) => x.id !== r.id);
        if (last === r.id) {
          last = null;
          el("undo").hidden = true;
        }
        if (editingRecord === r.id) closeEntry();
        deleteArmed = null;
        el("historyStatus").textContent = persist()
          ? "已刪除一筆"
          : "暫時刪除，重新開啟可能恢復";
        update();
      });
      d.className = "mini danger";
      a.append(e, d);
      if (deleteArmed === r.id)
        a.append(
          btn("取消", () => {
            deleteArmed = null;
            renderRecordList();
          }),
        );
      x.append(a);
    }
    dest.append(x);
  }
  if (rows.length > entryLimit)
    dest.append(
      btn("顯示更多快記", () => {
        entryLimit += 30;
        renderRecordList();
      }),
    );
}
function editEntry(r) {
  editingRecord = r.id;
  el("editSnapshot").textContent = "保留原配置：" + summarize(r);
  el("editOutcome").value = r.win ? "win" : "loss";
  el("editOpponent").value = r.opponent || "";
  el("editMemo").value = r.memo || "";
  el("editMode").value = r.mode || "";
  el("editFinish").value = r.finish || "";
  el("editRecord").hidden = false;
  el("editOutcome").focus({ preventScroll: true });
  el("editRecord").scrollIntoView({ block: "start" });
}
function closeEntry() {
  editingRecord = null;
  el("editRecord").hidden = true;
}
el("cancelRecord").onclick = closeEntry;
el("editRecord").onsubmit = (e) => {
  e.preventDefault();
  const r = s.records.find((x) => x.id === editingRecord);
  if (!r) return closeEntry();
  Object.assign(r, {
    win: el("editOutcome").value === "win",
    opponent: el("editOpponent").value.trim(),
    memo: el("editMemo").value.trim(),
    mode: el("editMode").value,
    finish: el("editFinish").value,
  });
  closeEntry();
  el("historyStatus").textContent = persist()
    ? "已儲存修正"
    : "已暫存修正，關閉後可能遺失";
  update();
};
for (const f of ["range", "modeFilter", "outcome"])
  el(f).onchange = renderRecordList;
el("query").oninput = renderRecordList;
el("clearFilters").onclick = () => {
  for (const f of ["filter", "range", "modeFilter", "outcome", "query"])
    el(f).value = "";
  renderRecordList();
};
el("filter").onchange = renderRecordList;
el("picker").onchange = (e) => {
  s.selected = e.target.value;
  persist();
  update();
};
function tab(id) {
  if (!["history", "builds", "matches", "log"].includes(id)) id = "matches";
  if (id !== "matches" && !el("eventFormWrap").hidden) closeEventSettings();

  document.title =
    "BeyRotate｜" +
    { matches: "場邊計分", log: "記一局", history: "戰績", builds: "我的配置" }[
      id
    ];
  el("eventMessage").textContent = "";
  el("buildStatus").textContent = "";
  if (id === "matches") drawMatches();
  for (const x of ["log", "builds", "history", "matches"])
    el(x).hidden = x !== id;
  update();
  for (const b of document.querySelectorAll("nav button")) {
    if (b.dataset.tab === id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
  syncMatchMode();
}
for (const b of document.querySelectorAll("nav button"))
  b.onclick = () => {
    if (b.dataset.tab === "matches" && s.draft) matchFocus = true;
    returnTab = null;
    tab(b.dataset.tab);
  };
function save(win) {
  const now = Date.now();
  if (now - lastSave < 650) return;
  const b = s.builds.find((i) => i.id === s.selected);
  if (!b) return;
  lastSave = now;
  last = uid();
  s.records.unshift({
    id: last,
    name: b.name,
    parts: b.parts,
    partIds: b.partIds?.slice() || null,
    win,
    at: now,
    mode: el("mode").value,
    finish: el("finish").value,
    opponent: el("opponent").value.trim(),
    memo: el("memo").value.trim(),
  });
  const persisted = persist();
  el("status").textContent = persisted
    ? "已記 " + (win ? "勝" : "敗") + " · " + summarize(b)
    : "已暫記；關閉頁面可能遺失";
  el("undo").hidden = false;
  el("opponent").value = "";
  el("memo").value = "";
  el("finish").value = "";
  update();
}
el("won").onclick = () => save(true);
el("lost").onclick = () => save(false);
el("undo").onclick = () => {
  if (last) s.records = s.records.filter((r) => r.id !== last);
  last = null;
  const ok = persist();
  el("status").textContent = ok
    ? "已撤銷上一筆"
    : "已暫時撤銷；重新開啟可能恢復";
  el("undo").hidden = true;
  update();
};
function clearForm() {
  edit = null;
  el("setupForm").hidden = true;
  el("partIssue").textContent = "";
}
let returnTab = null;
function createFor(tabId) {
  tab("builds");
  returnTab = tabId;
  openBuild();
}
function returnFromBuild(saved) {
  if (!returnTab) return;
  const target = returnTab;
  returnTab = null;
  if (target === "matches" && saved) {
    el("matchBuildQuery").value = "";
    renderMatchPicks();
    const empty = [...el("homeSlots").querySelectorAll("select")].find(
      (i) => !i.value,
    );
    if (empty) empty.value = s.selected;
    updateLineup();
  }
  tab(target);
}
el("firstBuild").onclick = () => createFor("log");
el("addFromRoster").onclick = () => createFor("matches");
el("cancelEdit").onclick = () => {
  clearForm();
  returnFromBuild(false);
};
el("newBuild").onclick = () => openBuild();
el("partSystem").onchange = () => {
  el("partIssue").textContent = "";
  renderPartFields();
};
el("quickBuildQuery").oninput = renderPicker;
el("buildQuery").oninput = () => {
  visibleBuilds = 24;
  pendingBuildDelete = null;
  renderBuildList();
};
el("setupForm").onsubmit = (e) => {
  e.preventDefault();
  const partIds = readPartSelection();
  if (!partIds) {
    if (!el("partIssue").textContent)
      el("partIssue").textContent = "請從建議選擇必填的零件。";
    return;
  }
  const parts = partIds
      .map((i) => shortLabel(i, partIndex.get(i).name))
      .join("／"),
    name = parts;
  const duplicate = s.builds.find(
    (b) => b.id !== edit && configKey(b.partIds) === configKey(partIds),
  );
  if (duplicate) {
    el("partIssue").textContent = "已經有這套配置：" + summarize(duplicate);
    return;
  }
  const old = s.builds.find((b) => b.id === edit);
  if (old) {
    Object.assign(old, { name, parts, partIds });
    s.selected = old.id;
  } else {
    const id = uid();
    s.builds.unshift({ id, name, parts, partIds });
    s.selected = id;
  }
  const ok = persist();
  clearForm();
  if (ok)
    toast("已儲存 " + summarize(s.builds.find((b) => b.id === s.selected)));
  el("buildQuery").value = "";
  update();
  returnFromBuild(true);
  el("undo").hidden = true;
  el("buildStatus").textContent = ok ? "" : "已暫存；關閉頁面可能遺失。";
};
s.matches ??= [];
s.draft ??= null;
s.events ??= [];
s.selectedEvent ??= "";
if (s.draft) s.selectedEvent = s.draft.eventId || "";
function currentEvent() {
  return s.events.find((e) => e.id === s.selectedEvent) || null;
}
function eventMatches(id) {
  return s.matches.filter((m) => (m.eventId || "") === (id || ""));
}
function eventRecord(rows) {
  return {
    wins: rows.filter((m) => m.outcome === "勝").length,
    losses: rows.filter((m) => m.outcome === "敗").length,
  };
}
function createEvent(name) {
  name = name.trim();
  if (!name) throw Error("請填賽事名稱。");
  if (s.draft) throw Error("先存檔或放棄正在記的對戰。");
  const item = { id: uid(), name, at: Date.now(), endedAt: null };
  s.events.unshift(item);
  s.selectedEvent = item.id;
  return item;
}
function closeEvent(item) {
  if (!item || item.endedAt || s.draft) throw Error("請先完成目前的對戰。");
  item.endedAt = Date.now();
}
function eventRefresh(message = "") {
  const ok = persist();
  drawMatches();
  if (ok && message) toast(message);
  el("eventMessage").textContent = "";
}
let editingEventId = null,
  attachNewEvent = false;
function settingsVisibility() {
  const hidden = el("evtFormat").value !== "limited";
  el("evtCustom").hidden = hidden;
  for (const k of ["evtSize", "evtBans", "evtRules"]) el(k).disabled = hidden;
}
function openEventSettings(item = null, attach = false) {
  el("removeEvent").hidden = !item || !!s.draft;
  editingEventId = item?.id || null;
  attachNewEvent = attach;
  const d =
    item?.defaults ||
    (attach && s.draft
      ? {
          format: s.draft.format,
          target: s.draft.target || 4,
          size: s.draft.size,
          bans: s.draft.bans,
          rules: s.draft.rules,
        }
      : defaultEventRules);
  el("eventFormWrap").hidden = false;
  el("eventEditTitle").textContent = item
    ? "賽事設定"
    : attach
      ? "建立賽事並收錄本場"
      : "新增賽事";
  el("eventName").value = item?.name || "";
  el("evtFormat").value = d.format;
  el("evtTarget").value = String(d.target);
  el("evtSize").value = String(d.size);
  el("evtBans").value = String(d.bans);
  el("evtRules").value = d.rules || "";
  el("saveEventSettings").textContent = item
    ? "儲存賽事設定"
    : attach
      ? "建立並收錄目前這場"
      : "建立賽事";
  el("eventFormMessage").textContent = "";
  settingsVisibility();
  el("eventName").focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function closeEventSettings() {
  editingEventId = null;
  attachNewEvent = false;
  el("eventFormWrap").hidden = true;
}
function applyEventDefaults() {
  const d =
    (currentEvent() ? currentEvent().defaults : s.freeDefaults) ||
    defaultEventRules;
  el("preset").value = d.format;
  applyPreset();
  if (d.format === "limited") {
    el("deckSize").value = String(d.size);
    el("banSize").value = String(d.bans);
    makeSlots();
  }
  el("matchTarget").value = String(d.target);
  el("matchRules").value = d.rules || "";
  showFormat();
}
el("eventPicker").onchange = (e) => {
  if (s.draft) return;
  const id = e.target.value;
  s.selectedEvent = s.events.some((x) => x.id === id) ? id : "";
  closeEventSettings();
  resetMatchContext();
  eventRefresh();
};
el("newEventBtn").onclick = () => openEventSettings(null, !!s.draft);
el("editEventBtn").onclick = () => openEventSettings(currentEvent());
el("cancelEventSettings").onclick = closeEventSettings;
el("evtFormat").onchange = settingsVisibility;
el("eventForm").onsubmit = (e) => {
  e.preventDefault();
  try {
    const name = el("eventName").value.trim();
    if (!name) throw Error("請填賽事名稱。");
    const d = normalizeSettings(
      el("evtFormat").value,
      Number(el("evtTarget").value),
      Number(el("evtSize").value),
      Number(el("evtBans").value),
      el("evtRules").value,
    );
    let item = editingEventId
      ? s.events.find((x) => x.id === editingEventId)
      : null;
    if (editingEventId && !item) throw Error("找不到這場賽事。");
    if (!item && s.draft && (!attachNewEvent || s.draft.eventId))
      throw Error("請先結束目前的對戰。");
    const updating = !!item;
    if (item) {
      Object.assign(item, { name, defaults: d });
    } else if (attachNewEvent && s.draft) {
      item = { id: uid(), name, at: Date.now(), endedAt: null, defaults: d };
      s.events.unshift(item);
      s.selectedEvent = item.id;
      s.draft.eventId = item.id;
    } else {
      item = createEvent(name);
      item.defaults = d;
    }
    closeEventSettings();
    if (!s.draft) resetMatchContext();
    eventRefresh(
      updating ? "設定已儲存，從下一場開始套用。" : "已建立 " + item.name,
    );
  } catch (e) {
    el("eventFormMessage").textContent = e.message;
  }
};
el("endEvent").onclick = () => {
  try {
    closeEvent(currentEvent());
    eventRefresh("賽事已結束，仍可查看每場戰報。");
  } catch (e) {
    el("eventMessage").textContent = e.message;
  }
};
function renderEvent() {
  const item = currentEvent(),
    rows = eventMatches(item?.id),
    stats = eventRecord(rows),
    pick = el("eventPicker");
  pick.replaceChildren(
    opt("自由對戰", ""),
    ...s.events.map((e) =>
      opt(
        e.name +
          " · " +
          displayTime(e.at).split(" ")[0] +
          (e.endedAt ? "（已結束）" : ""),
        e.id,
      ),
    ),
  );
  pick.value = item?.id || "";
  pick.disabled = !!s.draft;
  el("newEventBtn").hidden = !!s.draft?.eventId;
  el("newEventBtn").textContent = s.draft ? "把這場加入新賽事" : "新增賽事";
  el("editEventBtn").hidden = !item;
  el("reopen").hidden = !item?.endedAt || !!s.draft;
  el("endEvent").hidden = !item || !!item.endedAt || !!s.draft;
  el("eventStats").replaceChildren();
  if (item) {
    const d = item.defaults || defaultEventRules;
    el("eventStats").append(
      n(
        "p",
        rows.length +
          " 場 · " +
          stats.wins +
          " 勝 " +
          stats.losses +
          " 敗 · " +
          (item.endedAt ? "已結束" : "進行中"),
        "eventTotal",
      ),
      n(
        "p",
        matchLabel[d.format] +
          " · 目標 " +
          d.target +
          " 分" +
          (d.format === "limited" ? " · " + d.size + " 顆／Ban " + d.bans : ""),
        "tip",
      ),
    );
  }
  el("matchArchiveTitle").textContent = item
    ? "本賽事對戰紀錄"
    : "未歸入賽事的對戰紀錄";
  return { item, rows };
}
let matchFocus = true;
function syncMatchMode() {
  document.body.classList.toggle(
    "matchFocus",
    !!(s.draft?.ready && matchFocus && !el("matches").hidden),
  );
}
el("resumeMatch").onclick = () => {
  matchFocus = true;
  drawMatches();
  window.scrollTo(0, 0);
};
function resetMatchContext() {
  el("quickHome").value = el("quickAway").value = "";
  el("quickResult").hidden = true;
  el("quickOpen").textContent = "補登比分";
  el("matchBuildQuery").value = "";
  el("homeSlots").replaceChildren();
  el("awaySlots").replaceChildren();
  applyEventDefaults();
  el("eventRound").value = "";
  el("eventOpponent").value = "";
  el("matchContext").open = false;
  matchStep(false, false);
}
function renderMatchPicks() {
  el("rosterSearch").hidden = s.builds.length <= 5;
  if (el("rosterSearch").hidden) el("matchBuildQuery").value = "";
  const matches = configMatches(el("matchBuildQuery").value);
  el("matchBuildCount").textContent =
    matches.length +
    " 筆可選" +
    (matches.length > 40 ? "，顯示前 40 筆，可再縮小搜尋" : "") +
    "。";
  for (const pick of el("homeSlots").querySelectorAll("select")) {
    const selected = pick.value || pick.dataset.previous || "";
    const items = matches.slice(0, 40);
    const saved = s.builds.find((b) => b.id === selected);
    if (saved && !items.some((x) => x.id === saved.id)) items.unshift(saved);
    pick.replaceChildren(
      opt("選擇已存配置", ""),
      ...items.map((b) => opt(summarize(b), b.id)),
    );
    pick.value = saved?.id || "";
    delete pick.dataset.previous;
  }
}
el("matchBuildQuery").oninput = renderMatchPicks;
function makeSlots() {
  for (const group of ["home", "away"]) {
    const box = el(group + "Slots"),
      prior = Array.from(box.querySelectorAll("input,select")).map(
        (it) => it.value,
      ),
      size = Number(el("deckSize").value);
    if (!Number.isInteger(size) || size < 1 || size > 10) continue;
    box.replaceChildren();
    for (let j = 0; j < size; j++) {
      const i = n(group === "home" ? "select" : "input", "");
      if (group === "home") i.dataset.previous = prior[j] || "";
      else {
        i.value = prior[j] || "";
        i.maxLength = 80;
        i.placeholder = "對手配置 " + (j + 1);
      }
      i.setAttribute(
        "aria-label",
        (group === "home" ? "我方" : "對手") + "配置 " + (j + 1),
      );
      if (group === "home") {
        const label = n("label", String(j + 1) + " 順位");
        label.append(i);
        box.append(label);
      } else box.append(i);
    }
  }
  renderMatchPicks();
  const hasBan = Number(el("banSize").value) > 0;
  el("opponents").open = false;
  el("opponents").querySelector("summary").textContent = "對手配置（選填）";
  el("rosterHint").textContent = hasBan
    ? "下一步按順位選 Ban，對手配置可留白。"
    : "依順位輪替。選兩個順位可交換順序。";
  el("startMatch").textContent = hasBan ? "選擇 Ban" : "開始對戰";
  updateLineup();
}
el("deckSize").onchange = makeSlots;
el("banSize").onchange = makeSlots;
function applyPreset() {
  const v = el("preset").value;
  el("deckSize").value = v.startsWith("five") ? 5 : 3;
  el("banSize").value = v === "five" ? 2 : 0;
  el("customCounts").hidden = v !== "limited";
  el("ruleField").hidden = v !== "limited";
  el("presetSummary").textContent =
    v === "three"
      ? "每方 3 顆，不設 Ban。"
      : v === "five"
        ? "雙方各登錄 5 顆，禁用 2 顆。"
        : v === "fiveOpen"
          ? "每方 5 顆，不設 Ban。"
          : "自訂每方顆數與 Ban 數，記下本場限制。";
  makeSlots();
}
el("preset").onchange = () => {
  applyPreset();
  showFormat();
};
function matchStep(roster, focus = true) {
  el("rosterContext").textContent = [
    currentEvent()?.name,
    matchLabel[el("preset").value],
    el("matchTarget").value + " 分",
  ]
    .filter(Boolean)
    .join(" · ");
  if (roster && el("preset").value === "limited")
    el("rosterContext").textContent += " · " + el("matchRules").value.trim();
  el("stageSetup").hidden = roster;
  el("stageRoster").hidden = !roster;
  el("setupIssue").textContent = "";
  updateLineup();
  if (focus) {
    el(roster ? "rosterHeading" : "settingsHeading").focus({
      preventScroll: true,
    });
    window.scrollTo(0, 0);
  }
}
el("nextMatch").onclick = () => {
  const a = Number(el("deckSize").value),
    b = Number(el("banSize").value),
    limited = el("preset").value === "limited";
  if (!el("matchTarget").reportValidity()) return;
  if (
    limited &&
    (!el("deckSize").reportValidity() || !el("banSize").reportValidity())
  )
    return;
  if (b >= a) {
    el("setupIssue").textContent = "Ban 數必須小於登錄顆數。";
    return;
  }
  if (limited && !el("matchRules").value.trim()) {
    el("setupIssue").textContent = "請填寫這場的限制規則。";
    el("matchRules").focus();
    return;
  }
  el("matchBuildQuery").value = "";
  makeSlots();
  const picks = el("homeSlots").querySelectorAll("select");
  if ([...picks].every((i) => !i.value)) {
    const preferred = preferredDeck(picks.length);
    picks.forEach((pick, i) => {
      pick.dataset.previous = preferred[i]?.id || "";
    });
    renderMatchPicks();
  }
  matchStep(true);
};
el("backMatch").onclick = () => matchStep(false);
el("newMatch").onsubmit = (e) => {
  e.preventDefault();
  if (s.draft || currentEvent()?.endedAt) return;
  if (el("stageRoster").hidden) {
    (el("quickResult").hidden ? el("nextMatch") : el("quickSave")).click();
    return;
  }
  try {
    const home = Array.from(el("homeSlots").querySelectorAll("select")).map(
      (i) => s.builds.find((b) => b.id === i.value),
    );
    if (
      home.every(Boolean) &&
      new Set(home.map((b) => exact(b))).size !== home.length
    )
      throw Error("每個順位請選不同配置。");
    const away = Array.from(el("awaySlots").querySelectorAll("input")).map(
      (i) => i.value.trim(),
    );
    const event = currentEvent();
    if (event?.endedAt) throw Error("這場賽事已結束，請切換或建立新賽事。");
    const settings = normalizeSettings(
      el("preset").value,
      Number(el("matchTarget").value),
      Number(el("deckSize").value),
      Number(el("banSize").value),
      el("matchRules").value,
    );
    s.draft = setupMatch(
      el("preset").value,
      Number(el("deckSize").value),
      Number(el("banSize").value),
      Number(el("matchTarget").value || "4"),
      el("preset").value === "limited" ? el("matchRules").value.trim() : "",
      home.map((b) => (b ? summarize(b) : "")),
      away,
    );
    el("eventMessage").textContent = "";
    matchFocus = true;
    window.scrollTo(0, 0);
    if (!event) s.freeDefaults = settings;
    s.draft.buildIds = home.map((b) => b.id);
    s.draft.homePartIds = home.map((b) => b?.partIds?.slice() || null);
    s.preferred ??= {};
    s.preferred[s.draft.size] = s.draft.buildIds.slice();
    s.draft.eventId = event?.id || null;
    s.draft.matchRound = el("eventRound").value.trim();
    s.draft.opponentName = el("eventOpponent").value.trim();
    const ok = persist();
    matchStep(false, false);
    drawMatches();
    if (!ok) el("matchIssue").textContent = saveWarning;
  } catch (e) {
    el("setupIssue").textContent = e.message;
  }
};
let lastMatchTap = { id: null, time: 0 };
function block(m, full = false) {
  const [a, b] = scoreMatch(m),
    box = n("div", "", "card");
  box.append(
    n("div", matchLabel[m.format] + " · " + displayTime(m.at), "eyebrow"),
    n("div", a + " : " + b, "score"),
  );
  if (m.target) box.append(n("p", "目標 " + m.target + " 分", "tip"));
  if (m.matchRound || m.opponentName)
    box.append(
      n(
        "p",
        [m.matchRound, m.opponentName ? "對手：" + m.opponentName : ""]
          .filter(Boolean)
          .join(" · "),
        "tip",
      ),
    );
  if (m.rules) box.append(n("p", "限制：" + m.rules, "matchRules"));
  if (!m.finalScore)
    for (const side of ["home", "away"]) {
      const bans = side === "home" ? m.banHome : m.banAway;
      box.append(
        n(
          "div",
          (side === "home" ? "我方：" : "對手：") +
            m[side]
              .map(
                (_, i) =>
                  (slotLabel(m, side, i) || "未知") +
                  (bans.includes(i) ? "（Ban）" : ""),
              )
              .join("、"),
          "order",
        ),
      );
    }
  if (full && m.finalScore)
    box.append(n("p", "僅補記整場比分，沒有逐局資料。", "tip"));
  if (full && !m.finalScore) {
    const ol = n("ol", "", "matchRounds");
    for (const [i, r] of m.rounds.entries()) {
      ol.append(
        n(
          "li",
          "第 " +
            (i + 1) +
            " 筆｜" +
            slotLabel(m, "home", r.home) +
            " vs " +
            (m.away[r.away] || "未知") +
            "｜" +
            (r.side === "draw"
              ? "平手／不計分"
              : (r.side === "home" ? "我方勝" : "我方敗") +
                (finishLabel(r.finish) ? " · " + finishLabel(r.finish) : "") +
                " +" +
                r.points),
        ),
      );
    }
    box.append(ol);
  }
  return box;
}
function orderPanel(m, refresh) {
  const details = n("details", "");
  details.open = orderOpen;
  details.ontoggle = () => {
    if (details.isConnected) orderOpen = details.open;
  };
  details.append(
    n("summary", "出戰順序 · 可預排及調整"),
    n(
      "p",
      m.ready
        ? "預排會帶入下一局；臨時換顆可直接改當局選單。"
        : "可以先排，確認 Ban 後會自動略過被禁的配置。",
      "tip",
    ),
  );
  for (const side of ["home", "away"]) {
    const group = n("div", "", "orderGroup"),
      available = selectableSlots(m, side),
      pending = remainingOrder(m, side);
    group.append(n("h3", orderSideNames[side] + "順序"));
    if (!available.length) {
      group.append(
        n(
          "p",
          side === "away" ? "未登錄對手配置。" : "沒有可排的配置。",
          "tip",
        ),
      );
      details.append(group);
      continue;
    }
    if (!m.lineup?.[side] || !pending.length) {
      group.append(
        btn(m.lineup?.[side] ? "重新排一輪" : "按名單開始排", () => {
          startOrder(m, side);
          orderOpen = true;
          refresh();
        }),
      );
      details.append(group);
      continue;
    }
    const ol = n("ol", "", "plannedSlots");
    for (const [i, slot] of pending.entries()) {
      const item = n("li", "", "plannedSlot");
      item.append(n("span", i + 1 + ". " + slotLabel(m, side, slot)));
      const controls = n("div", "", "orderControls");
      for (const [label, diff] of [
        ["上移", -1],
        ["下移", 1],
      ]) {
        const b = btn(label, () => {
          if (shiftOrder(m, side, slot, diff)) {
            orderOpen = true;
            refresh();
          }
        });
        b.disabled = i + diff < 0 || i + diff >= pending.length;
        b.setAttribute(
          "aria-label",
          orderSideNames[side] + " " + slotLabel(m, side, slot) + " " + label,
        );
        controls.append(b);
      }
      item.append(controls);
      ol.append(item);
    }
    group.append(ol);
    if (side === "away")
      group.append(
        btn("改用手動選擇", () => {
          delete m.lineup[side];
          if (m.pendingPair) delete m.pendingPair[side];
          orderOpen = true;
          refresh();
        }),
      );
    details.append(group);
  }
  return details;
}
function choose(parent, label, options) {
  const l = n("label", label),
    select = n("select", "");
  for (const [text, value] of options) select.append(opt(text, String(value)));
  l.append(select);
  parent.append(l);
  return select;
}
function drawMatches() {
  const where = el("activeMatch"),
    archive = el("matchArchive"),
    m = s.draft;
  where.replaceChildren();
  archive.replaceChildren();
  where.hidden = !m || !!(m.ready && !matchFocus);
  el("resumeMatch").hidden = !m?.ready || matchFocus;
  const { item, rows } = renderEvent();
  el("newMatch").hidden = !!m || !!item?.endedAt;
  syncMatchMode();
  configureHome(m, item);
  el("matchArchiveTitle").hidden = true;
  if (!m?.ready || !matchFocus) {
    paintGames(archive, rows.slice(0, 4));
    el("matchArchiveTitle").hidden = !rows.length;
    el("matchArchiveTitle").textContent = item ? "本賽事紀錄" : "近期對戰";
    if (rows.length > 4)
      archive.append(
        btn("查看全部 " + rows.length + " 場", () =>
          openGames(item?.id || "free"),
        ),
      );
  }
  if (!m) return;
  ensureHomeOrder(m);
  const box = n("div", "", "card matchCard"),
    issue = n("p", "");
  const [hScore, aScore] = scoreMatch(m);
  const mast = n("div", "", "matchMast");
  mast.append(
    n(
      "div",
      matchLabel[m.format] + (m.target ? " · 先到 " + m.target + " 分" : ""),
      "eyebrow",
    ),
  );
  if (m.ready)
    mast.append(
      btn("暫停", () => {
        matchFocus = false;
        drawMatches();
        window.scrollTo(0, 0);
      }),
    );
  box.append(mast);
  if (m.ready) {
    const score = n("div", "", "scoreBoard");
    for (const [side, v] of [
      ["我方", hScore],
      ["對手", aScore],
    ]) {
      const col = n("div", "", "scoreSide");
      col.append(n("span", side), n("strong", String(v)));
      score.append(col);
    }
    score.setAttribute("aria-live", "polite");
    box.append(
      score,
      n(
        "p",
        reachedTarget(m)
          ? "已達目標分"
          : "第 " +
              (m.rounds.filter((r) => r.side !== "draw" && !r.replay).length +
                1) +
              " 局",
        "liveRound",
      ),
    );
  } else {
    box.append(
      n("h2", "標記被 Ban 的配置"),
      n("p", "每方選 " + m.bans + " 顆。被 Ban 的配置不會出現在上場選單。"),
    );
  }
  issue.id = "matchIssue";
  issue.setAttribute("role", "status");
  const refresh = () => {
    const ok = persist();
    drawMatches();
    if (!ok) {
      const message = el("matchIssue") || el("setupIssue");
      message.textContent = saveWarning;
    }
  };
  if (!m.ready) {
    const grid = n("div", "", "rosterGrid"),
      choices = [];
    for (const side of ["home", "away"]) {
      const col = n("div", "", "rosterPanel banPanel");
      col.append(n("h3", side === "home" ? "我方被 Ban" : "對手被 Ban"));
      const checks = [];
      m[side].forEach((_, i) => {
        const l = n("label", "", "banOption"),
          c = n("input", "");
        c.type = "checkbox";
        c.checked = !!m.pendingBans?.[side]?.includes(i);
        c.onchange = () => {
          if (c.checked && checks.filter((j) => j.checked).length > m.bans) {
            c.checked = false;
            issue.textContent = "這方最多選 " + m.bans + " 顆。";
          } else issue.textContent = "";
          m.pendingBans ??= {};
          m.pendingBans[side] = checks.flatMap((j, k) =>
            j.checked ? [k] : [],
          );
          persist();
        };
        checks.push(c);
        const content = n("span", "");
        const value = slotLabel(m, side, i);
        const [title, ...spec] = (value || "").split("／");
        content.append(
          n("strong", i + 1 + " 號" + (title ? " · " + title : "")),
        );
        if (spec.length) content.append(n("small", spec.join(" · ")));
        l.append(c, content);
        col.append(l);
      });
      choices.push(checks);
      grid.append(col);
    }
    grid.style.setProperty("--rows", m.size + 1);
    const confirm = btn("確認 Ban 名單", () => {
      try {
        setBans(
          m,
          ...choices.map((a) => a.flatMap((c, i) => (c.checked ? [i] : []))),
        );
        delete m.pendingBans;
        refresh();
        window.scrollTo(0, 0);
      } catch (e) {
        issue.textContent = e.message;
      }
    });
    confirm.className = "primary wide";
    box.append(grid, confirm, orderPanel(m, refresh));
  } else {
    const change = n("details", "", "quickSwitch");
    change.append(n("summary", "換顆／對手"));
    const own = choose(change, "更換本局我方配置", [
      ...selectableSlots(m, "home").map((i) => [slotLabel(m, "home", i), i]),
    ]);
    const rival = choose(change, "本局對手上場", [
      ["未知／未記", -1],
      ...m.away.flatMap((v, i) =>
        !v || m.banAway.includes(i) ? [] : [[v, i]],
      ),
    ]);
    const current = n("div", "", "activeTop");
    current.append(n("div", "本局上場", "eyebrow"));
    const actual = n("strong", "");
    actual.setAttribute("aria-live", "polite");
    current.append(actual, change);
    box.append(current);
    for (const [side, sel] of [
      ["home", own],
      ["away", rival],
    ]) {
      sel.value = String(nextPick(m, side));
      sel.onchange = () => {
        m.pendingPair ??= {};
        m.pendingPair[side] = Number(sel.value);
        if (side === "home") {
          showCurrent();
          change.open = false;
        }
        renderPair(current, m, Number(own.value), Number(rival.value));
        if (!persist()) issue.textContent = saveWarning;
      };
    }
    function showCurrent() {
      const i = Number(own.value);
      actual.textContent = m.home[i]
        ? i + 1 + " 號｜" + slotLabel(m, "home", i)
        : "尚未選擇";
    }
    showCurrent();
    renderPair(current, m, Number(own.value), Number(rival.value));
    const lastRound = m.rounds.at(-1);
    const stamp = n(
      "div",
      lastRound
        ? lastRound.replay
          ? "上局：判罰 +1，原顆重發"
          : lastRound.side === "draw"
            ? "平手，原顆重發"
            : "上局：" +
              (lastRound.side === "home" ? "我方勝" : "我方敗") +
              " · " +
              (finishLabel(lastRound.finish) || "手動") +
              " · " +
              lastRound.points +
              " 分"
        : "尚未記分",
      "liveStamp",
    );
    stamp.setAttribute("role", "status");
    box.append(stamp);
    function record(fn) {
      const now = Date.now();
      if (lastMatchTap.id === m.id && now - lastMatchTap.time < 500) return;
      try {
        fn(Number(own.value), Number(rival.value));
        lastMatchTap = { id: m.id, time: now };
        orderOpen = false;
        refresh();
        window.scrollTo(0, 0);
      } catch (e) {
        issue.textContent = e.message;
      }
    }
    const action = (label, fn) => {
      const b = btn(label, fn);
      b.disabled = reachedTarget(m);
      return b;
    };
    const saveMatch = btn("儲存整場", () => {
      try {
        if (s.draft !== m) return;
        m.outcome = endMatch(m);
        finalizeLineup(m);
        s.matches.unshift(m);
        s.draft = null;
        resetMatchContext();
        refresh();
        if (!dirty && !broken)
          toast("已儲存整場　" + scoreMatch(m).join(" : ") + "　" + m.outcome);
        window.scrollTo(0, 0);
      } catch (e) {
        issue.textContent = e.message;
      }
    });
    const pad = n("div", "", "livePad");
    if (reachedTarget(m)) {
      saveMatch.className = "primary wide liveSave";
      pad.append(
        n(
          "strong",
          (hScore > aScore ? "我方獲勝" : "我方落敗") +
            " · " +
            hScore +
            " : " +
            aScore,
          "liveFinal",
        ),
        saveMatch,
      );
    } else {
      for (const [side, label] of [
        ["home", "我方勝"],
        ["away", "我方敗"],
      ]) {
        const lane = n(
          "div",
          "",
          "finishLane " + (side === "home" ? "winLane" : "loseLane"),
        );
        const grid = n("div", "", "finishGrid");
        lane.setAttribute("role", "group");
        lane.setAttribute("aria-label", label);
        lane.append(n("h3", label));
        for (const [id, title, points] of finishOptions) {
          const b = action(title, () =>
            record((h, a) => addFinish(m, h, a, side, id)),
          );
          b.append(n("small", "+" + points));
          b.setAttribute(
            "aria-label",
            label + "：" + title + "（" + points + " 分）",
          );
          grid.append(b);
        }
        lane.append(grid);
        pad.append(lane);
      }
    }
    const controls = n("div", "", "liveTools");
    const undo = btn("撤銷上筆", () => {
      undoBout(m);
      lastMatchTap = { id: null, time: 0 };
      refresh();
    });
    undo.disabled = !m.rounds.length;
    const draw = action("平手／重發", () =>
      record((h, a) => addBout(m, h, a, "draw", 0)),
    );
    controls.append(undo, draw);
    pad.append(controls);
    box.append(pad, issue);
    const more = n("details", "", "liveMore");
    more.append(n("summary", "更多：判罰、順序、對戰明細"));
    if (!reachedTarget(m)) more.append(orderPanel(m, refresh));
    const manual = n("details", "");
    manual.append(n("summary", "裁判加分／手動"));
    const penaltyRow = n("div", "", "actions");
    penaltyRow.append(
      action("判罰：我方 +1，重發", () =>
        record((h, a) => addBout(m, h, a, "home", 1, "penalty", true)),
      ),
      action("判罰：對手 +1，重發", () =>
        record((h, a) => addBout(m, h, a, "away", 1, "penalty", true)),
      ),
    );
    manual.append(penaltyRow);
    const l = n("label", "手動得分"),
      p = n("input", "");
    p.type = "number";
    p.inputMode = "numeric";
    p.min = 1;
    p.max = 99;
    p.value = "1";
    l.append(p);
    manual.append(
      l,
      action("我方＋", () =>
        record((h, a) => addBout(m, h, a, "home", Number(p.value), "manual")),
      ),
      action("對手＋", () =>
        record((h, a) => addBout(m, h, a, "away", Number(p.value), "manual")),
      ),
    );
    more.append(manual);
    const review = n("details", "");
    review.append(
      n("summary", "已記紀錄（" + m.rounds.length + " 筆）"),
      block(m, true),
    );
    more.append(review);
    if (!m.target) more.append(saveMatch);
    more.append(
      btn("放棄這場", async () => {
        if (
          await ask(
            "放棄這場？",
            "本場尚未儲存，已記的分數會一併移除。",
            "放棄對戰",
            true,
          )
        ) {
          s.draft = null;
          resetMatchContext();
          refresh();
        }
      }),
    );
    box.append(more);
  }
  if (!m.ready)
    box.append(
      issue,
      btn("放棄這場", async () => {
        if (
          await ask(
            "放棄這場？",
            "本場尚未儲存，已記的分數會一併移除。",
            "放棄對戰",
            true,
          )
        ) {
          s.draft = null;
          resetMatchContext();
          refresh();
        }
      }),
    );
  where.append(box);
  decorateMatch(box, m);
}
el("quickOpen").onclick = () => {
  el("quickResult").hidden = !el("quickResult").hidden;
  el("quickOpen").textContent = el("quickResult").hidden
    ? "補登比分"
    : "取消補登";
  el("setupIssue").textContent = "";
  if (!el("quickResult").hidden) el("quickHome").focus();
};
el("quickSave").onclick = () => {
  try {
    if (s.draft || currentEvent()?.endedAt) throw Error("目前不能新增比分。");
    const get = (id) => {
      const val = el(id).value.trim();
      return val ? Number(val) : NaN;
    };
    const format = el("preset").value,
      target = Number(el("matchTarget").value || 4);
    if (!el("matchTarget").reportValidity()) return;
    const settings = normalizeSettings(
      format,
      target,
      Number(el("deckSize").value),
      Number(el("banSize").value),
      el("matchRules").value,
    );
    const m = makeFinalScore(
      format,
      target,
      get("quickHome"),
      get("quickAway"),
      currentEvent()?.id || null,
      el("eventRound").value.trim(),
      el("eventOpponent").value.trim(),
      format === "limited" ? el("matchRules").value.trim() : "",
    );
    Object.assign(m, settings);
    if (!currentEvent()) s.freeDefaults = settings;
    s.matches.unshift(m);
    el("quickHome").value = "";
    el("quickAway").value = "";
    resetMatchContext();
    eventRefresh("已儲存 " + scoreMatch(m).join(" : ") + "（只記比分）");
    window.scrollTo(0, 0);
  } catch (e) {
    el("setupIssue").textContent = e.message;
  }
};
function wireConfigSearch(id, onChoose) {
  const input = el(id),
    parent = input.parentElement;
  autocomplete(
    input,
    parent,
    (q) => configMatches(q).map((b) => ({ id: b.id, label: summarize(b) })),
    onChoose,
  );
}
wireConfigSearch("quickBuildQuery", (item) => {
  s.selected = item.id;
  el("quickBuildQuery").value = "";
  persist();
  renderPicker();
});
wireConfigSearch("buildQuery", () => {
  visibleBuilds = 24;
  renderBuildList();
});
wireConfigSearch("matchBuildQuery", () => renderMatchPicks());
window.addEventListener("DOMContentLoaded", () => {
  applyEventDefaults();
  tab("matches");
  el("startup").hidden = true;
  if (demo && stored === null && !s.draft && s.builds.length >= 3) {
    el("nextMatch").click();
    el("newMatch").requestSubmit();
  }
});

export {
  block,
  choose,
  closeEventSettings,
  createFor,
  currentEvent,
  displayTime,
  drawMatches,
  editEntry,
  eventMatches,
  matchFocus,
  readPartSelection,
  renderBuildList,
  renderMatchPicks,
  resetMatchContext,
  tab,
  update,
};
