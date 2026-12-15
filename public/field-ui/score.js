const el = (id) => document.getElementById(id);
const {
  parts: PARTS,
  bladeNames,
  book,
  account,
} = JSON.parse(el("field-data").textContent);
let s = book.state,
  version = book.version,
  queued = null,
  saving = false,
  conflict = false;
let edit = null,
  last = null,
  lastSave = 0,
  editingRecord = null,
  deleteArmed = null;
const uid = () =>
  globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random();
function persist() {
  queued = JSON.stringify(s);
  flush();
  return !conflict;
}
async function flush() {
  if (saving || conflict || !queued) return;
  saving = true;
  const notice = el("syncNotice");
  try {
    while (queued) {
      const state = queued;
      queued = null;
      notice.textContent = "儲存中…";
      try {
        const res = await fetch("/field-score", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ account, version, state: JSON.parse(state) }),
        });
        if ([401, 403, 409].includes(res.status)) conflict = true;
        if (!res.ok) throw Error();
        version++;
      } catch (error) {
        queued = queued || state;
        throw error;
      }
    }
    notice.textContent = "";
  } catch {
    notice.textContent = conflict
      ? "帳號或版本已變更，請重新整理。"
      : "無法儲存，正在重試。";
    if (!conflict) setTimeout(flush, 3000);
  } finally {
    saving = false;
  }
}
window.addEventListener("beforeunload", (e) => {
  if (saving || queued) e.preventDefault();
});
const btn = (label, fn) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = fn;
  return b;
};
const n = (tag, val, cls) => {
  const e = document.createElement(tag);
  e.textContent = val;
  if (cls) e.className = cls;
  return e;
};
const opt = (label, val) => new Option(label, val);
const fieldsByForm = {
  standard: ["blade", "ratchet", "bit"],
  cxMetal: ["chip", "metal", "over", "assist", "ratchet", "bit"],
  cx: ["chip", "main", "assist", "over", "metal", "ratchet", "bit"],
};
const labels = {
  blade: "戰刃",
  chip: "鎖定紋章",
  main: "主戰刃",
  assist: "輔助戰刃",
  over: "超越戰刃（選填）",
  metal: "金屬戰刃（選填）",
  ratchet: "固鎖",
  bit: "軸心",
};
const partIndex = new Map(
  Object.entries(PARTS).flatMap(([slot, rows]) =>
    rows.map(([id, name, alias]) => [id, { slot, name, alias }]),
  ),
);
const builtInRatchet = "ratchet|integrated||";
const integratedBlade = "blade|GlVl||main";
partIndex.set(builtInRatchet, {
  slot: "ratchet",
  name: "一體型（無獨立固鎖）",
  alias: "一體型",
});
const norm = (v) =>
  String(v || "")
    .normalize("NFKC")
    .toLocaleLowerCase();
const configKey = (ids) =>
  ids?.length ? JSON.stringify([...ids].sort()) : null;
function configMatches(q) {
  const terms = norm(q).replaceAll("／", " ").trim().split(/\s+/);
  return s.builds.filter((b) =>
    terms.every((t) =>
      norm(
        summarize(b) +
          " " +
          b.name +
          " " +
          b.parts +
          " " +
          (b.partIds || [])
            .map((i) => {
              const part = partIndex.get(i);
              return part
                ? part.alias + " " + part.name.replace(/[\s\\·⬧]/g, "")
                : "";
            })
            .join(" "),
      )
        .replaceAll("\\", "")
        .includes(t),
    ),
  );
}
// Display names are keyed by the same four fields as CatalogPart. Keep the saved text for unkeyed history.
function shortLabel(id, label) {
  const [type, abbr] = id.split("|");
  if (type === "ratchet" && id !== builtInRatchet) return abbr;
  if (type !== "blade") return label;
  if (id.endsWith("|CX|over") || id.endsWith("|CX|assist")) return abbr;
  return bladeNames[id] ?? label.replaceAll("\\", "");
}

