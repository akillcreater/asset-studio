# 在新机器上装 ComfyUI（给智能体的作业单）

> 目标：让智能体在 **full access** 下把 ComfyUI + GGUF 节点 + 三个模型装好、启动、采纳进配置，并用一次真实拆层验证。
> 人不参与具体步骤，只决定两件事：**装在哪**、**要不要下约 23 GB**。

## 0. 开工前：preflight（只读）

```bash
assetstudio_admin { action: "assets_comfy", params: { action: "preflight", installRoot: "D:\\comfyui" } }
```

输出：GPU 型号 / 驱动版本 / 显存、目标盘与工作区盘剩余空间、modelscope 与 github 是否可达、所需体积。

判定：

| 情况 | 处理 |
|---|---|
| `ok: false` 且 notes 提到磁盘不足 | 换盘或清理，别开始下载 |
| 没有 GPU / 驱动 | 仍可装（CPU 跑得很慢），但要告知用户 |
| 网络不可达 | 先解决代理，否则下载必失败 |

## 1. 装 ComfyUI（Portable 版，推荐）

Portable 自带 python 与 torch，**不需要单独装 CUDA**，也不受系统 python 影响。

```bash
# 下载（约 1.5 GB）
curl -L -o "$ROOT\\ComfyUI_portable.7z" <官方 release 链接>
# 解压（7z 或 Windows 自带 tar 均可）
tar -xf "$ROOT\\ComfyUI_portable.7z" -C "$ROOT"
```

装完检查：

```bash
$ROOT\\ComfyUI_windows_portable\\ComfyUI\\main.py         # ← 必须存在
$ROOT\\ComfyUI_windows_portable\\python_embeded\\python.exe
```

> 也可以 git clone 源码版，但那样要自己选 torch/CUDA 组合，**不建议智能体自动做**（容易和驱动不匹配）。

## 2. 装 ComfyUI-GGUF 节点

```bash
git clone https://github.com/city96/ComfyUI-GGUF "$COMFY\\custom_nodes\\ComfyUI-GGUF"
"$ROOT\\python_embeded\\python.exe" -m pip install -r "$COMFY\\custom_nodes\\ComfyUI-GGUF\\requirements.txt"
```

校验（装完要重启 ComfyUI 才看得到节点）：

```bash
curl "$URL/object_info" | grep -q UnetLoaderGGUF
```

## 3. 下三个模型（约 21 GB）

| 文件 | 放到 | 体积 |
|---|---|---|
| `qwen-image-layered-Q4_K_M.gguf` | `models/unet/` | 11.96 GB |
| `qwen_2.5_vl_7b_fp8_scaled.safetensors` | `models/text_encoders/HunyuanVideo_1.5_repackaged/` | 8.74 GB |
| `qwen_image_layered_vae.safetensors` | `models/vae/` | 0.24 GB |

模型源（与 `lib/ops/setup.js` 一致）：

- unet：`https://www.modelscope.cn/models/unsloth/Qwen-Image-Layered-GGUF/resolve/master/`
- vae：`https://www.modelscope.cn/models/Comfy-Org/Qwen-Image-Layered_ComfyUI/resolve/master/split_files/vae/`
- clip：`https://www.modelscope.cn/models/Comfy-Org/HunyuanVideo_1.5_repackaged/resolve/master/split_files/text_encoders/`

用插件自带的断点续传下载器（比 curl 稳）：

```bash
python engines/qwen-comfyui/dl.py --url <直链> --out "$COMFY\\models\\unet\\qwen-image-layered-Q4_K_M.gguf" --threads 6 --chunk-mb 32
```

> 模型名与目录**必须与引擎声明一致**；换名字/换模型时改配置 `modelUnet / modelClip / modelVae`（4.17.0 起），不要改脚本。

## 4. 让插件知道安装位置（路径都是变量）

```bash
assetstudio_admin { action: "assets_comfy", params: { action: "adopt", url: "http://127.0.0.1:8188", dir: "<COMFY_DIR>" } }
```

或在本机通过环境变量提供（不要提交到仓库）：

```powershell
$env:ASSET_STUDIO_COMFY_DIR = '<COMFY_DIR>'                   # 含 main.py 的目录
$env:ASSET_STUDIO_COMFY_PYTHON = '<COMFY_PYTHON>'             # 可选；缺省从 portable python_embeded 推导
$env:ASSET_STUDIO_COMFY_START_ARGS = '["--lowvram"]'          # 可选；默认低显存启动
```

