"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  KEY,
  DEMO_ITEMS,
  GhError,
  parseSeverity,
  parseSeverityFilter,
  replacePriorityLabels,
  safeUrl,
  shape,
  sortIssues,
  filterIssues,
  gh,
  createController,
} = require("../app.js");

// Minimal DOM & storage harness for testing controller behavior without external dependencies.
class FakeTextNode {
  constructor(text) {
    this.nodeType = 3;
    this.textContent = String(text);
    this.parentNode = null;
  }
}

class FakeElement {
  constructor(tagName) {
    this.nodeType = 1;
    this.tagName = String(tagName).toUpperCase();
    this.id = "";
    this.className = "";
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.value = "";
    this.dataset = {};
    this.attributes = {};
    this.children = [];
    this.childNodes = [];
    this.parentNode = null;
    this._listeners = new Map();
    this._textContent = "";
  }

  setAttribute(name, value) {
    const val = String(value);
    this.attributes[name] = val;
    if (name === "id") this.id = val;
    if (name === "class") this.className = val;
    if (name === "value") this.value = val;
    if (name === "hidden") this.hidden = true;
  }

  getAttribute(name) {
    if (name === "id") return this.id || null;
    if (name === "class") return this.className || null;
    return name in this.attributes ? this.attributes[name] : null;
  }

  get textContent() {
    if (this.childNodes.length === 0) return this._textContent;
    return this.childNodes.map((n) => n.textContent).join("");
  }

  set textContent(val) {
    this.childNodes = [];
    this.children = [];
    this._textContent = String(val ?? "");
  }

  appendChild(node) {
    node.parentNode = this;
    this.childNodes.push(node);
    if (node.nodeType === 1) this.children.push(node);
    return node;
  }

  replaceChildren(...nodes) {
    for (const n of this.childNodes) n.parentNode = null;
    this.childNodes = [];
    this.children = [];
    this._textContent = "";
    for (const n of nodes) {
      if (typeof n === "string") this.appendChild(new FakeTextNode(n));
      else if (n) this.appendChild(n);
    }
  }

  addEventListener(type, fn) {
    const list = this._listeners.get(type) || [];
    list.push(fn);
    this._listeners.set(type, list);
  }

  dispatchEvent(type, event = {}) {
    const evt = { target: this, ...event };
    for (const fn of this._listeners.get(type) || []) {
      fn(evt);
    }
  }

  click() {
    if (this.disabled) return;
    this.dispatchEvent("click", {});
  }

  _matches(selector) {
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    if (selector.startsWith(".")) {
      const cls = selector.slice(1);
      return this.className.split(/\s+/).includes(cls);
    }
    return this.tagName === selector.toUpperCase();
  }

  _matchesComplex(selector) {
    const parts = selector.trim().split(/\s+/);
    if (parts.length === 1) return this._matches(parts[0]);
    const leaf = parts[parts.length - 1];
    if (!this._matches(leaf)) return false;
    let cur = this.parentNode;
    for (let i = parts.length - 2; i >= 0; i--) {
      let found = false;
      while (cur) {
        if (cur._matches(parts[i])) {
          found = true;
          cur = cur.parentNode;
          break;
        }
        cur = cur.parentNode;
      }
      if (!found) return false;
    }
    return true;
  }

  querySelectorAll(selector) {
    const res = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child._matchesComplex(selector)) res.push(child);
        walk(child);
      }
    };
    walk(this);
    return res;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

class FakeDocument {
  constructor() {
    this.body = new FakeElement("body");
    const header = new FakeElement("header");
    const who = new FakeElement("span");
    who.id = "who";
    const out = new FakeElement("button");
    out.id = "out";
    out.hidden = true;
    header.appendChild(who);
    header.appendChild(out);

    const app = new FakeElement("div");
    app.id = "app";

    this.body.appendChild(header);
    this.body.appendChild(app);
  }

  createElement(tag) {
    return new FakeElement(tag);
  }

