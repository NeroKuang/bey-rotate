// node --test field-check.mjs (preview) or node --test scripts/field-check.mjs (account app).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const preview = fs.existsSync(path.join(__dirname, "dist", "catalog.js"));
const root = path.join(__dirname, preview ? "dist" : "../public/field-ui");
const input = (file) => fs.readFileSync(path.join(root, file + ".js"), "utf8");
function seedCatalog() {
  const data = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../src/lib/catalog/field-tw-data.json"),
      "utf8",
    ),
  );
  const rows = (type, abbr) =>
    abbr
      .split(" ")
      .map((code) => [
        type + "|" + code + "||",
        code,
        code + (code === "R" ? " Rush " : " ") + code,
      ]);
  const blade = ["SlWl", "KnMl", "WzRd", "DrSw", "PhWn", "SmSb"].map((code) => {
    const key = "blade|" + code + "||main";
    const sku = data.products[code];
    return [
      key,
      code,
      code +
        " " +
        data.names[key] +
        " " +
        sku +
        " " +
        sku.replace("-", "") +
        " " +
        code,
    ];
  });
  return {
    PARTS: {
      blade,
      ratchet: rows("ratchet", "9-60 5-60 3-60 1-60 7-60"),
      bit: rows("bit", "R B F T P LR RN"),
    },
    fieldProducts: data.products,
    productKeys: Object.fromEntries(blade.map((row) => [row[0], row[2]])),
    bladeNames: data.names,
  };
}
const via = (name) => import(pathToFileURL(path.join(root, name + ".js")).href);
const { blankBook, readBook, examplesFor, parseBackup, serializeBackup } =
  await via("book");
