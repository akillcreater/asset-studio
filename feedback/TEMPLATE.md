---
id: YYYYMMDD-HHMM-<slug>
created: YYYY-MM-DDTHH:MM:SS+08:00
reporter: agent | user
plugin: asset-studio
variant: stable | dev
version: x.y.z
session: <session id>
workspace: <工作区绝对路径>
severity: blocker | major | minor | cosmetic
area: panel | layers | export | deliver | git | tools | perf | other
status: open
---

# <一句话标题>

## 现象

<你看到什么；尽量用界面文字/任务 id/resultId，不要只写“坏了”>

## 复现步骤

1.
2.
3.

## 期望

<按文档/直觉应该发生什么>

## 实际

<实际发生了什么；报错原文、缺失文件、错误状态>

## 证据

- 任务：`t-xxx`
- 结果轮次：`sr-xxxx` / `inputId`
- 日志：`C:\Users\<user>\.dsh\.assets\client.log` 中 `source: stable` 的相关行
- 截图：`inbox/assets/<id>/xxx.png`
- 相关文件：`tasks/...`

## 影响范围

- [ ] 面板打不开 / 白屏
- [ ] 任务无法创建/加载
- [ ] 拆层结果异常
- [ ] 导出/交付错误
- [ ] git 状态/刷新异常
- [ ] 工具调用报错
- [ ] 其他：

## 临时绕行

<有没有可用替代路径；没有就写“无”>

## 处理记录（维护者填写，报告人不要改）

- 根因：
- 修复版本：
- 验证方式：
- 提交 / 标签：
- 状态变更：