  createTextNode(text) {
    return new FakeTextNode(text);
  }

  querySelector(selector) {
    return this.body.querySelector(selector);
  }

  querySelectorAll(selector) {
    return this.body.querySelectorAll(selector);
  }
}

class FakeStorage {
  constructor() {
    this._map = new Map();
  }
  getItem(k) {
    return this._map.has(k) ? this._map.get(k) : null;
  }
  setItem(k, v) {
    this._map.set(k, String(v));
  }
  removeItem(k) {
    this._map.delete(k);
  }
}

function makeResponse(status, body, headersObj = {}) {
  const normalized = new Map(
    Object.entries(headersObj).map(([k, v]) => [k.toLowerCase(), String(v)])
  );
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (k) => (normalized.has(k.toLowerCase()) ? normalized.get(k.toLowerCase()) : null),
    },
    json: async () => body,
  };
}

function setupEnv({ search = "", fetchImpl } = {}) {
  const document = new FakeDocument();
  const sessionStorage = new FakeStorage();
  const localStorage = new FakeStorage();
  const window = { location: { search } };
  const controller = createController({
    window,
    document,
    fetch: fetchImpl || (async () => {
      throw new Error("unexpected fetch");
    }),
    sessionStorage,
    localStorage,
  });
  return { window, document, sessionStorage, localStorage, controller };
}

test("parseSeverity supports P0/P1/P2/严重/一般/轻微 and picks highest label", () => {
  assert.equal(parseSeverity([]), 0);
  assert.equal(parseSeverity(["bug", "enhancement"]), 0);
  assert.equal(parseSeverity(["P2"]), 1);
  assert.equal(parseSeverity(["p2"]), 1);
  assert.equal(parseSeverity(["轻微"]), 1);
  assert.equal(parseSeverity(["P1"]), 2);
  assert.equal(parseSeverity(["一般"]), 2);
  assert.equal(parseSeverity(["较急"]), 2);
  assert.equal(parseSeverity(["P0"]), 3);
  assert.equal(parseSeverity(["严重"]), 3);
  // Multi-label override bug regression: lower priority label listed first must not override higher label
  assert.equal(parseSeverity(["P2", "P0"]), 3);
  assert.equal(parseSeverity(["P1", "严重"]), 3);
  assert.equal(parseSeverity(["轻微", "一般"]), 2);
  assert.equal(parseSeverity([{ name: "P2" }, { name: "P1" }]), 2);
});

test("sortIssues obeys strict weak ordering even with identical timestamps", () => {
  const items = [
    { id: "repo#3", sev: 2, reports: 1, created: "2026-04-01T00:00:00Z", updated: "2026-04-02T00:00:00Z" },
    { id: "repo#1", sev: 2, reports: 1, created: "2026-04-01T00:00:00Z", updated: "2026-04-02T00:00:00Z" },
    { id: "repo#2", sev: 2, reports: 1, created: "2026-04-01T00:00:00Z", updated: "2026-04-02T00:00:00Z" },
    { id: "repo#4", sev: 3, reports: 1, created: "2026-03-01T00:00:00Z", updated: "2026-04-02T00:00:00Z" },
  ];

  const sortedForward = sortIssues(items, "todo").map((x) => x.id);
  const sortedReverse = sortIssues(items.slice().reverse(), "todo").map((x) => x.id);
  assert.deepEqual(sortedForward, ["repo#4", "repo#1", "repo#2", "repo#3"]);
  assert.deepEqual(sortedReverse, sortedForward);

  const updatedForward = sortIssues(items, "all").map((x) => x.id);
  const updatedReverse = sortIssues(items.slice().reverse(), "all").map((x) => x.id);
  assert.deepEqual(updatedForward, ["repo#1", "repo#2", "repo#3", "repo#4"]);
  assert.deepEqual(updatedReverse, updatedForward);
});

