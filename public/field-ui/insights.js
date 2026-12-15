import { btn, el, n, opt } from "./dom.js";
import {
  collectResults,
  percent,
  singleFinishLabel,
  winLine,
} from "./rules.js";
import { emblem, showInsight } from "./desk.js";
import { displayTime, editEntry } from "./score.js";
import { editMatch } from "./archive.js";
import { s } from "./storage.js";
function breakdown(g) {
  const card = n("details", "", "performance");
  const summary = n("summary", "");
  const left = n("div", "");
  left.append(
    n("strong", g.label),
    n(
      "small",
      (g.rows.length ? winLine(g) : "此範圍無紀錄") +
        (g.current ? "" : " · 歷史配置"),
    ),
  );
  const right = n("div", percent(g), "rate");
  summary.append(emblem(g.key), left, right);
  card.dataset.key = g.key;
  if (g.rows.length) {
    const track = n("div", "", "track");
    const bar = n("div", "");
    bar.style.width = g.rate * 100 + "%";
    track.append(bar);
    summary.append(track);
  }
  card.append(summary);
  if (!g.rows.length) {
    card.append(n("p", "所選範圍內沒有已記勝敗的單局。"));
    return card;
  }
  if (g.rows.length < 10)
    card.append(n("p", "樣本未滿 10 局，勝率僅供參考。", "tip"));
  const recent = g.rows.slice(0, 10);
  const streak = n("div", "", "streak");
  for (const r of recent)
    streak.append(n("span", r.win ? "勝" : "敗", r.win ? "win" : "bad"));
  card.append(n("small", "近 " + recent.length + " 局 · 左側最新"), streak);
  const scored = g.rows.filter((r) => r.match);
  if (scored.length) {
    const pts = scored.reduce((a, r) => a + (r.win ? r.points : -r.points), 0);
    card.append(
      n(
        "p",
        "整場逐局 " +
          scored.length +
          " 局 · 淨得分 " +
          (pts > 0 ? "+" : "") +
          pts,
        "pointDiff",
      ),
    );
  }
  card.append(n("h3", "收尾分析"));
  const counts = new Map();
  for (const r of g.rows) {
    const label = singleFinishLabel(r.finish) || "未填";
    const pair = counts.get(label) || [0, 0];
    pair[r.win ? 0 : 1]++;
    counts.set(label, pair);
  }
  for (const [label, pair] of counts) {
    const line = n("div", "", "row split");
    line.append(
      n("span", label),
      n("span", pair[0] + " 勝　" + pair[1] + " 敗"),
    );
    card.append(line);
  }
  const rivals = new Map();
  for (const r of g.rows) {
    if (!r.opponent?.trim()) continue;
    const name = r.opponent.trim();
    const rival = rivals.get(name) || { wins: 0, rows: [] };
    rival.rows.push(r);
    if (r.win) rival.wins++;
    rivals.set(name, rival);
  }
  if (rivals.size) {
    card.append(n("small", "對手配置 · 依登錄名稱"));
    for (const [name, rival] of [...rivals].sort(
      (a, b) => b[1].rows.length - a[1].rows.length,
    )) {
      const row = n("div", "", "row split");
      row.append(n("span", name), n("span", winLine(rival)));
      card.append(row);
    }
  }
  const source = n("details", "", "sources");
  source.append(n("summary", "查看 " + g.rows.length + " 局來源"));
  source.ontoggle = () => {
    if (!source.open || source.children.length > 1) return;
    for (const r of g.rows) {
      const label = [
        displayTime(r.at),
        r.match
          ? (r.match.opponentName || "整場") + " 第" + (r.roundIndex + 1) + "筆"
          : "單局",
        r.opponent,
        singleFinishLabel(r.finish),
        r.win ? "勝" : "敗",
      ]
        .filter(Boolean)
        .join(" · ");
      source.append(
        btn(label, () => {
          if (r.match) editMatch(r.match);
          else {
            showInsight("entries");
            editEntry(r);
            el("editRecord").scrollIntoView();
          }
        }),
      );
    }
  };
  card.append(source);
  return card;
}
function renderInsights() {
  const scope = el("scope"),
    previous = scope.value;
  scope.replaceChildren(
    opt("全部來源", ""),
    opt("只看單局快記", "single"),
    opt("只看整場逐局", "match"),
    ...s.events.map((e) =>
      opt(e.name + " · " + displayTime(e.at).split(" ")[0], "event:" + e.id),
    ),
  );
  scope.value = previous;
  if (scope.selectedIndex < 0) scope.value = "";
  const days = Number(el("days").value);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - days + 1);
  const entries = [
    ...collectResults(s, scope.value, days ? +since : 0).values(),
  ].filter((g) => g.current || g.rows.length);
  const total = entries.reduce((sum, g) => sum + g.rows.length, 0);
  const wins = entries.reduce((sum, g) => sum + g.wins, 0);
  const overview = el("overview");
  overview.replaceChildren();
  for (const [value, label] of [
    [total ? Math.round((wins * 100) / total) + "%" : "—", "單局勝率"],
    [total, "有效局"],
    [wins, "勝"],
    [total - wins, "敗"],
  ]) {
    const metric = n("div", "");
    metric.append(n("strong", String(value)), n("small", label));
    overview.append(metric);
  }
  const byRate = el("sortStats").value === "rate";
  entries.sort((a, b) =>
    byRate
      ? b.rate - a.rate || b.rows.length - a.rows.length
      : b.rows.length - a.rows.length || b.rate - a.rate,
  );
  const list = el("rankings");
  list.replaceChildren(...entries.map(breakdown));
  if (!entries.length)
    list.append(n("p", "新增配置並記下第一局，就能在這裡比較勝率。"));
}
for (const id of ["days", "scope", "sortStats"])
  el(id).onchange = renderInsights;

export { renderInsights };
