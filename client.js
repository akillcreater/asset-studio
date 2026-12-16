/**
 * asset-studio 浏览器半边（**构建产物，不要手改**）。
 *
 * 源码：client/src/*.js（真 ES 模块）→ `node tools/client-build.mjs` → 本文件。
 * 门禁「client 构建一致」会校验本文件与源码同步；改完源码忘了构建会直接失败。
 */
window.__ModuleLoader__.load({
  id: '@blackrock/asset-studio',
  factory(require) {
    const React = require('react')
    var __LS_BUNDLE__ = (() => {
      var __defProp = Object.defineProperty;
      var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
      var __getOwnPropNames = Object.getOwnPropertyNames;
      var __hasOwnProp = Object.prototype.hasOwnProperty;
      var __export = (target, all) => {
        for (var name in all)
          __defProp(target, name, { get: all[name], enumerable: true });
      };
      var __copyProps = (to, from, except, desc) => {
        if (from && typeof from === "object" || typeof from === "function") {
          for (let key of __getOwnPropNames(from))
            if (!__hasOwnProp.call(to, key) && key !== except)
              __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
        }
        return to;
      };
      var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

      // client/src/index.js
      var index_exports = {};
      __export(index_exports, {
        createFactory: () => createFactory
      });

      // <define:__VARIANT__>
      var define_VARIANT_default = { id: "stable", toolPrefix: "", route: "/api/asset-studio", table: "asset-studio", kind: "asset-studio", singletonKey: "__dsh_asset_studio__", dataDir: "assets", titleZh: "\u8D44\u4EA7\u5DE5\u4F5C\u53F0", titleEn: "Asset studio" };

      // client/src/react.js
      var instance = null;
      function setReact(next) {
        instance = next;
      }
      function requireReact() {
        if (instance === null) throw new Error('React \u672A\u6CE8\u5165\uFF1Afactory \u91CC\u5E94\u5148\u8C03\u7528 setReact(require("react"))');
        return instance;
      }
      function h(...args) {
        return requireReact().createElement(...args);
      }
      var React = new Proxy({}, {
        get(_target, key) {
          return requireReact()[key];
        },
        has(_target, key) {
          return key in requireReact();
        }
      });

      // client/src/version.js
      var BUILD = "5.41.0";

      // client/src/styles.gen.js
      var PANEL_CSS = '@layer \u4E0E @import\uFF0C\u4E0D\u5199\u89C4\u5219\uFF09\n *\n * \u7531 tools/client-build.mjs \u628A parts \u6309\u987A\u5E8F\u62FC\u6210\u4E00\u4EFD CSS\uFF0C\u5305\u8FDB\u5BF9\u5E94 @layer \u540E\n * \u751F\u6210 client/src/styles.gen.js\uFF08\u8FD0\u884C\u65F6\u6CE8\u5165 <style>\uFF09\u3002\u4E0D\u8981\u624B\u6539 styles.gen.js\u3002\n *\n * \u5C42\u987A\u5E8F\uFF1Atokens \u2192 base \u2192 components \u2192 views \u2192 responsive \u2192 theme\n */\n@layer tokens, base, components, views, responsive, theme;\n\n@layer tokens {\n/* \u8BED\u4E49 token \u76EE\u524D\u7531 client/src/tokens.js \u4EE5 CSS \u53D8\u91CF\u6CE8\u5165\uFF08V()/R()\uFF09\u3002\n * \u8FD9\u91CC\u53EA\u653E\u7EAF CSS \u7684\u81EA\u5B9A\u4E49\u5C5E\u6027\uFF1B\u4E0D\u8981\u5199\u7EC4\u4EF6\u89C4\u5219\u3002 */\n}\n\n@layer base {\n[data-ls-root] button,.dshas-btn{appearance:none;-webkit-appearance:none;margin:0;border:0;background:none;color:inherit;font:inherit;line-height:inherit;letter-spacing:inherit;text-align:inherit;outline:0!important;-webkit-tap-highlight-color:transparent}[data-ls-root] button::-moz-focus-inner,.dshas-btn::-moz-focus-inner{border:0!important;padding:0!important}[data-ls-root] button:focus,[data-ls-root] button:focus-visible,[data-ls-root] button:active,.dshas-btn:focus,.dshas-btn:focus-visible,.dshas-btn:active{outline:0!important;-webkit-focus-ring-color:transparent!important}[data-ls-root] button:disabled,.dshas-btn:disabled{cursor:default}[data-ls-root] button:active,.dshas-btn:active{box-shadow:none!important}[data-ls-root],[data-ls-root] *{outline:0!important;-webkit-focus-ring-color:transparent!important}[data-ls-root] *:focus,[data-ls-root] *:focus-visible,[data-ls-root] *:focus-within{outline:0!important}[data-ls-root] *::-moz-focus-inner{border:0!important}/* asset-studio: \u6EDA\u52A8\u6761\u4E0E\u5BBF\u4E3B\u540C\u6E90\uFF086px\u3001\u5706\u89D2\u30012px \u5185\u7F29\u3001hover \u52A0\u6DF1\uFF09 */.dshas-scroll{scrollbar-color:var(--dsh-scrollbar-thumb,rgba(0,0,0,.22)) transparent}.dshas-scroll::-webkit-scrollbar{width:var(--dsh-scrollbar-width,6px);height:var(--dsh-scrollbar-width,6px)}.dshas-scroll::-webkit-scrollbar-track{background:transparent}.dshas-scroll::-webkit-scrollbar-thumb{background:var(--dsh-scrollbar-thumb,rgba(0,0,0,.22));border:calc(var(--dsh-scrollbar-thumb-border,2px)) solid transparent;background-clip:padding-box;border-radius:var(--dsw-radius-sm,8px)}.dshas-scroll::-webkit-scrollbar-thumb:hover{background:var(--dsh-scrollbar-thumb-hover,rgba(0,0,0,.32));background-clip:padding-box}\n}\n\n@layer components {\n/* ===== \u539F\u5B50\u63A7\u4EF6\uFF08\u6B65\u9AA4\u2461\uFF1ABtn / Segmented / Modal\uFF09=====\n * \u989C\u8272\u4E0E\u72B6\u6001\u8D70 CSS\uFF1B\u51E0\u4F55\u5C3A\u5BF8\u4ECD\u7531\u7EC4\u4EF6\u6309 token \u4F20\u5185\u8054 style\uFF08\u907F\u514D\u6570\u503C\u4E24\u5904\u7EF4\u62A4\uFF09\u3002\n */\n\n/* ---- Btn ---- */\n.dshas-btn {\n  border: 0.5px solid var(--dsw-alias-border-l2, #cfd4dc);\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: transparent;\n  color: var(--dsw-alias-label-primary, #1b1f26);\n  cursor: pointer;\n  transition: background-color .1s, border-color .1s, color .1s, box-shadow .1s;\n}\n.dshas-btn:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(38, 49, 72, .06)); }\n.dshas-btn:active { background: var(--dsw-alias-interactive-bg-active, rgba(38, 49, 72, .10)); }\n.dshas-btn--primary {\n  background: var(--dsw-alias-button-primary-fill, #2f6fe0);\n  color: var(--dsw-alias-label-on-color, #fff);\n  border-color: transparent;\n}\n.dshas-btn--primary:hover {\n  background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-button-primary-fill, #2f6fe0));\n}\n.dshas-btn--primary:active {\n  background: var(--dsw-alias-button-primary-dimmed, var(--dsw-alias-button-primary-fill, #2f6fe0));\n}\n.dshas-btn--ghost,\n.dshas-btn--icon { border-color: transparent; background: transparent; }\n.dshas-btn--icon { color: var(--dsw-alias-label-tertiary, #5b6472); }\n.dshas-btn--mini { color: var(--dsw-alias-label-primary, #1b1f26); }\n.dshas-btn--bare { border: none; background: transparent; text-align: left; }\n.dshas-btn--keepOn {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #2f6fe0) 12%, var(--dsw-alias-bg-elevated, #fff));\n  color: var(--dsw-alias-state-business-primary, #2f6fe0);\n  border-color: var(--dsw-alias-state-business-primary, #2f6fe0);\n}\n.dshas-btn[aria-pressed="true"] {\n  background: var(--dsw-alias-button-ghost-active-fill, rgba(38, 49, 72, .08));\n  border-color: var(--dsw-alias-button-ghost-active-border, rgba(38, 49, 72, .18));\n}\n.dshas-btn[aria-disabled="true"] { opacity: .5; cursor: default; }\n.dshas-btn:focus-visible {\n  outline: none;\n  box-shadow: 0 0 0 var(--dsw-focus-ring-width, 2px) var(--dsw-alias-state-business-primary, #4b8ef0);\n}\n\n/* ---- Segmented\uFF08\u5185\u5BB9/\u753B\u5E03 \u8FD9\u7C7B\u4E8C\u9009\u4E00\uFF09---- */\n.dshas-seg { display: inline-flex; align-items: center; gap: 2px; }\n.dshas-seg__item {\n  appearance: none;\n  margin: 0;\n  border: none;\n  height: 22px;\n  padding: 0 10px;\n  border-radius: var(--dsw-radius-sm, 8px);\n  background: transparent;\n  color: var(--dsw-alias-label-tertiary, #5b6472);\n  font: inherit;\n  font-size: var(--dsw-font-xxxs-11-font-size, 11px);\n  line-height: 1.2;\n  cursor: pointer;\n  white-space: nowrap;\n  transition: background-color .12s ease, color .12s ease;\n}\n.dshas-seg__item:hover {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary, #2f6fe0) 12%, var(--dsw-alias-bg-elevated, #fff));\n}\n.dshas-seg__item[aria-pressed="true"] {\n  background: var(--dsw-alias-button-primary-fill, #2f6fe0);\n  color: var(--dsw-alias-label-on-color, #fff);\n  font-weight: var(--dsw-font-weight-medium, 500);\n}\n.dshas-seg__item:focus-visible {\n  outline: 1px solid var(--dsw-alias-button-primary-fill, #2f6fe0);\n  outline-offset: 1px;\n}\n\n/* ---- Modal ---- */\n.dshas-modal {\n  display: flex;\n  flex-direction: column;\n  overflow: hidden;\n  border: none;\n  border-radius: var(--dsw-radius-panel, 28px);\n  background: var(--dsw-alias-bg-layer-2, #fff);\n  color: var(--dsw-alias-label-primary, #1b1f26);\n  box-shadow: var(--dsw-elevation-prominent, 0 3px 8px rgba(0, 0, 0, .06));\n}\n.dshas-modal__header { display: flex; align-items: center; gap: 8px; padding: 16px 20px 8px; }\n.dshas-modal__title {\n  flex: 1 1 auto;\n  font-size: var(--dsw-font-xl-17-font-size, 17px);\n  font-weight: var(--dsw-font-weight-strong, 600);\n  line-height: 1.2;\n}\n.dshas-modal__body { flex: 1 1 auto; min-height: 0; padding: 12px 20px 20px; overflow: auto; }\n.dshas-modal__footer {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  padding: 12px 20px 18px;\n  border-top: 0.5px solid var(--dsw-alias-border-l1, #e3e6eb);\n}\n.dshas-modal__resize {\n  position: absolute;\n  right: 0;\n  bottom: 0;\n  width: 18px;\n  height: 18px;\n  cursor: nwse-resize;\n  display: flex;\n  align-items: flex-end;\n  justify-content: flex-end;\n  padding: 0 3px 1px 0;\n  color: var(--dsw-alias-label-tertiary, #5b6472);\n  font-size: 10px;\n  user-select: none;\n}\n}\n\n@layer views {\n/* \u9886\u57DF\u89C6\u56FE\u5E03\u5C40\uFF08\u4EFB\u52A1\u8BE6\u60C5 / \u9762\u677F / \u5F39\u7A97\uFF09\u3002\u76EE\u524D\u4E3A\u7A7A\uFF0C\u8FC1\u79FB\u65F6\u6309\u89C6\u56FE\u8FFD\u52A0\u3002 */\n}\n\n@layer responsive {\n/* \u5A92\u4F53\u67E5\u8BE2\u96C6\u4E2D\u653E\u8FD9\u91CC\uFF1B\u7EC4\u4EF6\u91CC\u4E0D\u5199 @media\u3002 */\n\n@media (max-width: 719px) {\n  .dshas-modal-overlay { padding: 12px !important; }\n  .dshas-modal {\n    width: calc(100vw - 24px) !important;\n    max-width: none !important;\n    max-height: calc(100vh - 24px) !important;\n  }\n}\n}\n\n@layer theme {\n/* \u4E3B\u9898\u8986\u76D6\u5C42\uFF08\u6700\u9AD8\u4F18\u5148\u7EA7\uFF09\uFF1B\u666E\u901A\u7EC4\u4EF6\u4E0D\u8981\u5199\u5230\u8FD9\u91CC\u3002 */\n}\n';

      // client/src/i18n.js
      var EN = String(typeof navigator !== "undefined" && navigator.language || "zh").toLowerCase().startsWith("en");
      var DEV = false;
      var zh = {
        title: DEV ? "\u8D44\u4EA7\u5DE5\u4F5C\u53F0-\u5F00\u53D1\u7248" : "\u8D44\u4EA7\u5DE5\u4F5C\u53F0",
        desc: "\u5DE5\u4F5C\u533A\u91CC\u7684\u4EFB\u52A1\u3001\u94FE\u8DEF\u4E0E\u4EA7\u7269",
        refresh: "\u5237\u65B0",
        loading: "\u8BFB\u53D6\u4E2D\u2026",
        noWorkspace: "\u8FD9\u4E2A\u4F1A\u8BDD\u8FD8\u6CA1\u6709\u5DE5\u4F5C\u533A\u3002\u9009\u4E00\u4E2A\u5DF2\u6709\u76EE\u5F55\uFF0C\u6216\u65B0\u5EFA\u4E00\u4E2A\u3002",
        workspace: "\u5DE5\u4F5C\u533A",
        open: "\u6253\u5F00",
        create: "\u65B0\u5EFA",
        pathPlaceholder: "\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u4F8B\uFF1A\u76D8\u7B26:\\\u76EE\u5F55\uFF09",
        recent: "\u6700\u8FD1\u5DE5\u4F5C\u533A\u2026",
        noTasks: "\u5DE5\u4F5C\u533A\u91CC\u8FD8\u6CA1\u6709\u4EFB\u52A1\u3002\u8BA9\u667A\u80FD\u4F53\u7528 task_create \u5EFA\u4E00\u4E2A\u3002",
        stageInput: "\u8F93\u5165",
        stageLayers: "\u4EA7\u51FA",
        stageConfirm: "\u786E\u8BA4",
        stageReview: "\u8BC4\u5BA1",
        stageExport: "\u5BFC\u51FA",
        stageDeliver: "\u4EA4\u4ED8",
        pending: "\u5F85\u5904\u7406",
        accepted: "\u5DF2\u901A\u8FC7",
        rejected: "\u5DF2\u4F5C\u5E9F",
        unreviewed: "\u672A\u8BC4\u5BA1",
        review: "\u8BC4\u5BA1",
        export: "\u5BFC\u51FA",
        exporting: "\u5BFC\u51FA\u4E2D\u2026",
        exported: "\u5DF2\u5BFC\u51FA {count} \u4E2A\u6587\u4EF6",
        save: "\u4FDD\u5B58\u8BC4\u5BA1",
        saving: "\u4FDD\u5B58\u4E2D\u2026",
        saved: "\u5DF2\u4FDD\u5B58",
        showAll: "\u5168\u663E\u793A",
        hideAll: "\u5168\u9690\u85CF",
        stack: "\u56FE\u5C42\uFF08\u4E0A \u2192 \u4E0B\uFF09",
        stackBtn: "\u56FE\u5C42",
        emptyLayer: "\u7A7A\u5C42",
        alpha: "alpha {min}\u2013{max}",
        files: "{count} \u4E2A\u6587\u4EF6",
        layers: "{count} \u5C42",
        failed: "\u51FA\u9519\u4E86\uFF1A{message}",
        pick: "\u9009\u5C42",
        close: "\u6536\u8D77",
        noRef: "\u8FD9\u4E2A\u4EFB\u52A1\u6CA1\u6709\u53C2\u8003\u56FE",
        sec: "{sec}s",
        recon: "\u8FD8\u539F {value}",
        layersTitle: "\u62C6\u5C42\u7ED3\u679C",
        exportTitle: "\u5BFC\u51FA\u7ED3\u679C",
        noSession: "\u9762\u677F\u6CA1\u6709\u62FF\u5230 sessionId\uFF0C\u65E0\u6CD5\u786E\u5B9A\u5DE5\u4F5C\u533A\u3002",
        none: "\u2014"
      };
      var en = {
        title: DEV ? "Asset Studio (Dev)" : "Asset studio",
        desc: "Tasks, pipeline and artifacts inside a workspace",
        refresh: "Refresh",
        loading: "Loading\u2026",
        noWorkspace: "This session has no workspace yet. Pick a folder or create one.",
        workspace: "Workspace",
        open: "Open",
        create: "Create",
        pathPlaceholder: "Absolute path (e.g. /data/assets/project)",
        recent: "Recent\u2026",
        noTasks: "No tasks yet. Ask the agent to call task_create.",
        stageInput: "Input",
        stageLayers: "Output",
        stageConfirm: "Confirm",
        stageReview: "Review",
        stageExport: "Export",
        stageDeliver: "Deliver",
        pending: "pending",
        accepted: "accepted",
        rejected: "rejected",
        unreviewed: "not reviewed",
        review: "Review",
        export: "Export",
        exporting: "Exporting\u2026",
        exported: "Exported {count} files",
        save: "Save review",
        saving: "Saving\u2026",
        saved: "Saved",
        showAll: "Show all",
        hideAll: "Hide all",
        stack: "Layers (top \u2192 bottom)",
        stackBtn: "Layers",
        emptyLayer: "empty",
        alpha: "alpha {min}\u2013{max}",
        files: "{count} files",
        layers: "{count} layers",
        failed: "Failed: {message}",
        pick: "Pick",
        close: "Collapse",
        noRef: "No reference image",
        sec: "{sec}s",
        recon: "recon {value}",
        layersTitle: "Layer results",
        exportTitle: "Export results",
        noSession: "The panel received no sessionId, so it cannot resolve a workspace.",
        none: "\u2014"
      };
      var dict = EN ? en : zh;
      var t = (key) => dict[key] === void 0 ? key : dict[key];
      var fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (whole, key) => values && key in values ? String(values[key]) : whole);

      // client/src/log.js
      var VARIANT = typeof define_VARIANT_default === "object" && define_VARIANT_default !== null ? define_VARIANT_default : { id: "stable" };
      var ROUTE = typeof define_VARIANT_default === "object" && define_VARIANT_default !== null && define_VARIANT_default.route ? define_VARIANT_default.route : "/api/asset-studio";
      var TRACE = (() => {
        try {
          return window.localStorage.getItem("dshas.trace") === "1";
        } catch (error) {
          return false;
        }
      })();
      function mark(stage, message) {
        try {
          fetch(ROUTE + "?op=clientlog", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ stage, message: message === void 0 ? "" : String(message && message.stack ? message.stack : message).slice(0, 500), source: VARIANT.id, port: String(typeof location !== "undefined" && location.port || "") })
          }).catch(() => {
          });
        } catch (error) {
        }
      }

      // client/src/tokens.js
      var V = (token, fallback) => `var(--dsw-alias-${token}, ${fallback})`;
      var R = (token, fallback) => `var(--dsw-radius-${token}, ${fallback})`;
      var MIXED = (percent) => "color-mix(in srgb, var(--dsw-alias-label-primary, currentColor) " + percent + "%, var(--dsw-alias-bg-base, white))";
      var TOKENS = {
        bg: V("bg-base", "#ffffff"),
        card: V("bg-layer-1", "#f7f8fa"),
        float: V("bg-elevated", "#ffffff"),
        text: V("label-primary", "#1b1f26"),
        muted: V("label-tertiary", "#5b6472"),
        line: V("border-l1", "#e3e6eb"),
        line2: V("border-l2", "#cfd4dc"),
        line3: V("border-l3", "#bfc6d0"),
        accent: V("button-primary-fill", "#2f6fe0"),
        // 保留态用的淡蓝底：由 accent 派生，跟随主题
        // 保留态：宿主主色是黑，蓝色要用 business-primary
        keepAccent: V("state-business-primary", "#2f6fe0"),
        keepSoft: "color-mix(in srgb, " + V("state-business-primary", "#2f6fe0") + " 12%, " + V("bg-elevated", "#ffffff") + ")",
        onAccent: V("label-on-color", "#ffffff"),
        ok: V("state-success-primary", "#1a8f63"),
        warn: V("state-warn-primary", "#a4690f"),
        danger: V("state-error-primary", "#c0392b"),
        overlay: V("bg-overlay", "rgba(0,0,0,.45)"),
        // bg-layer-1/2/3 在浅色主题下都是白色，做格子会看不出；用 color-mix 派生一个不透明中性色。
        checker: "repeating-conic-gradient(" + MIXED(8) + " 0% 25%," + V("bg-base", "#ffffff") + " 0% 50%) 50%/16px 16px",
        // 大图评审背景：固定色，不随主题（为了稳定判断透明边缘；品红是"检漏色"）
        reviewWhite: "#ffffff",
        reviewBlack: "#000000",
        reviewMagenta: "#ff00ff",
        checkerSmall: "repeating-conic-gradient(" + MIXED(8) + " 0% 25%," + V("bg-base", "#ffffff") + " 0% 50%) 50%/10px 10px",
        radiusXs: R("xs", "4px"),
        radiusSm: R("sm", "8px"),
        radiusMd: R("md", "12px"),
        radiusLg: R("lg", "16px"),
        radiusPanel: R("panel", "28px"),
        radiusXl: R("xl", "20px"),
        // 宿主卡片行（settings .rowCard）：bg-layer-2 填充 + border-l4 描边
        cardFill: V("settings-card-fill", "#ffffff"),
        cardStroke: V("settings-card-stroke", "rgba(0,0,0,0.12)"),
        layer2: V("bg-layer-2", "#ffffff"),
        mask: V("bg-mask-1", "rgba(0,0,0,0.24)"),
        // 边框：宿主 259 处用 0.5px（发丝线），1px 只有 13 处
        borderWidth: "0.5px",
        // 状态竖条（唯一选中/展开态用；4px 在 12 圆角上读起来最稳）
        railW: "4px",
        // 通用可滚动容器（虚线框 + 内边距）
        scrollBox: { border: "0.5px solid " + V("border-l2", "#cfd4dc"), borderRadius: R("sm", "8px"), padding: 8, overflow: "auto" },
        // 与左侧画布等大：宽度铺满栏，高度对齐 ReviewView 画布区
        stackPreviewImg: { width: "100%", height: "min(46vh, 380px)", objectFit: "contain", cursor: "zoom-in", borderRadius: "8px" },
        // 阴影：宿主用复合 token，其中自带一圈 0.5px 描边环
        elevationProminent: "var(--dsw-elevation-prominent, 0 3px 8px rgba(0,0,0,.06))",
        elevationPanel: "var(--dsw-elevation-panel, 0 3px 8px rgba(0,0,0,.05))",
        elevationSoft: "var(--dsw-elevation-soft, 0 4px 16px rgba(0,0,0,.03))",
        // 滚动条：宿主 --dsh-scrollbar-*（宽 6px、thumb 为 neutral-200，hover 加深）
        scrollThumb: "var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22))",
        scrollThumbHover: "var(--dsh-scrollbar-thumb-hover, rgba(0,0,0,0.32))",
        scrollWidth: "var(--dsh-scrollbar-width, 6px)",
        // 字重：宿主 500 ×150 / 400 ×82 / 600 ×41
        weightMedium: 500,
        // 排版档（宿主实测以 12/13/14 为主；行高 1.55）
        // 字号档：直接吃主题 token（xxxs-11 / xxs-12 / xs-13 / s-14 / m-18(16) / l-20）
        fontXs: "var(--dsw-font-xxs-12-font-size, 12px)",
        fontSm: "var(--dsw-font-xs-13-font-size, 13px)",
        fontMd: "var(--dsw-font-s-14-font-size, 14px)",
        fontLg: "var(--dsw-font-m-15-font-size, 15px)",
        fontTitle: "var(--dsw-font-m-18-font-size, 16px)",
        fontXl: "var(--dsw-font-l-20-font-size, 20px)",
        // 控件高度 = 字号 × 宿主实测比例（按钮 2.15 / mini 1.82 / 图标 1.85 / 输入 2.31）
        controlH: "calc(var(--dsw-font-xs-13-font-size, 13px) * 2.15)",
        controlHMini: "calc(var(--dsw-font-xxxs-11-font-size, 11px) * 1.82)",
        controlHIcon: "calc(var(--dsw-font-xs-13-font-size, 13px) * 1.85)",
        fieldH: "calc(var(--dsw-font-xs-13-font-size, 13px) * 2.31)",
        // 字体族：与宿主同源（theme 的 --dsh-font-family-*-default）
        fontText: 'var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif)',
        fontCode: 'var(--ds-font-family-code, "SF Mono", "JetBrains Mono", "Fira Code", Consolas, "Liberation Mono", Menlo, Courier, "PingFang SC", "Microsoft YaHei")',
        weightRegular: 400,
        lhBody: "1.55",
        lhTight: "1.35",
        // 间距档（宿主 2/4/6/8/12/16）
        space2: 2,
        space4: 4,
        space6: 6,
        space8: 8,
        space12: 12,
        space16: 16,
        weightStrong: 600,
        // 交互态：与宿主同名（hover 6%/8%、active 10%/14%）
        hover: V("interactive-bg-hover", "rgba(38,49,72,0.06)"),
        active: V("interactive-bg-active", "rgba(38,49,72,0.10)"),
        selected: V("button-ghost-active-fill", "rgba(38,49,72,0.08)"),
        selectedBorder: V("button-ghost-active-border", "rgba(38,49,72,0.18)"),
        // 宿主 :focus-visible 的规则是 outline-color: state-business-primary + width 2px；
        // 注意 --dsw-focus-ring-color 在指针模态下是 transparent，不能拿它兜底。
        focusColor: V("state-business-primary", "#4b8ef0"),
        focusWidth: "var(--dsw-focus-ring-width, 2px)"
      };
      function makeStyles() {
        const p = TOKENS;
        const scrollBox = {
          overflow: "auto",
          scrollbarColor: "var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22)) transparent",
          overscrollBehavior: "contain"
        };
        const elevation = (kind, stroke) => ({
          border: "none",
          boxShadow: kind === "prominent" ? p.elevationProminent : kind === "soft" ? p.elevationSoft : p.elevationPanel,
          "--dsw-elevation-stroke-color": stroke
        });
        return {
          scrollBox,
          // 整份 TOKENS 都挂上：组件（Btn/Field/Modal）直接取 token。
          // 曾经只挑 14 个字段暴露，导致 mask/layer2/borderWidth/hover/selected 全是 undefined，
          // 表现为"弹窗透明、按钮没有交互态"——不要改回手工列举。
          ...TOKENS,
          root: { boxSizing: "border-box", width: "100%", height: "100%", minHeight: 0, maxHeight: "100%", overflow: "hidden", display: "flex", flexDirection: "column", fontSize: "var(--dsw-font-xs-13-font-size, 13px)", fontFamily: 'var(--dsw-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Helvetica, Arial, sans-serif)', lineHeight: 1.55, color: p.text, background: p.bg },
          head: { display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", borderBottom: "0.5px solid " + p.line, flex: "0 0 auto" },
          title: { fontWeight: p.weightStrong, fontSize: p.fontLg, lineHeight: p.lhTight, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
          btn: { appearance: "none", border: "0.5px solid " + p.line2, borderRadius: p.radiusSm, background: "transparent", color: p.text, font: "inherit", cursor: "pointer" },
          btnPrimary: { appearance: "none", border: p.borderWidth + " solid transparent", borderRadius: p.radiusSm, background: p.accent, color: p.onAccent, font: "inherit", cursor: "pointer" },
          input: { padding: "3px 8px", border: "0.5px solid " + p.line2, borderRadius: p.radiusSm, background: p.card, color: p.text, font: "inherit", minWidth: 0 },
          bar: { display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderBottom: "0.5px solid " + p.line, flex: "0 0 auto", flexWrap: "wrap" },
          meta: { padding: "6px 12px 0", color: p.muted, fontSize: p.fontXs, lineHeight: p.lhBody, flex: "0 0 auto", wordBreak: "break-all", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 },
          body: { flex: "1 1 auto", minHeight: 0, ...scrollBox, padding: "14px 14px 24px", display: "flex", flexDirection: "column", gap: p.space8 },
          // 面板本身已是浮层：内联卡片不再叠阴影，用「色阶 + 0.5px 描边」表达层级（spec/30 §6）
          task: { borderRadius: p.radiusLg, overflow: "hidden", background: p.layer2, border: p.borderWidth + " solid " + p.line2 },
          taskHead: { display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", cursor: "pointer" },
          taskId: { fontFamily: p.fontCode, fontSize: p.fontXs, color: p.muted, flex: "0 0 auto" },
          taskTitle: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: p.fontMd, fontWeight: p.weightMedium },
          dots: { display: "flex", gap: 3, flex: "0 0 auto" },
          dot: { width: 7, height: 7, borderRadius: "50%" },
          detail: { borderTop: "0.5px solid " + p.line, padding: "2px 14px 14px" },
          // 展开区自身有高度上限并内部滚动（否则长内容会把整张卡撑长）
          detailScroll: { maxHeight: "62vh", ...scrollBox },
          row: { display: "flex", alignItems: "flex-start", gap: p.space8, padding: "12px 0" },
          stageName: { width: 56, flex: "0 0 56px", fontSize: p.fontSm, fontWeight: p.weightMedium, color: p.muted, paddingTop: 2 },
          stageBody: { flex: "1 1 auto", minWidth: 0 },
          thumb: { width: 72, height: 72, objectFit: "contain", borderRadius: p.radiusSm, background: p.checkerSmall, flex: "0 0 72px" },
          fileThumb: { width: "100%", height: 64, objectFit: "contain", borderRadius: p.radiusXs, background: p.checkerSmall },
          canvas: { display: "block", maxWidth: "100%", maxHeight: "100%", width: "auto", height: "auto" },
          // 合成预览默认用主题底色（和面板一致）；要判断透明看大图里的棋盘
          stage: { position: "relative", display: "flex", alignItems: "center", justifyContent: "center", height: "min(42vh, 320px)", borderRadius: p.radiusSm, overflow: "hidden", background: p.bg, border: p.borderWidth + " solid " + p.line, marginTop: 6 },
          // zIndex 6：必须高于遮罩(4)与浮层(5)，否则打开后再点按钮点到的是遮罩
          // 悬浮按钮：不画描边（主题里 line3 偏深，看着像黑框），改用柔和阴影分离
          stackBtn: { position: "absolute", top: 8, right: 8, zIndex: 6, display: "flex", alignItems: "center", gap: 4, border: "none", boxShadow: p.elevationPanel, borderRadius: p.radiusSm, background: p.float, color: p.text, font: "inherit", fontSize: p.fontSm, padding: "3px 8px", cursor: "pointer" },
          backdrop: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 4, background: "transparent" },
          dropdown: { position: "absolute", top: 42, right: 8, zIndex: 5, width: "min(340px, calc(100% - 16px))", maxHeight: "calc(100% - 52px)", display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: p.radiusLg, background: p.float, ...elevation("prominent", p.line3) },
          dropdownInner: { position: "relative", zIndex: 1, display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflow: "hidden" },
          ddHead: { display: "flex", alignItems: "center", gap: 4, padding: "6px 8px", borderBottom: "0.5px solid " + p.line, flex: "0 0 auto" },
          ddTitle: { fontSize: p.fontSm, fontWeight: p.weightMedium, color: p.muted, flex: "1 1 auto", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
          ddBody: { flex: "1 1 auto", minHeight: 0, ...scrollBox },
          mini: { border: "0.5px solid " + p.line2, background: "transparent", color: p.text, font: "inherit", fontSize: p.fontSm, fontWeight: p.weightMedium, borderRadius: p.radiusXs, cursor: "pointer", padding: "3px 8px", minHeight: 24 },
          layerRow: { display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", minHeight: 44, borderBottom: "0.5px solid " + p.line, color: p.text },
          eye: { flex: "0 0 22px", width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", border: "none", background: "transparent", color: p.text, cursor: "pointer", borderRadius: p.radiusXs, padding: 0 },
          layerThumb: { width: 34, height: 34, objectFit: "contain", borderRadius: p.radiusXs, flex: "0 0 34px", background: p.checkerSmall },
          layerName: { fontFamily: p.fontCode, fontSize: p.fontSm, flex: "0 0 auto" },
          layerNote: { color: p.muted, fontSize: p.fontXs, marginLeft: "auto", whiteSpace: "nowrap" },
          note: { width: "100%", boxSizing: "border-box", marginTop: 8, scrollbarColor: "var(--dsh-scrollbar-thumb, rgba(0,0,0,0.22)) transparent", padding: "6px 8px", border: "0.5px solid " + p.line2, borderRadius: p.radiusSm, background: p.card, color: p.text, font: "inherit", resize: "vertical", minHeight: 40 },
          actions: { display: "flex", alignItems: "center", gap: p.space8, marginTop: 10, flexWrap: "wrap" },
          hint: { color: p.muted, fontSize: p.fontSm, lineHeight: p.lhBody },
          warnLine: { color: p.warn, fontSize: p.fontSm, lineHeight: p.lhBody, fontWeight: p.weightMedium },
          resultLine: { display: "flex", alignItems: "center", gap: p.space8, flexWrap: "wrap", fontSize: p.fontSm, lineHeight: p.lhBody },
          badge: { fontSize: p.fontXs, fontWeight: p.weightMedium, padding: "0 6px", borderRadius: 999, border: "0.5px solid " + p.line2, color: p.muted },
          error: { padding: "8px 10px", marginTop: 8, borderRadius: p.radiusSm, border: "0.5px solid " + p.danger, color: p.danger, fontSize: p.fontSm, lineHeight: p.lhBody, wordBreak: "break-all" },
          empty: { padding: "24px 12px", color: p.muted, fontSize: p.fontSm, textAlign: "center" },
          fileGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(64px,1fr))", gap: 6, marginTop: 6 },
          sectionTitle: { fontSize: p.fontXs, fontWeight: p.weightMedium, color: p.muted, margin: "10px 0 4px" },
          emphasis: { fontWeight: p.weightMedium, color: p.text },
          code: { fontFamily: p.fontCode, fontSize: p.fontXs, color: p.muted }
        };
      }
      var cachedStyles = null;
      function getStyles() {
        if (cachedStyles === null) cachedStyles = makeStyles();
        return cachedStyles;
      }

      // client/src/dir-picker.js
      var chooser = null;
      function setDirectoryPicker(fn) {
        chooser = typeof fn === "function" ? fn : null;
      }
      function getDirectoryPicker() {
        return chooser;
      }

      // client/src/session-nav.js
      var opener = null;
      function setSessionOpener(fn) {
        opener = typeof fn === "function" ? fn : null;
      }
      function openSessionById(sessionId) {
        if (typeof opener !== "function" || !sessionId) return false;
        try {
          return opener(String(sessionId)) !== false;
        } catch (error) {
          return false;
        }
      }

      // client/src/trace.js
      var LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
      function initialLevel() {
        try {
          const saved = typeof window !== "undefined" && window.localStorage ? window.localStorage.getItem("asset-studio:log") : "";
          if (saved && LEVELS[saved]) return LEVELS[saved];
        } catch (error) {
        }
        return LEVELS.debug;
      }
      var threshold = initialLevel();
      function logAt(level, stage, message) {
        if (!LEVELS[level] || LEVELS[level] < threshold) return;
        try {
          mark(level + ":" + stage, String(message === void 0 ? "" : message).slice(0, 300));
        } catch (error) {
        }
      }
      var debug = (stage, message) => logAt("debug", stage, message);
      var info = (stage, message) => logAt("info", stage, message);
      var warn = (stage, message) => logAt("warn", stage, message);

      // client/src/git-state.js
      var store = {
        session: "",
        route: "",
        timer: null,
        snapshot: null,
        signature: "",
        listeners: /* @__PURE__ */ new Set(),
        inflight: false,
        stopped: true
      };
      function gitSignature(snapshot) {
        if (!snapshot) return "";
        const files = Array.isArray(snapshot.files) ? snapshot.files.map((file) => [file.path, file.code, file.mtimeMs, file.size].join(":")).sort().join("|") : "";
        return [snapshot.head || "", snapshot.revision === null ? "" : snapshot.revision, files, snapshot.spriteEditSig || ""].join("|");
      }
      function emit(next, force) {
        const sig = gitSignature(next);
        if (!force && sig === store.signature) return;
        const first = store.signature === "";
        store.signature = sig;
        store.snapshot = next;
        if (first) info("gitstate-init", sig.slice(0, 160));
        else info("gitstate-change", "head=" + String(next.head || "") + " rev=" + String(next.revision) + " dirty=" + String(next.count || 0));
        for (const listener of Array.from(store.listeners)) {
          try {
            listener(next);
          } catch (error) {
          }
        }
      }
      async function poll() {
        if (store.inflight || store.session === "" || store.route === "") return;
        store.inflight = true;
        debug("gitstate-poll", "start");
        try {
          const response = await fetch(store.route + "?op=gitstate&session=" + encodeURIComponent(store.session), { cache: "no-store" });
          const body = await response.json();
          if (body && body.ok === false && body.git === false) {
            emit({ ok: false, git: false, head: "", revision: null, dirty: false, count: 0, files: [] }, false);
            return;
          }
          if (body && body.ok) {
            debug("gitstate-poll", "ok head=" + String(body.head || "") + " rev=" + String(body.revision) + " dirty=" + String(body.count || 0));
            emit(body, store.snapshot === null);
          } else debug("gitstate-poll", "not-ok " + JSON.stringify(body).slice(0, 120));
        } catch (error) {
          warn("gitstate-fail", String(error && error.message || error));
        } finally {
          store.inflight = false;
        }
      }
      function startGitState(options) {
        const session = options && options.session ? String(options.session) : "";
        const route = options && options.route ? String(options.route) : "";
        if (session === "" || route === "") return () => {
        };
        const same = store.session === session && store.route === route && store.timer !== null;
        store.session = session;
        store.route = route;
        if (same) return () => {
        };
        if (store.timer !== null) {
          clearInterval(store.timer);
          store.timer = null;
        }
        store.stopped = false;
        store.signature = "";
        store.snapshot = null;
        void poll();
        info("gitstate-start", session.slice(0, 8) + " " + route);
        store.timer = setInterval(() => {
          if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
          void poll();
        }, 1500);
        return () => {
          if (store.timer !== null) {
            clearInterval(store.timer);
            store.timer = null;
          }
          store.stopped = true;
        };
      }
      function refreshGitState() {
        info("gitstate-refresh", "manual");
        void poll();
      }
      function subscribeGitState(listener) {
        store.listeners.add(listener);
        return () => {
          store.listeners.delete(listener);
        };
      }
      function useGitState() {
        const [snapshot, setSnapshot] = React.useState(() => store.snapshot);
        React.useEffect(() => subscribeGitState((next) => {
          setSnapshot(next);
        }), []);
        return snapshot;
      }

      // client/src/task/useTaskData.js
      function useTaskData(options) {
        const session = options.session;
        const taskId = options.taskId;
        const api = options.api;
        const refreshBus2 = options.refreshBus;
        const dirtyPaths = Array.isArray(options.dirtyPaths) ? options.dirtyPaths : [];
        const [detail, setDetail] = React.useState(null);
        const [detailWs, setDetailWs] = React.useState("");
        const [refFile, setRefFile] = React.useState(null);
        const [keeps, setKeeps] = React.useState([]);
        const [error, setError] = React.useState("");
        const [message, setMessage] = React.useState("");
        const [exporting, setExporting] = React.useState(false);
        const [runTick, setRunTick] = React.useState(Date.now());
        const [revisionTick, setRevisionTick] = React.useState(0);
        const load = React.useCallback(async () => {
          debug("task-load", "start " + taskId);
          try {
            const body = await api.task(session, taskId);
            if (body.error) throw new Error(body.error);
            setDetail(body.task);
            setDetailWs(body.workspaceDir || "");
            setError("");
            info("task-load-done", taskId + " rev=" + String(body.task && body.task.revision));
          } catch (failure) {
            mark("task-fail", failure);
            warn("task-fail", String(failure && failure.message || failure));
            setError(String(failure && failure.message || failure));
          }
        }, [api, session, taskId]);
        React.useEffect(() => {
          void load();
          if (!refreshBus2 || typeof refreshBus2.on !== "function") return void 0;
          return refreshBus2.on(() => {
            void load();
          });
        }, [load, refreshBus2]);
        React.useEffect(() => {
          if (detail && Array.isArray(detail.keeps)) setKeeps(detail.keeps);
        }, [detail]);
        const openJobSig = (detail && Array.isArray(detail.jobs) ? detail.jobs : []).map((job) => [job.id, job.status, job.phase].join(":")).join("|");
        React.useEffect(() => {
          const timer = setInterval(() => {
            try {
              if (document.visibilityState !== "visible") return;
            } catch (error2) {
            }
            void load();
          }, openJobSig === "" ? 5e3 : 3e3);
          return () => clearInterval(timer);
        }, [openJobSig, load]);
        React.useEffect(() => {
          const stages = detail && detail.stages || [];
          const layersStage = stages.find((stage) => stage.id === "layers");
          if (!layersStage || layersStage.status !== "running") return void 0;
          const timer = setInterval(() => setRunTick(Date.now()), 1e3);
          return () => clearInterval(timer);
        }, [detail]);
        const refAbs = detail && detail.reference ? detail.reference.abs : "";
        React.useEffect(() => {
          if (!refAbs) {
            setRefFile(null);
            return void 0;
          }
          let live = true;
          void api.fileinfo(session, refAbs).then((body) => {
            if (live && body && body.ok) setRefFile(body);
          }, () => {
          });
          return () => {
            live = false;
          };
        }, [api, session, refAbs, dirtyPaths.join("|")]);
        return {
          detail,
          detailWs,
          refFile,
          keeps,
          setKeeps,
          error,
          setError,
          message,
          setMessage,
          exporting,
          setExporting,
          revisionTick,
          bumpRevision: () => setRevisionTick((value) => value + 1),
          runTick,
          load
        };
      }

      // client/src/task/useTaskUi.js
      function useTaskUi() {
        const [openSections, setOpenSections] = React.useState({});
        const [capsOpen, setCapsOpen] = React.useState(false);
        const [openLayerId, setOpenLayerId] = React.useState("__none__");
        const [openExportId, setOpenExportId] = React.useState("__none__");
        const [compareMode, setCompareMode] = React.useState("");
        const [compareWide, setCompareWide] = React.useState(true);
        const compareRef = React.useRef(null);
        const [stackSelect, setStackSelect] = React.useState(false);
        const [stackFilter, setStackFilter] = React.useState("all");
        const [stackPicked, setStackPicked] = React.useState([]);
        const [hiddenKeys, setHiddenKeys] = React.useState([]);
        const [formatPng, setFormatPng] = React.useState(true);
        const [formatAtlas, setFormatAtlas] = React.useState(true);
        const [importCenter, setImportCenter] = React.useState(false);
        const [copyMsg, setCopyMsg] = React.useState({ stage: "", text: "" });
        const [refMsg, setRefMsg] = React.useState("");
        React.useEffect(() => {
          const node = compareRef.current;
          if (!node || typeof ResizeObserver === "undefined") return void 0;
          const observer = new ResizeObserver((entries) => {
            const width = entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0;
            setCompareWide(width >= 720);
          });
          observer.observe(node);
          return () => observer.disconnect();
        }, [compareMode]);
        return {
          openSections,
          setOpenSections,
          capsOpen,
          setCapsOpen,
          openLayerId,
          setOpenLayerId,
          openExportId,
          setOpenExportId,
          compareMode,
          setCompareMode,
          compareWide,
          compareRef,
          stackSelect,
          setStackSelect,
          stackFilter,
          setStackFilter,
          stackPicked,
          setStackPicked,
          hiddenKeys,
          setHiddenKeys,
          formatPng,
          setFormatPng,
          formatAtlas,
          setFormatAtlas,
          importCenter,
          setImportCenter,
          copyMsg,
          setCopyMsg,
          refMsg,
          setRefMsg
        };
      }

      // client/src/task/useTaskFlow.js
      function useTaskFlow({ api, session, onOpenTask }) {
        const [flowOpen, setFlowOpen] = React.useState("");
        const [flowTask, setFlowTask] = React.useState(null);
        const openFlow = React.useCallback(async (taskId) => {
          setFlowOpen(taskId);
          setFlowTask(null);
          try {
            const body = await api.task(session, taskId);
            if (body && body.task) setFlowTask(body.task);
          } catch (failure) {
            mark("flow-fail", failure);
          }
        }, [api, session]);
        const closeFlow = React.useCallback(() => {
          setFlowOpen("");
          setFlowTask(null);
        }, []);
        const jumpToStage = React.useCallback((stageId) => {
          const taskId = flowOpen;
          setFlowOpen("");
          setFlowTask(null);
          if (taskId && onOpenTask) onOpenTask(taskId);
          setTimeout(() => {
            try {
              const node = document.querySelector('[data-ls-stage="' + stageId + '"]');
              if (node && node.scrollIntoView) node.scrollIntoView({ block: "start", behavior: "smooth" });
            } catch (error) {
              mark("jump-fail", error);
            }
          }, 80);
        }, [flowOpen, onOpenTask]);
        return { flowOpen, flowTask, openFlow, closeFlow, jumpToStage };
      }

      // client/src/task/taskActions.js
      function createTaskActions(deps) {
        const { api, session, taskId, keeps, stackPicked, deliverExportId, formatPng, formatAtlas, setMessage, setError, setExporting, setKeeps, setImageTick, setStackPicked, setStackSelect, setChipDrag, setChipOver, chipOverRef, setAuditBusy, setAuditData, setRefMsg, refreshBus: refreshBus2, load, mark: mark2, fill: fill2, t: t2, onChanged, onMessage } = deps;
        const runStage = async (stageId) => {
          try {
            const body = await api.post("stagerun", { session, taskId, stageId });
            if (body.error) throw new Error(body.error);
            mark2("stage-run", stageId + " " + (body.blocked ? "blocked" : "ok"));
            setMessage(body.blocked ? stageId + " \u672A\u901A\u8FC7\uFF1A" + (body.blockReason || "\u811A\u672C\u5224\u5B9A\u672A\u901A\u8FC7") : stageId + " \u901A\u8FC7\uFF08" + body.resultId + "\uFF09");
            void load();
            if (onChanged) onChanged();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const submitConfirm = async () => {
          try {
            const body = await api.post("confirm", { session, taskId, note: "" });
            if (body.error) throw new Error(body.error);
            mark2("confirm", body.decision.id);
            setMessage("\u5DF2\u786E\u8BA4 " + body.decision.id + "\uFF08" + body.decision.stack.length + " \u5C42\uFF09\uFF0C\u53EF\u4EE5\u5BFC\u51FA");
            void load();
            if (onChanged) onChanged();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const mergePicked = async () => {
          const order = keeps.map((item) => item.resultId + "#" + item.index);
          const keys = order.filter((key) => stackPicked.includes(key));
          const layers = keys.map((key) => {
            const [resultId, index] = key.split("#");
            return { resultId, index: Number(index) };
          });
          if (layers.length < 2) {
            setMessage("\u81F3\u5C11\u9009\u4E24\u5C42");
            return;
          }
          try {
            const body = await api.post("merge", { session, taskId, layers });
            if (body.error) throw new Error(body.error);
            mark2("merge", body.resultId);
            setMessage("\u5DF2\u5408\u5E76 \u2192 " + body.resultId + "\uFF0C\u53BB\u300C\u5386\u53F2\u8F6E\u6B21\u300D\u91CC\u52FE\u9009");
            setStackPicked([]);
            setStackSelect(false);
            void load();
            if (onChanged) onChanged();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const startChipDrag = (event, order) => {
          if (event.button !== 0) return;
          event.preventDefault();
          const chips = Array.from(document.querySelectorAll("[data-chip]")).map((el) => ({ el, order: Number(el.getAttribute("data-chip")) }));
          setChipDrag(order);
          setChipOver(order);
          chipOverRef.current = order;
          const onMove = (moveEvent) => {
            let over = chips.length;
            for (let i = 0; i < chips.length; i += 1) {
              const rect = chips[i].el.getBoundingClientRect();
              if (moveEvent.clientX < rect.left + rect.width / 2) {
                over = i;
                break;
              }
            }
            chipOverRef.current = over;
            setChipOver(over);
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            const over = chipOverRef.current;
            setChipDrag(-1);
            setChipOver(-1);
            chipOverRef.current = -1;
            if (over < 0) return;
            const target = over > order ? over - 1 : over;
            if (target !== order) void moveKeep(order, target);
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
        };
        const moveKeep = async (from, to) => {
          const keys = keeps.map((item) => item.resultId + "#" + item.index);
          if (to < 0 || to >= keys.length || from === to) return;
          const [moved] = keys.splice(from, 1);
          keys.splice(to, 0, moved);
          try {
            const body = await api.post("reorder", { session, taskId, keys });
            if (body.error) throw new Error(body.error);
            setKeeps(body.keeps || []);
            mark2("reorder", keys.join(" > "));
            if (typeof load === "function") void load();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const toggleKeep = async (resultId, index, on) => {
          try {
            const body = await api.keep(session, taskId, resultId, index, on);
            if (body.error) throw new Error(body.error);
            setKeeps(Array.isArray(body.keeps) ? body.keeps : []);
            setImageTick((n) => n + 1);
            mark2("keep", resultId + "#" + index + " " + (on ? "on" : "off"));
            refreshBus2.emit();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const submitDeliver = async () => {
          try {
            const body = await api.post("deliver", { session, taskId, note: "", exportId: deliverExportId });
            if (body.error) throw new Error(body.error);
            setMessage("\u5DF2\u4EA4\u4ED8 " + body.id + "\uFF08" + body.fileCount + " \u4E2A\u6587\u4EF6\uFF09");
            mark2("deliver-ok", body.id);
            await load();
            if (onChanged) onChanged();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const doExport = async () => {
          setExporting(true);
          setMessage("");
          try {
            const formats = formatPng && formatAtlas ? "both" : formatPng ? "png" : "atlas";
            const body = await api.post("export", { session, taskId, formats });
            if (body.error) throw new Error(body.error);
            setMessage(fill2(t2("exported"), { count: body.fileCount }));
            mark2("export-ok", taskId + " " + body.exportId);
            await load();
            if (onChanged) onChanged();
          } catch (failure) {
            mark2("export-fail", failure);
            setError(String(failure && failure.message || failure));
          } finally {
            setExporting(false);
          }
        };
        const postInput = async (action, inputId, extra) => {
          try {
            const body = await api.post("input", Object.assign({ session, taskId, action, inputId }, extra || {}));
            if (body && body.error) throw new Error(body.error);
            if (typeof onMessage === "function") onMessage("\u8F93\u5165\u6C60\u5DF2\u66F4\u65B0");
            await load();
            if (onChanged) onChanged();
          } catch (failure) {
            if (typeof onMessage === "function") onMessage(String(failure && failure.message || failure));
          }
        };
        const commitKeepMeta = async (resultId, index, name) => {
          try {
            const body = await api.post("keepmeta", { session, taskId, resultId, index, name });
            if (body && body.error) throw new Error(body.error);
            setMessage(name ? "\u5DF2\u547D\u540D\u4E3A\u300C" + name + "\u300D" : "\u5DF2\u6E05\u9664\u547D\u540D");
            await load();
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          }
        };
        const runAudit = async () => {
          setAuditBusy(true);
          try {
            const body = await api.post("audit", { session, taskId });
            if (body && body.error) throw new Error(body.error);
            setAuditData(body);
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          } finally {
            setAuditBusy(false);
          }
        };
        const openWith = async (abs, mode) => {
          if (!abs) return;
          try {
            const body = await api.post("osopen", { path: abs, mode });
            if (body.error) throw new Error(body.error);
            setRefMsg(mode === "folder" ? "\u5DF2\u5728\u8D44\u6E90\u7BA1\u7406\u5668\u4E2D\u5B9A\u4F4D" : "\u5DF2\u4EA4\u7ED9\u5916\u90E8\u7F16\u8F91\u5668");
          } catch (failure) {
            setRefMsg(String(failure && failure.message || failure));
          }
        };
        return { runStage, submitConfirm, mergePicked, startChipDrag, moveKeep, toggleKeep, submitDeliver, doExport, postInput, commitKeepMeta, runAudit, openWith };
      }

      // client/src/controls.js
      function Field(props) {
        const S = props.S || getStyles();
        const [hover, setHover] = React.useState(false);
        const [focused, setFocused] = React.useState(false);
        const keyboard = useModality() === "keyboard";
        const { S: _S, as, style, ...rest } = props;
        const Tag = as === "select" ? "select" : as === "textarea" ? "textarea" : "input";
        const base = {
          appearance: "none",
          boxSizing: "border-box",
          height: as === "textarea" ? "auto" : S.fieldH,
          minWidth: 0,
          padding: as === "textarea" ? "8px 10px" : "0 10px",
          border: S.borderWidth + " solid " + ((focused || hover) && !(focused && keyboard) ? S.line3 : S.line2),
          outline: "none",
          borderRadius: S.radiusSm,
          background: S.card,
          color: S.text,
          fontFamily: "inherit",
          fontSize: S.fontMd,
          fontWeight: S.weightRegular
        };
        if (focused && keyboard) {
          base.outline = S.focusWidth + " solid " + S.focusColor;
          base.outlineOffset = "1px";
        }
        if (Tag === "select") {
          base.appearance = "none";
          base.paddingRight = 28;
          base.backgroundImage = 'url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 12 12%27 fill=%27none%27%3E%3Cpath d=%27M3 4.5L6 7.5L9 4.5%27 stroke=%27%2381858C%27 stroke-width=%271.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E")';
          base.backgroundRepeat = "no-repeat";
          base.backgroundPosition = "right 10px center";
          base.backgroundSize = "12px 12px";
        }
        return h(Tag, {
          "data-ls-field": props.as === "textarea" ? void 0 : "",
          ...rest,
          style: { ...base, ...style },
          onMouseEnter: (event) => {
            setHover(true);
            if (props.onMouseEnter) props.onMouseEnter(event);
          },
          onMouseLeave: (event) => {
            setHover(false);
            if (props.onMouseLeave) props.onMouseLeave(event);
          },
          onFocus: (event) => {
            setFocused(true);
            if (props.onFocus) props.onFocus(event);
          },
          onBlur: (event) => {
            setFocused(false);
            if (props.onBlur) props.onBlur(event);
          }
        });
      }
      function useStoredSize(storageKey, fallback) {
        const read = () => {
          try {
            const raw = window.localStorage.getItem("dshas.size." + storageKey);
            if (raw) {
              const parsed = JSON.parse(raw);
              if (parsed && Number(parsed.w) > 0) return { w: Number(parsed.w), h: Number(parsed.h) || 0 };
            }
          } catch (error) {
          }
          return fallback;
        };
        const [size, setSize] = React.useState(read);
        const persist = (next) => {
          setSize(next);
          try {
            window.localStorage.setItem("dshas.size." + storageKey, JSON.stringify(next));
          } catch (error) {
          }
        };
        return [size, persist];
      }
      function Segmented(props) {
        const options = Array.isArray(props.options) ? props.options : [];
        return h("div", {
          role: "group",
          "aria-label": props.label || "",
          className: "dshas-seg",
          style: props.style || {}
        }, options.map((option) => h("button", {
          key: option.value,
          type: "button",
          className: "dshas-seg__item",
          "aria-pressed": option.value === props.value ? "true" : "false",
          onClick: () => {
            if (props.onChange) props.onChange(option.value);
          }
        }, option.label)));
      }
      function Range({ S: _S, label, style, onChange, ...rest }) {
        return h("input", {
          ...rest,
          type: "range",
          "aria-label": label || "",
          style: style || {},
          onChange: (event) => {
            if (onChange) onChange(Number(event.target.value));
          }
        });
      }
      var modalStack = [];
      var modalSequence = 0;
      var modalStackListeners = /* @__PURE__ */ new Set();
      function notifyModalStack() {
        for (const listener of modalStackListeners) listener();
      }
      function useModalStackLayer(open) {
        const idRef = React.useRef(null);
        if (idRef.current === null) idRef.current = "layer-" + ++modalSequence;
        const [, setTick] = React.useState(0);
        React.useEffect(() => {
          const tick = () => setTick((value) => value + 1);
          modalStackListeners.add(tick);
          return () => modalStackListeners.delete(tick);
        }, []);
        React.useEffect(() => {
          if (open !== true) return void 0;
          const id = idRef.current;
          modalStack.push(id);
          notifyModalStack();
          return () => {
            const at = modalStack.lastIndexOf(id);
            if (at >= 0) {
              modalStack.splice(at, 1);
              notifyModalStack();
            }
          };
        }, [open]);
        return modalStack[modalStack.length - 1] === idRef.current;
      }
      var MODAL_TIERS = {
        compact: { width: 460, maxHeightVh: 70 },
        standard: { width: 560, maxHeightVh: 80 },
        detail: { width: 620, maxHeightVh: 84 },
        wide: { width: 760, maxHeightVh: 86 },
        canvas: { width: 900, maxHeightVh: 90 }
      };
      function modalTierOf(props) {
        if (props.size && MODAL_TIERS[props.size]) return props.size;
        const width = Number(props.width) || 720;
        if (width <= 460) return "compact";
        if (width <= 560) return "standard";
        if (width <= 620) return "detail";
        if (width <= 760) return "wide";
        return "canvas";
      }
      function Modal(props) {
        const S = props.S || getStyles();
        const tierName = modalTierOf(props);
        const tier = MODAL_TIERS[tierName];
        const resizable = tierName === "canvas" && Boolean(props.resizeKey);
        const [size, setSize] = useStoredSize(props.resizeKey || "modal", { w: tier.width, h: 0 });
        const requestedW = resizable && size.w ? Math.min(Math.max(size.w, 720), 960) : tier.width;
        const requestedH = resizable && size.h ? Math.min(Math.max(size.h, 480), 820) : 640;
        const dragRef = React.useRef(null);
        const sizeRef = React.useRef({ w: requestedW, h: requestedH });
        sizeRef.current = { w: requestedW, h: requestedH };
        const modalIdRef = React.useRef(null);
        if (modalIdRef.current === null) modalIdRef.current = "modal-" + ++modalSequence;
        const [, setStackTick] = React.useState(0);
        React.useEffect(() => {
          const tick = () => setStackTick((value) => value + 1);
          modalStackListeners.add(tick);
          return () => modalStackListeners.delete(tick);
        }, []);
        React.useEffect(() => {
          if (props.open !== true) return void 0;
          const id = modalIdRef.current;
          modalStack.push(id);
          notifyModalStack();
          return () => {
            const at = modalStack.lastIndexOf(id);
            if (at >= 0) {
              modalStack.splice(at, 1);
              notifyModalStack();
            }
          };
        }, [props.open]);
        const modalTop = modalStack[modalStack.length - 1] === modalIdRef.current;
        React.useEffect(() => {
          if (props.open !== true || !modalTop) return void 0;
          const onKey = (event) => {
            if (event.key === "Escape" && props.onClose) {
              event.preventDefault();
              props.onClose();
            }
          };
          window.addEventListener("keydown", onKey);
          return () => window.removeEventListener("keydown", onKey);
        }, [props.open, modalTop, props.onClose]);
        if (props.open !== true) return null;
        const overlay = {
          position: "fixed",
          inset: 0,
          zIndex: 9999,
          background: S.mask,
          display: modalTop ? "flex" : "none",
          alignItems: "center",
          justifyContent: "center",
          padding: 24
        };
        const panel = {
          position: "relative",
          width: "min(" + requestedW + "px, calc(100vw - 48px))",
          ...tierName === "canvas" ? { height: "min(" + requestedH + "px, calc(100vh - 48px))" } : {},
          maxHeight: tierName === "canvas" ? "min(90vh, calc(100vh - 48px))" : "min(" + tier.maxHeightVh + "vh, calc(100vh - 48px))",
          "--dsw-elevation-stroke-color": S.line2
        };
        const header = h("div", {
          key: "h",
          className: "dshas-modal__header"
        }, [
          h("span", { key: "t", className: "dshas-modal__title" }, props.title || ""),
          props.headerExtra ? h("span", { key: "x", style: { flex: "0 0 auto" } }, props.headerExtra) : null,
          h(Btn, {
            key: "c",
            variant: "icon",
            "aria-label": "\u5173\u95ED",
            onClick: props.onClose
          }, h(Icon, { S, name: "close" }))
        ]);
        const body = h("div", {
          key: "b",
          className: "dshas-scroll dshas-modal__body"
        }, props.children);
        const footer = props.footer ? h("div", { key: "f", className: "dshas-modal__footer" }, props.footer) : null;
        const resizeHandle = resizable ? h("div", {
          key: "rz",
          title: "\u62D6\u52A8\u8C03\u6574\u5927\u5C0F",
          onPointerDown: (event) => {
            try {
              event.preventDefault();
            } catch (error) {
            }
            const start = { x: event.clientX, y: event.clientY, w: sizeRef.current.w || requestedW, h: sizeRef.current.h || requestedH };
            const maxW = Math.max(360, Math.round((window.innerWidth || 1200) * 0.94));
            const maxH = Math.max(260, Math.round((window.innerHeight || 900) * 0.9));
            const move = (moveEvent) => {
              const w = Math.min(maxW, Math.max(360, start.w + (moveEvent.clientX - start.x)));
              const hgt = Math.min(maxH, Math.max(260, start.h + (moveEvent.clientY - start.y)));
              const next = { w, h: hgt };
              sizeRef.current = next;
              setSize(next);
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
              try {
                window.localStorage.setItem("dshas.size." + (props.resizeKey || "modal"), JSON.stringify(sizeRef.current));
              } catch (error) {
              }
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          },
          style: {
            position: "absolute",
            right: 0,
            bottom: 0,
            width: 18,
            height: 18,
            cursor: "nwse-resize",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "flex-end",
            padding: "0 3px 1px 0",
            color: S.muted,
            fontSize: 10,
            userSelect: "none"
          }
        }, "\u25E2") : null;
        return h("div", { className: "dshas-modal-overlay", style: overlay, onClick: modalTop ? props.onClose : void 0, "aria-hidden": modalTop ? void 0 : "true" }, h("div", { className: "dshas-modal", style: panel, onClick: (event) => event.stopPropagation() }, [header, body, footer, resizeHandle]));
      }
      function Select(props) {
        const S = props.S || getStyles();
        const [open, setOpen] = React.useState(false);
        const [hoverIndex, setHoverIndex] = React.useState(-1);
        const [focused, setFocused] = React.useState(false);
        const [hovered, setHovered] = React.useState(false);
        const keyboard = useModality() === "keyboard";
        const rootRef = React.useRef(null);
        const options = props.options || [];
        const current = options.find((option) => option.value === props.value);
        React.useEffect(() => {
          if (!open) return void 0;
          const onPointer = (event) => {
            if (rootRef.current !== null && !rootRef.current.contains(event.target)) setOpen(false);
          };
          const onKey = (event) => {
            if (event.key === "Escape") setOpen(false);
          };
          document.addEventListener("mousedown", onPointer);
          document.addEventListener("keydown", onKey);
          return () => {
            document.removeEventListener("mousedown", onPointer);
            document.removeEventListener("keydown", onKey);
          };
        }, [open]);
        const height = S.fieldH;
        const triggerStyle = {
          appearance: "none",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          height,
          minWidth: 0,
          padding: "0 8px 0 10px",
          border: S.borderWidth + " solid " + (open || hovered ? S.line3 : S.line2),
          borderRadius: S.radiusSm,
          background: S.card,
          color: S.text,
          fontFamily: "inherit",
          fontSize: S.fontMd,
          fontWeight: S.weightRegular,
          cursor: "pointer",
          textAlign: "left",
          outline: "none"
        };
        if (focused && keyboard) {
          triggerStyle.outline = S.focusWidth + " solid " + S.focusColor;
          triggerStyle.outlineOffset = "1px";
        }
        const trigger = h("button", {
          type: "button",
          "aria-haspopup": "listbox",
          "aria-expanded": open ? "true" : "false",
          disabled: props.disabled === true,
          style: triggerStyle,
          onClick: () => {
            if (!props.disabled) setOpen(!open);
          },
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          onKeyDown: (event) => {
            if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setOpen(true);
            }
          }
        }, [
          h("span", {
            key: "l",
            style: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: current ? S.text : S.muted }
          }, current ? current.label : props.placeholder || ""),
          h(Icon, { key: "c", S, name: "chevron", color: S.muted, size: 12 })
        ]);
        const popup = open ? h("div", {
          role: "listbox",
          style: {
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            zIndex: 30,
            maxHeight: 240,
            ...S.scrollBox,
            padding: 4,
            background: S.float,
            color: S.text,
            border: "none",
            borderRadius: S.radiusMd,
            boxShadow: S.elevationProminent,
            "--dsw-elevation-stroke-color": S.line2
          }
        }, options.map((option, index) => {
          const selected = option.value === props.value;
          const itemStyle = {
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 28,
            padding: "0 8px",
            borderRadius: S.radiusSm,
            cursor: "pointer",
            background: hoverIndex === index ? S.hover : "transparent",
            color: selected ? S.text : S.text,
            fontSize: S.fontSm,
            fontWeight: selected ? S.weightMedium : S.weightRegular
          };
          return h("div", {
            key: String(option.value) + ":" + index,
            role: "option",
            "aria-selected": selected ? "true" : "false",
            onMouseEnter: () => setHoverIndex(index),
            onMouseLeave: () => setHoverIndex(-1),
            onClick: () => {
              setOpen(false);
              if (props.onChange) props.onChange(option.value);
            },
            style: itemStyle
          }, [
            h("span", { key: "t", style: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, option.label),
            selected ? h(Icon, { key: "ok", S, name: "check", color: S.accent, size: 14 }) : null
          ]);
        })) : null;
        return h("div", {
          ref: rootRef,
          style: { position: "relative", flex: props.flex || "1 1 auto", minWidth: 0, ...props.style }
        }, [trigger, popup]);
      }
      var fmtTime = (iso) => {
        if (!iso) return "";
        try {
          return new Date(iso).toLocaleString("zh-CN", { hour12: false });
        } catch (error) {
          return String(iso);
        }
      };
      function Icon(props) {
        const S = props.S || getStyles();
        const size = props.size || 16;
        const strokeWidth = props.strokeWidth || 1.7;
        const stroke = props.color || S.muted;
        const paths = {
          close: "M4 4l8 8M12 4l-8 8",
          folder: "M2 4h4l1.5 2H14v6.5H2z",
          image: "M2.5 3.5h11v9h-11zM5 7l2 2 2.5-3 3 3.5",
          check: "M3 8.5l3.2 3.2L13 5",
          chevron: "M4.5 6.5L8 10l3.5-3.5",
          down: "M4 6l4 4 4-4",
          right: "M6 4 10 8l-4 4",
          up: "M4 10l4-4 4 4",
          left: "M10 4 6 8l4 4",
          grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01",
          locate: "M8 2v2M8 12v2M2 8h2M12 8h2M8 5.5A2.5 2.5 0 1 0 8 10.5 2.5 2.5 0 0 0 8 5.5Z",
          trash: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.6 8h5.8l.6-8",
          plus: "M8 3v10M3 8h10"
        };
        return h("svg", {
          width: size,
          height: size,
          viewBox: "0 0 16 16",
          fill: "none",
          stroke,
          strokeWidth,
          strokeLinecap: "round",
          strokeLinejoin: "round",
          "aria-hidden": "true"
        }, h("path", { d: paths[props.name] || "" }));
      }
      var MODALITY = { value: "pointer", listeners: /* @__PURE__ */ new Set(), installed: false };
      function setModality(next) {
        if (MODALITY.value === next) return;
        MODALITY.value = next;
        for (const listener of MODALITY.listeners) listener(next);
      }
      function installModality() {
        if (MODALITY.installed) return;
        MODALITY.installed = true;
        try {
          window.addEventListener("keydown", (event) => {
            if (event.key === "Tab") setModality("keyboard");
          }, true);
          window.addEventListener("pointerdown", () => setModality("pointer"), true);
          window.addEventListener("mousedown", () => setModality("pointer"), true);
        } catch (error) {
        }
      }
      function useModality() {
        const [value, setValue] = React.useState(MODALITY.value);
        React.useEffect(() => {
          installModality();
          MODALITY.listeners.add(setValue);
          return () => MODALITY.listeners.delete(setValue);
        }, []);
        return value;
      }
      function Tip(props) {
        const S = props.S || getStyles();
        const [pos, setPos] = React.useState(null);
        const show = (event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const width = Math.min(560, Math.max(320, Math.min(rect.width + 120, 560)));
          setPos({ left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 12)), top: rect.bottom + 6, width });
        };
        const hide = () => setPos(null);
        const bubble = pos === null ? null : h("div", {
          role: "tooltip",
          style: {
            position: "fixed",
            left: pos.left,
            top: pos.top,
            width: pos.width,
            zIndex: 10050,
            background: S.float,
            border: S.borderWidth + " solid " + S.line2,
            boxShadow: S.elevationPanel,
            borderRadius: S.radiusSm,
            padding: "6px 8px",
            fontSize: S.fontXs,
            lineHeight: S.lhBody,
            color: S.text,
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
            pointerEvents: "none"
          }
        }, props.text);
        const child = h("span", {
          style: { display: "inline-flex", minWidth: 0, maxWidth: "100%" },
          onMouseEnter: show,
          onMouseLeave: hide,
          onFocus: show,
          onBlur: hide,
          tabIndex: props.text ? 0 : void 0
        }, props.children);
        return h("span", { style: { display: "inline-flex", minWidth: 0, maxWidth: "100%", position: "relative" } }, [child, bubble]);
      }
      function Checkbox(props) {
        const S = props.S || getStyles();
        const checked = props.checked === true;
        const disabled = props.disabled === true;
        const [hover, setHover] = React.useState(false);
        const [focused, setFocused] = React.useState(false);
        const keyboard = useModality() === "keyboard";
        const toggle = () => {
          if (!disabled && props.onChange) props.onChange(!checked);
        };
        const box = {
          width: 16,
          height: 16,
          flex: "0 0 auto",
          boxSizing: "border-box",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          border: (checked ? 1 : S.borderWidth) + " solid " + (checked ? S.accent : hover ? S.line3 : S.line2),
          borderRadius: S.radiusXs,
          background: checked ? S.accent : "transparent",
          color: S.onAccent,
          outline: focused && keyboard ? S.focusWidth + " solid " + S.focusColor : "none",
          outlineOffset: 1,
          cursor: disabled ? "default" : "pointer",
          transition: "background-color .1s, border-color .1s"
        };
        return h("span", {
          role: "checkbox",
          "aria-checked": checked ? "true" : "false",
          "aria-disabled": disabled ? "true" : "false",
          tabIndex: disabled ? -1 : 0,
          onClick: toggle,
          onKeyDown: (event) => {
            if (event.key === " " || event.key === "Enter") {
              event.preventDefault();
              toggle();
            }
          },
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => {
            setHover(false);
          },
          onFocus: () => setFocused(true),
          onBlur: () => setFocused(false),
          style: { display: "inline-flex", alignItems: "center", gap: 6, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1, fontSize: S.fontSm, color: S.text, userSelect: "none" }
        }, [
          h("span", { key: "b", style: box }, checked ? h("svg", { key: "c", width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M3 8.5l3.2 3.2L13 5" })) : null),
          props.children || props.label ? h("span", { key: "l" }, props.children || props.label) : null
        ].filter(Boolean));
      }
      function Btn(props) {
        const S = props.S || getStyles();
        const variant = props.variant || "default";
        const disabled = props.disabled === true;
        const { S: _S, variant: _v, style, children, selected, type: _type, onClick, onKeyDown, ...rest } = props;
        const mini = variant === "mini" || variant === "keepOn";
        const icon = variant === "icon";
        const bare = variant === "bare";
        const base = {
          boxSizing: "border-box",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          height: bare ? "auto" : icon ? S.controlHIcon : mini ? S.controlHMini : S.controlH,
          width: icon ? 24 : "auto",
          padding: bare ? 0 : icon ? 0 : mini ? "0 8px" : "0 12px",
          flex: "0 0 auto",
          whiteSpace: "nowrap",
          font: "inherit",
          fontSize: mini ? S.fontXs : S.fontMd,
          fontWeight: S.weightMedium,
          lineHeight: S.lhTight,
          outline: "none",
          userSelect: "none",
          WebkitTapHighlightColor: "transparent"
        };
        const safeStyle = { ...style || {} };
        for (const key of ["background", "backgroundColor", "backgroundImage", "border", "borderColor", "color", "cursor", "transition", "boxShadow", "opacity"]) delete safeStyle[key];
        const activate = (event) => {
          if (disabled) return;
          if (typeof onClick === "function") onClick(event);
        };
        return h("div", {
          ...rest,
          className: ["dshas-btn", "dshas-btn--" + variant, props.className].filter(Boolean).join(" "),
          role: "button",
          tabIndex: disabled ? -1 : 0,
          "aria-disabled": disabled ? "true" : "false",
          "aria-pressed": selected === true ? "true" : void 0,
          style: { ...base, ...safeStyle },
          onClick: activate,
          onKeyDown: (event) => {
            if (!disabled && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              activate(event);
            }
            if (typeof onKeyDown === "function") onKeyDown(event);
          }
        }, children);
      }
      function Spinner(props) {
        const S = props.S || getStyles();
        const size = props.size || 13;
        return h("svg", {
          width: size,
          height: size,
          viewBox: "0 0 24 24",
          "aria-hidden": "true",
          style: { flex: "0 0 auto", animation: "dshas-spin 1s linear infinite" }
        }, [
          h("circle", { key: "c", cx: 12, cy: 12, r: 9, fill: "none", stroke: S.line3, strokeWidth: 3 }),
          h("path", { key: "p", d: "M12 3a9 9 0 0 1 9 9", fill: "none", stroke: S.keepAccent, strokeWidth: 3, strokeLinecap: "round" })
        ]);
      }

      // client/src/views/ExportSection.js
      function ExportSection(props) {
        const S = props.S;
        const t2 = props.t;
        const fill2 = props.fill;
        const results = props.results || [];
        const keeps = props.keeps || [];
        const keepsTotal = props.keepsTotal || 0;
        const fileRow = props.fileRow;
        const blocks = results.map((result) => {
          const expanded = props.openExportId === result.id;
          const files = (result.files || []).filter((item) => item.abs);
          const layerFiles = files.filter((item) => /\/layers\//.test(item.path));
          const maskFiles = files.filter((item) => /\/masks\//.test(item.path));
          const otherFiles = files.filter((item) => !/\/layers\//.test(item.path) && !/\/masks\//.test(item.path));
          const lineParts = [
            h("span", { key: "id", style: { font: "12px ui-monospace,monospace" } }, result.id),
            h("span", { key: "n", style: S.badge }, fill2(t2("files"), { count: files.length })),
            h(
              "span",
              { key: "f", style: { ...S.badge, color: result.formats === "png" ? S.text : S.keepAccent, fontWeight: S.weightMedium } },
              result.formats === "png" ? "\u4EC5\u56FE\u5C42" : result.formats === "atlas" ? "\u4EC5\u56FE\u96C6" : "\u56FE\u5C42 + \u56FE\u96C6"
            )
          ];
          const sources = result.sources || [];
          if (sources.length > 0) lineParts.push(h("span", { key: "s", style: S.hint }, "\u6765\u81EA " + sources.map((item) => item.resultId + "#" + item.indices.join(",")).join(" + ")));
          const line = h("div", {
            key: "line",
            style: { ...S.resultLine, cursor: "pointer", borderTop: "none", paddingBottom: 2 },
            title: expanded ? "\u6536\u8D77" : "\u5C55\u5F00\u6587\u4EF6\u5217\u8868",
            onClick: () => {
              if (props.onToggleExport) props.onToggleExport(expanded ? "__none__" : result.id);
            }
          }, lineParts.concat([
            h(
              "span",
              { key: "tg", style: { ...S.hint, marginLeft: "auto", color: S.muted, display: "inline-flex", alignItems: "center", gap: 4 } },
              expanded ? "\u6536\u8D77" : "\u5C55\u5F00",
              h(Icon, { key: "i", S, name: expanded ? "up" : "down", size: 13, strokeWidth: 1.8 })
            )
          ]));
          const layerBlock = layerFiles.length ? h("div", { key: "lay" }, [
            h("div", { key: "h", style: { ...S.hint, color: S.text, marginBottom: 2 } }, "\u56FE\u5C42\uFF08" + layerFiles.length + "\uFF09"),
            ...layerFiles.map(fileRow)
          ]) : null;
          const maskBlock = maskFiles.length ? h("div", { key: "mk", style: { marginTop: 6 } }, [
            h("div", { key: "h", style: { ...S.hint, color: S.text, marginBottom: 2 } }, "\u906E\u7F69\uFF08" + maskFiles.length + "\uFF0C\u5355\u901A\u9053 alpha\uFF09"),
            ...maskFiles.map(fileRow)
          ]) : null;
          const otherBlock = otherFiles.length ? h("div", { key: "ot", style: { marginTop: 6 } }, [
            h("div", { key: "h", style: { ...S.hint, color: S.text, marginBottom: 2 } }, "\u5176\u4ED6\uFF08" + otherFiles.length + "\uFF09"),
            ...otherFiles.map(fileRow)
          ]) : null;
          const cardStyle = {
            background: S.card,
            border: S.borderWidth + " solid " + (expanded ? S.line3 : S.line2),
            borderLeft: expanded ? S.railW + " solid " + S.keepAccent : S.borderWidth + " solid " + S.line2,
            borderRadius: S.radiusMd,
            padding: expanded ? "8px 10px 8px 7px" : "8px 10px",
            marginBottom: 6
          };
          return h("div", { key: result.id, style: cardStyle }, [line].concat(expanded ? [layerBlock, maskBlock, otherBlock].filter(Boolean) : []));
        });
        const latest = results.length ? results[results.length - 1] : null;
        const staleLine = latest && latest.stackStale ? h("div", { key: "stale", style: { ...S.warnLine, marginTop: 6 } }, "\u5BFC\u51FA\u5305\u5DF2\u8FC7\u671F\uFF1A\u5BFC\u51FA\u4E4B\u540E\u5C42\u6808\u6216\u5C42\u6587\u4EF6\u53D8\u8FC7\uFF0C\u8BF7\u91CD\u65B0\u5BFC\u51FA\u518D\u4EA4\u4ED8") : null;
        const summary = h(
          "div",
          { key: "sum", style: S.hint },
          keepsTotal > 0 ? "\u5C06\u5BFC\u51FA " + keepsTotal + " \u9879\uFF08\u6765\u81EA " + Array.from(new Set(keeps.map((item) => item.resultId))).join("\u3001") + "\uFF09\uFF1A" + keeps.map((item) => item.resultId + "#" + item.index).join("\u3001") : "\u8FD8\u6CA1\u6709\u4FDD\u7559\u5C42\uFF1A\u5148\u5728\u300C\u62C6\u5C42\u300D\u52FE\u9009\uFF0C\u518D\u5728\u5C42\u6808\u5361\u7247\u5E95\u90E8\u300C\u786E\u8BA4\u8FD9\u7248\u300D"
        );
        const canExport = props.confirmedNow === true && (props.formatPng || props.formatAtlas);
        const exportBtn = h(Btn, {
          key: "exp",
          type: "button",
          title: canExport ? "\u6309\u5F53\u524D\u5C42\u6808\u5BFC\u51FA" : props.confirmedNow ? "\u81F3\u5C11\u52FE\u4E00\u9879\u5BFC\u51FA\u683C\u5F0F" : "\u5148\u786E\u8BA4\u8FD9\u7248\u5C42\u6808\uFF08\u5C42\u6808\u5361\u7247\u5E95\u90E8\u300C\u786E\u8BA4\u8FD9\u7248\u300D\uFF09",
          style: props.primaryAction === false ? { ...S.btn, opacity: props.exporting || !canExport ? 0.6 : 1 } : props.exporting || !canExport ? { ...S.btnPrimary, opacity: 0.6 } : S.btnPrimary,
          disabled: props.exporting === true || !canExport,
          onClick: () => {
            if (props.onExport) props.onExport();
          }
        }, props.exporting ? t2("exporting") : t2("export"));
        const formatBox = (label, checked, onChange) => h(Checkbox, { key: label, S, checked, onChange }, label);
        const formatRow = h("div", { key: "fmt", style: { ...S.actions, marginTop: 8 } }, [
          h("span", { key: "l", style: { ...S.hint, color: S.text } }, "\u4E0B\u6B21\u5BFC\u51FA\u683C\u5F0F"),
          formatBox("\u56FE\u5C42 PNG", props.formatPng === true, () => {
            if (props.onFormatPng) props.onFormatPng(!props.formatPng);
          }),
          formatBox("\u56FE\u96C6 + \u906E\u7F69", props.formatAtlas === true, () => {
            if (props.onFormatAtlas) props.onFormatAtlas(!props.formatAtlas);
          }),
          props.formatPng || props.formatAtlas ? null : h("span", { key: "w", style: S.warnLine }, "\u81F3\u5C11\u52FE\u4E00\u9879"),
          h("span", { key: "n", style: { ...S.hint, flex: "1 1 auto", textAlign: "right" } }, "\u4E0B\u9762\u7684\u5217\u8868\u662F\u5386\u53F2\u4EA7\u7269\uFF0C\u5404\u81EA\u683C\u5F0F\u89C1\u53F3\u4FA7\u6807\u7B7E")
        ]);
        const actions = h("div", { key: "act", style: S.actions }, [
          exportBtn,
          props.message ? h("span", { key: "m", style: S.hint }, props.message) : null
        ]);
        const children = [summary, staleLine, formatRow, actions].filter(Boolean).concat(blocks.length ? [h("div", { key: "hist", style: { ...S.hint, color: S.text, marginTop: 10, marginBottom: 2 } }, "\u5386\u53F2\u5BFC\u51FA\uFF08" + blocks.length + "\uFF09")] : []).concat(blocks);
        return h("div", null, children);
      }

      // client/src/views/ExportHistoryPanel.js
      function isExportCurrent(result, confirmed, digest) {
        if (!result || !confirmed) return false;
        return String(result.deliverableDigest || result.keepsDigest || "") === String(digest || "");
      }
      function useExportSelection(exports, confirmed, digest, delivers) {
        const list = Array.isArray(exports) ? exports : [];
        const latest = list.length ? list[list.length - 1] : null;
        const latestId = latest ? String(latest.id || "") : "";
        const [pickedId, setPickedId] = React.useState("");
        React.useEffect(() => {
          setPickedId("");
        }, [latestId]);
        const selectedExport = pickedId && list.find((item) => String(item.id || "") === String(pickedId)) || latest;
        const exportCurrent = isExportCurrent(selectedExport, confirmed, digest);
        const selectedDeliver = selectedExport ? (Array.isArray(delivers) ? delivers : []).filter((item) => String(item.exportId || "") === String(selectedExport.id || "")).slice(-1)[0] || null : null;
        const deliveredCurrent = Boolean(exportCurrent && selectedDeliver);
        return {
          selectedExport,
          selectedExportId: selectedExport ? String(selectedExport.id || "") : "",
          setSelectedExportId: setPickedId,
          exportCurrent,
          deliveredCurrent,
          selectedDeliver
        };
      }
      function ExportPicker(props) {
        const S = props.S;
        const options = Array.isArray(props.options) ? props.options : [];
        if (options.length <= 1) return null;
        return h("div", { key: "pick", style: { display: "flex", flexDirection: "column", gap: 4, marginBottom: 6 } }, [
          h("div", { key: "row", style: { display: "flex", alignItems: "center", gap: 8 } }, [
            h("span", { key: "l", style: { ...S.hint, flex: "0 0 auto" } }, "\u4EA4\u4ED8\u54EA\u4E00\u4EFD\u5BFC\u51FA"),
            h(Select, {
              S,
              options,
              value: props.value,
              onChange: (value) => {
                if (props.onChange) props.onChange(value);
              },
              style: { flex: "1 1 auto", minWidth: 0, maxWidth: 260 }
            })
          ]),
          h("span", { key: "n", style: { ...S.hint, marginLeft: 2 } }, props.note || "\u5171 " + options.length + " \u4EFD\uFF0C\u9ED8\u8BA4\u6700\u65B0")
        ]);
      }
      function exportDirAbs(workspaceDir, relative) {
        if (!relative) return "";
        if (/^[a-zA-Z]:[\\/]/.test(relative) || String(relative).startsWith("/")) return String(relative);
        const base = String(workspaceDir || "").replace(/[\\/]$/, "");
        return base ? base + "\\" + String(relative).replace(/\//g, "\\") : String(relative);
      }
      function exportSummary(result) {
        if (result.kind === "scene-export" && result.video) {
          return String(result.video.width) + "\xD7" + String(result.video.height) + " \xB7 " + String(result.video.fps) + "fps \xB7 " + String(result.video.frameCount) + " \u5E27 \xB7 " + String(result.video.codec) + "/" + String(result.video.audioCodec || "");
        }
        if (result.kind === "sprite-export") {
          return [result.capability || "", result.assetId ? result.assetId + "@v" + String(result.assetVersion || "?") : ""].filter(Boolean).join(" \xB7 ");
        }
        return "";
      }
      function ExportHistoryPanel(props) {
        const S = props.S;
        const api = props.api;
        const exports = Array.isArray(props.exports) ? props.exports : [];
        const delivers = Array.isArray(props.delivers) ? props.delivers : [];
        if (exports.length === 0) return null;
        const selectedId = String(props.selectedExportId || "");
        const pickerOptions = exports.slice().reverse().map((result) => {
          const count = Array.isArray(result.files) ? result.files.length : Number(result.fileCount || 0);
          const valid = isExportCurrent(result, props.confirmed === true, props.confirmDigest);
          return { value: String(result.id || ""), label: String(result.id || "") + " \xB7 " + count + " \u6587\u4EF6 \xB7 " + (valid ? "\u5F53\u524D\u6709\u6548" : "\u5DF2\u8FC7\u671F") };
        });
        const rows = exports.slice().reverse().map((result) => {
          const valid = isExportCurrent(result, props.confirmed === true, props.confirmDigest);
          const delivered = delivers.some((item) => String(item.exportId || "") === String(result.id || ""));
          const selected = selectedId === String(result.id || "");
          const count = Array.isArray(result.files) ? result.files.length : Number(result.fileCount || 0);
          const summary = exportSummary(result);
          const openFolder = () => {
            const dir = exportDirAbs(props.workspaceDir, result.dir);
            if (dir) void api.post("osopen", { path: dir, mode: "folder" });
          };
          return h("div", {
            key: result.id,
            "data-probe": "export-history-row",
            style: {
              background: S.card,
              border: S.borderWidth + " solid " + (selected ? S.line3 : S.line2),
              borderLeft: selected ? S.railW + " solid " + S.keepAccent : S.borderWidth + " solid " + S.line2,
              borderRadius: S.radiusMd,
              padding: selected ? "8px 10px 8px 7px" : "8px 10px",
              marginBottom: 6
            }
          }, [
            h("div", { key: "line", style: { ...S.resultLine } }, [
              h("span", { key: "id", style: { font: "12px ui-monospace,monospace" } }, String(result.id || "")),
              h("span", { key: "n", style: S.badge }, count + " \u6587\u4EF6"),
              h("span", { key: "state", style: { ...S.badge, color: valid ? S.ok : S.warn, borderColor: valid ? S.ok : S.warn } }, valid ? "\u5F53\u524D\u6709\u6548" : "\u5DF2\u8FC7\u671F"),
              delivered ? h("span", { key: "deliv", style: { ...S.badge, color: S.ok, borderColor: S.ok } }, "\u5DF2\u4EA4\u4ED8") : null,
              h("span", { key: "gap", style: { flex: "1 1 auto" } }),
              result.dir ? h(Btn, { key: "folder", variant: "mini", "data-probe": "export-history-folder-" + String(result.id || ""), onClick: openFolder }, "\u6587\u4EF6\u5939") : null
            ]),
            summary || result.createdAt || result.at ? h("div", { key: "meta", style: { ...S.hint, marginTop: 2 } }, [summary, summary && (result.createdAt || result.at) ? " \xB7 " : "", fmtTime(result.createdAt || result.at || "")].filter(Boolean).join("")) : null
          ]);
        });
        return h("div", { key: "export-history", "data-probe": "export-history", style: { display: "flex", flexDirection: "column", gap: 4 } }, [
          h("div", { key: "title", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u5386\u53F2\u5BFC\u51FA\uFF08" + exports.length + "\uFF09"),
          h(ExportPicker, {
            key: "export-picker",
            S,
            options: pickerOptions,
            value: selectedId,
            onChange: (value) => {
              if (props.onSelect) props.onSelect(String(value || ""));
            },
            note: "\u5171 " + pickerOptions.length + " \u4EFD\uFF0C\u9ED8\u8BA4\u6700\u65B0"
          }),
          ...rows
        ]);
      }

      // client/src/views/DeliverSection.js
      function DeliverSection(props) {
        const S = props.S;
        const t2 = props.t;
        const taskId = props.taskId;
        const delivered = props.delivered || null;
        const exportList = props.exportResults || [];
        const deliverExportId = props.deliverExportId || "";
        const publishes = props.publishes || [];
        const exportFiles = exportList.reduce((sum, item) => sum + (item.files || []).length, 0);
        const latestExportStale = exportList.length ? Boolean(exportList[exportList.length - 1].stackStale) : false;
        const canDeliver = !latestExportStale && (Boolean(delivered) || exportFiles > 0);
        const deliveredText = delivered ? "\u5DF2\u4EA4\u4ED8 " + delivered.id + " \xB7 " + (delivered.fileCount || 0) + " \u4E2A\u6587\u4EF6 \xB7 " + Math.round((delivered.bytes || 0) / 1024) + " KB \xB7 \u5F15\u7528 " + (delivered.exportId || "") + " \xB7 " + String(delivered.createdBy || "") : latestExportStale ? "\u5BFC\u51FA\u5305\u5DF2\u8FC7\u671F\uFF08\u5C42\u6808/\u5C42\u6587\u4EF6\u5728\u5BFC\u51FA\u540E\u53D8\u8FC7\uFF09\uFF1A\u91CD\u65B0\u5BFC\u51FA\u540E\u624D\u80FD\u4EA4\u4ED8" : exportFiles > 0 ? "\u5DF2\u5BFC\u51FA " + exportFiles + " \u4E2A\u6587\u4EF6\uFF0C\u53EF\u4EE5\u4EA4\u4ED8" : "\u8FD8\u6CA1\u6709\u53EF\u4EA4\u4ED8\u7684\u4EA7\u7269\uFF08\u5148\u5BFC\u51FA\uFF09";
        const exportOptions = exportList.slice().reverse().map((item) => ({
          value: item.id,
          label: item.id + " \xB7 " + (item.files || []).length + " \u6587\u4EF6 \xB7 " + (item.formats === "png" ? "\u4EC5\u56FE\u5C42" : item.formats === "atlas" ? "\u4EC5\u56FE\u96C6" : "\u56FE\u5C42+\u56FE\u96C6")
        }));
        const chosenExport = deliverExportId || (exportList.length ? exportList[exportList.length - 1].id : "");
        const exportPicker = h(ExportPicker, {
          key: "export-picker",
          S,
          options: exportOptions,
          value: chosenExport,
          onChange: (value) => {
            if (props.onChooseExport) props.onChooseExport(value);
          },
          note: "\u5171 " + exportOptions.length + " \u4EFD\uFF0C\u9ED8\u8BA4\u6700\u65B0"
        });
        const actions = h("div", { key: "a", style: S.actions }, [
          h(Btn, {
            key: "go",
            variant: delivered || props.primaryAction === false ? "mini" : "primary",
            disabled: !canDeliver,
            title: canDeliver ? "\u751F\u6210\u4EA4\u4ED8\u5355\u5E76\u6807\u8BB0\u5B8C\u6210" : "\u5148\u5BFC\u51FA",
            onClick: () => {
              if (props.onDeliver) props.onDeliver();
            }
          }, delivered ? "\u91CD\u65B0\u4EA4\u4ED8" : "\u4EA4\u4ED8"),
          props.fileExportAction || null,
          h(Btn, {
            key: "pub",
            variant: "mini",
            "data-probe": "publish-open",
            title: "\u628A\u9009\u4E2D\u7684\u5BFC\u51FA\u6253\u6210 zip \u5199\u5230\u6307\u5B9A\u76EE\u5F55\uFF08\u4EA4\u4ED8\u7269\u4E00\u4E2A\u6587\u4EF6\uFF09",
            onClick: () => {
              if (props.onOpenPublish) props.onOpenPublish();
            }
          }, "\u5BFC\u51FA zip \u5230\u76EE\u5F55\u2026"),
          delivered ? h(Btn, {
            key: "cp",
            variant: "mini",
            onClick: () => {
              if (props.onCopy) {
                props.onCopy("[asset-studio] \u4EA4\u4ED8 " + taskId + "\uFF08" + delivered.id + "\uFF09\uFF1A" + delivered.dir + "/deliver.json \xB7 " + (delivered.fileCount || 0) + " \u4E2A\u6587\u4EF6");
              }
            }
          }, "\u590D\u5236\u4EA4\u4ED8\u8BF4\u660E") : null,
          delivered ? h(Btn, { key: "det", variant: "mini", onClick: () => {
            if (props.onOpenDetail) props.onOpenDetail(delivered);
          } }, "\u8BE6\u60C5") : null,
          delivered ? h(Btn, { key: "f", variant: "mini", onClick: () => {
            if (props.onOpenFolder) props.onOpenFolder(delivered);
          } }, "\u6587\u4EF6\u5939") : null
        ]);
        const publishHistory = publishes.length ? h("div", { key: "pub", style: { display: "flex", flexDirection: "column", gap: 4, marginTop: 8 } }, [
          h("div", { key: "ph", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u53D1\u5E03\u5386\u53F2\uFF08" + publishes.length + "\uFF09"),
          ...publishes.map((item, index) => h("div", {
            key: "p" + index,
            style: { display: "flex", alignItems: "center", gap: 8, fontSize: S.fontXs, borderTop: S.borderWidth + " solid " + S.line, paddingTop: 3 }
          }, [
            h("span", { key: "id", style: { fontFamily: S.fontCode, color: S.muted } }, item.id),
            h(
              "span",
              { key: "z", title: item.zip, style: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
              String(item.zip || "").split(/[\\/]/).pop() || ""
            ),
            h("span", { key: "s", style: { fontFamily: S.fontCode, color: S.muted } }, String(item.sha256 || "").slice(0, 8)),
            h("span", { key: "t", style: S.hint }, fmtTime(item.at)),
            h(Btn, { key: "o", variant: "mini", onClick: () => {
              if (props.onOpenPublishFolder) props.onOpenPublishFolder(item);
            } }, "\u6587\u4EF6\u5939")
          ]))
        ]) : null;
        return h("div", null, [
          h("div", { key: "s", style: delivered ? { ...S.hint, color: S.text } : S.hint }, deliveredText),
          exportPicker,
          actions,
          publishHistory
        ]);
      }

      // client/src/views/InputPool.js
      function InputPool(props) {
        const S = props.S;
        const t2 = props.t;
        const Thumb = props.Thumb;
        const inputs = (props.inputs || []).filter((item) => !item.removedAt);
        const defaultInputId = inputs.length ? inputs[inputs.length - 1].id : "";
        const dirty = props.dirty || [];
        const canRemove = inputs.length > 1;
        const [moreId, setMoreId] = React.useState("");
        const moreRef = React.useRef(null);
        React.useEffect(() => {
          if (!moreId) return void 0;
          const onDown = (event) => {
            if (moreRef.current && !moreRef.current.contains(event.target)) setMoreId("");
          };
          document.addEventListener("mousedown", onDown);
          return () => document.removeEventListener("mousedown", onDown);
        }, [moreId]);
        const menuButton = (key, label, probe, title, onClick) => h(Btn, {
          key,
          variant: "mini",
          "data-probe": probe,
          title,
          style: { justifyContent: "flex-start", width: "100%" },
          onClick: () => {
            if (onClick) onClick();
          }
        }, label);
        const row = (item) => {
          const itemDirty = dirty.indexOf(String(item.path || "")) >= 0;
          const open = moreId === item.id;
          const close = () => setMoreId("");
          return h("div", {
            key: item.id,
            style: { display: "flex", gap: 8, alignItems: "center", padding: "4px 0", borderTop: S.borderWidth + " solid " + S.line }
          }, [
            h(Thumb, {
              key: "t",
              abs: item.abs,
              S,
              version: props.version || "",
              style: { width: 40, height: 40, flex: "0 0 40px", objectFit: "contain", borderRadius: S.radiusXs, background: S.checkerSmall },
              onZoom: () => {
                if (props.onZoom) props.onZoom(item);
              }
            }),
            h("div", { key: "i", style: { minWidth: 0, flex: "1 1 auto" } }, [
              h("div", {
                key: "n",
                style: { fontSize: S.fontSm, color: itemDirty || item.assetStatus === "deprecated" ? S.warn : S.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
              }, (item.name || item.path) + (itemDirty ? " \xB7 \u672A\u63D0\u4EA4" : "")),
              h(
                "div",
                { key: "r", style: S.hint },
                (item.assetStatus === "deprecated" ? "\u5DF2\u5F03\u7528 \xB7 \u5F15\u7528\u4FDD\u7559 \xB7 " : "") + item.id + (item.assetId ? " \xB7 " + item.assetId + "@v" + item.assetVersion : "") + " \xB7 " + item.role + (item.supersededBy ? " \xB7 \u5DF2\u6362\u7248" : "") + " \xB7 " + String(item.sha256 || "").slice(0, 8) + (item.id === defaultInputId ? " \xB7 \u9ED8\u8BA4\u62C6\u8FD9\u5F20" : "")
              )
            ]),
            h(Btn, {
              key: "imp",
              variant: "mini",
              "data-probe": "input-import",
              title: "\u628A\u8FD9\u5F20\u56FE\u590D\u5236\u6210\u4E00\u4E2A\u65B0\u8F6E\u6B21\uFF08op=import\uFF09\uFF0C\u53EF\u5728\u5C42\u6808\u91CC\u52FE\u9009/\u5BFC\u51FA",
              onClick: () => {
                if (props.onImport) props.onImport(item);
              }
            }, "\u52A0\u5165\u5C42\u6808"),
            h("div", {
              key: "more",
              style: { position: "relative", flex: "0 0 auto" },
              ref: open ? moreRef : null
            }, [
              h(Btn, {
                key: "more-btn",
                variant: "mini",
                "data-probe": "input-more",
                title: "\u66F4\u591A\u8F93\u5165\u52A8\u4F5C",
                onClick: (event) => {
                  if (event) event.stopPropagation();
                  setMoreId(open ? "" : item.id);
                }
              }, "\u66F4\u591A"),
              open ? h("div", {
                key: "menu",
                style: {
                  position: "absolute",
                  right: 0,
                  top: "100%",
                  marginTop: 4,
                  zIndex: 30,
                  minWidth: 132,
                  padding: S.space4,
                  display: "flex",
                  flexDirection: "column",
                  gap: S.space4,
                  background: S.float,
                  border: S.borderWidth + " solid " + S.line2,
                  borderRadius: S.radiusSm,
                  boxShadow: S.elevationPanel
                },
                onClick: (event) => event.stopPropagation()
              }, [
                menuButton("ag", "\u667A\u80FD\u4F53", "input-agent", "\u590D\u5236\u4EA4\u63A5\u5F15\u7528\uFF08\u8F93\u5165\u6C60 in-x + \u9700\u6C42\u884C\uFF09", () => {
                  if (props.onCopy) props.onCopy("[asset-studio] " + props.taskId + "/" + item.id + " \xB7 \u8F93\u5165\u6C60 \xB7 " + (item.name || item.path) + "\n\u9700\u6C42\uFF1A", item.id);
                  close();
                }),
                menuButton("ed", "\u7F16\u8F91", "input-open", "\u7528\u5916\u90E8\u7F16\u8F91\u5668\u6253\u5F00\u8FD9\u5F20", () => {
                  if (props.onOpenWith) props.onOpenWith(item.abs, "editor");
                  close();
                }),
                menuButton("fd", "\u6587\u4EF6\u5939", "input-folder", "\u5728\u6587\u4EF6\u5939\u4E2D\u5B9A\u4F4D", () => {
                  if (props.onOpenWith) props.onOpenWith(item.abs, "folder");
                  close();
                }),
                itemDirty ? menuButton("up", "\u66F4\u65B0", "input-update", "\u63D0\u4EA4\u8FD9\u5F20\u6587\u4EF6\u7684\u6539\u52A8\uFF08\u5916\u90E8\u7F16\u8F91\u540E\uFF09", () => {
                  if (props.onUpdate) props.onUpdate(item);
                  close();
                }) : null,
                canRemove ? menuButton("rm", "\u79FB\u9664", "input-remove", "\u53EA\u79FB\u51FA\u8F93\u5165\u6C60\uFF0C\u6587\u4EF6\u4FDD\u7559", () => {
                  if (props.onRemove) props.onRemove(item);
                  close();
                }) : null
              ].filter(Boolean)) : null
            ])
          ].filter(Boolean));
        };
        const header = h("div", { key: "ih", style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 4 } }, [
          h("span", { key: "t", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u8F93\u5165\u6C60 \xB7 " + inputs.length + " \u5F20"),
          h("span", { key: "h", style: S.hint }, "\u62C6\u5C42\u65F6\u7528 inputId \u6307\u5B9A\u7528\u54EA\u5F20"),
          h("span", { key: "sp", style: { flex: "1 1 auto" } }),
          h("label", {
            key: "center",
            style: { display: "flex", alignItems: "center", gap: 4, fontSize: S.fontSm, color: S.text },
            title: "\u5BFC\u5165\u5C42\u9ED8\u8BA4\u843D\u5728 (0,0)\uFF1B\u52FE\u9009\u540E\u653E\u5728\u753B\u5E03\u4E2D\u592E\uFF08\u53EA\u662F\u521D\u503C\uFF0C\u4E4B\u540E\u53EF\u62D6\uFF09"
          }, [
            h(Checkbox, { key: "c", S, checked: props.importCenter === true, onChange: () => {
              if (props.onToggleImportCenter) props.onToggleImportCenter();
            }, "data-probe": "input-center" }),
            h("span", { key: "t" }, "\u5BFC\u5165\u5C45\u4E2D")
          ]),
          h(Btn, { key: "add", variant: "mini", title: "\u4ECE\u8D44\u4EA7\u6C60\u9009\u62E9\u8F93\u5165\uFF1B\u4E5F\u53EF\u4ECE\u6587\u4EF6\u5BFC\u5165", "data-probe": "input-add", onClick: () => {
            if (props.onAdd) props.onAdd();
          } }, "\u6DFB\u52A0\u8D44\u4EA7\u2026")
        ]);
        const rows = inputs.length ? inputs.map(row) : [h("div", { key: "none", style: S.hint }, t2("noRef"))];
        return h("div", null, [header].concat(rows).concat([
          props.message !== "" ? h("div", { key: "m", style: { ...S.hint, marginTop: 4 } }, props.message) : null
        ].filter(Boolean)));
      }

      // client/src/views/PositionModal.js
      function PositionModal(props) {
        const api = props.api;
        const Thumb = props.Thumb;
        const S = props.S;
        const open = props.open === true;
        const canvasSize = props.canvas || { w: 512, h: 512 };
        const keeps = props.keeps || [];
        const target = props.target;
        const [bbox, setBbox] = React.useState(null);
        const [msg, setMsg] = React.useState("");
        const [saving, setSaving] = React.useState(false);
        const [images, setImages] = React.useState([]);
        const boxRef = React.useRef(null);
        const boardRef = React.useRef(null);
        const [boardSize, setBoardSize] = React.useState({ w: 600, h: 420 });
        const dragRef = React.useRef(null);
        const initialKey = target ? target.resultId + "#" + target.index : keeps[0] ? keeps[0].resultId + "#" + keeps[0].index : "";
        const [selectedKey, setSelectedKey] = React.useState(initialKey);
        const targetKey = selectedKey;
        const targetKeep = keeps.find((item) => item.resultId + "#" + item.index === targetKey) || null;
        React.useEffect(() => {
          if (open) setSelectedKey(initialKey);
        }, [open]);
        React.useEffect(() => {
          if (!open || !targetKeep) return;
          const box = targetKeep.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h };
          setBbox({ x: Number(box.x) || 0, y: Number(box.y) || 0, w: Number(box.w) || canvasSize.w, h: Number(box.h) || canvasSize.h });
          setMsg("");
        }, [open, targetKey, canvasSize.w, canvasSize.h]);
        React.useEffect(() => {
          if (!open) return void 0;
          let live = true;
          const urls = [];
          void (async () => {
            const loaded = [];
            for (const item of keeps) {
              const abs = (props.layerAbs || /* @__PURE__ */ new Map()).get(item.resultId + "#" + item.index);
              if (!abs) continue;
              try {
                const response = await fetch(api.image(abs, props.version || ""), { cache: "no-store" });
                if (!response.ok) continue;
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                urls.push(url);
                loaded.push({ key: item.resultId + "#" + item.index, url });
              } catch (error) {
              }
            }
            if (live) setImages(loaded);
          })();
          return () => {
            live = false;
            for (const url of urls) URL.revokeObjectURL(url);
          };
        }, [open, keeps.length, targetKey, props.version]);
        React.useEffect(() => {
          if (!open) return void 0;
          const el = boardRef.current;
          if (!el) return void 0;
          const measure = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 1 && rect.height > 1) setBoardSize({ w: rect.width, h: rect.height });
          };
          measure();
          const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
          if (observer) observer.observe(el);
          window.addEventListener("resize", measure);
          return () => {
            if (observer) observer.disconnect();
            window.removeEventListener("resize", measure);
          };
        }, [open]);
        if (!open) return null;
        const VIEW_W = Math.max(1, boardSize.w);
        const VIEW_H = Math.max(1, boardSize.h);
        const scale = Math.min(VIEW_W / Math.max(1, canvasSize.w), VIEW_H / Math.max(1, canvasSize.h));
        const viewW = Math.round(canvasSize.w * scale);
        const viewH = Math.round(canvasSize.h * scale);
        const pointOf = (event) => {
          const rect = boxRef.current.getBoundingClientRect();
          return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
        };
        const onDown = (event) => {
          if (!bbox) return;
          const point = pointOf(event);
          const hit = (box) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
          if (!hit(bbox)) {
            const byPoint = keeps.slice().reverse().find((item) => hit(item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h }));
            if (byPoint) {
              setSelectedKey(byPoint.resultId + "#" + byPoint.index);
              return;
            }
            return;
          }
          dragRef.current = { dx: point.x - bbox.x, dy: point.y - bbox.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        };
        const onMove = (event) => {
          const drag = dragRef.current;
          if (!drag || !bbox) return;
          const point = pointOf(event);
          const x = Math.max(0, Math.min(canvasSize.w - bbox.w, point.x - drag.dx));
          const y = Math.max(0, Math.min(canvasSize.h - bbox.h, point.y - drag.dy));
          setBbox({ ...bbox, x: Math.round(x), y: Math.round(y) });
        };
        const onUp = (event) => {
          dragRef.current = null;
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch (error) {
          }
        };
        const save = async () => {
          if (!bbox || !targetKeep) return;
          setSaving(true);
          try {
            const body = await api.post("bbox", { session: props.session, taskId: props.taskId, resultId: targetKeep.resultId, index: targetKeep.index, bbox });
            if (body && body.error) throw new Error(body.error);
            setMsg("\u4F4D\u7F6E\u5DF2\u4FDD\u5B58\uFF1B\u786E\u8BA4\u4F1A\u56E0\u6B64\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4\u8FD9\u7248");
            if (props.onSaved) props.onSaved();
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setSaving(false);
          }
        };
        const centerGroup = async () => {
          if (keeps.length < 2) return;
          setSaving(true);
          try {
            const boxes = keeps.map((item) => {
              const box = item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h };
              return { item, box: { x: Number(box.x) || 0, y: Number(box.y) || 0, w: Number(box.w) || 1, h: Number(box.h) || 1 } };
            });
            const minX = Math.min(...boxes.map((row) => row.box.x));
            const minY = Math.min(...boxes.map((row) => row.box.y));
            const maxX = Math.max(...boxes.map((row) => row.box.x + row.box.w));
            const maxY = Math.max(...boxes.map((row) => row.box.y + row.box.h));
            const dx = Math.round((canvasSize.w - (maxX - minX)) / 2 - minX);
            const dy = Math.round((canvasSize.h - (maxY - minY)) / 2 - minY);
            for (const row of boxes) {
              const body = await api.post("bbox", {
                session: props.session,
                taskId: props.taskId,
                resultId: row.item.resultId,
                index: row.item.index,
                bbox: { x: row.box.x + dx, y: row.box.y + dy, w: row.box.w, h: row.box.h }
              });
              if (body && body.error) throw new Error(body.error);
            }
            setMsg("\u6574\u7EC4\u5DF2\u5C45\u4E2D\uFF08\u76F8\u5BF9\u4F4D\u7F6E\u4E0D\u53D8\uFF09");
            if (props.onSaved) props.onSaved();
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setSaving(false);
          }
        };
        const field = (label, key) => h(
          "label",
          { key, style: { ...S.hint, display: "flex", alignItems: "center", gap: 4 } },
          label,
          h(Field, {
            style: { width: 64 },
            value: String(bbox ? bbox[key] : ""),
            onChange: (event) => {
              const value = Number(event.target.value);
              if (!Number.isFinite(value) || !bbox) return;
              const next = { ...bbox, [key]: value };
              if (key === "x") next.x = Math.max(0, Math.min(canvasSize.w - next.w, value));
              if (key === "y") next.y = Math.max(0, Math.min(canvasSize.h - next.h, value));
              setBbox(next);
            }
          })
        );
        const layerBoxes = keeps.map((item) => {
          const key = item.resultId + "#" + item.index;
          const loaded = images.find((row) => row.key === key);
          const box = key === targetKey && bbox ? bbox : item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h };
          return h(Thumb, {
            key,
            S,
            src: loaded ? loaded.url : "",
            alt: key,
            onZoom: void 0,
            style: {
              position: "absolute",
              left: Math.round(box.x * scale),
              top: Math.round(box.y * scale),
              width: Math.max(1, Math.round(box.w * scale)),
              height: Math.max(1, Math.round(box.h * scale)),
              objectFit: "fill",
              pointerEvents: "none",
              opacity: loaded ? 1 : 0.15
            }
          });
        });
        const targetBox = bbox ? h("div", {
          key: "target-box",
          style: {
            position: "absolute",
            left: Math.round(bbox.x * scale),
            top: Math.round(bbox.y * scale),
            width: Math.max(1, Math.round(bbox.w * scale)),
            height: Math.max(1, Math.round(bbox.h * scale)),
            border: "2px dashed " + S.warn,
            pointerEvents: "none"
          }
        }) : null;
        return h(Modal, {
          S,
          open,
          size: "canvas",
          resizeKey: "position",
          title: "\u6446\u653E \xB7 " + (targetKey || "\uFF08\u5148\u9009\u4E00\u5C42\uFF09"),
          onClose: props.onClose,
          footer: [
            h(Btn, { key: "save", variant: "primary", disabled: saving, onClick: () => {
              void save();
            } }, saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u4F4D\u7F6E")
          ]
        }, [
          h("div", { key: "position-body", style: { display: "flex", flexDirection: "column", gap: S.space8, height: "100%", minHeight: 0 } }, [
            h(
              "div",
              { key: "tip", style: { ...S.hint, lineHeight: 1.6 } },
              "\u62D6\u52A8\u865A\u7EBF\u6846\u5B9A\u4F4D\u8FD9\u4E00\u5C42\uFF1B\u753B\u5E03 " + canvasSize.w + "\xD7" + canvasSize.h + "\uFF0C\u5B9E\u9645\u5C3A\u5BF8 " + (bbox ? bbox.w + "\xD7" + bbox.h : "?")
            ),
            bbox && bbox.w >= canvasSize.w && bbox.h >= canvasSize.h ? h("div", { key: "fulltip", style: S.warnLine }, "\u8FD9\u4E00\u5C42\u4E0E\u753B\u5E03\u540C\u5C3A\u5BF8\uFF0C\u6CA1\u6709\u53EF\u79FB\u52A8\u7684\u4F59\u91CF\uFF1B\u7B49\u88C1\u526A\u6210\u5B9E\u9645\u5C3A\u5BF8\u540E\u624D\u80FD\u62D6\u52A8\u5B9A\u4F4D") : null,
            h("div", { key: "cv", style: { display: "flex", gap: S.space8, flex: "1 1 auto", minHeight: 0, alignItems: "stretch" } }, [
              h("div", {
                key: "list",
                style: { width: 132, flex: "0 0 132px", height: "100%", minHeight: 0, overflow: "auto", border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: 4 }
              }, keeps.map((item) => {
                const itemKey = item.resultId + "#" + item.index;
                const picked = itemKey === targetKey;
                const loaded = images.find((row) => row.key === itemKey);
                return h("div", {
                  key: itemKey,
                  title: "\u9009\u4E2D\u8FD9\u4E00\u5C42\u540E\u62D6\u52A8",
                  onClick: () => setSelectedKey(itemKey),
                  style: {
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "3px 4px",
                    cursor: "pointer",
                    borderRadius: S.radiusXs,
                    background: picked ? S.keepSoft : "transparent",
                    border: S.borderWidth + " solid " + (picked ? S.keepAccent : "transparent")
                  }
                }, [
                  h(Thumb, { key: "t", src: loaded ? loaded.url : "", S, style: { width: 24, height: 24, flex: "0 0 24px", objectFit: "contain", background: S.checkerSmall } }),
                  h("span", { key: "k", style: { fontFamily: S.fontCode, fontSize: S.fontXs } }, itemKey)
                ]);
              })),
              h("div", { key: "board", ref: boardRef, style: { flex: "1 1 auto", minWidth: 0, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" } }, [
                h("div", {
                  key: "box",
                  ref: boxRef,
                  style: {
                    position: "relative",
                    width: viewW,
                    height: viewH,
                    overflow: "hidden",
                    background: S.bg,
                    border: S.borderWidth + " solid " + S.line2,
                    borderRadius: S.radiusSm,
                    touchAction: "none",
                    cursor: "move"
                  },
                  onPointerDown: onDown,
                  onPointerMove: onMove,
                  onPointerUp: onUp,
                  onPointerCancel: onUp
                }, layerBoxes.concat([targetBox]))
              ])
            ]),
            h("div", { key: "num", style: { ...S.actions, gap: 12 } }, [
              field("x", "x"),
              field("y", "y"),
              h(Btn, { key: "center", variant: "mini", onClick: () => setBbox((current) => current ? { ...current, x: Math.round((canvasSize.w - current.w) / 2), y: Math.round((canvasSize.h - current.h) / 2) } : current) }, "\u5C45\u4E2D"),
              keeps.length >= 2 ? h(Btn, { key: "all-center", variant: "mini", disabled: saving, onClick: () => {
                void centerGroup();
              } }, "\u6574\u7EC4\u5C45\u4E2D") : null,
              h(Btn, { key: "reset", variant: "mini", onClick: () => setBbox((current) => current ? { ...current, x: 0, y: 0 } : current) }, "\u91CD\u7F6E\u5230\u5DE6\u4E0A")
            ]),
            msg !== "" ? h("div", { key: "m", style: S.warnLine }, msg) : null
          ])
        ]);
      }

      // client/src/views/Lightbox.js
      function Lightbox(props) {
        const api = props.api;
        const S = props.S || getStyles();
        const [resolved, setResolved] = React.useState("");
        const [alpha, setAlpha] = React.useState("");
        const [bg, setBg] = React.useState(() => {
          try {
            return window.localStorage.getItem("dshas.lightboxBg") || "theme";
          } catch (error) {
            return "theme";
          }
        });
        const pickBg = (next) => {
          setBg(next);
          try {
            window.localStorage.setItem("dshas.lightboxBg", next);
          } catch (error) {
          }
        };
        const open = props.open === true;
        const stackTop = useModalStackLayer(open);
        React.useEffect(() => {
          if (!open) return void 0;
          let live = true;
          if (props.src && !props.abs) {
            setResolved(props.src);
            return () => {
              live = false;
            };
          }
          setResolved("");
          if (!props.abs) return () => {
            live = false;
          };
          void fetch(api.image(props.abs, props.version), { cache: "no-store" }).then(async (response) => {
            if (!response.ok) throw new Error("HTTP " + String(response.status));
            const blob = await response.blob();
            if (live) setResolved(URL.createObjectURL(blob));
          }).catch((error) => {
            mark("lightbox-fail", error);
          });
          return () => {
            live = false;
          };
        }, [open, props.src, props.abs, props.version]);
        React.useEffect(() => {
          if (!open) return void 0;
          const onKey = (event) => {
            if (event.key === "Escape" && props.onClose) props.onClose();
            else if (event.key === "ArrowLeft" && props.onPrev) {
              event.preventDefault();
              props.onPrev();
            } else if (event.key === "ArrowRight" && props.onNext) {
              event.preventDefault();
              props.onNext();
            }
          };
          window.addEventListener("keydown", onKey);
          return () => window.removeEventListener("keydown", onKey);
        }, [open, props.onClose, props.onPrev, props.onNext]);
        React.useEffect(() => {
          if (!open || !resolved) {
            setAlpha("");
            return void 0;
          }
          let live = true;
          const image = new Image();
          image.onload = () => {
            try {
              const width = Math.min(image.naturalWidth || 256, 256);
              const height = Math.max(1, Math.round((image.naturalHeight || 256) * (width / (image.naturalWidth || 256))));
              const canvas = document.createElement("canvas");
              canvas.width = width;
              canvas.height = height;
              const context = canvas.getContext("2d");
              context.drawImage(image, 0, 0, width, height);
              const data = context.getImageData(0, 0, width, height).data;
              let transparent = 0;
              for (let i = 3; i < data.length; i += 4) if (data[i] < 250) transparent += 1;
              const total = data.length / 4;
              if (live) setAlpha(transparent === 0 ? "\u4E0D\u900F\u660E" : "\u542B\u900F\u660E " + Math.round(transparent * 100 / total) + "%");
            } catch (error) {
              if (live) setAlpha("");
            }
          };
          image.onerror = () => {
            if (live) setAlpha("");
          };
          image.src = resolved;
          return () => {
            live = false;
          };
        }, [open, resolved]);
        if (!open || !stackTop) return null;
        const overlay = { position: "fixed", inset: 0, zIndex: 1e4, background: S.mask, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, cursor: "zoom-out" };
        const figure = { maxWidth: "92vw", maxHeight: "92vh", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 };
        const fitStyle = props.fit ? { width: "90vw", height: "80vh", imageRendering: "pixelated" } : {};
        const children = [h("img", {
          key: "img",
          src: resolved,
          alt: props.title || "",
          style: {
            maxWidth: "90vw",
            maxHeight: "84vh",
            objectFit: "contain",
            borderRadius: S.radiusSm,
            background: bg === "theme" ? S.bg : bg === "white" ? S.reviewWhite : bg === "black" ? S.reviewBlack : bg === "magenta" ? S.reviewMagenta : S.checker,
            ...fitStyle
          }
        })];
        const caption = [props.title || "", props.caption || ""];
        if (alpha !== "") caption.push(alpha);
        {
          const bgOptions = [["theme", "\u4E3B\u9898"], ["checker", "\u68CB\u76D8"], ["white", "\u767D"], ["black", "\u9ED1"], ["magenta", "\u68C0\u6F0F"]];
          children.push(h("div", { key: "bar", style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "center", background: S.float, borderRadius: 999, padding: "5px 10px" } }, [
            ...props.onPrev || props.onNext ? [
              h(Btn, { key: "prev", variant: "mini", "data-probe": "lightbox-prev", disabled: !props.onPrev, onClick: props.onPrev }, "\u2190 \u4E0A\u4E00\u5E27"),
              h("span", { key: "nav", style: { color: S.text, fontSize: S.fontSm, whiteSpace: "nowrap" } }, props.navLabel || ""),
              h(Btn, { key: "next", variant: "mini", "data-probe": "lightbox-next", disabled: !props.onNext, onClick: props.onNext }, "\u4E0B\u4E00\u5E27 \u2192")
            ] : [],
            h("span", {
              key: "t",
              style: { color: S.text, fontSize: S.fontSm, background: S.float, padding: "2px 10px", borderRadius: 999 }
            }, caption.filter(Boolean).join(" \xB7 ")),
            ...bgOptions.map(([id, label]) => h(Btn, {
              key: id,
              variant: "mini",
              selected: bg === id,
              // 未选中：去掉基础描边与焦点环——点过/没点过必须长得一样，只有选中项有框
              style: bg === id ? void 0 : { border: "none", outline: "none" },
              // 点完失焦，避免"点过但没选中"留下第二圈框
              onClick: () => pickBg(id)
            }, label))
          ]));
        }
        return h("div", { style: overlay, onClick: props.onClose, role: "dialog", "aria-modal": true, "aria-label": props.title || "\u67E5\u770B\u5927\u56FE", "data-probe": "lightbox" }, h("div", { style: figure, onClick: (event) => event.stopPropagation() }, children));
      }

      // client/src/views/TaskHeader.js
      function TaskHeader(props) {
        const S = props.S;
        const progress = props.progress || { doneCount: 0, total: 5, stateLabel: "", next: null };
        const next = props.next || null;
        const canvas = props.canvas || { w: 0, h: 0 };
        const archived = props.archived === true;
        return h("div", {
          style: {
            border: S.borderWidth + " solid " + S.line2,
            borderRadius: S.radiusMd,
            background: S.float,
            padding: S.space12,
            display: "flex",
            flexDirection: "column",
            gap: S.space8
          }
        }, [
          h("div", { key: "id-row", style: { display: "flex", alignItems: "center", gap: S.space8, minWidth: 0 } }, [
            h("span", { key: "id", style: { fontFamily: S.fontCode, fontSize: S.fontXs, color: S.muted, flex: "0 0 auto" } }, props.taskId),
            h("span", { key: "title", style: { fontSize: S.fontMd, fontWeight: S.weightMedium, color: S.text, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, props.title),
            archived ? h("span", { key: "arch", style: { ...S.hint, color: S.muted, flex: "0 0 auto" } }, "\u5DF2\u5F52\u6863") : null
          ]),
          h("div", { key: "progress-row", style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap" } }, [
            h("span", { key: "progress", style: { ...S.hint, color: S.text } }, "\u8FDB\u5EA6 " + progress.doneCount + "/" + progress.total + " \xB7 " + progress.stateLabel),
            progress.steps && progress.steps.length ? h(
              "span",
              { key: "steps", style: { ...S.dots, flex: "0 0 auto" } },
              progress.steps.map((step) => h("span", {
                key: step.id,
                title: step.label + ": " + step.statusLabel,
                style: { ...S.dot, background: props.dotColor ? props.dotColor(step.status, S) : S.muted }
              }))
            ) : null,
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h(Btn, {
              key: "handoff",
              variant: "mini",
              "data-probe": "task-handoff",
              disabled: archived,
              title: "\u628A\u5F53\u524D\u4EFB\u52A1\u548C\u4F60\u7684\u4E0B\u4E00\u6B65\u610F\u56FE\u4EA4\u7ED9\u4E00\u4E2A\u65B0\u4F1A\u8BDD",
              onClick: () => {
                if (props.onHandoff) props.onHandoff();
              }
            }, "\u8BA9\u667A\u80FD\u4F53\u63A5\u7740\u505A"),
            next ? h(Btn, {
              key: "next",
              variant: "primary",
              "data-probe": "task-next",
              onClick: () => {
                if (next.onClick) next.onClick();
              }
            }, next.label) : null
          ]),
          props.showCanvas === false ? null : h("div", { key: "canvas-row", style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap" } }, [
            h("span", { key: "canvas", style: S.hint }, "\u753B\u5E03 " + canvas.w + "\xD7" + canvas.h),
            h(Btn, {
              key: "canvas-edit",
              variant: "mini",
              "data-probe": "task-canvas-edit",
              disabled: props.running === true,
              title: props.running ? "\u9636\u6BB5\u8FD0\u884C\u4E2D\uFF0C\u6682\u65F6\u4E0D\u80FD\u6539\u753B\u5E03" : "\u8C03\u6574\u753B\u5E03\u5C3A\u5BF8",
              onClick: () => {
                if (props.onEditCanvas) props.onEditCanvas();
              }
            }, "\u8C03\u6574\u753B\u5E03")
          ])
        ]);
      }

      // client/src/views/StageSection.js
      function StageSection(props) {
        const S = props.S;
        const open = props.open === true;
        const toggle = props.onToggle;
        return h("div", {
          key: props.id,
          style: S.row,
          "data-ls-stage": props.id,
          ...props.probe ? { "data-probe": props.probe } : {}
        }, [
          h("div", {
            key: "n",
            title: open ? "\u6536\u8D77" : "\u5C55\u5F00",
            style: { ...S.stageName, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 },
            onClick: toggle
          }, [
            h("span", { key: "t" }, props.label),
            h(Icon, { key: "i", S, name: open ? "down" : "right", size: 14, strokeWidth: 1.8, color: S.muted })
          ]),
          h("div", { key: "b", style: S.stageBody }, [
            h("div", { key: "row", style: { display: "flex", alignItems: "center", gap: 8 } }, [
              h("span", { key: "s", style: { ...S.hint, flex: "1 1 auto", wordBreak: "break-all" } }, props.summary || ""),
              h(Btn, { key: "tg", variant: "mini", "data-probe": "section-" + props.id, onClick: toggle }, open ? "\u6536\u8D77" : "\u5C55\u5F00")
            ]),
            open ? h("div", { key: "body", style: { marginTop: 8 } }, [props.children]) : null
          ].filter(Boolean))
        ]);
      }

      // client/src/views/HandoffDialog.js
      function changeText(preview) {
        const c = preview.changes;
        if (!c) return "\u8FD8\u6CA1\u6709\u786E\u8BA4\u57FA\u7EBF\uFF08\u7B2C\u4E00\u6B21\u4EA4\u63A5\uFF09\u3002";
        if (!c.changed) return "\u5F53\u524D\u72B6\u6001\u4E0E\u6700\u8FD1\u786E\u8BA4\u4E00\u81F4\u3002";
        const out = [];
        if (c.added.length) out.push("\u65B0\u589E\u4FDD\u7559 " + c.added.length + " \u5C42");
        if (c.removed.length) out.push("\u79FB\u9664\u4FDD\u7559 " + c.removed.length + " \u5C42");
        if (c.moved.length) out.push("\u4F4D\u7F6E\u53D8\u5316 " + c.moved.length + " \u5C42");
        if (c.contentChanged.length) out.push("\u5185\u5BB9\u53D8\u5316 " + c.contentChanged.length + " \u5C42");
        if (c.orderChanged) out.push("\u5C42\u987A\u5E8F\u53D8\u5316");
        return out.join(" \xB7 ");
      }
      function HandoffDialog(props) {
        const S = props.S;
        const api = props.api;
        const [loading, setLoading] = React.useState(true);
        const [preview, setPreview] = React.useState(null);
        const [intent, setIntent] = React.useState("");
        const [busy, setBusy] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const load = async () => {
          setLoading(true);
          setMsg("");
          try {
            const body = await api.post("handoff", { session: props.session, taskId: props.taskId, action: "preview" });
            if (body && body.error) throw new Error(body.error);
            setPreview(body.preview || null);
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setLoading(false);
          }
        };
        React.useEffect(() => {
          void load();
        }, [props.taskId, props.session]);
        const send = async () => {
          if (!preview || busy || intent.trim().length < 2) return;
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("handoff", {
              session: props.session,
              taskId: props.taskId,
              action: "send",
              intent: intent.trim(),
              stateToken: preview.stateToken
            });
            if (body && body.error) throw new Error(body.error);
            const opened = openSessionById(body.sessionId);
            if (!opened) {
              setMsg("\u65B0\u4F1A\u8BDD\u5DF2\u521B\u5EFA\u5E76\u53D1\u9001\u4EA4\u63A5\uFF1A" + body.sessionId + "\u3002\u8BF7\u4ECE\u5DE6\u4FA7\u4F1A\u8BDD\u5217\u8868\u6253\u5F00\u5B83\u3002");
              return;
            }
            if (props.onClose) props.onClose();
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
            if (String(failure && failure.message || failure).includes("\u72B6\u6001\u5DF2\u7ECF\u53D8\u5316")) void load();
          } finally {
            setBusy(false);
          }
        };
        const quick = (text) => {
          setIntent(text);
          setMsg("");
        };
        const changes = preview ? preview.changeSummary || changeText(preview) : "";
        const stateText = !preview ? "" : preview.confirmed ? "\u5DF2\u786E\u8BA4 " + (preview.decisionId || "") + "\uFF08\u5F53\u524D\u5C42\u6808\uFF09" : preview.lastDecisionId ? "\u786E\u8BA4\u5DF2\u8FC7\u671F\uFF08\u4E0A\u6B21 " + preview.lastDecisionId + "\uFF09" : "\u8FD8\u6CA1\u6709\u786E\u8BA4";
        const footer = [
          h(Btn, { key: "cancel", variant: "default", disabled: busy, onClick: props.onClose }, "\u53D6\u6D88"),
          h(Btn, { key: "send", variant: "primary", disabled: busy || loading || !preview || intent.trim().length < 2, onClick: () => {
            void send();
          } }, busy ? "\u521B\u5EFA\u4E2D\u2026" : "\u6253\u5F00\u65B0\u4F1A\u8BDD\u5E76\u53D1\u9001")
        ];
        return h(Modal, {
          S,
          open: true,
          size: "standard",
          title: "\u8BA9\u667A\u80FD\u4F53\u63A5\u7740\u505A",
          onClose: () => {
            if (!busy) props.onClose();
          },
          footer
        }, [
          h(
            "div",
            { key: "intro", style: { ...S.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
            "\u65B0\u4F1A\u8BDD\u4F1A\u5E26\u5165\u5F53\u524D\u4EFB\u52A1\u3001\u5DE5\u4F5C\u533A\u548C\u4E0B\u9762\u7684\u610F\u56FE\u3002\u8BF7\u5148\u786E\u8BA4\u72B6\u6001\u6458\u8981\uFF1B\u5B83\u4E0D\u4F1A\u81EA\u52A8\u6267\u884C\u4EFB\u4F55\u64CD\u4F5C\u3002"
          ),
          loading ? h("div", { key: "loading", style: S.hint }, "\u8BFB\u53D6\u5F53\u524D\u4EFB\u52A1\u72B6\u6001\u2026") : null,
          preview ? h("div", { key: "summary", style: { border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: S.space8, display: "flex", flexDirection: "column", gap: 4 } }, [
            h("div", { key: "title", style: { fontWeight: S.weightMedium } }, preview.taskId + " \xB7 " + preview.title),
            h("div", { key: "keep", style: S.hint }, (preview.subjectLine || "\u5F53\u524D\u4FDD\u7559 " + preview.keepCount + " \u5C42") + " \xB7 " + stateText),
            h("div", { key: "change", style: S.hint }, changes),
            preview.warnings.length ? h("div", { key: "warn", style: S.warnLine }, preview.warnings.join(" / ")) : null
          ]) : null,
          preview ? h("div", { key: "quick", style: { display: "flex", gap: 6, flexWrap: "wrap", marginTop: S.space8 } }, [
            h("span", { key: "l", style: S.hint }, "\u5FEB\u6377\u5199\u6CD5\uFF1A"),
            h(Btn, { key: "keep-current", variant: "mini", disabled: busy, onClick: () => quick("\u8BF7\u5148\u8BFB\u5F53\u524D\u4EFB\u52A1\u72B6\u6001\uFF0C\u6309\u6211\u5728\u9762\u677F\u4E0A\u7684\u8C03\u6574\u7EE7\u7EED\uFF1B\u5982\u679C\u6709\u6B67\u4E49\u5148\u95EE\u6211\u3002") }, "\u6309\u6211\u5F53\u524D\u8C03\u6574\u7EE7\u7EED"),
            h(Btn, { key: "continue-stage", variant: "mini", disabled: busy, onClick: () => quick("\u8BF7\u5148\u8BFB\u5F53\u524D\u4EFB\u52A1\u72B6\u6001\uFF0C\u63A5\u7740\u5F53\u524D\u9636\u6BB5\u7EE7\u7EED\u63A8\u8FDB\u3002") }, "\u7EE7\u7EED\u5F53\u524D\u9636\u6BB5")
          ]) : null,
          h("div", { key: "intent", style: { marginTop: S.space8 } }, [
            h("div", { key: "l", style: { ...S.hint, marginBottom: 4 } }, "\u63A5\u4E0B\u6765\u60F3\u505A\u4EC0\u4E48\uFF08\u5FC5\u586B\uFF09"),
            h(Field, {
              S,
              as: "textarea",
              value: intent,
              disabled: busy || !preview,
              placeholder: "\u4F8B\u5982\uFF1A\u6309\u6211\u73B0\u5728\u7684\u4F4D\u7F6E\u7EE7\u7EED\u6E05\u7406 / \u6211\u60F3\u628A\u56FE\u5C42 2 \u91CD\u65B0\u505A\u4E00\u904D / \u5148\u53EA\u770B\u770B\u6709\u4EC0\u4E48\u53D8\u5316\uFF0C\u4E0D\u8981\u6539\u6587\u4EF6",
              onChange: (event) => {
                setIntent(event.target.value);
                setMsg("");
              },
              style: { width: "100%", minHeight: 84 }
            })
          ]),
          msg !== "" ? h("div", { key: "msg", style: { ...S.hint, marginTop: S.space8, color: S.danger, lineHeight: S.lhBody } }, msg) : null
        ].filter(Boolean));
      }

      // client/src/views/ReferenceHistory.js
      function metaLine(v) {
        return [
          "v" + v.revision + (v.current ? " \xB7 \u5F53\u524D" : ""),
          v.bytes ? Math.round(v.bytes / 1024) + " KB" : "",
          v.addedAt ? fmtTime(v.addedAt) : ""
        ].filter(Boolean).join(" \xB7 ");
      }
      function ReferenceCompare(props) {
        const S = props.S;
        const Thumb = props.Thumb;
        const versions = [props.right, props.left].filter(Boolean);
        const side = (v, label) => h("div", { key: label + v.revision, style: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 } }, [
          h("div", { key: "t", style: { fontWeight: S.weightMedium, fontSize: S.fontSm } }, label + " \xB7 v" + v.revision),
          h(Thumb, {
            S,
            abs: v.abs,
            version: v.sha256,
            style: { width: "100%", height: 240, objectFit: "contain", borderRadius: S.radiusSm, background: S.checkerSmall, cursor: "zoom-in" },
            onZoom: () => {
              if (props.onOpen) props.onOpen(v);
            }
          }),
          h("div", { key: "m", style: { ...S.hint, lineHeight: S.lhBody, wordBreak: "break-all" } }, [
            h("div", { key: "line1" }, metaLine(v)),
            h("div", { key: "sha", style: { fontFamily: S.fontCode } }, "sha256 " + String(v.sha256 || "").slice(0, 16) + "\u2026"),
            v.sourcePath ? h("div", { key: "src" }, "\u6765\u6E90\uFF1A" + v.sourcePath) : null
          ].filter(Boolean))
        ]);
        return h(Modal, {
          S,
          open: true,
          size: "detail",
          title: "\u53C2\u8003\u56FE\u5BF9\u6BD4 \xB7 v" + props.left.revision + " \u2194 v" + props.right.revision,
          onClose: props.onClose
        }, [
          h("div", { key: "grid", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space12 } }, [
            side(props.right, props.right.current ? "\u5F53\u524D" : "\u7248\u672C"),
            side(props.left, props.left.current ? "\u5F53\u524D" : "\u5BF9\u6BD4")
          ]),
          h("div", { key: "tip", style: { ...S.hint, marginTop: S.space8 } }, "\u70B9\u4EFB\u4E00\u56FE\u53EF\u5728\u706F\u7BB1\u91CC\u770B\u5927\u56FE\uFF1B\u4E24\u4E2A\u7248\u672C\u5747\u8BFB\u53D6 refs/ \u539F\u6587\u4EF6\u3002")
        ]);
      }
      function ReferenceHistory(props) {
        const S = props.S;
        const Thumb = props.Thumb;
        const history = Array.isArray(props.history) ? props.history : [];
        const [compare, setCompare] = React.useState(null);
        if (history.length === 0) return null;
        const current = history.find((row) => row.current) || history[0];
        return h("div", { key: "ref-history", style: { display: "flex", flexDirection: "column", gap: 6, marginBottom: S.space8 } }, [
          h("div", { key: "head", style: { fontSize: S.fontXs, fontWeight: S.weightMedium, color: S.text } }, "\u53C2\u8003\u56FE\u5386\u53F2 \xB7 " + history.length + " \u4E2A\u7248\u672C"),
          h("div", { key: "row", style: { display: "flex", gap: S.space8, flexWrap: "wrap", alignItems: "flex-end" } }, history.map((v) => h("div", {
            key: "v" + v.revision,
            style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 4, border: S.borderWidth + " solid " + (v.current ? S.keepAccent : S.line2), borderRadius: S.radiusSm }
          }, [
            h(Thumb, {
              key: "t",
              S,
              abs: v.abs,
              version: v.sha256,
              style: { width: 64, height: 64, objectFit: "contain", background: S.checkerSmall, borderRadius: S.radiusXs, cursor: "zoom-in" },
              onZoom: () => {
                if (props.onOpen) props.onOpen(v);
              }
            }),
            h("div", { key: "l", style: { ...S.hint, fontSize: S.fontXs } }, "v" + v.revision + (v.current ? " \xB7 \u5F53\u524D" : "")),
            v.current ? null : h(Btn, { key: "cmp", variant: "mini", onClick: () => setCompare({ left: v, right: current }) }, "\u5BF9\u6BD4\u5F53\u524D")
          ]))),
          history.length === 1 ? h("div", { key: "single", style: S.hint }, "\u53EA\u6709 1 \u7248\uFF1B\u6362\u53C2\u8003\u56FE\u540E\u65E7\u7248\u4F1A\u4FDD\u7559\u5728\u8FD9\u91CC\u3002") : null,
          compare ? h(ReferenceCompare, { S, Thumb, left: compare.left, right: compare.right, onOpen: props.onOpen, onClose: () => setCompare(null) }) : null
        ].filter(Boolean));
      }

      // client/src/views/StackPreview.js
      function StackPreview(props) {
        const S = props.S;
        const keeps = props.keeps || [];
        const hidden = props.hiddenKeys || [];
        const layerAbs = props.layerAbs || /* @__PURE__ */ new Map();
        const canvasSize = props.canvas || { w: 512, h: 512 };
        const version = props.version || "";
        const Thumb = props.Thumb;
        const cache = React.useRef({ key: "", url: "" });
        const bg = props.bg === "checker" ? S.checkerSmall : S.bg;
        const aspect = Math.max(1, Number(canvasSize.w) || 1) / Math.max(1, Number(canvasSize.h) || 1);
        const width = aspect >= 1 ? 96 : Math.max(1, Math.round(96 * aspect));
        const height = aspect >= 1 ? Math.max(1, Math.round(96 / aspect)) : 96;
        const scale = width / Math.max(1, Number(canvasSize.w) || 1);
        const visible = keeps.filter((item) => !hidden.includes(item.resultId + "#" + item.index));
        const open = async () => {
          const key = version + "|" + visible.map((item) => item.resultId + "#" + item.index + "@" + JSON.stringify(item.bbox || null)).join(",");
          const orderText = "\u81EA\u9876\u5411\u4E0B\uFF1A" + visible.slice().reverse().map((item) => item.resultId + "#" + item.index).join(" \u2192 ");
          const show = (src) => {
            if (props.onZoom) props.onZoom(src, "\u5C42\u6808\uFF08" + visible.length + " \u5C42\uFF09", orderText);
          };
          if (cache.current.key === key && cache.current.url) {
            show(cache.current.url);
            return;
          }
          try {
            const loaded = [];
            for (const item of visible) {
              const abs = layerAbs.get(item.resultId + "#" + item.index);
              if (!abs) continue;
              const response = await fetch(props.api.image(abs, version), { cache: "no-store" });
              if (!response.ok) throw new Error("HTTP " + String(response.status));
              const blob = await response.blob();
              const url = URL.createObjectURL(blob);
              const image = await new Promise((resolve, reject) => {
                const element = new Image();
                element.onload = () => resolve(element);
                element.onerror = () => reject(new Error("decode failed"));
                element.src = url;
              });
              loaded.push({ image, url, bbox: item.bbox || null });
            }
            if (loaded.length === 0) throw new Error("\u6CA1\u6709\u53EF\u5408\u6210\u7684\u5C42");
            const width2 = canvasSize.w || Math.max.apply(null, loaded.map((row) => row.image.naturalWidth));
            const height2 = canvasSize.h || Math.max.apply(null, loaded.map((row) => row.image.naturalHeight));
            const canvas = document.createElement("canvas");
            canvas.width = width2;
            canvas.height = height2;
            const ctx = canvas.getContext("2d");
            for (const row of loaded) {
              const box = row.bbox || { x: 0, y: 0, w: width2, h: height2 };
              ctx.drawImage(row.image, box.x, box.y, box.w, box.h);
            }
            const dataUrl = canvas.toDataURL("image/png");
            for (const row of loaded) URL.revokeObjectURL(row.url);
            cache.current = { key, url: dataUrl };
            mark("stack-preview", key);
            show(dataUrl);
          } catch (failure) {
            if (props.onError) props.onError(String(failure && failure.message || failure));
          }
        };
        return h("div", {
          key: "pv",
          "data-probe": "stack-zoom",
          title: "\u70B9\u51FB\u67E5\u770B\u5408\u6210\u5927\u56FE",
          onClick: () => {
            void open();
          },
          style: {
            cursor: "zoom-in",
            position: "relative",
            width,
            height,
            flex: "0 0 " + width + "px",
            borderRadius: S.radiusSm,
            border: S.borderWidth + " solid " + S.line2,
            background: bg,
            overflow: "hidden"
          }
        }, visible.map((item) => {
          const abs = layerAbs.get(item.resultId + "#" + item.index);
          if (!abs) return null;
          const box = item.bbox || { x: 0, y: 0, w: canvasSize.w, h: canvasSize.h };
          return h(Thumb, {
            key: item.resultId + "#" + item.index,
            abs,
            S,
            version,
            style: {
              position: "absolute",
              left: Math.round(box.x * scale),
              top: Math.round(box.y * scale),
              width: Math.max(1, Math.round(box.w * scale)),
              height: Math.max(1, Math.round(box.h * scale)),
              objectFit: "fill"
            }
          });
        }).filter(Boolean));
      }

      // client/src/views/ShareInputDialog.js
      function ShareInputDialog(props) {
        const S = props.S;
        const open = props.open === true;
        const tasks = props.tasks || [];
        const busy = props.busy === true;
        const msg = props.msg || "";
        if (!open) return null;
        const visible = tasks;
        return h(Modal, {
          S,
          open,
          size: "compact",
          title: "\u52A0\u5165\u5176\u4ED6\u4EFB\u52A1\u7684\u8F93\u5165\u6C60",
          onClose: props.onClose
        }, [
          h(
            "div",
            { key: "hint", style: { ...S.hint, marginBottom: 8 } },
            "\u590D\u5236\u8FD9\u4E00\u5C42\u7684\u56FE\u7247\u6587\u4EF6\uFF1B\u4E0D\u590D\u5236\u4F4D\u7F6E/\u5C42\u5E8F\u3002\u76EE\u6807\u4EFB\u52A1\u7684\u8F93\u5165\u6C60\u6309\u6587\u4EF6 sha256 \u53BB\u91CD\u3002"
          ),
          h("div", { key: "list", style: { maxHeight: 320, overflow: "auto" } }, visible.length === 0 ? h("div", { style: S.hint }, tasks.length === 0 ? "\u6CA1\u6709\u53EF\u52A0\u5165\u7684\u5176\u4ED6\u4EFB\u52A1" : "\u6CA1\u6709\u5339\u914D\u7684\u4EFB\u52A1") : visible.map((task) => h("div", {
            key: task.id,
            style: { display: "flex", alignItems: "center", gap: 8, padding: "6px 0", borderTop: S.borderWidth + " solid " + S.line }
          }, [
            h("div", { key: "t", style: { flex: "1 1 auto", minWidth: 0 } }, [
              h("div", { key: "n", style: { fontWeight: S.weightMedium } }, String(task.title || task.id)),
              h("div", { key: "m", style: S.hint }, task.id + " \xB7 " + String((task.inputs || []).length) + " \u5F20\u8F93\u5165")
            ]),
            h(Btn, { key: "add", variant: "mini", disabled: busy, onClick: () => {
              if (props.onPick) void props.onPick(task.id);
            } }, busy ? "\u52A0\u5165\u4E2D\u2026" : "\u52A0\u5165")
          ]))),
          msg !== "" ? h("div", { key: "msg", style: { ...S.warnLine, marginTop: 8 } }, msg) : null
        ]);
      }

      // client/src/views/LayerStackRows.js
      function LayerStackRows(props) {
        const S = props.S;
        const keeps = props.keeps || [];
        const displayRows = props.displayRows || [];
        const hiddenKeys = props.hiddenKeys || [];
        const layerAbs = props.layerAbs || /* @__PURE__ */ new Map();
        const layerMeta = props.layerMeta || /* @__PURE__ */ new Map();
        const stackSelect = props.stackSelect === true;
        const stackPicked = props.stackPicked || [];
        const filter = props.filter || "all";
        const Thumb = props.Thumb;
        const EyeIcon = props.EyeIcon;
        const bg = props.bg === "checker" ? S.checkerSmall : S.bg;
        const api = props.api;
        const [assetShas, setAssetShas] = React.useState([]);
        const [assetRefs, setAssetRefs] = React.useState({});
        const [moreKey, setMoreKey] = React.useState("");
        const moreRef = React.useRef(null);
        const refreshAssetShas = async () => {
          if (!api || !props.session) return;
          try {
            const body = await api.post("assets", { session: props.session });
            const shas = [];
            const refs = {};
            for (const asset of body && body.assets || []) {
              for (const row of asset.versionShas || []) if (row.sha256) refs[row.sha256] = asset.id + "@v" + row.version;
              for (const sha of asset.shas || []) {
                if (sha) shas.push(sha);
                if (sha && !refs[sha]) refs[sha] = asset.id;
              }
            }
            setAssetShas(shas);
            setAssetRefs(refs);
          } catch (error) {
          }
        };
        React.useEffect(() => {
          void refreshAssetShas();
        }, [props.session, props.version]);
        React.useEffect(() => {
          if (!moreKey) return void 0;
          const onDown = (event) => {
            if (moreRef.current && !moreRef.current.contains(event.target)) setMoreKey("");
          };
          document.addEventListener("mousedown", onDown);
          return () => document.removeEventListener("mousedown", onDown);
        }, [moreKey]);
        const [shareItem, setShareItem] = React.useState(null);
        const [shareTasks, setShareTasks] = React.useState([]);
        const [shareBusy, setShareBusy] = React.useState(false);
        const [shareMsg, setShareMsg] = React.useState("");
        const openShare = async (item) => {
          if (!api || !props.session) return;
          setShareItem(item);
          setShareTasks([]);
          setShareMsg("");
          setShareBusy(true);
          try {
            const body = await api.workspace(props.session);
            setShareTasks((body && body.tasks ? body.tasks : []).filter((task) => task.id !== props.taskId));
          } catch (failure) {
            setShareMsg(String(failure && failure.message || failure));
          } finally {
            setShareBusy(false);
          }
        };
        const doShare = async (targetId) => {
          if (!shareItem || !api) return;
          setShareBusy(true);
          setShareMsg("");
          try {
            const body = await api.post("input", { session: props.session, taskId: targetId, action: "add", from: { taskId: props.taskId, resultId: shareItem.resultId, index: shareItem.index }, role: "ref" });
            if (body && body.error) throw new Error(body.error);
            setShareMsg(body.created ? "\u5DF2\u52A0\u5165 " + targetId + " \xB7 " + body.input.id : "\u76EE\u6807\u5DF2\u6709\u540C\u6587\u4EF6\uFF0C\u590D\u7528 " + body.input.id);
            if (props.onShared) props.onShared(body);
          } catch (failure) {
            setShareMsg(String(failure && failure.message || failure));
          } finally {
            setShareBusy(false);
          }
        };
        const [dragOrder, setDragOrder] = React.useState(-1);
        const [dragDelta, setDragDelta] = React.useState(0);
        const [dragOver, setDragOver] = React.useState(-1);
        const dragOverRef = React.useRef(-1);
        const [renamingKey, setRenamingKey] = React.useState("");
        const [renameValue, setRenameValue] = React.useState("");
        const rows = displayRows.map(({ item, order }, displayIndex) => {
          const key = item.resultId + "#" + item.index;
          const abs = layerAbs.get(key);
          const sha256 = (layerMeta.get(key) || {}).sha256 || "";
          const deposited = sha256 !== "" && assetShas.includes(sha256);
          const depositedRef = deposited ? assetRefs[sha256] || "" : "";
          const moreOpen = moreKey === key;
          const on = !hiddenKeys.includes(key);
          const isTop = order === keeps.length - 1;
          const isBottom = order === 0;
          const lastDisplay = displayIndex === displayRows.length - 1;
          const showBefore = dragOrder !== -1 && dragOver === displayIndex;
          const showAfter = dragOrder !== -1 && lastDisplay && dragOver === displayRows.length;
          const orderLine = showBefore ? h("div", { key: "line-" + key, style: { height: 2, background: S.keepAccent, margin: "1px 0", borderRadius: 999 } }) : null;
          const rowNode = h("div", {
            key,
            "data-order": order,
            "data-display": displayIndex,
            onContextMenu: (event) => {
              event.preventDefault();
              void openShare(item);
            },
            onPointerDown: (event) => {
              const el = event.target;
              if (el && el.closest && el.closest("[data-probe], button, input, label")) return;
              if (stackSelect) return;
              if (filter !== "all") return;
              if (event.button !== 0) return;
              const startOrder = order;
              const startY = event.clientY;
              setDragOrder(startOrder);
              setDragDelta(0);
              const onMove = (moveEvent) => {
                moveEvent.preventDefault();
                setDragDelta(moveEvent.clientY - startY);
                const rows2 = Array.from(document.querySelectorAll("[data-display]"));
                let slot = 0;
                for (const element of rows2) {
                  const rect = element.getBoundingClientRect();
                  if (moveEvent.clientY > rect.top + rect.height / 2) slot += 1;
                }
                dragOverRef.current = slot;
                setDragOver(slot);
              };
              const onUp = () => {
                window.removeEventListener("pointermove", onMove);
                window.removeEventListener("pointerup", onUp);
                setDragOrder(-1);
                setDragDelta(0);
                setDragOver(-1);
                const slot = dragOverRef.current;
                dragOverRef.current = -1;
                const below = keeps.filter((row, index) => index !== startOrder).filter((row) => {
                  const stackIndex = keeps.indexOf(row);
                  const rowDisplay = keeps.length - 1 - stackIndex;
                  return rowDisplay >= slot;
                }).length;
                const target = slot >= 0 ? Math.max(0, Math.min(keeps.length - 1, below)) : startOrder;
                mark("stack-drop", String(startOrder) + "->" + String(target));
                if (Number.isInteger(target) && target !== startOrder && props.onMove) void props.onMove(startOrder, target);
              };
              window.addEventListener("pointermove", onMove, { passive: false });
              window.addEventListener("pointerup", onUp);
            },
            title: "\u6309\u4F4F\u62D6\u52A8\u53EF\u8C03\u6574\u53E0\u653E\u987A\u5E8F",
            style: {
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 8px",
              minHeight: 42,
              borderRadius: S.radiusXs,
              cursor: "grab",
              background: isTop ? S.keepSoft : "transparent",
              opacity: dragOrder === order ? 0.9 : on ? 1 : 0.45,
              userSelect: "none",
              position: "relative",
              zIndex: dragOrder === order ? 6 : "auto",
              transform: dragOrder === order ? "translateY(" + dragDelta + "px)" : "none",
              pointerEvents: dragOrder === order ? "none" : "auto",
              boxShadow: dragOrder === order ? S.elevationSoft : "none"
            }
          }, [
            stackSelect ? h(Checkbox, {
              key: "ck",
              S,
              checked: stackPicked.includes(key),
              "data-probe": "stack-check",
              onChange: () => {
                if (props.onTogglePick) props.onTogglePick(key);
              }
            }) : h("span", { key: "grip", style: { cursor: "grab", display: "inline-flex", color: S.muted } }, h(Icon, { S, name: "grip", size: 15 })),
            h("span", {
              key: "eye",
              "data-probe": "stack-eye",
              title: on ? "\u9884\u89C8\u91CC\u9690\u85CF\u8FD9\u4E00\u5C42\uFF08\u4E0D\u5F71\u54CD\u5BFC\u51FA\uFF09" : "\u5728\u9884\u89C8\u91CC\u663E\u793A\u8FD9\u4E00\u5C42",
              style: { cursor: "pointer", display: "inline-flex", flex: "0 0 auto" },
              onClick: (event) => {
                event.stopPropagation();
                if (props.onToggleHidden) props.onToggleHidden(key, !on);
                mark("stack-eye", key + (on ? " off" : " on"));
              }
            }, h(EyeIcon, { open: on, S })),
            abs ? h(Thumb, {
              key: "th",
              abs,
              S,
              version: props.version || "",
              style: { width: 24, height: 24, flex: "0 0 24px", objectFit: "contain", borderRadius: S.radiusXs, background: bg }
            }) : h("span", { key: "th", style: { width: 24, flex: "0 0 24px" } }),
            renamingKey === key ? h(Field, {
              key: "k",
              S,
              style: { width: 110, fontSize: S.fontXs },
              value: renameValue,
              "data-probe": "stack-rename-input",
              onChange: (event) => setRenameValue(event.target.value),
              onKeyDown: (event) => {
                if (event.key === "Enter") {
                  if (props.onRename) void props.onRename(item, renameValue.trim());
                  setRenamingKey("");
                }
                if (event.key === "Escape") setRenamingKey("");
              },
              onBlur: () => {
                if (renamingKey === key) {
                  if (props.onRename) void props.onRename(item, renameValue.trim());
                  setRenamingKey("");
                }
              }
            }) : h("span", {
              key: "k",
              "data-probe": "stack-rename",
              title: "\u70B9\u51FB\u6539\u540D\uFF08\u4E0D\u53C2\u4E0E\u786E\u8BA4 digest\uFF09",
              style: { fontFamily: S.fontCode, fontSize: S.fontXs, cursor: "pointer", borderBottom: S.borderWidth + " dashed " + S.line },
              onClick: (event) => {
                event.stopPropagation();
                setRenamingKey(key);
                setRenameValue(item.name || (layerMeta.get(key) || {}).name || "");
              }
            }, item.name || (layerMeta.get(key) || {}).name || key),
            (() => {
              const meta = layerMeta.get(key) || {};
              return typeof meta.alphaMax === "number" && meta.alphaMax < 60 ? h("span", { key: "empty", style: { ...S.hint, color: S.warn }, title: "\u8FD9\u5C42 alpha \u6700\u5927\u503C < 60\uFF0C\u51E0\u4E4E\u5168\u662F\u900F\u660E\u7684\uFF1B\u4FDD\u7559\u5B83\u901A\u5E38\u6CA1\u6709\u610F\u4E49" }, "\u53EF\u80FD\u7A7A\u5C42") : null;
            })(),
            isTop ? h("span", { key: "tp", style: { ...S.hint, color: S.muted } }, "\u9876") : null,
            isBottom ? h("span", { key: "bt", style: { ...S.hint, color: S.muted } }, "\u5E95") : null,
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h("span", {
              key: "l",
              "data-probe": "stack-move",
              title: "\u5F80\u5E95\u5C42\u79FB",
              style: { cursor: "pointer", opacity: isBottom ? 0.25 : 0.7 },
              onClick: (event) => {
                event.stopPropagation();
                if (props.onMove) void props.onMove(order, order - 1);
              }
            }, h(Icon, { S, name: "left", size: 15 })),
            h("span", {
              key: "r",
              "data-probe": "stack-move-up",
              title: "\u5F80\u9876\u5C42\u79FB",
              style: { cursor: "pointer", opacity: isTop ? 0.25 : 0.7 },
              onClick: (event) => {
                event.stopPropagation();
                if (props.onMove) void props.onMove(order, order + 1);
              }
            }, h(Icon, { S, name: "right", size: 15 })),
            deposited ? h("span", { key: "dep", title: "\u8FD9\u4E00\u5C42\u7684\u6587\u4EF6\u5DF2\u5728\u8D44\u4EA7\u6C60", style: { ...S.hint, color: S.keepAccent, whiteSpace: "nowrap" } }, "\u5DF2\u5165\u5E93" + (depositedRef ? " \xB7 " + depositedRef : "")) : h(Btn, {
              key: "dep",
              "data-probe": "stack-deposit",
              variant: "mini",
              title: "\u767B\u8BB0\u4E3A\u5DE5\u4F5C\u533A\u8D44\u4EA7\uFF08\u53EA\u590D\u5236\u8FD9\u5F20\u56FE\uFF0C\u4E0D\u5E26\u4F4D\u7F6E/\u5C42\u5E8F\uFF09",
              onClick: (event) => {
                if (event) event.stopPropagation();
                void (async () => {
                  try {
                    const body = await api.post("asset", { session: props.session, action: "register", taskId: props.taskId, resultId: item.resultId, index: item.index, role: "ref" });
                    if (body && body.error) throw new Error(body.error);
                    if (props.onMessage) props.onMessage("\u5DF2\u5165\u5E93 " + body.asset.id + (body.created ? "" : "\uFF08\u590D\u7528\u5DF2\u6709\u8D44\u4EA7\uFF09"));
                    void refreshAssetShas();
                  } catch (failure) {
                    if (props.onMessage) props.onMessage("\u5165\u5E93\u5931\u8D25\uFF1A" + String(failure && failure.message || failure));
                  }
                })();
              }
            }, "\u5165\u5E93"),
            h(Btn, {
              key: "loc",
              "data-probe": "stack-locate",
              variant: "mini",
              title: "\u5728\u753B\u5E03\u4E0A\u5B9A\u4F4D\u8FD9\u4E00\u5C42\uFF08\u5199 keeps.bbox\uFF09",
              onClick: (event) => {
                if (event) event.stopPropagation();
                if (props.onPosition) props.onPosition(item);
              }
            }, "\u5B9A\u4F4D"),
            h("div", { key: "more", ref: moreOpen ? moreRef : null, style: { position: "relative", flex: "0 0 auto" } }, [
              h(Btn, {
                key: "more-btn",
                variant: "mini",
                "data-probe": "stack-more",
                title: "\u66F4\u591A\u5C42\u52A8\u4F5C",
                onClick: (event) => {
                  if (event) event.stopPropagation();
                  setMoreKey(moreOpen ? "" : key);
                }
              }, "\u66F4\u591A"),
              moreOpen ? h("div", {
                key: "menu",
                style: {
                  position: "absolute",
                  right: 0,
                  top: "100%",
                  marginTop: 4,
                  zIndex: 30,
                  minWidth: 120,
                  padding: S.space4,
                  display: "flex",
                  flexDirection: "column",
                  gap: S.space4,
                  background: S.float,
                  border: S.borderWidth + " solid " + S.line2,
                  borderRadius: S.radiusSm,
                  boxShadow: S.elevationPanel
                },
                onClick: (event) => event.stopPropagation()
              }, [
                h(Btn, {
                  key: "ag",
                  "data-probe": "stack-handoff",
                  variant: "mini",
                  style: { justifyContent: "flex-start", width: "100%" },
                  title: "\u590D\u5236\u4EA4\u63A5\u5F15\u7528\uFF08\u8FD9\u4E00\u5C42\u7684\u5B9A\u4F4D + sha\uFF09\uFF1B\u5728\u804A\u5929\u91CC\u63A5\u7740\u5199\u9700\u6C42",
                  onClick: (event) => {
                    if (event) event.stopPropagation();
                    if (props.onCopyHandoff) props.onCopyHandoff(item);
                    setMoreKey("");
                  }
                }, "\u5F15\u7528"),
                h(Btn, {
                  key: "rm",
                  "data-probe": "stack-remove",
                  variant: "mini",
                  style: { justifyContent: "flex-start", width: "100%" },
                  title: "\u53EA\u79FB\u51FA\u4FDD\u7559\u6E05\u5355\uFF0C\u5C42\u6587\u4EF6\u4ECD\u5728\u5386\u53F2\u91CC",
                  onClick: (event) => {
                    if (event) event.stopPropagation();
                    if (props.onRemove) props.onRemove(item);
                    setMoreKey("");
                  }
                }, "\u79FB\u51FA")
              ]) : null
            ])
          ].filter(Boolean));
          return [
            orderLine,
            rowNode,
            showAfter ? h("div", { key: "line-end-" + key, style: { height: 2, background: S.keepAccent, margin: "1px 0", borderRadius: 999 } }) : null
          ].filter(Boolean);
        });
        return rows.concat([h(ShareInputDialog, { key: "share-input", S, open: shareItem !== null, tasks: shareTasks, busy: shareBusy, msg: shareMsg, onPick: doShare, onClose: () => setShareItem(null) })]);
      }

      // client/src/views/StackToolbar.js
      function StackToolbar(props) {
        const S = props.S;
        const [open, setOpen] = React.useState(false);
        const rootRef = React.useRef(null);
        React.useEffect(() => {
          if (!open) return void 0;
          const onDown = (event) => {
            if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
          };
          document.addEventListener("mousedown", onDown);
          return () => document.removeEventListener("mousedown", onDown);
        }, [open]);
        const close = () => setOpen(false);
        const filterBtn = (id, label, probe) => h(Btn, {
          key: id,
          variant: "mini",
          selected: props.filter === id,
          "data-probe": probe,
          onClick: () => {
            if (props.onFilter) props.onFilter(id);
          }
        }, label);
        const menuBtn = (key, label, probe, title, onClick) => h(Btn, {
          key,
          variant: "mini",
          "data-probe": probe,
          title,
          style: { justifyContent: "flex-start", width: "100%" },
          onClick: () => {
            if (onClick) onClick();
            close();
          }
        }, label);
        const menuItems = [
          menuBtn("bg", "\u80CC\u666F\uFF1A" + (props.bg === "checker" ? "\u68CB\u76D8" : "\u4E3B\u9898"), "stack-bg", "\u5207\u6362\u5C42\u6808\u9884\u89C8\u80CC\u666F\uFF08\u4E3B\u9898/\u68CB\u76D8\uFF09", () => {
            if (props.onToggleBg) props.onToggleBg();
          }),
          menuBtn("pick", props.selectMode ? "\u53D6\u6D88\u9009\u62E9" : "\u9009\u62E9\u5C42\u505A\u5408\u5E76", "stack-select", "\u591A\u9009\u82E5\u5E72\u5C42\u505A\u5408\u5E76", () => {
            if (props.onToggleSelect) props.onToggleSelect();
          }),
          props.hiddenCount > 0 ? menuBtn("all", "\u5168\u90E8\u53EF\u89C1\uFF08" + props.hiddenCount + " \u9690\u85CF\uFF09", "stack-all-visible", "\u6062\u590D\u9690\u85CF\u7684\u5C42", () => {
            if (props.onClearHidden) props.onClearHidden();
          }) : null
        ].filter(Boolean);
        return h("div", {
          key: "h",
          style: { display: "flex", alignItems: "center", gap: S.space8, marginBottom: S.space4, flexWrap: "wrap" }
        }, [
          h("div", { key: "title", style: { display: "flex", alignItems: "baseline", gap: S.space8, minWidth: 0, flex: "1 1 240px" } }, [
            h("span", { key: "t", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium, flex: "0 0 auto" } }, props.title),
            h("span", { key: "s", style: { ...S.hint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "\u5BFC\u51FA\u7684\u5C31\u662F\u8FD9\u4E2A\u987A\u5E8F\uFF08\u9876\u5728\u4E0A\uFF09")
          ]),
          h("div", { key: "view", style: { display: "flex", alignItems: "center", gap: 2, padding: 2, border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, background: S.card } }, [
            h("span", { key: "label", style: { ...S.hint, padding: "0 4px" } }, "\u67E5\u770B"),
            filterBtn("all", "\u5168\u90E8", "stack-filter-all"),
            filterBtn("derive", "\u6D3E\u751F " + (props.deriveCount || 0), "stack-filter-derive"),
            filterBtn("source", "\u62C6\u5C42 " + (props.sourceCount || 0), "stack-filter-source")
          ]),
          h("div", { key: "actions", style: { display: "flex", alignItems: "center", gap: S.space4, flexWrap: "wrap" } }, [
            props.assetLibrary || null,
            h(Btn, {
              key: "audit",
              variant: "mini",
              "data-probe": "stack-audit",
              title: "\u68C0\u67E5\u8FD9\u4E00\u7248\u6709\u6CA1\u6709\u504F\u79FB\uFF08\u5185\u5BB9/\u4F4D\u7F6E/\u6570\u91CF/\u987A\u5E8F/\u8840\u7F18/\u6587\u4EF6\uFF09",
              onClick: () => {
                if (props.onAudit) props.onAudit();
              }
            }, props.auditBusy ? "\u68C0\u67E5\u4E2D\u2026" : "\u68C0\u67E5"),
            h(Btn, {
              key: "place",
              variant: "mini",
              "data-probe": "stack-position",
              title: "\u6253\u5F00\u6446\u653E\u753B\u5E03\uFF08\u5728\u5DE6\u4FA7\u5217\u8868\u91CC\u9009\u5C42\uFF0C\u6216\u76F4\u63A5\u70B9\u753B\u5E03\u4E0A\u7684\u5C42\uFF09",
              onClick: () => {
                if (props.onPosition) props.onPosition();
              }
            }, "\u6446\u653E\u2026"),
            h("div", { key: "more", ref: rootRef, style: { position: "relative", flex: "0 0 auto" } }, [
              h(Btn, {
                key: "more-btn",
                variant: "mini",
                "data-probe": "stack-toolbar-more",
                title: "\u66F4\u591A\u5C42\u6808\u52A8\u4F5C",
                onClick: () => setOpen(!open)
              }, "\u66F4\u591A"),
              open ? h("div", {
                key: "menu",
                style: {
                  position: "absolute",
                  right: 0,
                  top: "100%",
                  marginTop: 4,
                  zIndex: 30,
                  minWidth: 150,
                  padding: S.space4,
                  display: "flex",
                  flexDirection: "column",
                  gap: S.space4,
                  background: S.float,
                  border: S.borderWidth + " solid " + S.line2,
                  borderRadius: S.radiusSm,
                  boxShadow: S.elevationPanel
                },
                onClick: (event) => event.stopPropagation()
              }, menuItems) : null
            ])
          ])
        ]);
      }

      // client/src/views/ResourcePicker.js
      function PickCell(props) {
        const S = props.S;
        const url = props.abs && props.api && props.api.image ? props.api.image(props.abs, "") : "";
        return h(Btn, {
          type: "button",
          variant: "bare",
          style: {
            display: "flex",
            flexDirection: "column",
            gap: 6,
            padding: 8,
            borderRadius: S.radiusSm,
            border: "0.5px solid " + S.line2,
            background: S.card,
            color: S.text,
            font: "inherit",
            minWidth: 0,
            overflow: "hidden"
          },
          selected: props.active === true,
          onClick: () => props.onPick(props.abs)
        }, [
          props.kind === "audio" ? h("div", { key: "audio-mark", style: { width: "100%", height: 76, display: "grid", placeItems: "center", borderRadius: S.radiusSm, background: S.card, color: S.accent, fontSize: 30 } }, "\u266A") : h("img", { key: "img", src: url, alt: props.name || "", style: { width: "100%", height: 76, objectFit: "contain", borderRadius: S.radiusSm, background: S.checkerSmall } }),
          h("span", {
            key: "nm",
            title: props.name || "",
            style: { fontSize: S.fontXs, lineHeight: S.lhTight, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
          }, props.name || "")
        ]);
      }
      function ResourcePicker(props) {
        const api = props.api;
        const S = props.S;
        const open = props.open === true;
        const [dir, setDir] = React.useState("");
        const [files, setFiles] = React.useState([]);
        const [recent, setRecent] = React.useState([]);
        const [pending, setPending] = React.useState([]);
        const [manual, setManual] = React.useState("");
        const [dragActive, setDragActive] = React.useState(false);
        const [busy, setBusy] = React.useState(false);
        const [message, setMessage] = React.useState("");
        const [error, setError] = React.useState("");
        const taskId = String(props.taskId || "");
        const audio = props.kind === "audio";
        const EXT_RE = audio ? /\.(wav|mp3|m4a|aac|ogg|flac|webm)$/i : /\.(png|jpe?g|webp|bmp)$/i;
        const MEDIA_TYPE_RE = audio ? /^audio\// : /^image\//;
        const kindName = audio ? "\u97F3\u9891" : "\u56FE\u7247";
        const countUnit = audio ? "\u4E2A" : "\u5F20";
        React.useEffect(() => {
          if (!open) return void 0;
          setPending([]);
          setManual("");
          setError("");
          setMessage("");
          let live = true;
          if (audio) setRecent([]);
          else {
            void (async () => {
              try {
                const query = ROUTE + "?op=recent" + (props.session ? "&session=" + encodeURIComponent(props.session) : "");
                const body = await fetch(query, { cache: "no-store" }).then((response) => response.json());
                if (live) setRecent(body.files || []);
              } catch (failure) {
              }
            })();
          }
          return () => {
            live = false;
          };
        }, [open, audio]);
        if (!open) return null;
        const addPending = (abs, name) => {
          const path = String(abs || "").trim();
          if (path === "") return;
          setPending((prev) => prev.some((item) => item.abs === path) ? prev : prev.concat([{ abs: path, name: String(name || path.split(/[\\/]/).pop() || path) }]));
          setError("");
        };
        const removePending = (abs) => setPending((prev) => prev.filter((item) => item.abs !== abs));
        const pathsFromDrop = (event) => {
          const dt = event.dataTransfer;
          if (!dt) return [];
          const raw = dt.getData("text/uri-list") || dt.getData("text/plain") || "";
          const paths = [];
          for (const line of String(raw).split(/\r?\n/)) {
            const text = line.trim();
            if (text === "" || text.startsWith("#")) continue;
            let path = text;
            if (text.startsWith("file://")) {
              try {
                path = decodeURIComponent(new URL(text).pathname);
              } catch (failure) {
                path = decodeURIComponent(text.replace("file://", ""));
              }
              if (/^\/[A-Za-z]:\//.test(path)) path = path.slice(1);
            }
            if (/^[A-Za-z]:[\\/]/.test(path) || path.startsWith("/")) {
              if (EXT_RE.test(path)) paths.push(path);
            }
          }
          return paths;
        };
        const uploadDroppedFiles = async (fileList) => {
          const files2 = Array.from(fileList || []).filter((file) => MEDIA_TYPE_RE.test(String(file.type || "")) || EXT_RE.test(String(file.name || "")));
          if (files2.length === 0) return [];
          const saved = [];
          for (const file of files2) {
            try {
              const dataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result || ""));
                reader.onerror = () => reject(new Error("\u8BFB\u53D6\u6587\u4EF6\u5931\u8D25\uFF1A" + file.name));
                reader.readAsDataURL(file);
              });
              const body = await api.post("upload", { session: props.session, taskId: taskId || "misc", name: file.name || (audio ? "upload.wav" : "upload.png"), dataUrl });
              if (body && body.error) throw new Error(body.error);
              saved.push({ abs: String(body.abs || ""), rel: String(body.path || ""), name: file.name || body.path });
            } catch (failure) {
              setError(String(failure && failure.message || failure));
            }
          }
          return saved;
        };
        const onDrop = async (event) => {
          event.preventDefault();
          setDragActive(false);
          const dt = event.dataTransfer;
          const types = dt ? Array.from(dt.types || []).join(",") : "";
          const fileCount = dt && dt.files ? dt.files.length : 0;
          const paths = pathsFromDrop(event);
          mark("picker-drop", "types=" + types + " files=" + fileCount + " paths=" + paths.length);
          if (paths.length > 0) {
            for (const path of paths) addPending(path);
            setMessage("\u5DF2\u52A0\u5165 " + paths.length + " " + countUnit + "\u5F85\u6DFB\u52A0");
            return;
          }
          if (fileCount > 0) {
            setBusy(true);
            try {
              const saved = await uploadDroppedFiles(dt.files);
              for (const item of saved) addPending(item.abs, item.name);
              if (saved.length > 0) setMessage("\u5DF2\u4E0A\u4F20 " + saved.length + " " + countUnit + "\u5230\u5DE5\u4F5C\u533A refs/\uFF0C\u7B49\u5F85\u6DFB\u52A0");
              else setError("\u62D6\u5165\u7684\u6587\u4EF6\u4E0D\u662F" + kindName + "\uFF0C\u6216\u4E0A\u4F20\u5931\u8D25");
            } finally {
              setBusy(false);
            }
            return;
          }
          setError("\u6CA1\u8BA4\u51FA" + kindName + "\u8DEF\u5F84\uFF1A\u8BF7\u4ECE\u8D44\u6E90\u7BA1\u7406\u5668\u62D6\u5165" + (audio ? " .wav/.mp3/.m4a/.ogg/.flac" : " .png/.jpg/.webp/.bmp") + "\uFF0C\u6216\u70B9\u53F3\u4E0A\u89D2\u300C\u9009\u76EE\u5F55\u2026\u300D");
        };
        const loadDir = async (target) => {
          setBusy(true);
          setError("");
          try {
            const body = await fetch(ROUTE + "?op=ls&dir=" + encodeURIComponent(target) + (audio ? "&kind=audio" : ""), { cache: "no-store" }).then((response) => response.json());
            if (body.error) throw new Error(body.error);
            setDir(body.dir);
            setFiles(body.files || []);
            setMessage(body.dir + " \xB7 " + (body.files || []).length + " " + countUnit + kindName);
            mark("picker-ls", body.dir + " :: " + (body.files || []).length);
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const pickDir = async () => {
          if (getDirectoryPicker() === null) {
            setMessage("\u5F53\u524D\u73AF\u5883\u6CA1\u6709\u539F\u751F\u76EE\u5F55\u9009\u62E9\u5668\uFF0C\u53EF\u76F4\u63A5\u5728\u4E0B\u9762\u7C98\u8DEF\u5F84");
            return;
          }
          try {
            const picked = await getDirectoryPicker()();
            if (picked) await loadDir(picked);
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          }
        };
        const copyForAgent = (abs) => {
          const lines = [];
          if (audio) lines.push("\u8BF7\u628A\u97F3\u9891\u5BFC\u5165\u8D44\u4EA7\u6C60\uFF1Aasset_import path=" + abs);
          else if (taskId) lines.push("task_input add taskId=" + taskId + " path=" + abs);
          else lines.push("\u7528\u8FD9\u5F20\u56FE\u4F5C\u53C2\u8003\uFF1A" + abs);
          if (taskId && !audio) lines.push("\uFF08\u52A0\u5165\u540E\u7528\u8FD4\u56DE\u7684 in-x\uFF09task_run taskId=" + taskId + " inputId=<in-x>");
          const text = lines.join("\n");
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) void navigator.clipboard.writeText(text);
            setMessage("\u5DF2\u590D\u5236\u547D\u4EE4\uFF1A" + lines[0]);
          } catch (failure) {
            setMessage(text);
          }
        };
        const importToStack = async (abs) => {
          if (!taskId) {
            setError("\u8FD9\u4E2A\u5165\u53E3\u6CA1\u6709\u4EFB\u52A1\u4E0A\u4E0B\u6587\uFF0C\u65E0\u6CD5\u52A0\u5165\u5C42\u6808");
            return;
          }
          try {
            const body = await api.post("import-layer", { session: props.session, taskId, path: abs, name: "", place: props.importCenter === true ? "center" : "origin" });
            if (body && body.error) {
              setError(body.error);
              return;
            }
            setMessage("\u5DF2\u5BFC\u5165\u8F6E\u6B21 " + body.resultId + "\uFF1A\u53EF\u5728\u5C42\u6808\u91CC\u52FE\u9009");
            refreshBus.emit();
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          }
        };
        const list = files.length > 0 ? files : recent;
        const listTitle = files.length > 0 ? "\u76EE\u5F55\u91CC\u7684" + kindName + "\uFF08" + files.length + "\uFF09" : audio ? "\u5DF2\u9009\u76EE\u5F55\u91CC\u7684\u97F3\u9891" : "\u6700\u8FD1\u53C2\u8003\u56FE\u6587\u4EF6\uFF08" + recent.length + "\uFF09";
        const cells = list.slice(0, 60).map((file) => h(PickCell, {
          key: file.abs,
          api,
          abs: file.abs,
          name: file.name || file.abs,
          S,
          kind: audio ? "audio" : "image",
          active: pending.some((item) => item.abs === file.abs),
          onPick: (abs) => addPending(abs, file.name)
        }));
        const dropZone = h("div", {
          key: "drop",
          onDragOver: (event) => {
            event.preventDefault();
            setDragActive(true);
          },
          onDragLeave: () => setDragActive(false),
          onDrop,
          style: {
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            padding: "18px 12px",
            borderRadius: S.radiusSm,
            cursor: "copy",
            textAlign: "center",
            border: "1px dashed " + (dragActive ? S.accent : S.line3),
            background: dragActive ? S.keepSoft : S.card,
            color: dragActive ? S.keepAccent : S.muted,
            fontSize: S.fontSm,
            lineHeight: S.lhBody
          }
        }, [
          h("span", { key: "t", style: { color: dragActive ? S.keepAccent : S.text, fontWeight: S.weightMedium } }, audio ? "\u628A\u97F3\u9891\u62D6\u5230\u8FD9\u91CC\uFF08\u53EF\u591A\u4E2A\uFF09" : "\u628A\u56FE\u7247\u62D6\u5230\u8FD9\u91CC\uFF08\u53EF\u591A\u5F20\uFF09"),
          h("span", { key: "h", style: S.hint }, audio ? "\u4ECE\u8D44\u6E90\u7BA1\u7406\u5668\u62D6\u5165 .wav / .mp3 / .m4a / .ogg / .flac\uFF0C\u6216\u70B9\u53F3\u4E0A\u89D2\u300C\u9009\u76EE\u5F55\u2026\u300D\u3001\u4E0B\u9762\u7C98\u8DEF\u5F84" : "\u4ECE\u8D44\u6E90\u7BA1\u7406\u5668\u62D6\u5165 .png / .jpg / .webp\uFF0C\u6216\u70B9\u53F3\u4E0A\u89D2\u300C\u9009\u76EE\u5F55\u2026\u300D\u3001\u4E0B\u9762\u7C98\u8DEF\u5F84")
        ]);
        const pendingRow = pending.length === 0 ? null : h("div", {
          key: "pending",
          style: { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginTop: 10 }
        }, [
          h("span", { key: "l", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u5F85\u6DFB\u52A0\uFF08" + pending.length + "\uFF09"),
          ...pending.map((item, index) => h("span", {
            key: "p" + index,
            style: {
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              padding: "2px 6px",
              borderRadius: 999,
              background: S.keepSoft,
              color: S.keepAccent,
              border: S.borderWidth + " solid " + S.keepAccent,
              fontSize: S.fontXs,
              maxWidth: 220
            }
          }, [
            h("span", { key: "n", title: item.abs, style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, item.name),
            h("span", { key: "x", role: "button", title: "\u79FB\u9664", style: { cursor: "pointer", padding: "0 2px" }, onClick: (event) => {
              event.stopPropagation();
              removePending(item.abs);
            } }, "\xD7")
          ]))
        ]);
        const pathRow = h("div", { key: "p", style: { display: "flex", alignItems: "center", gap: 8, marginTop: 10 } }, [
          h(Field, {
            key: "m",
            style: { flex: "1 1 auto" },
            placeholder: audio ? "\u76F4\u63A5\u7C98\u97F3\u9891\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u56DE\u8F66\u52A0\u5165\u5F85\u6DFB\u52A0\uFF09" : "\u76F4\u63A5\u7C98\u56FE\u7247\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u56DE\u8F66\u52A0\u5165\u5F85\u6DFB\u52A0\uFF09",
            value: manual,
            onChange: (event) => setManual(event.target.value),
            onKeyDown: (event) => {
              if (event.key === "Enter" && manual.trim() !== "") {
                addPending(manual.trim());
                setManual("");
              }
            }
          }),
          h(Btn, {
            key: "add",
            variant: "ghost",
            disabled: manual.trim() === "",
            onClick: () => {
              addPending(manual.trim());
              setManual("");
            }
          }, "\u52A0\u5165\u5F85\u6DFB\u52A0"),
          h(Btn, {
            key: "l",
            variant: "ghost",
            disabled: manual.trim() === "",
            onClick: () => {
              void loadDir(manual.trim().replace(/[\\/][^\\/]*$/, ""));
            }
          }, "\u770B\u8FD9\u4E2A\u76EE\u5F55")
        ]);
        const listHead = h("div", { key: "lh", style: { ...S.hint, margin: "14px 0 0" } }, listTitle + (message !== "" ? " \xB7 " + message : ""));
        const grid = h("div", {
          key: "g",
          className: "dshas-scroll",
          style: { ...S.scrollBox, display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(132px,1fr))", alignContent: "start", alignItems: "start", gap: 10, marginTop: 8, maxHeight: "34vh" }
        }, cells.length > 0 ? cells : [h("div", { key: "empty", style: S.hint }, audio ? "\u8FD9\u4E2A\u76EE\u5F55\u91CC\u6CA1\u6709\u97F3\u9891" : "\u8FD9\u4E2A\u76EE\u5F55\u91CC\u6CA1\u6709\u56FE\u7247\uFF0C\u6216\u8FD8\u6CA1\u6709\u6700\u8FD1\u8BB0\u5F55")]);
        const actionRow = pending.length === 0 ? null : h("div", {
          key: "acts",
          style: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, paddingTop: 8, borderTop: S.borderWidth + " solid " + S.line2 }
        }, [
          h("span", { key: "l", style: S.hint }, audio ? "\u5BF9\u6700\u540E\u4E00\u4E2A\uFF1A" : "\u5BF9\u6700\u540E\u4E00\u5F20\uFF1A"),
          h(Btn, { key: "ag", variant: "mini", onClick: () => copyForAgent(pending[pending.length - 1].abs) }, "\u4EA4\u7ED9\u667A\u80FD\u4F53"),
          taskId ? h(Btn, { key: "im", variant: "mini", onClick: () => {
            void importToStack(pending[pending.length - 1].abs);
          } }, "\u52A0\u5165\u5C42\u6808") : null
        ].filter(Boolean));
        const total = pending.length;
        const footer = [
          h(
            "span",
            { key: "s", style: { ...S.hint, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
            total > 0 ? "\u5DF2\u9009 " + total + " " + countUnit : "\uFF08\u8FD8\u6CA1\u9009\uFF09"
          ),
          h(Btn, {
            key: "ok",
            variant: "primary",
            disabled: total === 0,
            onClick: () => {
              if (typeof props.onAdd === "function") props.onAdd(pending.map((item) => item.abs));
              else props.onPick(pending[0].abs);
            }
          }, total > 1 ? "\u6DFB\u52A0 " + total + " " + countUnit : typeof props.onAdd === "function" ? "\u6DFB\u52A0" : props.confirmLabel || (audio ? "\u7528\u8FD9\u4E2A" : "\u7528\u8FD9\u5F20"))
        ];
        const children = [dropZone, pathRow];
        if (pendingRow) children.push(pendingRow);
        children.push(listHead, grid);
        if (actionRow) children.push(actionRow);
        if (error !== "") children.push(h("div", { key: "err", style: S.error }, error));
        if (props.hint) children.push(h("div", { key: "hint", style: S.hint }, props.hint));
        return h(Modal, {
          open: true,
          S,
          size: "wide",
          title: props.title || "\u6DFB\u52A0\u7D20\u6750",
          onClose: props.onClose,
          headerExtra: h(Btn, { variant: "ghost", disabled: busy, onClick: () => {
            void pickDir();
          } }, "\u9009\u76EE\u5F55\u2026"),
          footer
        }, children);
      }

      // client/src/views/SpritePlayer.js
      function SpritePlayer(props) {
        const S = props.S;
        const api = props.api;
        const frames = Array.isArray(props.frames) ? props.frames : [];
        const fps = Number(props.fps) > 0 ? Number(props.fps) : 12;
        const loop = props.loop !== false;
        const [index, setIndex] = React.useState(0);
        const [playing, setPlaying] = React.useState(true);
        const canvasRef = React.useRef(null);
        const frameCache = React.useRef([]);
        const [loadedKey, setLoadedKey] = React.useState("");
        const framesKey = frames.map((frame2) => String(frame2.sha256 || frame2.abs || "")).join("|");
        React.useEffect(() => {
          setIndex(0);
          setPlaying(true);
        }, [props.assetId, props.version]);
        React.useEffect(() => {
          if (!playing || frames.length === 0) return void 0;
          const timer = setTimeout(() => {
            if (index + 1 >= frames.length) {
              if (loop) setIndex(0);
              else setPlaying(false);
            } else setIndex(index + 1);
          }, Math.max(16, 1e3 / fps));
          return () => clearTimeout(timer);
        }, [playing, index, frames.length, fps, loop]);
        React.useEffect(() => {
          let cancelled = false;
          frameCache.current = [];
          setLoadedKey("");
          if (frames.length === 0) return void 0;
          const promises = frames.map((frame2) => new Promise((resolve, reject) => {
            if (!frame2.abs || frame2.exists === false) {
              reject(new Error("missing"));
              return;
            }
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("load"));
            image.src = api.image(frame2.abs, frame2.sha256 || String(frame2.index));
          }));
          Promise.allSettled(promises).then((results) => {
            if (cancelled) return;
            frameCache.current = results.map((result) => result.status === "fulfilled" ? result.value : null);
            setLoadedKey(framesKey);
          });
          return () => {
            cancelled = true;
          };
        }, [framesKey]);
        const at = Math.min(index, frames.length - 1);
        const frame = frames[at] || {};
        React.useEffect(() => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          const width = Number(frame.w) > 0 ? Number(frame.w) : 512;
          const height = Number(frame.h) > 0 ? Number(frame.h) : 512;
          if (canvas.width !== width) canvas.width = width;
          if (canvas.height !== height) canvas.height = height;
          ctx.clearRect(0, 0, width, height);
          if (loadedKey !== framesKey) return;
          const image = frameCache.current[at];
          if (image) ctx.drawImage(image, 0, 0, width, height);
        }, [at, loadedKey, framesKey, frame.w, frame.h]);
        if (frames.length === 0) return h("div", { style: S.hint }, "\u6CA1\u6709\u5E27\u6570\u636E");
        const missing = frame.exists === false || !frame.abs;
        const ready = loadedKey === framesKey;
        return h("div", { key: "sprite-player", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
          h("div", {
            key: "stage",
            style: {
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 180,
              background: S.checkerSmall,
              border: S.borderWidth + " solid " + S.line2,
              borderRadius: S.radiusSm,
              padding: 8
            }
          }, [
            h("canvas", {
              key: "canvas",
              ref: canvasRef,
              width: Number(frame.w) > 0 ? Number(frame.w) : 512,
              height: Number(frame.h) > 0 ? Number(frame.h) : 512,
              "aria-label": "\u7CBE\u7075\u7B2C " + at + " \u5E27\u9884\u89C8",
              style: { maxWidth: "100%", maxHeight: 320, display: "block", visibility: missing || !ready ? "hidden" : "visible" }
            }),
            missing ? h("div", { key: "missing", style: { position: "absolute", ...S.hint } }, "\u5E27\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A" + String(frame.assetId || "")) : null,
            !ready && !missing ? h("div", { key: "loading", style: { position: "absolute", ...S.hint } }, "\u52A0\u8F7D\u5E27\u2026") : null
          ].filter(Boolean)),
          h("div", { key: "controls", style: { ...S.actions, alignItems: "center" } }, [
            h(Btn, {
              key: "play",
              variant: "mini",
              onClick: () => {
                if (index === frames.length - 1 && !playing && !loop) setIndex(0);
                setPlaying(!playing);
              }
            }, playing ? "\u6682\u505C" : "\u64AD\u653E"),
            h(Btn, { key: "prev", variant: "mini", onClick: () => {
              setPlaying(false);
              setIndex((at - 1 + frames.length) % frames.length);
            } }, "\u4E0A\u4E00\u5E27"),
            h(Btn, { key: "next", variant: "mini", onClick: () => {
              setPlaying(false);
              setIndex((at + 1) % frames.length);
            } }, "\u4E0B\u4E00\u5E27"),
            h("span", { key: "meta", style: S.hint }, "\u5E27 " + (at + 1) + "/" + frames.length + " \xB7 " + fps + " fps \xB7 " + (loop ? "\u5FAA\u73AF" : "\u5355\u6B21"))
          ]),
          h("div", { key: "frames", style: { display: "flex", gap: 4, flexWrap: "wrap" } }, frames.map((row, i) => h(Btn, {
            key: "f" + i,
            variant: "mini",
            selected: i === at,
            title: "\u67E5\u770B\u7B2C " + i + " \u5E27",
            onClick: () => {
              setPlaying(false);
              setIndex(i);
            }
          }, String(i)))),
          h("div", { key: "detail", style: { ...S.hint, lineHeight: S.lhBody } }, [
            h("div", { key: "idx" }, "\u5F53\u524D\u5E27 index " + String(frame.index) + " \xB7 " + String(frame.w || "?") + "\xD7" + String(frame.h || "?")),
            h("div", { key: "sha", style: { fontFamily: S.fontCode, wordBreak: "break-all" } }, "sha256 " + String(frame.sha256 || "\u2014")),
            frame.assetId ? h("div", { key: "ref" }, "\u5E27\u8D44\u4EA7 " + String(frame.assetId) + " @v" + String(frame.assetVersion)) : null
          ].filter(Boolean))
        ]);
      }

      // client/src/views/AssetDetail.js
      var STATUS_LABEL = { draft: "\u8349\u7A3F", approved: "\u5DF2\u786E\u8BA4", deprecated: "\u5DF2\u5F03\u7528" };
      function workbenchSource(source) {
        const w = source && source.workbench;
        if (!w || typeof w !== "object") return "";
        const label = w.kind === "pipeline" ? "\u7BA1\u7EBF " + (w.pipelineId || "") : w.kind === "session" ? "\u4F1A\u8BDD " + (w.sessionKey || "") : "";
        return "\u6765\u6E90\uFF1A\u5DE5\u4F5C\u53F0" + (label ? " / " + label : "") + " \xB7 " + String(w.relative || "");
      }
      function sourceText(asset) {
        if (asset && asset.derivedFrom && asset.derivedFrom.assetId) return "\u6765\u6E90\uFF1A\u6D3E\u751F\u81EA " + asset.derivedFrom.assetId + "@v" + String(asset.derivedFrom.version || "?") + "\uFF08\u89C4\u683C\u53D8\u66F4\uFF09";
        const source = asset && asset.source;
        if (!source) return "\u6765\u6E90\uFF1A\u5916\u90E8\u5BFC\u5165";
        const wb = workbenchSource(source);
        if (wb) return wb;
        if (source.kind === "sprite-import") return "\u6765\u6E90\uFF1A\u5916\u90E8\u7CBE\u7075\u5BFC\u5165";
        const parts = [];
        if (source.taskId) parts.push(source.taskId);
        if (source.resultId) parts.push(source.resultId + (source.index !== void 0 ? "#" + source.index : ""));
        if (parts.length === 0) return source.kind === "input" ? "\u6765\u6E90\uFF1A\u5916\u90E8\u8F93\u5165" : "\u6765\u6E90\uFF1A\u5916\u90E8\u5BFC\u5165";
        return "\u6765\u6E90\uFF1A" + parts.join(" / ");
      }
      function audioFactsText(version) {
        const v = version || {};
        const bits = [];
        if (Number(v.durationMs) > 0) bits.push((Number(v.durationMs) / 1e3).toFixed(2).replace(/\.?0+$/, "") + "s");
        if (Number(v.sampleRate) > 0) bits.push((Number(v.sampleRate) / 1e3).toFixed(1).replace(/\.0$/, "") + " kHz");
        if (Number(v.channels) > 0) bits.push(Number(v.channels) + " \u58F0\u9053");
        if (v.codec) bits.push(String(v.codec));
        if (Number(v.bitRate) > 0) bits.push(Math.round(Number(v.bitRate) / 1e3) + " kbps");
        return bits.join(" \xB7 ");
      }
      function StatusBadge(props) {
        const S = props.S;
        const status = props.status;
        const color = status === "approved" ? S.ok : status === "deprecated" ? S.warn : S.muted;
        return h("span", {
          style: {
            display: "inline-flex",
            alignItems: "center",
            padding: "2px 7px",
            border: S.borderWidth + " solid " + color,
            borderRadius: 999,
            color,
            fontSize: S.fontXs,
            lineHeight: S.lhTight,
            whiteSpace: "nowrap"
          }
        }, STATUS_LABEL[status] || status);
      }
      function versionSourceText(version) {
        const source = version && version.source;
        if (!source) return "\u6765\u6E90\uFF1A\u2014";
        const wb = workbenchSource(source);
        if (wb) return wb;
        if (source.kind === "sprite-import") return "\u6765\u6E90\uFF1A\u5916\u90E8\u7CBE\u7075\u5BFC\u5165";
        if (source.taskId) return "\u6765\u6E90\uFF1A" + source.taskId + (source.resultId ? " / " + source.resultId + (source.index !== void 0 ? "#" + source.index : "") : "");
        if (source.kind === "version") return "\u6765\u6E90\uFF1A\u8FFD\u52A0\u7248\u672C";
        if (source.kind === "input") return "\u6765\u6E90\uFF1A\u5916\u90E8\u8F93\u5165";
        return "\u6765\u6E90\uFF1A\u5916\u90E8\u5BFC\u5165";
      }
      function readonlyTags(tags) {
        const list = tags || [];
        if (list.length === 0) return "\u65E0\u6807\u7B7E";
        return list.join(" \xB7 ");
      }
      function AssetDetail(props) {
        const S = props.S;
        const Thumb = props.Thumb;
        const api = props.api;
        const assetId = props.assetId;
        const [detail, setDetail] = React.useState(null);
        const [form, setForm] = React.useState({ alias: "", tags: "", role: "ref", notes: "" });
        const [busy, setBusy] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const [msgTone, setMsgTone] = React.useState("info");
        const [loading, setLoading] = React.useState(true);
        const [picking, setPicking] = React.useState(false);
        const [deprecateOpen, setDeprecateOpen] = React.useState(false);
        const refresh = async () => {
          setLoading(true);
          try {
            const body = await api.post("asset", { session: props.session, action: "get", assetId });
            if (body && body.error) throw new Error(body.error);
            setDetail(body);
            const asset2 = body && body.asset || {};
            setForm({ alias: asset2.alias || "", tags: (asset2.tags || []).join(" "), role: asset2.role || "ref", notes: asset2.notes || "" });
          } catch (failure) {
            setMsgTone("danger");
            setMsg(String(failure && failure.message || failure));
          } finally {
            setLoading(false);
          }
        };
        React.useEffect(() => {
          setDetail(null);
          setMsg("");
          setDeprecateOpen(false);
          void refresh();
        }, [assetId]);
        const asset = detail && detail.asset ? detail.asset : null;
        const isSprite = Boolean(asset) && asset.assetType === "sprite";
        const isAudio = Boolean(asset) && asset.assetType === "audio";
        const current = asset ? (detail.versions || []).find((row) => Number(row.version) === Number(asset.currentVersion)) || (detail.versions || [])[(detail.versions || []).length - 1] || {} : {};
        const dirty = Boolean(asset) && (String(form.alias || "").trim() !== String(asset.alias || "") || String(form.role || "").trim() !== String(asset.role || "ref") || String(form.notes || "") !== String(asset.notes || "") || String(form.tags || "").split(/[\s,，]+/).filter(Boolean).join(" ") !== (asset.tags || []).join(" "));
        const mutate = async (patch, success) => {
          if (!asset) return;
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("asset", { session: props.session, action: "update", assetId: asset.id, ...patch });
            if (body && body.error) throw new Error(body.error);
            setMsgTone("ok");
            setMsg(success);
            await refresh();
            if (props.onChanged) await props.onChanged();
          } catch (failure) {
            setMsgTone("danger");
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const saveMeta = () => {
          if (!asset || !dirty) return;
          const tags = String(form.tags || "").split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean);
          void mutate({ alias: form.alias, tags, role: form.role, notes: form.notes }, "\u5DF2\u4FDD\u5B58\u8D44\u4EA7\u5143\u6570\u636E");
        };
        const changeStatus = (nextStatus) => {
          if (!asset) return;
          void mutate({ status: nextStatus }, "\u72B6\u6001\u5DF2\u66F4\u65B0\u4E3A\u300C" + STATUS_LABEL[nextStatus] + "\u300D");
        };
        const addVersion = async (abs) => {
          setPicking(false);
          if (!asset || !abs) return;
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("asset", { session: props.session, action: "addversion", assetId: asset.id, path: abs });
            if (body && body.error) throw new Error(body.error);
            setMsgTone("ok");
            setMsg(body && body.created === false ? "\u540C\u5185\u5BB9\u5DF2\u662F v" + String(body.version && body.version.version) + "\uFF0C\u672A\u65B0\u589E\u91CD\u590D\u7248\u672C" : "\u5DF2\u8FFD\u52A0 v" + String(body.version && body.version.version));
            await refresh();
            if (props.onChanged) await props.onChanged();
          } catch (failure) {
            setMsgTone("danger");
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const copyRef = () => {
          if (!asset) return;
          const text = asset.id + "@v" + asset.currentVersion;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text);
              setMsgTone("ok");
              setMsg("\u5DF2\u590D\u5236\u8D44\u4EA7\u5F15\u7528\uFF1A" + text);
            } else setMsg(text);
          } catch (error) {
            setMsg(text);
          }
        };
        const exportSprite = async (capability) => {
          if (!asset) return;
          setBusy(true);
          setMsg("");
          setMsgTone("info");
          try {
            const body = await api.post("asset", { session: props.session, assetId: asset.id, action: "spriteexport", capability: capability.id, params: {} });
            if (body && body.error) throw new Error(body.error);
            setMsgTone("ok");
            setMsg("\u5DF2\u5BFC\u51FA\uFF1A" + body.record.dir + " \xB7 " + body.record.files.length + " \u4E2A\u6587\u4EF6 \xB7 " + body.record.id);
            await refresh();
            if (props.onChanged) await props.onChanged();
          } catch (failure) {
            setMsgTone("danger");
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const requestSpriteTask = () => {
          if (!asset || !isSprite) return;
          if (props.onRequestSpriteTask) props.onRequestSpriteTask(asset);
          else {
            setMsgTone("danger");
            setMsg("\u5F53\u524D\u754C\u9762\u6CA1\u6709\u63A5\u5165\u65B0\u5EFA\u4EFB\u52A1\u5F39\u7A97");
          }
        };
        const openDeprecate = () => {
          if (!busy) setDeprecateOpen(true);
        };
        const statusActions = !asset ? [] : asset.status === "draft" ? [
          h(Btn, { key: "approve", variant: "default", disabled: busy, onClick: () => changeStatus("approved") }, "\u786E\u8BA4\u8D44\u4EA7"),
          h(Btn, { key: "deprecate", variant: "default", disabled: busy, "data-probe": "asset-deprecate-open", onClick: openDeprecate }, "\u5F03\u7528\u8D44\u4EA7")
        ] : asset.status === "approved" ? [h(Btn, { key: "deprecate", variant: "default", disabled: busy, "data-probe": "asset-deprecate-open", onClick: openDeprecate }, "\u5F03\u7528\u8D44\u4EA7")] : [h(Btn, { key: "restore", variant: "default", disabled: busy, "data-probe": "asset-restore-draft", onClick: () => changeStatus("draft") }, "\u6062\u590D\u4E3A\u8349\u7A3F")];
        const footer = h("div", { key: "f", style: { display: "flex", alignItems: "center", gap: S.space8, width: "100%" } }, [
          h(Btn, { key: "copy", variant: "default", disabled: busy, onClick: copyRef }, "\u590D\u5236\u5F15\u7528"),
          ...statusActions,
          h("span", { key: "sp", style: { flex: "1 1 auto" } }),
          h(Btn, { key: "save", variant: "primary", disabled: busy || !dirty, onClick: saveMeta }, busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58")
        ]);
        const fieldLabel = (label, control) => h("label", { style: { display: "block", minWidth: 0 } }, [
          h("div", { key: "l", style: { ...S.hint, marginBottom: 4 } }, label),
          control
        ]);
        const exportCaps = isSprite && detail && Array.isArray(detail.exportCapabilities) ? detail.exportCapabilities : [];
        const spriteExports = isSprite && detail && Array.isArray(detail.exports) ? detail.exports : [];
        return [
          h(Modal, {
            key: "asset-detail",
            S,
            open: true,
            size: "detail",
            title: "\u8D44\u4EA7\u8BE6\u60C5",
            onClose: props.onClose,
            footer
          }, [
            loading && !asset ? h("div", { key: "loading", style: S.hint }, "\u8BFB\u53D6\u4E2D\u2026") : null,
            asset ? h("div", { key: "content", style: { display: "flex", flexDirection: "column", gap: S.space16 } }, [
              h("div", { key: "summary", style: { display: "flex", gap: S.space12, alignItems: "flex-start" } }, [
                isAudio ? h("div", { key: "t", style: { width: 96, height: 96, flex: "0 0 96px", display: "grid", placeItems: "center", borderRadius: S.radiusSm, background: S.card, border: S.borderWidth + " solid " + S.line2, fontSize: 36, color: S.accent } }, "\u266A") : h(Thumb, { key: "t", abs: detail.abs || "", S, style: { width: 96, height: 96, flex: "0 0 96px", objectFit: "contain", borderRadius: S.radiusSm, background: S.checkerSmall }, onZoom: (url, abs) => {
                  if (props.onZoom) props.onZoom(url, abs);
                } }),
                h("div", { key: "meta", style: { flex: "1 1 auto", minWidth: 0 } }, [
                  h("div", { key: "id-row", style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap" } }, [
                    h("span", { key: "id", style: { fontFamily: S.fontCode, fontSize: S.fontTitle, fontWeight: S.weightMedium } }, asset.id),
                    h(StatusBadge, { key: "status", S, status: asset.status }),
                    asset.alias ? h("span", { key: "alias", style: { ...S.hint, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, asset.alias) : null
                  ]),
                  h("div", { key: "source", style: { ...S.hint, marginTop: S.space4 } }, sourceText(asset)),
                  h("div", { key: "usage", style: S.hint }, "\u88AB " + String((detail.usedBy || []).length) + " \u4E2A\u8F93\u5165\u6C60\u5F15\u7528" + ((detail.usedBy || []).length ? " \xB7 " + detail.usedBy.map((row) => row.taskId + " / " + row.inputId + " @v" + row.version).join("\u3001") : "")),
                  h("div", { key: "version", style: S.hint }, isSprite ? "\u5F53\u524D v" + asset.currentVersion + " \xB7 " + String((current.frames || []).length) + " \u5E27 \xB7 " + String(current.fps || "?") + " fps \xB7 " + (current.loop ? "\u5FAA\u73AF" : "\u5355\u6B21") + " \xB7 " + String(current.canvas && current.canvas.w || current.w || "?") + "\xD7" + String(current.canvas && current.canvas.h || current.h || "?") : isAudio ? "\u5F53\u524D v" + asset.currentVersion + " \xB7 " + audioFactsText(current) + " \xB7 sha " + String(current.sha256 || "").slice(0, 8) : "\u5F53\u524D v" + asset.currentVersion + " \xB7 " + String(current.w || "?") + "\xD7" + String(current.h || "?") + " \xB7 sha " + String(current.sha256 || "").slice(0, 8))
                ])
              ]),
              h("div", { key: "divider1", style: { height: S.borderWidth, background: S.line } }),
              isSprite ? h("div", { key: "sprite-task-entry", style: { display: "flex", alignItems: "center", gap: S.space8, padding: S.space8, border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, background: S.card } }, [
                h("div", { key: "copy", style: { flex: "1 1 auto", minWidth: 0 } }, [
                  h("div", { key: "t", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u7528\u8FD9\u4E2A\u7CBE\u7075\u65B0\u5EFA\u4EFB\u52A1"),
                  h("div", { key: "h", style: S.hint }, "\u6253\u5F00\u7EDF\u4E00\u7684\u65B0\u5EFA\u4EFB\u52A1\u5F39\u7A97\uFF0C\u5DF2\u9884\u9009\u6B64\u7CBE\u7075\u3002\u4E0B\u4E00\u6B65\u9010\u5E27\u68C0\u67E5\u3001\u786E\u8BA4\u3001\u5BFC\u51FA\u3002")
                ]),
                h(Btn, { key: "create", variant: "primary", disabled: busy, "data-probe": "asset-sprite-task", onClick: requestSpriteTask }, "\u7528\u8FD9\u4E2A\u7CBE\u7075\u65B0\u5EFA\u4EFB\u52A1\u2026")
              ]) : null,
              isSprite ? h("div", { key: "sprite-preview", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
                h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u7CBE\u7075\u9884\u89C8"),
                h(SpritePlayer, {
                  S,
                  api,
                  frames: detail.frames || [],
                  fps: current.fps,
                  loop: current.loop,
                  assetId: asset.id,
                  version: current.version
                })
              ]) : null,
              isAudio ? h("div", { key: "audio-preview", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
                h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u97F3\u9891\u9884\u89C8"),
                h("audio", {
                  key: "audio",
                  controls: true,
                  preload: "metadata",
                  "data-probe": "asset-audio-player",
                  src: detail.abs ? api.image(detail.abs, current.sha256 || String(asset.currentVersion || "")) : void 0,
                  style: { width: "100%" }
                }),
                h("div", { key: "facts", style: S.hint }, audioFactsText(current) || "\u672A\u8BFB\u53D6\u5230\u97F3\u9891\u5143\u6570\u636E")
              ]) : null,
              isSprite ? h("div", { key: "sprite-export", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
                h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u5BFC\u51FA"),
                asset.status !== "approved" ? h("div", { key: "need-approve", style: S.hint }, "\u786E\u8BA4\u8D44\u4EA7\u540E\u53EF\u8C03\u7528\u5DF2\u6CE8\u518C\u7684 sprite-export \u80FD\u529B\u3002") : null,
                exportCaps.length === 0 ? h("div", { key: "none", style: S.hint }, "\u8FD8\u6CA1\u6709\u6CE8\u518C sprite-export \u80FD\u529B\uFF1B\u53EF\u8BA9\u667A\u80FD\u4F53\u7528 assets_capability register kind=sprite-export \u6CE8\u518C\u3002") : h("div", { key: "caps", style: { display: "flex", gap: 6, flexWrap: "wrap" } }, exportCaps.map((cap) => h(Btn, {
                  key: "cap-" + cap.id,
                  variant: "mini",
                  disabled: busy || asset.status !== "approved",
                  title: JSON.stringify(cap.paramsHint || {}),
                  onClick: () => {
                    void exportSprite(cap);
                  }
                }, cap.label))),
                spriteExports.length ? h("div", { key: "exports", style: { display: "flex", flexDirection: "column", gap: 2 } }, spriteExports.slice().reverse().slice(0, 5).map((row) => h("div", { key: row.id, style: S.hint }, row.id + " \xB7 v" + row.assetVersion + " \xB7 " + row.capability + " \xB7 " + (row.files || []).length + " \u4E2A\u6587\u4EF6 \xB7 " + row.dir))) : null
              ]) : null,
              h("div", { key: "basic", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
                h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u57FA\u672C\u4FE1\u606F"),
                h("div", { key: "grid", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space8 + "px " + S.space12 + "px" } }, [
                  fieldLabel("\u522B\u540D", h(Field, { S, value: form.alias, onChange: (event) => setForm({ ...form, alias: event.target.value }), style: { width: "100%" } })),
                  fieldLabel("\u89D2\u8272", h(Field, { S, value: form.role, onChange: (event) => setForm({ ...form, role: event.target.value }), style: { width: "100%" } }))
                ]),
                fieldLabel("\u6807\u7B7E\uFF08\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694\uFF09", h(Field, { S, value: form.tags, onChange: (event) => setForm({ ...form, tags: event.target.value }), style: { width: "100%" } })),
                fieldLabel("\u5907\u6CE8", h(Field, { S, as: "textarea", value: form.notes, onChange: (event) => setForm({ ...form, notes: event.target.value }), style: { width: "100%", minHeight: 72 } }))
              ]),
              h("div", { key: "divider2", style: { height: S.borderWidth, background: S.line } }),
              h("div", { key: "refs", style: { display: "flex", flexDirection: "column", gap: S.space4 } }, [
                h("div", { key: "head", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: S.space8 } }, [
                  h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u7248\u672C\u4E0E\u5F15\u7528"),
                  isSprite ? null : h(Btn, { key: "addversion", variant: "mini", "data-probe": "asset-add-version", disabled: busy, onClick: () => setPicking(true) }, "\u8FFD\u52A0\u7248\u672C")
                ]),
                h("div", { key: "versions", style: { display: "flex", flexDirection: "column", gap: 0, marginTop: S.space4 } }, (detail.versions || []).slice().sort((a, b) => Number(b.version) - Number(a.version)).map((row) => {
                  const isCurrent = Number(row.version) === Number(asset.currentVersion);
                  return h("div", { key: "v" + row.version, style: { padding: "6px 0", borderBottom: S.borderWidth + " solid " + S.line } }, [
                    h("div", { key: "line", style: { display: "flex", alignItems: "baseline", gap: S.space8, minWidth: 0 } }, [
                      h("span", { key: "n", style: { fontFamily: S.fontCode, fontSize: S.fontSm, color: isCurrent ? S.text : S.muted, flex: "0 0 auto" } }, "v" + row.version),
                      h("span", { key: "cur", style: { ...S.hint, color: isCurrent ? S.keepAccent : S.muted, flex: "0 0 auto" } }, isCurrent ? "\u5F53\u524D" : "\u5386\u53F2"),
                      h("span", { key: "d", style: { ...S.hint, flex: "1 1 auto", minWidth: 0 } }, isSprite ? String((row.frames || []).length) + " \u5E27 \xB7 " + String(row.fps || "?") + " fps \xB7 digest " + String(row.digest || "").replace(/^sha256:/, "").slice(0, 8) : isAudio ? audioFactsText(row) + " \xB7 sha " + String(row.sha256 || "").slice(0, 8) : String(row.w || "?") + "\xD7" + String(row.h || "?") + " \xB7 sha " + String(row.sha256 || "").slice(0, 8)),
                      h("span", { key: "t", style: { ...S.hint, flex: "0 0 auto" } }, row.createdAt ? fmtTime(row.createdAt) : "\u2014")
                    ]),
                    h("div", { key: "src", style: { ...S.hint, marginLeft: 34 } }, versionSourceText(row))
                  ]);
                })),
                h("div", { key: "used", style: { display: "flex", flexDirection: "column", gap: S.space4 } }, (detail.usedBy || []).length ? [
                  h("div", { key: "used-title", style: S.hint }, "\u8F93\u5165\u6C60\u5F15\u7528"),
                  ...detail.usedBy.map((row) => h(Btn, {
                    key: "used-" + row.taskId + "-" + row.inputId,
                    variant: "bare",
                    "data-probe": "asset-used-by",
                    title: "\u6253\u5F00\u4EFB\u52A1 " + row.taskId + "\uFF08\u8F93\u5165\u6C60 " + row.inputId + " @v" + row.version + "\uFF09",
                    style: { display: "flex", alignItems: "center", gap: S.space8, justifyContent: "space-between", width: "100%", padding: "4px 0", font: "inherit", color: S.text, textAlign: "left" },
                    onClick: () => {
                      if (props.onOpenTask) props.onOpenTask(row.taskId, row.inputId);
                    }
                  }, [
                    h("span", { key: "ref", style: { fontFamily: S.fontCode, fontSize: S.fontSm, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.taskId + " / " + row.inputId + " @v" + row.version),
                    h("span", { key: "go", style: S.hint }, "\u6253\u5F00\u4EFB\u52A1 \u2192")
                  ]))
                ] : h("div", { key: "none", style: S.hint }, "\u8FD8\u6CA1\u6709\u88AB\u8F93\u5165\u6C60\u5F15\u7528")),
                asset.tags && asset.tags.length ? h("div", { key: "tags", style: S.hint }, "\u6807\u7B7E\uFF1A" + readonlyTags(asset.tags)) : null
              ])
            ]) : null,
            msg !== "" ? h("div", { key: "msg", style: { marginTop: S.space8, fontSize: S.fontSm, color: msgTone === "ok" ? S.ok : msgTone === "danger" ? S.danger : S.muted } }, msg) : null
          ]),
          deprecateOpen && asset ? h(Modal, {
            key: "deprecate-confirm",
            S,
            open: true,
            size: "standard",
            title: "\u5F03\u7528\u8D44\u4EA7 \xB7 \u79FB\u5165\u56DE\u6536\u7AD9",
            onClose: () => {
              if (!busy) setDeprecateOpen(false);
            },
            footer: [
              h(Btn, { key: "cancel", variant: "mini", disabled: busy, onClick: () => setDeprecateOpen(false) }, "\u53D6\u6D88"),
              h(Btn, { key: "confirm", variant: "primary", disabled: busy, "data-probe": "asset-deprecate-confirm", onClick: () => {
                setDeprecateOpen(false);
                void mutate({ status: "deprecated" }, "\u5DF2\u79FB\u5165\u56DE\u6536\u7AD9\uFF08\u53EF\u5728\u8D44\u4EA7\u5E93 \u2192 \u56DE\u6536\u7AD9\u6062\u590D\u4E3A\u8349\u7A3F\uFF09");
              } }, busy ? "\u5904\u7406\u4E2D\u2026" : "\u786E\u8BA4\u5F03\u7528")
            ]
          }, [
            h("div", { key: "title", style: { ...S.hint, color: S.text, lineHeight: S.lhBody } }, "\u786E\u8BA4\u628A " + asset.id + (asset.alias ? " \xB7 " + asset.alias : "") + " \u79FB\u5165\u56DE\u6536\u7AD9\uFF1F"),
            h("div", { key: "impact", style: { ...S.hint, lineHeight: S.lhBody, marginTop: S.space8 } }, "\u6587\u4EF6\u3001\u5386\u53F2\u7248\u672C\u548C\u5DF2\u6709 " + String((detail.usedBy || []).length) + " \u4E2A\u8F93\u5165\u6C60\u5F15\u7528\u90FD\u4F1A\u4FDD\u7559\uFF1B\u4E4B\u540E\u4E0D\u80FD\u65B0\u589E\u8F93\u5165\u6C60\u5F15\u7528\uFF0C\u53EF\u5728\u300C\u8D44\u4EA7\u5E93 \u2192 \u56DE\u6536\u7AD9\u300D\u6062\u590D\u4E3A\u8349\u7A3F\u3002")
          ]) : null,
          picking ? h(ResourcePicker, { key: "version-picker", S, api, session: props.session, open: true, kind: isAudio ? "audio" : "image", title: "\u8FFD\u52A0\u8D44\u4EA7\u7248\u672C \xB7 " + assetId, hint: isAudio ? "\u9009\u62E9\u65B0\u7248\u672C\u97F3\u9891\uFF1B\u65E7\u7248\u672C\u548C\u5DF2\u6709\u8F93\u5165\u5F15\u7528\u4FDD\u7559\u3002" : "\u9009\u62E9\u65B0\u7248\u672C\u56FE\u7247\uFF1B\u65E7\u7248\u672C\u548C\u5DF2\u6709\u8F93\u5165\u5F15\u7528\u4FDD\u7559\u3002", confirmLabel: "\u7528\u8FD9\u4E2A", onPick: (abs) => {
            void addVersion(abs);
          }, onClose: () => setPicking(false) }) : null
        ];
      }

      // client/src/views/AssetLibrary.js
      var STATUSES = [["", "\u5168\u90E8"], ["draft", "\u8349\u7A3F"], ["approved", "\u5DF2\u786E\u8BA4"]];
      function AssetLibrary(props) {
        const S = props.S;
        const Thumb = props.Thumb;
        const api = props.api;
        const [open, setOpen] = React.useState(false);
        const [status, setStatus] = React.useState("");
        const [assetType, setAssetType] = React.useState("");
        const [query, setQuery] = React.useState("");
        const [tag, setTag] = React.useState("");
        const [source, setSource] = React.useState("");
        const [unused, setUnused] = React.useState(false);
        const [unnamed, setUnnamed] = React.useState(false);
        const [assets, setAssets] = React.useState([]);
        const [counts, setCounts] = React.useState({ all: 0, draft: 0, approved: 0, deprecated: 0 });
        const [facets, setFacets] = React.useState({ tags: [], sources: [] });
        const [busy, setBusy] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const [selectedAssetId, setSelectedAssetId] = React.useState("");
        const [zoom, setZoom] = React.useState(null);
        const [pickOpen, setPickOpen] = React.useState(false);
        const [audioPickOpen, setAudioPickOpen] = React.useState(false);
        const load = async (silent = false) => {
          if (!api || !props.session) return;
          if (!silent) setBusy(true);
          try {
            const body = await api.post("assets", {
              session: props.session,
              status,
              assetType,
              query,
              tag,
              source,
              unused,
              unnamed
            });
            if (body && body.error) throw new Error(body.error);
            setAssets(Array.isArray(body.assets) ? body.assets : []);
            setCounts(body && body.counts ? body.counts : { all: 0, draft: 0, approved: 0, deprecated: 0 });
            setFacets(body && body.facets ? body.facets : { tags: [], sources: [] });
          } catch (failure) {
            if (!silent) setMsg(String(failure && failure.message || failure));
          } finally {
            if (!silent) setBusy(false);
          }
        };
        React.useEffect(() => {
          if (open) void load();
        }, [open, status, assetType, query, tag, source, unused, unnamed]);
        React.useEffect(() => {
          if (!open) return void 0;
          const timer = setInterval(() => {
            try {
              if (document.visibilityState !== "visible") return;
            } catch (error) {
            }
            void load(true);
          }, 3e3);
          return () => clearInterval(timer);
        }, [open, status, assetType, query, tag, source, unused, unnamed, props.session]);
        const openLibrary = () => {
          setMsg("");
          if (status === "deprecated") setStatus("");
          setOpen(true);
        };
        const closeLibrary = () => {
          setOpen(false);
          setMsg("");
          if (status === "deprecated") setStatus("");
        };
        const pickStatus = (next) => {
          setStatus(next);
          setMsg("");
        };
        const addToInput = async (asset) => {
          if (!props.taskId) return;
          setBusy(true);
          try {
            const body = await api.post("input", { session: props.session, taskId: props.taskId, action: "add", assetId: asset.id, version: asset.currentVersion, role: asset.role || "ref", name: asset.alias || asset.name || "" });
            if (body && body.error) throw new Error(body.error);
            setMsg(body.created ? "\u5DF2\u52A0\u5165\u8F93\u5165\u6C60\uFF1A" + asset.id + "@v" + asset.currentVersion : "\u8F93\u5165\u6C60\u5DF2\u6709\u540C\u6587\u4EF6\uFF0C\u590D\u7528 " + body.input.id);
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const restoreFromTrash = async (asset) => {
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("asset", { session: props.session, action: "update", assetId: asset.id, status: "draft" });
            if (body && body.error) throw new Error(body.error);
            setMsg("\u5DF2\u6062\u590D\u4E3A\u8349\u7A3F\uFF1A" + asset.id + "\uFF08\u53EF\u5728\u8D44\u4EA7\u5E93\u91CD\u65B0\u786E\u8BA4\uFF09");
            await load();
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const importExternal = async (abs) => {
          setPickOpen(false);
          if (!abs) return;
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("asset", { session: props.session, action: "import", path: abs });
            if (body && body.error) throw new Error(body.error);
            setMsg(body.created ? "\u5DF2\u5BFC\u5165\u8D44\u4EA7 " + body.asset.id + " \xB7 " + String(body.asset.alias || body.asset.name || "") : "\u540C\u5185\u5BB9\u5DF2\u662F\u8D44\u4EA7 " + body.asset.id + "\uFF0C\u590D\u7528");
            await load();
            if (body && body.asset && body.asset.id) setSelectedAssetId(body.asset.id);
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const importSprite = async () => {
          if (getDirectoryPicker() === null) {
            setMsg("\u5F53\u524D\u73AF\u5883\u6CA1\u6709\u539F\u751F\u76EE\u5F55\u9009\u62E9\u5668\uFF1B\u53EF\u8BA9\u667A\u80FD\u4F53\u8C03\u7528 asset_import_sprite \u5BFC\u5165\u89C4\u8303\u7CBE\u7075\u5305");
            return;
          }
          try {
            const dir = await getDirectoryPicker()();
            if (!dir) return;
            setBusy(true);
            setMsg("");
            const body = await api.post("asset", { session: props.session, action: "importsprite", path: dir });
            if (body && body.error) throw new Error(body.error);
            setMsg(body.created ? "\u5DF2\u5BFC\u5165\u7CBE\u7075 " + body.asset.id + " \xB7 " + String(body.asset.alias || "") : body.versionCreated ? "\u5DF2\u8FFD\u52A0\u7CBE\u7075\u7248\u672C " + body.asset.id + " \xB7 v" + String(body.version.version) : "\u540C\u5185\u5BB9\u5DF2\u662F\u7CBE\u7075 " + body.asset.id + "\uFF0C\u590D\u7528");
            await load();
            if (body && body.asset && body.asset.id) setSelectedAssetId(body.asset.id);
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        const trashActive = status === "deprecated";
        const statusCount = (id) => id === "" ? counts.all : id === "draft" ? counts.draft : counts.approved;
        const statusButtons = STATUSES.map(([id, label]) => h(Btn, {
          key: id || "all",
          variant: "mini",
          selected: status === id,
          "data-probe": "asset-status-" + (id || "all"),
          onClick: () => pickStatus(id)
        }, label + " (" + String(statusCount(id) || 0) + ")"));
        const tagOptions = [{ value: "", label: "\u5168\u90E8\u6807\u7B7E" }].concat((facets.tags || []).map((item) => ({ value: item, label: item })));
        const sourceOptions = [{ value: "", label: "\u5168\u90E8\u6765\u6E90\u4EFB\u52A1" }].concat((facets.sources || []).map((item) => ({ value: item, label: item })));
        return h("span", { key: "asset-library" }, [
          h(Btn, { key: "open", variant: "mini", "data-probe": "asset-library", onClick: openLibrary }, "\u8D44\u4EA7\u5E93"),
          h(Modal, {
            key: "library",
            S,
            open,
            size: "wide",
            title: trashActive ? "\u8D44\u4EA7\u5E93 \xB7 \u56DE\u6536\u7AD9" : "\u8D44\u4EA7\u5E93 \xB7 \u5DE5\u4F5C\u533A",
            onClose: closeLibrary
          }, [
            trashActive ? h("div", { key: "trash-head", "data-probe": "asset-trash-head", style: { display: "flex", alignItems: "center", gap: 6, marginBottom: S.space8, flexWrap: "wrap" } }, [
              h("span", { key: "t", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u56DE\u6536\u7AD9 \xB7 \u5DF2\u5F03\u7528\u8D44\u4EA7"),
              h("span", { key: "n", style: S.hint }, String(assets.length) + " \u4E2A"),
              h("span", { key: "sp", style: { flex: "1 1 auto" } }),
              h(Btn, { key: "refresh", variant: "mini", disabled: busy, "data-probe": "asset-library-refresh", onClick: () => {
                setMsg("");
                void load();
              } }, busy ? "\u5237\u65B0\u4E2D\u2026" : "\u5237\u65B0"),
              h(Btn, { key: "back", variant: "mini", "data-probe": "asset-trash-back", onClick: () => {
                setStatus("");
                setMsg("");
              } }, "\u2190 \u8FD4\u56DE\u8D44\u4EA7\u5E93")
            ]) : h("div", { key: "status", style: { display: "flex", alignItems: "center", gap: 6, marginBottom: S.space8, flexWrap: "wrap" } }, [
              ...statusButtons,
              h("span", { key: "sp", style: { flex: "1 1 auto" } }),
              h("span", { key: "n", style: S.hint }, String(assets.length) + " \u4E2A\u8D44\u4EA7"),
              h(Btn, { key: "refresh", variant: "mini", disabled: busy, "data-probe": "asset-library-refresh", onClick: () => {
                setMsg("");
                void load();
              } }, busy ? "\u5237\u65B0\u4E2D\u2026" : "\u5237\u65B0"),
              h(Btn, { key: "trash", variant: "mini", "data-probe": "asset-trash", onClick: () => {
                setStatus("deprecated");
                setMsg("");
              } }, "\u56DE\u6536\u7AD9 (" + String(counts.deprecated || 0) + ")"),
              h(Btn, { key: "import", variant: "mini", "data-probe": "asset-import", disabled: busy, onClick: () => {
                setMsg("");
                setPickOpen(true);
              } }, "\u5BFC\u5165\u8D44\u4EA7"),
              h(Btn, { key: "import-audio", variant: "mini", "data-probe": "asset-import-audio", disabled: busy, onClick: () => {
                setMsg("");
                setAudioPickOpen(true);
              } }, "\u5BFC\u5165\u97F3\u9891"),
              h(Btn, { key: "import-sprite", variant: "mini", disabled: busy, onClick: () => {
                void importSprite();
              } }, "\u5BFC\u5165\u7CBE\u7075")
            ]),
            h("div", { key: "filters", style: { display: "flex", alignItems: "center", gap: 6, marginBottom: S.space8, flexWrap: "wrap" } }, [
              h(Btn, { key: "type-all", variant: "mini", selected: assetType === "", onClick: () => setAssetType("") }, "\u5168\u90E8\u7C7B\u578B"),
              h(Btn, { key: "type-image", variant: "mini", selected: assetType === "image", onClick: () => setAssetType("image") }, "\u56FE\u7247"),
              h(Btn, { key: "type-sprite", variant: "mini", selected: assetType === "sprite", onClick: () => setAssetType("sprite") }, "\u7CBE\u7075"),
              h(Btn, { key: "type-audio", variant: "mini", selected: assetType === "audio", onClick: () => setAssetType("audio") }, "\u97F3\u9891"),
              h(Btn, { key: "type-video", variant: "mini", selected: assetType === "video", onClick: () => setAssetType("video") }, "\u89C6\u9891"),
              h("div", { key: "q", style: { flex: "1 1 180px", minWidth: 160 } }, h(Field, {
                S,
                value: query,
                placeholder: "\u641C\u7D22 id / alias / \u6807\u7B7E",
                onChange: (event) => setQuery(event.target.value),
                style: { width: "100%" }
              })),
              h("div", { key: "tag", style: { flex: "0 1 130px", minWidth: 110 } }, h(Select, {
                S,
                options: tagOptions,
                value: tag,
                onChange: (value) => setTag(String(value || ""))
              })),
              h("div", { key: "source", style: { flex: "0 1 140px", minWidth: 120 } }, h(Select, {
                S,
                options: sourceOptions,
                value: source,
                onChange: (value) => setSource(String(value || ""))
              })),
              h(Btn, { key: "unused", variant: "mini", selected: unused, onClick: () => setUnused(!unused) }, "\u672A\u4F7F\u7528"),
              h(Btn, { key: "unnamed", variant: "mini", selected: unnamed, onClick: () => setUnnamed(!unnamed) }, "\u672A\u547D\u540D")
            ]),
            h("div", { key: "list", style: { maxHeight: 430, overflow: "auto", marginTop: S.space4 } }, assets.length === 0 ? h("div", { style: { ...S.hint, padding: "16px 0" } }, busy ? "\u8BFB\u53D6\u4E2D\u2026" : trashActive ? "\u56DE\u6536\u7AD9\u662F\u7A7A\u7684" : "\u6CA1\u6709\u5339\u914D\u7684\u8D44\u4EA7") : assets.map((asset) => h("div", {
              key: asset.id,
              style: { display: "flex", gap: S.space12, alignItems: "center", padding: "10px 0", borderTop: S.borderWidth + " solid " + S.line }
            }, [
              asset.assetType === "audio" || asset.assetType === "video" ? h("div", { key: "t", style: { width: 48, height: 48, flex: "0 0 48px", display: "grid", placeItems: "center", borderRadius: S.radiusXs, background: S.card, border: S.borderWidth + " solid " + S.line2, color: S.accent, fontSize: 22 } }, asset.assetType === "video" ? "\u25B6" : "\u266A") : h(Thumb, { key: "t", abs: asset.abs, S, version: asset.sha256 || String(asset.currentVersion || ""), style: { width: 48, height: 48, flex: "0 0 48px", objectFit: "contain", borderRadius: S.radiusXs, background: S.checkerSmall }, onZoom: (url, abs) => setZoom({ src: url, abs: abs || "", version: asset.sha256 || String(asset.currentVersion || ""), title: asset.id + (asset.alias ? " \xB7 " + asset.alias : "") }) }),
              h("div", { key: "m", style: { flex: "1 1 auto", minWidth: 0 } }, [
                h("div", { key: "n", style: { display: "flex", alignItems: "center", gap: S.space8, fontSize: S.fontSm, color: S.text } }, [
                  h("span", { key: "id", style: { fontFamily: S.fontCode, fontWeight: S.weightMedium } }, asset.id),
                  h(StatusBadge, { key: "st", S, status: asset.status }),
                  asset.alias ? h("span", { key: "al", style: { color: S.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, asset.alias) : null
                ]),
                h("div", { key: "d", style: S.hint }, sourceText(asset) + " \xB7 \u88AB " + String(asset.usedByCount || 0) + " \u4E2A\u8F93\u5165\u6C60\u5F15\u7528 \xB7 " + (asset.assetType === "sprite" ? "\u7CBE\u7075 \xB7 " + String(asset.w || "?") + "\xD7" + String(asset.h || "?") + " \xB7 " + String(asset.frameCount || 0) + " \u5E27 \xB7 " + String(asset.fps || "?") + " fps \xB7 " + (asset.loop ? "\u5FAA\u73AF" : "\u5355\u6B21") : asset.assetType === "audio" ? "\u97F3\u9891 \xB7 " + audioFactsText(asset) : asset.assetType === "video" ? "\u89C6\u9891 \xB7 " + (Number(asset.durationMs || 0) / 1e3).toFixed(2) + "s \xB7 " + String(asset.fps || "?") + "fps \xB7 " + String(asset.codec || "") + (asset.hasAudio ? " \xB7 \u6709\u539F\u58F0" : " \xB7 \u65E0\u97F3\u8F68") : String(asset.w || "?") + "\xD7" + String(asset.h || "?"))),
                h("div", { key: "t", style: S.hint }, asset.tags && asset.tags.length ? asset.tags.join(" \xB7 ") : asset.alias || asset.name ? "\u65E0\u6807\u7B7E" : "\u672A\u547D\u540D \xB7 \u65E0\u6807\u7B7E")
              ]),
              h(Btn, { key: "detail", variant: "mini", "data-probe": "asset-detail", onClick: () => setSelectedAssetId(asset.id) }, "\u67E5\u770B"),
              trashActive ? h(Btn, { key: "restore", variant: "mini", disabled: busy, "data-probe": "asset-trash-restore", onClick: () => {
                void restoreFromTrash(asset);
              } }, "\u6062\u590D\u4E3A\u8349\u7A3F") : props.taskId && asset.status !== "deprecated" && asset.assetType !== "audio" && asset.assetType !== "video" ? h(Btn, { key: "add", variant: "mini", disabled: busy, onClick: () => {
                void addToInput(asset);
              } }, "\u52A0\u5165\u8F93\u5165\u6C60") : null
            ]))),
            !props.taskId && !trashActive ? h("div", { key: "hint", style: { ...S.hint, marginTop: S.space8 } }, "\u6253\u5F00\u4EFB\u52A1\u540E\uFF0C\u53EF\u4ECE\u5C42\u6808\u6216\u8D44\u4EA7\u5E93\u628A\u8D44\u4EA7\u52A0\u5165\u8BE5\u4EFB\u52A1\u8F93\u5165\u6C60\u3002") : null,
            msg !== "" ? h("div", { key: "msg", style: { ...S.warnLine, marginTop: S.space8 } }, msg) : null
          ]),
          selectedAssetId ? h(AssetDetail, {
            key: "asset-detail",
            S,
            Thumb,
            api,
            session: props.session,
            assetId: selectedAssetId,
            onClose: () => setSelectedAssetId(""),
            onOpenTask: (taskId) => {
              setSelectedAssetId("");
              setOpen(false);
              if (props.onOpenTask) props.onOpenTask(taskId);
            },
            onRequestSpriteTask: (asset) => {
              setSelectedAssetId("");
              setOpen(false);
              if (props.onNewSpriteTask) props.onNewSpriteTask(asset);
            },
            onChanged: load,
            onZoom: (url, abs) => {
              const row = assets.find((item) => item.id === selectedAssetId);
              setZoom({ src: url, abs: abs || "", version: row && row.sha256 ? row.sha256 : "", title: row ? row.id + (row.alias ? " \xB7 " + row.alias : "") : selectedAssetId });
            }
          }) : null,
          zoom ? h(Lightbox, { key: "asset-lightbox", S, api, open: true, src: zoom.src, abs: zoom.abs, version: zoom.version, title: zoom.title, onClose: () => setZoom(null) }) : null,
          pickOpen ? h(ResourcePicker, { key: "asset-import-picker", S, api, session: props.session, open: true, title: "\u5BFC\u5165\u8D44\u4EA7", hint: "\u9009\u62E9\u4E00\u5F20\u56FE\u7247\u5BFC\u5165\u8D44\u4EA7\u6C60\uFF1B\u9ED8\u8BA4\u8349\u7A3F\uFF0C\u6309 sha \u53BB\u91CD\u3002", confirmLabel: "\u5BFC\u5165", onClose: () => setPickOpen(false), onPick: (abs) => {
            void importExternal(abs);
          } }) : null,
          audioPickOpen ? h(ResourcePicker, { key: "asset-import-audio-picker", S, api, session: props.session, open: true, kind: "audio", title: "\u5BFC\u5165\u97F3\u9891", hint: "\u9009\u62E9\u97F3\u9891\u6587\u4EF6\u5BFC\u5165\u8D44\u4EA7\u6C60\uFF08wav/mp3/m4a/aac/ogg/flac/webm\uFF09\uFF1B\u9ED8\u8BA4\u8349\u7A3F\uFF0C\u6309 sha \u53BB\u91CD\u3002", confirmLabel: "\u5BFC\u5165", onClose: () => setAudioPickOpen(false), onPick: (abs) => {
            setAudioPickOpen(false);
            void importExternal(abs);
          } }) : null
        ]);
      }

      // client/src/views/TaskStackSection.js
      function TaskStackSection(props) {
        const { S, keeps, layers, hiddenKeys, layerAbs, layerMeta, imgBust, stackBg, api, session, taskId, Thumb, EyeIcon } = props;
        const stackFilter = props.stackFilter;
        const stackSelect = props.stackSelect;
        const stackPicked = props.stackPicked;
        const roundMeta = /* @__PURE__ */ new Map();
        for (const round of layers.results || []) roundMeta.set(round.id, { kind: round.kind || "layers", op: round.op || "" });
        const allDisplayRows = keeps.map((item, order) => ({ item, order })).reverse();
        const displayRows = stackFilter === "all" ? allDisplayRows : allDisplayRows.filter(({ item }) => {
          const meta = roundMeta.get(item.resultId) || {};
          return stackFilter === "derive" ? meta.kind === "derive" : meta.kind !== "derive";
        });
        const stackRows = h(LayerStackRows, {
          S,
          keeps,
          displayRows,
          hiddenKeys,
          layerAbs,
          layerMeta,
          version: imgBust,
          bg: stackBg,
          api,
          session,
          taskId,
          onMessage: props.setMessage,
          Thumb,
          EyeIcon,
          filter: stackFilter,
          stackSelect,
          stackPicked,
          onTogglePick: (key) => props.setStackPicked(stackPicked.includes(key) ? stackPicked.filter((item) => item !== key) : stackPicked.concat([key])),
          onToggleHidden: (key, nextOn) => props.setHiddenKeys(nextOn ? hiddenKeys.filter((item) => item !== key) : hiddenKeys.concat([key])),
          onMove: (from, to) => props.moveKeep(from, to),
          onRename: (item, name) => props.commitKeepMeta(item.resultId, item.index, name),
          onRemove: (item) => props.toggleKeep(item.resultId, item.index, false),
          onPosition: (item) => {
            props.setPositionTarget({ resultId: item.resultId, index: item.index });
            props.setPositionOpen(true);
          },
          onCopyHandoff: (item) => props.copyHandoff(item.resultId + "#" + item.index, item.name || (layerMeta.get(item.resultId + "#" + item.index) || {}).name || "")
        });
        const preview = h(StackPreview, {
          S,
          keeps,
          hiddenKeys,
          layerAbs,
          bg: stackBg,
          canvas: props.canvas || { w: 512, h: 512 },
          version: imgBust,
          Thumb,
          api,
          onZoom: (src, title, caption) => props.setZoom({ src, title, caption }),
          onError: (message) => props.setMessage(message)
        });
        return h("div", {
          key: "stack",
          style: {
            ...props.listCardStyle(S, true),
            background: S.float,
            border: S.borderWidth + " solid " + S.line2,
            borderLeft: S.railW + " solid " + S.keepAccent,
            marginBottom: 8
          }
        }, [
          h(StackToolbar, {
            key: "h",
            S,
            title: "\u5C42\u6808 \xB7 keeps \xB7 " + keeps.length + " \u5C42 \xB7 \u6765\u81EA " + new Set(keeps.map((item) => item.resultId)).size + " \u8F6E",
            assetLibrary: h(AssetLibrary, { key: "asset-library", S, api, session, taskId, Thumb, onOpenTask: props.onOpenTask }),
            filter: stackFilter,
            onFilter: props.setStackFilter,
            deriveCount: allDisplayRows.filter(({ item }) => (roundMeta.get(item.resultId) || {}).kind === "derive").length,
            sourceCount: allDisplayRows.filter(({ item }) => (roundMeta.get(item.resultId) || {}).kind !== "derive").length,
            auditBusy: props.auditBusy,
            onAudit: () => {
              void props.runAudit();
            },
            onPosition: () => {
              props.setPositionTarget(null);
              props.setPositionOpen(true);
            },
            bg: stackBg,
            onToggleBg: props.onToggleBg,
            selectMode: stackSelect,
            onToggleSelect: () => {
              props.setStackSelect(!stackSelect);
              props.setStackPicked([]);
            },
            hiddenCount: hiddenKeys.length,
            onClearHidden: () => props.setHiddenKeys([])
          }),
          h("div", { key: "b", style: { display: "flex", gap: 10, alignItems: "flex-start" } }, [
            preview,
            h("div", { key: "rows", style: { flex: "1 1 auto", minWidth: 0 } }, stackFilter !== "all" && displayRows.length === 0 ? [h("div", { key: "empty", style: S.hint }, stackFilter === "derive" ? "\u6CA1\u6709\u6D3E\u751F\u5C42\uFF08merge / clean \u7684\u4EA7\u7269\u8FD8\u6CA1\u4FDD\u7559\uFF09" : "\u6CA1\u6709\u62C6\u5C42\u6765\u6E90\u7684\u5C42")] : stackFilter !== "all" ? [h("div", { key: "stack-filtered-hint", style: { ...S.hint, marginBottom: 4 } }, "\u8FC7\u6EE4\u4E2D\uFF1A\u53EA\u5F71\u54CD\u663E\u793A\uFF1B\u62D6\u52A8\u6392\u5E8F\u8BF7\u5207\u56DE\u300C\u5168\u90E8\u300D\uFF08\u5DE6\u53F3\u6309\u94AE\u4ECD\u6309\u771F\u5B9E\u987A\u5E8F\u8C03\u6574\uFF09"), stackRows] : stackRows)
          ]),
          stackSelect && stackPicked.length >= 2 ? h("div", { key: "mergebar", style: { ...S.actions, marginTop: 6 } }, [
            h("span", { key: "l", style: S.hint }, "\u5DF2\u9009 " + stackPicked.length + " \u5C42\uFF08\u6309\u5C42\u6808\u987A\u5E8F\u5408\u5E76\uFF09"),
            h(Btn, {
              key: "merge",
              variant: "primary",
              "data-probe": "stack-merge",
              onClick: () => {
                void props.mergePicked();
              }
            }, "\u5408\u5E76\u9009\u4E2D " + stackPicked.length + " \u5C42")
          ]) : null,
          h(
            "div",
            { key: "tip", style: { ...S.hint, marginTop: 4 } },
            "\u6309\u4F4F\u62D6\u52A8\u8C03\u6574\u53E0\u653E\uFF1B\u773C\u775B\u53EA\u5F71\u54CD\u8FD9\u91CC\u7684\u9884\u89C8\uFF0C\u4E0D\u6539\u5BFC\u51FA\uFF0C\u300C\u79FB\u51FA\u300D\u624D\u6539\u4FDD\u7559\u6E05\u5355"
          )
        ]);
      }

      // client/src/views/ExportDirControl.js
      function dirStoreKey(workspaceDir) {
        return "asset-studio:publish-dir:" + String(workspaceDir || "").toLowerCase();
      }
      function readSavedDir(workspaceDir) {
        try {
          return localStorage.getItem(dirStoreKey(workspaceDir)) || "";
        } catch (error) {
          return "";
        }
      }
      function saveDir(workspaceDir, dir) {
        try {
          localStorage.setItem(dirStoreKey(workspaceDir), dir);
        } catch (error) {
        }
      }
      function folderBasename(dir) {
        return String(dir || "").split(/[\\/]/).filter(Boolean).pop() || String(dir || "");
      }
      function ExportDirControl(props) {
        const S = props.S;
        const api = props.api;
        const session = props.session;
        const taskId = props.taskId;
        const workspaceDir = props.workspaceDir || "";
        const exportId = String(props.exportId || "");
        const canExport = props.exportCurrent === true && exportId !== "";
        const [open, setOpen] = React.useState(false);
        const [parentDir, setParentDir] = React.useState("");
        const [folderName, setFolderName] = React.useState("");
        const [busy, setBusy] = React.useState(false);
        const [message, setMessage] = React.useState("");
        const [tone, setTone] = React.useState("info");
        const [result, setResult] = React.useState(null);
        const defaultName = taskId + "-" + (exportId || "latest");
        const openDialog = () => {
          setParentDir(readSavedDir(workspaceDir));
          setFolderName(defaultName);
          setMessage("");
          setTone("info");
          setResult(null);
          setOpen(true);
        };
        const openFolder = (dir) => {
          void api.post("osopen", { path: dir, mode: "folder" });
        };
        const submit = async () => {
          if (parentDir.trim() === "") {
            setTone("danger");
            setMessage("\u5148\u586B\u7236\u76EE\u5F55");
            return;
          }
          setBusy(true);
          setMessage("");
          setTone("info");
          setResult(null);
          try {
            const body = await api.post("exportdir", {
              session,
              taskId,
              parentDir: parentDir.trim(),
              name: folderName.trim(),
              exportId
            });
            if (body && body.error) throw new Error(body.error);
            saveDir(workspaceDir, parentDir.trim());
            setTone("ok");
            setResult(body);
            setMessage("\u5DF2\u5BFC\u51FA\u5230\u76EE\u5F55\uFF1A" + body.dir + "\uFF08" + body.fileCount + " \u4E2A\u6587\u4EF6\uFF09");
            if (props.onDone) await props.onDone();
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        return [
          h(Btn, {
            key: "open",
            variant: "mini",
            disabled: !canExport || busy,
            "data-probe": "exportdir-open",
            title: canExport ? "\u628A\u8FD9\u6B21\u5BFC\u51FA\u6309\u539F\u6587\u4EF6\u6563\u5199\u5230\u4E00\u4E2A\u65B0\u5EFA\u5B50\u76EE\u5F55\uFF08\u4E0D\u6253\u5305 zip\uFF09" : "\u5148\u786E\u8BA4\u5E76\u5BFC\u51FA\u5F53\u524D\u7248\u672C\uFF0C\u624D\u80FD\u5BFC\u51FA\u5230\u76EE\u5F55",
            onClick: openDialog
          }, "\u5BFC\u51FA\u5230\u76EE\u5F55\u2026"),
          h(Modal, {
            key: "dialog",
            S,
            open,
            size: "standard",
            title: "\u5BFC\u51FA\u5230\u76EE\u5F55",
            onClose: () => {
              if (!busy) setOpen(false);
            },
            footer: [
              h("span", { key: "s", style: { ...S.hint, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: tone === "danger" ? S.danger : tone === "ok" ? S.ok : S.muted } }, message || "\u4F1A\u5728\u7236\u76EE\u5F55\u4E0B\u65B0\u5EFA\u5B50\u6587\u4EF6\u5939\uFF0C\u6587\u4EF6\u6309\u539F\u76F8\u5BF9\u8DEF\u5F84\u5199\u5165"),
              h(Btn, { key: "ok", variant: "primary", disabled: busy || parentDir.trim() === "", "data-probe": "exportdir-submit", onClick: () => {
                void submit();
              } }, busy ? "\u5BFC\u51FA\u4E2D\u2026" : "\u5BFC\u51FA")
            ]
          }, [
            h("div", { key: "form", style: { display: "flex", flexDirection: "column", gap: 6 } }, [
              h("span", { key: "l", style: S.hint }, "\u7236\u76EE\u5F55\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u4F1A\u8BB0\u4F4F\u4E0A\u6B21\u586B\u5199\uFF09"),
              h(Field, { key: "f", value: parentDir, placeholder: "\u76EE\u6807\u7236\u76EE\u5F55\u7684\u7EDD\u5BF9\u8DEF\u5F84", onChange: (event) => setParentDir(event.target.value) }),
              h("span", { key: "l2", style: S.hint }, "\u65B0\u5EFA\u5B50\u6587\u4EF6\u5939\u540D\uFF08\u9ED8\u8BA4\u4EFB\u52A1-\u5BFC\u51FA\u53F7\uFF1B\u540C\u540D\u4F1A\u81EA\u52A8\u52A0 -2\uFF09"),
              h(Field, { key: "f2", value: folderName, placeholder: defaultName, onChange: (event) => setFolderName(event.target.value) }),
              h("span", { key: "h", style: S.hint }, "\u5199\u5165 " + exportId + " \u7684\u5168\u90E8\u5BFC\u51FA\u6587\u4EF6 + deliver.json \u56DE\u6267\uFF1B\u540C\u540D\u76EE\u5F55\u5B58\u5728\u65F6\u81EA\u52A8\u8FFD\u52A0\u5E8F\u53F7\uFF0C\u4E0D\u8986\u76D6\u5DF2\u6709\u6587\u4EF6\u3002")
            ]),
            result ? h("div", { key: "result", style: { ...S.hint, marginTop: 8, wordBreak: "break-all" } }, [
              h("div", { key: "p" }, "\u76EE\u5F55\uFF1A" + result.dir),
              h("div", { key: "h" }, "\u6587\u4EF6\uFF1A" + result.fileCount + " \u4E2A \xB7 " + Math.round(Number(result.bytes || 0) / 1024) + " KB \xB7 \u542B deliver.json \u56DE\u6267"),
              h("div", { key: "a", style: S.actions }, [
                h(Btn, { key: "o", variant: "mini", onClick: () => openFolder(result.dir) }, "\u6253\u5F00\u6587\u4EF6\u5939")
              ])
            ]) : null
          ])
        ];
      }
      function ExportDirHistory(props) {
        const S = props.S;
        const api = props.api;
        const records = Array.isArray(props.records) ? props.records : [];
        if (records.length === 0) return null;
        const openFolder = (dir) => {
          void api.post("osopen", { path: dir, mode: "folder" });
        };
        return h("div", { key: "export-dir-history", "data-probe": "export-dir-history", style: { display: "flex", flexDirection: "column", gap: 4 } }, [
          h("div", { key: "title", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u5BFC\u51FA\u5230\u76EE\u5F55\u5386\u53F2\uFF08" + records.length + "\uFF09"),
          ...records.slice().reverse().map((item) => h("div", {
            key: item.id || item.dir,
            style: { display: "flex", alignItems: "center", gap: 8, fontSize: S.fontXs, borderTop: S.borderWidth + " solid " + S.line, paddingTop: 3 }
          }, [
            h("span", { key: "id", style: { fontFamily: S.fontCode, color: S.muted } }, String(item.id || "")),
            h("span", { key: "dir", title: item.dir, style: { flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, folderBasename(item.dir)),
            h("span", { key: "n", style: S.hint }, String(item.fileCount == null ? "?" : item.fileCount) + " \u4E2A\u6587\u4EF6"),
            h("span", { key: "t", style: S.hint }, fmtTime(item.at)),
            h(Btn, { key: "open", variant: "mini", onClick: () => openFolder(item.dir) }, "\u6587\u4EF6\u5939")
          ]))
        ]);
      }

      // client/src/views/SpriteTaskView.js
      function frameImage(api, frame, index) {
        if (!frame || !frame.abs || frame.exists === false) return "";
        return api.image(frame.abs, frame.actualSha256 || frame.sha256 || String(index));
      }
      function historySourceLabel(item) {
        const source = item && item.source ? item.source : {};
        if (source.kind === "sprite-frame-edit") {
          const by = source.by === "user" ? "\u7528\u6237" : String(source.by || "");
          return "\u6539\u5E27 \xB7 \u6765\u81EA sprite v" + String(source.baseVersion || "?") + (by ? " \xB7 " + by : "");
        }
        if (source.kind === "sprite-frame-restore") {
          return "\u6062\u590D\u5386\u53F2\u5E27 \xB7 R" + String(source.restoredFromRevision || "?") + "\uFF08\u6765\u81EA sprite v" + String(source.restoredFromSpriteVersion || "?") + "\uFF09";
        }
        if (!source.kind || source.kind === "sprite-import") return item && item.revision === 1 ? "\u521D\u7248 \xB7 \u521D\u59CB\u5BFC\u5165" : "\u5BFC\u5165";
        return "\u7248\u672C\u53D8\u5316 \xB7 " + String(source.kind);
      }
      function loadImageElement(src) {
        return new Promise((resolve, reject) => {
          if (!src) {
            reject(new Error("\u56FE\u50CF\u5730\u5740\u4E3A\u7A7A"));
            return;
          }
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error("\u5BF9\u6BD4\u56FE\u50CF\u8F7D\u5165\u5931\u8D25"));
          image.src = src;
        });
      }
      async function compareFrameImages(historySrc, currentSrc) {
        const [historyImage, currentImage] = await Promise.all([loadImageElement(historySrc), loadImageElement(currentSrc)]);
        const width = Math.max(historyImage.naturalWidth || 0, currentImage.naturalWidth || 0);
        const height = Math.max(historyImage.naturalHeight || 0, currentImage.naturalHeight || 0);
        if (!width || !height) throw new Error("\u5BF9\u6BD4\u56FE\u50CF\u6CA1\u6709\u6709\u6548\u5C3A\u5BF8");
        const sample = (image) => {
          const canvas2 = document.createElement("canvas");
          canvas2.width = width;
          canvas2.height = height;
          const context = canvas2.getContext("2d");
          context.drawImage(image, 0, 0, width, height);
          return context.getImageData(0, 0, width, height);
        };
        const oldPixels = sample(historyImage);
        const newPixels = sample(currentImage);
        const out = new ImageData(width, height);
        let changed = 0;
        for (let i = 0; i < oldPixels.data.length; i += 4) {
          const oldAlpha = oldPixels.data[i + 3];
          const newAlpha = newPixels.data[i + 3];
          const differs = oldAlpha !== newAlpha || oldAlpha !== 0 && (oldPixels.data[i] !== newPixels.data[i] || oldPixels.data[i + 1] !== newPixels.data[i + 1] || oldPixels.data[i + 2] !== newPixels.data[i + 2]);
          if (differs) {
            changed += 1;
            out.data[i] = 235;
            out.data[i + 1] = 64;
            out.data[i + 2] = 80;
            out.data[i + 3] = 255;
          } else if (newAlpha !== 0) {
            out.data[i] = newPixels.data[i];
            out.data[i + 1] = newPixels.data[i + 1];
            out.data[i + 2] = newPixels.data[i + 2];
            out.data[i + 3] = Math.max(18, Math.round(newAlpha * 0.18));
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").putImageData(out, 0, 0);
        return { width, height, changed, total: width * height, url: canvas.toDataURL("image/png") };
      }
      function SpriteTaskView(props) {
        const S = props.S;
        const api = props.api;
        const session = props.session;
        const taskId = props.taskId;
        const detail = props.detail;
        const sprite = detail.spriteTask || {};
        const frames = Array.isArray(sprite.frames) ? sprite.frames : [];
        const fps = Number(sprite.fps) > 0 ? Number(sprite.fps) : 12;
        const assetLoop = sprite.loop !== false;
        const framesKey = frames.map((frame2) => String(frame2.sha256 || frame2.abs || "")).join("|");
        const [at, setAt] = React.useState(0);
        const [playing, setPlaying] = React.useState(true);
        const [seen, setSeen] = React.useState([]);
        const [onion, setOnion] = React.useState(true);
        const [onionOpacity, setOnionOpacity] = React.useState("0.35");
        const [capability, setCapability] = React.useState("");
        const [previewMode, setPreviewMode] = React.useState("contract");
        const [previewSpeed, setPreviewSpeed] = React.useState("1");
        const [zoomIndex, setZoomIndex] = React.useState(-1);
        const [stageHovered, setStageHovered] = React.useState(false);
        const [historyPick, setHistoryPick] = React.useState(null);
        const [compareMode, setCompareMode] = React.useState("single");
        const [compareOverlayOpacity, setCompareOverlayOpacity] = React.useState(50);
        const [diffState, setDiffState] = React.useState(null);
        const [busy, setBusy] = React.useState("");
        const [message, setMessage] = React.useState("");
        const [tone, setTone] = React.useState("info");
        const [openSections, setOpenSections] = React.useState({ layers: true });
        const playbackSpeed = Number(previewSpeed) > 0 ? Number(previewSpeed) : 1;
        const loop = previewMode === "loop" ? true : previewMode === "once" ? false : assetLoop;
        const previewDiffers = previewMode === "loop" ? !assetLoop : previewMode === "once" ? assetLoop : false;
        const safeAt = frames.length ? Math.min(Math.max(at, 0), frames.length - 1) : 0;
        const frame = frames[safeAt] || null;
        const previous = frames.length > 0 && (safeAt > 0 || loop) ? frames[(safeAt - 1 + frames.length) % frames.length] : null;
        const seenCount = seen.filter(Boolean).length;
        const spriteDecisions = (detail.decisions || []).filter((item) => item && (item.kind === "sprite" || item.deliverableKind === "sprite"));
        const confirmed = Boolean(detail.confirm && detail.confirm.confirmed);
        const decision = detail.confirm && detail.confirm.decision ? detail.confirm.decision : null;
        const stageOf = (id) => (detail.stages || []).find((stage2) => stage2.id === id) || { results: [] };
        const exports = stageOf("export").results || [];
        const delivers = stageOf("deliver").results || [];
        const { selectedExport, selectedExportId, setSelectedExportId, exportCurrent, deliveredCurrent, selectedDeliver } = useExportSelection(exports, confirmed, detail.confirm && detail.confirm.digest, delivers);
        const caps = (detail.capabilities || []).filter((entry) => entry.kind === "registered" && entry.capabilityKind === "sprite-export" && !entry.error);
        const activeCap = caps.some((entry) => entry.name === capability) ? capability : caps[0] ? caps[0].name : "";
        const spec = sprite.spec || { canvas: sprite.canvas || {}, fps: sprite.fps, frameCount: sprite.frameCount, loop: sprite.loop, anchor: sprite.anchor || {} };
        const specText = String(spec.canvas && spec.canvas.w || "?") + "\xD7" + String(spec.canvas && spec.canvas.h || "?") + " \xB7 " + String(spec.fps || "?") + " fps\uFF08\u53EA\u8BFB\uFF09 \xB7 " + String(spec.frameCount || frames.length) + " \u5E27 \xB7 " + (spec.loop ? "\u5FAA\u73AF" : "\u5355\u6B21") + " \xB7 \u951A\u70B9 (" + String(spec.anchor && spec.anchor.x || 0) + ", " + String(spec.anchor && spec.anchor.y || 0) + ")";
        const pendingEdits = Array.isArray(detail.spritePendingEdits) ? detail.spritePendingEdits : [];
        const pendingByFrame = new Map(pendingEdits.map((item) => [Number(item.frameIndex), item]));
        const currentPending = frame ? pendingByFrame.get(Number(frame.index)) || null : null;
        const pendingModified = pendingEdits.filter((item) => item.state === "modified");
        const pendingOpened = pendingEdits.filter((item) => item.state === "opened");
        const pendingMissing = pendingEdits.filter((item) => item.state === "missing");
        const historyByIndex = detail.spriteFrameHistory && typeof detail.spriteFrameHistory === "object" ? detail.spriteFrameHistory : {};
        const frameHistory = frame ? historyByIndex[String(frame.index)] || [] : [];
        const historyPickEntry = historyPick && frame ? frameHistory.find((item) => Number(item.revision) === Number(historyPick.revision)) || null : null;
        const historyActive = Boolean(historyPickEntry);
        const compareModeActive = Boolean(historyActive && compareMode !== "single");
        const historyViewFrame = historyActive ? { ...historyPickEntry, actualSha256: historyPickEntry.sha256, dirty: false } : null;
        const viewFrame = historyViewFrame || frame;
        const canInspect = !playing && !compareModeActive && Boolean(viewFrame) && viewFrame.exists !== false && Boolean(viewFrame.abs);
        const zoomBase = zoomIndex >= 0 ? frames[zoomIndex] || null : null;
        const zoomFrame = historyActive && zoomIndex === safeAt ? viewFrame : zoomBase;
        const zoomIsHistory = Boolean(historyActive && zoomIndex === safeAt);
        const compareHistoryRevision = historyPickEntry ? Number(historyPickEntry.revision) : 0;
        const compareCurrentSha = frame ? String(frame.actualSha256 || frame.sha256 || "") : "";
        React.useEffect(() => {
          setAt(0);
          setPlaying(true);
          setSeen(Array(frames.length).fill(false));
          setPreviewMode("contract");
          setPreviewSpeed("1");
          setZoomIndex(-1);
          setStageHovered(false);
          setHistoryPick(null);
          setCompareMode("single");
          setCompareOverlayOpacity(50);
          setDiffState(null);
        }, [taskId, sprite.version, framesKey]);
        React.useEffect(() => {
          if (frames.length === 0) return;
          setSeen((prev) => {
            const next = prev.length === frames.length ? prev.slice() : Array(frames.length).fill(false);
            if (next[safeAt]) return prev;
            next[safeAt] = true;
            return next;
          });
        }, [safeAt, frames.length, framesKey]);
        React.useEffect(() => {
          setHistoryPick(null);
        }, [safeAt]);
        React.useEffect(() => {
          if (!historyActive) setCompareMode("single");
        }, [historyActive]);
        React.useEffect(() => {
          if (!compareModeActive || compareMode !== "diff" || !historyPickEntry || !frame) {
            setDiffState(null);
            return void 0;
          }
          let live = true;
          const historySrc = frameImage(api, historyPickEntry, historyPickEntry.index);
          const currentSrc = frameImage(api, frame, safeAt);
          setDiffState({ loading: true });
          compareFrameImages(historySrc, currentSrc).then((result) => {
            if (live) setDiffState({ loading: false, ...result });
          }).catch((error) => {
            if (live) setDiffState({ loading: false, error: String(error && error.message || error) });
          });
          return () => {
            live = false;
          };
        }, [compareModeActive, compareMode, compareHistoryRevision, compareCurrentSha]);
        React.useEffect(() => {
          if (!playing || frames.length === 0) return void 0;
          const timer = setTimeout(() => {
            if (safeAt + 1 >= frames.length) {
              if (loop) setAt(0);
              else setPlaying(false);
            } else setAt(safeAt + 1);
          }, Math.max(16, 1e3 / (fps * playbackSpeed)));
          return () => clearTimeout(timer);
        }, [playing, safeAt, frames.length, fps, loop, playbackSpeed]);
        React.useEffect(() => {
          setMessage("");
          setBusy("");
          setOpenSections({ layers: true });
        }, [taskId]);
        const reload = async () => {
          if (props.reload) await props.reload();
          if (props.onChanged) props.onChanged();
        };
        const post = async (which, body, okMessage) => {
          setBusy(which);
          setMessage("");
          try {
            const response = await api.post(which === "confirm" ? "confirm" : which === "export" ? "export" : "deliver", {
              session,
              taskId,
              ...body
            });
            if (response && response.error) throw new Error(response.error);
            setTone("ok");
            setMessage(okMessage(response || {}));
            await reload();
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        };
        const onConfirm = () => post("confirm", { note: "\u9762\u677F\u786E\u8BA4\uFF1A" + frames.length + " \u5E27" }, (response) => "\u5DF2\u786E\u8BA4 " + String(response.decision && response.decision.id || ""));
        const onExport = () => post("export", { capability: activeCap, params: {} }, (response) => "\u5DF2\u5BFC\u51FA " + String(response.exportId || "") + " \xB7 " + String(response.fileCount || 0) + " \u4E2A\u6587\u4EF6 \xB7 " + String(response.spriteExportId || ""));
        const onDeliver = () => post("deliver", { note: "\u9762\u677F\u4EA4\u4ED8", exportId: selectedExport && selectedExport.id || "" }, (response) => "\u5DF2\u4EA4\u4ED8 " + String(response.id || "") + " \u2192 " + String(response.dir || ""));
        const copyHandoff = async () => {
          const lines = [
            "[asset-studio] \u7CBE\u7075 \xB7 " + taskId + " \xB7 sprite v" + String(sprite.version || "?"),
            "\u5DE5\u4F5C\u533A\uFF1A" + String(props.workspaceDir || "?"),
            "\u4EFB\u52A1\uFF1A" + taskId,
            "\u7CBE\u7075\uFF1A" + String(sprite.name || sprite.assetId || ""),
            "\u89C4\u683C\uFF1A" + specText,
            "\u5E27\uFF1A" + frames.length + " \u5E27 \xB7 \u5DF2\u770B " + seenCount + "/" + frames.length
          ];
          if (frame) lines.push("\u5F53\u524D\u5E27\uFF1A" + (safeAt + 1) + " / " + frames.length + " \xB7 index " + frame.index);
          lines.push("\u9700\u6C42\uFF1A");
          const ok = typeof props.copyText === "function" ? await props.copyText(lines.join("\n")) : false;
          setTone(ok ? "ok" : "danger");
          setMessage(ok ? "\u5DF2\u590D\u5236\u4EA4\u63A5\u6587\u672C\uFF1A\u53BB\u5BF9\u8BDD\u91CC\u7C98\u8D34\uFF0C\u5728\u300C\u9700\u6C42\uFF1A\u300D\u540E\u9762\u8865\u4E0A\u4F60\u7684\u8981\u6C42" : "\u590D\u5236\u5931\u8D25\uFF1A\u8BF7\u624B\u52A8\u590D\u5236\u4EA4\u63A5\u6587\u672C");
        };
        const openStage = (id) => {
          setOpenSections((prev) => ({ ...prev, [id]: true }));
          try {
            const node = document.querySelector('[data-ls-stage="' + id + '"]');
            if (node && node.scrollIntoView) node.scrollIntoView({ block: "start", behavior: "smooth" });
          } catch (error) {
          }
        };
        const nextAction = detail.progress && detail.progress.next ? detail.progress.next : null;
        const headerNext = nextAction ? {
          label: nextAction.label,
          onClick: () => {
            if (nextAction.id === "confirm") void onConfirm();
            else if (nextAction.id === "export") void onExport();
            else if (nextAction.id === "deliver") void onDeliver();
            else openStage("input");
          }
        } : null;
        const onOpenFrameEditor = async () => {
          if (!frame) return;
          const index = Number(frame.index);
          setBusy("editopen");
          setMessage("");
          let copy = null;
          try {
            copy = await api.post("asset", { session, taskId, assetId: sprite.assetId, action: "spriteeditcopy", frameIndex: index });
            if (copy && copy.error) throw new Error(copy.error);
            await reload();
            const opened = await api.post("osopen", { path: String(copy.absPath || ""), mode: "editor" });
            if (opened && opened.error) throw new Error(opened.error);
            setTone("ok");
            setMessage("\u5DF2\u7528\u5916\u90E8\u7F16\u8F91\u5668\u6253\u5F00\u5DE5\u4F5C\u526F\u672C" + (copy.reused ? "\uFF08\u6CBF\u7528\u4E4B\u524D\u7684\u5DE5\u4F5C\u526F\u672C\uFF09" : "") + "\u3002\u6539\u5B8C\u4FDD\u5B58\u540E\u56DE\u6765\u70B9\u300C\u4FDD\u5B58\u4E3A\u65B0\u7248\u672C\u300D\u3002");
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure) + (copy && copy.relative ? " \xB7 \u5DE5\u4F5C\u526F\u672C\uFF1A" + String(copy.relative) : ""));
          } finally {
            setBusy("");
          }
        };
        const onDiscardFrameEdit = async () => {
          if (!frame) return;
          setBusy("editdiscard");
          setMessage("");
          try {
            const result = await api.post("asset", { session, taskId, assetId: sprite.assetId, action: "spriteeditdiscard", frameIndex: Number(frame.index) });
            if (result && result.error) throw new Error(result.error);
            setTone("ok");
            setMessage(result.discarded ? "\u5DF2\u4E22\u5F03\u7B2C " + (Number(frame.index) + 1) + " \u5E27\u7684\u5DE5\u4F5C\u526F\u672C" : "\u6CA1\u6709\u5F85\u4E22\u5F03\u7684\u5DE5\u4F5C\u526F\u672C");
            await reload();
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        };
        const moveZoom = (delta) => {
          if (zoomIndex < 0 || frames.length === 0) return;
          const next = (zoomIndex + delta + frames.length) % frames.length;
          setCompareMode("single");
          setDiffState(null);
          setHistoryPick(null);
          setZoomIndex(next);
          setAt(next);
        };
        const onPickHistory = (entry) => {
          if (!entry) return;
          setPlaying(false);
          setZoomIndex(-1);
          if (entry.isCurrent) {
            setHistoryPick(null);
            setCompareMode("single");
            setDiffState(null);
          } else {
            setHistoryPick({ frameIndex: Number(frame.index), revision: Number(entry.revision) });
          }
        };
        const clearHistoryView = () => {
          setHistoryPick(null);
          setZoomIndex(-1);
          setCompareMode("single");
          setDiffState(null);
        };
        const onRestoreHistory = async () => {
          if (!frame || !historyPickEntry) return;
          setBusy("historyrestore");
          setMessage("");
          try {
            const result = await api.post("asset", {
              session,
              taskId,
              assetId: sprite.assetId,
              action: "spriteeditrestore",
              frameIndex: Number(frame.index),
              revision: Number(historyPickEntry.revision)
            });
            if (result && result.error) throw new Error(result.error);
            setTone("ok");
            setMessage("\u5DF2\u7528 R" + String(historyPickEntry.revision) + " \u751F\u6210 v" + String(result.version || "?") + "\uFF08\u65B0\u7248\u672C\u4ECD\u9700\u91CD\u65B0\u786E\u8BA4\uFF09");
            await reload();
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        };
        const onSaveFrameVersion = async () => {
          if (!frame) return;
          setBusy("editsave");
          setMessage("");
          try {
            const result = await api.post("asset", { session, taskId, assetId: sprite.assetId, action: "spriteeditapply", frameIndex: Number(frame.index) });
            if (result && result.error) throw new Error(result.error);
            setTone("ok");
            setMessage("\u5DF2\u4FDD\u5B58\u4E3A v" + String(result.version || "?") + "\uFF08\u65E7\u786E\u8BA4\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4\u8FD9\u7248\uFF09");
            await reload();
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        };
        const badge = (label, color) => h("span", {
          key: "badge-" + label,
          style: { display: "inline-flex", alignItems: "center", padding: "2px 7px", border: S.borderWidth + " solid " + color, borderRadius: 999, color, fontSize: S.fontXs, lineHeight: S.lhTight, whiteSpace: "nowrap" }
        }, label);
        if (frames.length === 0) {
          return h("div", { style: S.detail, "data-probe": "sprite-task-view" }, [
            h("div", { key: "t", style: { fontSize: S.fontTitle, fontWeight: S.weightMedium } }, detail.title || taskId),
            h("div", { key: "e", style: S.hint }, "\u8FD9\u4E2A\u7CBE\u7075\u6CA1\u6709\u5E27\u6570\u636E\uFF0C\u65E0\u6CD5\u786E\u8BA4\u6216\u5BFC\u51FA\u3002")
          ]);
        }
        const progress = detail.progress || { total: 5, doneCount: 0, stateLabel: "", steps: [], next: null };
        const stepOf = (id) => (progress.steps || []).find((step) => step.id === id) || { id, label: id, status: "pending", statusLabel: "" };
        const stageSummaries = {
          input: stepOf("input").statusLabel + (sprite.assetId ? " \xB7 " + sprite.assetId : ""),
          layers: stepOf("layers").statusLabel + " \xB7 " + frames.length + " \u5E27 \xB7 \u5DF2\u770B " + seenCount + "/" + frames.length,
          confirm: stepOf("confirm").statusLabel + (decision ? " \xB7 " + decision.id : ""),
          export: stepOf("export").statusLabel + (exports.length ? " \xB7 " + exports.length + " \u4EFD" : ""),
          deliver: stepOf("deliver").statusLabel + (selectedDeliver ? " \xB7 " + selectedDeliver.id : "")
        };
        const toggleStage = (id) => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) }));
        const stageProps = (id) => ({ key: "stage-" + id, S, id, label: stepOf(id).label, summary: stageSummaries[id], open: openSections[id] === true, onToggle: () => toggleStage(id), probe: "sprite-stage-" + id });
        const historyImage = historyActive ? frameImage(api, historyViewFrame, historyPickEntry.index) : "";
        const currentImage = frame ? frameImage(api, frame, safeAt) : "";
        const comparePane = (key, src, heading, probe) => h("div", { key, style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 0, width: "100%" } }, [
          h("div", { key: "h", style: { ...S.hint, color: S.text, textAlign: "center", fontWeight: S.weightMedium } }, heading),
          h("img", { key: "i", src, alt: heading, draggable: false, "data-probe": probe, style: { width: "100%", height: 300, objectFit: "contain", display: "block", background: S.checkerSmall, borderRadius: S.radiusSm, imageRendering: "pixelated" } })
        ]);
        const compareBody = compareMode === "side" ? h("div", { key: "compare-side", "data-probe": "sprite-compare-side", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space8, width: "100%" } }, [
          comparePane("history", historyImage, "\u5386\u53F2 R" + String(historyPickEntry.revision) + " \xB7 sprite v" + String(historyPickEntry.introducedInSpriteVersion), "sprite-compare-history-image"),
          comparePane("current", currentImage, "\u5F53\u524D \xB7 sprite v" + String(sprite.version || "?"), "sprite-compare-current-image")
        ]) : compareMode === "overlay" ? h("div", { key: "compare-overlay", "data-probe": "sprite-compare-overlay", style: { width: "100%", display: "flex", flexDirection: "column", gap: 4 } }, [
          h("div", { key: "h", style: { ...S.hint, textAlign: "center" } }, "\u53E0\u52A0\uFF1A\u5386\u53F2 R" + String(historyPickEntry.revision) + " \u2194 \u5F53\u524D v" + String(sprite.version || "?") + " \xB7 \u5386\u53F2\u900F\u660E\u5EA6 " + compareOverlayOpacity + "%"),
          h("div", { key: "stack", style: { position: "relative", width: "100%", height: 300, borderRadius: S.radiusSm, overflow: "hidden", background: S.checkerSmall } }, [
            h("img", { key: "current", src: currentImage, alt: "\u5F53\u524D\u5E27", draggable: false, "data-probe": "sprite-compare-current-image", style: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "contain", imageRendering: "pixelated" } }),
            h("img", { key: "history", src: historyImage, alt: "\u5386\u53F2\u5E27\u53E0\u52A0", draggable: false, "data-probe": "sprite-compare-history-image", style: { position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "contain", imageRendering: "pixelated", opacity: compareOverlayOpacity / 100 } })
          ])
        ]) : compareMode === "diff" ? diffState && diffState.url ? h("div", { key: "compare-diff", "data-probe": "sprite-compare-diff", style: { width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 } }, [
          h("div", { key: "h", style: { ...S.hint, textAlign: "center" } }, "\u5DEE\u5F02\u50CF\u7D20 " + String(diffState.changed) + " / " + String(diffState.total) + "\uFF08" + (diffState.total ? (diffState.changed * 100 / diffState.total).toFixed(2) : "0.00") + "%\uFF09 \xB7 \u7EA2\u8272 = \u6539\u52A8\uFF0C\u6DE1\u8272 = \u672A\u53D8"),
          h("img", { key: "i", src: diffState.url, alt: "\u5386\u53F2\u5E27\u4E0E\u5F53\u524D\u5E27\u50CF\u7D20\u5DEE\u5F02", draggable: false, "data-probe": "sprite-compare-diff-image", style: { width: "100%", height: 300, objectFit: "contain", display: "block", background: S.checkerSmall, imageRendering: "pixelated" } })
        ]) : h("div", { key: "compare-diff-wait", "data-probe": "sprite-compare-diff-status", style: { ...S.hint, textAlign: "center" } }, diffState && diffState.error ? "\u5DEE\u5F02\u8BA1\u7B97\u5931\u8D25\uFF1A" + diffState.error : "\u8BA1\u7B97\u50CF\u7D20\u5DEE\u5F02\u4E2D\u2026") : null;
        const stage = h("div", {
          key: "stage",
          "data-probe": "sprite-stage",
          role: canInspect ? "button" : void 0,
          tabIndex: canInspect ? 0 : void 0,
          "aria-label": canInspect ? "\u653E\u5927\u68C0\u67E5\u5F53\u524D\u7CBE\u7075\u5E27" : void 0,
          title: canInspect ? "\u70B9\u51FB\u653E\u5927\u68C0\u67E5" : compareModeActive ? "\u5386\u53F2\u4E0E\u5F53\u524D\u5BF9\u6BD4\u4E2D\uFF1B\u5207\u56DE\u300C\u4EC5\u5386\u53F2\u300D\u540E\u53EF\u70B9\u5F00\u653E\u5927" : !playing ? "\u5E27\u6587\u4EF6\u4E0D\u5B58\u5728\uFF0C\u65E0\u6CD5\u653E\u5927" : "\u6682\u505C\u540E\u53EF\u70B9\u51FB\u653E\u5927\u68C0\u67E5",
          onClick: canInspect ? () => setZoomIndex(safeAt) : void 0,
          onKeyDown: canInspect ? (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setZoomIndex(safeAt);
            }
          } : void 0,
          onMouseEnter: () => setStageHovered(true),
          onMouseLeave: () => setStageHovered(false),
          style: {
            display: "grid",
            placeItems: "center",
            position: "relative",
            minHeight: 220,
            maxHeight: 420,
            background: S.checkerSmall,
            border: S.borderWidth + " solid " + S.line2,
            borderRadius: S.radiusSm,
            padding: 10,
            overflow: "hidden",
            cursor: canInspect ? "zoom-in" : "default"
          }
        }, compareModeActive ? [compareBody] : [
          !historyActive && previous && onion && !previous.dirty && previous.exists !== false ? h("img", { key: "onion", src: frameImage(api, previous, safeAt - 1), alt: "\u4E0A\u4E00\u5E27\u6D0B\u8471\u76AE", draggable: false, "aria-hidden": "true", style: { gridArea: "1 / 1", maxWidth: "100%", maxHeight: 400, opacity: Number(onionOpacity), pointerEvents: "none", display: "block", position: "relative", zIndex: 2 } }) : null,
          h("img", { key: "current", src: frameImage(api, viewFrame, safeAt), alt: (historyActive ? "\u7CBE\u7075\u5386\u53F2\u5E27 " : "\u7CBE\u7075\u7B2C ") + safeAt + " \u5E27", draggable: false, "data-probe": "sprite-task-frame-image", style: { gridArea: "1 / 1", maxWidth: "100%", maxHeight: 400, display: "block", position: "relative", zIndex: 1 } }),
          viewFrame.exists === false || !viewFrame.abs ? h("div", { key: "missing", style: { gridArea: "1 / 1", color: S.danger, zIndex: 3 } }, "\u5E27\u6587\u4EF6\u4E0D\u5B58\u5728\uFF1A" + String(viewFrame.assetId || "")) : null,
          stageHovered && canInspect ? h("div", { key: "zoom-hint", style: { position: "absolute", right: 10, bottom: 10, zIndex: 4, pointerEvents: "none", padding: "3px 8px", borderRadius: 999, background: S.float, color: S.text, fontSize: S.fontSm, border: S.borderWidth + " solid " + S.line2 } }, "\u70B9\u51FB\u653E\u5927\u68C0\u67E5") : null
        ]);
        const frameButtons = h("div", { key: "frames", style: { display: "flex", gap: 6, flexWrap: "wrap" } }, frames.map((row, i) => {
          const missing = row.exists === false || !row.abs;
          const pending = pendingByFrame.get(Number(row.index)) || null;
          const historyCount = (historyByIndex[String(row.index)] || []).length;
          const marks = [];
          if (missing) marks.push("\u7F3A\u5E27");
          if (row.dirty) marks.push("\u6539\u52A8");
          if (pending && pending.state === "modified") marks.push("\u5F85\u4FDD\u5B58");
          else if (pending && pending.state === "opened") marks.push("\u7F16\u8F91\u4E2D");
          else if (pending && pending.state === "missing") marks.push("\u526F\u672C\u4E22\u5931");
          if (historyCount > 1) marks.push(historyCount + "\u7248");
          if (seen[i]) marks.push("\u5DF2\u770B");
          const mark2 = marks.join(" \xB7 ");
          return h("div", { key: "frame-" + i, style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2 } }, [
            h(Btn, {
              key: "b",
              variant: "mini",
              selected: i === safeAt,
              "data-probe": "sprite-frame-" + i,
              title: "\u67E5\u770B\u7B2C " + i + " \u5E27" + (missing ? "\uFF08\u6587\u4EF6\u7F3A\u5931\uFF09" : row.dirty ? "\uFF08\u78C1\u76D8\u4E0E\u7248\u672C\u8BB0\u5F55\u4E0D\u4E00\u81F4\uFF09" : "") + (historyCount > 1 ? " \xB7 \u8BE5\u5E27\u6709 " + historyCount + " \u4E2A\u7248\u672C" : ""),
              style: { width: 72, height: 72, padding: 3, borderColor: missing || row.dirty ? S.danger : pending && pending.state === "modified" ? S.warn : void 0 },
              onClick: () => {
                setPlaying(false);
                setHistoryPick(null);
                setZoomIndex(-1);
                setAt(i);
              }
            }, [h("img", { key: "img", src: frameImage(api, row, i), alt: "\u7B2C " + i + " \u5E27\u7F29\u7565\u56FE", draggable: false, style: { width: 60, height: 60, objectFit: "contain", display: "block", background: S.checkerSmall } })]),
            h("span", { key: "m", style: { ...S.hint, color: missing || row.dirty ? S.danger : i === safeAt ? S.text : S.muted, minHeight: 14 } }, String(i) + (mark2 ? " \xB7 " + mark2 : ""))
          ]);
        }));
        return h("div", { style: { ...S.detail, display: "flex", flexDirection: "column", gap: S.space12 }, "data-probe": "sprite-task-view" }, [
          h(TaskHeader, {
            S,
            taskId,
            title: "\u7CBE\u7075\u4EA4\u4ED8 \xB7 " + String(sprite.name || sprite.assetId || taskId),
            progress,
            next: headerNext,
            archived: Boolean(detail.archivedAt),
            running: false,
            showCanvas: false,
            onHandoff: () => {
              void copyHandoff();
            },
            dotColor: (status, sx) => status === "done" ? sx.ok : status === "blocked" || status === "expired" ? sx.warn : sx.muted
          }),
          message ? h("div", { key: "msg", "data-probe": "sprite-message", style: { ...S.hint, color: tone === "ok" ? S.ok : tone === "danger" ? S.danger : S.muted } }, message) : null,
          h(StageSection, stageProps("input"), h("div", { key: "input-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h(
              Tip,
              { key: "spec-tip", S, text: "\u89C4\u683C\u5951\u7EA6\uFF1A\u753B\u5E03 / fps / \u5E27\u6570 / loop / \u951A\u70B9\u76F8\u540C\u624D\u7B97\u540C\u4E00\u53D8\u4F53\u7684\u65B0\u7248\u672C\uFF1B\u4FEE\u6539\u8FD9\u4E9B\u5B57\u6BB5\u5E94\u6D3E\u751F\u65B0\u53D8\u4F53\u548C\u65B0\u4EFB\u52A1\u3002" },
              h("span", { "data-probe": "sprite-spec", style: { ...S.hint, cursor: "help", borderBottom: S.borderWidth + " dashed " + S.line3, alignSelf: "flex-start" } }, "\u89C4\u683C\uFF1A" + specText)
            ),
            h("div", { key: "meta", style: S.hint }, "\u5F53\u524D v" + String(sprite.version || "?") + " \xB7 \u5DF2\u770B " + seenCount + "/" + frames.length + " \xB7 \u7CBE\u7075 " + String(sprite.assetId || ""))
          ])),
          h(StageSection, stageProps("layers"), h("div", { key: "layers-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            pendingEdits.length ? h("div", {
              key: "pending-banner",
              "data-probe": "sprite-pending-banner",
              style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap", padding: "6px 8px", border: S.borderWidth + " solid " + (pendingModified.length ? S.warn : S.line2), borderRadius: S.radiusSm, background: S.card, color: pendingModified.length ? S.warn : S.muted, fontSize: S.fontSm }
            }, [
              h("span", { key: "txt", style: { flex: "1 1 auto" } }, pendingModified.length ? "\u5F85\u4FDD\u5B58\uFF1A" + pendingModified.map((item) => "\u7B2C " + (Number(item.frameIndex) + 1) + " \u5E27\uFF08index " + item.frameIndex + "\uFF09").join("\u3001") + " \u7684 workbench \u5DE5\u4F5C\u526F\u672C\u5DF2\u4FEE\u6539\uFF0C\u5C1A\u672A\u6210\u4E3A\u6B63\u5F0F\u65B0\u7248\u672C\uFF1B\u5F53\u524D\u4ECD\u4E3A v" + String(sprite.version || "?") + "\u3002" : pendingOpened.length ? "\u7F16\u8F91\u4E2D\uFF1A" + pendingOpened.map((item) => "\u7B2C " + (Number(item.frameIndex) + 1) + " \u5E27\uFF08index " + item.frameIndex + "\uFF09").join("\u3001") + " \u7684\u7F16\u8F91\u5668\u5DF2\u6253\u5F00\uFF0C\u5C1A\u65E0\u4FEE\u6539\u3002" : "\u5DE5\u4F5C\u526F\u672C\u4E22\u5931\uFF1A" + pendingMissing.map((item) => "\u7B2C " + (Number(item.frameIndex) + 1) + " \u5E27").join("\u3001")),
              ...pendingEdits.map((item) => h(Btn, { key: "loc-" + item.frameIndex, variant: "mini", "data-probe": "sprite-pending-locate-" + item.frameIndex, onClick: () => {
                setPlaying(false);
                setHistoryPick(null);
                setZoomIndex(-1);
                setAt(Number(item.frameIndex));
              } }, "\u5B9A\u4F4D #" + item.frameIndex))
            ].filter(Boolean)) : null,
            historyActive ? h("div", {
              key: "history-banner",
              "data-probe": "sprite-history-banner",
              style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap", padding: "6px 8px", border: S.borderWidth + " solid " + S.accent, borderRadius: S.radiusSm, background: S.float, color: S.text, fontSize: S.fontSm }
            }, [
              h("span", { key: "txt", style: { flex: "1 1 auto" } }, "\u5386\u53F2\u56DE\u770B\uFF1A\u7B2C " + (Number(viewFrame.index) + 1) + " \u5E27 \xB7 R" + String(historyPickEntry.revision) + " \xB7 \u6765\u81EA sprite v" + String(historyPickEntry.introducedInSpriteVersion) + "\uFF08sha " + String(historyPickEntry.sha256).slice(0, 12) + "\u2026\uFF09\u3002\u5F53\u524D\u6B63\u5F0F\u7248\u672C\u4ECD\u662F v" + String(sprite.version || "?") + "\uFF1B\u6B64\u5904\u53EA\u8BFB\uFF0C\u53EF\u7528\u8FD9\u4E00\u7248\u751F\u6210\u65B0\u7248\u672C\u3002"),
              h(Btn, { key: "restore", variant: "primary", disabled: busy !== "", "data-probe": "sprite-history-restore", onClick: () => {
                void onRestoreHistory();
              } }, busy === "historyrestore" ? "\u751F\u6210\u4E2D\u2026" : "\u7528\u8FD9\u4E00\u7248\u751F\u6210\u65B0\u7248\u672C"),
              h(Btn, { key: "back", variant: "mini", "data-probe": "sprite-history-back", onClick: clearHistoryView }, "\u8FD4\u56DE\u5F53\u524D")
            ]) : null,
            historyActive ? h("div", { key: "compare-bar", "data-probe": "sprite-compare-bar", style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap" } }, [
              h("span", { key: "label", style: S.hint }, "\u4E0E\u5F53\u524D\u5BF9\u6BD4"),
              h("span", { key: "modes", "data-probe": "sprite-compare-modes" }, h(Segmented, {
                S,
                value: compareMode,
                label: "\u5386\u53F2\u5E27\u5BF9\u6BD4\u65B9\u5F0F",
                options: [{ value: "single", label: "\u4EC5\u5386\u53F2" }, { value: "side", label: "\u5E76\u6392" }, { value: "overlay", label: "\u53E0\u52A0" }, { value: "diff", label: "\u5DEE\u5F02" }],
                onChange: (value) => setCompareMode(String(value))
              })),
              compareMode === "overlay" ? h("span", { key: "opacity", style: { display: "inline-flex", alignItems: "center", gap: 6 } }, [
                h("span", { key: "ol", style: S.hint }, "\u5386\u53F2\u900F\u660E\u5EA6"),
                h(Range, {
                  key: "range",
                  min: 0,
                  max: 100,
                  step: 5,
                  value: compareOverlayOpacity,
                  label: "\u5386\u53F2\u5E27\u53E0\u52A0\u900F\u660E\u5EA6",
                  "data-probe": "sprite-compare-opacity",
                  onChange: setCompareOverlayOpacity,
                  style: { width: 110, accentColor: S.accent }
                }),
                h("span", { key: "ov", style: { ...S.hint, minWidth: 34 } }, compareOverlayOpacity + "%")
              ]) : null
            ].filter(Boolean)) : null,
            h("div", { key: "viewer", style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 220px", gap: S.space12, alignItems: "start" } }, [
              h("div", { key: "left", style: { display: "flex", flexDirection: "column", gap: S.space8, minWidth: 0 } }, [
                stage,
                h("div", { key: "controls", style: { ...S.actions, alignItems: "center" } }, [
                  h(Btn, { key: "play", variant: "mini", "data-probe": "sprite-play", onClick: () => {
                    setHistoryPick(null);
                    if (!playing && safeAt === frames.length - 1) setAt(0);
                    setPlaying(!playing);
                  } }, playing ? "\u6682\u505C" : "\u64AD\u653E"),
                  h(Btn, { key: "prev", variant: "mini", "data-probe": "sprite-prev", onClick: () => {
                    setPlaying(false);
                    setHistoryPick(null);
                    setAt((safeAt - 1 + frames.length) % frames.length);
                  } }, "\u4E0A\u4E00\u5E27"),
                  h(Btn, { key: "next", variant: "mini", "data-probe": "sprite-next", onClick: () => {
                    setPlaying(false);
                    setHistoryPick(null);
                    setAt((safeAt + 1) % frames.length);
                  } }, "\u4E0B\u4E00\u5E27"),
                  h("span", { key: "preview-label", style: S.hint }, "\u9884\u89C8"),
                  h("span", { key: "preview-mode", "data-probe": "sprite-preview-mode" }, h(Select, {
                    S,
                    value: previewMode,
                    options: [{ value: "contract", label: "\u6309\u8D44\u4EA7\u8BBE\u5B9A" }, { value: "loop", label: "\u5FAA\u73AF\u9884\u89C8" }, { value: "once", label: "\u5355\u6B21\u9884\u89C8" }],
                    onChange: (value) => setPreviewMode(String(value || "contract")),
                    style: { width: 100 }
                  })),
                  h("span", { key: "speed-label", style: S.hint }, "\u901F\u5EA6"),
                  h("span", { key: "preview-speed", "data-probe": "sprite-preview-speed" }, h(Select, {
                    S,
                    value: previewSpeed,
                    options: [{ value: "0.25", label: "0.25\xD7" }, { value: "0.5", label: "0.5\xD7" }, { value: "1", label: "1\xD7" }, { value: "2", label: "2\xD7" }],
                    onChange: (value) => setPreviewSpeed(String(value || "1")),
                    style: { width: 70 }
                  })),
                  h(
                    Tip,
                    { key: "onion-tip", S, text: "\u6D0B\u8471\u76AE\uFF1A\u628A\u4E0A\u4E00\u5E27\u534A\u900F\u660E\u53E0\u5728\u5F53\u524D\u5E27\u4E0A\uFF0C\u65B9\u4FBF\u68C0\u67E5\u52A8\u4F5C\u548C\u4F4D\u7F6E\u6709\u6CA1\u6709\u8DF3\uFF1B\u53F3\u4FA7\u53EF\u8C03\u4E0D\u900F\u660E\u5EA6\u3002" },
                    h(Btn, { key: "onion", variant: "mini", selected: onion, "data-probe": "sprite-onion", onClick: () => setOnion(!onion) }, "\u6D0B\u8471\u76AE")
                  ),
                  h("span", { key: "onion-label", style: S.hint }, "\u4E0A\u4E00\u5E27"),
                  h(Select, { key: "opacity", S, options: [{ value: "0.2", label: "20%" }, { value: "0.35", label: "35%" }, { value: "0.5", label: "50%" }, { value: "0.75", label: "75%" }], value: onionOpacity, onChange: (value) => setOnionOpacity(String(value || "0.35")), style: { width: 74 } }),
                  h("span", { key: "at", style: { ...S.hint, marginLeft: "auto" } }, "\u5E27 " + (safeAt + 1) + " / " + frames.length)
                ]),
                previewDiffers || playbackSpeed !== 1 ? h("div", {
                  key: "preview-note",
                  "data-probe": "sprite-preview-note",
                  style: { ...S.hint, color: S.warn, lineHeight: S.lhBody }
                }, "\u9884\u89C8\uFF1A" + (loop ? "\u5FAA\u73AF" : "\u5355\u6B21") + (playbackSpeed !== 1 ? " \xB7 " + previewSpeed + "\xD7" : "") + "\uFF08\u4EC5\u89C2\u5BDF\uFF0C\u4E0D\u6539\u53D8\u8D44\u4EA7\u5951\u7EA6\uFF1B\u786E\u8BA4/\u5BFC\u51FA\u4ECD\u6309\u8D44\u4EA7\u8BBE\u5B9A " + (assetLoop ? "\u5FAA\u73AF" : "\u5355\u6B21") + " \xB7 " + fps + " fps\uFF09") : null,
                h("div", { key: "frame-title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u5E27\u6761 \xB7 \u70B9\u51FB\u4EFB\u610F\u5E27\u67E5\u770B"),
                frameButtons
              ]),
              h("div", { key: "right", style: { borderLeft: S.borderWidth + " solid " + S.line, paddingLeft: S.space12, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 } }, [
                h("div", { key: "ft", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, (historyActive ? "\u5386\u53F2\u56DE\u770B " : "\u5F53\u524D\u5E27 ") + (safeAt + 1) + " / " + frames.length),
                h("div", { key: "idx", style: S.hint }, "index " + String(viewFrame.index) + " \xB7 " + String(viewFrame.w || "?") + "\xD7" + String(viewFrame.h || "?")),
                h("div", { key: "sha", style: { ...S.hint, fontFamily: S.fontCode, wordBreak: "break-all" } }, "sha256 " + String(viewFrame.sha256 || "\u2014")),
                viewFrame.assetId ? h("div", { key: "ref", style: S.hint }, "\u5E27\u8D44\u4EA7 " + String(viewFrame.assetId) + " @v" + String(viewFrame.assetVersion)) : null,
                viewFrame.exists === false || !viewFrame.abs ? h("div", { key: "miss", style: { ...S.hint, color: S.danger } }, "\u5E27\u6587\u4EF6\u4E0D\u5B58\u5728") : null,
                viewFrame.dirty ? h("div", { key: "dirty", style: { ...S.hint, color: S.danger } }, "\u78C1\u76D8 sha \u4E0E\u7248\u672C\u8BB0\u5F55\u4E0D\u4E00\u81F4\uFF1A\u9700\u8981\u4FDD\u5B58\u4E3A\u65B0\u7248\u672C\u540E\u624D\u80FD\u91CD\u65B0\u786E\u8BA4") : null,
                currentPending && !historyActive ? h(
                  "div",
                  { key: "pending-current", "data-probe": "sprite-pending-current", style: { ...S.hint, color: currentPending.state === "modified" ? S.warn : S.muted } },
                  currentPending.state === "modified" ? "\u5DE5\u4F5C\u526F\u672C\u5DF2\u4FEE\u6539 \xB7 \u5F85\u4FDD\u5B58\u4E3A\u65B0\u7248\u672C" : currentPending.state === "opened" ? "\u5DE5\u4F5C\u526F\u672C\u5DF2\u6253\u5F00 \xB7 \u5C1A\u65E0\u4FEE\u6539" : "\u5DE5\u4F5C\u526F\u672C\u4E22\u5931\uFF0C\u9700\u91CD\u65B0\u6253\u5F00"
                ) : null,
                h("div", { key: "ver", style: { ...S.hint, marginTop: 8 } }, "\u5F53\u524D\u786E\u8BA4\u7684\u7248\u672C digest\uFF1A"),
                h("div", { key: "dg", style: { ...S.hint, fontFamily: S.fontCode, wordBreak: "break-all" } }, String(sprite.digest || "")),
                h("div", { key: "ver-note", style: S.hint }, decision ? "\u786E\u8BA4\u4EBA " + String(decision.by || "") + " \xB7 " + (decision.at ? fmtTime(decision.at) : "") : "\u5F53\u524D\u7248\u672C\u5C1A\u672A\u786E\u8BA4"),
                h("div", { key: "history-box", "data-probe": "sprite-frame-history", style: { marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + " solid " + S.line, display: "flex", flexDirection: "column", gap: 4 } }, [
                  h("div", { key: "ht", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u8FD9\u4E00\u5E27\u7684\u7248\u672C\uFF08" + frameHistory.length + "\uFF09"),
                  ...frameHistory.slice().reverse().map((item) => {
                    const viewing = historyActive && Number(historyPickEntry.revision) === Number(item.revision);
                    const sameContent = item.repeatsRevision ? " \xB7 \u5185\u5BB9\u540C R" + String(item.repeatsRevision) : "";
                    return h(Btn, {
                      key: "hist-" + item.revision,
                      variant: "mini",
                      selected: viewing,
                      "data-probe": "sprite-history-item-" + item.revision,
                      title: "\u67E5\u770B\u7B2C " + String(frame.index) + " \u5E27\u5386\u53F2\u7248\u672C R" + String(item.revision) + (item.isCurrent ? "\uFF08\u5F53\u524D\uFF09" : "\uFF08\u53EA\u8BFB\uFF09"),
                      style: { width: "100%", height: "auto", display: "flex", alignItems: "flex-start", justifyContent: "flex-start", gap: 6, padding: "4px 5px", whiteSpace: "normal", textAlign: "left", fontWeight: "normal" },
                      onClick: () => onPickHistory(item)
                    }, [
                      h("span", { key: "thumb", style: { width: 30, height: 30, flex: "0 0 auto", display: "grid", placeItems: "center", background: S.checkerSmall, borderRadius: S.radiusSm } }, h("img", { src: frameImage(api, item, item.index), alt: "", draggable: false, style: { maxWidth: "100%", maxHeight: "100%", display: "block" } })),
                      h("span", { key: "lines", style: { display: "flex", flexDirection: "column", gap: 1, minWidth: 0, flex: "1 1 auto" } }, [
                        h("span", { key: "top", style: { fontSize: S.fontSm, color: S.text, fontWeight: S.weightMedium } }, "R" + String(item.revision) + (item.isCurrent ? " \xB7 \u5F53\u524D" : "") + " \xB7 sprite v" + String(item.introducedInSpriteVersion)),
                        h("span", { key: "src", style: { ...S.hint, fontSize: S.fontXs } }, historySourceLabel(item) + (item.createdAt ? " \xB7 " + fmtTime(item.createdAt) : "") + sameContent),
                        h("span", { key: "sha", style: { ...S.hint, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: "break-all" } }, String(item.sha256).slice(0, 12) + "\u2026 \xB7 " + String(item.assetId) + "@v" + String(item.assetVersion))
                      ])
                    ]);
                  })
                ]),
                historyActive ? h("div", { key: "history-readonly", style: { ...S.hint, marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + " solid " + S.line } }, "\u5386\u53F2\u56DE\u770B\u53EA\u8BFB\uFF1B\u8FD4\u56DE\u5F53\u524D\u540E\u624D\u80FD\u7EE7\u7EED\u7F16\u8F91\u3001\u786E\u8BA4\u6216\u5BFC\u51FA\u3002") : h("div", { key: "edit-box", style: { marginTop: 10, paddingTop: 8, borderTop: S.borderWidth + " solid " + S.line, display: "flex", flexDirection: "column", gap: 4 } }, [
                  h("div", { key: "et", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u5916\u90E8\u7F16\u8F91\u8FD9\u4E00\u5E27"),
                  h("div", { key: "eh", style: S.hint }, "\u53EA\u7F16\u8F91 workbench \u5DE5\u4F5C\u526F\u672C\uFF1B\u4FDD\u5B58\u4F1A\u751F\u6210\u65B0 sprite \u7248\u672C\u3002"),
                  h("div", { key: "ea", style: { ...S.actions, marginTop: 2 } }, [
                    h(Btn, { key: "open", variant: "mini", disabled: busy !== "", "data-probe": "sprite-edit-open", onClick: () => {
                      void onOpenFrameEditor();
                    } }, busy === "editopen" ? "\u6253\u5F00\u4E2D\u2026" : "\u7528\u7F16\u8F91\u5668\u6253\u5F00"),
                    h(Btn, { key: "save", variant: currentPending && currentPending.state === "modified" ? "default" : "mini", disabled: busy !== "" || !currentPending || currentPending.state !== "modified", "data-probe": "sprite-edit-save", onClick: () => {
                      void onSaveFrameVersion();
                    } }, busy === "editsave" ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u4E3A\u65B0\u7248\u672C"),
                    currentPending ? h(Btn, { key: "discard", variant: "mini", disabled: busy !== "", "data-probe": "sprite-edit-discard", onClick: () => {
                      void onDiscardFrameEdit();
                    } }, busy === "editdiscard" ? "\u4E22\u5F03\u4E2D\u2026" : "\u4E22\u5F03") : null
                  ])
                ])
              ])
            ])
          ])),
          h(StageSection, stageProps("confirm"), h("div", { key: "confirm-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h(
              "div",
              { key: "state", style: { ...S.hint, color: confirmed ? S.ok : spriteDecisions.length ? S.warn : S.muted } },
              confirmed ? "\u5DF2\u786E\u8BA4 " + (decision ? decision.id : "") + " \xB7 digest " + String(detail.confirm && detail.confirm.digest || "").slice(0, 20) + "\u2026" : spriteDecisions.length ? "\u786E\u8BA4\u5DF2\u8FC7\u671F\uFF1A\u8BF7\u91CD\u65B0\u786E\u8BA4\u8FD9\u7248" : "\u672A\u786E\u8BA4\uFF1A\u786E\u8BA4\u540E\u624D\u80FD\u5BFC\u51FA"
            ),
            decision ? h("div", { key: "meta", style: { ...S.hint, lineHeight: S.lhBody } }, [decision.by || "", decision.at ? fmtTime(decision.at) : "", decision.note ? "\u4F9D\u636E\uFF1A" + decision.note : ""].filter(Boolean).join(" \xB7 ")) : null,
            h("div", { key: "row", style: S.actions }, [
              h(Btn, { key: "confirm", variant: confirmed ? "default" : "primary", disabled: historyActive || busy !== "" || confirmed, "data-probe": "sprite-task-confirm", onClick: () => {
                void onConfirm();
              } }, busy === "confirm" ? "\u786E\u8BA4\u4E2D\u2026" : confirmed ? "\u5DF2\u786E\u8BA4" : "\u786E\u8BA4\u8FD9\u7248")
            ])
          ])),
          h(StageSection, stageProps("export"), h("div", { key: "export-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "row", style: { ...S.actions, alignItems: "center" } }, [
              caps.length <= 1 ? h("span", { key: "cap-label", style: S.hint }, activeCap ? "\u5BFC\u51FA\u80FD\u529B\uFF1A" + activeCap : "\u672A\u6CE8\u518C sprite-export \u80FD\u529B") : h(Select, { key: "cap", S, options: caps.map((entry) => ({ value: entry.name, label: entry.label || entry.name })), value: activeCap, onChange: (value) => setCapability(String(value || "")), style: { width: 150 } }),
              h(Btn, { key: "export", variant: "default", disabled: historyActive || busy !== "" || !confirmed || !activeCap, "data-probe": "sprite-task-export", onClick: () => {
                void onExport();
              } }, busy === "export" ? "\u5BFC\u51FA\u4E2D\u2026" : "\u5BFC\u51FA\u2026")
            ]),
            h("div", { key: "facts", style: S.hint }, "\u5BFC\u51FA\uFF1A" + (selectedExport ? selectedExport.id + (exportCurrent ? " \xB7 \u5F53\u524D\u6709\u6548" : " \xB7 \u5DF2\u8FC7\u671F") : "\u2014") + (selectedExport && selectedExport.fileCount != null ? " \xB7 \u6587\u4EF6 " + String(selectedExport.fileCount) : "")),
            h(ExportHistoryPanel, { key: "export-history-panel", S, api, workspaceDir: props.workspaceDir, exports, selectedExportId, onSelect: setSelectedExportId, confirmed, confirmDigest: detail.confirm && detail.confirm.digest, delivers })
          ])),
          h(StageSection, stageProps("deliver"), h("div", { key: "deliver-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "row", style: { ...S.actions, alignItems: "center" } }, [
              h(Btn, { key: "deliver", variant: "default", disabled: historyActive || busy !== "" || !exportCurrent || deliveredCurrent, "data-probe": "sprite-task-deliver", onClick: () => {
                void onDeliver();
              } }, busy === "deliver" ? "\u4EA4\u4ED8\u4E2D\u2026" : deliveredCurrent ? "\u5DF2\u4EA4\u4ED8" : "\u4EA4\u4ED8"),
              h(ExportDirControl, { key: "exportdir-control", S, api, session, taskId, workspaceDir: props.workspaceDir, exportId: selectedExport ? selectedExport.id : "", exportCurrent, onDone: reload })
            ]),
            h("div", { key: "facts", style: S.hint }, "\u4EA4\u4ED8\uFF1A" + (selectedDeliver ? selectedDeliver.id : "\u2014") + (selectedDeliver && selectedDeliver.dir ? " \xB7 " + String(selectedDeliver.dir) : "") + (deliveredCurrent ? " \xB7 \u5F53\u524D\u4EA4\u4ED8\u6709\u6548" : "")),
            h(ExportDirHistory, { key: "export-dir-history", S, api, records: detail.fileExports || [] })
          ])),
          zoomFrame ? h(Lightbox, {
            key: "frame-lightbox",
            S,
            api,
            open: true,
            fit: true,
            src: frameImage(api, zoomFrame, zoomIndex),
            title: "\u7CBE\u7075\u5E27 \xB7 " + String(sprite.name || sprite.assetId || taskId) + " \xB7 " + (zoomIsHistory ? "\u5386\u53F2 R" + String(historyPickEntry.revision) + "\uFF08\u6765\u81EA sprite v" + String(historyPickEntry.introducedInSpriteVersion) + "\uFF0C\u53EA\u8BFB\uFF09" : "\u5F53\u524D v" + String(sprite.version || "?")) + " \xB7 \u7B2C " + (zoomIndex + 1) + " \u5E27\uFF08index " + String(zoomFrame.index) + "\uFF09",
            caption: String(zoomFrame.w || "?") + "\xD7" + String(zoomFrame.h || "?") + " \xB7 " + String(sprite.fps || "?") + " fps \xB7 \u5E27\u8D44\u4EA7 " + String(zoomFrame.assetId || "\u2014") + " @v" + String(zoomFrame.assetVersion || "?") + (zoomIsHistory ? " \xB7 \u5386\u53F2\u53EA\u8BFB" : ""),
            navLabel: frames.length > 1 ? "\u7B2C " + (zoomIndex + 1) + " / " + frames.length + " \u5E27" : "",
            onPrev: frames.length > 1 ? () => moveZoom(-1) : void 0,
            onNext: frames.length > 1 ? () => moveZoom(1) : void 0,
            onClose: () => setZoomIndex(-1)
          }) : null
        ]);
      }

      // client/src/views/scene-view-helpers.js
      var CLIP_TIPS = {
        startFrame: "startFrame \xB7 \u65F6\u95F4\u7EBF\u8D77\u70B9\uFF1Aclip \u4ECE\u573A\u666F\u7B2C\u51E0\u5E27\u5F00\u59CB\u663E\u793A/\u51FA\u58F0\uFF080 \u8D77\uFF0C\u6574\u6570\u5E27\uFF09\u3002",
        durationFrames: "durationFrames \xB7 \u5728\u65F6\u95F4\u7EBF\u4E0A\u5360\u7528\u7684\u5E27\u6570\uFF0C\u51B3\u5B9A\u8FD9\u6BB5 clip \u505C\u7559\u591A\u4E45\uFF1B\u4E0D\u4EE3\u8868\u539F\u7D20\u6750\u957F\u5EA6\u3002",
        inFrame: "inFrame \xB7 \u7D20\u6750\u5185\u8D77\u70B9\uFF1A\u4ECE\u7D20\u6750\u81EA\u5E26\u7684\u7B2C\u51E0\u5E27\u5F00\u59CB\u53D6\u30020 = \u4ECE\u5934\uFF1B\u5B83\u4E0D\u51B3\u5B9A\u573A\u666F\u91CC\u4F55\u65F6\u51FA\u73B0\uFF08\u90A3\u662F startFrame\uFF09\u3002",
        sourceInMs: "sourceInMs \xB7 \u89C6\u9891\u6E90\u8D77\u70B9\uFF08\u6BEB\u79D2\uFF09\uFF1A\u4ECE\u89C6\u9891\u7684\u54EA\u4E2A\u65F6\u95F4\u5F00\u59CB\u53D6\uFF1B0 = \u4ECE\u5934\u3002\u5B83\u4E0D\u51B3\u5B9A\u573A\u666F\u91CC\u4F55\u65F6\u51FA\u73B0\uFF08\u90A3\u662F startFrame\uFF09\u3002",
        speed: "speed \xB7 \u64AD\u653E\u500D\u7387\uFF1A1 = \u539F\u901F\uFF1B2 = 2 \u500D\u901F\uFF08\u6D88\u8017\u7D20\u6750\u66F4\u5FEB\uFF09\uFF0C0.5 = \u6162\u653E\u3002\u8303\u56F4 0.05\u201320\u3002",
        gainDb: "gainDb \xB7 \u97F3\u9891\u589E\u76CA\uFF0C\u5355\u4F4D dB\uFF1A0 = \u539F\u97F3\u91CF\uFF1B-6 \u7EA6\u51CF\u534A\u3001+6 \u7EA6\u52A0\u500D\uFF1B\u7531\u9884\u89C8\u548C\u5BFC\u51FA\u6DF7\u97F3\u5E94\u7528\u3002",
        x: "x \xB7 \u6C34\u5E73\u4F4D\u7F6E\u504F\u79FB\uFF08\u573A\u666F\u50CF\u7D20\uFF09\uFF1A\u753B\u5E03\u4E2D\u5FC3\u4E3A 0\uFF0C\u6B63\u6570\u5411\u53F3\u3002",
        y: "y \xB7 \u5782\u76F4\u4F4D\u7F6E\u504F\u79FB\uFF08\u573A\u666F\u50CF\u7D20\uFF09\uFF1A\u753B\u5E03\u4E2D\u5FC3\u4E3A 0\uFF0C\u6B63\u6570\u5411\u4E0B\u3002",
        scale: "scale \xB7 \u7F29\u653E\u500D\u6570\uFF1A1 = \u539F\u5C3A\u5BF8\uFF0C0.5 = \u4E00\u534A\uFF0C2 = \u4E24\u500D\uFF1B\u56F4\u7ED5 clip \u4E2D\u5FC3\u7F29\u653E\u3002",
        rotation: "rotation\xB0 \xB7 \u65CB\u8F6C\u89D2\u5EA6\uFF08\u5EA6\uFF09\uFF1A\u56F4\u7ED5 clip \u4E2D\u5FC3\uFF0C\u987A\u65F6\u9488\u4E3A\u6B63\u3002",
        z: "z \xB7 \u6DF1\u5EA6\u4F4D\u79FB\uFF08scene \u50CF\u7D20\uFF09\uFF1A\u6B63\u6570\u9760\u8FD1\u89C2\u4F17\uFF08\u900F\u89C6\u653E\u5927\uFF09\uFF0C\u8D1F\u6570\u8FDC\u79BB\u3002\u53EA\u5F71\u54CD\u6295\u5F71\uFF0C\u4E0D\u6539 clip \u53E0\u653E\u987A\u5E8F\u3002",
        rotationX: "rotationX \xB7 \u7ED5\u6C34\u5E73\u8F74\u4FEF\u4EF0\uFF08\u5EA6\uFF09\uFF1A\u6B63\u6570\u4E0A\u8FB9\u5411\u540E\u4EF0\u3002",
        rotationY: "rotationY \xB7 \u7ED5\u5782\u76F4\u8F74\u504F\u822A\uFF08\u5EA6\uFF09\uFF1A\u6B63\u503C\u5DE6\u4FA7\u9760\u8FD1\u3001\u53F3\u4FA7\u8FDC\u79BB\u3002",
        perspective: "perspective \xB7 \u900F\u89C6\u7126\u8DDD\uFF08scene \u50CF\u7D20\uFF0C\u9ED8\u8BA4 1200\uFF09\uFF1A\u8D8A\u5C0F\u900F\u89C6\u8D8A\u5F3A\uFF1B\u5FC5\u987B\u5927\u4E8E z + 1\uFF0C\u955C\u5934\u4E0D\u80FD\u8DD1\u5230\u5E73\u9762\u540E\u65B9\u3002",
        opacity: "opacity \xB7 \u4E0D\u900F\u660E\u5EA6\uFF1A0 = \u5B8C\u5168\u900F\u660E\uFF0C1 = \u5B8C\u5168\u4E0D\u900F\u660E\uFF1B\u9884\u89C8\u548C\u5BFC\u51FA\u90FD\u4F1A\u7528\u3002",
        loopVisual: "loop \xB7 \u5FAA\u73AF\u6A21\u5F0F\uFF1A\u6309\u8D44\u4EA7 loop = \u6CBF\u7528\u7D20\u6750\u81EA\u5E26\u8BBE\u7F6E\uFF1B\u5FAA\u73AF = \u5230\u7ED3\u5C3E\u7ED5\u56DE\u5F00\u5934\uFF1B\u5355\u6B21 = \u53EA\u64AD\u4E00\u904D\uFF0C\u4E4B\u540E\u672C\u6BB5\u65F6\u95F4\u4E0D\u518D\u7ED8\u5236\u3002",
        loopAudio: "\u5FAA\u73AF\u64AD\u653E\uFF1A\u52FE\u9009\u540E\u5728 clip \u7684 durationFrames \u5185\u53CD\u590D\u64AD\u653E\u6574\u6BB5\u97F3\u9891\uFF0C\u76F4\u5230\u672C\u6BB5\u7ED3\u675F\u3002",
        visible: "\u53EF\u89C1 \xB7 \u53D6\u6D88\u52FE\u9009\u540E\u6B64 clip \u4ECD\u5728\u65F6\u95F4\u7EBF\u4E0A\uFF0C\u4F46\u4E0D\u4F1A\u88AB\u7ED8\u5236\u6216\u8FDB\u6210\u7247\u3002",
        locked: "\u9501\u5B9A \xB7 \u9501\u5B9A\u540E\u53EF\u9632\u6B62\u8BEF\u5220\uFF08\u5220\u9664\u6309\u94AE\u7981\u7528\u3001\u670D\u52A1\u7AEF\u4E5F\u4F1A\u62D2\u7EDD\uFF09\uFF1B\u4E0D\u6539\u53D8\u6E32\u67D3\u3002\u89E3\u9501\u540E\u624D\u80FD\u5220\u9664\u3002"
      };
      function makeDraft(clip) {
        if (clip.kind === "audio") {
          return {
            startFrame: String(clip.startFrame),
            durationFrames: String(clip.durationFrames),
            inFrame: String(clip.inFrame),
            gainDb: String(clip.gainDb),
            loop: clip.loop === true
          };
        }
        return {
          startFrame: String(clip.startFrame),
          durationFrames: String(clip.durationFrames),
          inFrame: String(clip.asset && clip.asset.assetType === "video" ? clip.sourceInMs === void 0 ? 0 : clip.sourceInMs : clip.inFrame),
          speed: String(clip.speed),
          loop: String(clip.loop),
          x: String(clip.transform.x),
          y: String(clip.transform.y),
          scale: String(clip.transform.scale),
          rotation: String(clip.transform.rotation),
          z: String(clip.transform.z === void 0 ? 0 : clip.transform.z),
          rotationX: String(clip.transform.rotationX === void 0 ? 0 : clip.transform.rotationX),
          rotationY: String(clip.transform.rotationY === void 0 ? 0 : clip.transform.rotationY),
          perspective: String(clip.transform.perspective === void 0 ? 1200 : clip.transform.perspective),
          opacity: String(clip.opacity),
          visible: clip.visible !== false,
          locked: clip.locked === true
        };
      }
      function numberFromDraft(value, fallbackLabel) {
        const number = Number(value);
        if (String(value).trim() === "" || !Number.isFinite(number)) throw new Error(fallbackLabel + " \u9700\u8981\u6570\u5B57");
        return number;
      }
      function clipMotionAt(clip, frame) {
        if (!clip.motion || !Array.isArray(clip.motion.frames)) return null;
        return clip.motion.frames[frame - clip.startFrame] || null;
      }
      function clipDrawState(clip, frame) {
        if (clip.visible === false) return "hidden";
        if (frame < clip.startFrame) return "before";
        if (frame >= clip.startFrame + clip.durationFrames) return "after";
        const motion = clipMotionAt(clip, frame);
        const t2 = motion || clip.transform || {};
        const scale = t2.scale === void 0 ? 1 : Number(t2.scale);
        const opacity = motion && motion.opacity !== void 0 ? Number(motion.opacity) : clip.opacity === void 0 ? 1 : Number(clip.opacity);
        if (!(scale > 0)) return "scale0";
        if (!(opacity > 0)) return "opacity0";
        return "active";
      }
      function formatValue(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return "\u2014";
        return String(Math.round(n * 100) / 100);
      }

      // client/src/views/scene-25d.js
      var DEFAULT_PERSPECTIVE = 1200;
      function has25DTransform(t2) {
        return Boolean(t2) && (Math.abs(Number(t2.z) || 0) > 1e-9 || Math.abs(Number(t2.rotationX) || 0) > 1e-9 || Math.abs(Number(t2.rotationY) || 0) > 1e-9);
      }
      function projectPoint(localX, localY, t2, cw, ch) {
        const scale = t2.scale === void 0 ? 1 : Number(t2.scale);
        const rad = (value) => (Number(value) || 0) * Math.PI / 180;
        const zr = rad(t2.rotation);
        const xr = rad(t2.rotationX);
        const yr = rad(t2.rotationY);
        const x = localX * scale;
        const y = localY * scale;
        const x1 = x * Math.cos(zr) - y * Math.sin(zr);
        const y1 = x * Math.sin(zr) + y * Math.cos(zr);
        const x2 = x1 * Math.cos(yr);
        const z2 = -x1 * Math.sin(yr);
        const y3 = y1 * Math.cos(xr) - z2 * Math.sin(xr);
        const z3 = y1 * Math.sin(xr) + z2 * Math.cos(xr);
        const perspective = t2.perspective === void 0 ? DEFAULT_PERSPECTIVE : Number(t2.perspective);
        const depth = perspective - (z3 + (Number(t2.z) || 0));
        if (!(depth > 1e-9)) return null;
        const k = perspective / depth;
        return [cw / 2 + (x2 + (Number(t2.x) || 0)) * k, ch / 2 + (y3 + (Number(t2.y) || 0)) * k];
      }
      function drawTriangle(ctx, img, s0, s1, s2, d0, d1, d2) {
        const du1 = s1[0] - s0[0];
        const dv1 = s1[1] - s0[1];
        const du2 = s2[0] - s0[0];
        const dv2 = s2[1] - s0[1];
        const det = du1 * dv2 - du2 * dv1;
        if (Math.abs(det) < 1e-7) return;
        const dx1 = d1[0] - d0[0];
        const dy1 = d1[1] - d0[1];
        const dx2 = d2[0] - d0[0];
        const dy2 = d2[1] - d0[1];
        const a = (dx1 * dv2 - dx2 * dv1) / det;
        const c = (du1 * dx2 - du2 * dx1) / det;
        const b = (dy1 * dv2 - dy2 * dv1) / det;
        const d = (du1 * dy2 - du2 * dy1) / det;
        const e = d0[0] - a * s0[0] - c * s0[1];
        const f = d0[1] - b * s0[0] - d * s0[1];
        if (![a, b, c, d, e, f].every(Number.isFinite)) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(d0[0], d0[1]);
        ctx.lineTo(d1[0], d1[1]);
        ctx.lineTo(d2[0], d2[1]);
        ctx.closePath();
        ctx.clip();
        ctx.transform(a, b, c, d, e, f);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
      }
      function drawProjectedImage(ctx, img, t2, cw, ch, smooth) {
        const w = img.width;
        const h2 = img.height;
        if (!(w > 0) || !(h2 > 0)) return;
        ctx.imageSmoothingEnabled = smooth;
        const nx = 10;
        const ny = 10;
        const grid = [];
        for (let j = 0; j <= ny; j += 1) {
          const row = [];
          for (let i = 0; i <= nx; i += 1) {
            const u = i / nx * w;
            const v = j / ny * h2;
            row.push(projectPoint(u - w / 2, v - h2 / 2, t2, cw, ch));
          }
          grid.push(row);
        }
        for (let j = 0; j < ny; j += 1) {
          for (let i = 0; i < nx; i += 1) {
            const s00 = [i / nx * w, j / ny * h2];
            const s10 = [(i + 1) / nx * w, j / ny * h2];
            const s11 = [(i + 1) / nx * w, (j + 1) / ny * h2];
            const s01 = [i / nx * w, (j + 1) / ny * h2];
            const d00 = grid[j][i];
            const d10 = grid[j][i + 1];
            const d11 = grid[j + 1][i + 1];
            const d01 = grid[j + 1][i];
            if (!d00 || !d10 || !d11 || !d01) continue;
            drawTriangle(ctx, img, s00, s10, s11, d00, d10, d11);
            drawTriangle(ctx, img, s00, s11, s01, d00, d11, d01);
          }
        }
      }

      // lib/domain/scene-time.js
      function assertFps(fps, label = "fps") {
        const n = Number(fps);
        if (!Number.isInteger(n) || n < 1 || n > 120) throw new Error(label + " \u5FC5\u987B\u662F 1\u2013120 \u7684\u6574\u6570\uFF1A" + String(fps));
        return n;
      }
      function frameToSeconds(frame, fps) {
        return Number(frame) / assertFps(fps);
      }
      function formatSeconds(seconds, digits = 3) {
        const n = Number(seconds);
        return Number.isFinite(n) ? n.toFixed(digits) : "\u2014";
      }

      // client/src/views/SceneClipInspector.js
      function clipLabel(clip) {
        return String(clip.asset && (clip.asset.alias || clip.asset.name) || clip.assetId || clip.clipId);
      }
      function DraftField(props) {
        const S = props.S;
        return h("div", { style: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0 } }, [
          props.tip ? h(Tip, { S, text: props.tip }, h("span", { style: { ...S.hint, cursor: "help" } }, [props.label, h("span", { key: "i", style: { marginLeft: 3, color: S.muted }, "aria-hidden": "true" }, "\u24D8")])) : h("span", { style: S.hint }, props.label),
          h(Field, {
            S,
            value: props.value,
            placeholder: props.placeholder || "",
            style: { width: "100%" },
            onChange: (event) => props.onChange(event.target.value)
          })
        ]);
      }
      function TipMark(props) {
        return h(Tip, { S: props.S, text: props.text }, h("span", { "aria-label": props.label + " \u8BF4\u660E", style: { cursor: "help", color: props.S.muted, fontSize: props.S.fontXs } }, "\u24D8"));
      }
      function ClipInspector(props) {
        const S = props.S;
        const clip = props.clip;
        const baseline = JSON.stringify(makeDraft(clip));
        const [draft, setDraft] = React.useState(() => JSON.parse(baseline));
        React.useEffect(() => {
          setDraft(JSON.parse(baseline));
        }, [baseline]);
        const audio = clip.kind === "audio";
        const inspectorFps = Math.max(1, Number(props.fps) || 24);
        const draftStartSec = frameToSeconds(draft.startFrame, inspectorFps);
        const draftDurationSec = frameToSeconds(draft.durationFrames, inspectorFps);
        const set = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));
        const fail = (message) => {
          if (props.onMessage) props.onMessage(message);
        };
        const apply = () => {
          try {
            let patch;
            if (audio) {
              patch = {
                startFrame: numberFromDraft(draft.startFrame, "startFrame"),
                durationFrames: numberFromDraft(draft.durationFrames, "durationFrames"),
                ...clip.asset && clip.asset.assetType === "video" ? { sourceInMs: numberFromDraft(draft.inFrame, "sourceInMs") } : { inFrame: numberFromDraft(draft.inFrame, "inFrame") },
                gainDb: numberFromDraft(draft.gainDb, "gainDb"),
                loop: draft.loop === true
              };
            } else {
              patch = {
                startFrame: numberFromDraft(draft.startFrame, "startFrame"),
                durationFrames: numberFromDraft(draft.durationFrames, "durationFrames"),
                inFrame: numberFromDraft(draft.inFrame, "inFrame"),
                speed: numberFromDraft(draft.speed, "speed"),
                loop: draft.loop,
                opacity: numberFromDraft(draft.opacity, "opacity"),
                visible: draft.visible === true,
                locked: draft.locked === true,
                transform: {
                  x: numberFromDraft(draft.x, "x"),
                  y: numberFromDraft(draft.y, "y"),
                  scale: numberFromDraft(draft.scale, "scale"),
                  rotation: numberFromDraft(draft.rotation, "rotation"),
                  z: numberFromDraft(draft.z, "z"),
                  rotationX: numberFromDraft(draft.rotationX, "rotationX"),
                  rotationY: numberFromDraft(draft.rotationY, "rotationY"),
                  perspective: numberFromDraft(draft.perspective, "perspective")
                }
              };
            }
            if (props.onPatch) props.onPatch(clip.clipId, patch);
          } catch (failure) {
            fail(String(failure && failure.message || failure));
          }
        };
        const assetType = clip.asset ? clip.asset.assetType : "";
        const version = clip.version || {};
        const assetLine = clip.assetId + "@v" + clip.assetVersion + " \xB7 " + clipLabel(clip) + (assetType ? " \xB7 " + assetType : "");
        const motionFrames = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames : [];
        const motionNow = clip.motion && clip.kind !== "audio" && Number.isFinite(Number(props.frame)) ? motionFrames[Number(props.frame) - Number(clip.startFrame)] : null;
        return h("div", { key: "inspector", "data-probe": "scene-inspector", style: { borderLeft: S.borderWidth + " solid " + S.line, paddingLeft: S.space12, minWidth: 0, display: "flex", flexDirection: "column", gap: S.space8 } }, [
          h("div", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, (audio ? "\u266A \u97F3\u9891 clip" : "\u89C6\u89C9 clip") + " \xB7 " + clip.clipId),
          h("div", { key: "asset", style: { ...S.hint, wordBreak: "break-all" } }, assetLine),
          clip.motion ? h("div", { key: "motion-meta", "data-probe": "scene-clip-motion", style: { ...S.hint, color: S.muted } }, "\u52A8\u4F5C\u811A\u672C \xB7 " + String(clip.motion.file || "").split("/").pop() + " \xB7 " + (Array.isArray(clip.motion.frames) ? clip.motion.frames.length : 0) + " \u5E27 \xB7 \u8986\u76D6 transform/opacity") : null,
          motionNow ? h("div", { key: "motion-now", "data-probe": "scene-motion-now", style: { ...S.hint, padding: 6, border: S.borderWidth + " solid " + S.line, borderRadius: S.radiusXs, background: S.card, display: "flex", flexDirection: "column", gap: 2 } }, [
            h("span", { key: "h", style: { color: S.text, fontWeight: S.weightMedium } }, "\u5F53\u524D\u5E27 f" + props.frame + " \u6709\u6548\u503C"),
            h("span", { key: "v" }, "x " + formatValue(motionNow.x) + " \xB7 y " + formatValue(motionNow.y) + " \xB7 scale " + formatValue(motionNow.scale)),
            h("span", { key: "v2" }, "rotation " + formatValue(motionNow.rotation) + "\xB0 \xB7 opacity " + formatValue(motionNow.opacity)),
            motionNow.z || motionNow.rotationX || motionNow.rotationY || motionNow.perspective ? h("span", { key: "v3" }, "z " + formatValue(motionNow.z || 0) + " \xB7 rotX " + formatValue(motionNow.rotationX || 0) + "\xB0 \xB7 rotY " + formatValue(motionNow.rotationY || 0) + "\xB0 \xB7 perspective " + formatValue(motionNow.perspective === void 0 ? 1200 : motionNow.perspective)) : null,
            motionFrames.length > 1 ? h("span", { key: "r" }, "\u8DEF\u5F84 f" + clip.startFrame + "\u2192f" + (clip.startFrame + motionFrames.length - 1) + " \xB7 scale " + formatValue(motionFrames[0].scale) + "\u2192" + formatValue(motionFrames[motionFrames.length - 1].scale) + " \xB7 Canvas \u4E0A\u663E\u793A\u865A\u7EBF\u8DEF\u5F84") : null
          ]) : null,
          clip.motion && clip.motion.code ? h("details", { key: "motion-code", style: { ...S.hint } }, [
            h("summary", { key: "s", style: { cursor: "pointer" } }, "\u67E5\u770B\u52A8\u4F5C\u811A\u672C"),
            h("pre", { key: "c", style: { margin: "4px 0 0", padding: 6, background: S.card, border: S.borderWidth + " solid " + S.line, borderRadius: S.radiusXs, overflow: "auto", maxHeight: 190, fontSize: S.fontXs, lineHeight: S.lhBody } }, String(clip.motion.code || ""))
          ]) : null,
          clip.problems && clip.problems.length ? h("div", { key: "problems", style: { ...S.hint, color: S.danger } }, "\u26A0 " + clip.problems.join("\uFF1B")) : null,
          h("div", { key: "time-fields", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space8 + "px " + S.space8 + "px" } }, [
            h(DraftField, { S, key: "sf", label: "startFrame", tip: CLIP_TIPS.startFrame, value: draft.startFrame, onChange: (value) => set("startFrame", value.replace(/[^0-9-]/g, "")) }),
            h(DraftField, { S, key: "df", label: "durationFrames", tip: CLIP_TIPS.durationFrames, value: draft.durationFrames, onChange: (value) => set("durationFrames", value.replace(/[^0-9-]/g, "")) }),
            h(DraftField, { S, key: "if", label: clip.asset && clip.asset.assetType === "video" ? "sourceInMs" : "inFrame", tip: clip.asset && clip.asset.assetType === "video" ? CLIP_TIPS.sourceInMs : CLIP_TIPS.inFrame, value: draft.inFrame, onChange: (value) => set("inFrame", clip.asset && clip.asset.assetType === "video" ? value.replace(/[^0-9.-]/g, "") : value.replace(/[^0-9-]/g, "")) }),
            ...audio ? [h(DraftField, { S, key: "gain", label: "gainDb", tip: CLIP_TIPS.gainDb, value: draft.gainDb, onChange: (value) => set("gainDb", value.replace(/[^0-9.-]/g, "")) })] : [h(DraftField, { S, key: "speed", label: "speed", tip: CLIP_TIPS.speed, value: draft.speed, onChange: (value) => set("speed", value.replace(/[^0-9.-]/g, "")) })]
          ]),
          h(
            "div",
            { key: "time-sec", "data-probe": "scene-time-sec", style: S.hint },
            "\u6309\u79D2\uFF1A" + formatSeconds(draftStartSec) + "s \u2192 " + formatSeconds(draftStartSec + draftDurationSec) + "s\uFF08" + formatSeconds(draftDurationSec) + "s\uFF0C" + inspectorFps + "fps\uFF09"
          ),
          audio ? h("div", { key: "audio-controls", style: { display: "flex", flexDirection: "column", gap: 4 } }, [
            h("span", { key: "ll", style: { ...S.hint, display: "inline-flex", alignItems: "center", gap: 4 } }, ["loop", h(TipMark, { key: "tip", S, text: CLIP_TIPS.loopAudio, label: "loop" })]),
            h(Checkbox, { key: "lp", S, checked: draft.loop === true, onChange: () => set("loop", !draft.loop) }, "\u5FAA\u73AF\u64AD\u653E"),
            h("div", { key: "facts", style: S.hint }, version.durationMs ? "\u7D20\u6750 " + (Number(version.durationMs) / 1e3).toFixed(2) + "s \xB7 " + Number(version.sampleRate || 0) + "Hz \xB7 " + Number(version.channels || 0) + "ch" : "\u672A\u8BFB\u5230\u97F3\u9891\u65F6\u957F")
          ]) : h("div", { key: "visual-controls", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "transform", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space8 + "px " + S.space8 + "px" } }, [
              h(DraftField, { S, key: "x", label: "x", tip: CLIP_TIPS.x, value: draft.x, onChange: (value) => set("x", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "y", label: "y", tip: CLIP_TIPS.y, value: draft.y, onChange: (value) => set("y", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "scale", label: "scale", tip: CLIP_TIPS.scale, value: draft.scale, onChange: (value) => set("scale", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "rot", label: "rotation\xB0", tip: CLIP_TIPS.rotation, value: draft.rotation, onChange: (value) => set("rotation", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "op", label: "opacity (0\u20131)", tip: CLIP_TIPS.opacity, value: draft.opacity, onChange: (value) => set("opacity", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "z", label: "z \xB7 \u6DF1\u5EA6", tip: CLIP_TIPS.z, value: draft.z, onChange: (value) => set("z", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "rx", label: "rotationX\xB0 \xB7 \u4FEF\u4EF0", tip: CLIP_TIPS.rotationX, value: draft.rotationX, onChange: (value) => set("rotationX", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "ry", label: "rotationY\xB0 \xB7 \u504F\u822A", tip: CLIP_TIPS.rotationY, value: draft.rotationY, onChange: (value) => set("rotationY", value.replace(/[^0-9.-]/g, "")) }),
              h(DraftField, { S, key: "persp", label: "perspective \xB7 \u900F\u89C6", tip: CLIP_TIPS.perspective, value: draft.perspective, onChange: (value) => set("perspective", value.replace(/[^0-9.-]/g, "")) })
            ]),
            h("div", { key: "loop-row", style: { display: "flex", flexDirection: "column", gap: 2 } }, [
              h("span", { key: "ll", style: { ...S.hint, display: "inline-flex", alignItems: "center", gap: 4 } }, ["loop", h(TipMark, { key: "tip", S, text: CLIP_TIPS.loopVisual, label: "loop" })]),
              h(Select, { S, value: draft.loop, options: [{ value: "inherit", label: "\u6309\u8D44\u4EA7 loop" }, { value: "loop", label: "\u5FAA\u73AF" }, { value: "once", label: "\u5355\u6B21" }], onChange: (value) => set("loop", String(value)) })
            ]),
            h("div", { key: "flags", style: { display: "flex", gap: S.space12, alignItems: "center" } }, [
              h("span", { key: "vis", style: { display: "inline-flex", alignItems: "center", gap: 3 } }, [
                h(Checkbox, { key: "c", S, checked: draft.visible === true, onChange: () => set("visible", !draft.visible) }, "\u53EF\u89C1"),
                h(TipMark, { key: "tip", S, text: CLIP_TIPS.visible, label: "\u53EF\u89C1" })
              ]),
              h("span", { key: "lock", style: { display: "inline-flex", alignItems: "center", gap: 3 } }, [
                h(Checkbox, { key: "c", S, checked: draft.locked === true, onChange: () => set("locked", !draft.locked) }, "\u9501\u5B9A"),
                h(TipMark, { key: "tip", S, text: CLIP_TIPS.locked, label: "\u9501\u5B9A" })
              ])
            ])
          ]),
          h("div", { key: "apply-row", style: { display: "flex", gap: 6, flexWrap: "wrap" } }, [
            h(Btn, { key: "apply", variant: "primary", disabled: props.busy, "data-probe": "scene-clip-apply", onClick: apply }, "\u5E94\u7528 clip \u6539\u52A8"),
            h(Btn, { key: "remove", variant: "mini", disabled: props.busy || clip.locked === true, "data-probe": "scene-clip-remove", onClick: () => {
              if (props.onRemove) props.onRemove(clip.clipId);
            } }, "\u5220\u9664 clip"),
            !audio && props.canMoveUp ? h(Btn, { key: "up", variant: "mini", disabled: props.busy, "data-probe": "scene-clip-up", onClick: () => props.onMove(clip.clipId, 1) }, "\u4E0A\u79FB\u4E00\u5C42") : null,
            !audio && props.canMoveDown ? h(Btn, { key: "down", variant: "mini", disabled: props.busy, "data-probe": "scene-clip-down", onClick: () => props.onMove(clip.clipId, -1) }, "\u4E0B\u79FB\u4E00\u5C42") : null
          ])
        ]);
      }

      // client/src/views/SceneSettingsForm.js
      function parseIntIn(value, min, max) {
        const n = Number(value);
        return Number.isInteger(n) && n >= min && n <= max ? n : 0;
      }
      function parseBackground(value) {
        const text = String(value || "").trim();
        if (text === "transparent" || /^#[0-9a-f]{6}$/i.test(text)) return text.toLowerCase();
        return "";
      }
      function SceneSettingsForm(props) {
        const S = props.S;
        const api = props.api;
        const canvas = props.canvas || { w: 512, h: 512 };
        const [w, setW] = React.useState(String(canvas.w || ""));
        const [heightValue, setHeightValue] = React.useState(String(canvas.h || ""));
        const [fpsValue, setFpsValue] = React.useState(String(props.fps || ""));
        const [durationValue, setDurationValue] = React.useState(String(props.durationFrames || ""));
        const [backgroundValue, setBackgroundValue] = React.useState(String(props.background || "transparent"));
        const [busy, setBusy] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const [err, setErr] = React.useState("");
        React.useEffect(() => {
          setW(String(canvas.w || ""));
          setHeightValue(String(canvas.h || ""));
          setFpsValue(String(props.fps || ""));
          setDurationValue(String(props.durationFrames || ""));
          setBackgroundValue(String(props.background || "transparent"));
        }, [canvas.w, canvas.h, props.fps, props.durationFrames, props.background]);
        const nextW = parseIntIn(w, 16, 8192);
        const nextH = parseIntIn(heightValue, 16, 8192);
        const nextFps = parseIntIn(fpsValue, 1, 120);
        const nextDuration = parseIntIn(durationValue, 1, 1e5);
        const nextBackground = parseBackground(backgroundValue);
        const valid = nextW > 0 && nextH > 0 && nextFps > 0 && nextDuration > 0 && Boolean(nextBackground);
        const canvasChanged = valid && (nextW !== Number(canvas.w) || nextH !== Number(canvas.h));
        const scenePatch = valid ? {
          ...nextFps !== Number(props.fps) ? { fps: nextFps } : {},
          ...nextDuration !== Number(props.durationFrames) ? { durationFrames: nextDuration } : {},
          ...nextBackground !== String(props.background || "") ? { background: nextBackground } : {}
        } : {};
        const sceneChanged = Object.keys(scenePatch).length > 0;
        const changed = canvasChanged || sceneChanged;
        const reset = () => {
          setW(String(canvas.w || ""));
          setHeightValue(String(canvas.h || ""));
          setFpsValue(String(props.fps || ""));
          setDurationValue(String(props.durationFrames || ""));
          setBackgroundValue(String(props.background || "transparent"));
          setMsg("");
          setErr("");
        };
        const apply = async () => {
          if (!valid || !changed || busy || props.disabled) return;
          setBusy(true);
          setMsg("");
          setErr("");
          if (props.onBusyChange) props.onBusyChange(true);
          try {
            if (canvasChanged) {
              const response = await api.post("canvas", { session: props.session, taskId: props.taskId, canvas: { w: nextW, h: nextH } });
              if (response && response.error) throw new Error(response.error);
            }
            if (sceneChanged) {
              const response = await api.post("scene", {
                session: props.session,
                taskId: props.taskId,
                ops: [{ op: "set_scene", ...scenePatch }],
                expectedSceneRevision: props.sceneRevision
              });
              if (response && response.error) throw new Error(response.error);
            }
            if (props.onReload) await props.onReload();
            setMsg("\u5DF2\u66F4\u65B0\u573A\u666F\u8BBE\u7F6E\uFF1B\u65E7\u786E\u8BA4/\u5BFC\u51FA\u4F1A\u6309\u65B0\u5185\u5BB9\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4\u540E\u518D\u5BFC\u51FA\u3002");
          } catch (failure) {
            setErr(String(failure && failure.message || failure));
            if (props.onReload) await props.onReload();
          } finally {
            setBusy(false);
            if (props.onBusyChange) props.onBusyChange(false);
          }
        };
        const field = (key, label, value, onChange, attrs) => h("div", { key, style: { display: "flex", flexDirection: "column", gap: 3, minWidth: 0 } }, [
          h("span", { key: "l", style: S.hint }, label),
          h(Field, { S, value, onChange: (event) => {
            onChange(event.target.value);
            setMsg("");
            setErr("");
          }, ...attrs })
        ]);
        return h("div", {
          "data-probe": "scene-settings",
          style: { borderTop: S.borderWidth + " solid " + S.line, paddingTop: S.space8, display: "flex", flexDirection: "column", gap: S.space8 }
        }, [
          h("div", { key: "title-row", style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, [
            h("span", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u573A\u666F\u8BBE\u7F6E"),
            h("span", { key: "hint", style: S.hint }, "\u753B\u5E03 / \u5E27\u7387 / \u65F6\u957F / \u80CC\u666F"),
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h(Btn, { key: "reset", variant: "mini", disabled: busy || props.disabled || !changed, onClick: reset }, "\u6062\u590D"),
            h(Btn, { key: "apply", variant: "default", disabled: busy || props.disabled || !valid || !changed, "data-probe": "scene-settings-apply", onClick: () => {
              void apply();
            } }, busy ? "\u5E94\u7528\u4E2D\u2026" : "\u5E94\u7528\u8BBE\u7F6E")
          ]),
          h("div", { key: "grid", style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: S.space8 } }, [
            field("w", "\u753B\u5E03\u5BBD\uFF0816\u20138192\uFF09", w, setW, { type: "number", min: 16, max: 8192, "data-probe": "scene-setting-width", placeholder: "1920" }),
            field("h", "\u753B\u5E03\u9AD8\uFF0816\u20138192\uFF09", heightValue, setHeightValue, { type: "number", min: 16, max: 8192, "data-probe": "scene-setting-height", placeholder: "1080" }),
            field("fps", "\u5E27\u7387 fps\uFF081\u2013120\uFF09", fpsValue, setFpsValue, { type: "number", min: 1, max: 120, "data-probe": "scene-setting-fps", placeholder: "24" }),
            field("dur", "\u603B\u5E27\u6570\uFF081\u2013100000\uFF09", durationValue, setDurationValue, { type: "number", min: 1, max: 1e5, "data-probe": "scene-setting-duration", placeholder: "120" })
          ]),
          h("div", { key: "bgrow", style: { display: "flex", flexDirection: "column", gap: 3 } }, [
            h("span", { key: "l", style: S.hint }, "\u80CC\u666F\uFF08transparent \u6216 #rrggbb\uFF09"),
            h("div", { key: "bg-line", style: { display: "flex", alignItems: "center", gap: 6 } }, [
              h(Field, {
                S,
                value: backgroundValue,
                "data-probe": "scene-setting-background",
                placeholder: "transparent \u6216 #000000",
                onChange: (event) => {
                  setBackgroundValue(event.target.value);
                  setMsg("");
                  setErr("");
                },
                style: { flex: "1 1 auto", minWidth: 0 }
              }),
              h("span", { key: "swatch", title: "\u80CC\u666F\u8272\u9884\u89C8", style: { width: 24, height: 24, flex: "0 0 auto", borderRadius: S.radiusSm, border: S.borderWidth + " solid " + S.line2, background: nextBackground === "transparent" ? S.checkerSmall : nextBackground || "transparent" } })
            ])
          ]),
          h("div", { key: "note", style: { ...S.hint, lineHeight: S.lhBody, color: S.warn } }, "\u6539\u52A8\u753B\u5E03\u6216\u573A\u666F\u89C4\u683C\u540E\uFF0C\u65E7\u786E\u8BA4/\u5BFC\u51FA/\u4EA4\u4ED8\u4F1A\u8FC7\u671F\uFF1B\u753B\u5E03\u4E0D\u7F29\u653E\u5DF2\u6709 clip\uFF0C\u8D85\u51FA\u90E8\u5206\u4F1A\u88AB\u88C1\u526A\u3002"),
          !valid ? h("div", { key: "invalid", style: { ...S.hint, color: S.danger } }, "\u753B\u5E03 16\u20138192 \u6574\u6570\uFF1Bfps 1\u2013120 \u6574\u6570\uFF1B\u603B\u5E27\u6570 1\u2013100000 \u6574\u6570\uFF1B\u80CC\u666F\u4EC5 transparent \u6216 #rrggbb\u3002") : null,
          err ? h("div", { key: "err", style: { ...S.hint, color: S.danger, lineHeight: S.lhBody } }, err) : null,
          msg ? h("div", { key: "msg", style: { ...S.hint, color: S.ok, lineHeight: S.lhBody } }, msg) : null
        ].filter(Boolean));
      }

      // client/src/views/SceneTaskView.js
      function drawSceneCodeOps(ctx, ops) {
        if (!Array.isArray(ops)) return;
        for (const op of ops) {
          if (!op || typeof op !== "object") continue;
          const alpha = Number(op.alpha === void 0 ? 1 : op.alpha);
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
          const width = Math.max(1, Number(op.strokeWidth || 1));
          if (op.type === "rect") {
            if (op.fill) {
              ctx.fillStyle = op.fill;
              ctx.fillRect(op.x, op.y, op.w, op.h);
            }
            if (op.stroke) {
              ctx.strokeStyle = op.stroke;
              ctx.lineWidth = width;
              ctx.strokeRect(op.x, op.y, op.w, op.h);
            }
          } else if (op.type === "circle") {
            ctx.beginPath();
            ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
            if (op.fill) {
              ctx.fillStyle = op.fill;
              ctx.fill();
            }
            if (op.stroke) {
              ctx.strokeStyle = op.stroke;
              ctx.lineWidth = width;
              ctx.stroke();
            }
          } else if (op.type === "line") {
            ctx.beginPath();
            ctx.moveTo(op.x1, op.y1);
            ctx.lineTo(op.x2, op.y2);
            ctx.strokeStyle = op.stroke;
            ctx.lineWidth = width;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.stroke();
          } else if (op.type === "polygon" || op.type === "polyline") {
            const points = Array.isArray(op.points) ? op.points : [];
            if (points.length) {
              ctx.beginPath();
              ctx.moveTo(points[0][0], points[0][1]);
              for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
              if (op.type === "polygon") ctx.closePath();
              if (op.fill) {
                ctx.fillStyle = op.fill;
                ctx.fill();
              }
              if (op.stroke) {
                ctx.strokeStyle = op.stroke;
                ctx.lineWidth = width;
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                ctx.stroke();
              }
            }
          } else if (op.type === "text") {
            ctx.font = (op.weight === "bold" ? "bold " : "") + Number(op.size) + "px " + String(op.font || "sans-serif");
            ctx.textBaseline = "top";
            ctx.textAlign = String(op.align || "left");
            ctx.fillStyle = String(op.color || "#ffffff");
            String(op.text || "").split("\n").forEach((line, index) => {
              ctx.fillText(line, Number(op.x), Number(op.y) + index * Number(op.size) * 1.2);
            });
          }
          ctx.restore();
        }
      }
      function actorStateFrame(actor, stateName, stateFrame, fps) {
        const state = actor && actor.states ? actor.states[stateName] : null;
        if (!state || !state.resolved) return null;
        const frames = Array.isArray(state.resolved.frames) ? state.resolved.frames : [];
        if (!frames.length) return null;
        const count = frames.length;
        const sourceFps = Number(state.resolved.fps) || fps;
        const looping = state.loop === "loop" || state.loop !== "once" && state.resolved.loop !== false;
        let at = Math.floor(Number(stateFrame) * sourceFps / fps);
        at = looping ? (at % count + count) % count : Math.max(0, Math.min(count - 1, at));
        return frames[at] || null;
      }
      function SceneTaskView(props) {
        const S = props.S;
        const api = props.api;
        const session = props.session;
        const taskId = props.taskId;
        const detail = props.detail;
        const scene = detail.sceneTask || {};
        const fps = Math.max(1, Number(scene.fps) || 24);
        const duration = Math.max(1, Number(scene.durationFrames) || 1);
        const clips = Array.isArray(scene.clips) ? scene.clips : [];
        const audioClips = Array.isArray(scene.audioClips) ? scene.audioClips : [];
        const codeLayers = Array.isArray(scene.codeLayers) ? scene.codeLayers : [];
        const actors = Array.isArray(scene.actors) ? scene.actors : [];
        const actorClips = Array.isArray(scene.actorClips) ? scene.actorClips : [];
        const actorProblems = Array.isArray(scene.actorProblems) ? scene.actorProblems : [];
        const lipTracks = Array.isArray(scene.lipTracks) ? scene.lipTracks : [];
        const motionCount = clips.filter((clip) => clip.motion).length;
        const available = Array.isArray(scene.availableAssets) ? scene.availableAssets : [];
        const [frame, setFrame] = React.useState(0);
        const [playing, setPlaying] = React.useState(false);
        const [selectedId, setSelectedId] = React.useState("");
        const [assetToAdd, setAssetToAdd] = React.useState("");
        const [busy, setBusy] = React.useState("");
        const [message, setMessage] = React.useState("");
        const [tone, setTone] = React.useState("info");
        const [codeError, setCodeError] = React.useState("");
        const audioRefs = React.useRef(/* @__PURE__ */ new Map());
        const canvasRef = React.useRef(null);
        const imageCache = React.useRef(/* @__PURE__ */ new Map());
        const codeCache = React.useRef(/* @__PURE__ */ new Map());
        const [imageTick, setImageTick] = React.useState(0);
        const [dragPreview, setDragPreview] = React.useState(null);
        const [openSections, setOpenSections] = React.useState({ layers: true });
        const dragRef = React.useRef(null);
        const allClips = clips.concat(audioClips);
        const selected = allClips.find((clip) => clip.clipId === selectedId) || null;
        const safeFrame = Math.min(Math.max(0, frame), duration - 1);
        const confirmed = Boolean(detail.confirm && detail.confirm.confirmed);
        const decision = detail.confirm && detail.confirm.decision ? detail.confirm.decision : null;
        const decisions = (detail.decisions || []).filter((item) => item && item.kind === "scene");
        const stageOf = (id) => (detail.stages || []).find((stage2) => stage2.id === id) || { results: [] };
        const exports = stageOf("export").results || [];
        const delivers = stageOf("deliver").results || [];
        const { selectedExport, selectedExportId, setSelectedExportId, exportCurrent, deliveredCurrent, selectedDeliver } = useExportSelection(exports, confirmed, detail.confirm && detail.confirm.digest, delivers);
        const sceneRevision = Number(scene.revision || 0);
        React.useEffect(() => {
          if (!playing) return void 0;
          const timer = setInterval(() => {
            setFrame((previous) => {
              if (previous + 1 >= duration) {
                setPlaying(false);
                return duration - 1;
              }
              return previous + 1;
            });
          }, Math.max(16, 1e3 / fps));
          return () => clearInterval(timer);
        }, [playing, fps, duration]);
        React.useEffect(() => {
          setFrame((previous) => Math.min(previous, duration - 1));
        }, [duration]);
        React.useEffect(() => {
          setMessage("");
          setBusy("");
          setFrame(0);
          setPlaying(false);
          setSelectedId("");
          setAssetToAdd("");
          setDragPreview(null);
          setOpenSections({ layers: true });
          dragRef.current = null;
        }, [taskId]);
        React.useEffect(() => {
          imageCache.current.clear();
          codeCache.current.clear();
          setImageTick(0);
          setCodeError("");
        }, [taskId]);
        React.useEffect(() => {
          if (selectedId && !allClips.some((clip) => clip.clipId === selectedId)) setSelectedId("");
        }, [selectedId, detail]);
        React.useEffect(() => {
          for (const clip of audioClips) {
            const el = audioRefs.current.get(clip.clipId);
            if (!el) continue;
            el.volume = Math.min(1, Math.max(0, Math.pow(10, (Number(clip.gainDb) || 0) / 20)));
            const local = safeFrame - Number(clip.startFrame);
            const naturalSeconds = Number(clip.version && clip.version.durationMs || 0) / 1e3;
            const target = (Number(clip.inFrame) || 0) / fps + local / fps;
            const inClip = local >= 0 && local < Number(clip.durationFrames);
            const pastNatural = !clip.loop && naturalSeconds > 0 && target >= naturalSeconds;
            if (playing && inClip && !pastNatural) {
              const wanted = clip.loop && Number.isFinite(el.duration) && el.duration > 0 ? target % el.duration : target;
              if (el.paused) {
                try {
                  el.currentTime = wanted;
                  void el.play().catch(() => {
                  });
                } catch (error) {
                }
              } else if (Math.abs(el.currentTime - wanted) > 0.25) {
                try {
                  el.currentTime = wanted;
                } catch (error) {
                }
              }
            } else if (!el.paused) el.pause();
          }
        }, [safeFrame, playing, fps, audioClips]);
        const reload = async () => {
          if (props.reload) await props.reload();
          if (props.onChanged) props.onChanged();
        };
        const showMessage = (text, nextTone = "info") => {
          setMessage(text);
          setTone(nextTone);
        };
        const post = async (which, body, okMessage) => {
          setBusy(which);
          setMessage("");
          try {
            const response = await api.post(which === "confirm" ? "confirm" : which === "export" ? "export" : "deliver", { session, taskId, ...body });
            if (response && response.error) throw new Error(response.error);
            setTone("ok");
            setMessage(okMessage(response || {}));
            await reload();
            return response;
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
            return null;
          } finally {
            setBusy("");
          }
        };
        const applyOps = async (ops, okText, after = null) => {
          setBusy("scene");
          setMessage("");
          try {
            const response = await api.post("scene", { session, taskId, ops, expectedSceneRevision: sceneRevision });
            if (response && response.error) throw new Error(response.error);
            setTone("ok");
            setMessage(typeof okText === "function" ? okText(response || {}) : String(okText || ""));
            await reload();
            if (after) after(response || {});
            return response;
          } catch (failure) {
            setTone("danger");
            setMessage(String(failure && failure.message || failure));
            return null;
          } finally {
            setBusy("");
          }
        };
        const sendActorEvent = (actorId, event) => {
          const atFrame = safeFrame;
          void applyOps([{ op: "add_event", actorId, event, atFrame }], "\u5DF2\u52A0\u4E8B\u4EF6 @" + atFrame + " \u2192 " + actorId + " \xB7 " + event);
        };
        const onConfirm = () => post("confirm", { note: "\u9762\u677F\u786E\u8BA4\uFF1A\u573A\u666F " + clips.length + " \u89C6\u89C9 clip + " + audioClips.length + " \u97F3\u9891 clip" + (codeLayers.length ? " + " + codeLayers.length + " \u4EE3\u7801\u5C42" : "") + (actorClips.length ? " + " + actorClips.length + " actor clip" : "") }, (response) => "\u5DF2\u786E\u8BA4 " + String(response.decision && response.decision.id || ""));
        const onExport = () => post("export", {}, (response) => "\u5DF2\u5BFC\u51FA " + String(response.exportId || "") + " \xB7 " + String(response.fileCount || 0) + " \u4E2A\u6587\u4EF6");
        const onDeliver = () => post("deliver", { note: "\u9762\u677F\u4EA4\u4ED8", exportId: selectedExport && selectedExport.id || "" }, (response) => "\u5DF2\u4EA4\u4ED8 " + String(response.id || "") + " \u2192 " + String(response.dir || ""));
        const copyHandoff = async () => {
          const lines = [
            "[asset-studio] \u5BFC\u6F14\u53F0 \xB7 " + taskId + " \xB7 revision " + sceneRevision,
            "\u5DE5\u4F5C\u533A\uFF1A" + String(props.workspaceDir || "?"),
            "\u4EFB\u52A1\uFF1A" + taskId,
            "\u5BFC\u6F14\u53F0\uFF1Ascene \xB7 \u5F53\u524D\u5E27 " + safeFrame + " / " + (duration - 1) + " \xB7 revision " + sceneRevision
          ];
          if (selected) lines.push("\u9009\u4E2D\uFF1A" + selected.clipId + " \xB7 " + clipLabel(selected));
          lines.push("\u9700\u6C42\uFF1A");
          const ok = typeof props.copyText === "function" ? await props.copyText(lines.join("\n")) : false;
          showMessage(ok ? "\u5DF2\u590D\u5236\u4EA4\u63A5\u6587\u672C\uFF1A\u53BB\u5BF9\u8BDD\u91CC\u7C98\u8D34\uFF0C\u5728\u300C\u9700\u6C42\uFF1A\u300D\u540E\u9762\u8865\u4E0A\u4F60\u7684\u8981\u6C42" : "\u590D\u5236\u5931\u8D25\uFF1A\u8BF7\u624B\u52A8\u590D\u5236\u4EA4\u63A5\u6587\u672C", ok ? "ok" : "danger");
        };
        const openStage = (id) => {
          setOpenSections((prev) => ({ ...prev, [id]: true }));
          try {
            const node = document.querySelector('[data-ls-stage="' + id + '"]');
            if (node && node.scrollIntoView) node.scrollIntoView({ block: "start", behavior: "smooth" });
          } catch (error) {
          }
        };
        const nextAction = detail.progress && detail.progress.next ? detail.progress.next : null;
        const headerNext = nextAction ? {
          label: nextAction.label,
          onClick: () => {
            if (nextAction.id === "confirm") void onConfirm();
            else if (nextAction.id === "export") void onExport();
            else if (nextAction.id === "deliver") void onDeliver();
            else openStage(nextAction.label === "\u6DFB\u52A0 clip" ? "input" : "layers");
          }
        } : null;
        const patchClip = (clipId, patch) => applyOps([{ op: "update_clip", clipId, patch }], "\u5DF2\u5E94\u7528 clip \u6539\u52A8\uFF08\u65E7\u786E\u8BA4\u82E5\u5DF2\u8FC7\u671F\u4F1A\u91CD\u65B0\u663E\u793A\u4E3A\u5F85\u786E\u8BA4\uFF09");
        const removeClip = (clipId) => {
          setPlaying(false);
          void applyOps([{ op: "remove_clip", clipId }], (response) => "\u5DF2\u5220\u9664 " + clipId, () => setSelectedId(""));
        };
        const moveClip = (clipId, delta) => {
          const index = clips.findIndex((clip) => clip.clipId === clipId);
          if (index < 0) return;
          const next = index + delta;
          if (next < 0 || next >= clips.length) return;
          void applyOps([{ op: "reorder_clip", clipId, toIndex: next }], "\u5DF2\u8C03\u6574\u53E0\u653E\u987A\u5E8F");
        };
        const addClip = async () => {
          if (!assetToAdd) return;
          setPlaying(false);
          await applyOps([{ op: "add_clip", assetId: assetToAdd, startFrame: safeFrame }], (response) => "\u5DF2\u6DFB\u52A0 clip\uFF08r" + String(response.sceneRevision || "?") + "\uFF09\uFF0C\u53EF\u4ECE\u53F3\u4FA7\u7EE7\u7EED\u8C03", (response) => {
            const changed = Array.isArray(response.changed) ? response.changed.find((item) => String(item).startsWith("add_clip ")) : "";
            if (changed) setSelectedId(String(changed).slice("add_clip ".length));
          });
        };
        const assetOptions = [{ value: "", label: "\u4ECE\u8D44\u4EA7\u6C60\u9009\u7D20\u6750\u2026" }].concat(available.map((asset) => ({
          value: asset.id,
          label: (asset.assetType === "audio" ? "\u266A \u97F3\u9891" : asset.assetType === "sprite" ? "\u7CBE\u7075" : asset.assetType === "video" ? "\u25B6 \u89C6\u9891" : "\u56FE\u7247") + " \xB7 " + asset.id + " \xB7 " + String(asset.alias || asset.name || "") + ((asset.assetType === "audio" || asset.assetType === "video") && asset.durationMs ? " \xB7 " + (Number(asset.durationMs) / 1e3).toFixed(2) + "s" : asset.assetType === "sprite" ? " \xB7 " + asset.frameCount + " \u5E27" : "")
        })));
        const stageDraws = [];
        for (let index = 0; index < clips.length; index += 1) {
          const clip = clips[index];
          if (clip.visible === false) continue;
          if (safeFrame < clip.startFrame || safeFrame >= clip.startFrame + clip.durationFrames) continue;
          if (clip.asset && clip.asset.assetType === "sprite" ? !(Array.isArray(clip.frames) && clip.frames.length > 0) : !clip.fileAbs) continue;
          let src = "";
          if (clip.asset && clip.asset.assetType === "sprite") {
            const frames = Array.isArray(clip.frames) ? clip.frames : [];
            if (frames.length) {
              const sourceFps = Number(clip.version && clip.version.fps) || fps;
              let at = Number(clip.inFrame || 0) + Math.floor((safeFrame - clip.startFrame) * Number(clip.speed || 1) * sourceFps / fps);
              const loops = clip.loop === "loop" || clip.loop === "inherit" && clip.version && clip.version.loop !== false;
              if (loops) at = (at % frames.length + frames.length) % frames.length;
              if (at >= 0 && at < frames.length) {
                const imageFrame = frames[at];
                if (imageFrame && imageFrame.exists !== false && imageFrame.abs) src = api.image(imageFrame.abs, imageFrame.sha256 || String(at));
              }
            }
          } else if (clip.asset && clip.asset.assetType === "video") {
            const local = safeFrame - clip.startFrame;
            const videoPath = Array.isArray(clip.videoFrames) ? clip.videoFrames[local] : "";
            if (videoPath) src = api.image(videoPath, "");
          } else {
            src = api.image(clip.fileAbs, clip.version && clip.version.sha256 || String(clip.assetVersion || ""));
          }
          if (!src) continue;
          const motion = clip.motion && Array.isArray(clip.motion.frames) ? clip.motion.frames[safeFrame - clip.startFrame] : null;
          const t2 = motion || clip.transform || {};
          const scale = t2.scale === void 0 ? 1 : Number(t2.scale);
          const drawOpacity = motion && motion.opacity !== void 0 ? Number(motion.opacity) : clip.opacity === void 0 ? 1 : Number(clip.opacity);
          if (!(scale > 0) || !(drawOpacity > 0)) continue;
          const dragging = dragPreview && dragPreview.clipId === clip.clipId;
          stageDraws.push({
            clipId: clip.clipId,
            src,
            index,
            x: dragging ? dragPreview.x : Number(t2.x || 0),
            y: dragging ? dragPreview.y : Number(t2.y || 0),
            rotation: Number(t2.rotation || 0),
            scale,
            opacity: drawOpacity,
            smooth: !(clip.asset && clip.asset.assetType === "sprite"),
            ...has25DTransform(t2) ? { depth: true, z: Number(t2.z) || 0, rotationX: Number(t2.rotationX) || 0, rotationY: Number(t2.rotationY) || 0, perspective: t2.perspective === void 0 ? 1200 : Number(t2.perspective) } : {}
          });
        }
        for (let actorIndex = 0; actorIndex < actorClips.length; actorIndex += 1) {
          const actorClip = actorClips[actorIndex];
          if (actorClip.visible === false) continue;
          const local = safeFrame - Number(actorClip.startFrame);
          const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null;
          if (!step) continue;
          const actor = actors.find((item) => item.actorId === actorClip.actorId);
          const imageFrame = actorStateFrame(actor, step.state, step.stateFrame, fps);
          if (!imageFrame || imageFrame.exists === false || !imageFrame.abs) continue;
          const t2 = actorClip.transform || {};
          stageDraws.push({
            clipId: "actor:" + actorClip.actorClipId,
            src: api.image(imageFrame.abs, imageFrame.sha256 || String(imageFrame.index)),
            index: clips.length + actorIndex,
            x: Number(t2.x || 0),
            y: Number(t2.y || 0),
            rotation: Number(t2.rotation || 0),
            scale: Number(t2.scale || 1),
            opacity: actorClip.opacity === void 0 ? 1 : Number(actorClip.opacity),
            smooth: false
          });
          const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : "";
          const mouth = actor && actor.mouth ? actor.mouth : null;
          const mouthPatch = mouthKey && mouth && mouth.shapes ? mouth.shapes[mouthKey] : null;
          const mouthResolved = mouthPatch && mouthPatch.resolved ? mouthPatch.resolved : null;
          if (mouthResolved && mouthResolved.fileAbs) {
            const rad = Number(t2.rotation || 0) * Math.PI / 180;
            const scale = Number(t2.scale || 1);
            const anchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null;
            const dx = anchor ? Number(anchor.x || 0) : Number(mouth.slot && mouth.slot.x || 0);
            const dy = anchor ? Number(anchor.y || 0) : Number(mouth.slot && mouth.slot.y || 0);
            stageDraws.push({
              clipId: "actor-mouth:" + actorClip.actorClipId,
              src: api.image(mouthResolved.fileAbs, mouthResolved.sha256 || String(mouthResolved.assetId || mouthKey)),
              index: clips.length + actorIndex,
              x: (dx * Math.cos(rad) - dy * Math.sin(rad)) * scale + Number(t2.x || 0),
              y: (dx * Math.sin(rad) + dy * Math.cos(rad)) * scale + Number(t2.y || 0),
              rotation: Number(t2.rotation || 0),
              scale,
              opacity: actorClip.opacity === void 0 ? 1 : Number(actorClip.opacity),
              smooth: true
            });
          }
        }
        const canvas = scene.canvas || detail.canvas || { w: 512, h: 512 };
        const cw = Math.max(1, Number(canvas.w) || 1);
        const ch = Math.max(1, Number(canvas.h) || 1);
        const stageKey = stageDraws.map((draw) => draw.clipId + ":" + draw.src).join("|");
        const activeCodeLayers = codeLayers.filter((layer) => !(layer.problems && layer.problems.length) && safeFrame >= layer.startFrame && safeFrame < layer.startFrame + layer.durationFrames);
        const codeKey = activeCodeLayers.map((layer) => layer.layerId + ":" + String(layer.sha256 || "") + ":" + JSON.stringify(layer.params || {})).join("|");
        const emptyStage = stageDraws.length === 0 && activeCodeLayers.length === 0;
        const emptyReasons = [];
        let firstVisibleFrame = -1;
        if (emptyStage) {
          for (const clip of clips) {
            const state = clipDrawState(clip, safeFrame);
            if (state === "hidden") emptyReasons.push(clip.clipId + " \xB7 " + clipLabel(clip) + "\uFF1A\u5DF2\u9690\u85CF\uFF08visible=false\uFF09");
            else if (state === "before") emptyReasons.push(clip.clipId + " \xB7 " + clipLabel(clip) + "\uFF1A\u4ECE f" + clip.startFrame + " \u624D\u5F00\u59CB");
            else if (state === "after") emptyReasons.push(clip.clipId + " \xB7 " + clipLabel(clip) + "\uFF1A\u53EA\u8986\u76D6 f" + clip.startFrame + "\u2013f" + (clip.startFrame + clip.durationFrames - 1) + "\uFF08" + clip.durationFrames + " \u5E27\uFF09");
            else if (state === "scale0") emptyReasons.push(clip.clipId + " \xB7 " + clipLabel(clip) + "\uFF1A\u5F53\u524D\u5E27 scale=0\uFF08\u4E0D\u53EF\u89C1\uFF09");
            else if (state === "opacity0") emptyReasons.push(clip.clipId + " \xB7 " + clipLabel(clip) + "\uFF1A\u5F53\u524D\u5E27 opacity=0\uFF08\u5168\u900F\u660E\uFF09");
          }
          if (codeLayers.length && activeCodeLayers.length === 0) emptyReasons.push("\u4EE3\u7801\u5C42\u90FD\u6CA1\u6709\u8986\u76D6\u5F53\u524D\u5E27");
          if (actorClips.length && stageDraws.length === 0) emptyReasons.push("actor \u5F53\u524D\u5E27\u6CA1\u6709\u4E0A\u573A");
          for (let f = 0; f < duration; f += 1) {
            const anyClip = clips.some((clip) => clipDrawState(clip, f) === "active");
            const anyActor = actorClips.some((clip) => clip.visible !== false && Array.isArray(clip.trace) && clip.trace[f - clip.startFrame]);
            const anyCode = codeLayers.some((layer) => !(layer.problems && layer.problems.length) && f >= layer.startFrame && f < layer.startFrame + layer.durationFrames);
            if (anyClip || anyActor || anyCode) {
              firstVisibleFrame = f;
              break;
            }
          }
        }
        const emptyStageOverlay = emptyStage ? h("div", { key: "empty-stage", style: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: S.muted, fontSize: S.fontSm, textAlign: "center", padding: 16, pointerEvents: firstVisibleFrame >= 0 ? "auto" : "none", background: S.card, opacity: 0.96 } }, [
          h("div", { key: "title", style: { color: S.text, fontWeight: S.weightMedium } }, "\u5F53\u524D\u5E27\u6CA1\u6709\u53EF\u89C1\u5185\u5BB9"),
          emptyReasons.length ? h("div", { key: "why", style: { maxHeight: 120, overflow: "auto", textAlign: "left", lineHeight: S.lhBody } }, emptyReasons.slice(0, 8).map((text, index) => h("div", { key: index }, text))) : null,
          firstVisibleFrame >= 0 ? h(Btn, { key: "jump", variant: "mini", "data-probe": "scene-empty-jump", onClick: () => {
            setPlaying(false);
            setFrame(firstVisibleFrame);
          } }, "\u8DF3\u5230\u9996\u4E2A\u53EF\u89C1\u5E27 f" + firstVisibleFrame) : h("div", { key: "none", style: S.hint }, "\u6574\u4E2A\u573A\u666F\u6CA1\u6709\u53EF\u89C1 clip\uFF1A\u68C0\u67E5\u7D20\u6750\u3001durationFrames \u6216 visible")
        ]) : null;
        const hitStageVisual = (event) => {
          const canvas2 = canvasRef.current;
          if (!canvas2) return null;
          const rect = canvas2.getBoundingClientRect();
          if (!rect.width || !rect.height) return null;
          const px = (event.clientX - rect.left) * cw / rect.width;
          const py = (event.clientY - rect.top) * ch / rect.height;
          for (let i = stageDraws.length - 1; i >= 0; i -= 1) {
            const draw = stageDraws[i];
            const entry = imageCache.current.get(draw.src);
            const img = entry && entry.loaded ? entry.img : null;
            if (!img) continue;
            const w = Number(img.naturalWidth || img.width) || 0;
            const h2 = Number(img.naturalHeight || img.height) || 0;
            if (!w || !h2) continue;
            const dx = px - (cw / 2 + Number(draw.x || 0));
            const dy = py - (ch / 2 + Number(draw.y || 0));
            const angle = -Number(draw.rotation || 0) * Math.PI / 180;
            const lx = (dx * Math.cos(angle) - dy * Math.sin(angle)) / Number(draw.scale || 1);
            const ly = (dx * Math.sin(angle) + dy * Math.cos(angle)) / Number(draw.scale || 1);
            if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h2 / 2) {
              if (String(draw.clipId).startsWith("actor")) return null;
              return clips.find((clip) => clip.clipId === draw.clipId) || null;
            }
          }
          return null;
        };
        const onStagePointerDown = (event) => {
          if (busy !== "" || event.button !== void 0 && event.button !== 0) return;
          if (event.preventDefault) event.preventDefault();
          const clip = hitStageVisual(event);
          setPlaying(false);
          if (!clip) {
            setSelectedId("");
            return;
          }
          setSelectedId(clip.clipId);
          if (clip.motion) {
            showMessage("clip " + clip.clipId + " \u7684\u4F4D\u7F6E\u7531\u52A8\u4F5C\u811A\u672C\u63A7\u5236\uFF1A\u8BF7\u5728\u52A8\u4F5C\u811A\u672C\u91CC\u8C03\u6574\uFF0C\u6216\u5148\u79FB\u9664\u52A8\u4F5C\u811A\u672C\u518D\u62D6", "info");
            return;
          }
          const rect = canvasRef.current.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          dragRef.current = {
            clipId: clip.clipId,
            clientX: event.clientX,
            clientY: event.clientY,
            startX: Number(clip.transform.x) || 0,
            startY: Number(clip.transform.y) || 0,
            lastX: Number(clip.transform.x) || 0,
            lastY: Number(clip.transform.y) || 0,
            perX: cw / rect.width,
            perY: ch / rect.height,
            pointerId: event.pointerId,
            moved: false
          };
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch (error) {
          }
        };
        const onStagePointerMove = (event) => {
          const drag = dragRef.current;
          if (!drag) return;
          let dx = Math.round((event.clientX - drag.clientX) * drag.perX);
          let dy = Math.round((event.clientY - drag.clientY) * drag.perY);
          if (event.shiftKey) {
            if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
            else dx = 0;
          }
          let x = drag.startX + dx;
          let y = drag.startY + dy;
          if (Math.abs(x) <= 8) x = 0;
          if (Math.abs(y) <= 8) y = 0;
          drag.lastX = x;
          drag.lastY = y;
          drag.moved = x !== drag.startX || y !== drag.startY;
          setDragPreview({ clipId: drag.clipId, x, y });
        };
        const finishStageDrag = (event, cancel) => {
          const drag = dragRef.current;
          if (!drag) return;
          dragRef.current = null;
          setDragPreview(null);
          try {
            if (event.currentTarget.releasePointerCapture) event.currentTarget.releasePointerCapture(drag.pointerId);
          } catch (error) {
          }
          if (cancel || !drag.moved) return;
          void applyOps([{ op: "update_clip", clipId: drag.clipId, patch: { transform: { x: drag.lastX, y: drag.lastY } } }], "\u5DF2\u79FB\u52A8 " + drag.clipId + " \u2192 x " + drag.lastX + " \xB7 y " + drag.lastY);
        };
        React.useEffect(() => {
          const element = canvasRef.current;
          if (!element) return;
          const ctx = element.getContext("2d");
          if (!ctx) return;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1;
          ctx.clearRect(0, 0, element.width, element.height);
          if (scene.background !== "transparent") {
            ctx.fillStyle = String(scene.background || "#000000");
            ctx.fillRect(0, 0, element.width, element.height);
          }
          for (const draw of stageDraws) {
            let entry = imageCache.current.get(draw.src);
            if (!entry) {
              const img = new Image();
              entry = { img, loaded: false, error: false };
              imageCache.current.set(draw.src, entry);
              img.onload = () => {
                entry.loaded = true;
                setImageTick((value) => value + 1);
              };
              img.onerror = () => {
                entry.error = true;
                setImageTick((value) => value + 1);
              };
              img.src = draw.src;
            }
            if (!entry.loaded) continue;
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, draw.opacity));
            if (draw.depth) drawProjectedImage(ctx, entry.img, draw, element.width, element.height, draw.smooth);
            else {
              ctx.translate(element.width / 2 + draw.x, element.height / 2 + draw.y);
              ctx.rotate(draw.rotation * Math.PI / 180);
              ctx.scale(draw.scale, draw.scale);
              ctx.imageSmoothingEnabled = draw.smooth;
              ctx.drawImage(entry.img, -entry.img.width / 2, -entry.img.height / 2);
            }
            ctx.restore();
          }
          let nextCodeError = "";
          for (const layer of activeCodeLayers) {
            try {
              let fn = codeCache.current.get(layer.code);
              if (!fn) {
                fn = new Function("args", '"use strict";\n' + String(layer.code || ""));
                codeCache.current.set(layer.code, fn);
              }
              const value = fn({
                frame: safeFrame,
                localFrame: safeFrame - layer.startFrame,
                fps,
                width: element.width,
                height: element.height,
                durationFrames: duration,
                layerId: layer.layerId,
                params: layer.params || {}
              });
              const ops = Array.isArray(value) ? value : value && Array.isArray(value.ops) ? value.ops : null;
              if (!ops) throw new Error("\u4EE3\u7801\u5C42\u5FC5\u987B\u8FD4\u56DE ops \u6570\u7EC4\uFF0C\u6216 {ops:[...]}");
              drawSceneCodeOps(ctx, ops);
            } catch (failure) {
              nextCodeError = "\u4EE3\u7801\u5C42 " + layer.layerId + " \u7B2C " + safeFrame + " \u5E27\u9519\u8BEF\uFF1A" + String(failure && failure.message || failure);
            }
          }
          if (selected && selected.kind !== "audio" && selected.motion && Array.isArray(selected.motion.frames) && selected.motion.frames.length > 1) {
            const frames = selected.motion.frames;
            const lineWidth = Math.max(2, Math.min(cw, ch) / 220);
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.strokeStyle = S.accent;
            ctx.fillStyle = S.accent;
            ctx.lineWidth = lineWidth;
            ctx.setLineDash([lineWidth * 2, lineWidth * 2]);
            ctx.beginPath();
            frames.forEach((point, index) => {
              const sx = cw / 2 + Number(point.x || 0);
              const sy = ch / 2 + Number(point.y || 0);
              if (index === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
            ctx.stroke();
            ctx.setLineDash([]);
            const radius = Math.max(3, lineWidth * 1.6);
            for (const index of [0, frames.length - 1]) {
              const point = frames[index];
              const sx = cw / 2 + Number(point.x || 0);
              const sy = ch / 2 + Number(point.y || 0);
              ctx.beginPath();
              ctx.arc(sx, sy, radius, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = "bold " + Math.max(12, Math.round(Math.min(cw, ch) * 0.022)) + "px sans-serif";
              ctx.fillText("f" + (Number(selected.startFrame) + index), sx + radius * 2, sy - radius * 2);
            }
            ctx.restore();
          }
          setCodeError(nextCodeError);
        }, [safeFrame, fps, clips, scene.background, cw, ch, imageTick, stageKey, codeKey, selectedId]);
        const stage = h("div", { key: "stage-wrap", style: { display: "flex", justifyContent: "center", width: "100%" } }, [
          h("div", { key: "stage-box", style: { position: "relative", width: "100%", maxWidth: 520 } }, [
            h("canvas", {
              key: "stage",
              ref: canvasRef,
              "data-probe": "scene-stage",
              width: cw,
              height: ch,
              onPointerDown: onStagePointerDown,
              onPointerMove: onStagePointerMove,
              onPointerUp: (event) => finishStageDrag(event, false),
              onPointerCancel: (event) => finishStageDrag(event, true),
              style: { display: "block", width: "100%", height: "auto", aspectRatio: cw + " / " + ch, borderRadius: S.radiusSm, border: S.borderWidth + " solid " + S.line2, background: scene.background === "transparent" ? S.checker : String(scene.background || "#000000"), cursor: "grab", touchAction: "none", userSelect: "none" }
            }),
            emptyStageOverlay,
            dragPreview ? h("div", { key: "drag-readout", "data-probe": "scene-drag-readout", style: { position: "absolute", left: 8, top: 8, padding: "3px 6px", borderRadius: S.radiusXs, border: S.borderWidth + " solid " + S.line2, background: S.float, color: S.text, fontSize: S.fontXs, pointerEvents: "none" } }, "x " + dragPreview.x + " \xB7 y " + dragPreview.y) : null
          ])
        ]);
        const playhead = Math.min(100, Math.max(0, safeFrame / duration * 100));
        const timelineRow = (clip, index, audio) => {
          const left = Math.min(100, Math.max(0, Number(clip.startFrame) / duration * 100));
          const width = Math.max(1, Math.min(100 - left, Number(clip.durationFrames) / duration * 100));
          const selected2 = clip.clipId === selectedId;
          return h("div", { key: "row-" + clip.clipId, style: { display: "grid", gridTemplateColumns: "138px minmax(0, 1fr)", gap: S.space8, alignItems: "center" } }, [
            h(Btn, { key: "label", variant: "bare", selected: selected2, "data-probe": "scene-clip-" + clip.clipId, style: { width: "100%", justifyContent: "flex-start", minHeight: 26, padding: "2px 4px", overflow: "hidden", whiteSpace: "nowrap", textAlign: "left", fontSize: S.fontXs }, title: clip.clipId + " \xB7 " + clip.assetId + "@v" + clip.assetVersion, onClick: () => {
              setPlaying(false);
              setSelectedId(clip.clipId);
              setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1));
            } }, (audio ? "\u266A " : "#" + (index + 1) + " ") + clipLabel(clip) + " \xB7 " + clip.durationFrames + "f"),
            h("div", { key: "rail", style: { position: "relative", height: 28, background: S.card, border: S.borderWidth + " solid " + S.line, borderRadius: S.radiusXs, overflow: "hidden" } }, [
              h(Btn, {
                key: "bar",
                variant: "bare",
                selected: selected2,
                "data-probe": "scene-bar-" + clip.clipId,
                title: clip.clipId + " \xB7 " + clip.startFrame + "\u2013" + (clip.startFrame + clip.durationFrames - 1),
                style: { position: "absolute", left: left + "%", width: width + "%", top: 2, bottom: 2, minHeight: 0, padding: "0 5px", borderRadius: 4, border: "0 none", background: audio ? S.keepSoft : selected2 ? S.keepSoft : S.accent, color: selected2 ? S.keepAccent : "white", fontSize: S.fontXs, overflow: "hidden", whiteSpace: "nowrap", textAlign: "left", display: "block" },
                onClick: () => {
                  setPlaying(false);
                  setSelectedId(clip.clipId);
                  setFrame(Math.min(Math.max(0, Number(clip.startFrame)), duration - 1));
                }
              }, clipLabel(clip)),
              h("div", { key: "ph", style: { position: "absolute", left: playhead + "%", top: 0, bottom: 0, width: 1, background: S.accent, pointerEvents: "none" } })
            ])
          ]);
        };
        const timeline = h("div", { key: "timeline", "data-probe": "scene-timeline", style: { display: "flex", flexDirection: "column", gap: 4 } }, [
          h("div", { key: "ruler", style: { display: "grid", gridTemplateColumns: "138px minmax(0, 1fr)", gap: S.space8, alignItems: "center" } }, [
            h("span", { key: "l", style: S.hint }, "\u65F6\u95F4\u8F74 \xB7 " + fps + "fps"),
            h("div", { key: "t", style: { position: "relative", height: 16, fontSize: S.fontXs, color: S.muted } }, [0, 25, 50, 75, 100].map((pct) => h("span", { key: pct, style: { position: "absolute", left: pct === 100 ? void 0 : pct + "%", right: pct === 100 ? 0 : void 0, transform: pct === 0 ? "none" : pct === 100 ? "none" : "translateX(-50%)" } }, Math.round(duration * pct / 100) + "f")))
          ]),
          ...clips.map((clip, index) => timelineRow(clip, index, false)).reverse(),
          ...audioClips.map((clip, index) => timelineRow(clip, index, true)),
          !clips.length && !audioClips.length ? h("div", { key: "empty", style: S.hint }, "\u8FD8\u6CA1\u6709 clip\uFF1A\u4ECE\u4E0B\u9762\u6DFB\u52A0\u4E00\u4E2A\u8D44\u4EA7\u3002") : null
        ]);
        const actorSection = actorClips.length ? h("div", { key: "scene-actors", "data-probe": "scene-actors", style: { display: "flex", flexDirection: "column", gap: 4, borderTop: S.borderWidth + " solid " + S.line, paddingTop: S.space8 } }, [
          h("span", { key: "title", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, "\u6F14\u5458 \xB7 \u72B6\u6001\u673A"),
          ...actorClips.map((actorClip) => {
            const actor = actors.find((item) => item.actorId === actorClip.actorId);
            const local = safeFrame - Number(actorClip.startFrame);
            const step = Array.isArray(actorClip.trace) ? actorClip.trace[local] : null;
            const mouthKey = Array.isArray(actorClip.mouthKeys) ? actorClip.mouthKeys[local] : "";
            const mouthAnchor = Array.isArray(actorClip.mouthAnchors) ? actorClip.mouthAnchors[local] : null;
            const transitions = Array.isArray(actorClip.traceTransitions) ? actorClip.traceTransitions : [];
            const last = transitions.filter((item) => item.frame <= safeFrame).slice(-1)[0] || null;
            const events = actor ? [...new Set((actor.transitions || []).map((item) => item.event).filter((event) => event && event !== "ANIM_END"))] : [];
            return h("div", { key: "actor-" + actorClip.actorClipId, "data-probe": "scene-actor-" + actorClip.actorClipId, style: { display: "flex", flexDirection: "column", gap: 4, padding: "4px 0" } }, [
              h("div", { key: "line", style: S.hint }, "\u{1F3AD} " + String(actor && actor.name || actorClip.actorId) + " \xB7 " + actorClip.actorClipId + " \xB7 " + (safeFrame >= actorClip.startFrame && safeFrame < actorClip.startFrame + actorClip.durationFrames ? step ? step.state + " (s" + step.stateFrame + ")" : "\u72B6\u6001\u672A\u7B97\u51FA" : "\u672A\u4E0A\u573A") + (actor && actor.mouth ? " \xB7 mouth " + (mouthKey || "\u2014") + (actorClip.lipTrackId ? " \xB7 " + actorClip.lipTrackId : "") + (mouthAnchor ? " \xB7 anchor(" + mouthAnchor.x + "," + mouthAnchor.y + ")" : "") : "")),
              last ? h("div", { key: "last", style: S.hint }, "\u6700\u8FD1\u8F6C\u79FB\uFF1Af" + last.frame + " " + last.from + " --" + last.event + "--> " + last.to) : null,
              events.length ? h("div", { key: "events", style: { display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" } }, [
                h("span", { key: "l", style: S.hint }, "\u53D1\u4E8B\u4EF6 @ \u5E27 " + safeFrame + "\uFF1A"),
                ...events.map((event) => h(Btn, { key: event, variant: "mini", disabled: busy !== "", "data-probe": "scene-actor-event-" + actorClip.actorClipId + "-" + event, onClick: () => {
                  setPlaying(false);
                  sendActorEvent(actorClip.actorId, event);
                } }, event))
              ]) : null
            ]);
          })
        ]) : null;
        const right = selected ? h(ClipInspector, {
          key: "insp-" + selected.clipId,
          S,
          clip: selected,
          busy: busy !== "",
          frame: safeFrame,
          fps,
          onPatch: patchClip,
          onRemove: removeClip,
          onMessage: (text) => showMessage(text, "danger"),
          canMoveUp: selected.kind !== "audio" && clips.findIndex((clip) => clip.clipId === selected.clipId) < clips.length - 1,
          canMoveDown: selected.kind !== "audio" && clips.findIndex((clip) => clip.clipId === selected.clipId) > 0,
          onMove: moveClip
        }) : h("div", { key: "no-selection", "data-probe": "scene-no-selection", style: { borderLeft: S.borderWidth + " solid " + S.line, paddingLeft: S.space12, minWidth: 0, color: S.muted, fontSize: S.fontSm, lineHeight: S.lhBody } }, "\u70B9\u65F6\u95F4\u8F74\u91CC\u7684 clip \u9009\u4E2D\u5B83\u3002\u53F3\u4FA7\u53EA\u663E\u793A\u9009\u4E2D clip \u7684\u53C2\u6570\uFF1B\u6CA1\u9009\u4E2D\u65F6\u4E0D\u5806\u79EF\u5B57\u6BB5\u3002");
        const problems = Array.isArray(scene.problems) ? scene.problems : [];
        const progress = detail.progress || { total: 5, doneCount: 0, stateLabel: "", steps: [], next: null };
        const stepOf = (id) => (progress.steps || []).find((step) => step.id === id) || { id, label: id, status: "pending", statusLabel: "" };
        const stageSummaries = {
          input: [stepOf("input").statusLabel, cw + "\xD7" + ch, fps + "fps", duration + " \u5E27"].join(" \xB7 "),
          layers: [stepOf("layers").statusLabel, clips.length + " \u89C6\u89C9", audioClips.length + " \u97F3\u9891", codeLayers.length + " \u4EE3\u7801\u5C42", actorClips.length + " actor"].join(" \xB7 "),
          confirm: stepOf("confirm").statusLabel + (decision ? " \xB7 " + decision.id : ""),
          export: stepOf("export").statusLabel + (exports.length ? " \xB7 " + exports.length + " \u4EFD" : ""),
          deliver: stepOf("deliver").statusLabel + (selectedDeliver ? " \xB7 " + selectedDeliver.id : "")
        };
        const toggleStage = (id) => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) }));
        const stageProps = (id) => ({ key: "stage-" + id, S, id, label: stepOf(id).label, summary: stageSummaries[id], open: openSections[id] === true, onToggle: () => toggleStage(id), probe: "scene-stage-" + id });
        return h("div", { style: { ...S.detail, display: "flex", flexDirection: "column", gap: S.space12 }, "data-probe": "scene-task-view" }, [
          h(TaskHeader, {
            S,
            taskId,
            title: "\u5BFC\u6F14\u53F0 \xB7 " + String(detail.title || ""),
            progress,
            next: headerNext,
            archived: Boolean(detail.archivedAt),
            running: false,
            showCanvas: false,
            onHandoff: () => {
              void copyHandoff();
            },
            dotColor: (status, sx) => status === "done" ? sx.ok : status === "blocked" || status === "expired" ? sx.warn : sx.muted
          }),
          message ? h("div", { key: "msg", "data-probe": "scene-message", style: { ...S.hint, color: tone === "ok" ? S.ok : tone === "danger" ? S.danger : S.muted } }, message) : null,
          problems.length ? h("div", { key: "problems", "data-probe": "scene-problems", style: { ...S.error, marginTop: 0 } }, "\u5F15\u7528\u95EE\u9898\uFF1A" + problems.map((item) => item.clipId + "\uFF1A" + item.message).join("\uFF1B")) : null,
          actorProblems.length ? h("div", { key: "actor-problems", "data-probe": "scene-actor-problems", style: { ...S.error, marginTop: 0 } }, "Actor \u72B6\u6001\u673A\u95EE\u9898\uFF1A" + actorProblems.map((item) => item.actorClipId + "\uFF1A" + item.message).join("\uFF1B")) : null,
          codeError ? h("div", { key: "code-error", "data-probe": "scene-code-error", style: { ...S.error, marginTop: 0 } }, codeError) : null,
          h(StageSection, stageProps("input"), h("div", { key: "input-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "meta", style: S.hint }, "\u573A\u666F " + cw + "\xD7" + ch + " \xB7 " + fps + " fps \xB7 " + duration + " \u5E27\uFF08" + (duration / fps).toFixed(2) + "s\uFF09 \xB7 \u80CC\u666F " + String(scene.background || "transparent") + " \xB7 " + clips.length + " \u89C6\u89C9 clip + " + audioClips.length + " \u97F3\u9891 clip" + (codeLayers.length ? " + " + codeLayers.length + " \u4EE3\u7801\u5C42" : "") + (actorClips.length ? " + " + actorClips.length + " actor clip" : "") + (lipTracks.length ? " + " + lipTracks.length + " \u53E3\u578B\u8F68" : "") + (motionCount ? " + " + motionCount + " \u52A8\u4F5C\u811A\u672C" : "")),
            h(SceneSettingsForm, { key: "scene-settings", S, api, session, taskId, canvas: { w: cw, h: ch }, fps, durationFrames: duration, background: String(scene.background || "transparent"), sceneRevision, disabled: busy !== "", onBusyChange: (on) => setBusy(on ? "settings" : ""), onReload: reload }),
            h("div", { key: "add", "data-probe": "scene-add", style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", borderTop: S.borderWidth + " solid " + S.line, paddingTop: S.space8 } }, [
              h("span", { key: "l", style: S.hint }, "\u6DFB\u52A0 clip @ \u5F53\u524D\u5E27"),
              h("div", { key: "s", style: { flex: "1 1 210px", minWidth: 160 } }, h(Select, { S, options: assetOptions, value: assetToAdd, onChange: (value) => setAssetToAdd(String(value || "")) })),
              h(Btn, { key: "add", variant: "mini", disabled: busy !== "" || !assetToAdd, "data-probe": "scene-add-clip", onClick: () => {
                void addClip();
              } }, "\u52A0\u8FDB\u573A\u666F")
            ]),
            available.length ? null : h("div", { key: "empty-assets", style: S.hint }, "\u8D44\u4EA7\u6C60\u8FD8\u6CA1\u6709\u53EF\u7528\u7D20\u6750\uFF1B\u5148\u53BB\u8D44\u4EA7\u5E93\u5BFC\u5165\u56FE\u7247/\u97F3\u9891/\u89C6\u9891\uFF0C\u518D\u56DE\u6765\u6DFB\u52A0 clip\u3002")
          ])),
          h(StageSection, stageProps("layers"), h("div", { key: "layers-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            codeLayers.length ? h(
              "div",
              { key: "code-layers", "data-probe": "scene-code-layers", style: { ...S.hint, lineHeight: S.lhBody } },
              "\u4EE3\u7801\u5C42\uFF1A" + codeLayers.map((layer) => layer.layerId + " \xB7 " + layer.startFrame + "\u2013" + (layer.startFrame + layer.durationFrames - 1) + " \xB7 " + String(layer.file || "").split(/[\\/]/).pop() + " \xB7 sha " + String(layer.sha256 || "").slice(0, 8) + ((layer.problems || []).length ? " \u26A0 " + layer.problems.join("\uFF1B") : "")).join("\uFF1B")
            ) : null,
            h("div", { key: "viewer", style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) 250px", gap: S.space12, alignItems: "start" } }, [
              h("div", { key: "left", style: { display: "flex", flexDirection: "column", gap: S.space8, minWidth: 0 } }, [
                stage,
                h("div", { key: "controls", style: { ...S.actions, alignItems: "center" } }, [
                  h(Btn, { key: "play", variant: "mini", "data-probe": "scene-play", onClick: () => {
                    if (!playing && safeFrame >= duration - 1) setFrame(0);
                    setPlaying(!playing);
                  } }, playing ? "\u6682\u505C" : "\u64AD\u653E"),
                  h(Btn, { key: "prev", variant: "mini", "data-probe": "scene-prev", onClick: () => {
                    setPlaying(false);
                    setFrame(Math.max(0, safeFrame - 1));
                  } }, "\u4E0A\u4E00\u5E27"),
                  h(Btn, { key: "next", variant: "mini", "data-probe": "scene-next", onClick: () => {
                    setPlaying(false);
                    setFrame(Math.min(duration - 1, safeFrame + 1));
                  } }, "\u4E0B\u4E00\u5E27"),
                  h("span", { key: "time", "data-probe": "scene-frame-readout", style: { ...S.hint, marginLeft: "auto", whiteSpace: "nowrap" } }, "\u5E27 " + safeFrame + " / " + (duration - 1) + " \xB7 " + (safeFrame / fps).toFixed(2) + "s")
                ]),
                h(Range, { key: "scrub", min: 0, max: duration - 1, step: 1, value: safeFrame, label: "\u5BFC\u6F14\u53F0\u64AD\u653E\u5934", "data-probe": "scene-scrub", onChange: (value) => {
                  setPlaying(false);
                  setFrame(Math.min(duration - 1, Math.max(0, Number(value) || 0)));
                }, style: { width: "100%", accentColor: S.accent } }),
                ...audioClips.map((clip) => h("audio", {
                  key: "audio-el-" + clip.clipId,
                  preload: "auto",
                  loop: clip.loop === true,
                  src: clip.fileAbs ? api.image(clip.fileAbs, clip.version && clip.version.sha256 || "") : void 0,
                  ref: (element) => {
                    if (element) audioRefs.current.set(clip.clipId, element);
                    else audioRefs.current.delete(clip.clipId);
                  },
                  style: { display: "none" }
                })),
                timeline,
                actorSection
              ]),
              right
            ])
          ])),
          h(StageSection, stageProps("confirm"), h("div", { key: "confirm-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h(
              "div",
              { key: "state", style: { ...S.hint, color: confirmed ? S.ok : decisions.length ? S.warn : S.muted } },
              confirmed ? "\u5DF2\u786E\u8BA4 " + (decision ? decision.id : "") + " \xB7 digest " + String(detail.confirm && detail.confirm.digest || "").slice(0, 20) + "\u2026" : decisions.length ? "\u786E\u8BA4\u5DF2\u8FC7\u671F\uFF1A\u5185\u5BB9\u53D8\u8FC7\uFF0C\u9700\u91CD\u65B0\u786E\u8BA4\u540E\u518D\u5BFC\u51FA" : "\u672A\u786E\u8BA4\uFF1A\u786E\u8BA4\u8FD9\u7248\u540E\u624D\u4F1A\u9501\u5B9A\u5BFC\u51FA\u4F9D\u636E"
            ),
            decision ? h("div", { key: "meta", style: { ...S.hint, lineHeight: S.lhBody } }, [decision.by || "", decision.at ? fmtTime(decision.at) : "", decision.note ? "\u4F9D\u636E\uFF1A" + decision.note : ""].filter(Boolean).join(" \xB7 ")) : null,
            h("div", { key: "row", style: S.actions }, [
              h(Btn, { key: "confirm", variant: confirmed ? "default" : "primary", disabled: busy !== "" || confirmed, "data-probe": "scene-task-confirm", onClick: () => {
                void onConfirm();
              } }, busy === "confirm" ? "\u786E\u8BA4\u4E2D\u2026" : confirmed ? "\u5DF2\u786E\u8BA4" : "\u786E\u8BA4\u8FD9\u7248"),
              decisions.length ? h("span", { key: "h", style: S.hint }, "\u5386\u53F2\u786E\u8BA4 " + decisions.length + " \u6B21 \xB7 \u6539\u52A8\u540E\u65E7\u786E\u8BA4\u81EA\u52A8\u8FC7\u671F") : null
            ])
          ])),
          h(StageSection, stageProps("export"), h("div", { key: "export-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "row", style: { ...S.actions, alignItems: "center" } }, [
              h(Btn, { key: "export", variant: "default", disabled: busy !== "" || !confirmed, "data-probe": "scene-task-export", onClick: () => {
                void onExport();
              } }, busy === "export" ? "\u6E32\u67D3\u4E2D\u2026" : "\u5BFC\u51FA MP4 + WAV"),
              h("span", { key: "h", style: S.hint }, confirmed ? exportCurrent ? "\u5F53\u524D\u9009\u4E2D\u5BFC\u51FA\uFF1A" + (selectedExport ? selectedExport.id : "\u2014") : "\u9009\u4E2D\u5BFC\u51FA\u5DF2\u8FC7\u671F\uFF1A\u53EF\u4E0B\u62C9\u6362\u6709\u6548\u7248\u672C\uFF0C\u6216\u91CD\u65B0\u5BFC\u51FA" : "\u5148\u786E\u8BA4\u8FD9\u7248\u540E\u624D\u80FD\u5BFC\u51FA")
            ]),
            h("div", { key: "facts", style: S.hint }, "\u5BFC\u51FA\uFF1A" + (selectedExport ? selectedExport.id + (exportCurrent ? " \xB7 \u5F53\u524D\u6709\u6548" : " \xB7 \u5DF2\u8FC7\u671F") + (selectedExport.video ? " \xB7 " + selectedExport.video.width + "\xD7" + selectedExport.video.height + " " + selectedExport.video.codec + "/" + selectedExport.video.audioCodec : "") : "\u2014") + (selectedExport && selectedExport.fileCount != null ? " \xB7 \u6587\u4EF6 " + selectedExport.fileCount : "")),
            h(ExportHistoryPanel, { key: "export-history-panel", S, api, workspaceDir: props.workspaceDir, exports, selectedExportId, onSelect: setSelectedExportId, confirmed, confirmDigest: detail.confirm && detail.confirm.digest, delivers })
          ])),
          h(StageSection, stageProps("deliver"), h("div", { key: "deliver-body", style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
            h("div", { key: "row", style: { ...S.actions, alignItems: "center" } }, [
              h(Btn, { key: "deliver", variant: "default", disabled: busy !== "" || !exportCurrent || deliveredCurrent, "data-probe": "scene-task-deliver", onClick: () => {
                void onDeliver();
              } }, busy === "deliver" ? "\u4EA4\u4ED8\u4E2D\u2026" : deliveredCurrent ? "\u5DF2\u4EA4\u4ED8" : "\u4EA4\u4ED8"),
              h(ExportDirControl, { key: "exportdir-control", S, api, session, taskId, workspaceDir: props.workspaceDir, exportId: selectedExport ? selectedExport.id : "", exportCurrent, onDone: reload })
            ]),
            h("div", { key: "facts", style: S.hint }, "\u4EA4\u4ED8\uFF1A" + (selectedDeliver ? selectedDeliver.id + (selectedDeliver.dir ? " \xB7 " + selectedDeliver.dir : "") : "\u2014") + (deliveredCurrent ? " \xB7 \u5F53\u524D\u4EA4\u4ED8\u6709\u6548" : "")),
            h(ExportDirHistory, { key: "export-dir-history", S, api, records: detail.fileExports || [] })
          ]))
        ]);
      }

      // client/src/task/useTaskJobs.js
      function useTaskJobs(options) {
        const api = options.api;
        const session = options.session;
        const enabled = options.enabled === true;
        const refreshBus2 = options.refreshBus;
        const [jobs, setJobs] = React.useState([]);
        const [loading, setLoading] = React.useState(false);
        const [busy, setBusy] = React.useState("");
        const [error, setError] = React.useState("");
        const [message, setMessage] = React.useState("");
        const load = React.useCallback(async () => {
          if (!api || typeof api.post !== "function") return;
          setLoading(true);
          try {
            const body = await api.post("job", { session, action: "list" });
            if (body && body.error) throw new Error(body.error);
            setJobs(body && Array.isArray(body.jobs) ? body.jobs : []);
            setError("");
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          } finally {
            setLoading(false);
          }
        }, [api, session]);
        React.useEffect(() => {
          if (enabled) void load();
        }, [enabled, load]);
        const jobSig = jobs.map((job) => [job.id, job.status, job.phase].join(":")).join("|");
        React.useEffect(() => {
          if (!enabled || jobSig === "") return void 0;
          if (!jobs.some((job) => !["succeeded", "failed", "cancelled", "interrupted"].includes(job.status))) return void 0;
          const timer = setInterval(() => {
            void load();
          }, 3e3);
          return () => clearInterval(timer);
        }, [enabled, jobSig, load, jobs]);
        const act = React.useCallback(async (action, jobId) => {
          if (!api || typeof api.post !== "function") return;
          setBusy(jobId + ":" + action);
          setError("");
          setMessage("");
          try {
            const body = await api.post("job", { session, action, jobId });
            if (body && body.error) throw new Error(body.error);
            setMessage((action === "cancel" ? "\u5DF2\u63D0\u4EA4\u53D6\u6D88\u8BF7\u6C42\uFF1A" : "\u5DF2\u521B\u5EFA\u91CD\u8BD5 job\uFF1A") + String(body && body.job && body.job.id || jobId));
            await load();
            if (refreshBus2 && typeof refreshBus2.emit === "function") refreshBus2.emit();
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        }, [api, session, load, refreshBus2]);
        return {
          jobs,
          loading,
          busy,
          error,
          message,
          load,
          cancel: (jobId) => act("cancel", jobId),
          retry: (jobId) => act("retry", jobId)
        };
      }

      // client/src/views/TaskJobs.js
      var KIND_LABELS = { split: "\u62C6\u5C42", capability: "\u80FD\u529B", script: "\u811A\u672C\u6BB5" };
      var STATUS_LABELS = {
        queued: "\u6392\u961F\u4E2D",
        running: "\u8FD0\u884C\u4E2D",
        cancelRequested: "\u53D6\u6D88\u4E2D",
        succeeded: "\u5DF2\u5B8C\u6210",
        failed: "\u5931\u8D25",
        cancelled: "\u5DF2\u53D6\u6D88",
        interrupted: "\u5DF2\u4E2D\u65AD"
      };
      function TaskJobs(props) {
        const S = props.S;
        const jobs = Array.isArray(props.jobs) ? props.jobs : [];
        if (jobs.length === 0 && typeof props.onOpenQueue !== "function") return null;
        return h("div", {
          "data-probe": "task-jobs",
          style: { padding: "8px 0", borderBottom: S.borderWidth + " solid " + S.line2 }
        }, [
          h("div", {
            key: "h",
            style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }
          }, [
            h("span", { key: "t", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text, flex: "1 1 auto" } }, "\u5F02\u6B65\u4EFB\u52A1\uFF08" + jobs.length + "\uFF09"),
            typeof props.onOpenQueue === "function" ? h(Btn, { key: "q", variant: "mini", onClick: props.onOpenQueue }, "\u961F\u5217\u9762\u677F") : null,
            typeof props.onOpenBatch === "function" ? h(Btn, { key: "b", variant: "mini", "data-probe": "task-batch-open", onClick: props.onOpenBatch }, "\u6279\u91CF\u8BA1\u5212\u2026") : null
          ]),
          h("div", { key: "l" }, jobs.map((job) => {
            const kind = String(job.kind || "");
            const kindLabel = KIND_LABELS[kind] || kind || "job";
            const statusLabel = STATUS_LABELS[job.status] || String(job.status || "");
            const color = job.status === "failed" || job.status === "interrupted" ? S.danger : job.status === "running" || job.status === "cancelRequested" ? S.warn : S.muted;
            const errorText = job.error && job.error.message ? String(job.error.message) : "";
            return h("div", {
              key: job.id,
              style: { padding: "3px 0", borderTop: S.borderWidth + " solid " + S.line }
            }, [
              h("div", { key: "r", style: { display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" } }, [
                h("span", { key: "id", style: { fontFamily: S.fontCode, fontSize: S.fontXs, color: S.text } }, String(job.id || "")),
                h("span", { key: "kind", style: { ...S.hint, flex: "0 0 auto" } }, kindLabel + (job.capability && kind === "capability" ? " \xB7 " + job.capability : "")),
                h("span", { key: "status", style: { fontSize: S.fontXs, color, flex: "0 0 auto" } }, statusLabel),
                job.phase ? h("span", { key: "phase", style: { ...S.hint, flex: "0 0 auto" } }, String(job.phase)) : null,
                job.resultId ? h("span", { key: "result", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, "\u2192 " + String(job.resultId)) : null,
                job.retryOf ? h("span", { key: "retry", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, "\u2190 " + String(job.retryOf)) : null,
                h("span", { key: "time", style: { ...S.hint, flex: "1 1 auto", textAlign: "right" } }, job.createdAt ? fmtTime(job.createdAt) : "")
              ]),
              errorText ? h("div", { key: "e", style: { ...S.hint, color: S.danger, wordBreak: "break-all" } }, errorText) : null
            ]);
          }))
        ]);
      }

      // client/src/views/JobQueue.js
      var KIND_LABELS2 = { split: "\u62C6\u5C42", capability: "\u80FD\u529B", script: "\u811A\u672C\u6BB5" };
      var STATUS_LABELS2 = {
        queued: "\u6392\u961F\u4E2D",
        running: "\u8FD0\u884C\u4E2D",
        cancelRequested: "\u53D6\u6D88\u4E2D",
        succeeded: "\u5DF2\u5B8C\u6210",
        failed: "\u5931\u8D25",
        cancelled: "\u5DF2\u53D6\u6D88",
        interrupted: "\u5DF2\u4E2D\u65AD"
      };
      function JobQueue(props) {
        const S = props.S;
        const jobs = (Array.isArray(props.jobs) ? props.jobs : []).slice().sort((a, b) => {
          return String(b.createdAt || "").localeCompare(String(a.createdAt || "")) || String(b.id || "").localeCompare(String(a.id || ""));
        });
        const busy = String(props.busy || "");
        const jobRow = (job) => {
          const kind = String(job.kind || "");
          const kindText = (KIND_LABELS2[kind] || kind || "job") + (job.capability && kind === "capability" ? " \xB7 " + job.capability : "");
          const statusLabel = STATUS_LABELS2[job.status] || String(job.status || "");
          const color = job.status === "failed" || job.status === "interrupted" ? S.danger : job.status === "running" || job.status === "cancelRequested" ? S.warn : S.muted;
          const failure = job.failure && typeof job.failure === "object" ? job.failure : null;
          const canCancel = ["queued", "running"].includes(job.status);
          const canRetry = job.canRetry === true;
          const errorText = job.error && job.error.message ? String(job.error.message) : "";
          return h("div", {
            key: job.id,
            style: { padding: "8px 0", borderTop: S.borderWidth + " solid " + S.line }
          }, [
            h("div", { key: "r", style: { display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" } }, [
              h("span", { key: "id", style: { fontFamily: S.fontCode, fontSize: S.fontXs, color: S.text, flex: "0 0 auto" } }, String(job.id || "")),
              h("span", { key: "task", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, String(job.taskId || "")),
              h("span", { key: "kind", style: { ...S.hint, flex: "0 0 auto" } }, kindText),
              h("span", { key: "status", style: { fontSize: S.fontXs, color, flex: "0 0 auto" } }, statusLabel),
              job.resultId ? h("span", { key: "result", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, "\u2192 " + String(job.resultId)) : null,
              job.retryOf ? h("span", { key: "retry", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, "\u2190 " + String(job.retryOf)) : null,
              h("span", { key: "time", style: { ...S.hint, flex: "1 1 auto", textAlign: "right" } }, job.createdAt ? fmtTime(job.createdAt) : "")
            ]),
            failure ? h(
              "div",
              { key: "failure", style: { ...S.hint, marginTop: 2, color: S.text } },
              String(failure.label || failure.category || "\u5931\u8D25") + (failure.hint ? " \xB7 " + String(failure.hint) : "")
            ) : null,
            errorText ? h("div", { key: "e", style: { ...S.hint, color: S.danger, wordBreak: "break-all" } }, errorText) : null,
            h("div", { key: "a", style: { display: "flex", alignItems: "center", gap: 8, marginTop: 4, flexWrap: "wrap" } }, [
              canCancel && typeof props.onCancel === "function" ? h(Btn, { key: "cancel", variant: "mini", disabled: Boolean(busy), onClick: () => props.onCancel(job.id) }, busy === job.id + ":cancel" ? "\u63D0\u4EA4\u4E2D\u2026" : "\u53D6\u6D88") : null,
              canRetry && typeof props.onRetry === "function" ? h(Btn, { key: "retry", variant: "mini", disabled: Boolean(busy), onClick: () => props.onRetry(job.id) }, busy === job.id + ":retry" ? "\u521B\u5EFA\u4E2D\u2026" : job.status === "cancelled" ? "\u91CD\u65B0\u5165\u961F" : "\u91CD\u8BD5") : null,
              job.status === "succeeded" ? h("span", { key: "done", style: { ...S.hint, color: S.muted } }, "\u5DF2\u5B8C\u6210\uFF0C\u4E0D\u9700\u8981\u91CD\u8BD5") : null
            ].filter(Boolean))
          ]);
        };
        return h(Modal, {
          S,
          open: props.open === true,
          size: "wide",
          title: "\u5F02\u6B65\u961F\u5217",
          onClose: typeof props.onClose === "function" ? props.onClose : void 0
        }, [
          h("div", { key: "hint", style: { ...S.hint, marginBottom: 8 } }, "\u5DE5\u4F5C\u533A\u6240\u6709 job\uFF0C\u6700\u8FD1\u5728\u524D\u3002\u91CD\u8BD5\u53EA\u7531\u624B\u52A8\u64CD\u4F5C\u521B\u5EFA\u65B0 job\uFF0C\u7EDD\u4E0D\u4F1A\u81EA\u52A8\u91CD\u8BD5\uFF1B\u6210\u529F\u4ECD\u9700\u786E\u8BA4\u3001\u5BFC\u51FA\u7B49\u539F\u6709\u95E8\u7981\u3002"),
          props.loading ? h("div", { key: "loading", style: { ...S.hint, marginBottom: 4 } }, "\u52A0\u8F7D\u4E2D\u2026") : null,
          props.error ? h("div", { key: "error", style: { ...S.error, marginBottom: 4, wordBreak: "break-all" } }, String(props.error)) : null,
          props.message ? h("div", { key: "message", style: { ...S.hint, marginBottom: 4, color: S.text } }, String(props.message)) : null,
          h("div", { key: "list", style: { maxHeight: 430, overflow: "auto" } }, jobs.length === 0 ? h("div", { key: "empty", style: S.hint }, "\u8FD8\u6CA1\u6709 job") : jobs.map(jobRow))
        ]);
      }

      // client/src/containers/TaskBatchDialog.js
      var BATCH_UI_MAX = 20;
      function inputName(item) {
        return (item.name || item.path || item.id || "").slice(0, 80);
      }
      function duplicateText(item) {
        const d = item.duplicateOf;
        if (!d) return "";
        return d.kind === "job" ? "\u5DF2\u6709 job " + d.jobId : "\u540C\u6279\u7B2C " + (Number(d.index) + 1) + " \u9879";
      }
      function TaskBatchDialog(props) {
        const S = props.S;
        const inputs = (Array.isArray(props.inputs) ? props.inputs : []).filter((item) => !item.removedAt);
        const [picked, setPicked] = React.useState(() => {
          const initial = {};
          for (const item of inputs.slice(0, BATCH_UI_MAX)) initial[item.id] = true;
          return initial;
        });
        const [layers, setLayers] = React.useState("");
        const [steps, setSteps] = React.useState("");
        const [maxSide, setMaxSide] = React.useState("");
        const [seed, setSeed] = React.useState("");
        const [prompt, setPrompt] = React.useState("");
        const [plan, setPlan] = React.useState(null);
        const [busy, setBusy] = React.useState("");
        const [message, setMessage] = React.useState("");
        const [created, setCreated] = React.useState([]);
        const selectedIds = inputs.filter((item) => picked[item.id]).map((item) => item.id);
        const reset = () => {
          setPlan(null);
          setMessage("");
          setCreated([]);
        };
        const toggle = (id, on) => {
          reset();
          setPicked((old) => ({ ...old, [id]: on }));
        };
        const pickAll = (on) => {
          reset();
          const next = {};
          if (on) for (const item of inputs.slice(0, BATCH_UI_MAX)) next[item.id] = true;
          setPicked(next);
          if (on && inputs.length > BATCH_UI_MAX) setMessage("\u4E00\u6B21\u6700\u591A " + BATCH_UI_MAX + " \u9879\uFF0C\u5DF2\u9009\u524D " + BATCH_UI_MAX + " \u4E2A\u8F93\u5165\u3002");
        };
        const buildItems = () => {
          if (selectedIds.length === 0) {
            setMessage("\u81F3\u5C11\u52FE\u9009\u4E00\u4E2A\u8F93\u5165");
            return null;
          }
          if (selectedIds.length > BATCH_UI_MAX) {
            setMessage("\u4E00\u6B21\u6700\u591A " + BATCH_UI_MAX + " \u9879");
            return null;
          }
          const numeric = [["layers", layers, "\u5C42\u6570"], ["steps", steps, "\u6B65\u6570"], ["max_side", maxSide, "\u957F\u8FB9"], ["seed", seed, "seed"]];
          const params = {};
          for (const [key, raw, label] of numeric) {
            const text = String(raw).trim();
            if (text === "") continue;
            const value = Number(text);
            if (!Number.isInteger(value)) {
              setMessage(label + "\u5FC5\u987B\u662F\u6574\u6570");
              return null;
            }
            params[key] = value;
          }
          if (prompt.trim() !== "") params.prompt = prompt.trim();
          return selectedIds.map((inputId) => ({ op: "split", taskId: props.taskId, inputId, ...params }));
        };
        const post = async (action) => {
          const items = buildItems();
          if (!items) return;
          setBusy(action);
          setMessage("");
          try {
            const body = await props.api.post("batch", { session: props.session, action, items });
            if (!body || !Array.isArray(body.items)) throw new Error(body && body.error || "\u6279\u91CF\u8DEF\u7531\u6CA1\u6709\u8FD4\u56DE\u8BA1\u5212");
            setPlan(body);
            if (action === "enqueue") {
              if (body.ok === false) {
                setCreated([]);
                setMessage(body.error || "\u672A\u5165\u961F\uFF1A\u6709\u65E0\u6548\u9879");
                return;
              }
              const jobs = Array.isArray(body.jobs) ? body.jobs : [];
              setCreated(jobs);
              setMessage(jobs.length > 0 ? "\u5DF2\u5165\u961F " + jobs.length + " \u4E2A job\uFF08\u91CD\u590D\u8DF3\u8FC7 " + (body.counts && body.counts.duplicate || 0) + " \u9879\uFF09" : "\u6CA1\u6709\u521B\u5EFA\u65B0 job\uFF1A\u8BA1\u5212\u91CC\u7684\u9879\u90FD\u5DF2\u5B58\u5728");
              if (props.onDone) props.onDone();
            } else {
              setCreated([]);
              setMessage(body.canEnqueue ? "" : "\u8BA1\u5212\u91CC\u6709\u65E0\u6548\u9879\uFF1B\u6574\u6279\u4E0D\u4F1A\u5165\u961F");
            }
          } catch (failure) {
            setMessage(String(failure && failure.message || failure));
          } finally {
            setBusy("");
          }
        };
        const count = plan && plan.counts ? plan.counts : null;
        const footer = [
          h(Btn, { key: "close", variant: "default", disabled: Boolean(busy), onClick: props.onClose }, "\u5173\u95ED"),
          h(Btn, { key: "plan", variant: "default", disabled: Boolean(busy) || selectedIds.length === 0, onClick: () => {
            void post("plan");
          } }, busy === "plan" ? "\u8BA1\u7B97\u4E2D\u2026" : "\u751F\u6210\u8BA1\u5212\uFF08\u4E0D\u5165\u961F\uFF09"),
          h(Btn, {
            key: "enqueue",
            variant: "primary",
            disabled: Boolean(busy) || !plan || plan.dryRun !== true || !count || count.invalid > 0 || count.ready === 0,
            onClick: () => {
              void post("enqueue");
            }
          }, busy === "enqueue" ? "\u5165\u961F\u4E2D\u2026" : plan && plan.dryRun === false ? "\u5DF2\u63D0\u4EA4" : "\u5165\u961F ready \u9879" + (count && count.ready > 0 ? "\uFF08" + count.ready + "\uFF09" : ""))
        ];
        const itemStatus = (item) => {
          if (item.status === "ready") return { text: "\u5C31\u7EEA", color: S.ok };
          if (item.status === "duplicate") return { text: "\u91CD\u590D", color: S.warn };
          return { text: "\u65E0\u6548", color: S.danger };
        };
        return h(Modal, { S, open: true, size: "wide", title: "\u6279\u91CF\u8BA1\u5212 / \u5165\u961F \xB7 " + props.taskId, onClose: () => {
          if (!busy) props.onClose();
        }, footer }, [
          h(
            "div",
            { key: "hint", style: { ...S.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
            "\u5F53\u524D\u4EFB\u52A1\u591A\u8F93\u5165\u6279\u91CF\u62C6\u5C42\uFF1A\u5148\u300C\u751F\u6210\u8BA1\u5212\u300D\u53EA\u505A\u6821\u9A8C\u548C\u91CD\u590D\u8BC6\u522B\uFF08\u4E0D\u521B\u5EFA job\uFF09\uFF0C\u786E\u8BA4\u540E\u518D\u300C\u5165\u961F\u300D\u3002\u540C\u6279\u6216\u5F53\u524D open job \u76F8\u540C\u7B7E\u540D\u4F1A\u8DF3\u8FC7\uFF1B\u4EFB\u4E00\u65E0\u6548\u9879\u963B\u6B62\u6574\u6279\u3002"
          ),
          inputs.length === 0 ? h("div", { key: "empty", style: S.warnLine }, "\u8FD9\u4E2A\u4EFB\u52A1\u6CA1\u6709\u53EF\u7528\u8F93\u5165\uFF1B\u5148\u5728\u8F93\u5165\u6C60\u6DFB\u52A0\u56FE\u7247\u3002") : null,
          inputs.length > 0 ? h("div", { key: "picks", style: { border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: S.space8, marginBottom: S.space8 } }, [
            h("div", { key: "ph", style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" } }, [
              h("span", { key: "pt", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, flex: "1 1 auto" } }, "\u9009\u62E9\u8F93\u5165\uFF08\u5DF2\u9009 " + selectedIds.length + " / " + BATCH_UI_MAX + "\uFF09"),
              h(Btn, { key: "all", variant: "mini", "data-probe": "batch-select-all", disabled: Boolean(busy), onClick: () => pickAll(true) }, "\u5168\u9009"),
              h(Btn, { key: "none", variant: "mini", disabled: Boolean(busy), onClick: () => pickAll(false) }, "\u6E05\u7A7A")
            ]),
            ...inputs.map((item) => {
              const on = picked[item.id] === true;
              return h("div", {
                key: item.id,
                "data-probe": "batch-input-row",
                onClick: (event) => {
                  if (event && event.target && typeof event.target.closest === "function" && event.target.closest('[role="checkbox"]')) return;
                  if (busy) return;
                  if (!on && selectedIds.length >= BATCH_UI_MAX) {
                    setMessage("\u4E00\u6B21\u6700\u591A " + BATCH_UI_MAX + " \u9879");
                    return;
                  }
                  toggle(item.id, !on);
                },
                style: { display: "flex", alignItems: "center", gap: 8, padding: "4px 0", borderTop: S.borderWidth + " solid " + S.line, cursor: "pointer" }
              }, [
                h(Checkbox, {
                  key: "c",
                  S,
                  checked: on,
                  disabled: Boolean(busy) || !on && selectedIds.length >= BATCH_UI_MAX,
                  onChange: (next) => toggle(item.id, next)
                }),
                h("span", { key: "n", style: { fontSize: S.fontSm, color: S.text, minWidth: 0 } }, item.id + " \xB7 " + inputName(item)),
                h("span", { key: "s", style: { ...S.hint, fontFamily: S.fontCode, marginLeft: "auto" } }, String(item.sha256 || "").slice(0, 8))
              ]);
            })
          ]) : null,
          inputs.length > 0 ? h("div", { key: "params", style: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: S.space6, marginBottom: S.space8 } }, [
            h("label", { key: "layers", style: S.hint }, ["\u5C42\u6570", h(Field, { key: "i", S, type: "number", min: 1, value: layers, disabled: Boolean(busy), placeholder: "\u9ED8\u8BA4", style: { width: "100%", marginTop: 2 }, onChange: (event) => {
              setLayers(event.target.value);
              reset();
            } })]),
            h("label", { key: "steps", style: S.hint }, ["\u6B65\u6570", h(Field, { key: "i", S, type: "number", min: 1, value: steps, disabled: Boolean(busy), placeholder: "\u9ED8\u8BA4", style: { width: "100%", marginTop: 2 }, onChange: (event) => {
              setSteps(event.target.value);
              reset();
            } })]),
            h("label", { key: "side", style: S.hint }, ["\u957F\u8FB9 px", h(Field, { key: "i", S, type: "number", min: 64, value: maxSide, disabled: Boolean(busy), placeholder: "\u9ED8\u8BA4", style: { width: "100%", marginTop: 2 }, onChange: (event) => {
              setMaxSide(event.target.value);
              reset();
            } })]),
            h("label", { key: "seed", style: S.hint }, ["seed\uFF08\u7559\u7A7A\u968F\u673A\uFF09", h(Field, { key: "i", S, type: "number", value: seed, disabled: Boolean(busy), placeholder: "\u4E0D\u56FA\u5B9A", style: { width: "100%", marginTop: 2 }, onChange: (event) => {
              setSeed(event.target.value);
              reset();
            } })])
          ]) : null,
          inputs.length > 0 ? h("div", { key: "prompt", style: { marginBottom: S.space8 } }, [
            h("div", { key: "l", style: { ...S.hint, marginBottom: 2 } }, "prompt\uFF08\u53EF\u7559\u7A7A\uFF09"),
            h(Field, { key: "i", S, as: "textarea", value: prompt, disabled: Boolean(busy), placeholder: "\u540C\u4E00\u6279\u6240\u6709\u9879\u5171\u7528\uFF1B\u7559\u7A7A\u8D70\u9ED8\u8BA4", onChange: (event) => {
              setPrompt(event.target.value);
              reset();
            }, style: { width: "100%", minHeight: 52 } })
          ]) : null,
          message !== "" ? h("div", { key: "msg", style: { ...S.hint, color: S.text, marginBottom: S.space8, lineHeight: S.lhBody } }, message) : null,
          plan && count ? h("div", { key: "plan", "data-probe": "batch-plan", style: { border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: S.space8 } }, [
            h(
              "div",
              { key: "sum", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, marginBottom: 4 } },
              (plan.dryRun ? "\u6279\u91CF\u8BA1\u5212 \xB7 dry-run" : "\u6279\u91CF\u5165\u961F\u7ED3\u679C") + " \xB7 \u5171 " + plan.total + " \u9879 \xB7 ready " + count.ready + " / duplicate " + count.duplicate + " / invalid " + count.invalid
            ),
            ...plan.items.map((item) => {
              const st = itemStatus(item);
              return h("div", { key: item.index, style: { padding: "4px 0", borderTop: S.borderWidth + " solid " + S.line, fontSize: S.fontXs, lineHeight: S.lhBody } }, [
                h("span", { key: "s", style: { color: st.color, fontWeight: S.weightMedium } }, "[" + st.text + "] "),
                h("span", { key: "t" }, item.index + 1 + ". " + (item.summary || item.op + " \xB7 " + item.taskId) + (duplicateText(item) ? " \xB7 " + duplicateText(item) : "") + (item.error ? " \xB7 " + item.error : ""))
              ]);
            }),
            created.length ? h("div", { key: "created", style: { ...S.hint, marginTop: 4, color: S.text } }, "\u5DF2\u521B\u5EFA\uFF1A" + created.map((job) => job.id + " \xB7 " + job.kind + " \xB7 " + job.taskId).join("\uFF1B")) : null
          ]) : null,
          h("div", { key: "note", style: { ...S.hint, marginTop: S.space8 } }, "\u9762\u677F\u5F53\u524D\u63D0\u4F9B\u591A\u8F93\u5165\u6279\u91CF\u62C6\u5C42\uFF1B\u80FD\u529B/\u811A\u672C\u6BB5\u7684\u6279\u91CF\u4ECD\u53EF\u7528 task_batch \u5DE5\u5177\uFF0C\u4F7F\u7528\u540C\u4E00\u5957\u6821\u9A8C\u4E0E\u539F\u5B50\u53BB\u91CD\u3002")
        ].filter(Boolean));
      }

      // client/src/containers/TaskJobsPanel.js
      function TaskJobsPanel(props) {
        const [open, setOpen] = React.useState(false);
        const [batchOpen, setBatchOpen] = React.useState(false);
        const queue = useTaskJobs({ api: props.api, session: props.session, enabled: open, refreshBus: props.refreshBus });
        return [
          h(TaskJobs, { key: "jobs", S: props.S, jobs: props.jobs || [], onOpenQueue: () => setOpen(true), onOpenBatch: () => setBatchOpen(true) }),
          h(JobQueue, {
            key: "queue",
            S: props.S,
            open,
            jobs: queue.jobs,
            loading: queue.loading,
            busy: queue.busy,
            error: queue.error,
            message: queue.message,
            onClose: () => setOpen(false),
            onCancel: queue.cancel,
            onRetry: queue.retry
          }),
          batchOpen ? h(TaskBatchDialog, {
            key: "batch",
            S: props.S,
            api: props.api,
            session: props.session,
            taskId: props.taskId,
            inputs: props.inputs || [],
            onClose: () => setBatchOpen(false),
            onDone: () => {
              void queue.load();
              if (props.refreshBus && typeof props.refreshBus.emit === "function") props.refreshBus.emit();
            }
          }) : null
        ];
      }

      // client/src/views/CanvasDialog.js
      function parseSize(value) {
        const n = Math.round(Number(value));
        return Number.isFinite(n) && n >= 16 && n <= 8192 ? n : 0;
      }
      function CanvasDialog(props) {
        const S = props.S;
        const api = props.api;
        const canvas = props.canvas || { w: 512, h: 512 };
        const keeps = props.keeps || [];
        const [w, setW] = React.useState(String(canvas.w || 512));
        const [heightValue, setHeightValue] = React.useState(String(canvas.h || 512));
        const [busy, setBusy] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const nextW = parseSize(w);
        const nextH = parseSize(heightValue);
        const valid = nextW > 0 && nextH > 0;
        const changed = valid && (nextW !== Number(canvas.w) || nextH !== Number(canvas.h));
        const outside = valid ? keeps.filter((item) => {
          const box = item.bbox;
          return box && (Number(box.x) + Number(box.w) > nextW || Number(box.y) + Number(box.h) > nextH);
        }).length : 0;
        const preset = (label, ww, hh) => h(Btn, {
          key: label,
          variant: "mini",
          onClick: () => {
            setW(String(ww));
            setHeightValue(String(hh));
            setMsg("");
          }
        }, label);
        const apply = async () => {
          if (!valid || !changed || busy || props.running) return;
          setBusy(true);
          setMsg("");
          try {
            const body = await api.post("canvas", { session: props.session, taskId: props.taskId, canvas: { w: nextW, h: nextH } });
            if (body && body.error) throw new Error(body.error);
            if (props.onSaved) props.onSaved(body);
            if (props.onClose) props.onClose();
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        return h(Modal, {
          S,
          open: true,
          size: "standard",
          title: "\u8C03\u6574\u753B\u5E03",
          onClose: props.onClose,
          footer: [
            h(Btn, { key: "apply", variant: "primary", disabled: busy || !valid || !changed || props.running === true, onClick: () => {
              void apply();
            } }, busy ? "\u5E94\u7528\u4E2D\u2026" : "\u5E94\u7528")
          ]
        }, [
          h(
            "div",
            { key: "tip", style: { ...S.hint, lineHeight: S.lhBody, marginBottom: S.space8 } },
            "\u753B\u5E03\u5F53\u524D " + canvas.w + "\xD7" + canvas.h + "\u3002\u53EA\u6539\u5BFC\u51FA\u8FB9\u754C\uFF0C\u4E0D\u6539\u53D8\u5C42\u7684\u50CF\u7D20\u5750\u6807\u548C\u6587\u4EF6\u3002"
          ),
          props.running ? h("div", { key: "running", style: S.warnLine }, "\u5F53\u524D\u9636\u6BB5\u8FD0\u884C\u4E2D\uFF0C\u6682\u65F6\u4E0D\u80FD\u8C03\u6574\u753B\u5E03\u3002") : null,
          h("div", { key: "grid", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: S.space8 + "px " + S.space12 + "px" } }, [
            h("label", { key: "w", style: { display: "block" } }, [
              h("div", { key: "l", style: { ...S.hint, marginBottom: 4 } }, "\u5BBD\uFF0816\u20138192\uFF09"),
              h(Field, { S, type: "number", min: 16, max: 8192, value: w, onChange: (event) => {
                setW(event.target.value);
                setMsg("");
              }, style: { width: "100%" } })
            ]),
            h("label", { key: "h", style: { display: "block" } }, [
              h("div", { key: "l", style: { ...S.hint, marginBottom: 4 } }, "\u9AD8\uFF0816\u20138192\uFF09"),
              h(Field, { S, type: "number", min: 16, max: 8192, value: heightValue, onChange: (event) => {
                setHeightValue(event.target.value);
                setMsg("");
              }, style: { width: "100%" } })
            ])
          ]),
          h("div", { key: "presets", style: { display: "flex", alignItems: "center", gap: S.space6, flexWrap: "wrap", marginTop: S.space8 } }, [
            h("span", { key: "l", style: S.hint }, "\u6BD4\u4F8B"),
            preset("1:1", nextW || 512, valid ? nextW : 512),
            preset("4:3", nextW || 512, Math.max(16, Math.round((nextW || 512) * 3 / 4))),
            preset("16:9", nextW || 512, Math.max(16, Math.round((nextW || 512) * 9 / 16)))
          ]),
          h("div", { key: "impact", style: { ...S.warnLine, marginTop: S.space8, lineHeight: S.lhBody } }, [
            h("div", { key: "a" }, "\u6539\u753B\u5E03\u4F1A\u8BA9\u5F53\u524D\u786E\u8BA4\u548C\u65E7\u5BFC\u51FA\u5931\u6548\uFF0C\u9700\u8981\u91CD\u65B0\u786E\u8BA4\u518D\u5BFC\u51FA\uFF1B\u5DF2\u6709\u4EA4\u4ED8\u4FDD\u6301\u5386\u53F2\u3002"),
            outside > 0 ? h("div", { key: "b" }, "\u6709 " + outside + " \u4E2A\u4FDD\u7559\u5C42\u8D85\u51FA\u65B0\u753B\u5E03\uFF0C\u5BFC\u51FA\u65F6\u4F1A\u88AB\u88C1\u526A\u3002") : null
          ]),
          !valid ? h("div", { key: "invalid", style: { ...S.hint, color: S.danger, marginTop: S.space6 } }, "\u5BBD\u9AD8\u5FC5\u987B\u4E3A 16\u20138192 \u7684\u6574\u6570\u3002") : null,
          !changed && valid ? h("div", { key: "same", style: { ...S.hint, marginTop: S.space6 } }, "\u753B\u5E03\u5C3A\u5BF8\u672A\u53D8\u5316\u3002") : null,
          msg !== "" ? h("div", { key: "msg", style: { ...S.error, marginTop: S.space8 } }, msg) : null
        ]);
      }

      // client/src/views/TextViewer.js
      function TextViewer(props) {
        const api = props.api;
        const S = props.S || getStyles();
        const title = props.title || String(props.path || "").split(/[\\/]/).pop();
        const [state, setState] = React.useState({ loading: false, error: "", text: "", bytes: 0, truncated: false, formatted: false });
        React.useEffect(() => {
          if (props.open !== true) return void 0;
          let live = true;
          setState((current) => ({ ...current, loading: true, error: "" }));
          void api.textfile(props.path || "").then((body2) => {
            if (!live) return;
            if (body2.error) {
              setState({ loading: false, error: String(body2.error), text: "", bytes: 0, truncated: false, formatted: false });
              return;
            }
            setState({ loading: false, error: "", text: body2.text || "", bytes: body2.bytes || 0, truncated: body2.truncated === true, formatted: body2.formatted === true });
          }).catch((failure) => {
            if (live) setState((current) => ({ ...current, loading: false, error: String(failure && failure.message || failure) }));
          });
          return () => {
            live = false;
          };
        }, [props.open, props.path]);
        if (props.open !== true) return null;
        const body = state.loading ? h("div", { key: "ld", style: S.hint }, "\u8BFB\u53D6\u4E2D\u2026") : state.error !== "" ? h("div", { key: "err", style: S.error }, state.error) : h("pre", {
          key: "pre",
          // 滚动交给弹窗 body（外层已有滚动条），这里不再自己滚 —— 否则出现双滚动条
          style: {
            margin: 0,
            padding: "10px 12px",
            background: S.card,
            border: S.borderWidth + " solid " + S.line2,
            borderRadius: S.radiusSm,
            fontFamily: S.fontCode,
            fontSize: S.fontXs,
            lineHeight: 1.6,
            color: S.text,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            tabSize: 2
          }
        }, state.text);
        const meta = state.loading || state.error !== "" ? "" : Math.round(state.bytes / 1024) + " KB" + (state.formatted ? " \xB7 \u5DF2\u683C\u5F0F\u5316" : "") + (state.truncated ? " \xB7 \u5DF2\u622A\u65AD\u5230 512 KB" : "");
        const footer = [
          h(Btn, {
            key: "cp",
            variant: "primary",
            disabled: state.loading || state.error !== "",
            onClick: () => {
              if (props.onCopy) props.onCopy(state.text);
            }
          }, "\u590D\u5236\u5185\u5BB9"),
          h(Btn, { key: "c", onClick: props.onClose }, "\u5173\u95ED")
        ];
        return h(Modal, {
          open: true,
          S,
          size: "wide",
          title: (props.title || "\u6587\u4EF6\u5185\u5BB9") + (meta ? " \xB7 " + meta : ""),
          onClose: props.onClose,
          footer
        }, [body]);
      }

      // client/src/views/DeliverModal.js
      var REVIEW_LABEL = { pending: "\u5F85\u786E\u8BA4", approved: "\u5DF2\u786E\u8BA4", done: "\u5DF2\u786E\u8BA4", rejected: "\u672A\u901A\u8FC7" };
      function bytesText(bytes) {
        const n = Number(bytes) || 0;
        if (n < 1024) return n + " B";
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
        return (n / 1024 / 1024).toFixed(2) + " MB";
      }
      function DeliverModal(props) {
        const Thumb = props.Thumb;
        const api = props.api;
        const S = props.S || getStyles();
        const [state, setState] = React.useState({ loading: false, error: "", doc: null, files: [], dirAbs: "", previewAbs: "" });
        React.useEffect(() => {
          if (props.open !== true) return void 0;
          let live = true;
          setState((current) => ({ ...current, loading: true, error: "" }));
          void fetch(ROUTE + "?op=deliverinfo&session=" + encodeURIComponent(props.session || "") + "&taskId=" + encodeURIComponent(props.taskId || "") + (props.deliverId ? "&deliverId=" + encodeURIComponent(props.deliverId) : ""), { cache: "no-store" }).then((response) => response.json()).then((body2) => {
            if (!live) return;
            if (body2.error) {
              setState({ loading: false, error: String(body2.error), doc: null, files: [], dirAbs: "", previewAbs: "" });
              return;
            }
            setState({ loading: false, error: "", doc: body2.doc, files: body2.files || [], dirAbs: body2.dirAbs || "", previewAbs: body2.previewAbs || "" });
          }).catch((failure) => {
            if (live) setState((current) => ({ ...current, loading: false, error: String(failure && failure.message || failure) }));
          });
          return () => {
            live = false;
          };
        }, [props.open, props.session, props.taskId, props.deliverId]);
        if (props.open !== true) return null;
        const doc = state.doc;
        const totalBytes = state.files.reduce((sum, item) => sum + (Number(item.bytes) || 0), 0);
        const section = (key, title, children) => h("div", { key, style: { display: "flex", flexDirection: "column", gap: S.space8 } }, [
          h("div", { key: "t", style: { fontSize: S.fontSm, fontWeight: S.weightMedium, color: S.text } }, title),
          ...children
        ]);
        const row = (key, label, value) => h("div", { key, style: { display: "flex", gap: S.space12, padding: "3px 0", fontSize: S.fontSm } }, [
          h("span", { key: "l", style: { color: S.muted, minWidth: 72, flex: "0 0 auto" } }, label),
          h("span", { key: "v", style: { color: S.text, wordBreak: "break-all" } }, String(value || "\u2014"))
        ]);
        const body = [];
        if (state.loading) body.push(h("div", { key: "loading", style: S.hint }, "\u8BFB\u53D6\u4EA4\u4ED8\u5355\u2026"));
        if (state.error !== "") body.push(h("div", { key: "error", style: S.error }, state.error));
        if (doc) {
          body.push(h("div", { key: "summary", style: { display: "flex", flexDirection: "column", gap: S.space4 } }, [
            h("div", { key: "title", style: { display: "flex", alignItems: "center", gap: S.space8, flexWrap: "wrap" } }, [
              h("span", { key: "badge", style: { padding: "2px 7px", border: S.borderWidth + " solid " + S.ok, borderRadius: 999, color: S.ok, fontSize: S.fontXs, lineHeight: S.lhTight } }, "\u5DF2\u4EA4\u4ED8"),
              h("span", { key: "name", style: { fontSize: S.fontMd, fontWeight: S.weightMedium, color: S.text } }, doc.task + " \xB7 " + (doc.title || ""))
            ]),
            h("div", { key: "meta", style: S.hint }, "\u5F15\u7528\u5BFC\u51FA " + (doc.exportId || "\u2014") + " \xB7 " + state.files.length + " \u4E2A\u6587\u4EF6 \xB7 " + bytesText(totalBytes))
          ]));
          body.push(h("div", { key: "divider1", style: { height: S.borderWidth, background: S.line } }));
          body.push(section("info", "\u4EA4\u4ED8\u4FE1\u606F", [
            h("div", { key: "card", style: { background: S.card, border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: "8px 10px" } }, [
              row("t", "\u4EFB\u52A1", doc.task + " \xB7 " + (doc.title || "")),
              row("e", "\u5F15\u7528\u5BFC\u51FA", doc.exportId),
              row("d", "\u4EA4\u4ED8\u4EBA", (doc.deliveredBy || "\u2014") + " \xB7 " + fmtTime(doc.at)),
              doc.note ? row("n", "\u5907\u6CE8", doc.note) : null,
              h("div", { key: "k", style: { display: "flex", gap: S.space12, padding: "3px 0", fontSize: S.fontSm } }, [
                h("span", { key: "l", style: { color: S.muted, minWidth: 72, flex: "0 0 auto" } }, "\u4FDD\u7559\u6E05\u5355"),
                h("span", { key: "v", style: { color: S.text, wordBreak: "break-all" } }, (doc.keeps || []).length ? doc.keeps.map((item) => item.resultId + "#" + item.index).join("\u3001") : "\uFF08\u7A7A\uFF09")
              ])
            ].filter(Boolean))
          ]));
          body.push(h("div", { key: "divider2", style: { height: S.borderWidth, background: S.line } }));
          body.push(section("files", "\u4EA4\u4ED8\u6587\u4EF6\uFF08" + state.files.length + "\uFF09", [
            h("div", { key: "list", style: { maxHeight: 240, overflow: "auto" } }, state.files.length === 0 ? h("div", { style: S.hint }, "\u4EA4\u4ED8\u76EE\u5F55\u91CC\u6CA1\u6709\u6587\u4EF6") : state.files.map((item) => {
              const textFile = /\.(json|md|txt|ya?ml|csv)$/i.test(item.path);
              return h("div", {
                key: item.path,
                style: { display: "flex", gap: S.space8, alignItems: "center", fontSize: S.fontSm, padding: "5px 0", borderTop: S.borderWidth + " solid " + S.line }
              }, [
                h("span", {
                  key: "p",
                  title: textFile ? "\u70B9\u51FB\u67E5\u770B\u5185\u5BB9" : item.path,
                  style: { flex: "1 1 auto", minWidth: 0, wordBreak: "break-all", fontFamily: S.fontCode, fontSize: S.fontXs, color: textFile ? S.keepAccent : S.text, cursor: textFile ? "pointer" : "default", textDecoration: textFile ? "underline" : "none" },
                  onClick: () => {
                    if (textFile && props.onView) props.onView(item.abs, item.path.split("/").slice(-2).join("/"));
                  }
                }, item.path.split("/").slice(-2).join("/")),
                h("span", { key: "s", style: { ...S.hint, flex: "0 0 auto", fontFamily: S.fontCode } }, (item.sha256 || "").slice(0, 10)),
                h("span", { key: "b", style: { ...S.hint, flex: "0 0 64px", textAlign: "right" } }, bytesText(item.bytes)),
                /\.png$/i.test(item.path) ? h(Btn, { key: "o", variant: "mini", onClick: () => {
                  void api.post("osopen", { path: item.abs, mode: "editor" });
                } }, "\u6253\u5F00") : null
              ]);
            }))
          ]));
          body.push(h("div", { key: "divider3", style: { height: S.borderWidth, background: S.line } }));
          body.push(section("preview", "\u4EA4\u4ED8\u5C01\u9762", [
            state.previewAbs ? h("div", { key: "pv", style: { display: "flex", gap: S.space12, alignItems: "flex-start" } }, [
              h(Thumb, { key: "t", abs: state.previewAbs, S, style: { width: 120, height: 120, objectFit: "contain", borderRadius: S.radiusSm, background: S.checkerSmall, flex: "0 0 120px" }, onZoom: (url) => {
                if (props.onZoom) props.onZoom(url);
              } }),
              h("div", { key: "i", style: { ...S.hint, lineHeight: S.lhBody } }, "preview.png\uFF08\u900F\u660E\u5408\u6210\uFF09")
            ]) : h("div", { key: "none", style: S.hint }, "\u6CA1\u6709\u4EA4\u4ED8\u5C01\u9762")
          ]));
          const confirmation = doc.confirmation && typeof doc.confirmation === "object" ? doc.confirmation : null;
          if (confirmation) {
            body.push(h("div", { key: "divider4", style: { height: S.borderWidth, background: S.line } }));
            body.push(section("confirm", "\u786E\u8BA4\u8BB0\u5F55", [
              h(
                "div",
                { key: "c", style: { ...S.hint, lineHeight: S.lhBody } },
                String(confirmation.decisionId || "\u2014") + " \xB7 " + String(confirmation.by || "\u2014") + (confirmation.at ? " \xB7 " + fmtTime(confirmation.at) : "") + (confirmation.note ? "\uFF1A" + String(confirmation.note) : "")
              ),
              h(
                "div",
                { key: "dg", style: { ...S.hint, fontFamily: S.fontCode, wordBreak: "break-all" } },
                "digest " + String(confirmation.digest || "").slice(0, 24) + "\u2026"
              )
            ]));
          } else {
            const reviews = Array.isArray(doc.review) ? doc.review : [];
            if (reviews.length > 0) {
              body.push(h("div", { key: "divider4", style: { height: S.borderWidth, background: S.line } }));
              body.push(section("review", "\u786E\u8BA4\u8BB0\u5F55", [
                h("div", { key: "list", style: { display: "flex", flexDirection: "column", gap: S.space4 } }, reviews.map((item) => {
                  const status = REVIEW_LABEL[item.status] || item.status;
                  const who = item.decidedBy || "";
                  return h(
                    "div",
                    { key: item.resultId, style: { ...S.hint, lineHeight: S.lhBody } },
                    item.resultId + " \xB7 " + status + (who ? " \xB7 " + who : "") + (item.note ? "\uFF1A" + item.note : "")
                  );
                }))
              ]));
            }
          }
        }
        const footer = [
          h(Btn, {
            key: "cp",
            variant: "default",
            disabled: !doc,
            onClick: () => {
              if (props.onCopy && doc) props.onCopy("\u4EA4\u4ED8 " + doc.task + "\uFF08" + doc.exportId + "\uFF09\uFF1A" + state.dirAbs + "\uFF0C\u5171 " + state.files.length + " \u4E2A\u6587\u4EF6");
            }
          }, "\u590D\u5236\u4EA4\u4ED8\u8BF4\u660E"),
          h(Btn, {
            key: "f",
            variant: "primary",
            disabled: !state.dirAbs,
            onClick: () => {
              if (state.dirAbs) void api.post("osopen", { path: state.dirAbs, mode: "folder" });
            }
          }, "\u6253\u5F00\u76EE\u5F55")
        ];
        return h(Modal, { open: true, S, size: "detail", title: "\u4EA4\u4ED8\u8BE6\u60C5", onClose: props.onClose, footer }, body);
      }

      // client/src/views/DeriveDialog.js
      function DeriveDialog(props) {
        const S = props.S;
        const api = props.api;
        const target = props.target;
        const [prompt, setPrompt] = React.useState("");
        const [seed, setSeed] = React.useState("");
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState("");
        const targetKey = target ? target.resultId + "#" + target.index : "";
        React.useEffect(() => {
          if (targetKey === "") return;
          setPrompt("");
          setSeed("");
          setError("");
        }, [targetKey]);
        const submit = async () => {
          if (!target || busy) return;
          setBusy(true);
          setError("");
          try {
            const body = await api.post("derive", {
              session: props.session,
              taskId: props.taskId,
              resultId: target.resultId,
              index: target.index,
              op: "clean",
              prompt,
              seed: seed === "" ? void 0 : Number(seed)
            });
            if (body.error) throw new Error(body.error);
            if (props.onDone) props.onDone(body.resultId);
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        return h(Modal, {
          S,
          open: Boolean(target),
          size: "standard",
          title: target ? "\u518D\u751F\u6210 \xB7 " + target.resultId + "#" + target.index : "\u518D\u751F\u6210",
          onClose: props.onClose,
          footer: [
            h(Btn, { key: "go", variant: "primary", disabled: busy, onClick: () => {
              void submit();
            } }, busy ? "\u751F\u6210\u4E2D\u2026" : "\u751F\u6210\uFF08clean\uFF09")
          ]
        }, [
          h(
            "div",
            { key: "tip", style: { ...S.hint, marginBottom: 10, lineHeight: 1.6 } },
            "\u7528\u8FD9\u5C42\u7684 alpha \u5F53 mask\uFF0C\u4EA4\u7ED9\u5DE5\u4F5C\u533A\u811A\u672C\u8865\u51FA\u201C\u6CA1\u6709\u4E3B\u4F53\u201D\u7684\u5E95\u3002\u811A\u672C\u7531\u914D\u7F6E layerOpScript \u51B3\u5B9A\uFF08\u672A\u914D\u7F6E\u7528\u5185\u7F6E stub\uFF09\u3002"
          ),
          h("div", { key: "pblock", style: { marginBottom: 10 } }, [
            h("div", { key: "l", style: { ...S.hint, color: S.text, marginBottom: 4 } }, "\u63D0\u793A\u8BCD"),
            h(Field, {
              key: "i",
              as: "textarea",
              rows: 4,
              value: prompt,
              placeholder: "\u4F8B\u5982\uFF1A\u5E72\u51C0\u5BA4\u5185\u80CC\u666F\uFF0C\u65E0\u89D2\u8272\uFF1B\u4FDD\u6301\u5730\u9762\u7EB9\u7406\u4E0E\u5149\u7167\u65B9\u5411\u4E00\u81F4",
              "data-probe": "derive-prompt",
              onChange: (event) => setPrompt(event.target.value),
              style: { width: "100%", resize: "vertical", minHeight: 78, fontSize: S.fontSm, lineHeight: 1.6 }
            })
          ]),
          h("div", { key: "sblock" }, [
            h("div", { key: "l", style: { ...S.hint, color: S.text, marginBottom: 4 } }, "seed\uFF08\u53EF\u7A7A\uFF0C\u4FBF\u4E8E\u590D\u73B0\uFF09"),
            h(Field, {
              S,
              value: seed,
              placeholder: "42",
              inputMode: "numeric",
              style: { maxWidth: 160 },
              onChange: (event) => setSeed(event.target.value.replace(/[^0-9]/g, ""))
            })
          ]),
          error !== "" ? h("div", { key: "err", style: { ...S.hint, color: S.danger, marginTop: 8 } }, error) : null
        ]);
      }

      // client/src/views/PublishDialog.js
      function PublishDialog(props) {
        const S = props.S;
        const api = props.api;
        const [dir, setDir] = React.useState("");
        const [name, setName] = React.useState("");
        const [preview, setPreview] = React.useState(false);
        const [msg, setMsg] = React.useState("");
        const [result, setResult] = React.useState(null);
        React.useEffect(() => {
          if (props.open !== true) return;
          setDir(props.initialDir || "");
          setName("");
          setPreview(false);
          setMsg("");
          setResult(null);
        }, [props.open]);
        const submit = async () => {
          const target = dir.trim();
          if (target === "") {
            setMsg("\u5148\u586B\u76EE\u6807\u76EE\u5F55");
            return;
          }
          try {
            const body = await api.post("publish", {
              session: props.session,
              taskId: props.taskId,
              dir: target,
              name: name.trim(),
              exportId: props.exportId,
              includePreview: preview
            });
            if (body && body.error) throw new Error(body.error);
            if (props.onSavedDir) props.onSavedDir(target);
            setResult(body);
            setMsg("\u5DF2\u53D1\u5E03\uFF1A" + body.zip + "\uFF08" + body.files + " \u4E2A\u6587\u4EF6 \xB7 " + Math.round(body.bytes / 1024) + " KB\uFF09");
            if (props.onPublished) props.onPublished(body);
          } catch (failure) {
            setMsg(String(failure && failure.message || failure));
          }
        };
        return h(Modal, {
          S,
          open: props.open === true,
          size: "standard",
          title: "\u5BFC\u51FA zip \u5230\u76EE\u5F55",
          onClose: props.onClose,
          footer: [
            h(
              "span",
              { key: "s", style: { ...S.hint, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
              msg !== "" ? msg : "\u5BFC\u51FA\u5305\u4F1A\u6253\u6210\u4E00\u4E2A zip\uFF0C\u5199\u5230\u4F60\u6307\u5B9A\u7684\u76EE\u5F55"
            ),
            h(Btn, { key: "ok", variant: "primary", disabled: dir.trim() === "", onClick: () => {
              void submit();
            } }, "\u5BFC\u51FA")
          ]
        }, [
          h("div", { key: "d", style: { display: "flex", flexDirection: "column", gap: 6 } }, [
            h("span", { key: "l", style: S.hint }, "\u76EE\u6807\u76EE\u5F55\uFF08\u7EDD\u5BF9\u8DEF\u5F84\uFF09"),
            h(Field, { key: "f", value: dir, placeholder: "\u76EE\u6807\u76EE\u5F55\u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u4F8B\u5982\u5BFC\u51FA\u76D8\u4E0B\u7684\u67D0\u4E2A\u6587\u4EF6\u5939\uFF09", onChange: (event) => setDir(event.target.value) }),
            h("span", { key: "l2", style: S.hint }, "zip \u540D\uFF08\u53EF\u7559\u7A7A\uFF09"),
            h(Field, {
              key: "f2",
              value: name,
              placeholder: props.taskId + "-" + (props.exportId || "latest"),
              onChange: (event) => setName(event.target.value)
            }),
            h("label", { key: "pv", style: { display: "flex", alignItems: "center", gap: 6, fontSize: S.fontSm, color: S.text } }, [
              h(Checkbox, { key: "c", S, checked: preview, onChange: () => setPreview(!preview) }),
              h("span", { key: "t" }, "\u628A\u9884\u89C8\u56FE\u4E5F\u6253\u8FDB zip\uFF08\u9ED8\u8BA4\u4E0D\u5E26\uFF09")
            ])
          ]),
          result ? h("div", { key: "r", style: { ...S.hint, marginTop: 8, wordBreak: "break-all" } }, [
            h("div", { key: "p" }, "zip\uFF1A" + result.zip),
            h("div", { key: "h" }, "sha256\uFF1A" + result.sha256),
            h("div", { key: "a", style: S.actions }, [
              h(Btn, { key: "o", variant: "mini", onClick: () => {
                void api.post("osopen", { path: result.zip, mode: "folder" });
              } }, "\u6253\u5F00\u6587\u4EF6\u5939"),
              h(Btn, {
                key: "c2",
                variant: "mini",
                onClick: () => {
                  if (props.onCopy) props.onCopy("[asset-studio] \u53D1\u5E03 " + props.taskId + "\uFF1A" + result.zip + " \xB7 sha256 " + result.sha256);
                }
              }, "\u590D\u5236\u53D1\u5E03\u8BF4\u660E")
            ])
          ]) : null
        ]);
      }

      // client/src/views/InputAssetPicker.js
      function assetVersions(asset) {
        const seen = /* @__PURE__ */ new Set();
        for (const row of asset.versionShas || []) {
          const n = Number(row.version);
          if (Number.isInteger(n) && n > 0) seen.add(n);
        }
        const current = Number(asset.currentVersion);
        if (Number.isInteger(current) && current > 0) seen.add(current);
        return Array.from(seen).sort((a, b) => a - b);
      }
      function versionKey(assetId, version) {
        return assetId + "@v" + Number(version);
      }
      function InputAssetPicker(props) {
        const S = props.S;
        const api = props.api;
        const Thumb = props.Thumb;
        const open = props.open === true;
        const [assets, setAssets] = React.useState([]);
        const [busy, setBusy] = React.useState(false);
        const [error, setError] = React.useState("");
        const [query, setQuery] = React.useState("");
        const [picked, setPicked] = React.useState({});
        const activeInputs = (props.inputs || []).filter((item) => !item.removedAt);
        const existing = new Set(activeInputs.filter((item) => item.assetId && item.assetVersion != null).map((item) => versionKey(item.assetId, item.assetVersion)));
        React.useEffect(() => {
          if (!open) return void 0;
          setPicked({});
          setQuery("");
          setError("");
          let live = true;
          setBusy(true);
          void (async () => {
            try {
              const body = await api.post("assets", { session: props.session, assetType: "image" });
              if (body && body.error) throw new Error(body.error);
              if (live) setAssets(Array.isArray(body.assets) ? body.assets : []);
            } catch (failure) {
              if (live) setError(String(failure && failure.message || failure));
            } finally {
              if (live) setBusy(false);
            }
          })();
          return () => {
            live = false;
          };
        }, [open]);
        if (!open) return null;
        const versionsOf = (asset) => assetVersions(asset);
        const availableVersionsOf = (asset) => versionsOf(asset).filter((version) => !existing.has(versionKey(asset.id, version)));
        const toggle = (asset) => {
          setError("");
          setPicked((previous) => {
            if (previous[asset.id] !== void 0) {
              const next = { ...previous };
              delete next[asset.id];
              return next;
            }
            const available = availableVersionsOf(asset);
            if (!available.length) return previous;
            const current = Number(asset.currentVersion);
            return { ...previous, [asset.id]: available.includes(current) ? current : available[available.length - 1] };
          });
        };
        const setVersion = (assetId, version) => setPicked((previous) => ({ ...previous, [assetId]: Number(version) }));
        const needle = query.trim().toLowerCase();
        const visible = assets.filter((asset) => {
          if (needle === "") return true;
          return [asset.id, asset.alias, asset.name, asset.role, ...asset.tags || []].join(" ").toLowerCase().includes(needle);
        }).slice().sort((a, b) => String(b.lastUsedAt || "").localeCompare(String(a.lastUsedAt || "")) || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
        const pickedIds = Object.keys(picked);
        const pickedAssets = pickedIds.map((id) => assets.find((asset) => asset.id === id)).filter(Boolean);
        const pickedText = pickedAssets.map((asset) => asset.id + "@v" + picked[asset.id]).join(" \u2192 ");
        const submit = async () => {
          if (busy || pickedAssets.length === 0) return;
          setBusy(true);
          setError("");
          try {
            const added = [];
            for (const asset of pickedAssets) {
              const version = picked[asset.id];
              const body = await api.post("input", {
                session: props.session,
                taskId: props.taskId,
                action: "add",
                assetId: asset.id,
                version,
                role: asset.role || "ref",
                name: asset.alias || asset.name || ""
              });
              if (body && body.error) throw new Error(body.error);
              added.push({ asset, version, body });
            }
            if (props.onReload) await props.onReload();
            const names = added.map((item) => item.asset.id + "@v" + item.version).join("\u3001");
            const reused = added.filter((item) => item.body && item.body.created === false).length;
            if (props.onResult) props.onResult("\u5DF2\u52A0\u5165\u8F93\u5165\u6C60\uFF1A" + names + (reused ? "\uFF08\u590D\u7528\u5DF2\u6709 " + reused + " \u6761\uFF09" : ""));
            if (props.onClose) props.onClose();
          } catch (failure) {
            setError(String(failure && failure.message || failure));
          } finally {
            setBusy(false);
          }
        };
        return h(Modal, {
          S,
          open: true,
          size: "wide",
          title: "\u4ECE\u8D44\u4EA7\u6C60\u9009\u62E9\u8F93\u5165\uFF08\u56FE\u7247\uFF09",
          onClose: () => {
            if (!busy && props.onClose) props.onClose();
          }
        }, [
          h("div", { key: "top", style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: S.space8 } }, [
            h("div", { key: "q", style: { flex: "1 1 200px", minWidth: 160 } }, h(Field, {
              S,
              value: query,
              placeholder: "\u641C\u7D22 id / alias / \u6807\u7B7E / role",
              "data-probe": "input-asset-search",
              onChange: (event) => setQuery(event.target.value),
              style: { width: "100%" }
            })),
            h("span", { key: "n", style: S.hint }, visible.length + " / " + assets.length + " \u4E2A\u56FE\u7247\u8D44\u4EA7"),
            h(Btn, { key: "files", variant: "mini", disabled: busy, "data-probe": "input-asset-open-files", onClick: () => {
              if (props.onOpenFiles) props.onOpenFiles();
            } }, "\u4ECE\u6587\u4EF6\u5BFC\u5165\u2026")
          ]),
          h("div", { key: "hint", style: { ...S.hint, marginBottom: S.space8, lineHeight: S.lhBody } }, "\u6309\u52FE\u9009\u987A\u5E8F\u52A0\u5165\uFF1B\u6700\u540E\u4E00\u5F20\u4F1A\u4F5C\u4E3A\u9ED8\u8BA4\u62C6\u56FE\u5C42\u3002\u65B0\u7248\u672C\u9ED8\u8BA4\u7528 currentVersion\uFF1B\u9009\u65E7\u7248\u672C\u4F1A\u5728\u8F93\u5165\u6C60\u4E2D\u6309 assetId@version \u56FA\u5B9A\u3002"),
          error ? h("div", { key: "error", style: { ...S.hint, color: S.danger, marginBottom: S.space8 } }, error) : null,
          h("div", { key: "list", style: { maxHeight: 420, overflow: "auto", marginTop: S.space4 } }, busy && assets.length === 0 ? h("div", { key: "loading", style: { ...S.hint, padding: "16px 0" } }, "\u8BFB\u53D6\u8D44\u4EA7\u6C60\u4E2D\u2026") : visible.length === 0 ? h("div", { key: "empty", style: { ...S.hint, padding: "16px 0" } }, "\u6CA1\u6709\u5339\u914D\u7684\u56FE\u7247\u8D44\u4EA7\uFF1B\u53EF\u70B9\u53F3\u4E0A\u89D2\u300C\u4ECE\u6587\u4EF6\u5BFC\u5165\u2026\u300D\u5148\u5BFC\u5165\u8D44\u4EA7\u6C60\u3002") : visible.map((asset) => {
            const versions = versionsOf(asset);
            const available = availableVersionsOf(asset);
            const existingVersions = versions.filter((version) => existing.has(versionKey(asset.id, version)));
            const deprecated = asset.status === "deprecated";
            const disabled = busy || deprecated || available.length === 0;
            const chosen = picked[asset.id];
            return h("div", {
              key: asset.id,
              "data-probe": "input-asset-row-" + asset.id,
              style: { display: "flex", gap: S.space8, alignItems: "center", padding: "8px 0", borderTop: S.borderWidth + " solid " + S.line, opacity: deprecated ? 0.55 : 1 }
            }, [
              h(Checkbox, {
                key: "cb",
                S,
                checked: chosen !== void 0,
                disabled,
                "data-probe": "input-asset-check-" + asset.id,
                onChange: () => toggle(asset)
              }, h("span", { key: "row", style: { display: "flex", alignItems: "center", gap: S.space8, minWidth: 0 } }, [
                Thumb ? h(Thumb, { key: "t", abs: asset.abs, S, version: asset.sha256 || String(asset.currentVersion || ""), style: { width: 44, height: 44, flex: "0 0 44px", objectFit: "contain", borderRadius: S.radiusXs, background: S.checkerSmall } }) : null,
                h("span", { key: "m", style: { display: "flex", flexDirection: "column", gap: 2, minWidth: 0, textAlign: "left" } }, [
                  h("span", { key: "n", style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" } }, [
                    h("span", { key: "id", style: { fontFamily: S.fontCode, fontWeight: S.weightMedium, color: S.text } }, asset.id),
                    h(StatusBadge, { key: "st", S, status: asset.status }),
                    h("span", { key: "al", style: { color: S.text, overflow: "hidden", textOverflow: "ellipsis", maxWidth: 190, whiteSpace: "nowrap" } }, asset.alias || asset.name || "\uFF08\u672A\u547D\u540D\uFF09")
                  ]),
                  h("span", { key: "d", style: S.hint }, [
                    String(asset.w || "?") + "\xD7" + String(asset.h || "?"),
                    "v" + String(asset.currentVersion || "?") + (versions.length > 1 ? "\uFF08" + versions.length + " \u7248\uFF09" : ""),
                    "role " + String(asset.role || "ref"),
                    "\u88AB " + String(asset.usedByCount || 0) + " \u4E2A\u8F93\u5165\u6C60\u5F15\u7528",
                    asset.lastUsedAt ? "\u6700\u8FD1\u7528\u4E8E\u8F93\u5165 " + fmtTime(asset.lastUsedAt) : "",
                    ...(asset.tags || []).slice(0, 4)
                  ].filter(Boolean).join(" \xB7 ")),
                  existingVersions.length ? h("span", { key: "ex", style: { ...S.hint, color: S.warn, fontSize: S.fontXs } }, "\u5DF2\u5728\u8F93\u5165\u6C60\uFF1A" + existingVersions.map((version) => "v" + version).join("\u3001")) : null
                ])
              ])),
              chosen !== void 0 && available.length > 1 ? h("div", { key: "ver", style: { width: 104, flex: "0 0 104px" } }, h(Select, {
                S,
                options: available.map((version) => ({ value: String(version), label: "\u5F15\u7528 v" + version })),
                value: String(chosen),
                onChange: (value) => setVersion(asset.id, value),
                "data-probe": "input-asset-version-" + asset.id
              })) : chosen !== void 0 ? h("span", { key: "ver", style: { ...S.hint, width: 104, flex: "0 0 104px" } }, "\u5F15\u7528 v" + String(chosen)) : null,
              disabled && !busy && !deprecated && available.length === 0 ? h("span", { key: "all", style: { ...S.hint, color: S.muted, flex: "0 0 auto" } }, "\u5168\u90E8\u7248\u672C\u5DF2\u5728\u8F93\u5165\u6C60") : null
            ].filter(Boolean));
          })),
          h("div", { key: "foot", style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: S.space8, paddingTop: S.space8, borderTop: S.borderWidth + " solid " + S.line } }, [
            h("span", { key: "picked", "data-probe": "input-asset-picked", style: S.hint }, pickedText ? "\u5DF2\u9009 " + pickedAssets.length + "\uFF1A" + pickedText : "\u5C1A\u672A\u52FE\u9009\uFF1B\u6700\u540E\u52FE\u9009\u7684\u4E00\u5F20\u4F1A\u6210\u4E3A\u9ED8\u8BA4\u62C6\u56FE\u5C42"),
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h(Btn, { key: "cancel", variant: "mini", disabled: busy, onClick: () => {
              if (props.onClose) props.onClose();
            } }, "\u53D6\u6D88"),
            h(Btn, { key: "add", variant: "primary", disabled: busy || pickedAssets.length === 0, "data-probe": "input-asset-add", onClick: () => {
              void submit();
            } }, busy ? "\u52A0\u5165\u4E2D\u2026" : "\u52A0\u5165\u8F93\u5165\u6C60\uFF08" + pickedAssets.length + "\uFF09")
          ])
        ]);
      }

      // client/src/views/HistoryCardHeader.js
      function HistoryCardHeader(props) {
        const S = props.S;
        const t2 = props.t;
        const fill2 = props.fill;
        const result = props.result;
        const keeps = props.keeps || [];
        const expanded = props.openLayerId === result.id;
        const compareMode = props.compareMode || "";
        const prevResult = (props.layerResults || [])[props.resultIndex + 1] || null;
        const params = result.params || {};
        const maxSide = Array.isArray(params.maxSide) ? Math.max.apply(null, params.maxSide) : params.maxSide;
        const parts = [
          h("span", { key: "id", style: { font: "12px ui-monospace,monospace" } }, result.id),
          h("span", { key: "n", style: S.badge }, fill2(t2("layers"), { count: (result.layers || []).length }))
        ];
        if (result.kind === "derive") {
          const title = result.display && result.display.title || "\u6D3E\u751F: " + String(result.op || "");
          parts.push(h("span", { key: "dv", style: { ...S.badge, color: S.keepAccent, fontWeight: S.weightMedium } }, title));
        }
        if (result.elapsedMs) parts.push(h("span", { key: "e", style: S.hint }, fill2(t2("sec"), { sec: Math.round(result.elapsedMs / 1e3) })));
        if (params.steps !== void 0) parts.push(h("span", { key: "st", style: S.hint }, params.steps + " \u6B65"));
        if (maxSide !== void 0) parts.push(h("span", { key: "sz", style: S.hint }, "\u957F\u8FB9 " + maxSide));
        const roundKeeps = keeps.filter((item) => item.resultId === result.id).length;
        const otherRounds = keeps.filter((item) => item.resultId !== result.id);
        if (roundKeeps > 0) parts.push(h("span", { key: "kp", style: { color: S.keepAccent, fontSize: S.fontXs, fontWeight: S.weightMedium } }, "\u4FDD\u7559 " + roundKeeps));
        else if (otherRounds.length > 0) {
          parts.push(h(
            "span",
            { key: "kp", style: { ...S.hint, color: S.muted } },
            "\u672A\u4FDD\u7559\uFF08\u4FDD\u7559\u5728 " + Array.from(new Set(otherRounds.map((item) => item.resultId))).join("\u3001") + "\uFF09"
          ));
        }
        if (expanded) {
          const cmpOptions = [{ value: "", label: "\u5BF9\u6BD4\u2026" }];
          if (keeps.length > 0) cmpOptions.push({ value: "stack", label: "\u5BF9\u6BD4\u5C42\u6808\uFF08" + keeps.length + " \u5C42\uFF09" });
          if (prevResult) cmpOptions.push({ value: "prev", label: "\u5BF9\u6BD4\u4E0A\u4E00\u8F6E\uFF08" + prevResult.id + "\uFF09" });
          if (cmpOptions.length > 1) {
            parts.push(h("div", {
              key: "cmp",
              "data-probe": "compare-select",
              style: { marginLeft: "auto", minWidth: 150 },
              onClick: (event) => event.stopPropagation(),
              onMouseDown: (event) => event.stopPropagation(),
              onPointerDown: (event) => event.stopPropagation()
            }, h(Select, {
              S,
              options: cmpOptions,
              value: compareMode,
              onChange: (value) => {
                if (props.onCompare) props.onCompare(value);
                if (props.mark) props.mark("compare", result.id + " -> " + (value || "off"));
              }
            })));
          }
        }
        parts.push(h("span", {
          key: "tg",
          style: { ...S.hint, marginLeft: expanded ? 6 : "auto", color: S.muted, display: "inline-flex", alignItems: "center", gap: 4 }
        }, expanded ? "\u6536\u8D77" : "\u5C55\u5F00", h(Icon, { key: "i", S, name: expanded ? "up" : "down", size: 13, strokeWidth: 1.8 })));
        const line = h("div", {
          key: "line",
          style: { ...S.resultLine, cursor: "pointer", borderTop: "none", paddingBottom: 2 },
          title: expanded ? "\u6536\u8D77" : "\u5C55\u5F00\u56FE\u5C42\u4E0E\u753B\u5E03",
          onClick: () => {
            if (expanded) {
              if (props.onCompare) props.onCompare("");
              if (props.onToggle) props.onToggle("__none__");
            } else if (props.onToggle) {
              props.onToggle(result.id);
            }
          }
        }, parts);
        const detailBits = [
          result.engine || "Qwen-Image-Layered",
          (params.layers === void 0 ? "?" : params.layers) + " \u5C42",
          (params.steps === void 0 ? "?" : params.steps) + " \u6B65",
          "\u957F\u8FB9 " + (maxSide === void 0 ? "?" : maxSide)
        ];
        if (params.seed !== void 0) detailBits.push("seed " + params.seed);
        const shown = result.display;
        const detailLine = shown && Array.isArray(shown.rows) && shown.rows.length ? h("div", {
          key: "det",
          style: { ...S.hint, marginTop: 2, paddingLeft: 2, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }
        }, [shown.title ? h("span", { key: "t", style: { color: S.text, fontWeight: S.weightMedium } }, shown.title) : null].concat(shown.rows.map((row, rowIndex) => h("span", { key: "r" + rowIndex }, props.displayRowText ? props.displayRowText(S, row) : String(row)))).filter(Boolean)) : h(
          "div",
          { key: "det", style: { ...S.hint, marginTop: 2, paddingLeft: 2 } },
          "\u73AF\u5883\u4E0E\u53C2\u6570\uFF1A" + detailBits.join(" \xB7 ") + (params.prompt ? " \xB7 \u63D0\u793A\uFF1A" + params.prompt : "")
        );
        return [line, detailLine];
      }

      // client/src/views/StackView.js
      function StackView(props) {
        const api = props.api;
        const Thumb = props.Thumb;
        const S = props.S;
        const [src, setSrc] = React.useState("");
        const [error, setError] = React.useState("");
        const keeps = props.keeps || [];
        const hidden = props.hiddenKeys || [];
        const key = keeps.map((item) => item.resultId + "#" + item.index + "@" + JSON.stringify(item.bbox || null)).join(",") + "|" + hidden.join(",");
        React.useEffect(() => {
          let live = true;
          const visible = keeps.filter((item) => !hidden.includes(item.resultId + "#" + item.index));
          if (visible.length === 0) {
            setSrc("");
            setError("");
            return () => {
              live = false;
            };
          }
          void (async () => {
            try {
              const loaded = [];
              for (const item of visible) {
                const abs = (props.layerAbs || /* @__PURE__ */ new Map()).get(item.resultId + "#" + item.index);
                if (!abs) continue;
                const response = await fetch(api.image(abs, props.version || ""), { cache: "no-store" });
                if (!response.ok) throw new Error("HTTP " + String(response.status));
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const image = await new Promise((resolve, reject) => {
                  const element = new Image();
                  element.onload = () => resolve(element);
                  element.onerror = () => reject(new Error("decode failed"));
                  element.src = url;
                });
                loaded.push({ image, url, bbox: item.bbox || null });
              }
              if (!live) return;
              if (loaded.length === 0) {
                setError("\u6CA1\u6709\u53EF\u5408\u6210\u7684\u5C42");
                return;
              }
              const width = props.canvas && props.canvas.w || Math.max.apply(null, loaded.map((row) => row.image.naturalWidth));
              const height = props.canvas && props.canvas.h || Math.max.apply(null, loaded.map((row) => row.image.naturalHeight));
              const canvas = document.createElement("canvas");
              canvas.width = width;
              canvas.height = height;
              const ctx = canvas.getContext("2d");
              for (const row of loaded) {
                const bbox = row.bbox || { x: 0, y: 0, w: width, h: height };
                ctx.drawImage(row.image, bbox.x, bbox.y, bbox.w, bbox.h);
              }
              const dataUrl = canvas.toDataURL("image/png");
              for (const row of loaded) URL.revokeObjectURL(row.url);
              setSrc(dataUrl);
              setError("");
            } catch (failure) {
              if (live) setError(String(failure && failure.message || failure));
            }
          })();
          return () => {
            live = false;
          };
        }, [key]);
        if (error !== "") return h("div", { style: S.error }, error);
        if (!src) return h("div", { style: { ...S.hint, padding: 20 } }, "\u5408\u6210\u4E2D\u2026\uFF08\u6CA1\u6709\u53EF\u89C1\u5C42\u65F6\u4E0D\u4F1A\u51FA\u56FE\uFF09");
        return h(Thumb, {
          src,
          alt: "\u5C42\u6808\u5408\u6210\u56FE",
          S,
          style: S.stackPreviewImg,
          onZoom: () => {
            if (props.onZoom) props.onZoom(src, "\u5C42\u6808\uFF08" + keeps.length + " \u5C42\uFF09");
          }
        });
      }

      // client/src/views/PreviewToolbar.js
      function PreviewToolbar(props) {
        const S = props.S;
        const frameBar = props.frameLock ? null : h(Tip, {
          S,
          text: "\u5185\u5BB9\uFF1A\u6309\u53EF\u89C1\u5C42\u5E76\u96C6\u88C1\u5207\uFF0C\u9002\u5408\u770B\u8FD9\u4E00\u8F6E\u4EA7\u51FA\u4E86\u4EC0\u4E48\uFF1B\u753B\u5E03\uFF1A\u6309\u4EFB\u52A1\u753B\u5E03\u5750\u6807\uFF0C\u9002\u5408\u770B\u4F4D\u7F6E\u3002\u5BF9\u6BD4\u6A21\u5F0F\u56FA\u5B9A\u753B\u5E03\u3002"
        }, h(Segmented, {
          S,
          value: props.frame,
          label: "\u9884\u89C8\u753B\u6846",
          options: [{ value: "content", label: "\u5185\u5BB9" }, { value: "canvas", label: "\u753B\u5E03" }],
          onChange: (value) => {
            if (props.onFrame) props.onFrame(value);
          }
        }));
        const stackButton = h(Btn, {
          key: "btn",
          variant: "ghost",
          selected: props.stackOpen,
          style: { ...S.stackBtn, position: "static", top: "auto", right: "auto" },
          "aria-expanded": props.stackOpen ? "true" : "false",
          title: "\u56FE\u5C42\u5217\u8868\uFF1A\u7F16\u8F91 / \u539F\u59CB / \u66F4\u65B0 / \u56DE\u9000 / \u518D\u751F\u6210 / \u4FDD\u7559",
          onClick: () => {
            if (props.onToggleStack) props.onToggleStack();
          }
        }, ["\u56FE\u5C42\u6808 " + props.visibleCount + "/" + props.total, h(Icon, { key: "ic", S, name: props.stackOpen ? "up" : "down", size: 14, color: S.muted })]);
        return h("div", {
          key: "pbar",
          style: { position: "absolute", top: 8, right: 8, zIndex: 6, display: "flex", alignItems: "center", gap: 6 }
        }, [frameBar, stackButton].filter(Boolean));
      }

      // client/src/persist.js
      var PREFIX = "asset-studio:ui:";
      function readPersisted(key, fallback) {
        try {
          const raw = window.localStorage.getItem(PREFIX + key);
          if (raw === null) return fallback;
          return JSON.parse(raw);
        } catch (error) {
          return fallback;
        }
      }
      function writePersisted(key, value) {
        try {
          window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
        } catch (error) {
        }
      }
      function usePersistedState(key, initial) {
        const [value, setValue] = React.useState(() => readPersisted(key, initial));
        const set = (next) => {
          setValue((prev) => {
            const resolved = typeof next === "function" ? next(prev) : next;
            writePersisted(key, resolved);
            return resolved;
          });
        };
        return [value, set];
      }

      // client/src/views/ReviewView.js
      function ReviewView(props) {
        const api = props.api;
        const fill2 = props.fill;
        const t2 = props.t;
        const Thumb = props.Thumb;
        const Lightbox2 = props.Lightbox;
        const EyeIcon = props.EyeIcon;
        const refreshBus2 = props.refreshBus;
        const [pendingOriginal, setPendingOriginal] = React.useState("");
        const S = props.S;
        const [stackSize, setStackSize] = useStoredSize("stack", { w: 340, h: 0 });
        const session = props.session;
        const taskId = props.taskId;
        const result = props.result;
        const layerList = result.layers || [];
        React.useEffect(() => {
          debug("review-result", result.id + " differs=[" + layerList.filter((layer) => layer.originalDiffers === true).map((layer) => layer.index).join(",") + "] dirty=[" + (props.dirty || []).join(",") + "] count=" + layerList.length);
        }, [result]);
        const [images, setImages] = React.useState(null);
        const uiKey = String(props.taskId || "") + ":" + String(result.id || "");
        const [visibility, setVisibility] = usePersistedState("review:" + uiKey + ":visibility", {});
        const [note, setNote] = React.useState(result.review && result.review.note || "");
        const [message, setMessage] = React.useState("");
        const [error, setError] = React.useState("");
        const [stackOpen, setStackOpen] = usePersistedState("review:" + uiKey + ":stackOpen", false);
        const [zoom, setZoom] = React.useState(null);
        const [frame, setFrame] = React.useState(() => {
          try {
            return localStorage.getItem("ls-preview-frame") === "canvas" ? "canvas" : "content";
          } catch (error2) {
            return "content";
          }
        });
        const frameMode = props.frameLock || frame;
        const [frameView, setFrameView] = React.useState(null);
        const canvasRef = React.useRef(null);
        React.useEffect(() => {
          let live = true;
          const urls = [];
          void (async () => {
            try {
              const loaded = [];
              for (const layer of layerList) {
                const response = await fetch(api.image(layer.abs), { cache: "no-store" });
                if (!response.ok) throw new Error("HTTP " + String(response.status));
                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                urls.push(url);
                const image = await new Promise((resolve, reject) => {
                  const element = new Image();
                  element.onload = () => resolve(element);
                  element.onerror = () => reject(new Error("decode failed: " + layer.path));
                  element.src = url;
                });
                loaded.push({ ...layer, url, image });
              }
              if (!live) return;
              setImages(loaded);
              const picked = result.review && result.review.selected || [];
              const initial = {};
              for (const layer of loaded) {
                const empty = typeof layer.alpha_max === "number" && layer.alpha_max < 60;
                initial[layer.index] = picked.length === 0 ? !empty : picked.includes(layer.index);
              }
              setVisibility(initial);
              mark("review-open", taskId + " " + result.id);
            } catch (failure) {
              mark("review-fail", failure);
              if (live) setError(String(failure && failure.message || failure));
            }
          })();
          return () => {
            live = false;
            for (const url of urls) URL.revokeObjectURL(url);
          };
        }, [result.id]);
        React.useEffect(() => {
          const canvas = canvasRef.current;
          if (canvas === null || images === null || images.length === 0) return;
          const base = images[0].image;
          const canvasSize = props.canvas || { w: base.naturalWidth || 1, h: base.naturalHeight || 1 };
          let view = { x: 0, y: 0, w: canvasSize.w || 1, h: canvasSize.h || 1 };
          if (frameMode === "content") {
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const layer of images) {
              if (visibility[layer.index] !== true) continue;
              const box = layer.trim && layer.trim.w && layer.trim.h ? layer.trim : { x: 0, y: 0, w: layer.image.naturalWidth || 1, h: layer.image.naturalHeight || 1 };
              minX = Math.min(minX, box.x);
              minY = Math.min(minY, box.y);
              maxX = Math.max(maxX, box.x + box.w);
              maxY = Math.max(maxY, box.y + box.h);
            }
            if (Number.isFinite(minX) && maxX > minX && maxY > minY) {
              view = { x: Math.round(minX), y: Math.round(minY), w: Math.round(maxX - minX), h: Math.round(maxY - minY) };
            }
          }
          canvas.width = view.w;
          canvas.height = view.h;
          const ctx = canvas.getContext("2d");
          if (ctx === null) return;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (const layer of images) {
            if (visibility[layer.index] !== true) continue;
            const box = layer.trim && layer.trim.w && layer.trim.h ? layer.trim : { x: 0, y: 0, w: canvas.width, h: canvas.height };
            ctx.drawImage(layer.image, box.x, box.y, box.w, box.h);
          }
          setFrameView(view);
        }, [images, visibility, props.canvas, frameMode]);
        React.useEffect(() => {
          if (!stackOpen) return void 0;
          const onKey = (event) => {
            if (event.key === "Escape") setStackOpen(false);
          };
          window.addEventListener("keydown", onKey);
          return () => window.removeEventListener("keydown", onKey);
        }, [stackOpen]);
        const visibleIndices = (images || []).filter((layer) => visibility[layer.index] === true).map((layer) => layer.index);
        const visibleCount = visibleIndices.length;
        const showAll = (value) => {
          const next = {};
          for (const layer of images || []) next[layer.index] = value;
          setVisibility(next);
        };
        const metaParts = [];
        metaParts.push(h("span", { key: "id", style: { font: "12px ui-monospace,monospace" } }, result.id));
        metaParts.push(h("span", { key: "layers", style: S.badge }, fill2(t2("layers"), { count: layerList.length })));
        if (result.elapsedMs) metaParts.push(h("span", { key: "el", style: S.hint }, fill2(t2("sec"), { sec: Math.round(result.elapsedMs / 1e3) })));
        if (result.reconstruction && result.reconstruction.mean_abs_diff !== void 0) {
          metaParts.push(h("span", { key: "re", style: S.hint }, fill2(t2("recon"), { value: result.reconstruction.mean_abs_diff })));
        }
        if (result.workbenchOrigin) {
          const wo = result.workbenchOrigin;
          const label = wo.kind === "pipeline" ? "\u7BA1\u7EBF " + (wo.pipelineId || "") : wo.kind === "session" ? "\u4F1A\u8BDD " + (wo.sessionKey || "") : "";
          metaParts.push(h(
            "span",
            { key: "wb", style: S.hint, title: "\u6765\u81EA\u5DE5\u4F5C\u53F0\u8FC7\u7A0B\u5C42\uFF08\u5DF2\u590D\u5236\u8FDB\u6B63\u5F0F\u8F6E\u6B21\uFF09" },
            "\u6765\u6E90\uFF1A\u5DE5\u4F5C\u53F0" + (label ? " / " + label : "") + " \xB7 " + String(wo.relative || "")
          ));
        }
        const stackRows = (images === null ? [] : images.slice().reverse()).map((layer) => {
          const on = visibility[layer.index] === true;
          const empty = typeof layer.alpha_max === "number" && layer.alpha_max < 60;
          const eye = h(Btn, {
            key: "eye",
            type: "button",
            style: S.eye,
            variant: "icon",
            "aria-pressed": on ? "true" : "false",
            onClick: () => setVisibility((current) => ({ ...current, [layer.index]: current[layer.index] !== true }))
          }, h(EyeIcon, { open: on }));
          const thumb = h(Thumb, {
            key: "th",
            src: layer.url,
            S,
            style: S.layerThumb,
            version: [layer.sha256, layer.mtimeMs, layer.size].filter((part) => part !== void 0 && part !== "" && part !== 0).join(":") || props.imgVersion || "",
            onZoom: (url, abs) => setZoom({ src: abs ? "" : url, abs: abs || "", version: props.imgVersion || "", title: "layer_" + String(layer.index).padStart(2, "0") })
          });
          const layerMissing = layer.missing === true;
          const layerDirty = (props.dirty || []).indexOf(layer.path) >= 0;
          const name = h(
            "span",
            { key: "nm", style: { ...S.layerName, color: layerDirty ? S.warn : void 0 } },
            "layer_" + String(layer.index).padStart(2, "0") + (layerMissing ? " \xB7 \u6587\u4EF6\u7F3A\u5931" : layerDirty ? " \xB7 \u672A\u63D0\u4EA4" : "")
          );
          const editBtn = h(Btn, {
            key: "ed",
            variant: "mini",
            disabled: layerMissing,
            title: layerMissing ? "\u6587\u4EF6\u4E0D\u5728\u78C1\u76D8\u4E0A\uFF0C\u5148\u6062\u590D\u6216\u91CD\u8DD1\u8FD9\u4E00\u8F6E" : void 0,
            onClick: () => {
              void api.post("osopen", { path: layer.abs, mode: "editor" }).then((body) => {
                if (body && body.error) setError(body.error);
              });
            }
          }, "\u7F16\u8F91");
          const deriveBtn = typeof props.onDerive === "function" ? h(Btn, {
            key: "dr",
            variant: "mini",
            "data-probe": "layer-derive",
            title: "\u4EE5\u6B64\u5C42\u518D\u751F\u6210\u65B0\u8F6E\u6B21\uFF08clean\uFF1A\u7528\u81EA\u8EAB alpha \u5F53 mask\uFF09",
            onClick: () => props.onDerive(result.id, layer.index)
          }, "\u518D\u751F\u6210") : null;
          const note2 = (text) => {
            if (typeof props.onMessage === "function") props.onMessage(text);
            else setError(text);
          };
          const originalKey = String(layer.index);
          const originalPending = pendingOriginal === originalKey;
          const originalBtn = layer.originalDiffers === true && !layerMissing ? h(Btn, {
            key: "og",
            variant: originalPending ? "primary" : "mini",
            "data-probe": "layer-original",
            title: originalPending ? "\u518D\u70B9\u4E00\u6B21\u786E\u8BA4\uFF1A\u7528\u539F\u59CB\u7248\u672C\u8986\u76D6\u5F53\u524D\u5185\u5BB9\uFF08\u786E\u8BA4\u4F1A\u5931\u6548\uFF09" : "\u6062\u590D\u4E3A\u8FD9\u5C42\u521A\u4EA7\u51FA\u65F6\u7684\u5185\u5BB9\uFF08\u539F\u59CB\u5FEB\u7167\uFF09",
            onPointerDown: (event) => {
              if (event) event.stopPropagation();
            },
            onClick: () => {
              mark("original-click", originalKey + (originalPending ? " confirm" : " first"));
              if (!originalPending) {
                setPendingOriginal(originalKey);
                if (typeof props.onMessage === "function") props.onMessage("\u518D\u70B9\u4E00\u6B21\u300C\u786E\u8BA4\u6062\u590D\u300D\u624D\u4F1A\u7528\u539F\u59CB\u7248\u672C\u8986\u76D6\u8FD9\u4E00\u5C42");
                return;
              }
              setPendingOriginal("");
              void api.post("original", { session, path: layer.abs }).then((body) => {
                if (body && body.error) {
                  if (typeof props.onMessage === "function") props.onMessage(body.error);
                  return;
                }
                if (typeof props.onMessage === "function") props.onMessage(body.message || "\u5DF2\u6062\u590D\u539F\u59CB\u7248\u672C\uFF1B\u786E\u8BA4\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4\u8FD9\u7248");
                refreshBus2.emit();
                if (typeof props.onChanged === "function") props.onChanged();
                info("review-original", result.id + "#" + layer.index);
                refreshGitState();
              });
            }
          }, originalPending ? "\u786E\u8BA4\u6062\u590D" : "\u539F\u59CB") : null;
          const revertBtn = layerDirty && !layerMissing ? h(Btn, {
            key: "rv",
            variant: "mini",
            "data-probe": "layer-revert",
            title: "\u4E22\u5F03\u8FD9\u4E00\u5C42\u672A\u63D0\u4EA4\u7684\u6539\u52A8\uFF08git checkout\uFF09",
            onClick: () => {
              void api.post("revert", { session, path: layer.abs }).then((body) => {
                if (body && body.error) {
                  note2(body.error);
                  return;
                }
                note2("\u5DF2\u56DE\u9000\u5230\u5DF2\u63D0\u4EA4\u7248\u672C");
                refreshBus2.emit();
                if (typeof props.onChanged === "function") props.onChanged();
                info("review-revert", result.id + "#" + layer.index);
                refreshGitState();
              });
            }
          }, "\u56DE\u9000") : null;
          const updateBtn = layerDirty ? h(Btn, {
            key: "up",
            variant: "mini",
            onClick: () => {
              void api.post("update", { session, path: layer.abs, by: "user" }).then((body) => {
                if (body && body.error) {
                  if (typeof props.onMessage === "function") props.onMessage(body.error);
                  else setError(body.error);
                  return;
                }
                const note4 = body.confirmInvalidated ? "\u5DF2\u63D0\u4EA4\uFF1B\u5C42\u5185\u5BB9\u53D8\u4E86\uFF0C\u786E\u8BA4\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4\u8FD9\u7248" : body.layersTouched ? "\u5DF2\u63D0\u4EA4\uFF1B\u5C42\u54C8\u5E0C\u5DF2\u5237\u65B0" : body.message || "\u5DF2\u66F4\u65B0";
                if (typeof props.onMessage === "function") props.onMessage(note4);
                refreshBus2.emit();
                if (typeof props.onChanged === "function") props.onChanged();
                info("review-update", result.id + "#" + layer.index);
                refreshGitState();
              });
            }
          }, "\u66F4\u65B0") : null;
          const noteText = layerMissing ? "" : on ? "" : "\xB7 ";
          const trimText = layer.trim && layer.trim.w && layer.trim.h ? " \xB7 " + layer.trim.w + "\xD7" + layer.trim.h + " @(" + layer.trim.x + "," + layer.trim.y + ")" : "";
          const note3 = h("span", { key: "nt", style: layerMissing ? { ...S.layerNote, color: S.danger } : S.layerNote }, layerMissing ? "\u6587\u4EF6\u4E0D\u5728\u78C1\u76D8\u4E0A\uFF08\u5916\u90E8\u5220\u9664\u6216\u79FB\u52A8\u4E86\uFF09" : noteText + (empty ? t2("emptyLayer") : fill2(t2("alpha"), { min: layer.alpha_min ?? "?", max: layer.alpha_max ?? "?" })) + trimText);
          const kept = (props.keeps || []).some((item) => item.resultId === result.id && item.index === layer.index);
          const keepBtn = h(Btn, {
            key: "keep",
            variant: kept ? "keepOn" : "mini",
            "aria-pressed": kept ? "true" : "false",
            disabled: layerDirty || layerMissing,
            title: layerMissing ? "\u8FD9\u5C42\u6587\u4EF6\u7F3A\u5931\uFF0C\u4E0D\u80FD\u4FDD\u7559" : layerDirty ? "\u8FD9\u5C42\u6709\u672A\u63D0\u4EA4\u6539\u52A8\uFF1A\u5148\u300C\u66F4\u65B0\u300D\u63D0\u4EA4\u6216\u300C\u56DE\u9000\u300D\u4E22\u5F03\uFF0C\u518D\u4FDD\u7559" : kept ? "\u5DF2\u4FDD\u7559\uFF1A\u8BC4\u5BA1\u901A\u8FC7\u540E\u5B83\u5C31\u662F\u5BFC\u51FA\u7269\uFF1B\u8BC4\u5BA1\u4E0D\u901A\u8FC7\u65F6\u8FD9\u4EFD\u9009\u62E9\u4F1A\u7559\u7740\uFF0C\u548C\u4E0B\u4E00\u8F6E\u5BF9\u6BD4\u540E\u518D\u5B9A" : "\u4FDD\u7559\u8FD9\u4E00\u5C42\uFF1A\u8BC4\u5BA1\u901A\u8FC7\u540E\u4F5C\u4E3A\u5BFC\u51FA\u7269\uFF1B\u4E0D\u901A\u8FC7\u65F6\u4E5F\u4F1A\u7559\u5B58\uFF0C\u4F9B\u4E0E\u4E0B\u4E00\u8F6E\u5BF9\u6BD4",
            onClick: () => {
              if (props.onKeep) props.onKeep(result.id, layer.index, !kept);
            }
          }, kept ? "\u5DF2\u4FDD\u7559" : "\u4FDD\u7559");
          return h("div", { key: layer.index, style: on ? S.layerRow : { ...S.layerRow, opacity: 0.45 } }, [eye, thumb, name, editBtn, originalBtn, updateBtn, revertBtn, deriveBtn, keepBtn, note3].filter(Boolean));
        });
        const dirtyCount = (props.dirty || []).length;
        const commitAllBtn = dirtyCount > 0 ? h(Btn, {
          key: "ca",
          variant: "mini",
          "data-probe": "commit-all",
          title: "\u63D0\u4EA4\u5168\u90E8 " + dirtyCount + " \u4E2A\u672A\u63D0\u4EA4\u6587\u4EF6\uFF08git commit\uFF09",
          onClick: () => {
            void api.post("commit", { session, message: "manual: \u9762\u677F\u63D0\u4EA4\u5168\u90E8\u6539\u52A8" }).then((body) => {
              if (body && body.error) {
                if (typeof props.onMessage === "function") props.onMessage(body.error);
                return;
              }
              if (typeof props.onMessage === "function") props.onMessage("\u5DF2\u63D0\u4EA4 " + dirtyCount + " \u4E2A\u6587\u4EF6\uFF1A" + (body.message || ""));
              refreshBus2.emit();
              info("review-commit", String(dirtyCount));
              refreshGitState();
              if (typeof props.onChanged === "function") props.onChanged();
            });
          }
        }, "\u63D0\u4EA4\u5168\u90E8 " + dirtyCount) : null;
        const headParts = [
          h("span", { key: "tt", style: S.ddTitle }, t2("stack") + " \xB7 " + visibleCount + "/" + (images || []).length),
          h("span", {
            key: "keepsum",
            style: { ...S.hint, flex: "0 0 auto", color: (props.keeps || []).length ? S.keepAccent : S.muted }
          }, "\u672C\u8F6E\u4FDD\u7559 " + (props.keeps || []).filter((item) => item.resultId === result.id).length + " \xB7 \u5168\u5C40 " + (props.keeps || []).length),
          h("span", {
            key: "lg",
            style: { ...S.hint, flex: "1 1 auto", minWidth: 0, textAlign: "left" },
            title: "\u300C\u4FDD\u7559\u300D= \u5BFC\u51FA\u5019\u9009\uFF0C\u53EF\u8DE8\u8F6E\uFF1B\u300C\u773C\u775B\u300D\u53EA\u63A7\u5236\u770B\u4E0D\u770B"
          }, "\u4FDD\u7559=\u5BFC\u51FA\u5019\u9009"),
          commitAllBtn,
          h(Btn, { key: "all", type: "button", style: S.mini, variant: "mini", onClick: () => showAll(true) }, t2("showAll")),
          h(Btn, { key: "none", type: "button", style: S.mini, variant: "mini", onClick: () => showAll(false) }, t2("hideAll"))
        ];
        const stackHandle = h("div", {
          key: "rz",
          title: "\u62D6\u52A8\u8C03\u6574\u5BBD\u5EA6",
          onPointerDown: (event) => {
            try {
              event.preventDefault();
            } catch (error2) {
            }
            const startX = event.clientX;
            const startW = stackSize.w || 340;
            const move = (moveEvent) => {
              const next = Math.min(720, Math.max(240, startW - (moveEvent.clientX - startX)));
              setStackSize({ w: next, h: 0 });
            };
            const up = () => {
              window.removeEventListener("pointermove", move);
              window.removeEventListener("pointerup", up);
            };
            window.addEventListener("pointermove", move);
            window.addEventListener("pointerup", up);
          },
          style: { position: "absolute", left: 0, top: 0, bottom: 0, width: 6, cursor: "ew-resize", zIndex: 2 }
        });
        const dropdown = h("div", {
          key: "dd",
          style: { ...S.dropdown, width: "min(" + (stackSize.w || 340) + "px, calc(100% - 16px))" }
        }, [
          stackHandle,
          h("div", { key: "inner", style: S.dropdownInner }, [
            h("div", { key: "head", style: S.ddHead }, headParts),
            h("div", { key: "body", className: "dshas-scroll", style: S.ddBody }, stackRows)
          ])
        ]);
        const previewBar = h(PreviewToolbar, {
          S,
          frame,
          frameLock: props.frameLock,
          stackOpen,
          onToggleStack: () => setStackOpen(!stackOpen),
          visibleCount,
          total: (images || []).length,
          onFrame: (value) => {
            setFrame(value);
            try {
              localStorage.setItem("ls-preview-frame", value);
            } catch (error2) {
            }
          }
        });
        const stageChildren = [
          h("canvas", {
            key: "cv",
            ref: canvasRef,
            style: { ...S.canvas, cursor: "zoom-in" },
            "data-role": "composite",
            title: "\u70B9\u51FB\u67E5\u770B\u5927\u56FE",
            onClick: () => {
              const node = canvasRef.current;
              if (node === null) return;
              try {
                setZoom({ src: node.toDataURL("image/png"), title: "\u5408\u6210\u9884\u89C8" });
              } catch (error2) {
                mark("zoom-fail", error2);
              }
            }
          }),
          previewBar,
          stackOpen ? h("div", { key: "bd", style: S.backdrop, onClick: () => setStackOpen(false) }) : null,
          stackOpen ? dropdown : null
        ];
        if (frameView) {
          metaParts.push(h("span", { key: "fv", style: S.hint }, (frameMode === "content" ? "\u5185\u5BB9 " : "\u753B\u5E03 ") + frameView.w + "\xD7" + frameView.h + " @ (" + frameView.x + "," + frameView.y + ")"));
        }
        const stage = h("div", { key: "stage", style: S.stage }, stageChildren);
        const selectedText = visibleIndices.length === 0 ? "\u5DF2\u9009\uFF1A\u65E0\uFF08\u7B49\u4E8E\u8FD9\u8F6E\u5168\u4E0D\u8981\uFF09" : "\u5DF2\u9009 " + visibleIndices.length + " \u5C42\uFF1A" + visibleIndices.slice().sort((x, y) => x - y).join(", ");
        const actions = h("div", { key: "act", style: S.actions }, [
          h("span", { key: "c", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u52FE\u9009\u300C\u4FDD\u7559\u300D= \u8FD9\u4E00\u5C42\u8981\uFF1B\u773C\u775B\u53EA\u63A7\u5236\u770B\u4E0D\u770B"),
          props.onClose ? h(Btn, { key: "close", type: "button", style: S.btn, onClick: props.onClose }, t2("close")) : null
        ]);
        const children = [
          h("div", { key: "meta", style: S.resultLine }, metaParts),
          images === null ? h("div", { key: "ld", style: S.empty }, t2("loading")) : stage,
          actions,
          result.reviewStale ? h("div", { key: "stale", style: S.warnLine }, "\u26A0 \u8BC4\u5BA1\u4E4B\u540E\u8FD9\u4E9B\u5C42\u88AB\u5916\u90E8\u7A0B\u5E8F\u6539\u8FC7\uFF1A" + ((result.reviewStaleFiles || []).join("\u3001") || "\u672A\u77E5") + "\uFF0C\u5EFA\u8BAE\u91CD\u65B0\u786E\u8BA4\u7ED3\u8BBA") : null,
          error !== "" ? h("div", { key: "err", style: S.error }, fill2(t2("failed"), { message: error })) : null
        ];
        children.push(h(Lightbox2, {
          key: "lightbox",
          S,
          open: zoom !== null,
          api,
          src: zoom && zoom.src ? zoom.src : "",
          abs: zoom && zoom.abs ? zoom.abs : "",
          version: zoom && zoom.version ? zoom.version : "",
          title: zoom && zoom.title ? zoom.title : "",
          onClose: () => setZoom(null)
        }));
        return h("div", { style: S.detail }, children);
      }

      // client/src/containers/TaskDetail.js
      var KIND_LABELS3 = { input: "\u8F93\u5165", generate: "\u751F\u6210", layers: "\u62C6\u5C42", script: "\u811A\u672C\u6BB5", export: "\u5BFC\u51FA", deliver: "\u4EA4\u4ED8" };
      function createTaskDetail(deps) {
        const { api, refreshBus: refreshBus2, EyeIcon, copyText, displayRowText, listCardStyle, stageRow, dotColor } = deps;
        const Thumb = deps.Thumb;
        function TaskDetail(props) {
          const S = props.S;
          const session = props.session;
          const taskId = props.taskId;
          const [deliverOpen, setDeliverOpen] = React.useState(false);
          const [deliverExportId, setDeliverExportId] = React.useState("");
          const [publishOpen, setPublishOpen] = React.useState(false);
          const [viewerPath, setViewerPath] = React.useState("");
          const [positionTarget, setPositionTarget] = React.useState(null);
          const [positionOpen, setPositionOpen] = React.useState(false);
          const [auditData, setAuditData] = React.useState(null);
          const [auditBusy, setAuditBusy] = React.useState(false);
          const [canvasOpen, setCanvasOpen] = React.useState(false);
          const [handoffOpen, setHandoffOpen] = React.useState(false);
          const [chipDrag, setChipDrag] = React.useState(-1);
          const [chipOver, setChipOver] = React.useState(-1);
          const chipOverRef = React.useRef(-1);
          const [deriveTarget, setDeriveTarget] = React.useState(null);
          const stackCache = React.useRef({ key: "", url: "" });
          const git = useGitState();
          const gitSig = gitSignature(git);
          const dirtyPaths = git && Array.isArray(git.files) ? git.files.map((file) => file.path) : [];
          const data = useTaskData({ session, taskId, api, refreshBus: refreshBus2, dirtyPaths });
          const { detail, detailWs, refFile, keeps, setKeeps, error, setError, message, setMessage, exporting, setExporting, revisionTick, bumpRevision, load, runTick } = data;
          const ui = useTaskUi();
          const { openSections, setOpenSections, capsOpen, setCapsOpen, openLayerId, setOpenLayerId, openExportId, setOpenExportId, compareMode, setCompareMode, compareWide, compareRef, stackSelect, setStackSelect, stackFilter, setStackFilter, stackPicked, setStackPicked, hiddenKeys, setHiddenKeys, formatPng, setFormatPng, formatAtlas, setFormatAtlas, importCenter, setImportCenter, copyMsg, setCopyMsg, refMsg, setRefMsg } = ui;
          const [imageTick, setImageTick] = React.useState(0);
          const [stackBg, setStackBg] = React.useState(() => {
            try {
              return window.localStorage.getItem("dshas.stackBg") === "checker" ? "checker" : "theme";
            } catch (error2) {
              return "theme";
            }
          });
          const layerSig = detail ? (detail.stages || []).flatMap((s) => (s.results || []).flatMap((r) => (r.layers || []).map((l) => [l.sha256 || "", l.mtimeMs || 0, l.size || 0].join(":")))).join(",") : "";
          const imgBust = gitSig + "|" + layerSig + "|" + imageTick;
          const [zoom, setZoom] = React.useState(null);
          const [pickerOpen, setPickerOpen] = React.useState(false);
          const [assetPickerOpen, setAssetPickerOpen] = React.useState(false);
          const gitSigRef = React.useRef("");
          React.useEffect(() => {
            if (gitSig === "") return;
            if (gitSigRef.current === "") {
              gitSigRef.current = gitSig;
              return;
            }
            if (gitSigRef.current !== gitSig) {
              gitSigRef.current = gitSig;
              info("gitstate-reload", gitSig.slice(0, 100));
              setImageTick((n) => n + 1);
              void load();
            }
          }, [gitSig, load]);
          React.useEffect(() => {
            debug("img-bust", imgBust.slice(0, 140));
          }, [imgBust]);
          if (detail === null && error !== "") {
            return h("div", { style: S.detail }, h("div", { style: S.error }, fill(t("failed"), { message: error })));
          }
          if (detail === null) {
            return h("div", { style: S.detail }, h("div", { style: S.empty }, t("loading")));
          }
          if (detail.deliverableKind === "sprite") {
            return h(SpriteTaskView, { key: "sprite-task", S, api, session, taskId, detail, reload: load, onChanged: props.onChanged, workspaceDir: detailWs, copyText });
          }
          if (detail.deliverableKind === "scene") {
            return h(SceneTaskView, { key: "scene-task", S, api, session, taskId, detail, reload: load, onChanged: props.onChanged, workspaceDir: detailWs, copyText });
          }
          const stageOf = (id) => (detail.stages || []).filter((stage) => stage.id === id)[0] || { id, status: "pending", results: [] };
          const layers = stageOf("layers");
          const exported = stageOf("export");
          const actions = createTaskActions({
            api,
            session,
            taskId,
            keeps,
            stackPicked,
            deliverExportId,
            formatPng,
            formatAtlas,
            setMessage,
            setError,
            setExporting,
            setKeeps,
            setImageTick,
            setStackPicked,
            setStackSelect,
            setChipDrag,
            setChipOver,
            chipOverRef,
            setAuditBusy,
            setAuditData,
            setRefMsg,
            refreshBus: refreshBus2,
            load,
            mark,
            fill,
            t,
            onChanged: props.onChanged,
            onMessage: props.onMessage
          });
          const { runStage, submitConfirm, mergePicked, startChipDrag, moveKeep, toggleKeep, submitDeliver, doExport, postInput, commitKeepMeta, runAudit, openWith } = actions;
          const copyHandoff = (ref, detail2) => {
            void copyCommand("[asset-studio] " + taskId + "/" + ref + (detail2 ? " \xB7 " + detail2 : "") + "\n\u9700\u6C42\uFF1A", "handoff");
          };
          const publishStoreKey = "asset-studio:publish-dir:" + String(detailWs || "").toLowerCase();
          const lastPublishDir = () => {
            try {
              const saved = localStorage.getItem(publishStoreKey);
              if (saved) return saved;
            } catch (error2) {
            }
            const last = (detail && detail.publishes || []).slice(-1)[0];
            const zip = last && last.zip ? String(last.zip) : "";
            return zip ? zip.replace(/[\\/][^\\/]+$/, "") : "";
          };
          const pathToAbs = (relative) => {
            if (!relative) return "";
            if (/^[a-zA-Z]:[\\/]/.test(relative)) return relative;
            const base = detailWs || "";
            return base ? base.replace(/[\\/]$/, "") + "\\" + String(relative).replace(/\//g, "\\") : relative;
          };
          const goStage = (stageId) => {
            try {
              const node = document.querySelector('[data-ls-stage="' + stageId + '"]');
              if (node && node.scrollIntoView) node.scrollIntoView({ block: "start", behavior: "smooth" });
            } catch (error2) {
              mark("go-stage-fail", error2);
            }
          };
          const refState = refFile && refFile.state ? refFile.state : "";
          const refKind = refFile && refFile.tracked ? refFile.lfs ? "git LFS" : "git" : "git";
          const refStateText = refState === "committed" ? "\u5DF2\u63D0\u4EA4" : refState === "modified" ? "\u672A\u63D0\u4EA4" : refState === "untracked" ? "\u672A\u8DDF\u8E2A" : "\u68C0\u67E5\u4E2D";
          const refColor = refState === "committed" ? S.ok : S.warn;
          const refTitle = refFile && refFile.head ? refFile.head.hash + " \xB7 " + new Date(refFile.head.at).toLocaleString("zh-CN", { hour12: false }) + " \xB7 " + refFile.head.subject : "\u8FD8\u6CA1\u6709\u63D0\u4EA4\u8BB0\u5F55";
          const refInfoChildren = [];
          if (detail.reference) {
            refInfoChildren.push(h(Thumb, {
              key: "t",
              abs: detail.reference.abs,
              S,
              version: imgBust,
              onZoom: (url, abs) => setZoom({ src: abs ? "" : url, abs: abs || "", version: imgBust, title: detail.reference.path })
            }));
            refInfoChildren.push(h("div", { key: "i", style: { minWidth: 0 } }, [
              h("div", { key: "p", style: { font: "11px ui-monospace,monospace", wordBreak: "break-all" } }, detail.reference.path + "  (v" + (detail.reference.revision || 1) + ")"),
              h("div", {
                key: "git",
                title: refTitle,
                style: { display: "flex", alignItems: "center", gap: 6, fontSize: S.fontXs, fontWeight: S.weightMedium, color: refColor, marginTop: 2 }
              }, [
                h("span", { key: "dot", style: { width: 6, height: 6, borderRadius: "50%", background: refColor, flex: "0 0 auto" } }),
                h("span", { key: "t" }, refKind + " \xB7 " + refStateText)
              ]),
              h("div", { key: "h", style: S.hint }, "sha256 " + String(detail.reference.sha256 || "").slice(0, 12) + "\u2026"),
              h("div", { key: "s", style: S.hint }, "\u6765\u6E90\uFF1A" + String(detail.reference.sourcePath || ""))
            ]));
          } else {
            refInfoChildren.push(h("div", { key: "none", style: S.hint }, t("noRef")));
          }
          const refRow = h("div", { key: "row", style: { display: "flex", gap: 8, alignItems: "flex-start" } }, refInfoChildren);
          const inputList = (detail.inputs || []).filter((item) => !item.removedAt);
          const defaultInputId = inputList.length ? inputList[inputList.length - 1].id : "";
          const inputPoolView = h(InputPool, {
            S,
            t,
            taskId,
            Thumb,
            inputs: detail.inputs || [],
            dirty: dirtyPaths,
            version: imgBust,
            importCenter,
            message: refMsg,
            onToggleImportCenter: () => setImportCenter(!importCenter),
            onAdd: () => setAssetPickerOpen(true),
            onCopy: (text) => {
              try {
                if (navigator.clipboard && navigator.clipboard.writeText) void navigator.clipboard.writeText(text);
                setRefMsg("\u5DF2\u590D\u5236\u4EA4\u63A5\u5F15\u7528");
              } catch (failure) {
                setRefMsg(text);
              }
            },
            onImport: (item) => {
              void (async () => {
                try {
                  const body = await api.post("import-layer", { session, taskId, inputId: item.id, name: item.name, place: importCenter ? "center" : "origin" });
                  if (body.error) throw new Error(body.error);
                  setRefMsg("\u5DF2\u5BFC\u5165\u8F6E\u6B21 " + body.resultId + "\uFF1A\u53EF\u5728\u5C42\u6808\u91CC\u52FE\u9009");
                  refreshBus2.emit();
                  await load();
                } catch (failure) {
                  setRefMsg(String(failure && failure.message || failure));
                }
              })();
            },
            onOpenWith: (abs, mode) => {
              void openWith(abs, mode);
            },
            onUpdate: (item) => {
              void (async () => {
                try {
                  const body = await api.post("update", { session, path: item.abs, by: "user" });
                  if (body.error) throw new Error(body.error);
                  setRefMsg(body.hash ? "\u5DF2\u63D0\u4EA4 " + body.hash : body.message || "\u5DF2\u66F4\u65B0");
                  refreshBus2.emit();
                  await load();
                } catch (failure) {
                  setRefMsg(String(failure && failure.message || failure));
                }
              })();
            },
            onRemove: (item) => {
              void postInput("remove", item.id);
            },
            onZoom: (item) => setZoom({ src: "", abs: item.abs, version: imgBust, title: item.name + "\uFF08" + item.id + "\uFF09" })
          });
          const refHistory = detail && Array.isArray(detail.referenceHistory) ? detail.referenceHistory : [];
          const inputBody = h("div", { key: "input-body", style: { display: "flex", flexDirection: "column" } }, [
            h(ReferenceHistory, {
              key: "ref-history",
              S,
              Thumb,
              history: refHistory,
              onOpen: (v) => setZoom({ src: "", abs: v.abs, version: v.sha256 || imgBust, title: "\u53C2\u8003\u56FE v" + v.revision + " \xB7 " + v.path })
            }),
            inputPoolView
          ].filter(Boolean));
          const layerResults = (layers.results || []).slice().reverse();
          const briefText = detail && detail.brief ? String(detail.brief) : "";
          const runStartedAt = layers.startedAt ? Date.parse(layers.startedAt) : 0;
          const runSeconds = runStartedAt ? Math.max(0, Math.round((runTick - runStartedAt) / 1e3)) : 0;
          const runElapsedText = runStartedAt ? (Math.floor(runSeconds / 60) > 0 ? Math.floor(runSeconds / 60) + " \u5206 " : "") + runSeconds % 60 + " \u79D2" : "\u8BA1\u65F6\u4E2D";
          const runningLine = layers.status === "running" ? h("div", { key: "run", style: { ...S.warnLine, marginBottom: 6, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" } }, [
            h(Spinner, { key: "sp", S }),
            h("span", { key: "t" }, "\u62C6\u5C42\u4E2D \xB7 \u5DF2\u8017\u65F6 " + runElapsedText),
            h("span", { key: "e", style: S.hint }, "\uFF08768\xB2 \u7EA6 3 \u5206\u949F / 1024\xB2 \u7EA6 8 \u5206\u949F\uFF09"),
            h(Tip, {
              key: "tip",
              S,
              text: "\u5F15\u64CE\u5728\u672C\u673A\u8DD1\uFF0C\u9762\u677F\u6BCF 5 \u79D2\u81EA\u52A8\u5237\u65B0\uFF1B\u8DD1\u5B8C\u65B0\u8F6E\u6B21\u4F1A\u81EA\u5DF1\u51FA\u73B0\u3002\u53EF\u4EE5\u5207\u8D70\u6216\u5173\u6389\u9762\u677F\uFF0C\u4E0D\u5F71\u54CD\u540E\u53F0\u6267\u884C\u3002\u957F\u65F6\u95F4\u65E0\u53D8\u5316\u65F6\u5148\u770B assets_doctor\uFF0C\u6216\u5728\u5BA2\u6237\u7AEF\u65E5\u5FD7\u91CC\u641C layers\u3002"
            }, h("span", { key: "q", style: { ...S.hint, cursor: "help", borderBottom: S.borderWidth + " dashed " + S.line3 } }, "\u8BF4\u660E"))
          ]) : null;
          const briefLine = h(
            "div",
            { key: "brief", style: { ...S.hint, marginBottom: 6, color: briefText ? S.text : S.muted } },
            briefText ? "\u9884\u671F\u76EE\u6807\uFF1A" + briefText : "\u9884\u671F\u76EE\u6807\uFF1A\u672A\u586B\u5199\uFF08\u667A\u80FD\u4F53\u53EF\u7528 task_brief \u5199\uFF1A\u8FD9\u6B21\u8981\u62C6\u6210\u4EC0\u4E48\u3001\u6309\u4EC0\u4E48\u5224\u5B9A\u6EE1\u610F\uFF09"
          );
          const layerAbs = /* @__PURE__ */ new Map();
          const layerMeta = /* @__PURE__ */ new Map();
          for (const row of layers.results || []) {
            for (const layer of row.layers || []) {
              layerAbs.set(row.id + "#" + layer.index, layer.abs);
              layerMeta.set(row.id + "#" + layer.index, { name: layer.name || "", group: layer.group || "", alphaMax: layer.alpha_max, sha256: layer.actualSha256 || layer.sha256 || "" });
            }
          }
          const confirmInfo = detail && detail.confirm || { digest: "", confirmed: false, decision: null };
          const confirmedNow = Boolean(confirmInfo.confirmed);
          const stackBlock = keeps.length === 0 ? null : h(TaskStackSection, {
            key: "stack",
            S,
            keeps,
            layers,
            hiddenKeys,
            layerAbs,
            layerMeta,
            imgBust,
            stackBg,
            api,
            session,
            taskId,
            Thumb,
            EyeIcon,
            stackFilter,
            setStackFilter,
            stackSelect,
            setStackSelect,
            stackPicked,
            setStackPicked,
            setHiddenKeys,
            auditBusy,
            runAudit,
            mergePicked,
            moveKeep,
            toggleKeep,
            commitKeepMeta,
            copyHandoff,
            setMessage,
            setZoom,
            setPositionTarget,
            setPositionOpen,
            listCardStyle,
            canvas: detail && detail.canvas || { w: 512, h: 512 },
            onOpenTask: props.onOpenTask,
            onToggleBg: () => setStackBg((prev) => {
              const next = prev === "checker" ? "theme" : "checker";
              try {
                localStorage.setItem("dshas.stackBg", next);
              } catch (error2) {
              }
              return next;
            })
          });
          let layersBody = h("div", { style: S.hint }, t("pending"));
          if (layerResults.length > 0) {
            const blocks = layerResults.map((result, resultIndex) => {
              const expanded = openLayerId === result.id;
              const header = h(HistoryCardHeader, {
                S,
                t,
                fill,
                result,
                resultIndex,
                layerResults,
                keeps,
                openLayerId,
                compareMode,
                onCompare: setCompareMode,
                onToggle: setOpenLayerId,
                mark,
                displayRowText
              });
              const children = [header];
              const compareSide = (opts) => h("div", {
                key: opts.key,
                style: { flex: compareWide ? "1 1 0" : "1 1 auto", minWidth: 0, width: compareWide ? "auto" : "100%", border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: 6 }
              }, [
                h("div", { key: "h", style: { ...S.hint, color: opts.accent ? S.keepAccent : S.muted, marginBottom: 4 } }, opts.title),
                opts.body
              ]);
              const effectiveBar = h("div", {
                key: "eff",
                style: { flex: "1 1 100%", display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 2 }
              }, [
                h(
                  "span",
                  { key: "l", style: { ...S.hint, color: S.text, flex: "0 0 auto" } },
                  "\u6709\u6548\u56FE\u5C42 " + keeps.length + " \u9879\uFF08\u81EA\u5E95\u5411\u4E0A\uFF0C\u6309\u4F4F\u62D6\u52A8\u8C03\u6574\u53E0\u653E\u987A\u5E8F\uFF09" + (keeps.length ? "" : "\uFF08\u4E24\u8FB9\u52FE\u9009\u90FD\u7B97\uFF09")
                ),
                ...keeps.flatMap((item, order) => {
                  const chip = h("span", {
                    key: item.resultId + "#" + item.index,
                    "data-chip": order,
                    title: "\u7B2C " + (order + 1) + " \u5C42\uFF08\u81EA\u5E95\u5411\u4E0A\uFF09\u2014 \u6309\u4F4F\u62D6\u52A8\u6539\u53E0\u653E\u987A\u5E8F",
                    onPointerDown: (event) => startChipDrag(event, order),
                    style: {
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "1px 6px",
                      borderRadius: 999,
                      background: S.keepSoft,
                      color: S.keepAccent,
                      border: S.borderWidth + " solid " + S.keepAccent,
                      fontSize: S.fontXs,
                      fontWeight: S.weightMedium,
                      cursor: chipDrag === order ? "grabbing" : "grab",
                      opacity: chipDrag === order ? 0.6 : 1,
                      pointerEvents: chipDrag === order ? "none" : "auto",
                      touchAction: "none"
                    }
                  }, [
                    h("span", { key: "n", style: { opacity: 0.65 } }, String(order + 1)),
                    h("span", { key: "k" }, item.resultId + "#" + item.index),
                    h("span", { key: "x", title: "\u53D6\u6D88\u4FDD\u7559", style: { cursor: "pointer", opacity: 0.75, display: "inline-flex" }, onClick: (event) => {
                      event.stopPropagation();
                      void toggleKeep(item.resultId, item.index, false);
                    } }, h(Icon, { S, name: "close", size: 12 }))
                  ]);
                  const marker = chipOver === order ? h("span", { key: "mk-" + order, style: { width: 2, alignSelf: "stretch", background: S.keepAccent, borderRadius: 999 } }) : null;
                  return marker ? [marker, chip] : [chip];
                }),
                chipOver === keeps.length ? h("span", { key: "mk-end", style: { width: 2, alignSelf: "stretch", background: S.keepAccent, borderRadius: 999 } }) : null
              ]);
              if (expanded && compareMode !== "") {
                const roundSide = compareSide({
                  key: "cur",
                  basis: compareMode === "stack" ? 45 : 50,
                  accent: true,
                  title: "\u672C\u8F6E " + result.id,
                  body: h(ReviewView, { key: "rv-a-" + String(imgBust).slice(-40), session, taskId, result, api, fill, t, refreshBus: refreshBus2, EyeIcon, Thumb, Lightbox, S, dirty: dirtyPaths, keeps, onKeep: toggleKeep, imgVersion: imgBust, frameLock: "canvas", onClose: () => {
                  }, onMessage: (text) => setMessage(text), onChanged: () => {
                    bumpRevision();
                    void load();
                  }, onPosition: (resultId, index) => setPositionTarget({ resultId, index }), canvas: detail.canvas })
                });
                const otherSide = compareMode === "stack" ? compareSide({
                  key: "stack",
                  basis: 55,
                  accent: false,
                  title: "\u5C42\u6808\uFF08" + keeps.length + " \u5C42" + (keeps.some((item) => item.resultId === result.id) ? "\uFF0C\u542B\u672C\u8F6E" : "") + "\uFF09",
                  body: h(StackView, {
                    key: "sv-" + keeps.map((item) => item.resultId + "#" + item.index).join("_") + "-" + hiddenKeys.join("_"),
                    S,
                    keeps,
                    hiddenKeys,
                    layerAbs,
                    version: imgBust,
                    canvas: detail.canvas,
                    api,
                    Thumb,
                    onZoom: (src, title) => setZoom({ src, title, caption: "\u81EA\u9876\u5411\u4E0B\uFF1A" + keeps.slice().reverse().map((item) => item.resultId + "#" + item.index).join(" \u2192 ") })
                  })
                }) : compareSide({
                  key: "prev",
                  basis: 50,
                  accent: false,
                  title: "\u4E0A\u4E00\u8F6E " + (layerResults[resultIndex + 1] || {}).id,
                  body: h(ReviewView, { key: "rv-b-" + String(imgBust).slice(-40), session, taskId, result: layerResults[resultIndex + 1], api, fill, t, refreshBus: refreshBus2, EyeIcon, Thumb, Lightbox, S, dirty: dirtyPaths, keeps, onKeep: toggleKeep, imgVersion: imgBust, onChanged: () => {
                    void load();
                  }, onClose: () => {
                  }, onMessage: (text) => setMessage(text), onPosition: (resultId, index) => setPositionTarget({ resultId, index }), canvas: detail.canvas })
                });
                children.push(h("div", {
                  key: "cmp-outer",
                  ref: compareRef,
                  style: { display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }
                }, [
                  effectiveBar,
                  h("div", {
                    key: "cmp-cols",
                    style: {
                      display: "flex",
                      gap: 10,
                      alignItems: "stretch",
                      flexDirection: compareWide ? "row" : "column"
                    }
                  }, [roundSide, otherSide])
                ]));
              }
              if (expanded && compareMode === "") {
                children.push(h(ReviewView, {
                  key: "rv-" + revisionTick,
                  session,
                  taskId,
                  result,
                  api,
                  fill,
                  t,
                  refreshBus: refreshBus2,
                  EyeIcon,
                  Thumb,
                  Lightbox,
                  S,
                  dirty: dirtyPaths,
                  keeps,
                  onKeep: toggleKeep,
                  imgVersion: imgBust,
                  onPosition: (resultId, index) => setPositionTarget({ resultId, index }),
                  canvas: detail.canvas,
                  onChanged: () => {
                    bumpRevision();
                    void load();
                    if (props.onChanged) props.onChanged();
                  },
                  onDerive: (resultId, index) => setDeriveTarget({ resultId, index }),
                  onClose: () => setOpenLayerId("__none__")
                }));
              }
              return h("div", { key: result.id, style: listCardStyle(S, expanded) }, children);
            });
            const rejected = layerResults.find((item) => item.review && item.review.status === "rejected") || null;
            const backToLayers = rejected ? h("div", { key: "back", style: { ...S.warnLine, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 } }, [
              h("span", { key: "t" }, "\u8BC4\u5BA1\u672A\u901A\u8FC7\uFF08" + rejected.id + "\uFF09\uFF1A\u9700\u8981\u91CD\u65B0\u62C6\u5C42"),
              h(Btn, {
                key: "hand",
                variant: "mini",
                onClick: () => {
                  void copyCommand("\u91CD\u65B0\u62C6 " + taskId + "\uFF1Alayers=" + (rejected.params && rejected.params.layers || 4) + " steps=16 max_side=1024" + (briefText ? "\n\u76EE\u6807\uFF1A" + briefText : "") + (rejected.review && rejected.review.note ? "\n\u4E0A\u4E00\u8F6E\u4E0D\u901A\u8FC7\u539F\u56E0\uFF1A" + rejected.review.note : ""));
                }
              }, "\u4EA4\u7ED9\u667A\u80FD\u4F53")
            ]) : null;
            const histHead = h("div", { key: "hist", style: { ...S.hint, color: S.text, marginTop: 2, marginBottom: 4 } }, "\u5386\u53F2\u8F6E\u6B21\uFF08" + layerResults.length + "\uFF09");
            layersBody = h("div", null, [backToLayers, runningLine, briefLine, stackBlock, keeps.length ? histHead : null].concat(blocks).filter(Boolean));
          }
          const latestLayerResult = layerResults.length > 0 ? layerResults[0] : null;
          const acceptedResult = (layers.results || []).slice().reverse().filter((item) => item.review && item.review.status === "accepted")[0] || null;
          if (layerResults.length > 0) {
            const review = layerResults[0].review || {};
          }
          const keepsTotal = keeps.length;
          const keepsRounds = new Set(keeps.map((item) => item.resultId)).size;
          const latestId = layerResults.length > 0 ? layerResults[0].id : "";
          const pickedLatest = keeps.filter((item) => item.resultId === latestId).map((item) => item.index).sort((a, b) => a - b);
          const keepsLine = keepsTotal === 0 ? h("div", { key: "k", style: S.hint }, "\u8FD8\u6CA1\u6709\u4FDD\u7559\u5C42\uFF1A\u5728\u300C\u62C6\u5C42\u300D\u91CC\u52FE\u9009\u300C\u4FDD\u7559\u300D") : h(
            "div",
            { key: "k", style: { ...S.hint, color: S.text } },
            "\u4FDD\u7559 " + keepsTotal + " \u9879\uFF08\u8DE8 " + keepsRounds + " \u8F6E\uFF0C\u987A\u5E8F\u89C1\u5C42\u6808\uFF09\uFF1A" + keeps.map((item) => item.resultId + "#" + item.index).join("\u3001")
          );
          const exportResults = (exported.results || []).slice().reverse();
          const nameOf = (item) => String(item.path || "").split("/").pop();
          const thumbOf = (item, size) => h(Thumb, {
            key: item.path,
            abs: item.abs,
            S,
            version: imgBust,
            style: { width: size, height: size, objectFit: "contain", borderRadius: S.radiusXs, background: S.checkerSmall, flex: "0 0 " + size + "px" },
            onZoom: (url, abs) => setZoom({ src: abs ? "" : url, abs: abs || "", version: imgBust, title: nameOf(item) })
          });
          const isImage = (item) => /\.(png|jpe?g|webp|bmp|gif)$/i.test(item.path || "");
          const fileChip = (item) => {
            const ext = (String(item.path || "").split(".").pop() || "?").toUpperCase().slice(0, 4);
            return h("div", {
              key: "chip",
              title: nameOf(item),
              style: {
                width: 44,
                height: 44,
                flex: "0 0 44px",
                borderRadius: S.radiusXs,
                border: S.borderWidth + " solid " + S.line2,
                background: S.card,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: S.fontXs,
                fontWeight: S.weightMedium,
                color: S.muted,
                letterSpacing: 0.5
              }
            }, ext);
          };
          const fileRow = (item) => h("div", {
            key: item.path,
            style: { display: "flex", gap: 8, alignItems: "center", padding: "3px 0", borderTop: S.borderWidth + " solid " + S.line, fontSize: S.fontSm }
          }, [
            isImage(item) ? thumbOf(item, 44) : fileChip(item),
            isImage(item) ? h("span", { key: "n", style: { flex: "1 1 auto", minWidth: 0, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: "break-all" } }, nameOf(item)) : h("span", {
              key: "n",
              title: "\u70B9\u51FB\u67E5\u770B\u5185\u5BB9",
              style: { flex: "1 1 auto", minWidth: 0, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: "break-all", cursor: "pointer", color: S.keepAccent, textDecoration: "underline" },
              onClick: () => {
                setViewerPath(item.abs);
                mark("view-text", nameOf(item));
              }
            }, nameOf(item)),
            h("span", { key: "b", style: { color: S.muted, flex: "0 0 auto" } }, Math.round((item.bytes || 0) / 1024) + " KB")
          ]);
          const exportBody = h(ExportSection, {
            key: "export-body",
            S,
            results: exportResults,
            keeps,
            keepsTotal,
            confirmedNow,
            primaryAction: false,
            formatPng,
            formatAtlas,
            onFormatPng: setFormatPng,
            onFormatAtlas: setFormatAtlas,
            exporting,
            message,
            openExportId,
            onToggleExport: setOpenExportId,
            onExport: doExport,
            t,
            fill,
            fileRow
          });
          const copyCommand = async (text, stage) => {
            const ok = await copyText(text);
            const next = { stage: stage || "", text: ok ? "\u6307\u4EE4\u5DF2\u590D\u5236\uFF0C\u53BB\u5BF9\u8BDD\u91CC\u7C98\u8D34" : "\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u590D\u5236\u6587\u672C" };
            setCopyMsg(next);
            setTimeout(() => {
              setCopyMsg((current) => current.stage === next.stage && current.text === next.text ? { stage: "", text: "" } : current);
            }, 3e3);
          };
          const refText = (() => {
            const live = (detail.inputs || []).filter((item) => !item.removedAt);
            if (live.length === 0) return "\uFF08\u8F93\u5165\u6C60\u4E3A\u7A7A\uFF0C\u5148 task_input add\uFF09";
            return live.map((item) => item.id + " \xB7 " + item.path + "\uFF08sha " + String(item.sha256 || "").slice(0, 8) + "\uFF09").join("\uFF1B");
          })();
          const capsText = (detail.capabilities || []).map((item) => item.name).join(" / ") || "\uFF08\u65E0\uFF09";
          const confirmedText = detail.confirm && detail.confirm.confirmed ? "\u5DF2\u786E\u8BA4" : "\u672A\u786E\u8BA4";
          const keepsCount = (keeps || []).length;
          const instructionOf = (stage) => {
            const mark2 = "[asset-studio] " + taskId;
            const lines = [];
            lines.push("\u5DE5\u4F5C\u533A\uFF1A" + (detailWs || "?"));
            lines.push("\u4EFB\u52A1\uFF1A" + taskId);
            if (stage === "input") {
              lines.push("\u8F93\u5165\u6C60\uFF1A" + refText);
              lines.push("\u53EF\u7528\u80FD\u529B\uFF1A" + capsText);
              return mark2 + " \xB7 \u8F93\u5165\u6BB5\n" + lines.join("\n") + "\n\u9700\u6C42\uFF1A";
            }
            if (stage === "layers") {
              lines.push("\u8F93\u5165\u6C60\uFF1A" + refText);
              lines.push("\u5F53\u524D\u5C42\u6808\uFF1A" + keepsCount + " \u5C42 \xB7 " + confirmedText);
              lines.push("\u53EF\u7528\u80FD\u529B\uFF1A" + capsText);
              return mark2 + " \xB7 \u62C6\u5C42\u6BB5\n" + lines.join("\n") + "\n\u9700\u6C42\uFF1A";
            }
            if (stage === "export") {
              lines.push("\u5F53\u524D\u5C42\u6808\uFF1A" + keepsCount + " \u5C42 \xB7 " + confirmedText);
              return mark2 + " \xB7 \u5BFC\u51FA\u6BB5\n" + lines.join("\n") + "\n\u9700\u6C42\uFF1A";
            }
            if (stage === "deliver") {
              return mark2 + " \xB7 \u4EA4\u4ED8\u6BB5\n" + lines.join("\n") + "\n\u9700\u6C42\uFF1A";
            }
            lines.push("\u53EF\u7528\u80FD\u529B\uFF1A" + capsText);
            return mark2 + " \xB7 \u4EFB\u52A1\n" + lines.join("\n") + "\n\u9700\u6C42\uFF1A";
          };
          const copyButton = (stage) => h(Btn, {
            key: "bot",
            type: "button",
            style: S.mini,
            variant: "mini",
            onClick: () => {
              void copyCommand(instructionOf(stage), stage);
            }
          }, "\u4EA4\u7ED9\u667A\u80FD\u4F53");
          const withCopy = (body, stage) => h("div", null, [
            body,
            h("div", { key: "copy", style: S.actions }, [
              copyButton(stage),
              copyMsg.stage === stage && copyMsg.text !== "" ? h("span", { key: "m", style: S.hint }, copyMsg.text) : null
            ])
          ]);
          const SECTION_ORDER = ["input", "layers", "confirm", "export", "deliver"];
          const stageOrderIndex = (id) => {
            const at = SECTION_ORDER.indexOf(id);
            return at < 0 ? 99 : at;
          };
          const collapsibleStage = (id, label, summary, body) => h(StageSection, {
            key: id,
            S,
            id,
            label,
            summary,
            open: openSections[id] === true,
            onToggle: () => setOpenSections((prev) => ({ ...prev, [id]: !(prev[id] === true) }))
          }, body);
          const confirmDecision = confirmInfo.decision || null;
          const confirmSummary = confirmedNow ? "\u5DF2\u786E\u8BA4 " + (confirmDecision ? confirmDecision.id : "") + "\uFF08\u53EF\u5BFC\u51FA\uFF09" : keeps.length ? "\u5F85\u786E\u8BA4\uFF1A\u786E\u8BA4\u540E\u5BFC\u51FA\u624D\u8BA4\u8FD9\u4E00\u7248" : "\u5F85\u786E\u8BA4\uFF1A\u5148\u4FDD\u7559\u81F3\u5C11\u4E00\u5C42";
          const confirmBody = h("div", null, [
            h(
              "div",
              { key: "state", style: { ...S.hint, color: confirmedNow ? S.keepAccent : S.muted } },
              confirmedNow ? "\u5DF2\u786E\u8BA4 " + (confirmDecision ? confirmDecision.id : "") + "\uFF08\u53EF\u5BFC\u51FA\uFF09" : keeps.length ? "\u5F85\u786E\u8BA4\uFF1A\u786E\u8BA4\u540E\u5BFC\u51FA\u624D\u8BA4\u8FD9\u4E00\u7248" : "\u8FD8\u6CA1\u6709\u4FDD\u7559\u5C42\uFF1A\u5148\u5728\u300C\u4EA7\u51FA\u300D\u91CC\u52FE\u9009\u4FDD\u7559"
            ),
            confirmedNow && confirmDecision ? h(
              "div",
              { key: "meta", style: { ...S.hint, marginTop: 4, lineHeight: S.lhBody } },
              [confirmDecision.by || "", confirmDecision.at ? fmtTime(confirmDecision.at) : "", confirmDecision.note ? "\uFF1A" + confirmDecision.note : ""].filter(Boolean).join(" \xB7 ")
            ) : null,
            !confirmedNow && keeps.length ? h("div", { key: "act", style: { ...S.actions, marginTop: 6 } }, [
              h(Btn, { key: "c", variant: "default", "data-probe": "stack-confirm", onClick: () => {
                void submitConfirm();
              } }, "\u786E\u8BA4\u8FD9\u7248")
            ]) : null
          ].filter(Boolean));
          const confirmRow = collapsibleStage("confirm", t("stageConfirm"), confirmSummary, confirmBody);
          const progress = detail.progress || { doneCount: 0, total: 5, stateLabel: "", steps: [], next: null };
          const nextAction = progress.next || null;
          let taskNext = null;
          if (nextAction) {
            if (nextAction.id === "input") taskNext = { label: nextAction.label, onClick: () => setAssetPickerOpen(true) };
            else if (nextAction.id === "layers") taskNext = { label: nextAction.label, onClick: () => goStage("layers") };
            else if (nextAction.id === "confirm") taskNext = { label: nextAction.label, onClick: () => {
              void submitConfirm();
            } };
            else if (nextAction.id === "export") taskNext = { label: nextAction.label, onClick: () => {
              void doExport();
            } };
            else if (nextAction.id === "deliver") taskNext = { label: nextAction.label, onClick: () => {
              void submitDeliver();
            } };
          }
          const taskRunning = (detail.stages || []).some((stage) => stage.status === "running");
          const headerBlock = h(TaskHeader, { S, taskId, title: detail.title || "", progress, next: taskNext, archived: Boolean(detail.archivedAt), canvas: detail.canvas || { w: 0, h: 0 }, running: taskRunning, onEditCanvas: () => setCanvasOpen(true), onHandoff: () => setHandoffOpen(true), dotColor });
          const stageList = (detail.stages || []).slice();
          if (!stageList.some((stage) => stage.id === "confirm")) stageList.push({ id: "confirm", kind: "confirm" });
          const rows = stageList.sort((a, b) => stageOrderIndex(a.id) - stageOrderIndex(b.id)).map((stage) => {
            const id = stage.id;
            if (id === "input") return collapsibleStage(id, t("stageInput"), inputList.length + " \u5F20\u8F93\u5165" + (inputList.length === 0 ? "\uFF08\u8FD8\u6CA1\u52A0\uFF09" : ""), inputBody);
            if (id === "layers") return stageRow(S, t("stageLayers"), withCopy(layersBody, "layers"), id);
            if (id === "confirm") return confirmRow;
            if (id === "export") return collapsibleStage(id, t("stageExport"), (exported && exported.results || []).length + " \u4EFD\u5BFC\u51FA", withCopy(exportBody, "export"));
            if (id === "deliver") {
              const deliveredStage = stageOf("deliver");
              const delivered = (deliveredStage.results || []).slice(-1)[0] || null;
              const exportList = exported.results || [];
              const chosenExportId = deliverExportId || (exportList.length ? exportList[exportList.length - 1].id : "");
              const chosenExport = exportList.find((item) => item.id === chosenExportId) || null;
              const chosenExportCurrent = Boolean(chosenExport && detail.confirm && detail.confirm.confirmed && String(chosenExport.deliverableDigest || chosenExport.keepsDigest || "") === String(detail.confirm.digest || ""));
              const body = h("div", null, [h(DeliverSection, {
                S,
                t,
                taskId,
                delivered,
                primaryAction: false,
                exportResults: exportList,
                deliverExportId,
                publishes: detail.publishes || [],
                onChooseExport: setDeliverExportId,
                onDeliver: () => {
                  void submitDeliver();
                },
                onOpenPublish: () => {
                  setPublishOpen(true);
                },
                onCopy: (text) => {
                  void copyCommand(text, "deliver");
                },
                onOpenDetail: () => {
                  setDeliverOpen(true);
                  mark("deliver-detail", delivered.id);
                },
                onOpenFolder: (item) => {
                  void api.post("osopen", { path: pathToAbs(item.dir), mode: "folder" });
                },
                onOpenPublishFolder: (item) => {
                  void api.post("osopen", { path: item.zip, mode: "folder" });
                },
                fileExportAction: h(ExportDirControl, { key: "file-export", S, api, session, taskId, workspaceDir: detailWs, exportId: chosenExportId, exportCurrent: chosenExportCurrent, onDone: load })
              }), h(ExportDirHistory, { key: "export-dir-history", S, api, records: detail.fileExports || [] })]);
              return collapsibleStage(id, t("stageDeliver"), delivered ? "\u5DF2\u4EA4\u4ED8 " + delivered.id : "\u672A\u4EA4\u4ED8", withCopy(body, "deliver"));
            }
            const kind = stage.kind || id;
            const kindLabel = KIND_LABELS3[kind] || kind;
            const label = id === kind ? kindLabel : kindLabel + "\uFF08" + id + "\uFF09";
            const list = stage.results || [];
            const lastResult = list.length ? list[list.length - 1] : null;
            const shown = lastResult && lastResult.display;
            const detailText = list.length > 0 ? (stage.status || "pending") + " \xB7 " + list.length + " \u8F6E \xB7 \u6700\u65B0 " + lastResult.id : stage.status || "pending";
            const genericBody = h("div", null, [
              h("div", { key: "s", style: { ...S.hint, color: S.text } }, detailText),
              shown && shown.title ? h("div", { key: "d", style: { ...S.hint, marginTop: 2 } }, shown.title) : null,
              shown && Array.isArray(shown.rows) && shown.rows.length ? h(
                "div",
                { key: "r", style: { ...S.hint, marginTop: 2, display: "flex", gap: 12, flexWrap: "wrap" } },
                shown.rows.map((row, i) => h("span", { key: "x" + i }, displayRowText(S, row)))
              ) : null,
              lastResult && lastResult.blockedReason ? h("div", { key: "br", style: { ...S.warnLine, marginTop: 2 } }, "\u672A\u901A\u8FC7\uFF1A" + String(lastResult.blockedReason)) : null,
              h("div", { key: "a", style: { ...S.actions, marginTop: 4 } }, [
                kind === "script" && lastResult && lastResult.dir ? h(Btn, { key: "rj", variant: "mini", onClick: () => {
                  setViewerPath(pathToAbs(lastResult.dir + "/result.json"));
                } }, "\u770B\u7ED3\u679C") : null,
                kind === "script" ? h(Btn, {
                  key: "run",
                  variant: "primary",
                  "data-probe": "stage-run",
                  title: "\u6309\u6A21\u677F\u91CC\u7684 script \u8DD1\u8FD9\u4E00\u6BB5\uFF08blocking \u65F6\u672A\u901A\u8FC7\u4F1A\u963B\u585E\u5BFC\u51FA\uFF09",
                  onClick: () => {
                    void runStage(id);
                  }
                }, "\u8FD0\u884C\u6B64\u6BB5") : null,
                lastResult && lastResult.dir ? h(Btn, { key: "f", variant: "mini", onClick: () => {
                  void api.post("osopen", { path: pathToAbs(lastResult.dir), mode: "folder" });
                } }, "\u6253\u5F00\u4EA7\u7269\u76EE\u5F55") : null
              ].filter(Boolean))
            ].filter(Boolean));
            return stageRow(S, label, withCopy(genericBody, id), id);
          });
          if (error !== "") rows.push(h("div", { key: "err", style: S.error }, fill(t("failed"), { message: error })));
          rows.push(h(Modal, {
            key: "audit-report",
            S,
            open: auditBusy || auditData !== null,
            size: "standard",
            title: "\u504F\u79FB\u68C0\u67E5",
            onClose: () => {
              setAuditData(null);
              setAuditBusy(false);
            }
          }, [
            h(
              "div",
              { key: "sum", style: { ...S.hint, marginBottom: 8, color: auditData && auditData.level === "ok" ? S.keepAccent : S.text } },
              auditData ? auditData.summary + (auditData.decisionId ? "\uFF08\u57FA\u7EBF " + auditData.decisionId + "\uFF09" : "") : "\u68C0\u67E5\u4E2D\u2026"
            ),
            h("div", { key: "list", style: { maxHeight: 360, overflow: "auto" } }, (auditData && auditData.items || []).map((item, index) => h("div", {
              key: "it-" + index,
              style: { padding: "6px 0", borderTop: S.borderWidth + " solid " + S.line }
            }, [
              h("div", { key: "h", style: { display: "flex", gap: 8, alignItems: "center" } }, [
                h("span", { key: "lv", style: { ...S.badge, color: item.level === "error" ? S.danger : item.level === "warn" ? S.warn : S.muted } }, item.level),
                h("span", { key: "t", style: { fontFamily: S.fontCode, fontSize: S.fontXs } }, item.type + " \xB7 " + item.object)
              ]),
              h("div", { key: "b", style: { ...S.hint, marginTop: 2 } }, "\u671F\u671B\uFF1A" + item.expected + " \uFF5C \u5B9E\u9645\uFF1A" + item.actual),
              h("div", { key: "hint", style: S.hint }, item.hint)
            ])))
          ]));
          rows.push(h(PositionModal, {
            key: "position-modal",
            S,
            open: positionOpen,
            api,
            Thumb,
            session,
            taskId,
            canvas: detail.canvas || { w: 512, h: 512 },
            keeps,
            layerAbs,
            target: positionTarget,
            onClose: () => {
              setPositionOpen(false);
              setPositionTarget(null);
            },
            onSaved: () => {
              void load();
              if (props.onChanged) props.onChanged();
            }
          }));
          rows.push(h(TextViewer, {
            key: "text-viewer",
            S,
            open: viewerPath !== "",
            path: viewerPath,
            api,
            onClose: () => setViewerPath(""),
            onCopy: (text) => {
              void copyText(text).then((ok) => setMessage(ok ? "\u5185\u5BB9\u5DF2\u590D\u5236" : "\u590D\u5236\u5931\u8D25"));
            }
          }));
          rows.push(h(DeriveDialog, {
            key: "derive-dialog",
            S,
            api,
            session,
            taskId,
            target: deriveTarget,
            onClose: () => setDeriveTarget(null),
            onDone: (resultId) => {
              mark("derive", resultId);
              setMessage("\u5DF2\u751F\u6210 " + resultId + "\uFF08clean\uFF09\uFF0C\u53BB\u300C\u5386\u53F2\u8F6E\u6B21\u300D\u91CC\u52FE\u9009");
              void load();
              if (props.onChanged) props.onChanged();
            }
          }));
          rows.push(h(PublishDialog, {
            key: "publish-dialog",
            S,
            api,
            session,
            taskId,
            exportId: deliverExportId,
            open: publishOpen,
            initialDir: lastPublishDir(),
            onClose: () => setPublishOpen(false),
            onSavedDir: (dir) => {
              try {
                localStorage.setItem(publishStoreKey, dir);
              } catch (error2) {
              }
            },
            onCopy: (text) => {
              void copyCommand(text, "deliver");
            },
            onPublished: (body) => {
              mark("publish-ok", body.id + " " + body.zip);
              refreshBus2.emit();
              void load();
            }
          }));
          rows.push(h(DeliverModal, {
            key: "deliver-modal",
            S,
            open: deliverOpen,
            Thumb,
            api,
            session,
            taskId,
            deliverId: "",
            onClose: () => setDeliverOpen(false),
            onCopy: (text) => {
              void copyCommand(text, "deliver");
            },
            onZoom: (url) => setZoom({ src: url, title: "\u4EA4\u4ED8\u5C01\u9762" }),
            onView: (abs, name) => {
              setViewerPath(abs);
            }
          }));
          rows.push(h(Lightbox, {
            caption: zoom && zoom.caption ? zoom.caption : "",
            key: "lightbox",
            S,
            open: zoom !== null,
            api,
            src: zoom && zoom.src ? zoom.src : "",
            abs: zoom && zoom.abs ? zoom.abs : "",
            version: zoom && zoom.version ? zoom.version : "",
            title: zoom && zoom.title ? zoom.title : "",
            onClose: () => setZoom(null)
          }));
          rows.push(h(InputAssetPicker, {
            key: "input-asset-picker",
            S,
            api,
            session,
            taskId,
            Thumb,
            open: assetPickerOpen,
            inputs: detail.inputs || [],
            onClose: () => setAssetPickerOpen(false),
            onOpenFiles: () => {
              setAssetPickerOpen(false);
              setPickerOpen(true);
            },
            onReload: async () => {
              await load();
              if (props.onChanged) props.onChanged();
            },
            onResult: (text) => setRefMsg(text)
          }));
          rows.push(h(ResourcePicker, {
            key: "picker",
            open: pickerOpen,
            S,
            session,
            taskId,
            importCenter,
            api,
            title: "\u4ECE\u6587\u4EF6\u5BFC\u5165\u8F93\u5165\u7D20\u6750",
            hint: "\u6587\u4EF6\u4F1A\u5148\u8FDB\u5165\u8D44\u4EA7\u6C60\u518D\u52A0\u5165\u8F93\u5165\u6C60\uFF1B\u6309\u987A\u5E8F\u6DFB\u52A0\uFF0C\u6700\u540E\u4E00\u5F20\u4E3A\u9ED8\u8BA4\u62C6\u56FE",
            onClose: () => setPickerOpen(false),
            onPick: (abs) => {
              setPickerOpen(false);
              void postInput("add", "", { path: abs, role: "ref", name: "" });
            },
            onAdd: (paths) => {
              setPickerOpen(false);
              void (async () => {
                for (const abs of paths) await postInput("add", "", { path: abs, role: "ref", name: "" });
              })();
            }
          }));
          const caps = detail.capabilities || [];
          const capRow = (cap) => h("div", {
            key: cap.name,
            style: { display: "flex", gap: 8, alignItems: "baseline", padding: "2px 0", fontSize: S.fontXs, borderTop: S.borderWidth + " solid " + S.line }
          }, [
            h("span", { key: "n", style: { fontFamily: S.fontCode, minWidth: 104, flex: "0 0 auto", color: S.text } }, cap.name),
            h("span", { key: "k", style: { ...S.hint, flex: "0 0 auto" } }, cap.kind === "builtin" ? "\u5185\u7F6E" : "\u6CE8\u518C"),
            h("span", { key: "i", style: { ...S.hint, flex: "0 0 auto" } }, cap.input || "layer"),
            h("span", { key: "p", style: { ...S.hint, flex: "1 1 auto", wordBreak: "break-all" } }, "\u53C2\u6570\uFF1A" + ((cap.params || []).join(" / ") || "\u2014")),
            cap.scriptName ? h("span", { key: "s", style: { ...S.hint, fontFamily: S.fontCode, flex: "0 0 auto" } }, cap.scriptName) : null
          ]);
          const capsBlock = h("div", {
            key: "caps",
            style: { padding: "8px 0", borderBottom: S.borderWidth + " solid " + S.line2 }
          }, [
            h("div", {
              key: "n",
              title: capsOpen ? "\u6536\u8D77" : "\u5C55\u5F00",
              "data-probe": "caps-toggle",
              role: "button",
              tabIndex: 0,
              "aria-expanded": capsOpen ? "true" : "false",
              style: {
                display: "flex",
                alignItems: "center",
                gap: 6,
                cursor: "pointer",
                flexWrap: "wrap",
                fontSize: S.fontSm,
                fontWeight: S.weightMedium,
                color: S.text,
                // 点标题展开时不要顺带把下面整块文字选中
                userSelect: "none"
              },
              onMouseDown: (event) => event.preventDefault(),
              onClick: () => setCapsOpen(!capsOpen),
              onKeyDown: (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setCapsOpen(!capsOpen);
                }
              }
            }, [
              h("span", { key: "t" }, "\u5DE5\u4F5C\u533A\u80FD\u529B\uFF08" + caps.length + "\uFF09"),
              h(
                "span",
                { key: "k", style: { ...S.hint } },
                "\u5185\u7F6E " + caps.filter((item) => item.kind === "builtin").length + " \xB7 \u6CE8\u518C " + caps.filter((item) => item.kind !== "builtin").length
              ),
              h(Icon, { key: "i", S, name: capsOpen ? "down" : "right", size: 14, strokeWidth: 1.8, color: S.muted })
            ]),
            capsOpen ? h("div", { key: "b", style: { ...S.stageBody, paddingTop: 4 } }, caps.map(capRow)) : null
          ]);
          rows.push(canvasOpen ? h(CanvasDialog, { key: "canvas-dialog", S, api, session, taskId, canvas: detail.canvas || { w: 0, h: 0 }, keeps, running: taskRunning, onClose: () => setCanvasOpen(false), onSaved: () => {
            void load();
            if (props.onChanged) props.onChanged();
          } }) : null);
          return h("div", { className: "dshas-scroll", style: { ...S.detail, ...S.detailScroll } }, [headerBlock, h(TaskJobsPanel, { key: "jobs", S, api, session, taskId, jobs: detail.jobs || [], inputs: detail.inputs || [], refreshBus: refreshBus2 }), capsBlock].concat(rows).concat([
            handoffOpen ? h(HandoffDialog, { key: "handoff-dialog", S, api, session, taskId, onClose: () => setHandoffOpen(false) }) : null
          ]).filter(Boolean));
        }
        return TaskDetail;
      }

      // client/src/views/NewTaskDialog.js
      function NewTaskDialog(props) {
        const S = props.S;
        const pickedFiles = props.pickedFiles || [];
        const templates = props.templates || [];
        const types = Array.isArray(props.deliverableTypes) ? props.deliverableTypes : [];
        const kind = String(props.deliverableKind || "layer-stack");
        const chosen = types.find((type) => type.kind === kind) || null;
        const form = chosen && chosen.form ? String(chosen.form) : kind === "sprite" ? "sprite" : "layer-stack";
        const isSprite = form === "sprite";
        const isLayer = form === "layer-stack";
        const isScene = form === "scene";
        const sprites = Array.isArray(props.spriteAssets) ? props.spriteAssets : [];
        const typeOptions = types.map((type) => ({
          value: type.kind,
          label: (type.group ? String(type.group) + " \xB7 " : "") + String(type.label || type.kind)
        }));
        if (!typeOptions.some((option) => option.value === kind)) typeOptions.push({ value: kind, label: chosen ? String(chosen.label || kind) : isSprite ? "\u7CBE\u7075\u52A8\u753B" : isScene ? "\u5BFC\u6F14\u53F0 \xB7 \u573A\u666F" : "\u56FE\u5C42\u7D20\u6750" });
        const spriteList = sprites.length === 0 ? h("div", { key: "empty", style: S.hint }, "\u8FD8\u6CA1\u6709\u7CBE\u7075\u8D44\u4EA7\u3002\u70B9\u300C\u5BFC\u5165\u89C4\u8303\u7CBE\u7075\u5305\u2026\u300D\uFF0C\u6216\u8BA9\u667A\u80FD\u4F53\u7528\u5DF2\u6CE8\u518C\u7684 sprite-import \u80FD\u529B\u8F6C\u6362\u540E\u5BFC\u5165\u3002") : h("div", { key: "sprites", style: { display: "flex", flexDirection: "column", gap: 4, maxHeight: 230, overflow: "auto", marginTop: 4 } }, sprites.map((asset) => h(Btn, {
          key: "sprite-" + asset.id,
          variant: "bare",
          selected: props.spriteAssetId === asset.id,
          "data-probe": "new-task-sprite-" + asset.id,
          style: {
            display: "flex",
            alignItems: "center",
            gap: S.space8,
            width: "100%",
            padding: "5px 6px",
            textAlign: "left",
            border: S.borderWidth + " solid " + (props.spriteAssetId === asset.id ? S.accent : S.line),
            borderRadius: S.radiusXs,
            background: props.spriteAssetId === asset.id ? S.keepSoft : "transparent"
          },
          onClick: () => {
            if (props.onSpriteAsset) props.onSpriteAsset(asset.id);
          }
        }, [
          asset.abs && props.api ? h("img", { key: "img", src: props.api.image(asset.abs, asset.sha256 || asset.id), alt: "", draggable: false, style: { width: 40, height: 40, objectFit: "contain", borderRadius: S.radiusXs, background: S.checkerSmall, flex: "0 0 40px" } }) : h("span", { key: "noimg", style: { width: 40, height: 40, flex: "0 0 40px" } }),
          h("span", { key: "m", style: { minWidth: 0, flex: "1 1 auto" } }, [
            h("span", { key: "n", style: { display: "block", fontSize: S.fontSm, color: S.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, asset.id + " \xB7 " + String(asset.alias || asset.name || "\u672A\u547D\u540D")),
            h("span", { key: "d", style: S.hint }, String(asset.w || "?") + "\xD7" + String(asset.h || "?") + " \xB7 " + String(asset.frameCount || 0) + " \u5E27 \xB7 " + String(asset.fps || "?") + " fps \xB7 " + (asset.loop ? "\u5FAA\u73AF" : "\u5355\u6B21") + " \xB7 " + ({ draft: "\u8349\u7A3F", approved: "\u5DF2\u786E\u8BA4", deprecated: "\u5DF2\u5F03\u7528" }[asset.status] || String(asset.status || "")))
          ]),
          props.spriteAssetId === asset.id ? h("span", { key: "chk", style: { ...S.hint, color: S.accent } }, "\u5DF2\u9009") : null
        ].filter(Boolean))));
        const spriteBlock = h("div", { key: "sprite-source", "data-probe": "new-task-sprite-section", style: { display: "flex", flexDirection: "column", gap: S.space4 } }, [
          h("div", { key: "head", style: { display: "flex", alignItems: "center", gap: S.space8 } }, [
            h("span", { key: "l", style: S.hint }, "\u9009\u62E9\u7CBE\u7075\u8D44\u4EA7"),
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h(Btn, { key: "imp", variant: "mini", "data-probe": "new-task-import-sprite", disabled: props.busy === true, onClick: () => {
              if (props.onImportSprite) props.onImportSprite();
            } }, "\u5BFC\u5165\u89C4\u8303\u7CBE\u7075\u5305\u2026")
          ]),
          spriteList,
          h("div", { key: "hint", style: S.hint }, "GIF / Aseprite / sprite sheet \u7B49\u539F\u59CB\u683C\u5F0F\uFF1A\u5148\u8BA9\u667A\u80FD\u4F53\u7528\u5DF2\u6CE8\u518C\u7684 sprite-import \u80FD\u529B\u8F6C\u6362\uFF0C\u518D\u56DE\u6765\u9009\u3002")
        ]);
        const canvasBlock = [
          h("span", { key: "l3", style: S.hint }, "\u753B\u5E03"),
          h(Select, {
            key: "cv",
            value: props.canvasMode,
            options: [
              { value: "auto", label: "\u81EA\u52A8\uFF08\u6309\u53C2\u8003\u56FE\u5C3A\u5BF8\uFF09" },
              { value: "512", label: "512 \xD7 512" },
              { value: "1024", label: "1024 \xD7 1024" },
              { value: "1536", label: "1536 \xD7 1536" },
              { value: "2048", label: "2048 \xD7 2048" },
              { value: "custom", label: "\u81EA\u5B9A\u4E49\u2026" }
            ],
            onChange: (value) => {
              if (props.onCanvasMode) props.onCanvasMode(value);
            }
          }),
          props.canvasMode === "custom" ? h("div", { key: "cw", style: { display: "flex", gap: 6, alignItems: "center" } }, [
            h(Field, {
              key: "w",
              style: { width: 110 },
              value: props.canvasW,
              placeholder: "\u5BBD",
              onChange: (event) => {
                if (props.onCanvasW) props.onCanvasW(event.target.value.replace(/[^0-9]/g, ""));
              }
            }),
            h("span", { key: "x", style: S.hint }, "\xD7"),
            h(Field, {
              key: "h",
              style: { width: 110 },
              value: props.canvasH,
              placeholder: "\u9AD8",
              onChange: (event) => {
                if (props.onCanvasH) props.onCanvasH(event.target.value.replace(/[^0-9]/g, ""));
              }
            }),
            h("span", { key: "tip", style: S.hint }, "16\u20138192")
          ]) : null
        ];
        const layerBlock = [
          h("span", { key: "l2", style: S.hint }, "\u53C2\u8003\u56FE\uFF08\u53EF\u7559\u7A7A\uFF09"),
          h("div", { key: "r2", style: { display: "flex", gap: 6, alignItems: "center" } }, [
            h(Field, {
              key: "f2",
              style: { flex: "1 1 auto" },
              value: props.path,
              placeholder: "\u56FE\u7247\u7EDD\u5BF9\u8DEF\u5F84\uFF0C\u6216\u70B9\u53F3\u4FA7\u9009\u56FE",
              onChange: (event) => {
                if (props.onPath) props.onPath(event.target.value);
              }
            }),
            h(Btn, { key: "pick", variant: "ghost", onClick: () => {
              if (props.onOpenPicker) props.onOpenPicker();
            } }, "\u9009\u56FE\u2026")
          ]),
          pickedFiles.length > 1 ? h(Select, {
            key: "fs",
            options: [{ value: "", label: "\uFF08\u4ECE\u5DF2\u9009\u76EE\u5F55\u91CC\u6311\uFF09" }].concat(pickedFiles.map((file) => ({ value: file.abs, label: file.name }))),
            value: pickedFiles.some((file) => file.abs === props.path) ? props.path : "",
            onChange: (value) => {
              if (value !== "" && props.onSelectPicked) props.onSelectPicked(value);
            }
          }) : null,
          templates.length > 1 ? h(Select, {
            key: "tpl",
            options: templates.map((tpl) => ({ value: tpl.id, label: tpl.name })),
            value: props.templateId,
            onChange: (value) => {
              if (props.onTemplate) props.onTemplate(value);
            }
          }) : null,
          ...canvasBlock
        ];
        const sceneBlock = [
          h("span", { key: "sfps-label", style: S.hint }, "\u573A\u666F\u5E27\u7387"),
          h(Select, {
            key: "sfps",
            S,
            value: props.sceneFps,
            options: [{ value: "12", label: "12 fps" }, { value: "24", label: "24 fps" }, { value: "30", label: "30 fps" }],
            onChange: (value) => {
              if (props.onSceneFps) props.onSceneFps(String(value || "24"));
            }
          }),
          h("span", { key: "ssec-label", style: S.hint }, "\u573A\u666F\u65F6\u957F\uFF08\u79D2\uFF09"),
          h(Field, {
            key: "ssec",
            value: props.sceneSeconds,
            placeholder: "5",
            onChange: (event) => {
              if (props.onSceneSeconds) props.onSceneSeconds(event.target.value.replace(/[^0-9.]/g, ""));
            }
          }),
          ...canvasBlock,
          h("div", { key: "scene-hint", style: S.hint }, "\u521B\u5EFA\u540E\u8FDB\u5165\u5BFC\u6F14\u53F0\uFF1A\u4ECE\u8D44\u4EA7\u6C60\u6DFB\u52A0\u56FE\u7247 / \u7CBE\u7075 / \u97F3\u9891\uFF0C\u62D6\u65F6\u95F4\u8F74\u7F16\u6392\u3002")
        ];
        return h(Modal, {
          key: "new-task-modal",
          S,
          open: props.open === true,
          size: "standard",
          title: "\u65B0\u5EFA\u4EFB\u52A1",
          onClose: props.onClose,
          footer: [
            h("span", {
              key: "s",
              style: { ...S.hint, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }
            }, props.message !== "" ? props.message : isSprite ? "\u9009\u62E9\u7CBE\u7075\u540E\u521B\u5EFA\uFF1A\u63A5\u7740\u4F1A\u8FDB\u5165\u9010\u5E27\u68C0\u67E5\u3002" : isScene ? "\u5BFC\u6F14\u53F0\u573A\u666F\uFF1A\u5148\u5EFA\u7A7A\u573A\u666F\uFF0C\u518D\u6DFB\u52A0 clip\u3002" : "\u53C2\u8003\u56FE\u53EF\u9009\uFF1B\u753B\u5E03\u7559\u300C\u81EA\u52A8\u300D\u5C31\u6309\u53C2\u8003\u56FE\u5C3A\u5BF8"),
            h(Btn, {
              key: "ok",
              variant: "primary",
              disabled: props.busy === true || !(isSprite || isLayer || isScene) || String(props.title || "").trim() === "" || isSprite && !props.spriteAssetId,
              "data-probe": "new-task-create",
              onClick: () => {
                if (props.onCreate) props.onCreate();
              }
            }, props.busy === true ? "\u521B\u5EFA\u4E2D\u2026" : isSprite ? "\u521B\u5EFA\u7CBE\u7075\u4EFB\u52A1" : isScene ? "\u521B\u5EFA\u5BFC\u6F14\u53F0\u573A\u666F" : "\u521B\u5EFA")
          ]
        }, [
          h("div", { key: "d", style: { display: "flex", flexDirection: "column", gap: 8 } }, [
            h("span", { key: "lk", style: S.hint }, "\u8D44\u4EA7\u7C7B\u578B"),
            h("div", { key: "kinds", "data-probe": "new-task-kind-select" }, [
              h(Select, {
                S,
                options: typeOptions,
                value: kind,
                onChange: (value) => {
                  if (props.onKind) props.onKind(String(value || ""));
                }
              })
            ]),
            h(
              "div",
              { key: "kind-desc", style: { ...S.hint, lineHeight: S.lhBody } },
              chosen ? chosen.description : types.length === 0 ? "\u6B63\u5728\u8BFB\u53D6\u4EFB\u52A1\u7C7B\u578B\u2026" : "\u9009\u62E9\u4E00\u79CD\u8D44\u4EA7\u7C7B\u578B\uFF0C\u4E0B\u65B9\u4F1A\u51FA\u73B0\u5BF9\u5E94\u8F93\u5165\u3002"
            ),
            h("span", { key: "l1", style: S.hint }, "\u4EFB\u52A1\u6807\u9898"),
            h(Field, {
              key: "f1",
              value: props.title,
              placeholder: isSprite ? "\u4F8B\u5982\uFF1A\u963F\u7B56 idle \xB7 \u5E27\u68C0\u67E5" : isScene ? "\u4F8B\u5982\uFF1A\u6668\u5149 \xB7 \u963F\u7B56\u8D70\u8FDB\u623F\u95F4" : "\u4F8B\u5982\uFF1A\u8D77\u5C45\u5BA4\u573A\u666F \xB7 \u732B",
              onChange: (event) => {
                if (props.onTitle) props.onTitle(event.target.value);
              }
            }),
            isSprite ? spriteBlock : null,
            isLayer ? layerBlock : null,
            isScene ? sceneBlock : null,
            !isSprite && !isLayer && !isScene ? h("div", { key: "unknown-form", style: S.hint }, "\u8FD9\u79CD\u7C7B\u578B\u7684\u521B\u5EFA\u8868\u5355\u5C1A\u672A\u63A5\u5165\u3002") : null
          ].filter(Boolean))
        ]);
      }

      // client/src/views/TaskCard.js
      function TaskCard(props) {
        const S = props.S;
        const task = props.task;
        const progress = task.progress || { doneCount: 0, total: 5, stateLabel: "", steps: [] };
        const text = progress.doneCount + "/" + progress.total + " \xB7 " + (task.archived ? "\u5DF2\u5F52\u6863" : progress.stateLabel || "\u5F85\u5904\u7406");
        const dots = progress.steps.map((step) => h("span", {
          key: step.id,
          title: step.label + ": " + step.statusLabel,
          style: { ...S.dot, background: props.dotColor(step.status, S) }
        }));
        const taskDirty = (props.dirtyPaths || []).filter((item) => item.indexOf("tasks/" + task.id + "/") === 0 || item.indexOf("refs/" + task.id) === 0);
        return h("div", {
          key: task.id,
          style: props.selected ? { ...S.task, borderColor: S.selectedBorder } : S.task
        }, [
          h("div", { key: "row", style: { display: "flex", alignItems: "center", gap: S.space6, paddingRight: 14 } }, [
            h(Btn, {
              variant: "ghost",
              selected: props.selected,
              style: { ...S.taskHead, display: "flex", flex: "1 1 auto", minWidth: 0, height: "auto", justifyContent: "flex-start", textAlign: "left", border: "none", borderRadius: S.radiusSm },
              onClick: () => {
                if (props.onOpen) props.onOpen(task);
              }
            }, [
              h("span", { key: "id", style: S.taskId }, task.id),
              h("span", { key: "ti", style: S.taskTitle }, task.title),
              task.archived ? h("span", { key: "ab", style: { ...S.hint, color: S.muted, flex: "0 0 auto" } }, "\u5DF2\u5F52\u6863") : null,
              taskDirty.length > 0 ? h("span", { key: "dirty", title: taskDirty.join("\n"), style: { color: S.warn, fontSize: S.fontXs, fontWeight: S.weightMedium, flex: "0 0 auto" } }, "\u672A\u63D0\u4EA4 " + taskDirty.length) : null,
              h("span", { key: "progress", style: { ...S.hint, flex: "0 0 auto" } }, text),
              h("span", { key: "dots", style: { ...S.dots, flex: "0 0 auto", cursor: "pointer" }, title: "\u67E5\u770B\u6D41\u7A0B\u72B6\u6001", onClick: (event) => {
                event.stopPropagation();
                if (props.onFlow) props.onFlow(task);
              } }, dots)
            ]),
            h(Btn, {
              key: "arch",
              variant: "mini",
              "data-probe": "task-archive",
              title: task.archived ? "\u6062\u590D\u8FD9\u4E2A\u4EFB\u52A1" : "\u5F52\u6863\u8FD9\u4E2A\u4EFB\u52A1\uFF08\u8D44\u4EA7\u4E0E\u6587\u4EF6\u4FDD\u7559\uFF09",
              onClick: () => {
                if (props.onArchive) void props.onArchive(task);
              }
            }, task.archived ? "\u6062\u590D" : "\u5F52\u6863")
          ]),
          task.archived && task.archivedReason ? h("div", { key: "reason", style: { ...S.hint, padding: "0 14px 8px" } }, "\u5F52\u6863\u539F\u56E0\uFF1A" + task.archivedReason) : null
        ]);
      }

      // client/src/views/EnvModal.js
      function EnvModal(props) {
        const S = props.S;
        const env = props.env || {};
        const checks = Array.isArray(env.checks) ? env.checks : [];
        const levelText = env.level === "ready" ? "\u73AF\u5883\u5C31\u7EEA" : env.level === "degraded" ? "\u73AF\u5883\u5F85\u5C31\u7EEA" : env.level === "missing" ? "\u73AF\u5883\u7F3A\u5931" : "\u672A\u77E5";
        const colorOf = (level) => level === "ok" ? S.ok : level === "warn" ? S.warn : level === "fail" ? S.danger : S.muted;
        if (props.open !== true) return null;
        return h(Modal, {
          S,
          open: true,
          size: "detail",
          title: "\u73AF\u5883\u4F53\u68C0",
          onClose: props.onClose,
          footer: [
            h(Btn, { key: "re", variant: "primary", onClick: () => {
              if (props.onRefresh) props.onRefresh();
            } }, "\u91CD\u65B0\u68C0\u6D4B")
          ]
        }, [
          h(
            "div",
            { key: "sum", style: { ...S.hint, marginBottom: 8, color: env.level === "ready" ? S.ok : env.level === "degraded" ? S.warn : env.level === "missing" ? S.danger : S.muted } },
            levelText + (env.summary && env.summary !== levelText ? " \xB7 " + env.summary : "") + (checks.length ? " \xB7 " + checks.length + " \u9879" : "") + (Array.isArray(env.capabilities) ? " \xB7 " + env.capabilities.length + " \u4E2A\u80FD\u529B" : "")
          ),
          h("div", { key: "scroll", style: { maxHeight: 460, overflow: "auto" } }, [
            // 能力矩阵：status 来自 doctor 按契约探测（ok / warn 待启动 / fail）
            Array.isArray(env.capabilities) && env.capabilities.length ? h("div", { key: "caps", style: { marginBottom: 10 } }, [
              h("div", { key: "h", style: { display: "flex", alignItems: "baseline", gap: 8, borderBottom: S.borderWidth + " solid " + S.line2, paddingBottom: 4, marginBottom: 2 } }, [
                h("span", { key: "t", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, "\u80FD\u529B\uFF08\u8981\u505A\u4EC0\u4E48\uFF09"),
                h(
                  "span",
                  { key: "c", style: { ...S.hint, color: env.capabilities.some((cap) => cap.status !== "ok") ? S.warn : S.muted } },
                  env.capabilities.filter((cap) => cap.status === "ok").length + " / " + env.capabilities.length + " \u53EF\u7528"
                )
              ]),
              ...env.capabilities.map((cap) => h("div", {
                key: "cap-" + cap.id,
                style: { display: "flex", gap: 8, alignItems: "baseline", padding: "2px 0" }
              }, [
                h("span", { key: "lv", style: { color: cap.status === "ok" ? S.ok : cap.status === "warn" ? S.warn : S.danger, flex: "0 0 auto" } }, cap.status === "ok" ? "\u2713" : cap.status === "warn" ? "!" : "\u2717"),
                h("span", { key: "l", style: { color: S.text, flex: "0 0 auto", minWidth: 48 } }, cap.label || cap.id),
                h("span", { key: "r", style: { ...S.hint, flex: "0 0 auto" } }, cap.route || (cap.status === "unregistered" ? "\u672A\u767B\u8BB0" : "")),
                h("span", { key: "m", style: { ...S.hint, wordBreak: "break-all" } }, cap.status === "ok" ? (cap.needs || []).map((n) => n.id + (n.source === "override" ? "\uFF08\u8986\u76D6\uFF09" : "") + (n.status === "skip" ? "\uFF08\u672A\u58F0\u660E\uFF09" : "")).join(" \xB7 ") : cap.status === "warn" ? "\u5F85\u542F\u52A8\uFF1A" + (cap.pending || cap.missing || []).join("\uFF1B") : "\u7F3A\uFF1A" + (cap.missing || []).join("\uFF1B"))
              ]))
            ]) : null,
            // 按"是什么"分组：运行环境（能力跑起来要的） / 本机资源与工具
            (() => {
              const groups = [
                { key: "runtime", title: "\u8FD0\u884C\u73AF\u5883\uFF08\u7F3A\u4E86\u80FD\u529B\u8DD1\u4E0D\u4E86\uFF09", kinds: ["runtime", "service", "node", "model"] },
                { key: "host", title: "\u672C\u673A\u8D44\u6E90\u4E0E\u5DE5\u5177", kinds: ["tool", "storage"] }
              ];
              const declaration = checks.find((item) => item.kind === "declaration");
              return h("div", null, [
                declaration ? h(
                  "div",
                  { key: "decl", style: { ...S.hint, marginTop: 8 } },
                  "\u5F15\u64CE\u58F0\u660E\uFF1A" + String(declaration.detail || "").split(" \xB7 ").slice(1).join(" \xB7 ") + (declaration.level === "ok" ? "" : "\uFF08" + declaration.detail + "\uFF09")
                ) : null,
                ...groups.map((group) => {
                  const rows = checks.filter((item) => group.kinds.includes(item.kind));
                  if (rows.length === 0) return null;
                  const failed = rows.filter((item) => item.level === "fail").length;
                  const warned = rows.filter((item) => item.level === "warn").length;
                  const bad = failed + warned;
                  return h("div", { key: "grp-" + group.key, style: { marginTop: 10 } }, [
                    h("div", { key: "h", style: { display: "flex", alignItems: "baseline", gap: 8, borderBottom: S.borderWidth + " solid " + S.line2, paddingBottom: 4, marginBottom: 2 } }, [
                      h("span", { key: "t", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, group.title),
                      h("span", { key: "c", style: { ...S.hint, color: failed ? S.danger : warned ? S.warn : S.muted } }, failed ? failed + " \u9879\u5F02\u5E38" : warned ? warned + " \u9879\u5F85\u542F\u52A8" : "\u5168\u90E8\u901A\u8FC7")
                    ]),
                    ...rows.map((item, index) => h("div", {
                      key: "ck-" + group.key + "-" + index,
                      style: { padding: "5px 0", borderTop: S.borderWidth + " solid " + S.line }
                    }, [
                      h("div", { key: "r", style: { display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" } }, [
                        h("span", { key: "lv", style: { color: colorOf(item.level), fontWeight: S.weightMedium, flex: "0 0 auto" } }, item.level === "ok" ? "\u2713" : item.level === "warn" ? "!" : "\u2717"),
                        h("span", { key: "t", style: { color: S.text, fontWeight: S.weightMedium, flex: "0 0 auto" } }, item.title || item.id),
                        item.requiredBy && item.requiredBy.length ? h("span", { key: "rb", style: { ...S.badge, flex: "0 0 auto" } }, item.requiredBy.join("/") + " \u9700\u8981") : null,
                        h("span", { key: "d", style: { ...S.hint, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: "break-all", flex: "1 1 200px" } }, item.detail || "")
                      ].filter(Boolean)),
                      item.fix ? h("div", { key: "f", style: { ...S.warnLine, marginTop: 2 } }, "\u600E\u4E48\u8865\uFF1A" + item.fix) : null
                    ].filter(Boolean)))
                  ]);
                })
              ]);
            })()
          ]),
          h(
            "div",
            { key: "tip", style: { ...S.hint, marginTop: 8 } },
            "\u73AF\u5883\u7531\u667A\u80FD\u4F53\u8D1F\u8D23\u51C6\u5907\uFF08assets_doctor \u2192 assets_setup / assets_comfy\uFF09\uFF1B\u8FD9\u91CC\u53EA\u663E\u793A\u4F53\u68C0\u7ED3\u679C\u3002"
          )
        ]);
      }

      // client/src/views/FlowModal.js
      function flowNodes(task) {
        const progress = task && task.progress;
        if (!progress || !Array.isArray(progress.steps)) return [];
        const stageOf = (id) => (task.stages || []).find((item) => item.id === id) || { results: [] };
        const lastOf = (id) => {
          const list = stageOf(id).results || [];
          return list.length ? list[list.length - 1] : null;
        };
        return progress.steps.map((step) => {
          let detail = "";
          if (step.id === "input") {
            const count = (task.inputs || []).filter((item) => !item.removedAt).length;
            detail = count > 0 ? count + " \u5F20\u8F93\u5165" : "\u672A\u5F00\u59CB";
          } else if (step.id === "layers") {
            const list = stageOf("layers").results || [];
            detail = list.length ? list.length + " \u8F6E \xB7 " + list[list.length - 1].id : "\u672A\u5F00\u59CB";
          } else if (step.id === "confirm") {
            const decision = task.confirm && task.confirm.decision || null;
            detail = decision ? decision.id : step.status === "expired" ? "\u786E\u8BA4\u5DF2\u8FC7\u671F" : "\u672A\u786E\u8BA4";
          } else if (step.id === "export") {
            const list = stageOf("export").results || [];
            const last = list.length ? list[list.length - 1] : null;
            detail = last ? list.length + " \u6B21 \xB7 " + (last.files || []).length + " \u4E2A\u6587\u4EF6" : "\u672A\u5F00\u59CB";
          } else if (step.id === "deliver") {
            const list = stageOf("deliver").results || [];
            const last = list.length ? list[list.length - 1] : null;
            detail = last ? "\u6700\u65B0 " + last.id : "\u672A\u5F00\u59CB";
          }
          return { id: step.id, label: step.label, state: step.status, statusLabel: step.statusLabel, detail, reason: "" };
        });
      }
      function flowDetailRows(task, id) {
        const stages = task && task.stages || [];
        const stage = stages.find((item) => item.id === id) || {};
        const rows = [];
        if (id === "input") {
          const inputs = (task.inputs || []).filter((item) => !item.removedAt);
          if (!inputs.length) return [["\u72B6\u6001", "\u8FD8\u6CA1\u6709\u8F93\u5165"]];
          for (const item of inputs) {
            rows.push([item.id, String(item.name || item.path || "") + " \xB7 " + String(item.role || "input") + (item.supersededBy ? " \xB7 \u5DF2\u88AB\u66FF\u6362" : "")]);
          }
          return rows;
        }
        if (id === "confirm") {
          const decision = task.confirm && task.confirm.decision || null;
          const decisions = task.decisions || [];
          const last = decision || decisions[decisions.length - 1] || null;
          if (!last) return [["\u72B6\u6001", "\u8FD8\u6CA1\u6709\u786E\u8BA4"]];
          rows.push(["\u72B6\u6001", decision ? "\u5F53\u524D\u6709\u6548" : "\u5DF2\u8FC7\u671F / \u4E0E\u5F53\u524D\u5C42\u6808\u4E0D\u5339\u914D"]);
          rows.push(["\u786E\u8BA4", String(last.id || "")]);
          rows.push(["\u6458\u8981", String(last.digest || "").slice(0, 22)]);
          rows.push(["\u8C01\u5199\u7684", (last.by || "?") + " \xB7 " + fmtTime(last.at)]);
          if (last.note) rows.push(["\u4F9D\u636E", String(last.note)]);
          if (last.canvas) rows.push(["\u753B\u5E03", last.canvas.w + "\xD7" + last.canvas.h]);
          return rows;
        }
        if (id === "layers") {
          const list = stage.results || [];
          if (!list.length) return [["\u72B6\u6001", "\u8FD8\u6CA1\u6709\u4EA7\u51FA\u7ED3\u679C"]];
          for (const item of list) {
            const p = item.params || {};
            const side = Array.isArray(p.maxSide) ? Math.max.apply(null, p.maxSide) : p.maxSide;
            const rec = item.reconstruction && item.reconstruction.mean_abs_diff;
            rows.push([
              item.id,
              (p.layers === void 0 ? "?" : p.layers) + " \u5C42 \xB7 " + (p.steps === void 0 ? "?" : p.steps) + " \u6B65 \xB7 \u957F\u8FB9 " + (side === void 0 ? "?" : side) + " \xB7 " + Math.round((item.elapsedMs || 0) / 1e3) + "s \xB7 \u8FD8\u539F " + (rec === void 0 ? "?" : rec)
            ]);
          }
          return rows;
        }
        if (id === "export") {
          const list = stage.results || [];
          if (!list.length) return [["\u72B6\u6001", "\u8FD8\u6CA1\u6709\u5BFC\u51FA"]];
          for (const item of list) {
            rows.push([item.id, (item.files || []).length + " \u4E2A\u6587\u4EF6 \xB7 " + String(item.formats || "") + " \xB7 " + String(item.dir || "") + (item.stackStale ? " \xB7 \u5DF2\u8FC7\u671F" : "")]);
          }
          return rows;
        }
        if (id === "deliver") {
          const list = stage.results || [];
          if (!list.length) return [["\u72B6\u6001", "\u8FD8\u6CA1\u6709\u4EA4\u4ED8"]];
          for (const item of list) {
            rows.push([item.id, "\u5BFC\u51FA " + String(item.exportId || "\u2014") + " \xB7 " + String(item.fileCount || 0) + " \u4E2A\u6587\u4EF6 \xB7 " + fmtTime(item.createdAt)]);
          }
          return rows;
        }
        rows.push(["\u72B6\u6001", stage.status || "pending"]);
        return rows;
      }
      function FlowModal(props) {
        const S = props.S || getStyles();
        const [detailId, setDetailId] = React.useState("");
        if (props.open !== true) return null;
        const processing = !props.task || !props.task.progress;
        const progress = props.task && props.task.progress ? props.task.progress : { total: 5, doneCount: 0, stateLabel: "", steps: [], next: null };
        const nodes = flowNodes(props.task);
        const toneOf = (state) => state === "done" ? S.ok : state === "running" ? S.accent : state === "blocked" || state === "expired" ? S.warn : S.muted;
        const wide = (typeof window !== "undefined" && window.innerWidth ? window.innerWidth : 1200) >= 780;
        const boxW = wide ? 120 : 282;
        const boxH = 66;
        const gapX = wide ? 18 : 46;
        const gapY = 34;
        const pad = 14;
        const headH = 26;
        const width = wide ? Math.max(1, nodes.length) * boxW + (Math.max(1, nodes.length) - 1) * gapX + pad * 2 : boxW + pad * 2;
        const height = wide ? pad + headH + boxH + 46 : Math.max(1, nodes.length) * (boxH + gapY) + pad * 2;
        const posOf = (index) => wide ? { x: pad + index * (boxW + gapX), y: pad + headH } : { x: pad, y: pad + index * (boxH + gapY) };
        const arrow = (from, to) => wide ? "M " + (from.x + boxW) + " " + (from.y + boxH / 2) + " H " + (to.x - 8) : "M " + (from.x + boxW / 2) + " " + (from.y + boxH) + " V " + (to.y - 8);
        const parts = [];
        if (!processing) {
          parts.push(h("defs", { key: "defs" }, [
            h("marker", {
              key: "m",
              id: "dshas-arrow",
              viewBox: "0 0 8 8",
              refX: 7,
              refY: 4,
              markerWidth: 7,
              markerHeight: 7,
              orient: "auto-start-reverse"
            }, h("path", { d: "M 0 0 L 8 4 L 0 8 z", fill: S.muted }))
          ]));
          nodes.forEach((node, index) => {
            const pos = posOf(index);
            if (index > 0) {
              parts.push(h("path", {
                key: "edge-" + node.id,
                d: arrow(posOf(index - 1), pos),
                stroke: S.muted,
                strokeWidth: 1.2,
                fill: "none",
                markerEnd: "url(#dshas-arrow)"
              }));
            }
          });
          nodes.forEach((node, index) => {
            const pos = posOf(index);
            const tone = toneOf(node.state);
            const group = [];
            group.push(h("rect", {
              key: "bg",
              x: pos.x,
              y: pos.y,
              width: boxW,
              height: boxH,
              rx: 8,
              fill: S.float,
              stroke: node.state === "blocked" || node.state === "expired" ? tone : S.line2,
              strokeWidth: 0.8
            }));
            group.push(h("rect", { key: "accent", x: pos.x, y: pos.y, width: 4, height: boxH, rx: 2, fill: tone }));
            group.push(h("text", { key: "t", x: pos.x + 14, y: pos.y + 22, fill: S.text, fontSize: 13, fontWeight: 600 }, node.label));
            group.push(h("text", { key: "s", x: pos.x + 14, y: pos.y + 42, fill: tone, fontSize: 11, fontWeight: 600 }, node.statusLabel));
            group.push(h("text", { key: "d", x: pos.x + 14, y: pos.y + 56, fill: S.muted, fontSize: 10 }, String(node.detail || "").slice(0, wide ? 14 : 34)));
            parts.push(h("g", {
              key: "node-" + node.id,
              style: { cursor: "pointer" },
              onClick: () => {
                if (props.onJump) props.onJump(node.id);
              },
              onContextMenu: (event) => {
                try {
                  if (event && event.preventDefault) event.preventDefault();
                  setDetailId((current) => current === node.id ? "" : node.id);
                } catch (failure) {
                  mark("flow-context-fail", String(failure && failure.stack || failure).slice(0, 300));
                }
              }
            }, group));
          });
        }
        const detailNode = nodes.find((node) => node.id === detailId) || null;
        let detailRows = [];
        let detailError = "";
        if (detailNode) {
          try {
            detailRows = flowDetailRows(props.task, detailNode.id);
          } catch (failure) {
            detailError = String(failure && failure.message || failure);
            mark("flow-detail-fail", detailError);
          }
        }
        const detailCard = detailNode ? h("div", { key: "detail", style: { background: S.card, border: S.borderWidth + " solid " + S.line2, borderRadius: S.radiusSm, padding: "8px 10px", marginTop: 12 } }, [
          h(
            "div",
            { key: "h", style: { ...S.hint, color: S.text, fontWeight: S.weightMedium, marginBottom: 6 } },
            detailNode.label + " \u8BE6\u60C5\uFF08\u53F3\u952E\u5207\u56DE\uFF09"
          ),
          detailError !== "" ? h("div", { key: "err", style: S.error }, "\u8BE6\u60C5\u8BFB\u53D6\u5931\u8D25\uFF1A" + detailError) : null,
          ...detailRows.map(([label, value], index) => h("div", {
            key: "row" + index,
            style: { display: "flex", gap: 8, fontSize: S.fontSm, padding: "2px 0" }
          }, [
            h("span", { key: "l", style: { color: S.muted, flex: "0 0 auto", minWidth: 56 } }, label),
            h("span", { key: "v", style: { color: S.text, wordBreak: "break-all" } }, String(value))
          ]))
        ]) : h("div", { key: "hint", style: { ...S.hint, marginTop: 10 } }, "\u5DE6\u952E\u8282\u70B9\u8DF3\u8F6C \xB7 \u53F3\u952E\u770B\u8BE6\u60C5");
        const blocked = nodes.filter((node) => node.state === "blocked");
        const running = nodes.filter((node) => node.state === "running");
        const next = progress.next || null;
        const nextHint = blocked.length ? "\u5361\u5728\uFF1A" + blocked.map((node) => node.label + "\uFF08" + (node.statusLabel || "\u963B\u585E") + "\uFF09").join("\uFF1B") : running.length ? "\u6B63\u5728\u6267\u884C\uFF1A" + running.map((node) => node.label).join("\u3001") : next ? "\u5F53\u524D\uFF1A" + progress.stateLabel : "\u5DF2\u5B8C\u6210\u5168\u90E8\u6B65\u9AA4";
        const legend = h("div", { key: "legend", style: { ...S.hint, display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10 } }, [
          h("span", { key: "d", style: { color: S.ok } }, "\u25CF \u5B8C\u6210"),
          h("span", { key: "r", style: { color: S.accent } }, "\u25CF \u8FDB\u884C\u4E2D"),
          h("span", { key: "b", style: { color: S.warn } }, "\u25CF \u963B\u585E / \u8FC7\u671F"),
          h("span", { key: "p", style: { color: S.muted } }, "\u25CF \u5F85\u5904\u7406")
        ]);
        const footer = next ? [h(Btn, { key: "next", variant: "primary", "data-probe": "flow-next", onClick: () => {
          if (props.onJump) props.onJump(next.id);
        } }, next.label)] : void 0;
        return h(Modal, {
          open: true,
          S,
          size: "wide",
          title: "\u6D41\u7A0B\u72B6\u6001" + (props.task ? " \xB7 " + props.task.title : ""),
          onClose: props.onClose,
          footer
        }, [
          processing ? h("div", { key: "loading", style: S.hint }, "\u52A0\u8F7D\u4E2D\u2026") : h(
            "div",
            { key: "scroll", className: "dshas-scroll", style: { overflowX: "auto", overflowY: "hidden" } },
            h("svg", { key: "svg", width, height, viewBox: "0 0 " + width + " " + height, style: { display: "block", maxWidth: "none" } }, parts)
          ),
          !processing ? detailCard : null,
          h("div", { key: "now", style: { ...S.hint, marginTop: 10, color: S.text } }, nextHint),
          legend
        ]);
      }

      // client/src/containers/Panel.js
      function createPanel(deps) {
        const { api, Thumb, Boundary, dotColor, TaskDetail } = deps;
        function Panel(props) {
          const S = React.useMemo(() => makeStyles(), []);
          const session = props && props.sessionId ? String(props.sessionId) : "";
          const [data, setData] = React.useState(null);
          const [taskFilter, setTaskFilter] = React.useState("active");
          const [error, setError] = React.useState("");
          const [openTask, setOpenTask] = React.useState("");
          const [pathInput, setPathInput] = React.useState("");
          const [busy, setBusy] = React.useState("");
          const [newTitle, setNewTitle] = React.useState("");
          const [newPath, setNewPath] = React.useState("");
          const [newKind, setNewKind] = React.useState("layer-stack");
          const [spriteAssetId, setSpriteAssetId] = React.useState("");
          const [spriteAssets, setSpriteAssets] = React.useState([]);
          const [pickedFiles, setPickedFiles] = React.useState([]);
          const [busyNew, setBusyNew] = React.useState(false);
          const [newMsg, setNewMsg] = React.useState("");
          const [newPickerOpen, setNewPickerOpen] = React.useState(false);
          const [newOpen, setNewOpen] = React.useState(false);
          const [newCanvasMode, setNewCanvasMode] = React.useState("auto");
          const [newCanvasW, setNewCanvasW] = React.useState("1024");
          const [newCanvasH, setNewCanvasH] = React.useState("1024");
          const [newSceneFps, setNewSceneFps] = React.useState("24");
          const [newSceneSeconds, setNewSceneSeconds] = React.useState("5");
          const [env, setEnv] = React.useState(null);
          const [templates, setTemplates] = React.useState([]);
          const [templateId, setTemplateId] = React.useState("");
          const [deliverableTypes, setDeliverableTypes] = React.useState([]);
          const [editorOpen, setEditorOpen] = React.useState(false);
          const [envOpen, setEnvOpen] = React.useState(false);
          const [editorPath, setEditorPath] = React.useState("");
          const [editorArgs, setEditorArgs] = React.useState("{file}");
          const [editorMsg, setEditorMsg] = React.useState("");
          const [editorChoices, setEditorChoices] = React.useState([]);
          const git = useGitState();
          const flow = useTaskFlow({ api, session, onOpenTask: setOpenTask });
          const load = React.useCallback(async () => {
            if (session === "") {
              setError("no-session");
              return;
            }
            try {
              const body2 = await api.workspace(session);
              if (body2.error && !body2.workspace) throw new Error(body2.error);
              setData(body2);
              setError("");
              mark("workspace-ok", (body2.workspace ? body2.workspace.name : "none") + " :: " + (body2.tasks || []).length + " tasks");
            } catch (failure) {
              mark("workspace-fail", failure);
              setError(String(failure && failure.message || failure));
            }
          }, [session]);
          React.useEffect(() => {
            void load();
          }, [load]);
          const loadSpriteAssets = React.useCallback(async () => {
            if (session === "") return;
            try {
              const body2 = await api.post("assets", { session, assetType: "sprite" });
              if (body2 && body2.error) throw new Error(body2.error);
              setSpriteAssets(Array.isArray(body2 && body2.assets) ? body2.assets : []);
            } catch (failure) {
              mark("sprite-assets-fail", failure);
              setSpriteAssets([]);
            }
          }, [api, session]);
          React.useEffect(() => {
            const timer = setInterval(() => {
              if (document.visibilityState !== "visible") return;
              if (busy !== "" || busyNew) return;
              void load();
            }, 5e3);
            return () => clearInterval(timer);
          }, [load, busy, busyNew]);
          React.useEffect(() => startGitState({ session, route: ROUTE }), [session]);
          const dirtyPaths = git && Array.isArray(git.files) ? git.files.map((file) => file.path) : [];
          const dirty = git ? { count: git.count, files: git.files } : null;
          const commitDirty = async () => {
            try {
              const body2 = await api.post("commit", { session, message: "manual: \u5916\u90E8\u7F16\u8F91\u540E\u63D0\u4EA4" });
              mark("commit-dirty", body2.message || "");
              refreshGitState();
              await load();
            } catch (failure) {
              mark("commit-dirty-fail", String(failure && failure.message || failure));
              refreshGitState();
            }
          };
          const loadEditor = React.useCallback(async () => {
            try {
              const body2 = await api.editor();
              if (body2.error) throw new Error(body2.error);
              setEditorPath(body2.editorPath || "");
              setEditorArgs(body2.editorArgs || "{file}");
              setEditorMsg("");
            } catch (failure) {
              setEditorMsg(String(failure && failure.message || failure));
            }
          }, []);
          const loadEditorChoices = async () => {
            try {
              const response = await fetch(ROUTE + "?op=editors", { cache: "no-store" });
              const body2 = await response.json();
              setEditorChoices(body2.editors || []);
            } catch (failure) {
              setEditorChoices([]);
            }
          };
          const saveEditor = async () => {
            try {
              const body2 = await api.post("editor", { editorPath, editorArgs });
              if (body2.error) throw new Error(body2.error);
              setEditorMsg("\u5DF2\u4FDD\u5B58");
              mark("editor-save", editorPath);
            } catch (failure) {
              setEditorMsg(String(failure && failure.message || failure));
            }
          };
          const loadEnv = React.useCallback(async () => {
            try {
              const body2 = await fetch(ROUTE + "?op=doctor&session=" + encodeURIComponent(session), { cache: "no-store" }).then((response) => response.json());
              setEnv(body2);
              mark("doctor", String(body2.level || "unknown"));
            } catch (failure) {
              mark("doctor-fail", failure);
            }
          }, []);
          React.useEffect(() => {
            void loadEnv();
          }, [loadEnv]);
          React.useEffect(() => {
            if (TRACE !== true) return void 0;
            const timer = setTimeout(() => {
              try {
                const tag = document.querySelector("style[data-dsh]");
                const nodes = document.querySelectorAll(".dshas-scroll");
                const rootEl = document.querySelector("[data-ls-root]");
                const hostEl = rootEl === null ? null : rootEl.parentElement;
                const lines = ["styleTag=" + (tag ? "yes" : "no") + " containers=" + nodes.length, "root=" + (rootEl === null ? "?" : rootEl.clientHeight) + "/" + (rootEl === null ? "?" : String(rootEl.style.height || "(no inline)")), "host=" + (hostEl === null ? "?" : hostEl.clientHeight), "innerH=" + window.innerHeight, "top=" + (rootEl === null ? "?" : Math.round(rootEl.getBoundingClientRect().top))];
                for (let i = 0; i < Math.min(nodes.length, 3); i += 1) {
                  const node = nodes[i];
                  lines.push("#" + i + " " + node.clientHeight + "/" + node.scrollHeight + " ov=" + getComputedStyle(node).overflowY);
                }
                mark("scroll-probe", lines.join(" | "));
              } catch (error2) {
                mark("scroll-probe-fail", error2);
              }
            }, 700);
            return () => clearTimeout(timer);
          }, []);
          React.useEffect(() => {
            if (TRACE !== true) return void 0;
            const timer = setTimeout(() => {
              try {
                const fields = document.querySelectorAll("[data-ls-field]");
                if (fields.length > 0) {
                  const rect = fields[0].getBoundingClientRect();
                  mark("field-h", Math.round(rect.height) + "px (n=" + fields.length + ")");
                }
              } catch (error2) {
              }
            }, 400);
            return () => clearTimeout(timer);
          }, [openTask, newPickerOpen]);
          React.useEffect(() => {
            let live = true;
            void (async () => {
              try {
                const body2 = await fetch(ROUTE + "?op=templates", { cache: "no-store" }).then((response) => response.json());
                if (!live) return;
                setTemplates(body2.templates || []);
                if (templateId === "" && body2.defaultTemplate) setTemplateId(body2.defaultTemplate);
              } catch (failure) {
                mark("templates-fail", failure);
              }
            })();
            return () => {
              live = false;
            };
          }, []);
          React.useEffect(() => {
            let live = true;
            void (async () => {
              try {
                const body2 = await fetch(ROUTE + "?op=deliverabletypes", { cache: "no-store" }).then((response) => response.json());
                if (!live) return;
                setDeliverableTypes(Array.isArray(body2.types) ? body2.types : []);
              } catch (failure) {
                mark("deliverable-types-fail", failure);
                if (live) setDeliverableTypes([]);
              }
            })();
            return () => {
              live = false;
            };
          }, []);
          const doOpen = async () => {
            if (pathInput.trim() === "") return;
            setBusy("open");
            try {
              const body2 = await api.post("open", { session, dir: pathInput.trim(), note: "\u9762\u677F\u586B\u8DEF\u5F84" });
              if (body2.error) throw new Error(body2.error);
              setPathInput("");
              await load();
            } catch (failure) {
              setError(String(failure && failure.message || failure));
            } finally {
              setBusy("");
            }
          };
          const doCreate = async () => {
            setBusy("create");
            try {
              const body2 = await api.post("create", { session, name: pathInput.trim() || void 0 });
              if (body2.error) throw new Error(body2.error);
              setPathInput("");
              await load();
            } catch (failure) {
              setError(String(failure && failure.message || failure));
            } finally {
              setBusy("");
            }
          };
          const doSwitch = async (dir) => {
            setBusy("open");
            try {
              const body2 = await api.post("open", { session, dir, note: "\u9762\u677F\u767B\u8BB0\u518C\u5207\u6362" });
              if (body2.error) throw new Error(body2.error);
              await load();
            } catch (failure) {
              setError(String(failure && failure.message || failure));
            } finally {
              setBusy("");
            }
          };
          const doPickOpen = async () => {
            if (getDirectoryPicker() === null) return;
            setBusy("pick");
            setError("");
            try {
              const dir = await getDirectoryPicker()();
              if (!dir) return;
              const body2 = await api.post("open", { session, dir, note: "\u9762\u677F\u9009\u76EE\u5F55\u6253\u5F00" });
              if (body2.error) throw new Error("\u8FD9\u4E2A\u76EE\u5F55\u8FD8\u4E0D\u662F\u5DE5\u4F5C\u533A\uFF08\u7F3A\u6E05\u5355\uFF09\u3002\u8981\u628A\u5B83\u53D8\u6210\u5DE5\u4F5C\u533A\uFF0C\u7528\u300C\u65B0\u5EFA/\u63A5\u7BA1\u2026\u300D\u3002");
              await load();
            } catch (failure) {
              mark("pick-open-fail", failure);
              setError(String(failure && failure.message || failure));
            } finally {
              setBusy("");
            }
          };
          const doPickCreate = async () => {
            if (getDirectoryPicker() === null) return;
            setBusy("pick");
            setError("");
            try {
              const dir = await getDirectoryPicker()();
              if (!dir) return;
              let body2 = await api.post("create", { session, dir, name: dir.split(/[\\/]/).filter(Boolean).pop() });
              if (body2.error) {
                body2 = await api.post("adopt", { session, dir });
              }
              if (body2.error) throw new Error(body2.error);
              await load();
            } catch (failure) {
              mark("pick-create-fail", failure);
              setError(String(failure && failure.message || failure));
            } finally {
              setBusy("");
            }
          };
          const doPick = async () => {
            if (typeof getDirectoryPicker() !== "function") return;
            try {
              const dir = await getDirectoryPicker()();
              if (!dir) return;
              const response = await fetch(ROUTE + "?op=ls&dir=" + encodeURIComponent(dir), { cache: "no-store" });
              const listed = await response.json();
              if (listed.error) throw new Error(listed.error);
              const files = listed.files || [];
              setPickedFiles(files);
              setNewPath(files.length > 0 ? files[0].abs : "");
              setNewMsg("\u5DF2\u9009\u76EE\u5F55\uFF1A" + dir + "\uFF08" + files.length + " \u5F20\u56FE\uFF09");
              mark("pickdir-ls", dir + " :: " + files.length);
            } catch (failure) {
              mark("pickdir-ls-fail", failure);
              setNewMsg(String(failure && failure.message || failure));
            }
          };
          const openNewTask = () => {
            setNewMsg("");
            setNewTitle("");
            setNewPath("");
            setNewKind("layer-stack");
            setSpriteAssetId("");
            setNewCanvasMode("auto");
            setNewSceneFps("24");
            setNewSceneSeconds("5");
            setNewOpen(true);
            void loadSpriteAssets();
          };
          const openNewSpriteTask = (asset) => {
            if (!asset) return;
            setNewMsg("");
            setNewTitle("\u7CBE\u7075\u52A8\u753B \xB7 " + String(asset.alias || asset.name || asset.id));
            setNewPath("");
            setNewKind("sprite");
            setSpriteAssetId(String(asset.id));
            setNewOpen(true);
            void loadSpriteAssets();
          };
          const importSpriteForNewTask = async () => {
            if (getDirectoryPicker() === null) {
              setNewMsg("\u5F53\u524D\u73AF\u5883\u6CA1\u6709\u539F\u751F\u76EE\u5F55\u9009\u62E9\u5668\uFF1B\u53EF\u8BA9\u667A\u80FD\u4F53\u8C03\u7528 asset_import_sprite \u5BFC\u5165\u89C4\u8303\u7CBE\u7075\u5305");
              return;
            }
            try {
              const dir = await getDirectoryPicker()();
              if (!dir) return;
              setBusyNew(true);
              setNewMsg("");
              const body2 = await api.post("asset", { session, action: "importsprite", path: dir });
              if (body2 && body2.error) throw new Error(body2.error);
              await loadSpriteAssets();
              setNewKind("sprite");
              setSpriteAssetId(String(body2.asset.id));
              if (newTitle.trim() === "") setNewTitle("\u7CBE\u7075\u52A8\u753B \xB7 " + String(body2.asset.alias || body2.asset.name || body2.asset.id));
              setNewMsg(body2.created ? "\u5DF2\u5BFC\u5165\u7CBE\u7075 " + body2.asset.id : body2.versionCreated ? "\u5DF2\u8FFD\u52A0\u7CBE\u7075\u7248\u672C " + body2.asset.id + " v" + body2.version.version : "\u540C\u5185\u5BB9\u5DF2\u662F\u7CBE\u7075 " + body2.asset.id);
              await load();
            } catch (failure) {
              setNewMsg(String(failure && failure.message || failure));
            } finally {
              setBusyNew(false);
            }
          };
          const doCreateTask = async () => {
            if (newTitle.trim() === "") return;
            let canvas;
            if (newCanvasMode === "custom") {
              const w = Number(newCanvasW);
              const h2 = Number(newCanvasH);
              if (!Number.isFinite(w) || !Number.isFinite(h2) || w < 16 || h2 < 16 || w > 8192 || h2 > 8192) {
                setNewMsg("\u753B\u5E03\u5BBD\u9AD8\u8981\u662F 16\u20138192 \u7684\u6574\u6570");
                return;
              }
              canvas = { w: Math.round(w), h: Math.round(h2) };
            } else if (newCanvasMode !== "auto") {
              canvas = { w: Number(newCanvasMode), h: Number(newCanvasMode) };
            }
            if (newKind === "sprite") {
              if (!spriteAssetId) {
                setNewMsg("\u8BF7\u5148\u9009\u62E9\u4E00\u4E2A\u7CBE\u7075\u8D44\u4EA7");
                return;
              }
              setBusyNew(true);
              setNewMsg("");
              try {
                const body2 = await api.post("task-create", { session, title: newTitle.trim(), deliverableKind: "sprite", spriteAssetId });
                if (body2 && body2.error) throw new Error(body2.error);
                setNewMsg("\u5DF2\u521B\u5EFA " + body2.taskId);
                setNewTitle("");
                setSpriteAssetId("");
                setNewKind("layer-stack");
                setNewOpen(false);
                mark("task-create-ok", body2.taskId);
                await load();
                setOpenTask(body2.taskId);
              } catch (failure) {
                mark("task-create-fail", failure);
                setNewMsg(String(failure && failure.message || failure));
              } finally {
                setBusyNew(false);
              }
              return;
            }
            if (newKind === "scene") {
              const fps = Number(newSceneFps);
              const seconds = Number(newSceneSeconds);
              if (!Number.isFinite(fps) || fps < 1 || fps > 120) {
                setNewMsg("\u573A\u666F fps \u8981\u662F 1\u2013120 \u7684\u6574\u6570");
                return;
              }
              if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 1e5 / fps) {
                setNewMsg("\u573A\u666F\u65F6\u957F\u8981\u662F\u6B63\u6570\u79D2\uFF08\u6700\u591A 100000 \u5E27\uFF09");
                return;
              }
              setBusyNew(true);
              setNewMsg("");
              try {
                const body2 = await api.post("task-create", { session, title: newTitle.trim(), deliverableKind: "scene", canvas, sceneFps: Math.round(fps), sceneDurationFrames: Math.max(1, Math.round(seconds * fps)) });
                if (body2.error) throw new Error(body2.error);
                setNewMsg("\u5DF2\u521B\u5EFA " + body2.taskId);
                setNewTitle("");
                setNewOpen(false);
                mark("task-create-ok", body2.taskId);
                await load();
                setOpenTask(body2.taskId);
              } catch (failure) {
                mark("task-create-fail", failure);
                setNewMsg(String(failure && failure.message || failure));
              } finally {
                setBusyNew(false);
              }
              return;
            }
            setBusyNew(true);
            setNewMsg("");
            try {
              const body2 = await api.post("task-create", { session, title: newTitle.trim(), referencePath: newPath || void 0, template: templateId || void 0, canvas, deliverableKind: newKind === "layer-stack" ? void 0 : newKind });
              if (body2.error) throw new Error(body2.error);
              setNewMsg("\u5DF2\u521B\u5EFA " + body2.taskId + (body2.reference ? " \xB7 " + body2.reference.path : "\uFF08\u672A\u6302\u53C2\u8003\u56FE\uFF09") + (body2.commit ? " \xB7 " + body2.commit : ""));
              setNewTitle("");
              setNewPath("");
              setNewOpen(false);
              mark("task-create-ok", body2.taskId);
              await load();
            } catch (failure) {
              mark("task-create-fail", failure);
              setNewMsg(String(failure && failure.message || failure));
            } finally {
              setBusyNew(false);
            }
          };
          const envLevel = env ? String(env.level || "unknown") : "unknown";
          const envColor = envLevel === "ready" ? S.ok : envLevel === "degraded" ? S.warn : envLevel === "missing" ? S.danger : S.muted;
          const envText = envLevel === "ready" ? "\u73AF\u5883\u5C31\u7EEA" : envLevel === "degraded" ? "\u73AF\u5883\u5F85\u5C31\u7EEA" : envLevel === "missing" ? "\u73AF\u5883\u7F3A\u5931" : "\u73AF\u5883\u2026";
          const envTitle = env && env.checks ? env.checks.filter((item) => item.level !== "ok").map((item) => item.title + "\uFF1A" + item.detail).join("\n") || env.summary || "" : "\u8FD8\u6CA1\u81EA\u68C0";
          const head = h("div", { style: S.head }, [
            h("span", { key: "t", style: S.title }, t("title")),
            h("span", {
              key: "env",
              title: envTitle + "\uFF08\u70B9\u51FB\u770B\u660E\u7EC6\uFF09",
              "data-probe": "env-badge",
              onClick: () => {
                void loadEnv();
                setEnvOpen(true);
              },
              style: { fontSize: S.fontXs, fontWeight: S.weightMedium, padding: "0 6px", borderRadius: 999, border: S.borderWidth + " solid " + envColor, color: envColor, flex: "0 0 auto", cursor: "pointer" }
            }, envText),
            h(Btn, { key: "chk", type: "button", style: S.mini, variant: "mini", "data-probe": "env-check", onClick: () => {
              setEnvOpen(true);
              void loadEnv();
            } }, "\u4F53\u68C0"),
            h(Btn, { key: "set", type: "button", style: S.mini, variant: "mini", onClick: () => {
              setEditorOpen(true);
              void loadEditor();
              void loadEditorChoices();
            } }, "\u8BBE\u7F6E"),
            h(Btn, { key: "r", type: "button", style: S.btn, onClick: () => {
              void load();
            } }, t("refresh"))
          ]);
          if (error === "no-session") {
            return h("div", { style: S.root }, [head, h("div", { key: "m", style: S.empty }, t("noSession"))]);
          }
          if (data === null) {
            return h("div", { style: S.root }, [head, h("div", { key: "m", style: S.empty }, error !== "" ? fill(t("failed"), { message: error }) : t("loading"))]);
          }
          const workspace = data.workspace;
          const tasks = data.tasks || [];
          const visibleTasks = tasks.filter((task) => taskFilter === "all" ? true : taskFilter === "archived" ? task.archived === true : task.archived !== true);
          const registry = (data.registry || []).filter((entry) => !workspace || entry.path !== workspace.path);
          const barChildren = [h("span", { key: "l", style: S.hint }, t("workspace") + "\uFF1A")];
          if (registry.length > 0) {
            const options = [{ value: "", label: t("recent") }];
            for (const entry of registry) options.push({ value: entry.path, label: entry.name + " \xB7 " + entry.path });
            barChildren.push(h(Select, {
              key: "sel",
              style: { maxWidth: 220, flex: "0 0 auto" },
              options,
              value: "",
              placeholder: t("recent"),
              onChange: (value) => {
                if (value !== "") void doSwitch(value);
              }
            }));
          }
          barChildren.push(h("span", {
            key: "cur",
            style: { flex: "1 1 200px", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: S.fontSm, color: S.muted }
          }, workspace ? workspace.name + " \xB7 " + workspace.path : "\uFF08\u672A\u9009\u62E9\u5DE5\u4F5C\u533A\uFF09"));
          if (getDirectoryPicker() === null) {
            barChildren.push(h(Field, {
              key: "path",
              style: { flex: "1 1 160px" },
              placeholder: t("pathPlaceholder"),
              value: pathInput,
              onChange: (event) => setPathInput(event.target.value)
            }));
            barChildren.push(h(Btn, { key: "open", type: "button", style: S.btn, disabled: busy !== "", onClick: () => {
              void doOpen();
            } }, t("open")));
            barChildren.push(h(Btn, { key: "create", type: "button", style: S.btn, disabled: busy !== "", onClick: () => {
              void doCreate();
            } }, t("create")));
          } else {
            barChildren.push(h(Btn, {
              key: "sw",
              type: "button",
              style: S.btn,
              disabled: busy !== "",
              onClick: () => {
                void doPickOpen();
              }
            }, "\u5207\u6362\u76EE\u5F55\u2026"));
            barChildren.push(h(Btn, {
              key: "cr",
              type: "button",
              style: S.btn,
              disabled: busy !== "",
              onClick: () => {
                void doPickCreate();
              }
            }, "\u65B0\u5EFA/\u63A5\u7BA1\u2026"));
          }
          const bar = h("div", { style: S.bar }, barChildren);
          const newBarChildren = [
            h(Btn, {
              key: "new",
              type: "button",
              variant: "primary",
              style: S.btnPrimary,
              "data-probe": "new-task-open",
              onClick: openNewTask
            }, busyNew ? "\u521B\u5EFA\u4E2D\u2026" : "\u65B0\u5EFA\u4EFB\u52A1\u2026")
          ];
          if (newMsg !== "") newBarChildren.push(h("span", { key: "msg", style: S.hint }, newMsg));
          const newBar = h("div", { style: S.bar }, newBarChildren);
          const metaText = workspace ? workspace.path + " \xB7 revision " + workspace.revision + " \xB7 git " + (workspace.git && workspace.git.enabled ? "on" : "off") + " \xB7 \u7531 " + workspace.setBy + " \u5207\u6362" : t("noWorkspace");
          const dirtyNote = dirty && dirty.count > 0 ? h("span", {
            key: "dirty",
            title: (dirty.files || []).map((file) => file && file.path || file).join("\n"),
            style: { color: S.warn, fontWeight: S.weightMedium }
          }, "\u672A\u63D0\u4EA4 " + dirty.count + " \u4E2A\u6587\u4EF6") : null;
          const meta = h("div", { style: S.meta }, [
            h("span", { key: "t" }, metaText),
            dirtyNote,
            dirty && dirty.count > 0 ? h(Btn, {
              key: "cm",
              variant: "mini",
              title: "\u628A\u8FD9 " + dirty.count + " \u4E2A\u6587\u4EF6\u4E00\u8D77\u63D0\u4EA4\uFF08\u542B\u5916\u90E8\u7F16\u8F91\u5668\u6539\u52A8\uFF09",
              onClick: () => {
                void commitDirty();
              }
            }, "\u63D0\u4EA4\u5168\u90E8") : null
          ]);
          let body;
          const filterBar = h("div", { key: "task-filter", style: { ...S.actions, marginBottom: 8, flexWrap: "wrap" } }, [
            h(Btn, { key: "all", variant: "mini", selected: taskFilter === "all", "data-probe": "task-filter-all", onClick: () => setTaskFilter("all") }, "\u5168\u90E8"),
            h(Btn, { key: "act", variant: "mini", selected: taskFilter === "active", "data-probe": "task-filter-active", onClick: () => setTaskFilter("active") }, "\u8FDB\u884C\u4E2D"),
            h(Btn, { key: "arch", variant: "mini", selected: taskFilter === "archived", "data-probe": "task-filter-archived", onClick: () => setTaskFilter("archived") }, "\u5DF2\u5F52\u6863"),
            h("span", { key: "sp", style: { flex: "1 1 auto" } }),
            h(AssetLibrary, { key: "lib", S, api, session, taskId: openTask, Thumb, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId), onNewSpriteTask: openNewSpriteTask })
          ]);
          if (tasks.length === 0) {
            body = h("div", { style: S.empty }, workspace ? t("noTasks") : t("noWorkspace"));
          } else {
            const blocks = visibleTasks.map((task) => h(TaskCard, {
              key: task.id,
              S,
              task,
              selected: openTask === task.id,
              dirtyPaths,
              dotColor,
              onOpen: () => setOpenTask(task.id),
              onFlow: (row) => {
                void flow.openFlow(row.id);
              },
              onArchive: async (row) => {
                const body2 = await api.post("taskarchive", { session, taskId: row.id, archived: row.archived !== true });
                if (body2 && body2.error) setError(body2.error);
                else await load();
              }
            }));
            const openTaskObj = tasks.find((item) => item.id === openTask) || null;
            if (openTaskObj) {
              const back = h("div", { style: { ...S.bar, gap: 8 } }, [
                h(Btn, { key: "back", variant: "mini", "data-probe": "task-back", onClick: () => setOpenTask("") }, [
                  h(Icon, { key: "i", S, name: "left", size: 14, strokeWidth: 1.8 }),
                  h("span", { key: "t" }, "\u4EFB\u52A1\u5217\u8868")
                ])
              ]);
              body = h("div", { className: "dshas-scroll", style: S.body }, [
                back,
                h(
                  Boundary,
                  { key: "detail", where: "task " + openTask, S },
                  h(TaskDetail, { key: "d", session, taskId: openTask, S, dirty: dirtyPaths, config: data && data.config, onOpenTask: (nextTaskId) => setOpenTask(nextTaskId), onChanged: () => {
                    void load();
                  } })
                )
              ]);
            } else {
              body = h("div", { className: "dshas-scroll", style: S.body }, [filterBar].concat(blocks.length ? blocks : [h("div", { key: "none", style: S.empty }, "\u6CA1\u6709\u5339\u914D\u7684\u4EFB\u52A1")]));
            }
          }
          const errorBar = error !== "" && error !== "no-session" ? h("div", { key: "err", style: { ...S.error, margin: "0 12px 8px" } }, fill(t("failed"), { message: error })) : null;
          const picker = h(ResourcePicker, {
            key: "picker",
            open: newPickerOpen,
            S,
            session,
            api,
            title: "\u9009\u53C2\u8003\u56FE",
            onClose: () => setNewPickerOpen(false),
            onPick: (abs) => {
              setNewPickerOpen(false);
              setNewPath(abs);
              setNewMsg("\u5DF2\u9009\uFF1A" + abs);
            }
          });
          const newTaskModal = h(NewTaskDialog, {
            key: "new-task-modal",
            S,
            open: newOpen,
            busy: busyNew,
            message: newMsg,
            title: newTitle,
            path: newPath,
            canvasMode: newCanvasMode,
            canvasW: newCanvasW,
            canvasH: newCanvasH,
            templates,
            templateId,
            pickedFiles,
            api,
            spriteAssets,
            spriteAssetId,
            deliverableKind: newKind,
            sceneFps: newSceneFps,
            sceneSeconds: newSceneSeconds,
            deliverableTypes,
            onClose: () => setNewOpen(false),
            onCreate: () => {
              void doCreateTask();
            },
            onTitle: setNewTitle,
            onPath: setNewPath,
            onCanvasMode: setNewCanvasMode,
            onCanvasW: setNewCanvasW,
            onCanvasH: setNewCanvasH,
            onSceneFps: setNewSceneFps,
            onSceneSeconds: setNewSceneSeconds,
            onTemplate: setTemplateId,
            onSelectPicked: setNewPath,
            onOpenPicker: () => setNewPickerOpen(true),
            onKind: (kind) => {
              setNewKind(kind);
              setNewMsg("");
            },
            onSpriteAsset: (assetId) => {
              setSpriteAssetId(String(assetId || ""));
              const picked = spriteAssets.find((row) => row.id === assetId);
              if (picked && newTitle.trim() === "") setNewTitle("\u7CBE\u7075\u52A8\u753B \xB7 " + String(picked.alias || picked.name || picked.id));
            },
            onImportSprite: () => {
              void importSpriteForNewTask();
            }
          });
          const envModal = h(EnvModal, {
            key: "env-modal",
            S,
            open: envOpen,
            env,
            onRefresh: () => {
              void loadEnv();
            },
            onClose: () => setEnvOpen(false)
          });
          const editorModal = h(Modal, {
            open: editorOpen,
            S,
            size: "detail",
            title: "\u6253\u5F00\u65B9\u5F0F",
            onClose: () => setEditorOpen(false),
            footer: [
              h(Btn, { key: "save", variant: "primary", "data-probe": "editor-save", onClick: () => {
                void saveEditor();
              } }, "\u4FDD\u5B58")
            ]
          }, [
            h("div", { key: "tip", style: S.hint }, "\u6253\u5F00\u56FE\u5C42\u65F6\u7528\u4EC0\u4E48\u7A0B\u5E8F\u3002\u9ED8\u8BA4\u4EA4\u7ED9\u7CFB\u7EDF\uFF1B\u4E5F\u53EF\u4EE5\u6307\u5B9A\u7F16\u8F91\u5668\uFF0C\u53C2\u6570\u6A21\u677F\u91CC\u7684 {file} \u4F1A\u66FF\u6362\u6210\u6587\u4EF6\u8DEF\u5F84\u3002"),
            (() => {
              const useSystem = editorPath.trim() === "";
              const items = [
                { key: "sys", label: "\u7CFB\u7EDF\u9ED8\u8BA4", detail: "\u4EA4\u7ED9\u64CD\u4F5C\u7CFB\u7EDF\u7684\u5173\u8054\u7A0B\u5E8F", active: useSystem, onClick: () => {
                  setEditorPath("");
                  setEditorArgs("{file}");
                } },
                ...editorChoices.map((item) => ({
                  key: item.path,
                  label: item.name,
                  detail: item.path,
                  active: editorPath === item.path,
                  onClick: () => {
                    setEditorPath(item.path);
                    setEditorArgs(item.args || "{file}");
                  }
                }))
              ];
              return h("div", { key: "list", style: { marginTop: 8 } }, items.map((item) => h("div", {
                key: item.key,
                "data-probe": "editor-option",
                onClick: item.onClick,
                style: {
                  display: "flex",
                  gap: 8,
                  alignItems: "baseline",
                  padding: "6px 8px",
                  marginBottom: 4,
                  borderRadius: S.radiusSm,
                  cursor: "pointer",
                  border: S.borderWidth + " solid " + (item.active ? S.accent : S.line2),
                  background: item.active ? S.keepSoft : "transparent"
                }
              }, [
                h("span", { key: "dot", style: { display: "inline-flex", color: item.active ? S.accent : S.muted, flex: "0 0 auto" } }, item.active ? h("svg", { width: 12, height: 12, viewBox: "0 0 12 12" }, h("circle", { cx: 6, cy: 6, r: 4, fill: "currentColor" })) : h("svg", { width: 12, height: 12, viewBox: "0 0 12 12", fill: "none", stroke: "currentColor", strokeWidth: 1.4 }, h("circle", { cx: 6, cy: 6, r: 4 }))),
                h("span", { key: "l", style: { color: S.text, flex: "0 0 auto", fontWeight: item.active ? S.weightMedium : S.weightRegular } }, item.label),
                h("span", { key: "d", style: { ...S.hint, wordBreak: "break-all" } }, item.detail)
              ])));
            })(),
            h("div", { key: "custom", style: { ...S.actions, marginTop: 8 } }, [
              h("span", { key: "l1", style: { ...S.hint, flex: "0 0 auto" } }, "\u81EA\u5B9A\u4E49"),
              h(Field, { key: "i1", style: { flex: "1 1 260px" }, placeholder: "\u7F16\u8F91\u5668 exe \u7684\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u7559\u7A7A = \u7CFB\u7EDF\u9ED8\u8BA4\uFF09", value: editorPath, onChange: (event) => setEditorPath(event.target.value) })
            ]),
            h("div", { key: "a", style: S.actions }, [
              h("span", { key: "l2", style: { ...S.hint, flex: "0 0 auto" } }, "\u53C2\u6570"),
              h(Field, { key: "i2", style: { flex: "1 1 260px" }, placeholder: "{file}", value: editorArgs, onChange: (event) => setEditorArgs(event.target.value) })
            ]),
            editorMsg !== "" ? h("div", { key: "m", style: { ...S.hint, marginTop: 6 } }, editorMsg) : null
          ]);
          const flowModal = h(FlowModal, {
            key: "flow",
            S,
            open: flow.flowOpen !== "",
            task: flow.flowTask,
            onClose: flow.closeFlow,
            onJump: flow.jumpToStage
          });
          const guardedBody = h(Boundary, { key: "body-wrap", where: "panel-body", S }, body);
          const guardedFlow = h(Boundary, { key: "flow-wrap", where: "flow-modal", S }, flowModal);
          return h("div", { "data-ls-root": "", style: S.root }, [head, bar, newBar, meta, errorBar, guardedBody, picker, newTaskModal, envModal, editorModal, guardedFlow]);
        }
        return Panel;
      }

      // client/src/app.js
      function createPluginBody() {
        const VARIANT2 = typeof define_VARIANT_default === "object" && define_VARIANT_default !== null ? define_VARIANT_default : { id: "stable", kind: "asset-studio", singletonKey: "__dsh_asset_studio__" };
        const TAB_ID = "@blackrock/asset-studio";
        const KIND = VARIANT2.kind;
        const CSS_TAG = "@blackrock/asset-studio/panel.css";
        const refreshBus2 = {
          emit: () => {
            try {
              window.dispatchEvent(new Event("dshas:refresh"));
            } catch (error) {
            }
          },
          on: (handler) => {
            window.addEventListener("dshas:refresh", handler);
            return () => window.removeEventListener("dshas:refresh", handler);
          }
        };
        mark("module-load", "lang=" + (EN ? "en" : "zh") + " " + VARIANT2.id);
        async function copyText(text) {
          try {
            if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              return true;
            }
          } catch (error) {
          }
          try {
            const area = document.createElement("textarea");
            area.value = text;
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.select();
            const ok = document.execCommand("copy");
            area.remove();
            return ok;
          } catch (error) {
            return false;
          }
        }
        function ensureStyle() {
          try {
            const existing = document.querySelector('style[data-dsh="' + CSS_TAG + '"]');
            const tag = existing || document.createElement("style");
            tag.setAttribute("data-dsh", CSS_TAG);
            tag.textContent = PANEL_CSS;
            if (!existing) document.head.appendChild(tag);
            if (!document.querySelector('style[data-dsh="' + CSS_TAG + '-anim"]')) {
              const anim = document.createElement("style");
              anim.setAttribute("data-dsh", CSS_TAG + "-anim");
              anim.textContent = "@keyframes dshas-spin{to{transform:rotate(360deg)}}";
              document.head.appendChild(anim);
            }
          } catch (error) {
            mark("css-fail", error);
          }
        }
        const api = {
          workspace: (session) => fetch(ROUTE + "?op=workspace&session=" + encodeURIComponent(session), { cache: "no-store" }).then((r) => r.json()),
          task: (session, taskId) => fetch(ROUTE + "?op=task&session=" + encodeURIComponent(session) + "&taskId=" + encodeURIComponent(taskId), { cache: "no-store" }).then((r) => r.json()),
          post: (op, payload) => fetch(ROUTE + "?op=" + op, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload)
          }).then((r) => r.json()),
          image: (abs, version) => ROUTE + "?op=image&path=" + encodeURIComponent(abs) + (version ? "&v=" + encodeURIComponent(version) : ""),
          osopen: (target, mode) => fetch(ROUTE + "?op=osopen", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ path: target, mode })
          }).then((r) => r.json()),
          editor: () => fetch(ROUTE + "?op=editor", { cache: "no-store" }).then((r) => r.json()),
          fileinfo: (session, abs) => fetch(ROUTE + "?op=fileinfo&session=" + encodeURIComponent(session) + "&path=" + encodeURIComponent(abs), { cache: "no-store" }).then((r) => r.json()),
          textfile: (abs) => fetch(ROUTE + "?op=textfile&path=" + encodeURIComponent(abs), { cache: "no-store" }).then((r) => r.json()),
          keep: (session, taskId, resultId, index, on) => fetch(ROUTE + "?op=keep", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ session, taskId, resultId, index, on })
          }).then((r) => r.json())
        };
        function useImageUrl(abs, version) {
          const [url, setUrl] = React.useState("");
          React.useEffect(() => {
            if (typeof abs !== "string" || abs === "") {
              setUrl("");
              return void 0;
            }
            let live = true;
            let created = "";
            void (async () => {
              try {
                const response = await fetch(api.image(abs, version), { cache: "no-store" });
                if (!response.ok) throw new Error("HTTP " + String(response.status));
                const blob = await response.blob();
                if (!live) return;
                created = URL.createObjectURL(blob);
                setUrl(created);
              } catch (error) {
                mark("image-fail", abs + " :: " + String(error && error.message));
                if (live) setUrl("");
              }
            })();
            return () => {
              live = false;
              if (created !== "") URL.revokeObjectURL(created);
            };
          }, [abs, version]);
          return url;
        }
        function Thumb(props) {
          const S = props.S;
          const fetched = useImageUrl(props.abs || "", props.version || "");
          const url = props.src ? props.src : fetched;
          const style = props.style || (props.big ? S.fileThumb : S.thumb);
          const zoomable = typeof props.onZoom === "function" && url !== "";
          const imgStyle = zoomable ? { ...style, cursor: "zoom-in" } : style;
          if (!url) return h("div", { style: { ...style, background: S.checkerSmall } });
          return h("img", {
            src: url,
            alt: props.alt || "",
            title: zoomable ? "\u70B9\u51FB\u67E5\u770B\u5927\u56FE" : void 0,
            style: imgStyle,
            onClick: zoomable ? () => props.onZoom(url, props.abs) : void 0
          });
        }
        function EyeIcon(props) {
          const open = props.open;
          const paths = open ? ["M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"] : ["M4 4l16 16", "M9.9 5.2A10.4 10.4 0 0 1 12 5c6.4 0 10 6 10 6a17 17 0 0 1-3.3 3.7", "M6.2 7.4A17 17 0 0 0 2 11s3.6 6 10 6a10 10 0 0 0 3.4-.6"];
          const children = paths.map((d, index) => h("path", { key: index, d }));
          return h("svg", {
            width: 15,
            height: 15,
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.7,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            "aria-hidden": "true"
          }, children);
        }
        const Boundary = typeof React.Component === "function" ? class BoundaryClass extends React.Component {
          constructor(props) {
            super(props);
            this.state = { error: null };
          }
          static getDerivedStateFromError(error) {
            return { error };
          }
          componentDidCatch(error, info2) {
            mark("render-crash", String(this.props.where || "") + " :: " + String(error && error.stack || error).slice(0, 400));
          }
          render() {
            if (this.state.error) {
              const S = this.props.S || getStyles();
              return h(
                "div",
                { style: { padding: 12, color: S.danger, fontFamily: S.fontCode, fontSize: S.fontSm, whiteSpace: "pre-wrap" } },
                "\u6E32\u67D3\u51FA\u9519\uFF08\u5DF2\u5199\u8FDB client.log\uFF09\uFF1A\n" + String(this.state.error && this.state.error.message || this.state.error)
              );
            }
            return this.props.children;
          }
        } : (props) => props.children;
        const ROW_TEXT_TIP_MIN = 80;
        function displayRowText(S, row) {
          const full = String(row.value === void 0 || row.value === null ? "" : row.value);
          const head = row.label ? row.label + " " : "";
          const text = head + full;
          const clamp = {
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            wordBreak: "break-all",
            lineHeight: S.lhBody,
            maxWidth: "100%"
          };
          const body = h("span", { style: clamp }, text);
          if (full.length < ROW_TEXT_TIP_MIN) return body;
          return h(Tip, { S, text }, h("span", { style: { display: "block", minWidth: 0, maxWidth: "100%", cursor: "help" } }, body));
        }
        function listCardStyle(S, expanded) {
          return {
            background: S.card,
            border: S.borderWidth + " solid " + (expanded ? S.line3 : S.line2),
            borderLeft: expanded ? S.railW + " solid " + S.keepAccent : S.borderWidth + " solid " + S.line2,
            borderRadius: S.radiusMd,
            padding: expanded ? "8px 10px 8px 7px" : "8px 10px",
            marginBottom: 6
          };
        }
        function stageRow(S, label, body, stageId) {
          return h("div", { key: label, style: S.row, "data-ls-stage": stageId || label }, [
            h("div", { key: "n", style: S.stageName }, label),
            h("div", { key: "b", style: S.stageBody }, body)
          ]);
        }
        const TaskDetail = createTaskDetail({ api, refreshBus: refreshBus2, Thumb, EyeIcon, copyText, displayRowText, listCardStyle, stageRow, dotColor });
        function dotColor(status, S) {
          if (status === "done") return S ? S.ok : "var(--dsw-alias-state-success-primary)";
          if (status === "needs-fix" || status === "blocked" || status === "expired") return S ? S.warn : "var(--dsw-alias-state-warn-primary)";
          if (status === "running") return S ? S.accent : "var(--dsw-alias-button-primary-fill)";
          if (status === "active") return S ? S.accent : "var(--dsw-alias-button-primary-fill)";
          return S ? S.muted : "currentColor";
        }
        const Panel = createPanel({ api, Thumb, Boundary, dotColor, TaskDetail });
        function PanelGlyph(props) {
          const size = props && props.size || 16;
          const paths = ["M12 3 21 8l-9 5-9-5 9-5Z", "m3 12 9 5 9-5", "m3 16 9 5 9-5"];
          return h("svg", {
            width: size,
            height: size,
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.6,
            strokeLinejoin: "round",
            "aria-hidden": "true"
          }, paths.map((d, index) => h("path", { key: index, d })));
        }
        function PaneBody(props) {
          const [logged] = React.useState(() => {
            const sid = props && props.sessionId ? String(props.sessionId) : "(no-session)";
            mark("pane-render", sid);
            return true;
          });
          return h(Panel, props);
        }
        const __internals = { Btn, Boundary, EnvModal, Field, FlowModal, flowDetailRows, flowNodes, Icon, Lightbox, Modal, Panel, PaneBody, ResourcePicker, ReviewView, EyeIcon, Select, TaskDetail, Thumb, ExportDirControl, ExportDirHistory, ExportHistoryPanel, StageSection, SpriteTaskView, SceneSettingsForm, InputAssetPicker, makeStyles, TOKENS };
        return {
          __internals,
          inject: ["slots", "sidebarRightTabs"],
          apply(ctx) {
            const KEY = VARIANT2.singletonKey;
            const scope = typeof globalThis === "undefined" ? {} : globalThis;
            const previous = scope[KEY];
            if (previous !== void 0 && previous.build === BUILD) {
              mark("skip-same-build", BUILD);
              return;
            }
            if (previous !== void 0 && typeof previous.dispose === "function") {
              try {
                previous.dispose();
                mark("dispose-previous", previous.build);
              } catch (error) {
                mark("dispose-failed", error);
              }
            }
            mark("apply-start", BUILD + " " + VARIANT2.id);
            ensureStyle();
            try {
              const cssTag = document.querySelector('style[data-dsh="' + CSS_TAG + '"]');
              const cssText = cssTag && cssTag.textContent || "";
              mark("css-check", cssTag === null ? "missing" : cssText.length + " " + (cssText.indexOf("outline:0!important") >= 0 ? "has-outline0" : "NO-outline0"));
            } catch (error) {
              mark("css-check-fail", error);
            }
            try {
              if (scope.__lsResWatch !== true) {
                scope.__lsResWatch = true;
                window.addEventListener("error", (event) => {
                  const target = event && event.target;
                  const url = target && (target.currentSrc || target.src || target.href || "");
                  if (typeof url === "string" && url !== "") {
                    mark("res-error", (target.tagName || "?") + " " + url.slice(0, 300));
                  }
                }, true);
              }
            } catch (error) {
              mark("res-watch-fail", error);
            }
            try {
              const nav = typeof ctx.get === "function" ? ctx.get("uiWorkspace") : void 0;
              if (nav && typeof nav.pickDirectory === "function") {
                setDirectoryPicker(() => nav.pickDirectory());
                mark("pickdir-ok", "native");
              } else {
                mark("pickdir-missing", typeof nav);
              }
              setSessionOpener((sessionId) => {
                const liveNav = typeof ctx.get === "function" ? ctx.get("uiWorkspace") : void 0;
                if (!liveNav || typeof liveNav.openSession !== "function") return false;
                liveNav.openSession(sessionId);
                return true;
              });
              mark("session-open-hook", "lazy-uiWorkspace");
            } catch (error) {
              mark("session-open-fail", error);
            }
            const disposers = [];
            const keep = (disposable) => {
              if (disposable) disposers.push(disposable);
            };
            try {
              keep(ctx.sidebarRightTabs.register({
                id: TAB_ID,
                kind: KIND,
                priority: "extension",
                title: () => t("title"),
                guide: [{ id: KIND, title: () => t("title"), description: () => t("desc"), icon: PanelGlyph, order: 20 }]
              }));
              mark("tabs-ok", KIND);
            } catch (error) {
              mark("tabs-fail", error);
            }
            try {
              keep(ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: TAB_ID }, PaneBody)));
              mark("pane-ok", TAB_ID);
            } catch (error) {
              mark("pane-fail", error);
            }
            try {
              keep(ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: KIND }, PaneBody)));
              mark("pane-ok-kind", KIND);
            } catch (error) {
              mark("pane-fail-kind", error);
            }
            try {
              keep(ctx.slots.inject("sidebar.right.pane.tab.title", () => ctx.slots.register({
                name: "sidebar.right.pane.tab.title",
                key: TAB_ID
              }, () => h("span", null, t("title")))));
              mark("title-ok", TAB_ID);
            } catch (error) {
              mark("title-fail", error);
            }
            scope[KEY] = {
              build: BUILD,
              dispose: () => {
                for (const disposable of disposers) {
                  try {
                    if (typeof disposable.dispose === "function") disposable.dispose();
                    else if (typeof disposable === "function") disposable();
                  } catch (error) {
                  }
                }
              }
            };
            mark("apply-done", BUILD + " " + VARIANT2.id);
          },
          App: Panel
        };
      }

      // client/src/index.js
      function createFactory(react) {
        setReact(react);
        return createPluginBody();
      }
      return __toCommonJS(index_exports);
    })();
    return __LS_BUNDLE__.createFactory(React)
  },
})
