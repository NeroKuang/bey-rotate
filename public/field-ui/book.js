const blankBook = () => ({
  builds: [],
  selected: "",
  records: [],
  events: [],
  selectedEvent: "",
  matches: [],
  draft: null,
});
const makeId = () =>
  globalThis.crypto?.randomUUID?.() || Date.now() + "-" + Math.random();
function examplesFor({ PARTS, bladeNames }) {
  function exampleDeck(count = 5) {
    return [
      ["SlWl", "9-60", "B"],
      ["KnMl", "5-60", "R"],
      ["WzRd", "3-60", "F"],
      ["DrSw", "1-60", "T"],
      ["PhWn", "7-60", "P"],
    ]
      .slice(0, count)
      .map(([blade, ratchet, bit]) => {
        const partIds = [
          "blade|" + blade + "||main",
          "ratchet|" + ratchet + "||",
          "bit|" + bit + "||",
        ];
        if (
          !partIds.every((id) =>
            Object.values(PARTS).some((list) =>
              list.some((row) => row[0] === id),
            ),
          )
        )
          return null;
        const parts = [bladeNames[partIds[0]] || blade, ratchet, bit].join(
          "／",
        );
        return { id: makeId(), name: parts, parts, partIds };
      })
      .filter(Boolean);
  }
  function testBook() {
    const state = blankBook();
    state.builds = exampleDeck();
    if (state.builds.length < 3) return state;
    state.selected = state.builds[0].id;
    // Separate practice data, never merged with the personal book.
    const names = ["旋轉勝負", "擊飛出場", "爆裂", "極限擊飛"];
    for (let i = 0; i < 24; i++) {
      const b = state.builds[i % 3];
      state.records.push({
        ...b,
        id: makeId(),
        at: Date.now() - i * 2700000,
        win: Math.floor(i / 3) < [6, 4, 3][i % 3],
        mode: "練習",
        opponent: ["鳳凰飛翼", "蒼龍神劍"][i % 2],
        finish: names[i % 4],
        memo: "試打範例",
      });
    }
    return state;
  }

  return { exampleDeck, testBook };
}
const validTime = (t) =>
  t == null || (Number.isSafeInteger(t) && t >= 0 && t <= 8640000000000000);
