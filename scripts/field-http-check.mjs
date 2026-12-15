// Run from the repository root after a standalone build, using PostgreSQL's
// local initdb and pg_ctl. No existing DB, app server or credentials are used.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { once } from "node:events";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createEngine } from "../public/field-ui/engine.js";
import { blankBook, readBook, examplesFor } from "../public/field-ui/book.js";

async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  const closed = once(socket, "close");
  socket.close();
  await closed;
  return port;
}

async function seed(databaseUrl, password) {
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const data = JSON.parse(
      fs.readFileSync("src/lib/catalog/field-tw-data.json", "utf8"),
    );
    const labels = { ...data.names };
    labels["blade|SlWl||main"] = "白銀\\戰狼 霜輝\\銀狼";
    for (const code of Object.keys(data.products)) {
      const fields = code.split(".");
      if (fields.length === 1) continue;
      labels["blade|" + fields.at(-1) + "|CX|assist"] = fields.at(-1);
      if (fields.length === 4)
        labels["blade|" + fields[2] + "|CX|over"] = fields[2];
    }
    for (const r of ["1-60", "3-60", "3-70", "5-50", "5-60", "7-60", "9-60"])
      labels["ratchet|" + r + "||"] = r;
    for (const bit of [
      "B",
      "DB",
      "F",
      "GN",
      "O",
      "P",
      "R",
      "RA",
      "T",
      "Op",
      "Tr",
    ])
      labels["bit|" + bit + "||"] = bit;
    await db.catalogPart.createMany({
      data: Object.entries(labels).map(([id, nameZh]) => {
        const [partType, abbr, line, partGroup] = id.split("|");
        return {
          partType,
          abbr,
          line,
          partGroup,
          nameZh,
          displayLabel: nameZh,
          searchText: abbr + " " + nameZh,
          seriesScope:
            partType === "blade" ? (line === "CX" ? "cx" : "bx_ux") : "all",
        };
      }),
    });
    const [first] = await Promise.all(
      ["a", "b"].map(async (nick) =>
        db.user.create({
          data: {
            email: nick + "@qa.invalid",
            emailVerified: new Date(),
            passwordHash: await bcrypt.hash(password, 4),
          },
        }),
      ),
    );
    const builds = ["SlWl", "KnMl", "WzRd", "CbDg", "DrSw"].map(
      (code, index) => {
        const id = "blade|" + code + "||main",
          name = labels[id],
          r = ["9-60", "5-60", "3-60", "1-60", "7-60"][index],
          bit = ["B", "R", "F", "P", "T"][index];
        return {
          id: "qa" + index,
          name,
          parts: [name, r, bit].join("／"),
          partIds: [id, "ratchet|" + r + "||", "bit|" + bit + "||"],
        };
      },
    );
    const records = Array.from({ length: 36 }, (_, i) => ({
      ...builds[i % 3],
      id: "x" + i,
      win: Math.floor(i / 3) < [9, 6, 4][i % 3],
      at: Date.now() - i * 86400000,
      mode: "練習",
      opponent: i % 2 ? "蒼龍神劍 3-60 F" : "騎士圓甲 5-60 R",
      finish: ["旋轉勝負", "極限擊飛", "爆裂"][Math.floor(i / 3) % 3],
    }));
    await db.fieldBook.create({
      data: {
        userId: first.id,
        version: 1,
        state: { builds, selected: "qa0", records },
      },
    });
  } finally {
    await db.$disconnect();
  }
}

