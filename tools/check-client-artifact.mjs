#!/usr/bin/env node
/**
 * 构建产物断言：改控件/样式后，必须能在 client.js 里看到"新实现真的被打包"。
 *
 * 背景：之前出现"改了控件、界面没变"，原因是调用点仍是旧实现；只查源码字符串会误判
 * （注释里同名也命中）。这里只读构建产物。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const bundlePath = path.join(root, 'client.js')

const REQUIRED = [
  ['控件 class：dshas-btn', 'dshas-btn--'],
  ['控件 class：dshas-seg__item', 'dshas-seg__item'],
  ['控件 class：dshas-modal__body', 'dshas-modal__body'],
  ['样式层声明', '@layer tokens, base, components, views, responsive, theme;'],
]
const FORBIDDEN = [
  ['旧的内联 CSS 注入', "tag.textContent = '[data-ls-root]"],
]

/** @param {string} text */
export function checkArtifact(text) {
  const errors = []
  for (const [label, needle] of REQUIRED) {
    if (!text.includes(needle)) errors.push('缺少 ' + label + '（' + needle + '）')
  }
  for (const [label, needle] of FORBIDDEN) {
    if (text.includes(needle)) errors.push('仍有 ' + label)
  }
  return errors
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!fs.existsSync(bundlePath)) {
    console.log('CLIENT ARTIFACT FAIL：client.js 不存在（先 node tools/client-build.mjs）')
    process.exit(1)
  }
  const text = fs.readFileSync(bundlePath, 'utf8')
  const errors = checkArtifact(text)
  if (errors.length > 0) {
    console.log('CLIENT ARTIFACT FAIL：' + errors[0])
    for (const line of errors.slice(1, 6)) console.log('  - ' + line)
    process.exit(1)
  }
  console.log('CLIENT ARTIFACT OK：' + REQUIRED.length + ' 项标记均在构建产物里')
}