test("showDev toggle resets unavailable area instead of showing phantom empty list", async () => {
  const { document, controller } = setupEnv({ search: "?demo" });
  await controller.init();

  // Toggle showDev ON
  document.querySelector("#dev").click();
  assert.equal(controller.getState().showDev, true);

  // Select dev-only area "兼容" (only repo sao-mod-compat has a dev issue in DEMO_ITEMS)
  const areaSelect = document.querySelector("#area");
  areaSelect.value = "兼容";
  areaSelect.dispatchEvent("change");
  assert.equal(controller.getState().area, "兼容");
  assert.equal(document.querySelectorAll("li").length, 1);

  // Toggle showDev OFF: area "兼容" disappears, must reset area to "" instead of empty list
  document.querySelector("#dev").click();
  assert.equal(controller.getState().showDev, false);
  assert.equal(controller.getState().area, "");
  assert.equal(document.querySelector("#area").value, "");
  const listItems = document.querySelectorAll("li");
  assert.ok(listItems.length > 0);
  assert.ok(!listItems[0].className.includes("empty"));
});

test("Chinese IME typing preserves #q DOM node and waits for compositionend", async () => {
  const { document, controller } = setupEnv({ search: "?demo" });
  await controller.init();

  const qInput = document.querySelector("#q");
  assert.ok(qInput);
  const initialCount = document.querySelectorAll("li").length;
  assert.ok(initialCount >= 3);

  // Begin IME composition
  qInput.dispatchEvent("compositionstart");
  qInput.value = "chuansong";
  qInput.dispatchEvent("input", { isComposing: true });

  // Input element must remain the exact same DOM node and not filter on raw Pinyin
  assert.strictEqual(document.querySelector("#q"), qInput);
  assert.equal(controller.getState().q, "");
  assert.equal(document.querySelectorAll("li").length, initialCount);

  // Commit Chinese characters
  qInput.value = "传送石";
  qInput.dispatchEvent("compositionend");

  assert.strictEqual(document.querySelector("#q"), qInput);
  assert.equal(controller.getState().q, "传送石");
  assert.equal(document.querySelectorAll("li").length, 1);
  assert.ok(document.querySelector("#list").textContent.includes("传送石"));
});

test("gh() classifies 401 vs 403 rate-limit vs 403 permission vs network errors", async () => {
  // 401 -> authInvalid: true
  await assert.rejects(
    () => gh("/user", "bad", "GET", undefined, async () => makeResponse(401, { message: "Bad credentials" })),
    (err) => err instanceof GhError && err.status === 401 && err.authInvalid === true
  );

  // 403 rate limit via header -> authInvalid: false, rateLimited: true
  await assert.rejects(
    () =>
      gh(
        "/search/issues?q=org:SAO-Server",
        "good",
        "GET",
        undefined,
        async () =>
          makeResponse(403, { message: "API rate limit exceeded" }, { "X-RateLimit-Remaining": "0" })
      ),
    (err) => err instanceof GhError && err.status === 403 && err.authInvalid === false && err.rateLimited === true
  );

  // 403 permission error -> authInvalid: false
  await assert.rejects(
    () => gh("/search/issues", "good", "GET", undefined, async () => makeResponse(403, { message: "Forbidden" })),
    (err) => err instanceof GhError && err.status === 403 && err.authInvalid === false && err.rateLimited === false
  );

  // Network error -> authInvalid: false
  await assert.rejects(
    () =>
      gh("/user", "good", "GET", undefined, async () => {
        throw new TypeError("Failed to fetch");
      }),
    (err) => err instanceof GhError && err.authInvalid === false
  );
});

