# 5.0 迁移说明（layer-studio → asset-studio）

5.0 是一次**改名 + 重命名接口**的破坏性版本。代码与数据都做了自动迁移，但装包标识变了。

## 1. 改了什么

| 位置 | 4.x | 5.0 |
|---|---|---|
| npm 包名 | `@local/layer-studio` | `@blackrock/asset-studio` |
| 面板路由 | `/api/layer-studio` | `/api/asset-studio` |
| 工具（4 个） | `layers_doctor` `layers_comfy` `layers_setup` `layers_capability` | `assets_doctor` `assets_comfy` `assets_setup` `assets_capability` |
| 其余工具 | `workspace_*` / `task_*` | **不变** |
| 数据目录 | `~/.dsh/.layers`（`LAYER_STUDIO_DIR`） | `~/.dsh/.assets`（`ASSET_STUDIO_DIR`） |
| 工作区元数据 | `.layerstudio/` | `.assetstudio/` |
| 客户端本地键 / CSS 前缀 | `dshls.*` / `dshls-` | `dshas.*` / `dshas-` |
| 面板显示名 | 资产工作台 | 资产工作台（不变） |

## 2. 自动迁移（不需要手工操作）

- **数据目录**：启动时如果 `<dsh>/.assets` 不存在、`<dsh>/.layers` 存在 → **复制**过去（旧目录保留做备份）。
  也接受旧的 `LAYER_STUDIO_DIR` 环境变量（会继续用旧目录，但建议改成新变量）。
- **工作区元数据**：读清单时如果 `.assetstudio/` 不存在、`.layerstudio/` 存在 → 目录**整体改名**过去；
  改名失败（跨设备等）则复制；都失败时继续用旧目录读（写会落到新目录）。
- **schema 仍是 9**：只换了目录名，清单结构没变，不需要数据迁移。

迁移是幂等的：重复启动不会重复复制/改名。

## 3. 装包也要换名

```powershell
# 卸掉旧包（旧名）
plugin_manager remove_bundle @local/layer-studio

# 装新包（新名）
plugin_manager install_bundle @blackrock/asset-studio
```

装完**关掉旧页签重开**：页签按包名恢复，旧 `@local/layer-studio` 页签不会自动变成新面板。

## 4. 回滚

- 卸掉新包、装回 4.37.1 即可；旧数据目录 `.layers` 与旧工作区 `.layerstudio` 都**没有删除**
- 如果工作区已被迁移成 `.assetstudio`，4.x 读不到 → 需要把目录改回 `.layerstudio`
  （或直接继续用 5.0，数据本身没变）

## 5. 为什么不保留旧工具别名

5.0 是开源前的整理版本，保留别名会让“两套名字”长期并存、文档与提示词各写一套。
需要兼容旧调用的下个版本可以再加回别名，但默认只保留一套。
