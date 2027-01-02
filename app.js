"use strict";

const ORG = "SAO-Server";
const EXCLUDE = /^(fkm-|\.github|bot-qq-support-agent$|release-pipelines$|issue-site$)/;
const PREFIX = "[反馈]";
const KEY = "saooath-issue-token";

const AREA = {
  "feedback-inbox": "未分类",
  "sao-mod-combat": "战斗",
  "sao-mod-compat": "兼容",
  "sao-mod-encounters": "遭遇战",
  "sao-mod-pack-ui": "界面",
  "sao-mod-presentation": "画面表现",
  "sao-mod-saodg": "地牢",
  "sao-mod-source-index": "图鉴",
  "sao-pack-oath": "整合包/启动器",
  "sao-tauitems": "物品",
  SAOMOD: "主模组",
  "SAOMOD-REWRITE": "主模组",
};

const SEV_META = {
  3: { code: "P0", label: "P0 严重", shortLabel: "严重", cls: "sev p0" },
  2: { code: "P1", label: "P1 一般", shortLabel: "一般", cls: "sev p1 mid" },
  1: { code: "P2", label: "P2 轻微", shortLabel: "轻微", cls: "sev p2 low" },
};

const SEV_LABEL_RE = /^(p0|p1|p2|严重|一般|较急|轻微)$/i;

const SEV_FILTER_OPTIONS = [
  ["", "全部优先级"],
  ["3", "P0 严重"],
  ["2", "P1 一般"],
  ["1", "P2 轻微"],
  ["0", "未分级"],
];

const SEV_PICK_OPTIONS = [
  ["3", "P0 严重"],
  ["2", "P1 一般"],
  ["1", "P2 轻微"],
  ["0", "未分级"],
];

