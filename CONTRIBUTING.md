# Contributing

欢迎提 issue / PR。这个仓库是 **Asset Studio**（DSH 插件）的公开源代码、用户文档与示例。

## 环境

- Node.js 22+（pnpm 11 需要 ≥22.13）
- pnpm 11
- Python 3.12 + Pillow + numpy（scene 渲染 / review）
- FFmpeg / ffprobe（scene 导出、音频/视频探针）
- ComfyUI 可选：只影响拆层/生成能力，不影响代码门禁与纯代码单测

```powershell
pnpm install
node tools/client-build.mjs
node tools/gates.mjs        # 21 道完整门禁（本机需 Python/Pillow、ffmpeg）
node tools/ci-gate.mjs      # 11 道纯代码门禁（GitHub Actions 同款）
```

`pnpm install` 依赖 `pnpm-workspace.yaml` 里对 `esbuild` postinstall 的 `allowBuilds` 许可。

## 改哪里

- 架构 / 文件归属：`docs/ARCHITECTURE.md`（`node tools/arch-query.mjs --file <path>` 可按文件查）
- 用户说明：`docs/DETAIL.md`、`docs/UI-SPEC.md`
- Scene code ops / motion / alpha 契约：`docs/SCENE_COOKBOOK.md`
- 工具清单：`docs/TOOLS.md`（改工具定义后跑 `node tools/tool-docs.mjs --write`）
- 智能体使用说明：`skills/asset-studio/`（按 deliverableKind 路由，不预加载全部）

## 约定

- 源码里不要提交本机绝对路径、个人工作区目录、密钥或本地配置；`tools/path-lint.mjs` 会检查代码文件
- 不要提交 `releases/`、`.dev/`、`.out/`、`tmp/`、`node_modules/` 或真实 feedback 收件箱
- 改 UI 后跑 `node tools/client-build.mjs`（`client.js` 是构建产物，需要一起提交）
- 新增行为带对应测试；单测通过 `node tools/unit-test.mjs`，它默认关闭真实 ComfyUI 自动启动
- 示例放 `examples/<name>/`，README 说明是否正式稿、是否静音、素材来源与许可

## Release

1. 确认 `main` 通过 `ci-gate` 和本机 `gates`
2. `node tools/bump.mjs <version>` 并更新 `CHANGELOG.md`
3. `node tools/client-build.mjs && node tools/gates.mjs`
4. 打 tag → push；`pnpm pack`，把 `blackrock-asset-studio-<version>.tgz` 附到 GitHub Release
5. 不在 git 树里提交 tarball

内部 PM、未清洗的设计草稿和维护者操作记录不放在本仓库。
