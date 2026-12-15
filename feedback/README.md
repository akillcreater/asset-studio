# asset-studio 异常反馈

稳定版或开发版在真实会话里出现异常时，**把报告写到这里**，不要直接改插件包或工作区数据。

```
feedback/
  README.md      本文件：用途、格式、维护规约
  TEMPLATE.md    复制它来写报告
  inbox/         新报告（未处理）
  archive/       已关闭（verified / wontfix / duplicate）
  inbox/assets/  截图、日志片段等附件（按报告 id 建子目录）
```

## 谁写

- 任何使用 asset-studio 的会话/智能体
- 人也可以手写
- 一个文件 = 一个问题；不要把多个问题塞进一份报告

## 命名

```
YYYYMMDD-HHMM-<短横线小写 slug>.md
例：20261213-2030-layer-export-missing-file.md
```

附件目录同名：

```
inbox/assets/20261213-2030-layer-export-missing-file/
```

## 必填信息

复制 `TEMPLATE.md`，至少写清：

- `plugin` / `variant`（stable / dev）/ `version`
- 会话 id 与工作区路径
- 严重级别与影响面
- 现象、复现步骤、期望、实际
- 证据（日志、截图、任务 id、resultId）
- 是否可绕过

## 维护规约

1. **不直接改稳定包**：报告只记录问题；修复走开发版，验证后发布。
2. **不删除报告**：关闭时移到 `archive/`，保留原文件名。
3. **状态只由维护者改**：
   - `open` → `triaged` → `fixed` → `verified`
   - 或 `wontfix` / `duplicate`
4. 维护者在「处理记录」里写：根因、修复版本、验证方式、提交/标签。
5. `verified` 必须附验证证据：版本号 + `client.log` 中对应 `source` 的记录或复现步骤结果。
6. 重复报告：新报告标注 `duplicate` 并指向原报告，不删内容。
7. 附件只放必要片段；不要放密钥、token、完整客户数据。
8. 关闭后不修改报告正文；补充信息追加到「处理记录」。

## 给其他会话的最短指令

```
把这次 asset-studio 异常按
D:\item\dsh-plugins\layer-studio\feedback\TEMPLATE.md
写进 feedback\inbox\YYYYMMDD-HHMM-<slug>.md
```

## 快速筛选

```powershell
# 未处理
Get-ChildItem feedback\inbox -Filter *.md

# 稳定版报告
Select-String -Path feedback\inbox\*.md -Pattern '^variant:\s*stable'

# 按严重级别
Select-String -Path feedback\inbox\*.md -Pattern '^severity:\s*(blocker|major)'
```
