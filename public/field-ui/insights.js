// Derive every statistic from saved snapshots, so corrections and deletes take effect immediately.
function collectResults(book, scope, since) {
  const groups = new Map();
  function group(build) {
    const key = exact(build);
    if (!groups.has(key))
      groups.set(key, {
        label: summarize(build),
        rows: [],
        current: false,
        wins: 0,
      });
    return groups.get(key);
  }
  for (const b of book.builds) group(b).current = true;
  function add(build, result) {
    const entry = group(build);
    if (since && (!result.at || result.at < since)) return;
    entry.rows.push(result);
    if (result.win) entry.wins++;
  }
  for (const record of book.records) {
    if (record.id === "example" || (scope && scope !== "single")) continue;
    add(record, record);
  }
  for (const match of book.matches) {
    if (
      match.finalScore ||
      (scope && scope !== "match" && scope !== "event:" + match.eventId)
    )
      continue;
    for (const round of [...match.rounds].reverse()) {
      if (
        round.replay ||
        round.finish === "penalty" ||
        !["home", "away"].includes(round.side)
      )
        continue;
      const parts = match.home[round.home];
      if (!parts || match.banHome.includes(round.home)) continue;
      add(
        { parts, name: parts, partIds: match.homePartIds?.[round.home] },
        {
          at: match.at,
          win: round.side === "home",
          finish: finishLabel(round.finish),
          opponent: match.away[round.away],
          match,
        },
      );
    }
  }
  for (const g of groups.values()) {
    g.rows.sort((a, b) => (b.at || 0) - (a.at || 0));
    g.rate = g.rows.length ? g.wins / g.rows.length : -1;
  }
  return groups;
}
function winLine(g) {
  if (!g.rows.length) return "尚未出戰";
  return g.wins + " 勝 " + (g.rows.length - g.wins) + " 敗";
}
function percent(g) {
  return g.rows.length ? Math.round(g.rate * 100) + "%" : "—";
}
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
  summary.append(left, right);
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
  const recent = g.rows.slice(0, 10);
  const streak = n("div", "", "streak");
  for (const r of recent)
    streak.append(n("span", r.win ? "勝" : "敗", r.win ? "win" : "bad"));
  card.append(n("small", "近 " + recent.length + " 局 · 左側最新"), streak);
  const counts = new Map();
  const names = { 旋轉勝負: "旋轉", 擊飛出場: "擊飛", 極限擊飛: "極限" };
  for (const r of g.rows) {
    const label = names[r.finish] || r.finish || "未填";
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
        r.match ? r.match.opponentName || "整場" : "單局",
        r.opponent,
        r.finish,
        r.win ? "勝" : "敗",
      ]
        .filter(Boolean)
        .join(" · ");
      source.append(
        btn(label, () => {
          if (r.match) editMatch(r.match);
          else {
            el("singleHistory").open = true;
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
