(function () {
  "use strict";
  var S = window.TgyySchema;
  var Gitee = window.TgyyGitee;
  var LS_ID = "tgyy-family-config.giteeGistId";
  var LS_TOKEN = "tgyy-family-config.giteeToken";
  var LS_REMEMBER = "tgyy-family-config.remember";
  var DEFAULT_GIST_ID = "zn5ca7qrjm26eltby8hvo60";

  var MORE_BOOLS = [
    { key: "appBootLaunch", label: "开机自动打开应用", hint: "建议给老人打开。设备本身也要允许自启；与「开机只启动后台服务」互斥。" },
    { key: "appBootSilentService", label: "开机只启动后台服务", hint: "开机后只在后台提供网页面板等服务，不打开界面。一般不用开。" },
    { key: "epgEnable", label: "启用节目单", hint: "" },
    { key: "epgSourceFollowIptv", label: "节目单跟随订阅源", hint: "有的订阅源会自带节目单地址。" },
    { key: "iptvSimilarChannelMerge", label: "合并相似频道", hint: "" },
    { key: "iptvPLTVToTVOD", label: "为运营商直播源开启回看", hint: "原「PLTV 转 TVOD」。" },
    { key: "iptvChannelFavoriteEnable", label: "启用频道收藏", hint: "已有的收藏内容会原样保留，本页不单独编辑收藏列表。" },
    { key: "iptvChannelFavoriteListVisible", label: "显示收藏列表", hint: "" },
    { key: "videoPlayerExtractHeaderFromLink", label: "从链接里读取请求头", hint: "支持地址后面用 |Name=Value 的写法。" },
  ];

  var state = {
    original: null,
    data: null,
    sources: [],
    extraLocal: null,
    extraAlias: null,
    more: {},
    dirty: false,
    busy: false,
    editIndex: null,
    editSource: null,
  };

  var $ = function (id) { return document.getElementById(id); };

  function toast(text, type) {
    var el = $("toast");
    el.textContent = text;
    el.className = "toast" + (type === "ok" ? " ok" : type === "err" ? " err" : "");
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function gistIdValue() {
    return S.extractGistId($("gist-id").value);
  }

  function tokenValue() {
    return ($("token").value || "").trim();
  }

  function persistCreds() {
    if ($("remember").checked) {
      localStorage.setItem(LS_REMEMBER, "1");
      localStorage.setItem(LS_ID, gistIdValue());
      localStorage.setItem(LS_TOKEN, tokenValue());
    } else {
      localStorage.removeItem(LS_REMEMBER);
      localStorage.removeItem(LS_ID);
      localStorage.removeItem(LS_TOKEN);
    }
  }

  function restoreCreds() {
    $("remember").checked = localStorage.getItem(LS_REMEMBER) !== "0";
    var savedId = localStorage.getItem(LS_ID);
    var savedToken = localStorage.getItem(LS_TOKEN);
    // 可改的默认片段 ID；令牌绝不以任何方式预填，只在用户本机曾经勾选「记住」时从 localStorage 恢复。
    $("gist-id").value = savedId || DEFAULT_GIST_ID;
    $("token").value = "";
    if (localStorage.getItem(LS_REMEMBER) === "1" || savedToken || savedId) {
      if (savedToken) $("token").value = savedToken;
      $("remember").checked = true;
    }
  }

  function setBusy(v) {
    state.busy = v;
    ["btn-load", "btn-create", "btn-list", "btn-blank", "btn-save", "btn-reload", "btn-add-source", "btn-export", "btn-import"].forEach(function (id) {
      var btn = $(id);
      if (btn) btn.disabled = v;
    });
  }

  function confirmLeave() {
    if (!state.dirty) return true;
    return window.confirm("还有未保存的修改，确定要放弃吗？");
  }

  function markDirty() {
    state.dirty = true;
    updateSticky();
  }

  function clearDirty() {
    state.dirty = false;
    updateSticky();
  }

  function updateSticky() {
    var bar = $("sticky");
    bar.hidden = !state.data;
    $("sticky-msg").innerHTML = state.dirty
      ? '<span class="dirty">有未保存的修改</span>'
      : "尚未改动，或已保存";
  }

  function showEditor(show) {
    ["status-card", "editor", "ua-card", "more-card", "io-card", "sticky"].forEach(function (id) {
      $(id).hidden = !show;
    });
  }

  function loadIntoForm(data) {
    state.original = S.clone(data);
    state.data = S.clone(data);
    state.sources = S.getSourceList(data).map(S.normalizeSource);
    state.extraLocal = data.extraLocalIptvSourceList ? S.clone(data.extraLocalIptvSourceList) : null;
    state.extraAlias = data.extraChannelNameAlias != null ? data.extraChannelNameAlias : null;
    var cfg = data.configs || {};
    $("global-ua").value = cfg.videoPlayerUserAgent != null ? cfg.videoPlayerUserAgent : S.DEFAULT_UA;
    $("global-headers").value = cfg.videoPlayerHeaders != null ? cfg.videoPlayerHeaders : "";
    state.more = {};
    MORE_BOOLS.forEach(function (f) {
      state.more[f.key] = Object.prototype.hasOwnProperty.call(cfg, f.key) ? !!cfg[f.key] : undefined;
    });
    state.more.iptvSourceCacheTime = Object.prototype.hasOwnProperty.call(cfg, "iptvSourceCacheTime")
      ? cfg.iptvSourceCacheTime
      : undefined;
    state.more.videoPlayerLoadTimeout = Object.prototype.hasOwnProperty.call(cfg, "videoPlayerLoadTimeout")
      ? cfg.videoPlayerLoadTimeout
      : undefined;
    state.more.networkRetryCount = Object.prototype.hasOwnProperty.call(cfg, "networkRetryCount")
      ? cfg.networkRetryCount
      : undefined;
    state.more.appStartupScreen = Object.prototype.hasOwnProperty.call(cfg, "appStartupScreen")
      ? cfg.appStartupScreen
      : undefined;
    state.more.videoPlayerProxy = Object.prototype.hasOwnProperty.call(cfg, "videoPlayerProxy")
      ? cfg.videoPlayerProxy
      : undefined;
    state.more.videoPlayerDns = Object.prototype.hasOwnProperty.call(cfg, "videoPlayerDns")
      ? cfg.videoPlayerDns
      : undefined;
    state.more.epgSourceList = cfg.epgSourceList && Array.isArray(cfg.epgSourceList.value)
      ? S.clone(cfg.epgSourceList.value)
      : undefined;
    renderAll();
    clearDirty();
    showEditor(true);
  }

  function collectEdits() {
    var edits = {
      iptvSourceList: { value: state.sources.map(function (s) { return S.clone(s); }) },
      videoPlayerUserAgent: $("global-ua").value,
      videoPlayerHeaders: $("global-headers").value,
    };
    Object.keys(state.more).forEach(function (k) {
      var v = state.more[k];
      if (v === undefined) return;
      if (k === "epgSourceList") edits.epgSourceList = { value: v };
      else edits[k] = v;
    });
    return edits;
  }

  function currentSaveData() {
    return S.mergeForSave(state.original || S.createInitialConfig(), collectEdits(), {
      syncFrom: S.SYNC_FROM_EDITOR,
      description: (state.data && state.data.description) || "家庭共享配置",
      version: state.original && state.original.version,
      extraLocalIptvSourceList: state.extraLocal || undefined,
      extraChannelNameAlias: state.extraAlias != null ? state.extraAlias : undefined,
    });
  }

  function renderStatus() {
    var d = state.data;
    if (!d) return;
    var parts = [];
    parts.push("<span>应用版本：" + escapeHtml(d.version || "未知") + "</span>");
    parts.push("<span>上次写入：" + escapeHtml(S.formatSyncAt(d.syncAt)) + "</span>");
    parts.push("<span>来自：" + escapeHtml(d.syncFrom || "未知") + "</span>");
    if (d.description) parts.push("<span>备注：" + escapeHtml(d.description) + "</span>");
    $("status-meta").innerHTML = parts.join("");
  }

  function sourceBadge(type) {
    var cls = { 1: "file", 2: "xtream", 3: "stalker", 4: "agg" }[Number(type)] || "";
    return '<span class="pill ' + cls + '">' + escapeHtml(S.sourceTypeLabel(type)) + "</span>";
  }

  function renderSources() {
    var box = $("source-list");
    if (!state.sources.length) {
      box.innerHTML = '<div class="empty">还没有订阅源。可以添加一条，或先在家里用网页面板把现有配置上传到 Gitee 后再读取。</div>';
      return;
    }
    box.innerHTML = state.sources.map(function (s, i) {
      var extra = [];
      if (s.httpUserAgent) extra.push("按源 UA：" + escapeHtml(s.httpUserAgent));
      if (s.httpHeaders) extra.push("已设按源请求头");
      if (s.autoRefresh) extra.push("自动刷新 " + escapeHtml(String(s.autoRefresh)) + " 小时");
      var urlLine = Number(s.sourceType) === 4
        ? "聚合 " + (s.aggregateSources && s.aggregateSources.length ? s.aggregateSources.length : 0) + " 条源"
        : (s.url || "（未填地址）");
      return (
        '<article class="source-card">' +
          "<header>" +
            "<div><h3>" + escapeHtml(s.name || "未命名") + " " + sourceBadge(s.sourceType) + "</h3>" +
            '<p class="source-url">' + escapeHtml(urlLine) + "</p></div>" +
          "</header>" +
          (extra.length ? '<div class="source-extra">' + extra.join(" · ") + "</div>" : "") +
          '<div class="source-ops actions">' +
            '<button type="button" class="btn ghost" data-edit="' + i + '">编辑</button>' +
            '<button type="button" class="btn ghost" data-up="' + i + '"' + (i === 0 ? " disabled" : "") + ">上移</button>" +
            '<button type="button" class="btn ghost" data-down="' + i + '"' + (i === state.sources.length - 1 ? " disabled" : "") + ">下移</button>" +
            '<button type="button" class="btn danger" data-del="' + i + '">删除</button>' +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function triSelect(id, label, hint, value, options) {
    var html = '<label class="field"><span>' + escapeHtml(label) + "</span><select id=\"" + id + "\">";
    html += '<option value="__unset__"' + (value === undefined ? " selected" : "") + ">不修改（没有这项就保持盒子原样）</option>";
    options.forEach(function (opt) {
      var sel = value !== undefined && String(value) === String(opt.value) ? " selected" : "";
      html += '<option value="' + escapeAttr(String(opt.value)) + '"' + sel + ">" + escapeHtml(opt.label) + "</option>";
    });
    html += "</select>";
    if (hint) html += '<span class="hint">' + escapeHtml(hint) + "</span>";
    html += "</label>";
    return html;
  }

  function renderMore() {
    var box = $("more-fields");
    var parts = [];
    parts.push("<h3 style=\"margin:8px 0 0;font-size:1rem;\">给老人的应用设置</h3>");
    MORE_BOOLS.slice(0, 2).forEach(function (f) {
      parts.push(triSelect("more-" + f.key, f.label, f.hint, state.more[f.key], [
        { value: "true", label: "开" },
        { value: "false", label: "关" },
      ]));
    });
    parts.push(triSelect("more-appStartupScreen", "打开应用时进入", "", state.more.appStartupScreen, S.STARTUP_SCREENS));

    parts.push("<h3 style=\"margin:8px 0 0;font-size:1rem;\">订阅源与节目单</h3>");
    parts.push(triSelect(
      "more-iptvSourceCacheTime",
      "订阅源多久更新一次",
      "存在文件里的是毫秒。默认常见为 1 小时。",
      state.more.iptvSourceCacheTime,
      S.CACHE_TIME_OPTIONS.map(function (ms) { return { value: String(ms), label: S.cacheTimeLabel(ms) }; })
    ));
    MORE_BOOLS.slice(2).forEach(function (f) {
      if (f.key === "videoPlayerExtractHeaderFromLink") return;
      parts.push(triSelect("more-" + f.key, f.label, f.hint, state.more[f.key], [
        { value: "true", label: "开" },
        { value: "false", label: "关" },
      ]));
    });
    parts.push(renderEpgList());

    parts.push("<h3 style=\"margin:8px 0 0;font-size:1rem;\">网络与播放</h3>");
    parts.push(triSelect("more-videoPlayerExtractHeaderFromLink", "从链接里读取请求头", "支持地址后面用 |Name=Value 的写法。", state.more.videoPlayerExtractHeaderFromLink, [
      { value: "true", label: "开" }, { value: "false", label: "关" },
    ]));
    parts.push(triSelect(
      "more-videoPlayerLoadTimeout",
      "多久打不开就换线路",
      "存在文件里的是毫秒。",
      state.more.videoPlayerLoadTimeout,
      S.LOAD_TIMEOUT_OPTIONS.map(function (ms) { return { value: String(ms), label: (ms / 1000) + " 秒" }; })
    ));
    var retryOpts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20, 30, 40, 50].map(function (n) {
      return { value: String(n), label: String(n) + " 次" };
    });
    parts.push(triSelect("more-networkRetryCount", "网络重试次数", "", state.more.networkRetryCount, retryOpts));
    parts.push(renderTextMore("more-videoPlayerProxy", "代理服务器", "http:// 或 socks5://，可带 user:pass@host:port", state.more.videoPlayerProxy));
    parts.push(renderTextMore("more-videoPlayerDns", "自定义 DNS", "没有这项就留着「不修改」。", state.more.videoPlayerDns));
    box.innerHTML = parts.join("");
    bindMoreFields();
  }

  function renderTextMore(id, label, hint, value) {
    var unset = value === undefined;
    return (
      '<label class="field"><span>' + escapeHtml(label) + "</span>" +
      '<select id="' + id + '-mode">' +
        '<option value="unset"' + (unset ? " selected" : "") + ">不修改</option>" +
        '<option value="set"' + (!unset ? " selected" : "") + ">使用下面填写的值</option>" +
      "</select>" +
      '<input type="text" id="' + id + '" ' + (unset ? "disabled" : "") + ' value="' + escapeAttr(unset ? "" : String(value)) + '" spellcheck="false">' +
      (hint ? '<span class="hint">' + escapeHtml(hint) + "</span>" : "") +
      "</label>"
    );
  }

  function renderEpgList() {
    var list = state.more.epgSourceList;
    var unset = list === undefined;
    var rows = (list || []).map(function (e, i) {
      return (
        '<div class="row two" data-epg="' + i + '">' +
          '<input type="text" data-epg-name="' + i + '" placeholder="名称" value="' + escapeAttr(e.name || "") + '">' +
          '<input type="text" data-epg-url="' + i + '" placeholder="地址" value="' + escapeAttr(e.url || "") + '">' +
        "</div>"
      );
    }).join("");
    return (
      '<div class="field"><span style="font-weight:600;color:var(--muted);font-size:0.9rem;">节目单地址列表</span>' +
      '<select id="more-epg-mode">' +
        '<option value="unset"' + (unset ? " selected" : "") + ">不修改</option>" +
        '<option value="set"' + (!unset ? " selected" : "") + ">使用下面的列表</option>" +
      "</select>" +
      '<div id="epg-rows" style="margin-top:8px;' + (unset ? "opacity:.5;pointer-events:none;" : "") + '">' +
        (rows || '<div class="hint">还没有节目单地址。</div>') +
        '<div class="actions"><button type="button" class="btn ghost" id="btn-add-epg">添加节目单</button></div>' +
      "</div>" +
      '<span class="hint">只编辑名称和地址；其他已有字段（格式、缓存、时区等）会保留。</span></div>'
    );
  }

  function parseTri(val, kind) {
    if (val === "__unset__") return undefined;
    if (kind === "bool") return val === "true";
    if (kind === "number") return Number(val);
    return val;
  }

  function bindMoreFields() {
    MORE_BOOLS.forEach(function (f) {
      var el = $("more-" + f.key);
      if (!el) return;
      el.addEventListener("change", function () {
        state.more[f.key] = parseTri(el.value, "bool");
        markDirty();
      });
    });
    [["iptvSourceCacheTime", "number"], ["videoPlayerLoadTimeout", "number"], ["networkRetryCount", "number"], ["appStartupScreen", "string"]].forEach(function (pair) {
      var el = $("more-" + pair[0]);
      if (!el) return;
      el.addEventListener("change", function () {
        state.more[pair[0]] = parseTri(el.value, pair[1] === "string" ? "string" : "number");
        markDirty();
      });
    });
    ["videoPlayerProxy", "videoPlayerDns"].forEach(function (key) {
      var mode = $("more-" + key + "-mode");
      var input = $("more-" + key);
      if (!mode || !input) return;
      mode.addEventListener("change", function () {
        if (mode.value === "unset") {
          state.more[key] = undefined;
          input.disabled = true;
        } else {
          input.disabled = false;
          state.more[key] = input.value;
        }
        markDirty();
      });
      input.addEventListener("input", function () {
        if (mode.value === "set") {
          state.more[key] = input.value;
          markDirty();
        }
      });
    });
    var epgMode = $("more-epg-mode");
    if (epgMode) {
      epgMode.addEventListener("change", function () {
        if (epgMode.value === "unset") state.more.epgSourceList = undefined;
        else if (!Array.isArray(state.more.epgSourceList)) state.more.epgSourceList = [];
        markDirty();
        renderMore();
      });
    }
    var addEpg = $("btn-add-epg");
    if (addEpg) {
      addEpg.addEventListener("click", function () {
        if (!Array.isArray(state.more.epgSourceList)) state.more.epgSourceList = [];
        state.more.epgSourceList.push({ name: "", url: "" });
        markDirty();
        renderMore();
      });
    }
    $("more-fields").querySelectorAll("[data-epg-name],[data-epg-url]").forEach(function (input) {
      input.addEventListener("input", function () {
        if (!Array.isArray(state.more.epgSourceList)) return;
        var i = Number(input.getAttribute("data-epg-name") || input.getAttribute("data-epg-url"));
        var item = state.more.epgSourceList[i];
        if (!item) return;
        if (input.hasAttribute("data-epg-name")) item.name = input.value;
        else item.url = input.value;
        markDirty();
      });
    });
  }

  function renderChecks() {
    if (!state.data) {
      $("check-box").innerHTML = "";
      return;
    }
    var r = S.validateCloudSyncData(currentSaveData());
    var items = r.errors.map(function (e) { return '<li class="err">' + escapeHtml(e) + "</li>"; })
      .concat(r.warnings.map(function (w) { return '<li class="warn">' + escapeHtml(w) + "</li>"; }));
    if (!items.length) {
      $("check-box").innerHTML = '<div class="callout ok">检查通过，可以保存。</div>';
    } else {
      $("check-box").innerHTML = (r.ok ? '<div class="callout warn">' : '<div class="callout danger">') +
        (r.ok ? "可以保存，但请先看这些提示：" : "还不能保存，请先处理：") +
        '<ul class="check-list">' + items.join("") + "</ul></div>";
    }
    return r;
  }

  function renderAll() {
    renderStatus();
    renderSources();
    renderMore();
    renderChecks();
    updateSticky();
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function escapeAttr(s) { return escapeHtml(s); }

  function openModal(html) {
    var box = $("modal");
    box.hidden = false;
    box.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + "</div>";
    box.querySelector(".modal").addEventListener("click", function (e) { e.stopPropagation(); });
    box.onclick = function () { closeModal(); };
  }
  function closeModal() {
    $("modal").hidden = true;
    $("modal").innerHTML = "";
    state.editIndex = null;
    state.editSource = null;
  }

  function sourceForm(src) {
    var typeOpts = S.SOURCE_TYPES.map(function (t) {
      return '<option value="' + t.value + '"' + (Number(src.sourceType) === t.value ? " selected" : "") + ">" + escapeHtml(t.label) + "</option>";
    }).join("");
    var protoOpts = S.SOURCE_PROTOCOLS.map(function (t) {
      return '<option value="' + escapeAttr(t.value) + '"' + ((src.protocol || "auto") === t.value ? " selected" : "") + ">" + escapeHtml(t.label) + "</option>";
    }).join("");
    var fmtOpts = S.XTREAM_FORMATS.map(function (t) {
      return '<option value="' + escapeAttr(t.value) + '"' + ((src.format || "m3u_plus") === t.value ? " selected" : "") + ">" + escapeHtml(t.label) + "</option>";
    }).join("");
    var type = Number(src.sourceType);
    var aggHtml = "";
    if (type === 4) {
      var candidates = state.sources.filter(function (c, i) {
        return i !== state.editIndex && Number(c.sourceType) !== 4;
      });
      var refs = src.aggregateSources || [];
      if (!candidates.length) {
        aggHtml = '<div class="hint">没有可以聚合的其他源。请先添加普通订阅源。</div>';
      } else {
        aggHtml = candidates.map(function (c, i) {
          var checked = refs.some(function (r) { return r.name === c.name && r.url === c.url; });
          return '<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-weight:500;">' +
            '<input type="checkbox" data-agg="' + i + '"' + (checked ? " checked" : "") + ">" +
            "<span>" + escapeHtml(c.name) + "<br><small>" + escapeHtml(c.url) + "</small></span></label>";
        }).join("");
      }
    }
    var fileNote = type === 1
      ? '<div class="callout warn">本地文件源的内容在电视本机路径上。远程换源更推荐把类型改成「网络链接」，把播放列表放到你能更新的地址。</div>'
      : "";
    return (
      "<h2>" + (state.editIndex == null ? "添加订阅源" : "编辑订阅源") + "</h2>" +
      fileNote +
      '<div class="stack">' +
        '<div class="row two">' +
          '<label class="field"><span class="req">名称</span><input id="s-name" value="' + escapeAttr(src.name || "") + '"></label>' +
          '<label class="field"><span>类型</span><select id="s-type">' + typeOpts + "</select></label>" +
        "</div>" +
        (type === 4
          ? '<div><div class="hint" style="margin-bottom:6px;">勾选要聚合的源，顺序按勾选的先后（也可保存后再调整列表顺序）。</div>' + aggHtml + "</div>"
          : '<label class="field"><span class="req">' + (type === 1 ? "电视上的文件路径" : "地址") + "</span><input id=\"s-url\" value=\"" + escapeAttr(src.url || "") + "\" placeholder=\"https://...\"></label>") +
        (type === 0
          ? '<label class="field"><span>网络协议</span><select id="s-protocol">' + protoOpts + "</select></label>"
          : "") +
        (type === 2
          ? '<div class="row two"><label class="field"><span>用户名</span><input id="s-user" value="' + escapeAttr(src.userName || "") + '"></label>' +
            '<label class="field"><span>密码</span><input id="s-pass" value="' + escapeAttr(src.password || "") + '"></label></div>' +
            '<label class="field"><span>输出格式</span><select id="s-format">' + fmtOpts + "</select></label>"
          : "") +
        (type === 3
          ? '<label class="field"><span>MAC</span><input id="s-mac" value="' + escapeAttr(src.mac || "") + '" placeholder="00:1A:79:00:00:00"></label>' +
            '<div class="row two"><label class="field"><span>用户名</span><input id="s-user" value="' + escapeAttr(src.userName || "") + '"></label>' +
            '<label class="field"><span>密码</span><input id="s-pass" value="' + escapeAttr(src.password || "") + '"></label></div>'
          : "") +
        '<label class="field"><span>按源 UA</span><input id="s-ua" value="' + escapeAttr(src.httpUserAgent || "") + '" placeholder="只对这一条源生效，可留空">' +
          '<span class="hint">拉取该源时使用；频道自己没有指定 UA 时，播放也沿用。</span></label>' +
        '<label class="field"><span>按源请求头（JSON）</span><textarea id="s-headers" placeholder=\'{"Referer":"https://example.com","Cookie":"k=v"}\'>' +
          escapeHtml(src.httpHeaders || "") + "</textarea>" +
          '<span class="hint">必须是 JSON 对象，和全局请求头的「每行一条」写法不同。</span></label>' +
        '<details class="accordion"><summary>这项源的更多选项</summary><div class="stack">' +
          '<label class="field"><span>代理</span><input id="s-proxy" value="' + escapeAttr(src.httpProxy || "") + '" placeholder="http://host:port 或 socks5://host:port"></label>' +
          '<div class="row two">' +
            '<label class="field"><span>这条源的节目单地址</span><input id="s-epg" value="' + escapeAttr(src.epg || "") + '"></label>' +
            '<label class="field"><span>自动刷新（小时，0 为关）</span><input id="s-refresh" type="number" min="0" step="1" value="' + escapeAttr(src.autoRefresh == null ? "" : String(src.autoRefresh)) + '"></label>' +
          "</div>" +
          (type === 0
            ? '<label class="field"><span>端口（可留空）</span><input id="s-port" type="number" min="1" max="65535" value="' + escapeAttr(src.port == null ? "" : String(src.port)) + '"></label>'
            : "") +
          '<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="s-nopreview"' + (src.disableChannelPreview ? " checked" : "") + "> 关闭频道预览</label>" +
          '<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="s-nodelay"' + (src.disableDelayDetection ? " checked" : "") + "> 关闭延迟检测</label>" +
          '<label class="field"><span>转换脚本 transformJs</span><textarea id="s-js" placeholder="一般不用填">' + escapeHtml(src.transformJs || "") + "</textarea></label>" +
        "</div></details>" +
      "</div>" +
      '<div class="actions"><button type="button" class="btn ghost" id="s-cancel">取消</button>' +
      '<button type="button" class="btn primary" id="s-ok">保存这条源</button></div>'
    );
  }

  function openSourceEditor(index) {
    state.editIndex = index;
    state.editSource = S.normalizeSource(index == null ? S.emptySource() : state.sources[index]);
    drawSourceModal();
  }

  function drawSourceModal() {
    openModal(sourceForm(state.editSource));
    $("s-cancel").onclick = function (e) { e.preventDefault(); closeModal(); };
    var typeSel = $("s-type");
    typeSel.onchange = function () {
      readSourceFormPartial();
      state.editSource.sourceType = Number(typeSel.value);
      drawSourceModal();
    };
    $("s-ok").onclick = function (e) {
      e.preventDefault();
      readSourceFormPartial();
      var draft = S.normalizeSource(state.editSource);
      var r = S.validateSource(draft, state.editIndex == null ? state.sources.length : state.editIndex, state.sources);
      if (!r.ok) {
        toast(r.errors[0], "err");
        return;
      }
      if (state.editIndex == null) state.sources.push(draft);
      else state.sources[state.editIndex] = draft;
      markDirty();
      closeModal();
      renderSources();
      renderChecks();
    };
  }

  function readSourceFormPartial() {
    var s = state.editSource;
    var val = function (id) { var el = $(id); return el ? el.value : ""; };
    var has = function (id) { return !!$(id); };
    if (has("s-name")) s.name = val("s-name");
    if (has("s-url")) s.url = val("s-url");
    if (has("s-protocol")) s.protocol = val("s-protocol");
    if (has("s-user")) s.userName = val("s-user");
    if (has("s-pass")) s.password = val("s-pass");
    if (has("s-format")) s.format = val("s-format");
    if (has("s-mac")) s.mac = val("s-mac");
    if (has("s-ua")) s.httpUserAgent = val("s-ua");
    if (has("s-headers")) s.httpHeaders = val("s-headers");
    if (has("s-proxy")) s.httpProxy = val("s-proxy");
    if (has("s-epg")) s.epg = val("s-epg");
    if (has("s-js")) s.transformJs = val("s-js");
    if (has("s-refresh")) s.autoRefresh = val("s-refresh") === "" ? undefined : Number(val("s-refresh"));
    if (has("s-port")) s.port = val("s-port") === "" ? undefined : Number(val("s-port"));
    if (has("s-nopreview")) s.disableChannelPreview = $("s-nopreview").checked;
    if (has("s-nodelay")) s.disableDelayDetection = $("s-nodelay").checked;
    if (Number(s.sourceType) === 4) {
      var candidates = state.sources.filter(function (c, i) {
        return i !== state.editIndex && Number(c.sourceType) !== 4;
      });
      s.aggregateSources = [];
      document.querySelectorAll("[data-agg]").forEach(function (cb) {
        if (cb.checked) {
          var c = candidates[Number(cb.getAttribute("data-agg"))];
          if (c) s.aggregateSources.push({ name: c.name, url: c.url });
        }
      });
    }
  }

  function needToken() {
    if (!tokenValue()) {
      toast("请先填写 Gitee 私人令牌", "err");
      return false;
    }
    return true;
  }

  function needId() {
    if (!gistIdValue()) {
      toast("请填写代码片段 ID，或改用「新建并保存到 Gitee」", "err");
      return false;
    }
    return true;
  }

  function doLoad() {
    if (!needToken() || !needId()) return;
    if (!confirmLeave()) return;
    persistCreds();
    setBusy(true);
    Gitee.pull(gistIdValue(), tokenValue())
      .then(function (res) {
        var r = S.validateCloudSyncData(res.data);
        loadIntoForm(res.data);
        toast(r.ok ? "已读取云端配置" : "已读取，但配置里有问题，请看页面下方的检查结果", r.ok ? "ok" : "err");
        if (!r.ok) renderChecks();
      })
      .catch(function (err) {
        toast(err.message || String(err), "err");
      })
      .then(function () { setBusy(false); });
  }

  function doSave(existingId) {
    if (!needToken()) return;
    if (!state.data && !state.original) {
      toast("请先读取或新建一份配置", "err");
      return;
    }
    var data = currentSaveData();
    var r = S.validateCloudSyncData(data);
    renderChecks();
    if (!r.ok) {
      toast(r.errors[0], "err");
      return;
    }
    persistCreds();
    setBusy(true);
    var id = existingId || gistIdValue();
    var job = id
      ? Gitee.push(id, tokenValue(), data, true).then(function () { return { id: id }; })
      : Promise.reject(new Error("没有代码片段 ID"));
    job.then(function (res) {
      $("gist-id").value = res.id;
      persistCreds();
      data.syncAt = data.syncAt || Date.now();
      loadIntoForm(data);
      toast("已保存到 Gitee。盒子下次打开应用后会用上。", "ok");
    }).catch(function (err) {
      toast(err.message || String(err), "err");
    }).then(function () { setBusy(false); });
  }

  function doCreate() {
    if (!needToken()) return;
    if (!confirmLeave()) return;
    var data = state.data ? currentSaveData() : S.createInitialConfig();
    if (!state.data) loadIntoForm(data);
    var r = S.validateCloudSyncData(data);
    if (!r.ok) {
      renderChecks();
      toast(r.errors[0], "err");
      return;
    }
    if (gistIdValue() && !window.confirm("将在 Gitee 新建一个私有代码片段。当前填写的 ID 不会被覆盖，除非新建成功后自动填入新 ID。要继续吗？")) return;
    persistCreds();
    setBusy(true);
    Gitee.create(tokenValue(), data, data.description || "天光云影家庭配置")
      .then(function (gist) {
        if (!gist || !gist.id) throw new Error("Gitee 没有返回代码片段 ID");
        $("gist-id").value = gist.id;
        persistCreds();
        loadIntoForm(data);
        toast("已新建私有代码片段。请把这个 ID 填到电视上：" + gist.id, "ok");
        window.alert("新建成功。请把下面这个代码片段 ID 抄到家里盒子的「备份与同步 → Gitee 代码片段」里：\n\n" + gist.id);
      })
      .catch(function (err) {
        toast(err.message || String(err), "err");
      })
      .then(function () { setBusy(false); });
  }

  function doList() {
    if (!needToken()) return;
    persistCreds();
    setBusy(true);
    Gitee.listGists(tokenValue(), 1, 30)
      .then(function (list) {
        if (!Array.isArray(list) || !list.length) {
          toast("这个账号下还没有代码片段。可以用「新建并保存到 Gitee」。", "err");
          return;
        }
        var items = list.map(function (g) {
          var has = g.files && g.files["all_configs.json"];
          var title = g.description || "(无备注)";
          return '<button type="button" class="gist-item" data-gid="' + escapeAttr(g.id) + '">' +
            "<strong>" + escapeHtml(title) + (has ? " · 含 all_configs.json" : "") + "</strong>" +
            "<small>" + escapeHtml(g.id) + (g.html_url ? " · " + escapeHtml(g.html_url) : "") + "</small></button>";
        }).join("");
        openModal("<h2>选择一个代码片段</h2><div class=\"stack\">" + items + "</div>" +
          '<div class="actions"><button type="button" class="btn ghost" id="s-cancel">取消</button></div>');
        $("s-cancel").onclick = function () { closeModal(); };
        document.querySelectorAll("[data-gid]").forEach(function (btn) {
          btn.onclick = function () {
            $("gist-id").value = btn.getAttribute("data-gid");
            closeModal();
            doLoad();
          };
        });
      })
      .catch(function (err) {
        toast(err.message || String(err), "err");
      })
      .then(function () { setBusy(false); });
  }

  function doBlank() {
    if (!confirmLeave()) return;
    loadIntoForm(S.createInitialConfig());
    toast("已在本地新建一份空白配置。填好源之后，再保存或新建到 Gitee。", "ok");
  }

  function doExport() {
    if (!state.data) return;
    var data = currentSaveData();
    var blob = new Blob([S.prettyJson(data)], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "all_configs.json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function doImportFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        var r = S.validateCloudSyncData(data);
        if (!S.isPlainObject(data)) throw new Error("不是 JSON 对象");
        loadIntoForm(data);
        markDirty();
        toast(r.ok ? "已导入。确认无误后再保存到 Gitee。" : "已导入，但有问题，请看检查结果。", r.ok ? "ok" : "err");
      } catch (e) {
        toast("无法导入：" + (e.message || e), "err");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  $("btn-load").onclick = doLoad;
  $("btn-create").onclick = doCreate;
  $("btn-list").onclick = doList;
  $("btn-blank").onclick = doBlank;
  $("btn-save").onclick = function () { doSave(); };
  $("btn-reload").onclick = doLoad;
  $("btn-add-source").onclick = function () { openSourceEditor(null); };
  $("btn-export").onclick = doExport;
  $("btn-import").onclick = function () { $("import-file").click(); };
  $("import-file").onchange = function () {
    if (this.files && this.files[0]) doImportFile(this.files[0]);
    this.value = "";
  };
  $("toggle-token").onclick = function () {
    var input = $("token");
    var hide = input.type === "text";
    input.type = hide ? "password" : "text";
    this.textContent = hide ? "显示" : "隐藏";
  };
  $("gist-id").addEventListener("blur", function () {
    var id = S.extractGistId(this.value);
    if (id && id !== this.value.trim()) this.value = id;
  });
  $("global-ua").addEventListener("input", markDirty);
  $("global-headers").addEventListener("input", function () { markDirty(); renderChecks(); });
  $("source-list").addEventListener("click", function (e) {
    var btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.edit != null) openSourceEditor(Number(btn.dataset.edit));
    if (btn.dataset.del != null) {
      var i = Number(btn.dataset.del);
      var name = state.sources[i] && state.sources[i].name;
      if (!window.confirm("删除订阅源「" + (name || "未命名") + "」？")) return;
      state.sources.splice(i, 1);
      markDirty();
      renderSources();
      renderChecks();
    }
    if (btn.dataset.up != null) {
      var u = Number(btn.dataset.up);
      if (u > 0) {
        var tmp = state.sources[u - 1];
        state.sources[u - 1] = state.sources[u];
        state.sources[u] = tmp;
        markDirty();
        renderSources();
      }
    }
    if (btn.dataset.down != null) {
      var d = Number(btn.dataset.down);
      if (d < state.sources.length - 1) {
        var tmp2 = state.sources[d + 1];
        state.sources[d + 1] = state.sources[d];
        state.sources[d] = tmp2;
        markDirty();
        renderSources();
      }
    }
  });
  $("remember").addEventListener("change", function () {
    if (!$("remember").checked) {
      localStorage.setItem(LS_REMEMBER, "0");
      localStorage.removeItem(LS_ID);
      localStorage.removeItem(LS_TOKEN);
    } else persistCreds();
  });
  window.addEventListener("beforeunload", function (e) {
    if (!state.dirty) return;
    e.preventDefault();
    e.returnValue = "";
  });

  restoreCreds();
})();
