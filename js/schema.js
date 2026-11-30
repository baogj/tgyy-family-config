/**
 * 天光云影（维护版 mytv-android）云同步 all_configs.json 的字段与校验。
 * 字段名对齐 mytv-panel/src/app/api.ts 的 CloudSyncData / AppConfigs / IptvSource，
 * 以及官方文档「同步哪些内容 / 不同步」。不要虚构字段。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TgyySchema = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FILE_NAME = "all_configs.json";
  var SYNC_FROM_EDITOR = "家庭配置页";
  var DEFAULT_UA = "Mytv.Android";
  var HOUR_MS = 60 * 60 * 1000;
  var SECOND_MS = 1000;

  /** 订阅源类型，数值对齐面板 subscribe-source-dialog */
  var SOURCE_TYPES = [
    { value: 0, label: "网络链接" },
    { value: 1, label: "本地文件" },
    { value: 2, label: "Xtream" },
    { value: 3, label: "Stalker" },
    { value: 4, label: "聚合" },
  ];

  var SOURCE_PROTOCOLS = [
    { value: "auto", label: "自动" },
    { value: "http", label: "HTTP" },
    { value: "ftp", label: "FTP" },
    { value: "ftps", label: "FTPS" },
    { value: "smb", label: "SMB" },
    { value: "webdav", label: "WebDAV" },
    { value: "webdavs", label: "WebDAV (HTTPS)" },
  ];

  var XTREAM_FORMATS = [
    { value: "m3u_plus", label: "M3U Plus" },
    { value: "m3u", label: "M3U" },
  ];

  var STARTUP_SCREENS = [
    { value: "Dashboard", label: "首页" },
    { value: "Live", label: "直播" },
    { value: "EpgGuide", label: "节目单" },
    { value: "Channels", label: "全部频道" },
    { value: "Favorites", label: "收藏" },
    { value: "Search", label: "搜索" },
    { value: "MultiView", label: "多屏同播" },
  ];

  /** 缓存时间存在文件里是毫秒。0=不缓存；超大数字视为永久。 */
  var CACHE_TIME_OPTIONS = (function () {
    var list = [];
    var h;
    for (h = 0; h <= 23; h++) list.push(h * HOUR_MS);
    var d;
    for (d = 1; d <= 15; d++) list.push(d * 24 * HOUR_MS);
    return list;
  })();

  var LOAD_TIMEOUT_OPTIONS = [1, 2, 3, 4, 5, 10, 15, 20, 25, 30, 45, 60].map(function (s) {
    return s * SECOND_MS;
  });

  /**
   * 官方文档明确「不同步」的配置项。
   * 保存时从将要上传的 configs 里去掉，避免覆盖各台盒子自己的解码器、字幕、当前源等。
   * 未列出的未知字段一律保留。
   */
  var UNSYNCED_CONFIG_KEYS = [
    // 播放内核与解码
    "globalVideoPlayerCore",
    "globalVideoPlayerForceSoftDecode",
    "globalVideoPlayerMedia3SoftDecodeAudioOnly",
    "videoPlayerMedia3Tunneled",
    "videoPlayerSurfaceRecreateCompat",
    "videoPlayerDecoderConfig",
    "videoPlayerDecoderConfigRegexList",
    // 画质增强（超分 / 插帧 / AI 后端）
    "globalVideoPlayerSuperResolution",
    "globalVideoPlayerSuperResolutionMode",
    "globalVideoPlayerFrameInterpolation",
    "globalVideoPlayerFrameInterpolationMode",
    "globalVideoPlayerInterpolationTargetFps",
    "globalVideoPlayerAiExecutionBackend",
    // WebView 内核
    "webViewCore",
    "replaceSystemWebView",
    // AI 实时字幕与翻译（全部设置、模型、凭据）
    "videoPlayerRealTimeASR",
    "videoPlayerASRModel",
    "videoPlayerASRTranslationEngine",
    "videoPlayerASRTranslationTargetLang",
    "videoPlayerASRTranslationTencentSecretId",
    "videoPlayerASRTranslationTencentSecretKey",
    "videoPlayerASRTranslationBaiduAppId",
    "videoPlayerASRTranslationBaiduSecretKey",
    "videoPlayerASRTranslationMTranServerUrl",
    "videoPlayerASRTranslationMTranServerToken",
    "videoPlayerASRTranslationYoudaoAppKey",
    "videoPlayerASRTranslationYoudaoAppSecret",
    "videoPlayerASRTranslationMicrosoftKey",
    "videoPlayerASRTranslationMicrosoftRegion",
    "videoPlayerASRTranslationFontScale",
    "videoPlayerASRTranslationHideOriginal",
    "videoPlayerASRTranslationColor",
    "videoPlayerASRTranslationPosition",
    "videoPlayerASRTranslationLlmEndpoint",
    "videoPlayerASRTranslationLlmProtocol",
    "videoPlayerASRTranslationLlmApiKey",
    "videoPlayerASRTranslationLlmModel",
    "videoPlayerASRTranslationLlmUa",
    "videoPlayerASRTranslationLlmThinking",
    "videoPlayerASRMode",
    "videoPlayerASRLeadTimeMs",
    "videoPlayerASRAutoStreamingFallback",
    "videoPlayerASRSilenceThresholdMs",
    "videoPlayerASRVadType",
    "videoPlayerASRGeminiApiKey",
    "videoPlayerASRGeminiEndpoint",
    "videoPlayerASRAliyunApiKey",
    "videoPlayerASRAliyunEndpoint",
    "videoPlayerASRSonioxApiKey",
    // 最近观看、当前选中的订阅源、最后播放位置
    "iptvChannelHistoryList",
    "iptvSourceCurrentIdx",
    "iptvChannelLastPlay",
    "iptvChannelLastPlayLineIdx",
    // 焦点优化，以及云同步「存到哪里」与「打开应用时自动恢复」
    "uiFocusOptimize",
    "cloudSyncAutoPull",
    "cloudSyncProvider",
    "cloudSyncGithubGistId",
    "cloudSyncGithubGistToken",
    "cloudSyncGiteeGistId",
    "cloudSyncGiteeGistToken",
    "cloudSyncNetworkUrl",
    "cloudSyncLocalFilePath",
    "cloudSyncWebDavUrl",
    "cloudSyncWebDavUsername",
    "cloudSyncWebDavPassword",
  ];

  var UNSYNCED_SET = {};
  UNSYNCED_CONFIG_KEYS.forEach(function (k) {
    UNSYNCED_SET[k] = true;
  });

  var IPTV_SOURCE_KEYS = [
    "name",
    "url",
    "sourceType",
    "aggregateSources",
    "userName",
    "password",
    "format",
    "transformJs",
    "httpUserAgent",
    "httpHeaders",
    "httpProxy",
    "mac",
    "protocol",
    "port",
    "epg",
    "disableChannelPreview",
    "disableDelayDetection",
    "autoRefresh",
  ];

  function sourceTypeLabel(value) {
    var found = SOURCE_TYPES.filter(function (t) {
      return t.value === Number(value);
    })[0];
    return found ? found.label : "未知类型";
  }

  function createInitialConfig() {
    return {
      version: "family-config",
      syncAt: Date.now(),
      syncFrom: SYNC_FROM_EDITOR,
      description: "家庭共享配置",
      configs: {
        iptvSourceList: { value: [] },
        videoPlayerUserAgent: DEFAULT_UA,
        videoPlayerHeaders: "",
      },
    };
  }

  function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  /**
   * 从 Gitee 代码片段网址或粘贴内容里取出 ID（网址最后一段）。
   */
  function extractGistId(input) {
    if (input == null) return "";
    var text = String(input).trim();
    if (!text) return "";
    text = text.split("#")[0].split("?")[0].replace(/\/+$/, "");
    var parts = text.split("/");
    var last = parts[parts.length - 1] || "";
    return last.trim();
  }

  /**
   * 按源自定义请求头：官方格式是 JSON 对象，例如 {"Referer":"https://a.com","Cookie":"k=v"}
   */
  function validateSourceHeaders(text) {
    if (text == null || String(text).trim() === "") return { ok: true, value: "" };
    var raw = String(text).trim();
    try {
      var parsed = JSON.parse(raw);
      if (!isPlainObject(parsed) || Array.isArray(parsed)) {
        return { ok: false, error: "按源请求头必须是 JSON 对象，例如 {\"Referer\":\"https://a.com\"}" };
      }
      return { ok: true, value: JSON.stringify(parsed) };
    } catch (e) {
      return { ok: false, error: "按源请求头不是合法 JSON：" + (e && e.message ? e.message : e) };
    }
  }

  /**
   * 全局附加请求头：官方格式是每行一条「Key: Value」，不是 JSON。
   */
  function validateGlobalHeaders(text) {
    if (text == null || String(text).trim() === "") return { ok: true, value: "" };
    var raw = String(text).trim();
    if (raw.charAt(0) === "{" || raw.charAt(0) === "[") {
      return { ok: false, error: "全局请求头不是 JSON，请按每行一条「名称: 值」填写。JSON 对象只用在按源请求头里。" };
    }
    var lines = String(text).split(/\r?\n/);
    var issues = [];
    lines.forEach(function (line, i) {
      var t = line.trim();
      if (!t) return;
      var idx = t.indexOf(":");
      var name = idx > 0 ? t.slice(0, idx).trim() : "";
      var value = idx > 0 ? t.slice(idx + 1).trim() : "";
      if (!name || !value || /\s/.test(name) || /[{}"]/.test(name)) {
        issues.push("第 " + (i + 1) + " 行不是「名称: 值」格式");
      }
    });
    if (issues.length) return { ok: false, error: issues.join("；") };
    return { ok: true, value: String(text) };
  }

  function validateSource(source, index, allSources) {
    var errors = [];
    var warnings = [];
    var n = (index == null ? "" : "第 " + (index + 1) + " 条源：");
    if (!isPlainObject(source)) {
      errors.push(n + "不是对象");
      return { ok: false, errors: errors, warnings: warnings };
    }
    var name = source.name == null ? "" : String(source.name).trim();
    if (!name) errors.push(n + "请填写名称");

    var type = Number(source.sourceType);
    if (!SOURCE_TYPES.some(function (t) { return t.value === type; })) {
      errors.push(n + "订阅源类型无效");
    }

    if (type === 4) {
      var refs = source.aggregateSources;
      if (!Array.isArray(refs) || refs.length === 0) {
        errors.push(n + "聚合配置至少要勾选一条其他订阅源");
      } else {
        refs.forEach(function (ref, ri) {
          if (!isPlainObject(ref) || !ref.name || !ref.url) {
            errors.push(n + "聚合成员 " + (ri + 1) + " 需要名称和地址");
          }
        });
      }
    } else {
      var url = source.url == null ? "" : String(source.url).trim();
      if (!url) errors.push(n + (type === 1 ? "请填写电视上的文件路径" : "请填写地址"));
    }

    if (type === 2) {
      if (source.format && source.format !== "m3u_plus" && source.format !== "m3u") {
        errors.push(n + "Xtream 输出格式只能是 m3u_plus 或 m3u");
      }
    }

    if (source.httpHeaders) {
      var hv = validateSourceHeaders(source.httpHeaders);
      if (!hv.ok) errors.push(n + hv.error);
    }

    if (source.port != null && source.port !== "") {
      var port = Number(source.port);
      if (!Number.isFinite(port) || port < 1 || port > 65535) {
        errors.push(n + "端口应在 1–65535 之间");
      }
    }

    if (source.autoRefresh != null && source.autoRefresh !== "") {
      var ar = Number(source.autoRefresh);
      if (!Number.isFinite(ar) || ar < 0) errors.push(n + "自动刷新应为 0 或正数（单位：小时）");
    }

    if (type === 1) {
      warnings.push(n + "本地文件源的内容保存在电视本机路径上。远程换源更推荐改成「网络链接」。");
    }

    if (Array.isArray(allSources) && type !== 4) {
      var dup = allSources.some(function (other, oi) {
        return oi !== index && other && other.name === source.name && other.url === source.url;
      });
      if (dup) warnings.push(n + "与列表里另一条源的名称和地址相同");
    }

    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  function getSourceList(data) {
    var configs = data && data.configs;
    var list = configs && configs.iptvSourceList && configs.iptvSourceList.value;
    return Array.isArray(list) ? list : [];
  }

  function validateCloudSyncData(data) {
    var errors = [];
    var warnings = [];
    if (!isPlainObject(data)) {
      return { ok: false, errors: ["配置不是 JSON 对象"], warnings: warnings };
    }
    if (data.configs != null && !isPlainObject(data.configs)) {
      errors.push("configs 必须是对象");
    }
    var configs = isPlainObject(data.configs) ? data.configs : {};
    var listWrapper = configs.iptvSourceList;
    if (listWrapper != null) {
      if (!isPlainObject(listWrapper) || !Array.isArray(listWrapper.value)) {
        errors.push("订阅源列表的格式应为 { \"value\": [ ... ] }");
      } else {
        listWrapper.value.forEach(function (src, i) {
          var r = validateSource(src, i, listWrapper.value);
          errors.push.apply(errors, r.errors);
          warnings.push.apply(warnings, r.warnings);
        });
        if (listWrapper.value.length === 0) {
          warnings.push("订阅源列表目前是空的。盒子恢复后可能没有可看的频道。");
        }
        if (listWrapper.value.length > 1) {
          warnings.push(
            "官方文档写明「当前选中的订阅源」不会同步。远程换源时，请直接改现有源的地址，或列表里只保留要看的那一条。"
          );
        }
      }
    }
    if (configs.videoPlayerHeaders != null) {
      var gh = validateGlobalHeaders(configs.videoPlayerHeaders);
      if (!gh.ok) errors.push(gh.error);
    }
    var unsyncedPresent = Object.keys(configs).filter(function (k) {
      return UNSYNCED_SET[k];
    });
    if (unsyncedPresent.length) {
      warnings.push(
        "文件里含有官方不同步的项（" +
          unsyncedPresent.join("、") +
          "），保存到 Gitee 时会去掉，以免覆盖各台盒子自己的设置。"
      );
    }
    if (data.syncAt != null && !Number.isFinite(Number(data.syncAt))) {
      errors.push("syncAt 应为时间戳数字");
    }
    return { ok: errors.length === 0, errors: errors, warnings: warnings };
  }

  /**
   * 把编辑结果写回原文件：保留未展示的已有字段，去掉官方不同步的项。
   * edits 是要写入 configs 的字段（例如 iptvSourceList、videoPlayerUserAgent）。
   */
  function mergeForSave(original, edits, meta) {
    var base = isPlainObject(original) ? clone(original) : createInitialConfig();
    if (!isPlainObject(base.configs)) base.configs = {};
    var configs = base.configs;
    var key;
    if (isPlainObject(edits)) {
      for (key in edits) {
        if (!Object.prototype.hasOwnProperty.call(edits, key)) continue;
        if (UNSYNCED_SET[key]) continue;
        if (edits[key] === undefined) continue;
        configs[key] = clone(edits[key]);
      }
    }
    UNSYNCED_CONFIG_KEYS.forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(configs, k)) delete configs[k];
    });
    meta = meta || {};
    base.syncAt = typeof meta.syncAt === "number" ? meta.syncAt : Date.now();
    base.syncFrom = meta.syncFrom || SYNC_FROM_EDITOR;
    if (meta.description != null) base.description = meta.description;
    if (meta.version) base.version = meta.version;
    else if (!base.version) base.version = "family-config";
    if (meta.extraLocalIptvSourceList !== undefined) {
      base.extraLocalIptvSourceList = meta.extraLocalIptvSourceList;
    }
    if (meta.extraChannelNameAlias !== undefined) {
      base.extraChannelNameAlias = meta.extraChannelNameAlias;
    }
    return base;
  }

  function normalizeSource(source) {
    var s = isPlainObject(source) ? clone(source) : {};
    if (s.name == null) s.name = "";
    if (s.url == null) s.url = "";
    if (s.sourceType == null || s.sourceType === "") s.sourceType = 0;
    else s.sourceType = Number(s.sourceType);
    if (s.protocol == null || s.protocol === "") s.protocol = "auto";
    if (s.sourceType === 2 && !s.format) s.format = "m3u_plus";
    if (s.sourceType === 4) {
      if (!Array.isArray(s.aggregateSources)) s.aggregateSources = [];
      s.url = s.url || "";
    }
    return s;
  }

  function emptySource() {
    return normalizeSource({
      name: "",
      url: "",
      sourceType: 0,
      protocol: "auto",
      httpUserAgent: "",
      httpHeaders: "",
    });
  }

  function formatSyncAt(ms) {
    var n = Number(ms);
    if (!Number.isFinite(n) || n <= 0) return "尚未上传";
    try {
      return new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(new Date(n)) + "（北京时间）";
    } catch (e) {
      return new Date(n).toLocaleString("zh-CN");
    }
  }

  function cacheTimeLabel(ms) {
    var n = Number(ms);
    if (!Number.isFinite(n) || n === 0) return "不缓存";
    if (n >= Number.MAX_SAFE_INTEGER / 2) return "永久";
    if (n % (24 * HOUR_MS) === 0) {
      var days = n / (24 * HOUR_MS);
      return days + " 天";
    }
    if (n % HOUR_MS === 0) {
      var hours = n / HOUR_MS;
      return hours + " 小时";
    }
    return Math.round(n / 60000) + " 分钟";
  }

  function prettyJson(data) {
    return JSON.stringify(data, null, 2) + "\n";
  }

  return {
    FILE_NAME: FILE_NAME,
    SYNC_FROM_EDITOR: SYNC_FROM_EDITOR,
    DEFAULT_UA: DEFAULT_UA,
    HOUR_MS: HOUR_MS,
    SECOND_MS: SECOND_MS,
    SOURCE_TYPES: SOURCE_TYPES,
    SOURCE_PROTOCOLS: SOURCE_PROTOCOLS,
    XTREAM_FORMATS: XTREAM_FORMATS,
    STARTUP_SCREENS: STARTUP_SCREENS,
    CACHE_TIME_OPTIONS: CACHE_TIME_OPTIONS,
    LOAD_TIMEOUT_OPTIONS: LOAD_TIMEOUT_OPTIONS,
    UNSYNCED_CONFIG_KEYS: UNSYNCED_CONFIG_KEYS,
    IPTV_SOURCE_KEYS: IPTV_SOURCE_KEYS,
    sourceTypeLabel: sourceTypeLabel,
    createInitialConfig: createInitialConfig,
    isPlainObject: isPlainObject,
    clone: clone,
    extractGistId: extractGistId,
    validateSourceHeaders: validateSourceHeaders,
    validateGlobalHeaders: validateGlobalHeaders,
    validateSource: validateSource,
    getSourceList: getSourceList,
    validateCloudSyncData: validateCloudSyncData,
    mergeForSave: mergeForSave,
    normalizeSource: normalizeSource,
    emptySource: emptySource,
    formatSyncAt: formatSyncAt,
    cacheTimeLabel: cacheTimeLabel,
    prettyJson: prettyJson,
  };
});