const { createEngine } = await via("engine");
const catalog = preview ? (await via("taiwan")).previewCatalog : seedCatalog();
function load() {
  const s = blankBook();
  const examples = examplesFor(catalog);
  s.builds = examples.exampleDeck();
  return { ...catalog, ...examples, readBook, s, ...createEngine(catalog, s) };
}
function create(c, format = "three", target = 4) {
  const rules = c.presetRules(format);
  const lineup = c.s.builds.slice(0, rules.size);
  const m = c.setupMatch(
    format,
    rules.size,
    rules.bans,
    target,
    "",
    lineup.map(c.summarize),
    lineup.map(() => ""),
  );
  m.homePartIds = lineup.map((b) => b.partIds.slice());
  m.buildIds = lineup.map((b) => b.id);
  c.ensureHomeOrder(m);
  return m;
}
function finish(c, m) {
  m.outcome = c.endMatch(m);
  c.s.matches.unshift(m);
  return c.readBook(JSON.parse(JSON.stringify(c.s)));
}
const plain = (x) => JSON.parse(JSON.stringify(x));
test("台灣品名、商品型號和簡碼皆可查詢，完整速記只接受目錄零件", () => {
  const c = load();
  assert.equal(c.partSuggestions("blade", "UX09")[0].value, "武士星劍");
  assert.equal(c.partSuggestions("blade", "UX-10")[0].value, "騎士圓甲");
  for (const word of ["銀狼 960B", "霜輝銀狼／9-60／B", "UX08 ９６０Ｂ"])
    assert.deepEqual(plain(c.completeSuggestions(word)[0].full), [
      "blade|SlWl||main",
      "ratchet|9-60||",
      "bit|B||",
    ]);
  assert.equal(c.completeSuggestions("銀狼 999ZZ").length, 0);
  assert.equal(c.configMatches("銀狼 960B").length, 1);
  assert.equal(c.configMatches("960B")[0].parts, "霜輝銀狼／9-60／B");
});
test("輸入 R、全型 R、R 軸、R軸心、Rush 時首選為 R", () => {
  const c = load();
  for (const q of ["R", "Ｒ", "R 軸", "R軸心", "Rush", "rush軸"])
    assert.equal(c.partSuggestions("bit", q)[0].id, "bit|R||");
});
test("3v3、5v5、5v5 Ban 2 與限制賽分別驗證，設定不回寫已存比賽", () => {
  const c = load();
  const m = create(c);
  assert.deepEqual(
    ["three", "fiveOpen", "five"].map((v) => {
      const d = c.presetRules(v);
      return [d.size, d.bans, d.target];
    }),
    [
      [3, 0, 4],
      [5, 0, 4],
      [5, 2, 4],
    ],
  );
  const d = c.normalizeSettings("limited", 7, 4, 1, "  禁用特定零件  ");
  assert.deepEqual(plain(d), {
    format: "limited",
    target: 7,
    size: 4,
    bans: 1,
    rules: "禁用特定零件",
  });
  assert.equal(m.target, 4);
  assert.equal(m.size, 3);
  for (const bad of [
    [7, 3, 3, "限制"],
    [4, 4, 1, " "],
    [0, 4, 1, "限制"],
    [100, 4, 1, "限制"],
  ])
    assert.throws(() => c.normalizeSettings("limited", ...bad));
});
for (const [finishCode, value] of [
  ["spin", 1],
  ["over", 2],
  ["burst", 2],
  ["xtreme", 3],
]) {
  test("勝敗兩側得分 " + finishCode + " +" + value, () => {
    const c = load(),
      m = create(c);
    c.addFinish(m, 0, -1, "home", finishCode);
    c.addFinish(m, 1, -1, "away", finishCode);
    assert.deepEqual(plain(c.scoreMatch(m)), [value, value]);
    assert.throws(() => c.endMatch(m));
  });
}
test("先到目標，保留超過目標的末局分數並擋下多記", () => {
  const c = load(),
    m = create(c);
  c.addFinish(m, 0, -1, "home", "xtreme");
  c.addFinish(m, 1, -1, "home", "burst");
  assert.equal(c.endMatch(m), "勝");
  assert.throws(() => c.addFinish(m, 2, -1, "away", "spin"));
  assert.deepEqual(plain(c.scoreMatch(m)), [5, 0]);
  c.undoBout(m);
  assert.equal(c.nextPick(m, "home"), 1);
  assert.deepEqual(plain(c.scoreMatch(m)), [3, 0]);
});
test("臨時換顆後平手與裁判判罰維持該顆，撤銷可回到換顆後的位置", () => {
  const c = load(),
    m = create(c);
  m.pendingPair = { home: 2, away: -1 };
  assert.equal(c.nextPick(m, "home"), 2);
  c.addBout(m, 2, -1, "draw", 0);
  assert.equal(c.nextPick(m, "home"), 2);
  c.addBout(m, 2, -1, "away", 1, "penalty", true);
  assert.equal(c.nextPick(m, "home"), 2);
  c.addFinish(m, 2, -1, "home", "spin");
  assert.equal(c.nextPick(m, "home"), 0);
  c.undoBout(m);
  assert.equal(c.nextPick(m, "home"), 2);
  c.addFinish(m, 2, -1, "home", "spin");
  c.addFinish(m, 0, -1, "home", "xtreme");
  const saved = finish(c, m);
  const stats = [...c.collectResults(saved, "", 0).values()].flatMap(
    (g) => g.rows,
  );
  assert.equal(stats.length, 2);
  assert.equal(
    stats.every((row) => row.win),
    true,
  );
  assert.deepEqual(plain(c.scoreMatch(m)), [4, 1]);
});
test("5v5 Ban 2 不允許重複、越界、少選或禁用顆登場，足額才開打", () => {
  const c = load(),
    m = create(c, "five", 15);
  assert.throws(() => c.addFinish(m, 1, -1, "home", "spin"));
  for (const ban of [[0], [1, 1], [0, 5], [-1, 1], [0, 1, 2]])
    assert.throws(() => c.setBans(m, ban, [3, 4]));
  c.setBans(m, [0, 2], [3, 4]);
  assert.throws(() => c.setBans(m, [1, 3], [0, 4]));
  assert.throws(() => c.addFinish(m, 0, -1, "home", "spin"));
  m.away[4] = "對手";
  assert.throws(() => c.addFinish(m, 1, 4, "home", "spin"));
  for (const i of [1, 3, 4, 1, 3, 4]) {
    assert.equal(c.nextPick(m, "home"), i);
    c.addFinish(m, i, -1, "home", "spin");
  }
});