## 5. 静默启动并等待就绪

```bash
# 按配置静默拉起（windowsHide，日志 <dataDir>/logs/comfyui-lifecycle.log），轮询 /system_stats
assetstudio_admin { action: "assets_comfy", params: { action: "ensure" } }
```

停止（只停本插件拉起的进程；`/queue` 非空默认拒绝，`force:true` 才跳过）：

```bash
assetstudio_admin { action: "assets_comfy", params: { action: "stop" } }
```

`task_run` / `task_capability` 遇到声明了 ComfyUI service 的能力时会自动 `ensure` 并在最后一个 lease 结束后（grace 15s）回收；不想自动管理时设 `ASSET_STUDIO_COMFY_AUTO_START=0`。手动 `ensure` 的服务不会自动停止，需要显式 `stop`。

## 6. 复核（必须做）

```bash
assetstudio_admin { action: "assets_doctor" }
```

期望：

```
✓ ComfyUI 服务   http://127.0.0.1:8188 · v0.x · cuda:0 NVIDIA ...
✓ 工作流节点     UnetLoaderGGUF 就绪
✓ 模型文件       unet:… · clip:… · vae:…
能力可用性       拆层 / 合并 / 导出 / 裁剪 / 补底 全 ✓
```

## 7. 真跑一次（最终验收）

```bash
task_create { title: "安装自检", referenceImage: "<任意 512+ 的 png>" }
task_run    { taskId: "t-001", max_side: 768, steps: 12, layers: 4 }
```

出 4 层即安装成功。失败见下节。

## 常见失败与判定

| 症状 | 原因 | 处理 |
|---|---|---|
| `/object_info` 没有 `UnetLoaderGGUF` | 节点没装或没重启 | 重装节点 → 重启 ComfyUI |
| `node validation failed` 里提到 unet_name/clip_name/vae_name | 模型没放对位置或名字不符 | 对照第 3 节目录与文件名 |
| 启动即退出 | torch 与驱动不匹配（源码版常见） | 改用 Portable 版 |
| 下载中断 | 断点续传 | 重跑 `dl.py` 会自动续 |
| 显存不足（<12 GB 跑 1024） | 降 `max_side` 到 768 或 512 | — |

## 不要做的事

- 不要把模型塞进插件目录（应放在 ComfyUI 的 `models/`）
- 不要静默下载 20 GB：`preflight` 报告要给用户看，且需授权
- 不要改 `qwen_layers.py` 里的模型常量来适配新机器；用配置

> 相关：`assetstudio_admin({action:"assets_comfy",params:{action:"preflight"}})`（探测）、`...{action:"assets_comfy",params:{action:"adopt"}}`（采纳）、`...{action:"assets_doctor"}`（复核）。

## 附：Python 不存在时怎么装（给智能体的四条路）

优先级从高到低，装完把路径写进**工作区** `.assetstudio/local.json` 的 `python`（这样只影响这个项目）：

```json
{ "python": "<解释器绝对路径>" }
```

| 路线 | 命令 | 适用 |
|---|---|---|
| **① 复用 ComfyUI 自带**（推荐） | 无（`<ComfyUI>/python_embeded/python.exe` 已存在） | 已经装了 ComfyUI，最省事；`python -m pip install Pillow` 补依赖 |
| ② winget | `winget install -e --id Python.Python.3.12` | 没有 ComfyUI 的纯 Python 需求 |
| ③ uv（免管理员、快） | `powershell -c "irm https://astral.sh/uv/install.ps1 \| iex"` 然后 `uv python install 3.12` | 想隔离版本、多项目并存 |
| ④ pyenv-win | `git clone https://github.com/pyenv-win/pyenv-win` 装 shim | 已有 pyenv 习惯 |

注意：

- **版本下限 3.9**（脚本用了 `importlib`/`pathlib` 的新行为）；低于它体检会直接判失败。
- `python` 若是 `.bat` shim（pyenv），插件会用 shell 探测并解析出真实 `python.exe`，不需要改任何配置。
- 装完先跑 `assetstudio_admin({action:"assets_doctor"})`：`Python + Pillow` 一项会显示**版本、真实路径、来源**（workspace / config / env / PATH / comfy-embedded / pyenv / uv）。
- 想切回全局解释器：把 `local.json` 里的 `python` 置空即可。