async function isolated() {
  assert.ok(
    fs.existsSync(".next/standalone/server.js"),
    "Run npm run build first",
  );
  const pg =
    process.env.PG_BINDIR ||
    execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();
  const temp = fs.mkdtempSync(path.join(tmpdir(), "beyrotate-field-"));
  const dbdir = path.join(temp, "db"),
    app = path.join(temp, "app");
  const secret = () => randomBytes(24).toString("hex");
  let postgres = false,
    web;
  const pgCtl = (...args) =>
    execFileSync(path.join(pg, "pg_ctl"), ["-D", dbdir, "-w", ...args], {
      stdio: "pipe",
    });
  try {
    const pw = secret(),
      pwfile = path.join(temp, "password");
    fs.writeFileSync(pwfile, pw + "\n", { mode: 0o600 });
    execFileSync(path.join(pg, "initdb"), [
      "-D",
      dbdir,
      "-U",
      "field",
      "-A",
      "scram-sha-256",
      "--pwfile=" + pwfile,
      "--locale=C",
      "-E",
      "UTF8",
    ]);
    const dbPort = await freePort();
    pgCtl(
      "-l",
      path.join(temp, "postgres.log"),
      "-o",
      "-h 127.0.0.1 -p " + dbPort + " -c unix_socket_directories=''",
      "start",
    );
    postgres = true;
    const port = await freePort(),
      base = "http://127.0.0.1:" + port,
      password = secret();
    const databaseUrl =
      "postgresql://field:" + pw + "@127.0.0.1:" + dbPort + "/postgres";
    const env = {
      PATH: process.env.PATH,
      HOME: temp,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      CHECKPOINT_DISABLE: "1",
      PRISMA_HIDE_UPDATE_MESSAGE: "1",
      PRISMA_GENERATE_SKIP_AUTOINSTALL: "1",
      DATABASE_URL: databaseUrl,
      NEXTAUTH_URL: base,
      NEXTAUTH_SECRET: secret(),
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
    };
    execFileSync(
      "node_modules/.bin/prisma",
      ["db", "push", "--skip-generate"],
      { env },
    );
    await seed(databaseUrl, password);
    // Mirror the Dockerfile's static files without modifying the build.
    const copy = {
      recursive: true,
      filter: (file) => !path.basename(file).startsWith(".env"),
    };
    fs.cpSync(".next/standalone", app, copy);
    fs.cpSync("public", path.join(app, "public"), copy);
    fs.cpSync(".next/static", path.join(app, ".next/static"), copy);
    web = spawn(process.execPath, ["server.js"], {
      cwd: app,
      env,
      stdio: "inherit",
    });
    for (let i = 0; i < 100; i++) {
      if (web.exitCode !== null) throw Error("Local standalone server exited");
      try {
        const response = await fetch(base + "/field-score", {
          redirect: "manual",
          signal: AbortSignal.timeout(1000),
        });
        if (response.status === 307) break;
      } catch {
        /* Server is compiling its first route. */
      }
      if (i === 99) throw Error("Local app not ready");
      await delay(100);
    }
    await checks(base, password);
  } finally {
    if (web?.pid && web.exitCode === null && web.signalCode === null) {
      const done = once(web, "exit");
      web.kill("SIGTERM");
      await done;
    }
    if (postgres) pgCtl("-m", "fast", "stop");
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
await isolated();
async function checks(base, password) {
  let count = 0;
  const checked = (what) => console.log("ok", ++count, what);
  function user() {
    const all = new Map();
    return async (route, options = {}) => {
      const headers = new Headers(options.headers);
      headers.set("cookie", [...all].map(([k, v]) => k + "=" + v).join("; "));
      const result = await fetch(base + route, {
        ...options,
        redirect: "manual",
        headers,
      });
      for (const row of result.headers.getSetCookie()) {
        const pair = row.split(";")[0],
          idx = pair.indexOf("=");
        all.set(pair.slice(0, idx), pair.slice(idx + 1));
      }
      return result;
    };
  }
  async function auth(label) {
    const client = user();
    const { csrfToken } = await (await client("/api/auth/csrf")).json();
    const response = await client("/api/auth/callback/credentials", {
      method: "POST",
      body: new URLSearchParams({
        csrfToken,
        callbackUrl: base + "/field-score",
        email: label + "@qa.invalid",
        password,
        json: "true",
      }),
    });
    assert.ok([200, 302].includes(response.status), String(response.status));
    const session = await (await client("/api/auth/session")).json();
    assert.equal(session.user?.email, label + "@qa.invalid");
    return client;
  }
  async function page(client, search = "") {
    const res = await client("/field-score" + search);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.match(
      res.headers.get("content-security-policy"),
      /script-src 'self'/,
    );
    const html = await res.text();
    assert.ok(!html.includes("__FIELD_DATA__"));
    const match = html.match(
      /<script[^>]+id="field-data"[^>]*>\s*([\s\S]*?)\s*<\/script>/,
    );
    assert.ok(match, "missing application data");
    const data = JSON.parse(match[1]);
    return { html, ...data };
  }
  async function put(
    client,
    body,
    resource = "/field-score",
    type = "application/json",
  ) {
    const res = await client(resource, {
      method: "PUT",
      headers: { "content-type": type },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    await res.text();
    return res.status;
  }
  const anon = user();
  const landing = await anon("/");
  assert.equal(landing.status, 200);
  const landingText = await landing.text();
  for (const needle of [
    'href="/field-score"',
    "場邊戰績",
    'href="/listings"',
    'href="/catalog"',
  ])
    assert.ok(landingText.includes(needle), needle);
  checked("首頁保留市集、產品目錄與場邊戰績入口");
  const go = await anon("/field-score");
  assert.match(go.headers.get("location") ?? "", /\/login\?from=field-score/);
  const login = await anon("/login?from=field-score");
  const text = await login.text();
  assert.match(text, /name="email"/);
  assert.match(text, /name="password"/);
  assert.match(text, /value="field-score"/);
  assert.equal(await put(anon, {}), 401);
  checked("未登入轉回既有登入表單，寫入一律 401");
  const a = await auth("a"),
    b = await auth("b");
  const A = await page(a),
    B = await page(b);
  assert.notEqual(A.account, B.account);
  assert.equal(A.book.version, 1);
  assert.equal(A.book.state.records.length, 36);
  assert.equal(B.book.version, 0);
  assert.equal(B.book.state.records.length, 0);
  checked("兩個已驗證、無商城資料的 NextAuth 測試帳號各自載入原有戰績");
  const files = [...A.html.matchAll(/(?:href|src)="(\/field-ui\/[^"]+)"/g)].map(
    (m) => m[1],
  );
  assert.ok(files.some((f) => f.startsWith("/field-ui/score.js")));
  const seen = new Set();
  async function visit(f) {
    const key = f.split("?")[0];
    if (seen.has(key)) return;
    seen.add(key);
    const asset = await a(f);
    assert.equal(asset.status, 200, f);
    const actual = Buffer.from(await asset.arrayBuffer());
    const expected = fs.readFileSync("public" + key);
    assert.ok(actual.equals(expected), key);
    if (!key.endsWith(".js")) return;
    assert.match(asset.headers.get("content-type"), /javascript/);
    for (const m of actual.toString().matchAll(/from\s+"\.\/([a-z]+\.js)"/g))
      await visit("/field-ui/" + m[1]);
  }
  for (const f of files) await visit(f);
  for (const code of ["SlWl", "KnMl", "WzRd", "DrSw", "PhWn", "Tr"]) {
    await visit("/field-ui/photos/" + code + ".png");
  }
  assert.ok(seen.has("/field-ui/photos.js"));
  assert.ok(seen.has("/field-ui/mark.svg"));
  assert.ok(
    A.html.includes('id="bladeDialog"') && A.html.includes('id="heroArt"'),
  );
  assert.ok(!A.html.includes("rotation.webp"));
  const policy = (await a("/field-score")).headers.get(
    "content-security-policy",
  );
  assert.ok(
    policy.includes(
      "img-src 'self' data: https://go-shoot.github.io/x/img/blade/;",
    ),
  );
  assert.ok(policy.includes("script-src 'self';"));
  assert.ok(
    seen.has("/field-ui/engine.js") &&
      seen.has("/field-ui/storage.js") &&
      seen.has("/field-ui/insights.js") &&
      seen.has("/field-ui/archive.js"),
  );
  assert.ok(!seen.has("/field-ui/catalog.js"));
  checked(
    "登入版完整載入 " + seen.size + " 份分支資源，並使用 Prisma 零件目錄",
  );
  const catalog = { ...A, PARTS: A.parts };
  const s = readBook(A.book.state),
    e = createEngine(catalog, s);
  assert.equal(e.summarize(s.builds[0]), "霜輝銀狼／9-60／B");
  assert.equal(e.partSuggestions("bit", "R軸")[0].value, "R");
  assert.equal(e.completeSuggestions("海怪扭擺 370O")[0].value, "海怪扭擺／S");
  assert.equal(e.completeSuggestions("CX-19 550GN")[0].full.length, 6);
  assert.equal(
    e.completeSuggestions("野牛豪勇 DB")[0].full[1],
    "ratchet|integrated||",
  );
  assert.equal(
    e.completeSuggestions("UX-09 960R")[0].label,
    "武士星劍／9-60／R",
  );
  assert.equal(
    Object.keys(A.bladeNames).filter((k) => !e.partIndex.has(k)).length,
    0,
  );
  assert.equal(examplesFor(catalog).exampleDeck().length, 5);
  checked("Prisma 資料上的繁中品名、R 軸、CX 快速填入及一體型零件");
  const getSummary = (state) =>
    [...e.collectResults(state, "", 0).values()].map((g) => [
      g.rows.length,
      g.wins,
    ]);
  assert.deepEqual(getSummary(s), [
    [12, 9],
    [12, 6],
    [12, 4],
    [0, 0],
    [0, 0],
  ]);
  checked("36 筆測試快記的配置勝率及未出戰狀態");
  const trial = await page(a, "?mode=trial");
  assert.equal(trial.book.state.records.length, 0);
  assert.equal(trial.demo, true);
  assert.equal(
    await put(
      a,
      { account: A.account, version: 1, state: blankBook() },
      "/field-score?mode=trial",
    ),
    403,
  );
  checked("試打不讀取個人紀錄，直接寫試打網址被拒絕");
  const deck = s.builds.slice(0, 5);
  const draft = e.setupMatch(
    "five",
    5,
    2,
    4,
    "",
    deck.map(e.summarize),
    Array(5).fill(""),
  );
  draft.homePartIds = deck.map((v) => v.partIds.slice());
  draft.buildIds = deck.map((v) => v.id);
  draft.opponentName = "QA </script> test";
  e.setBans(draft, [0, 2], [1, 3]);
  e.ensureHomeOrder(draft);
  e.addFinish(draft, 1, -1, "home", "over");
  e.addBout(draft, 3, -1, "draw", 0);
  s.draft = draft;
  const send = (version, state = s) => ({ account: A.account, version, state });
  assert.equal(await put(a, send(1)), 204);
  const mid = await page(a);
  assert.equal(mid.book.version, 2);
  assert.deepEqual(e.scoreMatch(mid.book.state.draft), [2, 0]);
  assert.equal(e.nextPick(mid.book.state.draft, "home"), 3);
  assert.ok(!mid.html.includes("QA </script> test"));
  checked("進行中的 Ban、平手與比分回存，讀回時還在第 4 順位");
  assert.equal(await put(b, send(2)), 403);
  assert.equal(await put(a, send(1)), 409);
  assert.equal((await page(b)).book.state.records.length, 0);
  checked("跨帳號 403、舊版本 409，第二個帳號仍空白");

  let invalid = structuredClone(s);
  invalid.draft.rounds[0].points = 3;
  assert.equal(await put(a, send(2, invalid)), 400);
  invalid = structuredClone(s);
  invalid.draft.rounds[0].home = 0;
  assert.equal(await put(a, send(2, invalid)), 400);
  assert.equal(
    await put(a, send(2, { builds: [], records: [], matches: "bad" })),
    400,
  );
  assert.equal(await put(a, send(2), "/field-score", "text/html"), 415);
  assert.equal(await put(a, "{"), 400);
  assert.equal(
    await put(
      a,
      send(2, { ...blankBook(), payload: "x".repeat(8 * 1024 * 1024) }),
    ),
    413,
  );
  assert.equal((await page(a)).book.version, 2);
  checked("異常分數、禁用顆、損壞格式、超量請求均拒絕，版本不變");
  e.addFinish(draft, 3, -1, "home", "burst");
  draft.outcome = e.endMatch(draft);
  e.finalizeLineup(draft);
  s.matches.unshift(draft);
  s.draft = null;
  s.matches.unshift(e.makeFinalScore("three", 4, 1, 4, null, "", "", ""));
  s.builds.splice(3, 1);
  const writes = await Promise.all([put(a, send(2)), put(a, send(2))]);
  assert.deepEqual(writes.sort(), [204, 409]);
  const final = await page(a);
  assert.equal(final.book.version, 3);
  assert.equal(final.book.state.matches.length, 2);
  const after = e.collectResults(final.book.state, "", 0);
  assert.equal([...after.values()].flatMap((row) => row.rows).length, 38);
  const historical = after.get(e.exact(deck[3]));
  assert.equal(historical.current, false);
  assert.equal(historical.rate, 1);
  checked("並行寫入只能成功一次，快補不增加單局，刪除配置仍保有歷史勝率");
  const blank = { account: B.account, version: 0, state: blankBook() };
  const race = await Promise.all([put(b, blank), put(b, blank)]);
  assert.deepEqual(race.sort(), [204, 409]);
  assert.equal((await page(b)).book.version, 1);
  assert.equal((await page(a)).book.version, 3);
  checked("首次建立戰績可處理兩個分頁同時寫入，帳號彼此隔離");
  console.log("API CHECKS", count, "PASSED");
}