test("403 rate-limit does NOT delete valid PAT; only 401 deletes stored PAT", async () => {
  // Case 1: 403 Search API rate limit preserves token
  const env403 = setupEnv({
    fetchImpl: async (url) => {
      if (url.endsWith("/user")) return makeResponse(200, { login: "alice" });
      return makeResponse(
        403,
        { message: "API rate limit exceeded for user" },
        { "X-RateLimit-Remaining": "0" }
      );
    },
  });
  env403.sessionStorage.setItem(KEY, "ghp_valid_token");
  await env403.controller.init();

  assert.equal(env403.sessionStorage.getItem(KEY), "ghp_valid_token");
  assert.ok(env403.document.querySelector("#retry"));
  assert.ok(env403.document.querySelector("#app").textContent.includes("限流"));

  // Case 2: 401 Unauthorized clears token from both storages and shows login
  const env401 = setupEnv({
    fetchImpl: async () => makeResponse(401, { message: "Bad credentials" }),
  });
  env401.sessionStorage.setItem(KEY, "ghp_expired");
  env401.localStorage.setItem(KEY, "ghp_expired");
  await env401.controller.init();

  assert.equal(env401.sessionStorage.getItem(KEY), null);
  assert.equal(env401.localStorage.getItem(KEY), null);
  assert.ok(env401.document.querySelector("#tk"));
});

test("token storage defaults to sessionStorage and only uses localStorage on explicit opt-in", async () => {
  const fetchOk = async (url) => {
    if (url.endsWith("/user")) return makeResponse(200, { login: "alice" });
    return makeResponse(200, { items: [] });
  };

  // Default: unchecked remember -> sessionStorage only
  const env1 = setupEnv({ fetchImpl: fetchOk });
  await env1.controller.init();
  env1.document.querySelector("#tk").value = "ghp_session_only";
  env1.document.querySelector("#go").click();
  await new Promise((r) => setImmediate(r));
  assert.equal(env1.sessionStorage.getItem(KEY), "ghp_session_only");
  assert.equal(env1.localStorage.getItem(KEY), null);

  // Logout clears both
  env1.localStorage.setItem(KEY, "stale");
  env1.document.querySelector("#out").click();
  assert.equal(env1.sessionStorage.getItem(KEY), null);
  assert.equal(env1.localStorage.getItem(KEY), null);

  // Explicit opt-in: checked remember -> localStorage
  env1.document.querySelector("#tk").value = "ghp_persistent";
  env1.document.querySelector("#remember").checked = true;
  env1.document.querySelector("#go").click();
  await new Promise((r) => setImmediate(r));
  assert.equal(env1.localStorage.getItem(KEY), "ghp_persistent");
  assert.equal(env1.sessionStorage.getItem(KEY), null);
});

test("act() blocks concurrent double-clicks and surfaces real API errors", async () => {
  let patchCalls = 0;
  let releasePatch;
  const patchGate = new Promise((resolve) => {
    releasePatch = resolve;
  });

  const env = setupEnv({
    fetchImpl: async (url, init) => {
      if (url.endsWith("/user")) return makeResponse(200, { login: "alice" });
      if (url.includes("/search/issues")) return makeResponse(200, { items: [DEMO_ITEMS[0]] });
      if (init.method === "PATCH") {
        patchCalls += 1;
        await patchGate;
        return makeResponse(403, { message: "Resource not accessible by personal access token" });
      }
      if (url.endsWith("/assignees")) {
        // GitHub returns 201 with empty assignees when user lacks collaborator role
        return makeResponse(201, { assignee: null, assignees: [] });
      }
      return makeResponse(200, {});
    },
  });

  env.sessionStorage.setItem(KEY, "ghp_readonly");
  await env.controller.init();

  const row = env.controller.getState().rows[0];
  env.controller.setState({ opened: row.id });
  env.controller.view();

  // Fire two concurrent act("fixed") calls
  const p1 = env.controller.act("fixed", row);
  const p2 = env.controller.act("fixed", row);
  assert.equal(env.controller.getState().acting, true);
  assert.equal(patchCalls, 1);

  // Collapse the expanded item while in flight to ensure error still surfaces cleanly via toast
  env.controller.setState({ opened: "" });
  env.controller.view();

  releasePatch();
  await Promise.all([p1, p2]);

  assert.equal(patchCalls, 1);
  assert.equal(env.controller.getState().acting, false);
  assert.equal(row.st, "open"); // State must NOT falsely flip to fixed
  assert.equal(env.sessionStorage.getItem(KEY), "ghp_readonly"); // Token NOT deleted on 403 write
  assert.ok(env.document.querySelector("#toast").textContent.includes("没有写入权限"));

  // Silent assignee drop on `take` must surface error instead of fake success
  await env.controller.act("take", row);
  assert.equal(row.assignee, "");
  assert.ok(env.document.querySelector("#toast").textContent.includes("指派未生效"));
});

