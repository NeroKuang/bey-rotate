import { makeId } from "./book.js";
export function createEngine(
  { PARTS, bladeNames, productKeys, fieldProducts },
  s,
) {
  // The rules and analytics operate on saved snapshots. They never access the DOM or storage.
  const uid = makeId;
  function singleFinishLabel(raw) {
    return (
      new Map([
        ["旋轉勝負", "迴轉"],
        ["旋轉", "迴轉"],
        ["擊飛出場", "擊飛"],
        ["極限擊飛", "極限"],
      ]).get(raw) || raw
    );
  }

  const fieldsByForm = {
    standard: ["blade", "ratchet", "bit"],
    cxMetal: ["chip", "metal", "over", "assist", "ratchet", "bit"],
    cx: ["chip", "main", "assist", "ratchet", "bit"],
  };
  const labels = {
    blade: "鋼鐵戰刃",
    chip: "鎖定紋章",
    main: "主要戰刃",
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
  const integratedBlades = new Set(["blade|GlVl||main", "blade|BsVl||main"]);
  const integratedBits = new Set(["bit|Op||", "bit|Tr||"]);
  function assemblyType(blade, bit) {
    const b = integratedBlades.has(blade),
      t = integratedBits.has(bit);
    return b && t ? "incompatible" : b || t ? "integrated" : "standard";
  }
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
    const terms = norm(q).replace(/[／/]/g, " ").trim().split(/\s+/);
    return s.builds.filter((b) =>
      terms.every((t) =>
        norm(
          summarize(b) +
            " " +
            summarize(b).replace(/[／\- ]/g, "") +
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
    if (id === builtInRatchet) return "一體型";
    if (type === "ratchet" || type === "bit") return abbr;
    if (type !== "blade") return label;
    if (id.endsWith("|CX|over") || id.endsWith("|CX|assist")) return abbr;
    const clean = label.replaceAll("\\", "").replaceAll("_", " ").trim();
    // Use stable catalog codes for ambiguous regional aliases, keep all aliases searchable.
    return (
      bladeNames[id] ??
      (/[\u3400-\u9fff]\s+(?:·\s*)?[\u3400-\u9fff]/u.test(clean) ? abbr : clean)
    );
  }

  function summarize(build) {
    const ids = build.partIds;
    if (!ids?.length) return legacyLabel(build.parts);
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

  const exact = (r) =>
    configKey(r.partIds) || JSON.stringify(["legacy", legacyLabel(r.parts)]);

  const productOrder = new Map(
    Object.keys(productKeys).map((id, i) => [id, i]),
  );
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
    const sku = /^(?:bx[ag]?|ux|cx)-?\d+$/i.test(query);
    return relevant.sort(
      (a, b) =>
        a.rank - b.rank ||
        (sku
          ? (productOrder.get(a.id) ?? Infinity) -
            (productOrder.get(b.id) ?? Infinity)
          : 0) ||
        a.value.length - b.value.length ||
        a.value.localeCompare(b.value),
    );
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
    if (!Object.hasOwn(matchLabel, format)) throw Error("請選擇有效的賽制。");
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

  const matchLabel = {
    three: "3v3",
    five: "5v5 Ban 2",
    fiveOpen: "5v5",
    limited: "限制賽",
  };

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
      !Object.hasOwn(matchLabel, format) ||
      (format === "three" && (size !== 3 || bans !== 0)) ||
      (format === "five" && (size !== 5 || bans !== 2)) ||
      (format === "fiveOpen" && (size !== 5 || bans !== 0))
    )
      throw Error("要改登錄或 Ban 數請選「限制賽」。");
    if (format === "limited" && !rules) throw Error("請填寫這場限制賽的規則。");
    if (!Number.isInteger(target) || target < 1 || target > 99)
      throw Error("目標分請填 1 到 99。");
    if (
      home.length !== size ||
      away.length !== size ||
      home.filter(Boolean).length !== size
    )
      throw Error("請為每個順位選擇配置。");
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
    ["spin", "迴轉", 1],
    ["over", "擊飛", 2],
    ["burst", "爆裂", 2],
    ["xtreme", "極限", 3],
  ];
  const finishLabel = (id) =>
    finishOptions.find((x) => x[0] === id)?.[1] ||
    (id === "manual" ? "手動計分" : id === "penalty" ? "裁判判罰／重發" : "");
  const reachedTarget = (m) =>
    m.target > 0 && Math.max(...scoreMatch(m)) >= m.target;

  function addBout(m, home, away, side, points, finish = null, replay = false) {
    if (reachedTarget(m)) throw Error("已達目標分，請存檔或撤銷再記。");
    if (
      !m.ready ||
      !Number.isInteger(home) ||
      !m.home[home] ||
      m.banHome.includes(home) ||
      !Number.isInteger(away) ||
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
      m.ready ||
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
      if (
        round.side === "draw" ||
        round.replay ||
        !ordered.includes(round[side])
      )
        continue;
      used.add(round[side]);
      if (used.size === ordered.length) used.clear();
    }
    return ordered.filter((i) => !used.has(i));
  }
  function ensureHomeOrder(m) {
    m.lineup ??= {};
    m.lineup.home ??= { start: 0, slots: m.home.map((_, i) => i) };
  }
  function startOrder(m, side) {
    m.lineup ??= {};
    m.lineup[side] = {
      start: m.rounds.length,
      slots: selectableSlots(m, side),
    };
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
      (available.includes(pending) || (side === "away" && pending === -1))
    )
      return pending;
    if (
      (last?.side === "draw" || last?.replay) &&
      available.includes(last[side])
    )
      return last[side];
    if (m.lineup?.[side]) return remainingOrder(m, side)[0] ?? -1;
    if (side === "away" && last && last.side !== "draw" && !last.replay)
      return -1;
    const old = m.lastPairs?.[idx];
    return available.includes(old) ? old : -1;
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
      !Object.hasOwn(matchLabel, format) ||
      [home, away].some((v) => !Number.isInteger(v) || v < 0 || v > 999) ||
      home === away
    )
      throw Error("請輸入雙方不同的非負整數比分。");
    if (!Number.isInteger(target) || target < 1 || target > 99)
      throw Error("目標分請填 1 到 99。");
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

  function undoBout(m) {
    const previous = m.rounds.pop();
    m.pendingPair = previous
      ? { home: previous.home, away: previous.away }
      : {};
    for (const plan of Object.values(m.lineup || {}))
      plan.start = Math.min(plan.start, m.rounds.length);
    m.lastPairs = m.rounds.length
      ? [m.rounds.at(-1).home, m.rounds.at(-1).away]
      : null;
  }

  // Derive every statistic from saved snapshots, so corrections and deletes take effect immediately.
  function collectResults(book, scope, since) {
    const groups = new Map();
    function group(build) {
      const key = exact(build);
      if (!groups.has(key))
        groups.set(key, {
          key,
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
      for (
        let roundIndex = match.rounds.length - 1;
        roundIndex >= 0;
        roundIndex--
      ) {
        const round = match.rounds[roundIndex];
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
            points: round.points,
            roundIndex,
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

  function sourceDeck(previous) {
    if (!previous || previous.finalScore) return [];
    const members = previous.home.map((name, i) =>
      s.builds.find((b) => {
        const snap = previous.homePartIds?.[i];
        if (snap?.length) return configKey(snap) === configKey(b.partIds);
        return !b.partIds?.length && summarize(b) === name;
      }),
    );
    return members.every(Boolean) &&
      new Set(members.map(exact)).size === members.length
      ? members
      : [];
  }
  function preferredDeck(size) {
    const saved = (s.preferred?.[size] || [])
      .map((id) => s.builds.find((b) => b.id === id))
      .filter(Boolean);
    return [
      ...new Map([...saved, ...s.builds].map((b) => [exact(b), b])).values(),
    ].slice(0, size);
  }

  // v1 shipped two text-only example labels. Only these known forms get a
  // friendlier label. Never guess IDs or attribute their results to new parts.
  function legacyLabel(parts) {
    if (parts === "銀狼／9-60／B") return "霜輝銀狼／9-60／B";
    if (parts === "騎士圓甲 560R") return "騎士圓甲／5-60／R";
    return parts;
  }
  // A product number identifies a blade set. It never invents results or fills
  // in a ratchet/bit that the player did not select.
  const cxSets = Object.entries(fieldProducts).flatMap(([code, sku]) => {
    const [chip, core, extra, assist] = code.split(".");
    if (!extra) return [];
    const ids = [
      "blade|" + chip + "|CX|chip",
      "blade|" + core + "|CX|" + (assist ? "metal" : "main"),
    ];
    if (assist) ids.push("blade|" + extra + "|CX|over");
    ids.push("blade|" + (assist || extra) + "|CX|assist");
    if (!ids.every((id) => partIndex.has(id))) return [];
    const title = bladeNames[ids[0]] + bladeNames[ids[1]];
    const terms = [sku, sku.replace("-", ""), code, title].map(norm);
    const value = summarize({
      parts: ids.map((id) => partIndex.get(id).name).join("／"),
      partIds: ids,
    });
    return [{ ids, terms, value, sku, system: assist ? "cxMetal" : "cx" }];
  });
  function completeSuggestions(raw) {
    const query = raw.normalize("NFKC").trim();
    const match = query.match(
      /^(.+?)[\s/]+([0-9Mm])-?(\d{2})[\s/]*([A-Za-z]{1,4})(?:軸心?)?$/u,
    );
    let title = query,
      bit = null,
      r = null;
    if (match) {
      title = match[1];
      r = partSuggestions("ratchet", match[2] + "-" + match[3]).find(
        (x) => x.rank === 0,
      );
      bit = partSuggestions("bit", match[4]).find((x) => x.rank === 0);
      if (!r || !bit || integratedBits.has(bit.id)) return [];
    } else {
      const pair = query.match(/^(.+?)[\s/]+([A-Za-z]{1,4})(?:軸心?)?$/u);
      if (pair) {
        const candidate = partSuggestions("bit", pair[2]).find(
          (x) => x.rank === 0,
        );
        if (
          candidate &&
          partSuggestions("blade", pair[1]).some(
            (x) => assemblyType(x.id, candidate.id) === "integrated",
          )
        ) {
          bit = candidate;
          title = pair[1];
        }
      }
    }
    const classic = partSuggestions("blade", title).flatMap((x) => {
      if (!bit) return [x];
      if (assemblyType(x.id, bit.id) !== (r ? "standard" : "integrated"))
        return [];
      return [
        {
          ...x,
          system: "standard",
          full: [x.id, r?.id || builtInRatchet, bit.id],
          label: [x.value, r?.value || "一體型", bit.value].join("／"),
        },
      ];
    });
    const terms = norm(title).split(/\s+/);
    const cx = cxSets
      .filter((x) => terms.every((t) => x.terms.some((key) => key.includes(t))))
      .map((x) => {
        const full = r ? [...x.ids, r.id, bit.id] : x.ids;
        const label = r
          ? [x.value, r.value, bit.value].join("／")
          : x.value + " · " + x.sku;
        return {
          id: x.ids[0],
          full,
          system: x.system,
          value: x.value,
          label,
          rank: x.terms.includes(norm(title)) ? 0 : 4,
        };
      });
    // Some sets contain multiple designs. Never implicitly select one with Enter.
    const rows = [...classic, ...cx].sort((a, b) => a.rank - b.rank);
    if (rows[0]?.rank === 0 && rows[1]?.rank === 0) rows[0].rank = 1;
    return rows;
  }

  // A finished match retains who actually played and every original deck slot.
  // Remove editing cursors so archive corrections cannot leave a stale turn.
  function finalizeLineup(m) {
    delete m.pendingPair;
    delete m.pendingBans;
    delete m.lastPairs;
    delete m.lineup;
  }

  return {
    uid,
    singleFinishLabel,
    fieldsByForm,
    labels,
    partIndex,
    builtInRatchet,
    assemblyType,
    norm,
    configKey,
    configMatches,
    shortLabel,
    summarize,
    slotLabel,
    optionLabel,
    exact,
    partSuggestions,
    defaultEventRules,
    presetRules,
    normalizeSettings,
    matchLabel,
    setupMatch,
    scoreMatch,
    finishOptions,
    finishLabel,
    reachedTarget,
    addBout,
    addFinish,
    setBans,
    endMatch,
    orderSideNames,
    selectableSlots,
    remainingOrder,
    ensureHomeOrder,
    startOrder,
    shiftOrder,
    nextPick,
    makeFinalScore,
    undoBout,
    collectResults,
    winLine,
    percent,
    sourceDeck,
    preferredDeck,
    completeSuggestions,
    finalizeLineup,
  };
}