function readBook(source) {
  const fail = () => {
    throw Error("資料格式不符，已保留現有戰績。");
  };
  const txt = (v, max = 520) => typeof v === "string" && v.length <= max;
  const optText = (v) => v == null || txt(v);
  const ids = (v) =>
    v == null ||
    (Array.isArray(v) && v.length <= 10 && v.every((i) => txt(i, 140)));
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const entry = (r) =>
    object(r) && txt(r.id, 100) && r.id.length && validTime(r.at);
  const build = (b) =>
    entry(b) && txt(b.parts) && txt(b.name) && ids(b.partIds);
  const validFormat = (x) =>
    ["three", "five", "fiveOpen", "limited"].includes(x.format) &&
    int(x.target ?? 4, 0, 99) &&
    optText(x.rules);
  if (
    !object(source) ||
    !Array.isArray(source.builds) ||
    !Array.isArray(source.records)
  )
    fail();
  const book = { ...blankBook(), ...source };
  if (
    book.preferred != null &&
    (!object(book.preferred) ||
      !Object.entries(book.preferred).every(
        ([n, a]) =>
          /^(?:[1-9]|10)$/.test(n) &&
          Array.isArray(a) &&
          a.length === Number(n) &&
          a.every((id) => txt(id, 100)),
      ))
  )
    fail();
  const usable = (m, side, i) =>
    int(i, 0, m.size - 1) &&
    !!m[side][i] &&
    !m[side === "home" ? "banHome" : "banAway"].includes(i);
  for (const k of ["builds", "records", "events", "matches"]) {
    if (
      !Array.isArray(book[k]) ||
      !book[k].every(entry) ||
      new Set(book[k].map((x) => x.id)).size !== book[k].length
    )
      fail();
  }
  if (
    !book.builds.every(build) ||
    !book.records.every(
      (x) =>
        build(x) &&
        typeof x.win === "boolean" &&
        [x.memo, x.finish, x.opponent, x.mode].every(optText),
    )
  )
    fail();
  // v1 score-only results did not carry a roster. When roster metadata
  // exists it must agree with the named format, even for a pending match.
  const rosterFits = (d) =>
    int(d.size, 1, 10) &&
    int(d.bans, 0, d.size - 1) &&
    (d.format === "limited"
      ? !!d.rules?.trim()
      : d.format === "three"
        ? d.size === 3 && !d.bans
        : d.size === 5 && d.bans === (d.format === "five" ? 2 : 0));
  const validDefaults = (d) =>
    object(d) && validFormat(d) && int(d.target, 1, 99) && rosterFits(d);
  if (book.freeDefaults != null && !validDefaults(book.freeDefaults)) fail();
  for (const e of book.events) {
    const d = e.defaults;
    if (
      !txt(e.name) ||
      !validTime(e.endedAt) ||
      (d != null && !validDefaults(d))
    )
      fail();
  }
  if (
    book.draft != null &&
    (!object(book.draft) || book.matches.some((m) => m.id === book.draft.id))
  )
    fail();
  for (const m of [...book.matches, ...(book.draft ? [book.draft] : [])]) {
    if (
      !entry(m) ||
      !validFormat(m) ||
      !Array.isArray(m.rounds) ||
      ![m.matchRound, m.opponentName, m.eventId].every(optText)
    )
      fail();
    if (m.finalScore) {
      if ((m.size != null || m.bans != null) && !rosterFits(m)) fail();
      if (
        m === book.draft ||
        m.rounds.length ||
        !Array.isArray(m.finalScore) ||
        m.finalScore.length !== 2 ||
        !m.finalScore.every((x) => int(x, 0, 999)) ||
        m.finalScore[0] === m.finalScore[1] ||
        Math.max(...m.finalScore) < (m.target || 0)
      )
        fail();
      for (const key of ["home", "away", "banHome", "banAway"]) {
        if (m[key] != null && (!Array.isArray(m[key]) || m[key].length)) fail();
        m[key] = [];
      }
      m.outcome = m.finalScore[0] > m.finalScore[1] ? "勝" : "敗";
      continue;
    }
    if (
      !rosterFits(m) ||
      typeof m.ready !== "boolean" ||
      (!m.ready && m.bans === 0)
    )
      fail();
    if (
      m.lastPairs != null &&
      (!Array.isArray(m.lastPairs) ||
        m.lastPairs.length !== 2 ||
        !m.lastPairs.every((i) => int(i, -1, m.size - 1)))
    )
      fail();
    if (
      m.homePartIds != null &&
      (!Array.isArray(m.homePartIds) ||
        m.homePartIds.length !== m.size ||
        !m.homePartIds.every(ids))
    )
      fail();
    if (
      m.buildIds != null &&
      (!Array.isArray(m.buildIds) ||
        m.buildIds.length !== m.size ||
        !m.buildIds.every(optText))
    )
      fail();
    for (const key of ["lineup", "pendingBans", "pendingPair"])
      if (
        m[key] != null &&
        (!object(m[key]) ||
          Object.keys(m[key]).some((side) => !["home", "away"].includes(side)))
      )
        fail();
    for (const side of ["home", "away"]) {
      const deck = m[side],
        ban = m[side === "home" ? "banHome" : "banAway"];
      if (
        !Array.isArray(deck) ||
        deck.length !== m.size ||
        !deck.every(
          (x) => txt(x) && (side === "away" || x.trim().length > 0),
        ) ||
        !Array.isArray(ban) ||
        ban.length !== (m.ready ? m.bans : 0) ||
        !ban.every((x) => int(x, 0, m.size - 1)) ||
        new Set(ban).size !== ban.length
      )
        fail();
      const order = m.lineup?.[side];
      if (m.lineup && Object.hasOwn(m.lineup, side) && !object(order)) fail();
      if (
        order &&
        (!int(order.start, 0, 100000) ||
          !Array.isArray(order.slots) ||
          !order.slots.every((i) => int(i, 0, m.size - 1)))
      )
        fail();
      if (
        order != null &&
        (!object(order) ||
          order.start > m.rounds.length ||
          new Set(order.slots).size !== order.slots.length)
      )
        fail();
      const pending = m.pendingBans?.[side];
      if (
        pending != null &&
        (!Array.isArray(pending) ||
          pending.length > m.bans ||
          !pending.every((i) => int(i, 0, m.size - 1)) ||
          new Set(pending).size !== pending.length)
      )
        fail();
      const pair = m.pendingPair?.[side];
      if (
        pair != null &&
        !(side === "away" && pair === -1) &&
        !usable(m, side, pair)
      )
        fail();
    }
    const score = [0, 0];
    for (const r of m.rounds) {
      if (
        !m.ready ||
        !object(r) ||
        !usable(m, "home", r.home) ||
        !(r.away === -1 || usable(m, "away", r.away)) ||
        !["home", "away", "draw"].includes(r.side) ||
        !int(r.points, 0, 99) ||
        !optText(r.finish)
      )
        fail();
      if (r.replay != null && typeof r.replay !== "boolean") fail();
      const points = { spin: 1, over: 2, burst: 2, xtreme: 3, penalty: 1 };
      if (
        r.finish != null &&
        r.finish !== "manual" &&
        points[r.finish] !== r.points
      )
        fail();
      if (
        !!r.replay !== (r.finish === "penalty") ||
        (r.side === "draw" && r.finish)
      )
        fail();
      if (m.target && Math.max(...score) >= m.target) fail();
      if (r.side === "draw" ? r.points !== 0 : !r.points) fail();
      if (r.side !== "draw") score[r.side === "home" ? 0 : 1] += r.points;
    }
    if (m !== book.draft) {
      if (
        !m.ready ||
        score[0] === score[1] ||
        Math.max(...score) < (m.target || 0)
      )
        fail();
      m.outcome = score[0] > score[1] ? "勝" : "敗";
    }
  }
  if (!book.builds.some((b) => b.id === book.selected))
    book.selected = book.builds[0]?.id || "";
  if (!book.events.some((e) => e.id === book.selectedEvent))
    book.selectedEvent = "";
  return book;
}

// Keep a full-size account export inside the import limit. Whitespace
// in deeply nested, pretty-printed JSON used to inflate otherwise valid files.
function serializeBackup(state, trial) {
  return JSON.stringify({
    app: "BeyRotate",
    schema: 2,
    at: Date.now(),
    trial,
    state,
  });
}
function parseBackup(text) {
  const raw = JSON.parse(text, (key, value) => {
    if (["__proto__", "prototype", "constructor"].includes(key))
      throw Error("無法讀取此檔案。");
    return value;
  });
  if (raw?.app !== "BeyRotate" || raw?.schema !== 2 || raw?.trial !== false)
    throw Error("請選擇個人資料備份，無法匯入試打資料。");
  return readBook(raw.state);
}
export {
  blankBook,
  makeId,
  readBook,
  examplesFor,
  serializeBackup,
  parseBackup,
};