test("?demo mode loads offline without fetch and renders P0/P1/P2 badges", async () => {
  let fetchCalled = false;
  const env = setupEnv({
    search: "?demo",
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error("should not fetch in demo mode");
    },
  });
  await env.controller.init();

  assert.equal(fetchCalled, false);
  assert.equal(env.controller.getState().rows.length, DEMO_ITEMS.length);
  const badgeNodes = env.document.querySelectorAll(".sev");
  assert.deepEqual(
    badgeNodes.map((n) => n.textContent),
    ["P0 严重", "P0 严重", "P1 一般", "P2 轻微"]
  );
  assert.deepEqual(
    badgeNodes.map((n) => n.dataset.sev),
    ["P0", "P0", "P1", "P2"]
  );
  assert.ok(badgeNodes[3].className.split(/\s+/).includes("p2"));
});

test("safeUrl rejects javascript: and non-GitHub URLs and untrusted data renders safely", async () => {
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("data:text/html,<script>alert(1)</script>"), "");
  assert.equal(safeUrl("https://evil.example/SAO-Server/x/issues/1"), "");
  assert.equal(
    safeUrl("https://github.com/SAO-Server/sao-tauitems/issues/108"),
    "https://github.com/SAO-Server/sao-tauitems/issues/108"
  );

  const malicious = shape({
    repository_url: "https://api.github.com/repos/SAO-Server/sao-tauitems",
    number: 999,
    html_url: "javascript:alert(1)",
    title: "[反馈] <img src=x onerror=alert(1)>",
    body: "<script>alert(2)</script>",
    labels: [{ name: "P2" }],
    state: "open",
    assignee: { login: "<b>evil</b>" },
    created_at: "2026-04-12T00:00:00Z",
    updated_at: "2026-04-12T00:00:00Z",
    reactions: { "+1": 0 },
  });

  assert.equal(malicious.url, "");
  assert.equal(malicious.sev, 1);

  const env = setupEnv({ search: "?demo" });
  env.controller.setState({ rows: [malicious], tab: "all", opened: malicious.id });
  env.controller.view();

  // No <img> or <script> tags injected; no <a> link rendered for rejected URL
  assert.equal(env.document.querySelectorAll("img").length, 0);
  assert.equal(env.document.querySelectorAll("script").length, 0);
  assert.equal(env.document.querySelectorAll(".go").length, 0);
  assert.ok(env.document.querySelector(".title").textContent.includes("<img src=x onerror=alert(1)>"));
});