test("暫停重開可回到相同比分、輪次和本局配置，沿用陣容不複製對手或 Ban", () => {
  const c = load(),
    m = create(c, "five");
  m.opponentName = "測試";
  m.matchRound = "第二輪";
  m.pendingBans = { home: [0] };
  assert.deepEqual(
    plain(c.readBook({ ...c.s, draft: m }).draft.pendingBans.home),
    [0],
  );
  delete m.pendingBans;
  c.setBans(m, [0, 3], [4, 1]);
  c.addFinish(m, 1, -1, "home", "over");
  const resumed = c.readBook(plain({ ...c.s, draft: m })).draft;
  assert.equal(c.nextPick(resumed, "home"), 2);
  assert.deepEqual(plain(c.scoreMatch(resumed)), [2, 0]);
  c.addFinish(resumed, 2, -1, "home", "burst");
  finish(c, resumed);
  const members = c.sourceDeck(resumed);
  assert.deepEqual(plain(members.map((b) => b.id)), plain(m.buildIds));
  const next = c.setupMatch(
    "five",
    5,
    2,
    4,
    "",
    members.map(c.summarize),
    Array(5).fill(""),
  );
  assert.deepEqual(plain(next.banHome), []);
  assert.deepEqual(plain(next.banAway), []);
  assert.equal(next.opponentName, undefined);
  assert.equal(next.matchRound, undefined);
  assert.equal(next.ready, false);
});
test("修改、刪除與重新建立相同零件時，已記的配置快照不漂移", () => {
  const c = load(),
    m = create(c);
  const first = c.s.builds[0],
    snapshot = c.summarize(first);
  c.addFinish(m, 0, -1, "home", "xtreme");
  c.addFinish(m, 1, -1, "home", "spin");
  finish(c, m);
  c.s.builds.shift();
  assert.equal(c.sourceDeck(m).length, 0);
  const get = () => c.collectResults(c.s, "", 0).get(c.exact(first));
  assert.equal(get().current, false);
  assert.equal(c.percent(get()), "100%");
  c.s.builds.push({
    ...first,
    id: "readded",
    name: "舊名",
    partIds: first.partIds.slice().reverse(),
  });
  assert.equal(get().current, true);
  assert.equal(get().rows.length, 1);
  assert.equal(c.slotLabel(m, "home", 0), snapshot);
  const alt = {
    ...first,
    partIds: ["blade|SlWl|CX|main", ...first.partIds.slice(1)],
  };
  assert.notEqual(c.exact(alt), c.exact(first));
  c.s.matches = [];
  assert.equal(c.percent(get()), "—");
});
test("快補只計整場，舊版範例、進行中、平手和判罰不會灌入配置勝率", () => {
  const c = load(),
    s = c.s;
  s.matches.push(
    c.makeFinalScore("limited", 7, 7, 3, null, "", "", "主辦規則"),
  );
  s.records.push({ ...s.builds[0], id: "example", win: true });
  s.draft = create(c);
  c.addFinish(s.draft, 0, -1, "home", "spin");
  assert.equal(
    [...c.collectResults(c.readBook(plain(s)), "", 0).values()].every(
      (g) => g.rate === -1,
    ),
    true,
  );
  for (const pair of [
    [3, 3],
    [1, 2],
    [-1, 4],
    [2.5, 4],
  ])
    assert.throws(() => c.makeFinalScore("three", 4, ...pair));
});
test("依賽事、來源及日期選樣；修正比分方向會即時重算勝敗", () => {
  const c = load(),
    s = c.s,
    m = create(c, "three", 1),
    b = s.builds[0];
  m.eventId = "e";
  m.at = 100;
  c.addFinish(m, 0, -1, "home", "spin");
  s.records.push({ ...b, id: "r", at: 60, win: false });
  finish(c, m);
  const g = (scope = "", at = 0) =>
    c.collectResults(s, scope, at).get(c.exact(b));
  assert.equal(c.percent(g()), "50%");
  assert.equal(c.percent(g("event:e")), "100%");
  assert.equal(c.percent(g("single")), "0%");
  assert.equal(c.percent(g("match")), "100%");
  assert.equal(c.percent(g("", 80)), "100%");
  assert.equal(c.percent(g("event:other")), "—");
  m.rounds[0].side = "away";
  assert.equal(c.percent(g()), "0%");
});
test("缺少零件 ID 的舊記錄不擅自與新配置合併，顯示舊名不會修改來源", () => {
  const c = load(),
    r = { id: "old", parts: "銀狼／9-60／B", name: "銀狼練習組" };
  assert.equal(c.summarize(r), "霜輝銀狼／9-60／B");
  assert.equal(r.parts, "銀狼／9-60／B");
  assert.notEqual(c.exact(r), c.exact(c.s.builds[0]));
  assert.equal(c.singleFinishLabel("旋轉勝負"), "迴轉");
  const old = c.readBook({ builds: [r], records: [], selected: "lost" });
  assert.equal(old.selected, "old");
  assert.equal(old.matches.length, 0);
});
test("匯入前驗證資料結構、設定、重複 ID、順位、局分與賽果", () => {
  const c = load(),
    m = create(c);
  c.addFinish(m, 0, -1, "home", "xtreme");
  c.addFinish(m, 1, -1, "home", "spin");
  const book = finish(c, m);
  for (const mutate of [
    (b) => b.builds.push(b.builds[0]),
    (b) => (b.records = [{ ...b.builds[0], win: "false" }]),
    (b) =>
      (b.events = [
        {
          id: "e",
          name: "測試",
          defaults: { size: 1, bans: 2, format: "limited" },
        },
      ]),
    (b) => (b.preferred = { 3: "abc" }),
    (b) => (b.matches[0].pendingPair = { home: 18 }),
    (b) => (b.matches[0].lineup.home.slots = [1, 1]),
    (b) => (b.matches[0].rounds[0].home = 4),
    (b) => (b.matches[0].rounds[1].points = 5),
    (b) => (b.matches[0].rounds[1].finish = "penalty"),
    (b) => (b.matches[0].rounds[1].replay = true),
    (b) => b.matches[0].rounds.push(b.matches[0].rounds[0]),
    (b) => (b.matches[0].finalScore = [4, 1]),
    (b) => (b.matches[0].banHome = [0]),
    (b) => (b.draft = b.matches[0]),
  ]) {
    const bad = plain(book);
    mutate(bad);
    assert.throws(() => c.readBook(bad), /資料格式/);
  }
  const altered = plain(book);
  altered.matches[0].outcome = "敗";
  assert.equal(c.readBook(altered).matches[0].outcome, "勝");
});
test("五套試打資料可還原，24 筆示範中的三套各有獨立勝率", () => {
  const c = load(),
    s = c.readBook(plain(c.testBook()));
  assert.equal(s.builds.length, 5);
  assert.equal(s.records.length, 24);
  const series = [...c.collectResults(s, "", 0).values()].map(c.percent);
  assert.deepEqual(series, ["75%", "50%", "38%", "—", "—"]);
});

