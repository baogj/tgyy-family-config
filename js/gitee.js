/**
 * 只请求 Gitee 官方 API（https://gitee.com/api/v5/gists）。
 * 对接方式与原版 GiteeGistSyncRepository 一致：
 * 代码片段里的文件名是 all_configs.json；
 * 令牌以 access_token 放在查询参数（读取）或 JSON 正文（写入），不使用 Authorization 头。
 * 令牌不会发到 Gitee 以外的任何地址。
 */
(function (root) {
  "use strict";
  var API = "https://gitee.com/api/v5";

  function joinUrl(base, query) {
    var parts = [];
    Object.keys(query).forEach(function (k) {
      if (query[k] == null || query[k] === "") return;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(query[k]));
    });
    return parts.length ? base + (base.indexOf("?") >= 0 ? "&" : "?") + parts.join("&") : base;
  }

  function parseError(status, body) {
    var msg = "Gitee 返回 " + status;
    try {
      var j = JSON.parse(body);
      if (j && (j.message || j.error || j.msg)) {
        msg += "：" + (j.message || j.error || j.msg);
      }
    } catch (e) {
      if (body) msg += "：" + String(body).slice(0, 200);
    }
    if (status === 401) msg += "。请检查私人令牌是否有效，以及是否勾选了 gists 权限。";
    if (status === 404) msg += "。请检查代码片段 ID 是否填对，以及令牌是否属于创建该片段的账号。";
    if (status === 403) msg += "。可能没有权限访问这个私有代码片段，或已达到接口访问频率限制。";
    return new Error(msg);
  }

  function request(method, url, body) {
    var opts = { method: method, headers: {} };
    if (body != null) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        if (!res.ok) throw parseError(res.status, text);
        if (!text) return null;
        try {
          return JSON.parse(text);
        } catch (e) {
          throw new Error("Gitee 返回的内容不是 JSON");
        }
      });
    });
  }

  function getGist(gistId, token) {
    return request("GET", joinUrl(API + "/gists/" + encodeURIComponent(gistId), { access_token: token }));
  }

  function readFileContent(file, token) {
    if (!file) return Promise.reject(new Error("这个代码片段里还没有 all_configs.json。可以点「新建一份配置」再保存。"));
    if (file.truncated && file.raw_url) {
      var raw = file.raw_url;
      if (token && raw.indexOf("access_token=") < 0) {
        raw = joinUrl(raw, { access_token: token });
      }
      return fetch(raw).then(function (res) {
        if (!res.ok) throw new Error("读取完整配置失败（文件被截断后的原始地址返回 " + res.status + "）");
        return res.text();
      });
    }
    if (file.content == null) {
      return Promise.reject(new Error("代码片段里的 all_configs.json 没有内容"));
    }
    return Promise.resolve(file.content);
  }

  function pull(gistId, token) {
    return getGist(gistId, token).then(function (gist) {
      var files = gist && gist.files ? gist.files : {};
      var file = files["all_configs.json"];
      return readFileContent(file, token).then(function (text) {
        var data;
        try {
          data = JSON.parse(text);
        } catch (e) {
          throw new Error("all_configs.json 不是合法 JSON：" + (e.message || e));
        }
        if (gist.description && data && typeof data === "object" && !data.description) {
          data.description = gist.description;
        }
        return { data: data, gist: gist };
      });
    });
  }

  function push(gistId, token, data, pretty) {
    var content = pretty ? JSON.stringify(data, null, 2) + "\n" : JSON.stringify(data);
    return request("PATCH", API + "/gists/" + encodeURIComponent(gistId), {
      access_token: token,
      files: {
        "all_configs.json": { content: content },
      },
    });
  }

  function create(token, data, description) {
    var content = JSON.stringify(data, null, 2) + "\n";
    return request("POST", API + "/gists", {
      access_token: token,
      description: description || "天光云影家庭配置",
      public: false,
      files: {
        "all_configs.json": { content: content },
      },
    });
  }

  function listGists(token, page, perPage) {
    return request(
      "GET",
      joinUrl(API + "/gists", {
        access_token: token,
        page: page || 1,
        per_page: perPage || 20,
      })
    );
  }

  root.TgyyGitee = {
    pull: pull,
    push: push,
    create: create,
    listGists: listGists,
    getGist: getGist,
  };
})(typeof self !== "undefined" ? self : this);