const DEMO_ITEMS = [
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-tauitems",
    number: 108,
    html_url: "https://github.com/SAO-Server/sao-tauitems/issues/108",
    title: "[反馈] 传送石在二层安全区使用后有概率卡在加载界面",
    body: "<!-- qq-support-feedback: 9012 --><!-- reports: 5 -->\n来源：阿尔戈\n    多名玩家在第二层城镇广场右键传送石时卡在地形加载界面，重连后恢复。",
    labels: [{ name: "P2" }, { name: "严重" }],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-12T06:20:00Z",
    updated_at: "2026-04-12T08:15:00Z",
    closed_at: null,
    reactions: { "+1": 4 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-mod-combat",
    number: 241,
    html_url: "https://github.com/SAO-Server/sao-mod-combat/issues/241",
    title: "[反馈] 剑技连携收招时偶尔丢失格挡判定",
    body: "来源：大肥鱼\n    双持切换格挡动作有大约半秒延迟，在精英怪连击时容易吃满伤害。",
    labels: [{ name: "P1" }],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-11T14:00:00Z",
    updated_at: "2026-04-12T05:00:00Z",
    closed_at: null,
    reactions: { "+1": 2 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-mod-pack-ui",
    number: 77,
    html_url: "https://github.com/SAO-Server/sao-mod-pack-ui/issues/77",
    title: "[反馈] 背包筛选框在 1080p 缩放下右侧边框轻微截断",
    body: "来源：大肥鱼\n    GUI 比例设为 3 时筛选输入框右边少 2 像素，不影响点击。",
    labels: [{ name: "P2" }],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-10T09:30:00Z",
    updated_at: "2026-04-10T09:30:00Z",
    closed_at: null,
    reactions: { "+1": 0 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-mod-encounters",
    number: 31,
    html_url: "https://github.com/SAO-Server/sao-mod-encounters/issues/31",
    title: "[反馈] 守层 Boss 阶段切换时偶发全员掉线",
    body: "<!-- qq-support-feedback: 9105 --><!-- reports: 3 -->\n来源：阿尔戈\n    第一层 Boss 血量降到 30% 触发转场动画时，队伍内 3 名玩家同时断开连接。",
    labels: [{ name: "P0" }],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-12T07:40:00Z",
    updated_at: "2026-04-12T08:05:00Z",
    closed_at: null,
    reactions: { "+1": 2 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/feedback-inbox",
    number: 22,
    html_url: "https://github.com/SAO-Server/feedback-inbox/issues/22",
    title: "[反馈] 城镇公告牌字体在低分辨率下偏小",
    body: "来源：大肥鱼\n    希望适当加大新手村公告牌文字字号，方便远距离阅读。",
    labels: [],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-09T18:10:00Z",
    updated_at: "2026-04-09T18:10:00Z",
    closed_at: null,
    reactions: { "+1": 0 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-mod-saodg",
    number: 53,
    html_url: "https://github.com/SAO-Server/sao-mod-saodg/issues/53",
    title: "[反馈] 迷宫区宝箱刷新后小地图图标没有及时消失",
    body: "<!-- qq-support-feedback: 8821 -->\n来源：阿尔戈\n    开箱后退出再进区块图标才会消失。",
    labels: [{ name: "一般" }],
    state: "open",
    state_reason: null,
    assignee: { login: "你" },
    created_at: "2026-04-09T11:00:00Z",
    updated_at: "2026-04-12T02:00:00Z",
    closed_at: null,
    reactions: { "+1": 1 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-pack-oath",
    number: 19,
    html_url: "https://github.com/SAO-Server/sao-pack-oath/issues/19",
    title: "[反馈] 启动器更新校验失败提示不够明确",
    body: "来源：大肥鱼\n    网络断开时只显示错误码，已补充中文提示和重试按钮。",
    labels: [{ name: "轻微" }],
    state: "closed",
    state_reason: "completed",
    assignee: { login: "你" },
    created_at: "2026-04-01T10:00:00Z",
    updated_at: "2026-04-05T16:40:00Z",
    closed_at: "2026-04-05T16:40:00Z",
    reactions: { "+1": 0 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/feedback-inbox",
    number: 14,
    html_url: "https://github.com/SAO-Server/feedback-inbox/issues/14",
    title: "[反馈] 希望能开放无限刷怪塔收益",
    body: "来源：大肥鱼\n    与玩法设计冲突，暂不调整。",
    labels: [],
    state: "closed",
    state_reason: "not_planned",
    assignee: null,
    created_at: "2026-03-28T08:00:00Z",
    updated_at: "2026-03-29T12:00:00Z",
    closed_at: "2026-03-29T12:00:00Z",
    reactions: { "+1": 0 },
  },
  {
    repository_url: "https://api.github.com/repos/SAO-Server/sao-mod-compat",
    number: 9,
    html_url: "https://github.com/SAO-Server/sao-mod-compat/issues/9",
    title: "升级兼容层事件钩子以适配新版光影",
    body: "开发组内部跟踪项，下个整合包版本合并。",
    labels: [{ name: "P1" }],
    state: "open",
    state_reason: null,
    assignee: null,
    created_at: "2026-04-08T04:00:00Z",
    updated_at: "2026-04-08T04:00:00Z",
    closed_at: null,
    reactions: { "+1": 0 },
  },
];

class GhError extends Error {
  constructor(
    message,
    { status = 0, authInvalid = false, rateLimited = false, retryAfter = null } = {}
  ) {
    super(message);
    this.name = "GhError";
    this.status = status;
    this.authInvalid = authInvalid;
    this.rateLimited = rateLimited;
    this.retryAfter = retryAfter;
  }
}

function parseSeverity(labels) {
  let sev = 0;
  for (const raw of labels || []) {
    const name = String(typeof raw === "string" ? raw : raw?.name || "").trim();
    if (/^(p0|严重)$/i.test(name)) {
      sev = Math.max(sev, 3);
    } else if (/^(p1|一般|较急)$/i.test(name)) {
      sev = Math.max(sev, 2);
    } else if (/^(p2|轻微)$/i.test(name)) {
      sev = Math.max(sev, 1);
    }
  }
  return sev;
}

function parseSeverityFilter(value) {
  if (value === "" || value === null || value === undefined) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  if (raw === "3" || /^(p0|严重)$/i.test(raw)) return 3;
  if (raw === "2" || /^(p1|一般|较急)$/i.test(raw)) return 2;
  if (raw === "1" || /^(p2|轻微)$/i.test(raw)) return 1;
  if (raw === "0" || raw === "none") return 0;
  return null;
}

function replacePriorityLabels(labels, targetSev) {
  const seen = new Set();
  const kept = [];
  for (const raw of labels || []) {
    const name = String(typeof raw === "string" ? raw : raw?.name || "").trim();
    if (!name || SEV_LABEL_RE.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(name);
  }
  const meta = SEV_META[Number(targetSev)];
  if (meta) {
    kept.push(meta.code);
  }
  return kept;
}

function safeUrl(url) {
  try {
    const parsed = new URL(String(url || ""));
    if (parsed.protocol === "https:" && parsed.hostname === "github.com") {
      return parsed.href;
    }
  } catch {
    // Reject invalid URLs
  }
  return "";
}

function shape(i) {
  const repo = String(i.repository_url || "").split("/").pop() || "";
  const body = String(i.body || "");
  const labels = (i.labels || [])
    .map((l) => (typeof l === "string" ? l : l?.name || ""))
    .filter(Boolean);
  const rawTitle = String(i.title || "");
  const fb = rawTitle.startsWith(PREFIX);
  const from = !fb
    ? "开发组自己开的"
    : body.includes("qq-support-feedback:")
      ? "阿尔戈转来"
      : "大肥鱼转来";
  let st = "open";
  if (i.state === "closed") {
    st =
      i.state_reason === "not_planned" || labels.some((l) => /duplicate|重复/i.test(l))
        ? "no"
        : "fixed";
  }
  const text = body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^来源[^\n]*\n/, "")
    .replace(/^ {4}/gm, "")
    .trim();
  const reportMatch = body.match(/<!--\s*reports:\s*(\d+)\s*-->/);
  const bodyReports = reportMatch ? Number(reportMatch[1]) : 1;
  const plusOne = (i.reactions && Number(i.reactions["+1"])) || 0;
  const reports = Math.max(Number.isFinite(bodyReports) ? bodyReports : 1, 1 + plusOne);
  return {
    id: repo + "#" + i.number,
    repo,
    num: i.number,
    url: safeUrl(i.html_url),
    title: fb ? rawTitle.slice(PREFIX.length).trim() : rawTitle,
    fb,
    from,
    sev: parseSeverity(labels),
    area: AREA[repo] || repo,
    st,
    reports,
    labels,
    assignee: i.assignee?.login || "",
    created: String(i.created_at || ""),
    updated: String(i.updated_at || ""),
    closed: i.closed_at || null,
    text,
  };
}

function cmpDesc(a, b) {
  const sa = String(a ?? "");
  const sb = String(b ?? "");
  return sa < sb ? 1 : sa > sb ? -1 : 0;
}

function cmpAsc(a, b) {
  const sa = String(a ?? "");
  const sb = String(b ?? "");
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function sortIssues(list, tab) {
  const copy = list.slice();
  if (tab === "todo") {
    copy.sort(
      (a, b) =>
        b.sev - a.sev ||
        b.reports - a.reports ||
        cmpDesc(a.created, b.created) ||
        cmpAsc(a.id, b.id)
    );
  } else {
    copy.sort((a, b) => cmpDesc(a.updated, b.updated) || cmpAsc(a.id, b.id));
  }
  return copy;
}

function computeAreas(rows, showDev) {
  return [...new Set(rows.filter((r) => showDev || r.fb).map((r) => r.area))].sort((a, b) =>
    a.localeCompare(b, "zh-CN")
  );
}

function filterIssues(rows, { showDev = false, area = "", sev = "", q = "" } = {}) {
  const areas = computeAreas(rows, showDev);
  const effectiveArea = area && areas.includes(area) ? area : "";
  const effectiveSev = parseSeverityFilter(sev);
  const needle = String(q || "").toLowerCase();
  const pool = rows.filter(
    (r) =>
      (showDev || r.fb) &&
      (!effectiveArea || r.area === effectiveArea) &&
      (effectiveSev === null || r.sev === effectiveSev) &&
      (!needle || (r.title + " " + r.text + " " + r.num).toLowerCase().includes(needle))
  );
  return { areas, effectiveArea, effectiveSev, pool };
}

async function gh(path, token, method = "GET", body, fetchImpl = fetch) {
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: "Bearer " + token,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const init = { method, headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let r;
  try {
    r = await fetchImpl("https://api.github.com" + path, init);
  } catch {
    throw new GhError("网络异常，暂时无法连接 GitHub，请稍后点刷新重试。", {
      status: 0,
      authInvalid: false,
    });
  }
  if (!r.ok) {
    let payload = null;
    try {
      payload = await r.json();
    } catch {
      payload = null;
    }
    const apiMsg = String(payload?.message || "");
    if (r.status === 401) {
      throw new GhError("令牌无效或已过期（401），请重新粘贴有效令牌。", {
        status: 401,
        authInvalid: true,
      });
    }
    const remaining = r.headers?.get?.("x-ratelimit-remaining");
    const retryAfter = r.headers?.get?.("retry-after") || null;
    const isRateLimited =
      r.status === 429 ||
      (r.status === 403 &&
        (remaining === "0" || Boolean(retryAfter) || /rate limit|abuse detection/i.test(apiMsg)));
    if (isRateLimited) {
      const waitHint = retryAfter ? `（约 ${retryAfter} 秒后重试）` : "，请稍等片刻再点刷新";
      throw new GhError(`GitHub 接口触发限流（${r.status}），你的令牌仍然有效${waitHint}。`, {
        status: r.status,
        authInvalid: false,
        rateLimited: true,
        retryAfter,
      });
    }
    if (method !== "GET" && (r.status === 403 || r.status === 404)) {
      throw new GhError(
        `当前令牌没有写入权限（${r.status}）。如需在这里修改状态，请确保令牌拥有 Issues: Read and write 权限。`,
        { status: r.status, authInvalid: false }
      );
    }
    if (r.status === 403 || r.status === 422) {
      throw new GhError(
        `当前令牌暂无权限读取 ${ORG} 的问题（${r.status}），请检查第 2、3 步的组织和权限设置。`,
        { status: r.status, authInvalid: false }
      );
    }
    throw new GhError(`GitHub 暂时连不上（${r.status}），请等一下点刷新。`, {
      status: r.status,
      authInvalid: false,
    });
  }
  if (r.status === 204) return null;
  return r.json();
}

function ago(t, now = Date.now()) {
  const s = (now - new Date(t).getTime()) / 1e3;
  if (!Number.isFinite(s) || s < 0) return day(t);
  if (s < 3600) return Math.max(1, (s / 60) | 0) + " 分钟前";
  if (s < 86400) return ((s / 3600) | 0) + " 小时前";
  if (s < 86400 * 30) return ((s / 86400) | 0) + " 天前";
  return day(t);
}

function day(t) {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function createController({ window, document, fetch: fetchImpl, sessionStorage, localStorage }) {
  const $ = (s) => document.querySelector(s);
  const demo = new URLSearchParams(window.location?.search || "").has("demo");

  let me = "";
  let rows = [];
  let tab = "todo";
  let q = "";
  let area = "";
  let sev = "";
  let showDev = false;
  let opened = "";
  let loadedAt = null;
  let composing = false;
  let loading = false;
  let acting = false;
  let lastAreasKey = "";
  let toastTimer = null;

  const TABS = [
    ["todo", "没人管", (r) => r.st === "open" && !r.assignee, "还没人认领的问题。严重的、被报多的排前面。"],
    ["mine", "我的", (r) => r.st === "open" && !!me && r.assignee === me, "记在你名下、还没修好的。"],
    ["doing", "在修", (r) => r.st === "open" && !!r.assignee, "已经有人负责的问题。"],
    ["fixed", "修好了", (r) => r.st === "fixed", "已经关闭并修复。"],
    ["no", "不修", (r) => r.st === "no", "决定不修，或者和别的问题重复。"],
    ["all", "全部", () => true, ""],
  ];

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v === undefined || v === null) continue;
        if (k === "className") node.className = v;
        else if (k === "textContent") node.textContent = v;
        else if (k === "dataset") {
          for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
        } else if (k.startsWith("on") && typeof v === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === "hidden" || k === "disabled" || k === "checked" || k === "selected") {
          node[k] = Boolean(v);
        } else if (k === "spellcheck") {
          node.spellcheck = Boolean(v);
          node.setAttribute("spellcheck", String(Boolean(v)));
        } else if (k === "value") {
          node.value = String(v);
          node.setAttribute("value", String(v));
        } else if (v !== false) {
          node.setAttribute(k, v === true ? "" : String(v));
        }
      }
    }
    for (const child of children) {
      if (child === undefined || child === null || child === false) continue;
      if (typeof child === "string" || typeof child === "number") {
        node.appendChild(document.createTextNode(String(child)));
      } else {
        node.appendChild(child);
      }
    }
    return node;
  }

  function getToken() {
    try {
      return sessionStorage?.getItem(KEY) || localStorage?.getItem(KEY) || "";
    } catch {
      return "";
    }
  }

  function setToken(token, remember) {
    try {
      sessionStorage?.removeItem(KEY);
      localStorage?.removeItem(KEY);
      if (remember) localStorage?.setItem(KEY, token);
      else sessionStorage?.setItem(KEY, token);
    } catch {
      // Ignore storage failures in restricted browsing contexts
    }
  }

  function clearToken() {
    try {
      sessionStorage?.removeItem(KEY);
      localStorage?.removeItem(KEY);
    } catch {
      // Ignore storage failures
    }
  }

  function hasShell() {
    return Boolean($("#list") && $("#q") && $("#area") && $("#sev"));
  }

  function toast(text) {
    let node = $("#toast");
    if (!node) {
      node = el("div", { id: "toast", role: "status", "aria-live": "polite" });
      document.body.appendChild(node);
    }
    node.textContent = text;
    node.className = "show";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.className = "";
    }, 2600);
    if (toastTimer && typeof toastTimer.unref === "function") toastTimer.unref();
  }

  function login(err) {
    const outBtn = $("#out");
    if (outBtn) outBtn.hidden = true;
    const whoEl = $("#who");
    if (whoEl) whoEl.textContent = "";
    lastAreasKey = "";

    const tkInput = el("input", {
      id: "tk",
      type: "password",
      placeholder: "粘贴到这里",
      "aria-label": "GitHub 个人访问令牌",
      autocomplete: "off",
      spellcheck: false,
    });
    const rememberInput = el("input", { id: "remember", type: "checkbox" });
    const submitBtn = el("button", { id: "go", type: "button", textContent: "进入" });

    const submit = () => {
      const t = tkInput.value.trim();
      if (!t) return;
      setToken(t, Boolean(rememberInput.checked));
      load();
    };
    submitBtn.addEventListener("click", submit);
    tkInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") submit();
    });

    const box = el(
      "div",
      { className: "login" },
      el("h1", { textContent: "登录" }),
      el("p", {
        textContent:
          "这里的问题都存在 GitHub 上。第一次用要一个 GitHub 钥匙（令牌），一分钟弄好：",
      }),
      el(
        "ol",
        null,
        el(
          "li",
          null,
          "点 ",
          el("a", {
            href: "https://github.com/settings/personal-access-tokens/new",
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: "这里新建",
          }),
          "，名字随便写"
        ),
        el(
          "li",
          null,
          "「Resource owner」选 ",
          el("b", { textContent: ORG }),
          "，「Repository access」选 ",
          el("b", { textContent: "All repositories" })
        ),
        el(
          "li",
          null,
          "「Permissions」里找到 ",
          el("b", { textContent: "Issues" }),
          "，选 ",
          el("b", { textContent: "Read and write" }),
          "（只想看就选 Read-only），点最下面的生成，复制那串字"
        )
      ),
      tkInput,
      el(
        "label",
        { className: "remember" },
        rememberInput,
        el("span", {
          textContent: "在这台电脑记住令牌（保存到 localStorage；公共或共享设备请勿勾选）",
        })
      ),
      err ? el("p", { className: "err", textContent: err }) : null,
      submitBtn,
      el("small", {
        textContent: "默认仅在当前标签页会话中保存（sessionStorage），关闭标签页后自动清除。",
      })
    );

    $("#app").replaceChildren(box);
  }

  function renderLoadError(message) {
    lastAreasKey = "";
    const outBtn = $("#out");
    if (outBtn) outBtn.hidden = demo || !getToken();

    const retryBtn = el("button", {
      id: "retry",
      type: "button",
      textContent: "重试",
      onClick: () => load(),
    });
    const switchBtn = demo
      ? null
      : el("button", {
          id: "switch-token",
          type: "button",
          className: "secondary",
          textContent: "更换令牌",
          onClick: () => {
            clearToken();
            login();
          },
        });

    const box = el(
      "div",
      { className: "login" },
      el("h1", { textContent: "暂时无法读取问题列表" }),
      el("p", { className: "err", textContent: message }),
      el("p", null, retryBtn, switchBtn),
      el("small", {
        textContent: "你的登录令牌已保留，未受本次错误影响；可直接点重试或更换令牌。",
      })
    );
    $("#app").replaceChildren(box);
  }

  function ensureShell() {
    if (hasShell()) return;
    lastAreasKey = "";

    const tabsEl = el("div", { className: "tabs", id: "tabs" });
    const hintEl = el("p", { className: "hint", id: "hint", hidden: true });
    const qInput = el("input", {
      type: "search",
      id: "q",
      placeholder: "搜问题，比如：传送石",
      "aria-label": "搜索问题",
      value: q,
    });
    const areaSelect = el("select", { id: "area", "aria-label": "按模块筛选" });
    const sevSelect = el(
      "select",
      { id: "sev", "aria-label": "按优先级筛选" },
      ...SEV_FILTER_OPTIONS.map(([val, text]) =>
        el("option", { value: val, selected: sev === val, textContent: text })
      )
    );
    sevSelect.value = sev;
    const reBtn = el("button", { id: "re", type: "button", textContent: "刷新" });
    const toolEl = el("div", { className: "tool" }, qInput, areaSelect, sevSelect, reBtn);
    const listEl = el("ul", { id: "list" });
    const loadedEl = el("span", { id: "loaded" });
    const devBtn = el("button", { id: "dev", type: "button" });
    const footEl = el("div", { className: "foot" }, loadedEl, devBtn);

    qInput.addEventListener("compositionstart", () => {
      composing = true;
    });
    qInput.addEventListener("compositionend", (e) => {
      composing = false;
      q = e.target.value;
      view();
    });
    qInput.addEventListener("input", (e) => {
      if (composing || e.isComposing) return;
      q = e.target.value;
      view();
    });
    areaSelect.addEventListener("change", (e) => {
      area = e.target.value;
      view();
    });
    sevSelect.addEventListener("change", (e) => {
      sev = e.target.value;
      view();
    });
    reBtn.addEventListener("click", () => {
      load();
    });
    devBtn.addEventListener("click", () => {
      showDev = !showDev;
      if (opened && !rows.some((r) => r.id === opened && (showDev || r.fb))) {
        opened = "";
      }
      view();
    });

    $("#app").replaceChildren(tabsEl, hintEl, toolEl, listEl, footEl);
  }

  function syncAreaSelect(areas) {
    const areaSelect = $("#area");
    if (!areaSelect) return;
    const key = areas.join("\0");
    if (key !== lastAreasKey) {
      const options = [el("option", { value: "", textContent: "全部模块" })];
      for (const a of areas) {
        options.push(el("option", { value: a, textContent: a }));
      }
      areaSelect.replaceChildren(...options);
      lastAreasKey = key;
    }
    areaSelect.value = area;
  }

  function buildIssueItem(r) {
    const isOpen = opened === r.id;
    const when =
      r.st === "fixed"
        ? day(r.closed || r.updated) + "修好"
        : r.st === "no"
          ? day(r.closed || r.updated) + "关闭"
          : ago(r.created);

    const sevMeta = SEV_META[r.sev] || null;
    const titleEl = el(
      "div",
      { className: "title" },
      sevMeta
        ? el("span", {
            className: sevMeta.cls,
            dataset: { sev: sevMeta.code },
            textContent: sevMeta.label,
          })
        : null,
      r.title
    );
    const mainEl = el(
      "div",
      { className: "main" },
      titleEl,
      isOpen ? null : el("div", { className: "peek", textContent: r.text.split("\n")[0] || "" })
    );

    const sideChildren = [r.area + " · "];
    if (r.reports > 1) {
      sideChildren.push(el("span", { className: "many", textContent: `${r.reports} 人报过` }));
      sideChildren.push(" · ");
    }
    sideChildren.push(when);
    const sideEl = el("div", { className: "side" }, ...sideChildren);

    const toggleRow = () => {
      opened = opened === r.id ? "" : r.id;
      view();
    };
    const rowEl = el(
      "div",
      {
        className: "row",
        role: "button",
        tabindex: "0",
        "aria-expanded": String(isOpen),
        onClick: toggleRow,
        onKeydown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            if (typeof e.preventDefault === "function") e.preventDefault();
            toggleRow();
          }
        },
      },
      mainEl,
      sideEl
    );

    const liChildren = [rowEl];
    if (isOpen) {
      const actNodes = [];
      const makeActBtn = (action, label, extraClass, onClickOverride) =>
        el("button", {
          type: "button",
          className: extraClass || "",
          disabled: acting,
          dataset: { a: action },
          textContent: label,
          onClick: onClickOverride || (() => act(action, r)),
        });

      if (r.st === "open") {
        if (!r.assignee || r.assignee !== me) {
          actNodes.push(makeActBtn("take", "我来修"));
        }
        const sevPick = el(
          "select",
          {
            id: "sev-pick",
            className: "sev-select",
            disabled: acting,
            "aria-label": "设置优先级",
          },
          ...SEV_PICK_OPTIONS.map(([val, text]) =>
            el("option", { value: val, selected: String(r.sev) === val, textContent: text })
          )
        );
        sevPick.value = String(r.sev);
        actNodes.push(
          el(
            "span",
            { className: "sev-group" },
            sevPick,
            makeActBtn("priority", "应用优先级", "", () => act("priority", r, Number(sevPick.value)))
          )
        );
        actNodes.push(makeActBtn("fixed", "修好了"));
        actNodes.push(makeActBtn("no", "不修"));
      } else {
        actNodes.push(makeActBtn("reopen", "重新打开"));
      }
      actNodes.push(el("span", { className: "msg", id: "msg", textContent: acting ? "正在保存…" : "" }));
      if (r.url) {
        actNodes.push(
          el("a", {
            className: "go",
            href: r.url,
            target: "_blank",
            rel: "noopener noreferrer",
            textContent: "在 GitHub 打开 ↗",
          })
        );
      }

      const moreEl = el(
        "div",
        { className: "more" },
        el("div", { className: "text", textContent: r.text || "（没有更多描述）" }),
        el(
          "div",
          { className: "facts" },
          el("span", { textContent: r.from }),
          el("span", { textContent: day(r.created) + "收到" }),
          el("span", { textContent: "负责人：" + (r.assignee || "还没有") }),
          el("span", { textContent: `${r.repo} #${r.num}` })
        ),
        el("div", { className: "acts" }, ...actNodes)
      );
      liChildren.push(moreEl);
    }

    return el(
      "li",
      { className: isOpen ? "open" : "", dataset: { id: r.id } },
      ...liChildren
    );
  }

  function view() {
    ensureShell();

    const { areas, effectiveArea, pool } = filterIssues(rows, { showDev, area, sev, q });
    area = effectiveArea;
    syncAreaSelect(areas);
    const sevSelect = $("#sev");
    if (sevSelect) sevSelect.value = sev;

    const currentTab = TABS.find((t) => t[0] === tab) || TABS[0];
    const list = sortIssues(pool.filter(currentTab[2]), tab);

    const tabsEl = $("#tabs");
    tabsEl.replaceChildren(
      ...TABS.map(([k, label, pred]) =>
        el(
          "button",
          {
            type: "button",
            dataset: { k },
            "aria-pressed": String(tab === k),
            onClick: () => {
              tab = k;
              opened = "";
              view();
            },
          },
          label,
          el("b", { textContent: String(pool.filter(pred).length) })
        )
      )
    );

    const hintEl = $("#hint");
    if (currentTab[3]) {
      hintEl.textContent = currentTab[3];
      hintEl.hidden = false;
    } else {
      hintEl.textContent = "";
      hintEl.hidden = true;
    }

    const listEl = $("#list");
    if (list.length) {
      listEl.replaceChildren(...list.map(buildIssueItem));
    } else {
      const emptyText =
        q || area || sev !== ""
          ? "没找到。换个词试试。"
          : tab === "todo"
            ? "没有没人管的问题。"
            : "这里是空的。";
      listEl.replaceChildren(el("li", { className: "empty", textContent: emptyText }));
    }

    const loadedEl = $("#loaded");
    loadedEl.textContent = loadedAt
      ? "数据读取于 " +
        loadedAt.toLocaleTimeString("zh-CN", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

    const devBtn = $("#dev");
    devBtn.textContent = showDev ? "只看玩家反馈" : "也显示开发组自己开的";
  }

  async function fetchAll(token) {
    const u = await gh("/user", token, "GET", undefined, fetchImpl);
    me = u.login || "";
    const whoEl = $("#who");
    if (whoEl) whoEl.textContent = me ? me + "　" : "";
    const out = [];
    for (let p = 1; p <= 10; p++) {
      const d = await gh(
        `/search/issues?q=${encodeURIComponent(`org:${ORG} is:issue`)}&sort=updated&order=desc&per_page=100&page=${p}`,
        token,
        "GET",
        undefined,
        fetchImpl
      );
      const items = Array.isArray(d?.items) ? d.items : [];
      out.push(...items);
      if (items.length < 100) break;
    }
    return out;
  }

  function setActionButtonsDisabled(disabled) {
    document.querySelectorAll(".acts button").forEach((btn) => {
      btn.disabled = disabled;
    });
    document.querySelectorAll(".acts select").forEach((sel) => {
      sel.disabled = disabled;
    });
  }

  async function act(a, r, targetSev) {
    if (acting || !r) return;
    const nowIso = new Date().toISOString();
    const nextMap = {
      take: { assignee: me || "你" },
      sev: { sev: 3 },
      priority: {},
      fixed: { st: "fixed", closed: nowIso },
      no: { st: "no", closed: nowIso },
      reopen: { st: "open", closed: null },
    };
    const next = nextMap[a];
    if (!next) return;

    let normalizedSev = null;
    let nextLabels = null;
    if (a === "priority") {
      normalizedSev = parseSeverityFilter(targetSev);
      if (normalizedSev === null) return;
      nextLabels = replacePriorityLabels(r.labels, normalizedSev);
    }

    const token = demo ? "" : getToken();
    if (!demo && !token) {
      clearToken();
      login("未找到登录令牌，请重新粘贴。");
      return;
    }

    acting = true;
    setActionButtonsDisabled(true);
    const msgEl = $("#msg");
    if (msgEl) {
      msgEl.className = "msg";
      msgEl.textContent = "正在保存…";
    }

    const path = `/repos/${ORG}/${encodeURIComponent(r.repo)}/issues/${encodeURIComponent(String(r.num))}`;
    try {
      if (!demo) {
        if (a === "take") {
          const res = await gh(path + "/assignees", token, "POST", { assignees: [me] }, fetchImpl);
          const assigned =
            res &&
            (res.assignee?.login === me ||
              (Array.isArray(res.assignees) && res.assignees.some((u) => u && u.login === me)));
          if (!assigned) {
            throw new GhError("指派未生效：当前账号可能不是该仓库协作者，无法指派给自己。", {
              status: 200,
              authInvalid: false,
            });
          }
        } else if (a === "sev") {
          await gh(path + "/labels", token, "POST", { labels: ["严重"] }, fetchImpl);
        } else if (a === "priority") {
          await gh(path + "/labels", token, "PUT", { labels: nextLabels }, fetchImpl);
        } else if (a === "fixed") {
          await gh(path, token, "PATCH", { state: "closed", state_reason: "completed" }, fetchImpl);
        } else if (a === "no") {
          await gh(
            path,
            token,
            "PATCH",
            { state: "closed", state_reason: "not_planned" },
            fetchImpl
          );
        } else if (a === "reopen") {
          await gh(path, token, "PATCH", { state: "open" }, fetchImpl);
        }
      }

      if (a === "sev") {
        r.sev = 3;
        if (!r.labels.includes("严重")) r.labels = [...r.labels, "严重"];
      } else if (a === "priority") {
        r.labels = nextLabels;
        r.sev = parseSeverity(nextLabels);
      } else {
        Object.assign(r, next);
      }
      r.updated = new Date().toISOString();

      const priorityLabel = SEV_META[normalizedSev]?.label || "未分级";
      const words = {
        take: "已经记在你名下，在「我的」里",
        sev: "已标为严重",
        priority: normalizedSev ? `已设为 ${priorityLabel}` : "已清除优先级",
        fixed: "已关闭，移到「修好了」",
        no: "已关闭，移到「不修」",
        reopen: "已重新打开",
      };
      if (a !== "sev" && a !== "priority") opened = "";
      acting = false;
      view();
      toast(words[a]);
    } catch (e) {
      acting = false;
      if (e && e.authInvalid) {
        clearToken();
        rows = [];
        opened = "";
        login(e.message);
        return;
      }
      setActionButtonsDisabled(false);
      const errText = e?.message || "保存失败，请稍后重试。";
      const curMsg = $("#msg");
      if (curMsg) {
        curMsg.className = "msg err";
        curMsg.textContent = errText;
      }
      toast(errText);
    }
  }

  async function load() {
    if (loading) return;
    loading = true;
    const reBtn = $("#re");
    if (reBtn) {
      reBtn.disabled = true;
      reBtn.textContent = "刷新中…";
    }
    try {
      let items;
      if (demo) {
        items = DEMO_ITEMS;
        me = "你";
        const whoEl = $("#who");
        if (whoEl) whoEl.textContent = "演示数据　";
        const outBtn = $("#out");
        if (outBtn) outBtn.hidden = true;
      } else {
        const t = getToken();
        if (!t) {
          login();
          return;
        }
        const outBtn = $("#out");
        if (outBtn) outBtn.hidden = false;
        if (!hasShell()) {
          $("#app").replaceChildren(
            el("p", { className: "empty", textContent: "正在从 GitHub 读取…" })
          );
        }
        items = await fetchAll(t);
      }
      rows = items
        .filter((i) => !i.pull_request)
        .map(shape)
        .filter((r) => !EXCLUDE.test(r.repo));
      loadedAt = new Date();
      view();
    } catch (e) {
      if (e && e.authInvalid) {
        clearToken();
        rows = [];
        opened = "";
        login(e.message);
      } else if (hasShell()) {
        toast(e?.message || "刷新失败，请稍后重试。");
      } else {
        renderLoadError(e?.message || "读取失败，请稍后重试。");
      }
    } finally {
      loading = false;
      const curRe = $("#re");
      if (curRe) {
        curRe.disabled = false;
        curRe.textContent = "刷新";
      }
    }
  }

  function logout() {
    clearToken();
    me = "";
    rows = [];
    tab = "todo";
    q = "";
    area = "";
    sev = "";
    showDev = false;
    opened = "";
    loadedAt = null;
    login();
  }

  function init() {
    const outBtn = $("#out");
    if (outBtn) outBtn.addEventListener("click", logout);
    return load();
  }

  return {
    init,
    load,
    view,
    act,
    login,
    logout,
    getState: () => ({
      me,
      rows,
      tab,
      q,
      area,
      sev,
      showDev,
      opened,
      composing,
      loading,
      acting,
      demo,
    }),
    setState: (patch) => {
      if ("me" in patch) me = patch.me;
      if ("rows" in patch) rows = patch.rows;
      if ("tab" in patch) tab = patch.tab;
      if ("q" in patch) q = patch.q;
      if ("area" in patch) area = patch.area;
      if ("sev" in patch) sev = patch.sev;
      if ("showDev" in patch) showDev = patch.showDev;
      if ("opened" in patch) opened = patch.opened;
    },
  };
}

const exported = {
  ORG,
  EXCLUDE,
  PREFIX,
  KEY,
  AREA,
  SEV_META,
  SEV_FILTER_OPTIONS,
  SEV_PICK_OPTIONS,
  DEMO_ITEMS,
  GhError,
  parseSeverity,
  parseSeverityFilter,
  replacePriorityLabels,
  safeUrl,
  shape,
  sortIssues,
  computeAreas,
  filterIssues,
  gh,
  ago,
  day,
  createController,
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = exported;
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  const controller = createController({
    window,
    document,
    fetch: window.fetch.bind(window),
    sessionStorage: window.sessionStorage,
    localStorage: window.localStorage,
  });
  controller.init();
}