if (preview) {
  function loadBrowser(memory = new Map(), mode = "") {
    const session = new Map(),
      dom = {};
    const mapApi = (store) => ({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    });
    const element = (selector) =>
      (dom[selector] ??= {
        hidden: true,
        append() {},
        replaceChildren() {},
        close() {},
      });
    const c = vm.createContext({
      document: {
        getElementById: element,
        querySelector: element,
        querySelectorAll: () => [],
        createTextNode: String,
        createElement: element,
      },
      window: { addEventListener() {} },
      location: { search: mode, reload() {} },
      URLSearchParams,
      localStorage: mapApi(memory),
      sessionStorage: mapApi(session),
    });
    // Each browser tab gets its own memory and shares only the given localStorage.
    Object.assign(c, {
      blankBook,
      readBook,
      examplesFor,
      previewCatalog: catalog,
    });
    const adapter = input("storage")
      .replace(/^import [^;]*;/gm, "")
      .replace(/^export \{[^;]*;/gm, "");
    vm.runInContext(adapter, c);
    return { c, session, dom, exec: (code) => vm.runInContext(code, c) };
  }
  const key = "beyrotate-field-v2";
  test("舊測試站內容原封保留，第一次寫入另存個人戰績", () => {
    const old = "beyrotate-demo-v1",
      copy = JSON.stringify({
        builds: [],
        records: [{ id: "example", parts: "例", name: "例", win: true }],
        selected: "",
      });
    const mem = new Map([[old, copy]]),
      h = loadBrowser(mem);
    assert.equal(h.exec("s.records.length"), 0);
    assert.equal(mem.has(key), false);
    assert.ok(h.c.persist());
    assert.equal(mem.get(old), copy);
    assert.ok(mem.has(key));
  });
  test("試打僅寫分頁暫存，個人紀錄完全不動", () => {
    const mem = new Map([[key, "personal"]]),
      h = loadBrowser(mem, "?mode=trial");
    assert.equal(h.exec("s.records.length"), 24);
    assert.ok(h.c.persist());
    assert.equal(h.session.size, 1);
    assert.equal(mem.get(key), "personal");
  });
  test("跨分頁衝突會擋住覆寫；儲存空間不足時提示保留資料", () => {
    const mem = new Map(),
      a = loadBrowser(mem),
      b = loadBrowser(mem);
    assert.ok(a.c.persist());
    const saved = mem.get(key);
    b.c.checkRevision();
    assert.equal(b.dom.main.inert, true);
    assert.equal(b.c.persist(), false);
    assert.equal(mem.get(key), saved);
    a.c.localStorage.setItem = () => {
      throw new Error("quota");
    };
    a.exec("s.builds=exampleDeck()");
    assert.equal(a.c.persist(), false);
    assert.equal(a.exec("dirty"), true);
    assert.equal(mem.get(key), saved);
  });
  test("還原前保留本機復原點，版本衝突時拒絕匯入", () => {
    const mem = new Map(),
      h = loadBrowser(mem);
    h.exec("s.builds=exampleDeck(3);persist();replaceBook(blankBook())");
    assert.equal(JSON.parse(mem.get(key)).builds.length, 0);
    assert.equal(h.c.recoverState().builds.length, 3);
    mem.set(key, "other");
    assert.throws(() => h.exec("replaceBook(blankBook())"), /其他分頁/);
    assert.equal(mem.get(key), "other");
  });
  test("損壞資料不會被預設空白資料覆寫", () => {
    const mem = new Map([[key, "{"]]),
      h = loadBrowser(mem);
    assert.equal(h.exec("broken"), true);
    assert.equal(h.c.persist(), false);
    assert.equal(mem.get(key), "{");
    assert.equal(h.dom.main.inert, true);
  });
}

test("兩款一體型戰刃與 Op、Tr 自動省略固鎖，不接受組合衝突", () => {
  const c = load();
  for (const id of ["GlVl", "BsVl"]) {
    assert.equal(
      c.assemblyType("blade|" + id + "||main", "bit|DB||"),
      "integrated",
    );
    for (const suffix of ["Op", "Tr"]) {
      assert.equal(
        c.assemblyType("blade|" + id + "||main", "bit|" + suffix + "||"),
        "incompatible",
      );
      assert.equal(
        c.assemblyType("blade|SlWl||main", "bit|" + suffix + "||"),
        "integrated",
      );
    }
  }
  if (preview) {
    assert.equal(
      c.completeSuggestions("野牛豪勇 DB")[0].full[1],
      "ratchet|integrated||",
    );
    assert.equal(c.completeSuggestions("UX-20 960B").length, 0);
    assert.equal(c.completeSuggestions("UX-20 Op").length, 0);
    assert.equal(
      c.completeSuggestions("蒼龍神劍 Tr")[0].full[1],
      "ratchet|integrated||",
    );
  }
});
test("結案清除選單游標，移除過往一局仍能開啟舊記錄", () => {
  const c = load(),
    m = create(c, "three", 2);
  c.addFinish(m, 0, -1, "away", "spin");
  c.startOrder(m, "home");
  c.addFinish(m, 1, -1, "home", "over");
  c.finalizeLineup(m);
  m.rounds.shift();
  const book = finish(c, m);
  assert.deepEqual(plain(c.scoreMatch(book.matches[0])), [2, 0]);
  assert.equal(book.matches[0].lineup, undefined);
});
test("自由對戰可記住賽制與目標，不接受不合法的 Ban 數和自由填寫的賽制", () => {
  const c = load();
  c.s.freeDefaults = c.normalizeSettings("five", 6, 5, 2, "");
  assert.deepEqual(plain(c.readBook(plain(c.s)).freeDefaults), {
    size: 5,
    bans: 2,
    rules: "",
    target: 6,
    format: "five",
  });
  c.s.freeDefaults.bans = 3;
  assert.throws(() => c.readBook(plain(c.s)));
  assert.throws(() => c.normalizeSettings("constructor", 4, 3, 0, ""));
});
if (preview) {
  test("每個台灣品名對應有效目錄識別碼；同商品有多顆時完整保留選項", () => {
    const c = load(),
      missing = Object.keys(c.bladeNames).filter((k) => !c.partIndex.has(k));
    assert.equal(missing.length, 0);
    assert.deepEqual(
      plain(c.partSuggestions("blade", "BXG-07").map((x) => x.value)).sort(),
      ["雷霆天龍（連打型）", "雷霆天龍（強擊型）"].sort(),
    );
    assert.equal(c.partSuggestions("blade", "UX-10").length, 2);
    for (const [term, label] of [
      ["鐵甲奇俠", "鋼鐵人"],
      ["銀牙烈虎", "銀牙烈虎S"],
      ["BXA-03", "美國隊長"],
    ]) {
      assert.ok(
        c.partSuggestions("blade", term).some((x) => x.value === label),
      );
    }
  });
  test("標準 CX 與金屬 CX 速記依槽位還原，商品代碼不冒充完整配置", () => {
    const c = load();
    assert.equal(c.completeSuggestions("CX-19")[0].full.length, 4);
    assert.deepEqual(plain(c.completeSuggestions("CX-19 550GN")[0].full), [
      "blade|Cc|CX|chip",
      "blade|Tr|CX|metal",
      "blade|T|CX|over",
      "blade|Q|CX|assist",
      "ratchet|5-50||",
      "bit|GN||",
    ]);
    for (const [term, code, body, assist] of [
      ["海怪扭擺", "Kr", "Wr", "S"],
      ["雄鹿戰角", "Bc", "An", "B"],
      ["黃蜂要塞", "Hr", "Ft", "R"],
    ]) {
      const full = c.completeSuggestions(term)[0].full;
      assert.deepEqual(plain(full), [
        "blade|" + code + "|CX|chip",
        "blade|" + body + "|CX|main",
        "blade|" + assist + "|CX|assist",
      ]);
    }
  });
}

test("對戰含有錯誤賽制、空白順位或不合法的輪替時不接受備份", () => {
  const c = load(),
    m = create(c);
  c.s.draft = m;
  for (const mutation of [
    (x) => (x.format = "fiveOpen"),
    (x) => (x.ready = false),
    (x) => (x.home[1] = "  "),
    (x) => (x.lineup.home = null),
    (x) => (x.lineup.notASide = {}),
    (x) => (x.pendingPair = { player: 1 }),
  ]) {
    const bad = plain(c.s);
    mutation(bad.draft);
    assert.throws(() => parseBackup(serializeBackup(bad, false)), /資料格式/);
  }
  const quick = c.makeFinalScore("three", 4, 4, 2, null, "", "", "");
  const legacy = { ...blankBook(), matches: [quick] };
  assert.equal(parseBackup(serializeBackup(legacy, false)).matches.length, 1);
  quick.size = 5;
  quick.bans = 2;
  assert.throws(() => parseBackup(serializeBackup(legacy, false)), /資料格式/);
});
test("備份只匯入個人資料，試打、格式錯誤及保留鍵均拒絕", () => {
  const c = load();
  c.s.draft = create(c);
  c.s.selected = c.s.builds[1].id;
  const saved = serializeBackup(c.s, false);
  assert.deepEqual(parseBackup(saved), plain(c.s));
  assert.throws(() => parseBackup(serializeBackup(c.s, true)), /試打/);
  assert.throws(
    () => parseBackup(saved.replace('"schema":2', '"schema":3')),
    /個人資料/,
  );
  assert.throws(
    () => parseBackup(saved.replace('"schema":2', '"schema":2,"prototype":{}')),
    /此檔案/,
  );
  assert.throws(() => parseBackup("配置,戰績"), SyntaxError);
});
test("接近帳號容量上限的備份可原樣匯回", () => {
  const c = load(),
    parts = c.s.builds[0];
  const sample = {
    ...parts,
    win: true,
    at: 1700000000,
    memo: "銀".repeat(240),
    id: "r000000",
  };
  const size = Buffer.byteLength(JSON.stringify(sample)) + 1;
  const count = Math.floor((8 * 1024 * 1024 - 32000) / size);
  c.s.records = Array.from({ length: count }, (_, i) => ({
    ...sample,
    id: "r" + String(i).padStart(6, "0"),
  }));
  const backup = serializeBackup(c.s, false);
  assert.ok(Buffer.byteLength(backup) > 7.9 * 1024 * 1024);
  assert.ok(Buffer.byteLength(backup) < 8 * 1024 * 1024);
  const restored = parseBackup(backup);
  assert.equal(restored.records.length, count);
  assert.deepEqual(restored.records.at(-1), c.s.records.at(-1));
});

const { findPhoto, photoTile } = await via("photos");
test("五套建議配置及 CX-19 的六張圖與圖鑑原檔完全一致", async () => {
  const { createHash } = await import("node:crypto");
  const original = new Map([
    ["blade|WzRd||main", "af214d27f9fe21b87b699f03d27b95cc019628db"],
    ["blade|SlWl||main", "1fb71070b7fb6482544b29b6c3cf231b138db3e1"],
    ["blade|DrSw||main", "9a225d5c7bea91387a04b64fb5e20a485e2afb47"],
    ["blade|KnMl||main", "7f6db8ac3d644db1b68be87a0ec12ccdafba4db9"],
    ["blade|PhWn||main", "8e92b3e8c37c2f104c92bb08de55c491ac9fabdf"],
    ["blade|Tr|CX|metal", "576c7364747cf3c315fc14a30c132f1638b5ec1e"],
  ]);
  const c = load();
  const keys = c.s.builds.map(c.exact);
  keys.push(
    c.configKey([
      "blade|Cc|CX|chip",
      "blade|Tr|CX|metal",
      "blade|T|CX|over",
      "blade|Q|CX|assist",
      "ratchet|5-50||",
      "bit|GN||",
    ]),
  );
  assert.equal(keys.length, 6);
  for (const key of keys) {
    const photo = findPhoto(key);
    assert.ok(photo);
    assert.ok(original.has(photo.id));
    assert.equal(new URL(photo.official).hostname, "beyblade.takaratomy.co.jp");
    const data = fs.readFileSync(fileURLToPath(photo.url));
    assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    const sha = createHash("sha1")
      .update("blob " + data.length + "\0")
      .update(data)
      .digest("hex");
    assert.equal(sha, original.get(photo.id));
    original.delete(photo.id);
  }
  assert.equal(original.size, 0);
});
test("不同 CX 槽位的同一縮寫分開顯示，舊文字、無效或多戰刃配置顯示 BR", () => {
  const byId = (...ids) => findPhoto(JSON.stringify(ids));
  const cx = byId("blade|Bl|CX|main", "blade|Dr|CX|chip");
  const metal = byId("blade|Bl|CX|metal", "blade|Dr|CX|chip");
  assert.equal(cx.label, "主要戰刃");
  assert.equal(metal.label, "金屬戰刃");
  assert.equal(
    cx.source,
    "https://go-shoot.github.io/x/img/blade/CX/main/Bl.png",
  );
  assert.equal(
    metal.source,
    "https://go-shoot.github.io/x/img/blade/CX/metal/Bl.png",
  );
  assert.equal(cx.official, null);
  for (const key of [
    "",
    null,
    "SlWl",
    "{}",
    '["legacy","blade|SlWl||main"]',
    "[3]",
    '["blade|KnMl||main","blade|SlWl||main"]',
    '["blade|SlWl|CX|assist"]',
    '["blade|../relative||main"]',
    '["blade|Unknown||main"]',
    '["blade|Tr|CX|over"]',
    '["bit|Tr||"]',
  ]) {
    assert.equal(findPhoto(key), null);
  }
});
test("圖片請求失敗會撤下圖片，保留 BR 圖標且不產生無效按鈕", () => {
  const created = [];
  const previous = globalThis.document;
  try {
    globalThis.document = {
      createElement(type) {
        const element = {
          type,
          children: [],
          setAttribute(k, v) {
            this[k] = v;
          },
          append(value) {
            this.children.push(value);
          },
          remove() {
            this.removed = true;
          },
        };
        created.push(element);
        return element;
      },
    };
    const tile = photoTile(findPhoto('["blade|SmSb||main"]'), {
      show: () => assert.fail("tap unavailable"),
    });
    const img = tile.children[0];
    assert.equal(img.referrerPolicy, "no-referrer");
    assert.equal(img.src, "https://go-shoot.github.io/x/img/blade/SmSb.png");
    img.onerror();
    assert.equal(img.removed, true);
    assert.equal(tile["aria-hidden"], "true");
    assert.equal(tile.className, "emblem");
    assert.equal(created.length, 2);
    assert.deepEqual(photoTile(null).children, []);
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
if (preview)
  test("按目錄四欄識別出 116 個鋼鐵戰刃與 24 個 CX 主要、金屬戰刃，無重複圖檔", () => {
    const sources = new Set();
    for (const [slot, count] of [
      ["blade", 116],
      ["main", 16],
      ["metal", 8],
    ]) {
      const entries = catalog.PARTS[slot];
      assert.equal(entries.length, count);
      for (const [id] of entries) {
        const photo = findPhoto(JSON.stringify([id]));
        assert.equal(photo.id, id);
        assert.match(
          photo.source,
          /^https:\/\/go-shoot\.github\.io\/x\/img\/blade\/(?:CX\/(main|metal)\/)?[a-zA-Z0-9_]+\.png$/,
        );
        sources.add(photo.source);
      }
    }
    assert.equal(sources.size, 140);
  });

test("封面以本局快照為準，配合 Ban、換顆、平手、撤銷及達標後待儲存", async () => {
  const { coverKey } = await via("photos");
  const c = load(),
    m = create(c, "five");
  const blade = () => findPhoto(coverKey(m, c.s.builds[0], c))?.code;
  assert.equal(findPhoto(coverKey(null, c.s.builds[0], c)).code, "SlWl");
  assert.equal(blade(), undefined);
  c.setBans(m, [0, 2], [2, 3]);
  assert.equal(blade(), "KnMl");
  c.s.builds = [];
  assert.equal(blade(), "KnMl");
  c.addFinish(m, 1, -1, "home", "over");
  assert.equal(blade(), "DrSw");
  m.pendingPair = { home: 4, away: -1 };
  assert.equal(blade(), "PhWn");
  c.addBout(m, 4, -1, "draw", 0);
  assert.equal(blade(), "PhWn");
  c.addFinish(m, 4, -1, "home", "burst");
  assert.equal(blade(), "PhWn");
  c.undoBout(m);
  assert.equal(blade(), "PhWn");
  delete m.homePartIds;
  assert.equal(blade(), undefined);
});