function summarize(build) {
  const ids = build.partIds;
  if (!ids?.length) return build.parts;
  const labels = build.parts.split("／");
  if (labels.length !== ids.length) return build.parts;
  const shown = ids.map((id, i) => shortLabel(id, labels[i]));
  if (
    ids[0].endsWith("|CX|chip") &&
    bladeNames[ids[0]] &&
    bladeNames[ids[1]] &&
    /\|CX\|(main|metal)$/.test(ids[1])
  ) {
    shown.splice(0, 2, shown[0] + shown[1]);
  }
  return shown.join("／");
}

function slotLabel(match, side, index) {
  const parts = match[side][index];
  if (side !== "home" || !parts) return parts;
  return summarize({ parts, partIds: match.homePartIds?.[index] });
}

function optionLabel(id, raw) {
  const label = shortLabel(id, raw);
  const code = id.split("|")[1];
  return norm(code) === norm(label) ? label : label + " · " + code;
}

let visibleBuilds = 24,
  pendingBuildDelete = null;
const exact = (r) =>
  configKey(r.partIds) || JSON.stringify(["legacy", r.name, r.parts]);
function renderPicker() {
  el("firstBuild").hidden = !!s.builds.length;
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
}
function renderBuildList() {
  const stats = collectResults(s, "", 0);
  const list = el("buildList"),
    shown = configMatches(el("buildQuery").value);
  list.replaceChildren();
  el("buildCount").textContent = shown.length + " 筆配置";
  if (!shown.length) list.append(n("p", "沒有符合的配置。"));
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
          : "本次頁面已移除；瀏覽器無法儲存。";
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
    row.append(body, actions);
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
function partSuggestions(slot, raw) {
  let query = norm(raw).trim();
  if (slot === "bit")
    query = query.replace(/\s*(?:的\s*)?軸(?:心)?\s*$/u, "").trim();
  if (slot === "ratchet") query = query.replace(/^(\d)(\d{2})$/, "$1-$2");
  if (slot === "bit" && query === "rush") query = "r";
  if (!query) return [];
  const terms = query.split(/\s+/),
    shortCode = slot === "bit" && /^[a-z0-9]{1,3}$/.test(query);
  const matches = (PARTS[slot] || []).flatMap(([id, label, aliases]) => {
    const code = norm(id.split("|")[1]),
      names = [
        ...new Set(
          aliases
            .trim()
            .split(/\s+/)
            .slice(1, -1)
            .filter((s) => norm(s) !== code),
        ),
      ].join(" ");
    const hay = norm(
        label +
          " " +
          aliases +
          " " +
          shortLabel(id, label) +
          " " +
          label.replace(/[\s\\·⬧]/g, ""),
      ).replaceAll("\\", ""),
      rank =
        code === query
          ? 0
          : code.startsWith(query)
            ? 1
            : code.includes(query)
              ? 2
              : norm(names).startsWith(query)
                ? 3
                : 4;

    if (!terms.every((t) => hay.includes(t))) return [];
    return [
      {
        id,
        label:
          slot === "bit" && names
            ? label + " · " + names
            : optionLabel(id, label),
        value: shortLabel(id, label),
        rank,
      },
    ];
  });
  const relevant = shortCode
    ? matches.filter(
        (m) => m.rank <= (matches.some((x) => x.rank <= 2) ? 2 : 3),
      )
    : matches;
  return relevant.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.value.length - b.value.length ||
      a.value.localeCompare(b.value),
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
      : (PARTS[input.id.slice(7)] || []).map(([id, value]) => ({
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
  input.addEventListener("focus", show);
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
  if (b?.value === integratedBlade) {
    r.value = builtInRatchet;
    q.value = partIndex.get(builtInRatchet).name;
    q.disabled = true;
    q.closeSuggest?.();
  } else {
    if (r.value === builtInRatchet) {
      r.value = "";
      q.value = "";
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
    q.placeholder = "輸入名稱或代號";
    q.setAttribute("aria-describedby", "pickerHelp");
    saved.value = existing.find((id) => partIndex.get(id)?.slot === slot) || "";
    q.value = shortLabel(saved.value, partIndex.get(saved.value)?.name || "");
    wrap.append(l, q, saved);
    q.closeSuggest = autocomplete(
      q,
      wrap,
      (query) => partSuggestions(slot, query),
      (item) => {
        saved.value = item.id;
        if (slot === "blade") syncRatchet();
      },
      () => {
        saved.value = "";
        if (slot === "blade") syncRatchet();
      },
    );
    form.append(wrap);
  }
  syncRatchet();
}
function openBuild(b) {
  edit = b?.id || null;
  el("setupForm").hidden = false;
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
  el("partSystem").focus();
}
function readPartSelection() {
  const fields = fieldsByForm[el("partSystem").value];
  const ids = [];
  for (const f of fields) {
    const id = el("part-" + f).value;
    if (!id && fields !== fieldsByForm.cxMetal && ["over", "metal"].includes(f))
      continue;
    if (
      partIndex.get(id)?.slot !== f ||
      (id === builtInRatchet && el("part-blade").value !== integratedBlade)
    )
      return null;
    ids.push(id);
  }
  return ids;
}
function update() {
  renderInsights();
  renderPicker();
  renderBuildList();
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
  history();
  renderMatchPicks();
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
function history() {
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
  for (const r of rows) {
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
            r.finish ? "收尾：" + r.finish : "",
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
          history();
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
            history();
          }),
        );
      x.append(a);
    }
    dest.append(x);
  }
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
  el("editOutcome").focus();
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
for (const f of ["range", "modeFilter", "outcome"]) el(f).onchange = history;
el("query").oninput = history;
el("clearFilters").onclick = () => {
  for (const f of ["filter", "range", "modeFilter", "outcome", "query"])
    el(f).value = "";
  history();
};
el("filter").onchange = history;
el("picker").onchange = (e) => {
  s.selected = e.target.value;
  persist();
  update();
};
function tab(id) {
  if (id === "history" || id === "builds") update();
  if (id === "matches") drawMatches();
  for (const x of ["log", "builds", "history", "matches"])
    el(x).hidden = x !== id;
  for (const b of document.querySelectorAll("nav button")) {
    if (b.dataset.tab === id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  window.scrollTo(0, 0);
  syncMatchMode();
}
for (const b of document.querySelectorAll("nav button"))
  b.onclick = () => {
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
el("partSystem").onchange = () => renderPartFields();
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
  el("buildQuery").value = "";
  update();
  returnFromBuild(true);
  el("undo").hidden = true;
  el("buildStatus").textContent = ok
    ? "已儲存配置"
    : "已暫存；關閉頁面可能遺失。";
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
  el("eventMessage").textContent = ok
    ? message
    : "瀏覽器無法儲存；關閉頁面可能遺失。";
}
const defaultEventRules = {
  format: "three",
  size: 3,
  bans: 0,
  target: 4,
  rules: "",
};
function presetRules(format) {
  return {
    format,
    size: format.startsWith("five") ? 5 : 3,
    bans: format === "five" ? 2 : 0,
    target: 4,
    rules: "",
  };
}
function normalizeSettings(format, target, size, bans, rules) {
  if (!matchLabel[format]) throw Error("請選擇有效的賽制。");
  if (!Number.isInteger(target) || target < 1 || target > 99)
    throw Error("目標分請填 1 到 99。");
  if (format !== "limited") return { ...presetRules(format), target };
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 10 ||
    !Number.isInteger(bans) ||
    bans < 0 ||
    bans >= size
  )
    throw Error("Ban 數要比登錄顆數少。");
  if (!rules.trim()) throw Error("限制賽請至少填一條規則。");
  return { format, target, size, bans, rules: rules.trim() };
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
  el("eventName").focus();
}
function closeEventSettings() {
  editingEventId = null;
  attachNewEvent = false;
  el("eventFormWrap").hidden = true;
}
function applyEventDefaults() {
  const d = currentEvent()?.defaults || defaultEventRules;
  el("preset").value = d.format;
  applyPreset();
  if (d.format === "limited") {
    el("deckSize").value = String(d.size);
    el("banSize").value = String(d.bans);
    makeSlots();
  }
  el("matchTarget").value = String(d.target);
  el("matchRules").value = d.rules || "";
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
    opt("未分組 · 自由對戰", ""),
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
  el("matchBuildQuery").value = "";
  el("homeSlots").replaceChildren();
  el("awaySlots").replaceChildren();
  applyEventDefaults();
  el("eventRound").value = "";
  el("eventOpponent").value = "";
  el("matchContext").open = false;
  matchStep(false, false);
}
const matchLabel = {
  three: "3v3",
  five: "5v5 Ban 2",
  fiveOpen: "5v5",
  limited: "限制賽",
};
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
  el("opponents").open = hasBan;
  el("opponents").querySelector("summary").textContent = hasBan
    ? "對手配置（必填）"
    : "對手配置（選填）";
  el("rosterHint").textContent = hasBan
    ? "先填齊雙方名單，下一步再標記被 Ban 的配置。"
    : "依順位自動上場，可在記分時換顆。";
  el("startMatch").textContent = hasBan ? "下一步：標記 Ban" : "開始對戰";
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
        ? "每方先登錄 5 顆，再標記各自被 Ban 的 2 顆。"
        : v === "fiveOpen"
          ? "每方 5 顆，不設 Ban。"
          : "自訂每方顆數與 Ban 數，記下本場限制。";
  makeSlots();
}
el("preset").onchange = applyPreset;
function matchStep(roster, focus = true) {
  el("rosterContext").textContent = [
    currentEvent()?.name,
    matchLabel[el("preset").value],
    el("matchTarget").value + " 分",
  ]
    .filter(Boolean)
    .join(" · ");
  el("stageSetup").hidden = roster;
  el("stageRoster").hidden = !roster;
  el("setupIssue").textContent = "";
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
  makeSlots();
  const picks = el("homeSlots").querySelectorAll("select");
  if ([...picks].every((i) => !i.value) && s.builds.length === picks.length) {
    picks.forEach((pick, i) => (pick.value = s.builds[i].id));
  }
  matchStep(true);
};
el("backMatch").onclick = () => matchStep(false);
function setupMatch(format, size, bans, target, rules, home, away) {
  if (
    !Number.isInteger(size) ||
    size < 1 ||
    size > 10 ||
    !Number.isInteger(bans) ||
    bans < 0 ||
    bans >= size
  )
    throw Error("登錄顆數須大於 Ban 數。");
  if (
    !matchLabel[format] ||
    (format === "three" && (size !== 3 || bans !== 0)) ||
    (format === "five" && (size !== 5 || bans !== 2)) ||
    (format === "fiveOpen" && (size !== 5 || bans !== 0))
  )
    throw Error("要改登錄或 Ban 數請選「限制賽」。");
  if (format === "limited" && !rules) throw Error("請填寫這場限制賽的規則。");
  if (
    home.filter(Boolean).length !== size ||
    (bans && away.filter(Boolean).length !== size)
  )
    throw Error("先填齊必填的名單。");
  return {
    id: uid(),
    format,
    size,
    bans,
    target,
    rules,
    home,
    away,
    banHome: [],
    banAway: [],
    ready: !bans,
    rounds: [],
    at: Date.now(),
  };
}
el("newMatch").onsubmit = (e) => {
  e.preventDefault();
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
    s.draft.buildIds = home.map((b) => b.id);
    s.draft.homePartIds = home.map((b) => b?.partIds?.slice() || null);
    s.draft.eventId = event?.id || null;
    s.draft.matchRound = el("eventRound").value.trim();
    s.draft.opponentName = el("eventOpponent").value.trim();
    const ok = persist();
    drawMatches();
    if (!ok)
      el("matchIssue").textContent = "瀏覽器無法儲存；關閉頁面可能遺失。";
  } catch (e) {
    el("setupIssue").textContent = e.message;
  }
};
function scoreMatch(m) {
  return (
    m.finalScore?.slice() ||
    m.rounds.reduce(
      (a, r) => {
        a[0] += r.side === "home" ? r.points : 0;
        a[1] += r.side === "away" ? r.points : 0;
        return a;
      },
      [0, 0],
    )
  );
}
const finishOptions = [
  ["spin", "旋轉", 1],
  ["over", "擊飛", 2],
  ["burst", "爆裂", 2],
  ["xtreme", "極限", 3],
];
const finishLabel = (id) =>
  finishOptions.find((x) => x[0] === id)?.[1] ||
  (id === "manual" ? "手動計分" : id === "penalty" ? "裁判判罰／重發" : "");
const reachedTarget = (m) =>
  m.target > 0 && Math.max(...scoreMatch(m)) >= m.target;
let lastMatchTap = { id: null, time: 0 };
function addBout(m, home, away, side, points, finish = null, replay = false) {
  if (reachedTarget(m)) throw Error("已達目標分，請存檔或撤銷再記。");
  if (
    !m.ready ||
    !Number.isInteger(home) ||
    !m.home[home] ||
    m.banHome.includes(home) ||
    (!m.away[away] && away !== -1) ||
    m.banAway.includes(away)
  )
    throw Error("請選未被 Ban 的上場配置。");
  if (
    !["home", "away", "draw"].includes(side) ||
    (side !== "draw" &&
      (!Number.isInteger(points) || points < 1 || points > 99))
  )
    throw Error("請填正確的本局得分。");
  m.rounds.push({
    home,
    away,
    side,
    points: side === "draw" ? 0 : points,
    finish,
    replay,
  });
  m.lastPairs = [home, away];
  m.pendingPair = {};
}
function addFinish(m, home, away, side, finish) {
  const type = finishOptions.find((x) => x[0] === finish);
  if (!type) throw Error("未知的收尾方式。");
  addBout(m, home, away, side, type[2], finish);
}
function setBans(m, home, away) {
  if (
    m.rounds.length ||
    [home, away].some(
      (a) =>
        a.length !== m.bans ||
        new Set(a).size !== a.length ||
        a.some((i) => !Number.isInteger(i) || i < 0 || i >= m.size),
    )
  )
    throw Error("請各選 " + m.bans + " 顆被 Ban 的配置。");
  m.banHome = home;
  m.banAway = away;
  m.ready = true;
}
function endMatch(m) {
  const [a, b] = scoreMatch(m);
  if (!m.ready || a === b || (m.target && Math.max(a, b) < m.target))
    throw Error("比分平手，或尚未達到設定的目標分。");
  return a > b ? "勝" : "敗";
}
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
const orderSideNames = { home: "我方", away: "對手" };
function selectableSlots(m, side) {
  const banned = side === "home" ? m.banHome : m.banAway;
  return m[side].flatMap((v, i) => (v && !banned.includes(i) ? [i] : []));
}
function remainingOrder(m, side) {
  const plan = m.lineup?.[side];
  if (!plan) return [];
  const available = new Set(selectableSlots(m, side)),
    ordered = plan.slots.filter((i) => available.has(i)),
    used = new Set();
  for (const round of m.rounds.slice(plan.start)) {
    if (round.side === "draw" || round.replay || !ordered.includes(round[side]))
      continue;
    used.add(round[side]);
    if (side === "home" && used.size === ordered.length) used.clear();
  }
  return ordered.filter((i) => !used.has(i));
}
function ensureHomeOrder(m) {
  m.lineup ??= {};
  m.lineup.home ??= { start: 0, slots: m.home.map((_, i) => i) };
}
function startOrder(m, side) {
  m.lineup ??= {};
  m.lineup[side] = { start: m.rounds.length, slots: selectableSlots(m, side) };
  if (m.pendingPair) delete m.pendingPair[side];
}
function shiftOrder(m, side, slot, direction) {
  const pending = remainingOrder(m, side),
    at = pending.indexOf(slot),
    to = at + direction;
  if (at < 0 || to < 0 || to >= pending.length) return false;
  const all = m.lineup[side].slots,
    i = all.indexOf(slot),
    j = all.indexOf(pending[to]);
  [all[i], all[j]] = [all[j], all[i]];
  if (m.pendingPair) delete m.pendingPair[side];
  return true;
}
function nextPick(m, side) {
  const available = selectableSlots(m, side),
    pending = m.pendingPair?.[side],
    last = m.rounds.at(-1),
    idx = side === "home" ? 0 : 1;
  if (
    Number.isInteger(pending) &&
    (available.includes(pending) ||
      (side === "away" && pending === -1 && !m.bans))
  )
    return pending;
  if ((last?.side === "draw" || last?.replay) && available.includes(last[side]))
    return last[side];
  if (m.lineup?.[side]) return remainingOrder(m, side)[0] ?? -1;
  const old = m.lastPairs?.[idx];
  return available.includes(old) ? old : -1;
}
let orderOpen = false;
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
  const previous = s.matches.find((row) => row.buildIds?.length);
  const reuse = el("reuseDeck");
  reuse.hidden =
    !!m ||
    !!item?.endedAt ||
    !previous ||
    previous.buildIds.length !== (item?.defaults || defaultEventRules).size ||
    !previous.buildIds.every((id, index) =>
      s.builds.some(
        (b) =>
          b.id === id &&
          configKey(b.partIds) === configKey(previous.homePartIds?.[index]),
      ),
    );
  reuse.onclick = () => {
    resetMatchContext();
    makeSlots();
    const picks = el("homeSlots").querySelectorAll("select");
    previous.buildIds.forEach((id, i) => {
      picks[i].dataset.previous = id;
    });
    renderMatchPicks();
    el("awaySlots")
      .querySelectorAll("input")
      .forEach((input) => (input.value = ""));
    matchStep(true);
    if (!Number(el("banSize").value)) el("newMatch").requestSubmit();
  };
  el("matchArchiveTitle").hidden = !rows.length;
  const live = m?.ready && matchFocus;
  for (const past of live ? [] : rows) {
    const det = n("details", "");
    det.append(
      n(
        "summary",
        [
          past.matchRound,
          past.opponentName,
          matchLabel[past.format],
          past.outcome + " " + scoreMatch(past).join(" : "),
          displayTime(past.at),
        ]
          .filter(Boolean)
          .join(" · "),
      ),
      block(past, true),
    );
    det.append(window.archiveActions(past));
    archive.append(det);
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
      btn("回賽事", () => {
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
      message.textContent = "瀏覽器無法儲存；關閉頁面可能遺失。";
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
        l.append(c, n("span", slotLabel(m, side, i)));
        col.append(l);
      });
      choices.push(checks);
      grid.append(col);
    }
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
      ["選擇配置", -1],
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
        if (!persist()) issue.textContent = "瀏覽器無法保存這次選擇。";
      };
    }
    function showCurrent() {
      const i = Number(own.value);
      actual.textContent = m.home[i]
        ? i + 1 + " 號｜" + slotLabel(m, "home", i)
        : "尚未選擇";
    }
    showCurrent();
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
        m.outcome = endMatch(m);
        s.matches.unshift(m);
        s.draft = null;
        resetMatchContext();
        refresh();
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
      m.rounds.pop();
      m.pendingPair = {};
      m.lastPairs = m.rounds.length
        ? [m.rounds.at(-1).home, m.rounds.at(-1).away]
        : null;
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
      btn("放棄這場", () => {
        if (window.confirm("放棄這場未完成的對戰？")) {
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
      btn("放棄這場", () => {
        if (window.confirm("放棄這場未完成的對戰？")) {
          s.draft = null;
          resetMatchContext();
          refresh();
        }
      }),
    );
  where.append(box);
}
function makeFinalScore(
  format,
  target,
  home,
  away,
  eventId,
  round,
  opponent,
  rules,
) {
  if (
    !matchLabel[format] ||
    [home, away].some((v) => !Number.isInteger(v) || v < 0 || v > 999) ||
    home === away
  )
    throw Error("請輸入雙方不同的非負整數比分。");
  if (target && Math.max(home, away) < target)
    throw Error("比分還沒到設定的目標分。");
  return {
    id: uid(),
    at: Date.now(),
    format,
    target,
    eventId,
    matchRound: round,
    opponentName: opponent,
    rules,
    finalScore: [home, away],
    outcome: home > away ? "勝" : "敗",
    home: [],
    away: [],
    banHome: [],
    banAway: [],
    rounds: [],
  };
}
el("quickOpen").onclick = () => {
  el("quickResult").hidden = !el("quickResult").hidden;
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
    s.matches.unshift(m);
    el("quickHome").value = "";
    el("quickAway").value = "";
    resetMatchContext();
    eventRefresh("已儲存 " + scoreMatch(m).join(" : ") + "（只記比分）");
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
  update();
  drawMatches();
  tab("matches");
});
