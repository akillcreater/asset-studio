/**
 * 插件变体（单一源）：稳定版与开发版只差这一组标识。
 *
 * 使用方：
 *   - host: index.js 读 lib/variant.js（稳定版默认；dev 包生成时覆盖）
 *   - client: tools/client-build.mjs 按 --variant 注入 __VARIANT__
 *   - dev-package: 生成 .dev/package 时写 lib/variant.js
 */
export const VARIANTS = {
  stable: {
    id: 'stable',
    toolPrefix: '',
    route: '/api/asset-studio',
    table: 'asset-studio',
    kind: 'asset-studio',
    singletonKey: '__dsh_asset_studio__',
    dataDir: 'assets',
    titleZh: '资产工作台',
    titleEn: 'Asset studio',
  },
  dev: {
    id: 'dev',
    toolPrefix: 'dev_',
    route: '/api/asset-studio-dev',
    table: 'asset-studio-dev',
    kind: 'asset-studio-dev',
    singletonKey: '__dsh_asset_studio_dev__',
    dataDir: 'assets-dev',
    titleZh: '资产工作台-开发版',
    titleEn: 'Asset Studio (Dev)',
  },
}

export function variantOf(name) {
  return VARIANTS[name] || VARIANTS.stable
}