test("refresh 403 rate-limit keeps existing dashboard & token; act() 401 clears token", async () => {
  let searchCount = 0;
  const env = setupEnv({
    fetchImpl: async (url, init) => {
      if (url.endsWith("/user")) return makeResponse(200, { login: "alice" });
      if (url.includes("/search/issues")) {
        searchCount += 1;
        if (searchCount === 1) return makeResponse(200, { items: [DEMO_ITEMS[1]] });
        return makeResponse(403, { message: "API rate limit exceeded" }, { "Retry-After": "30" });
      }
      if (init.method === "POST" && url.endsWith("/labels")) {
        return makeResponse(200, [{ name: "P1" }, { name: "严重" }]);
      }
      if (init.method === "PATCH") {
        return makeResponse(401, { message: "Bad credentials" });
      }
      return makeResponse(200, {});
    },
  });

  env.sessionStorage.setItem(KEY, "ghp_good");
  await env.controller.init();
  assert.equal(env.controller.getState().rows.length, 1);

  // Trigger refresh -> hits 403 rate limit: dashboard, rows, and token stay intact
  await env.controller.load();
  assert.equal(env.sessionStorage.getItem(KEY), "ghp_good");
  assert.equal(env.controller.getState().rows.length, 1);
  assert.ok(env.document.querySelector("#list"));
  assert.equal(env.document.querySelector("#re").disabled, false);
  assert.equal(env.document.querySelector("#re").textContent, "刷新");
  assert.ok(env.document.querySelector("#toast").textContent.includes("限流"));

  // act("sev") upgrades P1 issue to sev 3 and appends "严重" label
  const row = env.controller.getState().rows[0];
  env.controller.setState({ opened: row.id });
  env.controller.view();
  await env.controller.act("sev", row);
  assert.equal(row.sev, 3);
  assert.ok(row.labels.includes("严重"));
  assert.equal(env.controller.getState().opened, row.id);

  // 401 during act("fixed") clears stored PAT and redirects to login
  await env.controller.act("fixed", row);
  assert.equal(env.sessionStorage.getItem(KEY), null);
  assert.ok(env.document.querySelector("#tk"));
});

test("parseSeverityFilter and replacePriorityLabels normalize P0/P1/P2 cleanly", () => {
  assert.equal(parseSeverityFilter(""), null);
  assert.equal(parseSeverityFilter("3"), 3);
  assert.equal(parseSeverityFilter("P0"), 3);
  assert.equal(parseSeverityFilter("2"), 2);
  assert.equal(parseSeverityFilter("p1"), 2);
  assert.equal(parseSeverityFilter("1"), 1);
  assert.equal(parseSeverityFilter("P2"), 1);
  assert.equal(parseSeverityFilter("0"), 0);
  assert.equal(parseSeverityFilter("unknown"), null);

  assert.deepEqual(replacePriorityLabels(["bug", "P1", "严重", "ui"], 1), ["bug", "ui", "P2"]);
  assert.deepEqual(replacePriorityLabels(["P2", "bug"], 3), ["bug", "P0"]);
  assert.deepEqual(replacePriorityLabels(["bug", "P2", "轻微"], 0), ["bug"]);
  assert.deepEqual(replacePriorityLabels(["Bug", "bug", "P0"], 2), ["Bug", "P1"]);
});

test("priority filter (#sev) filters P0, P1, P2, and ungraded issues in demo mode", async () => {
  const { document, controller } = setupEnv({ search: "?demo" });
  await controller.init();

  const sevSelect = document.querySelector("#sev");
  assert.ok(sevSelect);
  assert.equal(sevSelect.getAttribute("aria-label"), "按优先级筛选");

  // Filter to P2 (value "1")
  sevSelect.value = "1";
  sevSelect.dispatchEvent("change");
  assert.equal(controller.getState().sev, "1");
  let items = document.querySelectorAll("#list li");
  assert.equal(items.length, 1);
  assert.equal(items[0].dataset.id, "sao-mod-pack-ui#77");
  assert.equal(items[0].querySelector(".sev").dataset.sev, "P2");

  // Filter to ungraded (value "0")
  sevSelect.value = "0";
  sevSelect.dispatchEvent("change");
  items = document.querySelectorAll("#list li");
  assert.equal(items.length, 1);
  assert.equal(items[0].dataset.id, "feedback-inbox#22");
  assert.equal(items[0].querySelector(".sev"), null);

  // Filter to P0 (value "3")
  sevSelect.value = "3";
  sevSelect.dispatchEvent("change");
  items = document.querySelectorAll("#list li");
  assert.equal(items.length, 2);
  assert.ok(items.every((li) => li.querySelector(".sev")?.dataset.sev === "P0"));

  // Reset to all priorities
  sevSelect.value = "";
  sevSelect.dispatchEvent("change");
  assert.equal(document.querySelectorAll("#list li").length, 5);
});

