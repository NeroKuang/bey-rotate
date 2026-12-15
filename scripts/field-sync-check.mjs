// node --test scripts/field-sync-check.mjs
// No network or user data. Each import is one synthetic tab running the
// same ES module as the signed-in page, with controlled HTTP completions.
import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import { blankBook } from "../public/field-ui/book.js";

let serial = 0;
async function tab(
  t,
  { state = blankBook(), demo = false, status = 204, version = 1 } = {},
) {
  const env = {
    account: "synthetic",
    book: { state, version },
    demo,
    parts: {},
    fieldProducts: {},
    bladeNames: {},
    productKeys: {},
  };
  const els = new Map(),
    session = new Map(),
    handlers = new Map(),
    calls = [],
    requests = [];
  let reloads = 0,
    pending = false;
  function element(id) {
    if (!els.has(id))
      els.set(id, {
        hidden: true,
        inert: false,
        textContent: "",
        events: new Map(),
        addEventListener(k, fn) {
          this.events.set(k, fn);
        },
        removeEventListener(k, fn) {
          if (this.events.get(k) === fn) this.events.delete(k);
        },
        append() {},
        replaceChildren(v) {
          this.textContent = v;
        },
        close() {},
      });
    return els.get(id);
  }
  element("field-data").textContent = JSON.stringify(env);
  const globals = {
    document: {
      getElementById: element,
      querySelector: element,
      querySelectorAll: () => [],
      createTextNode: String,
      createElement: element,
    },
    window: { addEventListener: (k, fn) => handlers.set(k, fn) },
    location: {
      reload() {
        reloads++;
      },
    },
    sessionStorage: {
      setItem: (k, v) => session.set(k, v),
      getItem: (k) => session.get(k) ?? null,
    },
    fetch: async (url, options) => {
      calls.push({
        url,
        body: JSON.parse(options.body),
        method: options.method,
      });
      if (pending) return new Promise((resolve) => requests.push(resolve));
      return { status };
    },
  };
  for (const [key, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else delete globalThis[key];
    });
  }
  const url = new URL("../public/field-ui/storage.js", import.meta.url);
  url.searchParams.set("test", String(++serial));
  const api = await import(url.href);
  const change = (label) => {
    api.s.events.push({ id: label, name: label });
    return api.persist();
  };
  return {
    api,
    change,
    session,
    element,
    handlers,
    calls,
    requests,
    reloads: () => reloads,
    pause: () => {
      pending = true;
    },
    respond: async (code) => {
      assert.ok(requests.length);
      requests.shift()({ status: code });
      await tick();
    },
    online: () => handlers.get("online")(),
    recover: () => {
      status = 204;
    },
  };
}
test("登入後初次載入不寫入；連點時只送出第一份與最新一份完整資料", async (t) => {
  const h = await tab(t);
  h.api.persist();
  assert.equal(h.calls.length, 0);
  h.pause();
  for (const id of ["a", "b", "c"]) assert.ok(h.change(id));
  assert.equal(h.calls.length, 1);
  assert.equal(h.calls[0].method, "PUT");
  assert.equal(h.calls[0].url, "/field-score");
  assert.equal(h.calls[0].body.account, "synthetic");
  assert.equal(h.calls[0].body.version, 1);
  assert.equal(h.calls[0].body.state.events.length, 1);
  assert.equal(h.api.allowTrial(), false);
  let prevented = false;
  h.handlers.get("beforeunload")({
    preventDefault() {
      prevented = true;
    },
  });
  assert.ok(prevented);
  await h.respond(204);
  assert.equal(h.calls.length, 2);
  assert.equal(h.calls[1].body.version, 2);
  assert.equal(h.calls[1].body.state.events.length, 3);
  await h.respond(204);
  assert.ok(h.api.allowTrial());
  assert.equal(h.element("syncMark").textContent, "已同步");
  assert.equal(h.session.size, 0);
  h.handlers.get("pageshow")({ persisted: true });
  assert.equal(h.reloads(), 1);
});
test("暫時離線後以原版本重試最新內容；成功前不離開", async (t) => {
  const h = await tab(t, { status: 503, version: 7 });
  h.change("a");
  await tick();
  assert.ok(h.api.dirty);
  assert.equal(h.element("syncNotice").hidden, false);
  assert.match(h.element("syncNotice").textContent, /重新連線/);
  h.handlers.get("pageshow")({ persisted: true });
  assert.equal(h.reloads(), 0);
  h.recover();
  await h.online();
  assert.equal(h.calls[1].body.version, 7);
  assert.deepEqual(h.calls[0].body, h.calls[1].body);
  assert.equal(h.api.dirty, false);
  assert.equal(h.element("syncNotice").hidden, true);
});
for (const [status, reason] of [
  [400, "驗證"],
  [401, "登入已失效"],
  [403, "帳號已變更"],
  [409, "其他分頁"],
  [413, "上限"],
  [415, "格式"],
]) {
  test(
    "HTTP " + status + " 顯示原因並停止覆寫，保留可下載的資料",
    async (t) => {
      const h = await tab(t, { status });
      h.change("a");
      await tick();
      assert.ok(h.element("syncNotice").textContent.includes(reason));
      assert.ok(h.api.dirty);
      assert.ok(h.element("main").inert);
      assert.ok(h.element("nav").inert);
      assert.equal(h.api.persist(), false);
      await h.online();
      assert.equal(h.calls.length, 1);
      assert.equal(h.api.s.events[0].name, "a");
      assert.equal(h.api.allowTrial(), false);
    },
  );
}
test("試打僅使用分頁暫存，不能匯入、不能寫入帳號", async (t) => {
  const h = await tab(t, { demo: true, version: 0 });
  h.change("demo");
  assert.equal(h.api.allowImport, false);
  assert.equal(h.calls.length, 0);
  assert.equal(
    JSON.parse(h.session.get(h.api.trialKey)).events[0].name,
    "demo",
  );
  await assert.rejects(h.api.replaceBook(blankBook()));
  assert.equal(h.calls.length, 0);
});
test("損壞的舊資料保留原文，禁止以空白資料覆蓋", async (t) => {
  const h = await tab(t, { state: { builds: [], records: "bad" } });
  assert.ok(h.api.broken);
  assert.equal(JSON.parse(h.api.original).records, "bad");
  assert.ok(!h.api.persist());
  assert.equal(h.calls.length, 0);
});
test("還原期間避免重複操作，成功後才重載", async (t) => {
  const h = await tab(t);
  h.pause();
  const dialog = h.element("dataDialog");
  const a = h.api.replaceBook(blankBook());
  assert.ok(dialog.inert);
  assert.ok(dialog.events.has("cancel"));
  assert.equal(h.reloads(), 0);
  await assert.rejects(h.api.replaceBook(blankBook()));
  await h.respond(204);
  await a;
  assert.equal(h.reloads(), 1);
  assert.ok(!dialog.inert);
  assert.ok(!dialog.events.has("cancel"));
  assert.equal(h.calls.length, 1);
});
test("還原遭版本衝突時保留畫面、不重新載入、不重送", async (t) => {
  const state = blankBook();
  state.events = [{ id: "old", name: "原賽事" }];
  const h = await tab(t, { state, status: 409 });
  await assert.rejects(h.api.replaceBook(blankBook()), /其他分頁/);
  assert.equal(h.api.s.events[0].id, "old");
  assert.equal(h.reloads(), 0);
  assert.ok(!h.element("dataDialog").inert);
  await h.online();
  assert.equal(h.calls.length, 1);
});