test("priority submission selector (#sev-pick) sets P2 via PUT /labels and preserves non-priority labels", async () => {
  const putBodies = [];
  const env = setupEnv({
    fetchImpl: async (url, init) => {
      if (url.endsWith("/user")) return makeResponse(200, { login: "alice" });
      if (url.includes("/search/issues")) {
        return makeResponse(200, {
          items: [
            {
              ...DEMO_ITEMS[1],
              labels: [{ name: "bug" }, { name: "P1" }, { name: "一般" }],
            },
          ],
        });
      }
      if (init.method === "PUT" && url.endsWith("/labels")) {
        const parsed = JSON.parse(init.body);
        putBodies.push({ url, body: parsed });
        return makeResponse(
          200,
          parsed.labels.map((name) => ({ name }))
        );
      }
      return makeResponse(200, {});
    },
  });

  env.sessionStorage.setItem(KEY, "ghp_write");
  await env.controller.init();

  // Expand the issue via keyboard Enter
  const rowEl = env.document.querySelector(".row");
  assert.equal(rowEl.getAttribute("role"), "button");
  assert.equal(rowEl.getAttribute("tabindex"), "0");
  assert.equal(rowEl.getAttribute("aria-expanded"), "false");
  let prevented = false;
  rowEl.dispatchEvent("keydown", { key: "Enter", preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(env.document.querySelector(".row").getAttribute("aria-expanded"), "true");

  // Priority selector defaults to current severity (2 = P1), switch to 1 = P2 and submit
  const sevPick = env.document.querySelector("#sev-pick");
  assert.ok(sevPick);
  assert.equal(sevPick.value, "2");
  sevPick.value = "1";

  const applyBtn = env.document.querySelectorAll(".acts button").find((b) => b.dataset.a === "priority");
  assert.ok(applyBtn);
  applyBtn.click();
  await new Promise((r) => setImmediate(r));

  assert.equal(putBodies.length, 1);
  assert.ok(putBodies[0].url.endsWith("/repos/SAO-Server/sao-mod-combat/issues/241/labels"));
  assert.deepEqual(putBodies[0].body, { labels: ["bug", "P2"] });

  const updatedRow = env.controller.getState().rows[0];
  assert.equal(updatedRow.sev, 1);
  assert.deepEqual(updatedRow.labels, ["bug", "P2"]);
  assert.equal(env.document.querySelector(".sev").dataset.sev, "P2");
  assert.ok(env.document.querySelector("#toast").textContent.includes("P2 轻微"));
  assert.equal(env.document.querySelector("#toast").getAttribute("role"), "status");
  assert.equal(env.document.querySelector("#toast").getAttribute("aria-live"), "polite");
});

test("all external target=_blank links enforce rel='noopener noreferrer'", async () => {
  // Login screen link
  const loginEnv = setupEnv();
  await loginEnv.controller.init();
  const loginLinks = loginEnv.document.querySelectorAll("a");
  assert.ok(loginLinks.length >= 1);
  for (const a of loginLinks) {
    if (a.getAttribute("target") === "_blank") {
      const tokens = (a.getAttribute("rel") || "").split(/\s+/);
      assert.ok(tokens.includes("noopener"));
      assert.ok(tokens.includes("noreferrer"));
    }
  }

  // Expanded issue GitHub link
  const demoEnv = setupEnv({ search: "?demo" });
  await demoEnv.controller.init();
  demoEnv.document.querySelector(".row").click();
  const issueLinks = demoEnv.document.querySelectorAll("a");
  assert.ok(issueLinks.length >= 1);
  for (const a of issueLinks) {
    if (a.getAttribute("target") === "_blank") {
      const tokens = (a.getAttribute("rel") || "").split(/\s+/);
      assert.ok(tokens.includes("noopener"));
      assert.ok(tokens.includes("noreferrer"));
    }
  }
});
