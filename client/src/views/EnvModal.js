/**
 * 环境体检弹窗（从 app.js 抽出）：逐项结果 / 重新检测。
 */
import { React, h } from '../react.js'
import { Btn, Modal } from '../controls.js'

export function EnvModal(props) {

      const S = props.S
      const env = props.env || {}
      const checks = Array.isArray(env.checks) ? env.checks : []
      const levelText = env.level === 'ready' ? '环境就绪' : env.level === 'degraded' ? '环境待就绪' : env.level === 'missing' ? '环境缺失' : '未知'
      const colorOf = (level) => level === 'ok' ? S.ok : level === 'warn' ? S.warn : level === 'fail' ? S.danger : S.muted
      if (props.open !== true) return null
      return h(Modal, {
        S, open: true, size: 'detail', title: '环境体检',
        onClose: props.onClose,
        footer: [
          h(Btn, { key: 're', variant: 'primary', onClick: () => { if (props.onRefresh) props.onRefresh() } }, '重新检测'),
                ],
      }, [
        h('div', { key: 'sum', style: { ...S.hint, marginBottom: 8, color: env.level === 'ready' ? S.ok : env.level === 'degraded' ? S.warn : env.level === 'missing' ? S.danger : S.muted } },
          levelText + (env.summary && env.summary !== levelText ? ' · ' + env.summary : '') + (checks.length ? ' · ' + checks.length + ' 项' : '') + (Array.isArray(env.capabilities) ? ' · ' + env.capabilities.length + ' 个能力' : '')),
        h('div', { key: 'scroll', style: { maxHeight: 460, overflow: 'auto' } }, [
        // 能力矩阵：status 来自 doctor 按契约探测（ok / warn 待启动 / fail）
        Array.isArray(env.capabilities) && env.capabilities.length
          ? h('div', { key: 'caps', style: { marginBottom: 10 } }, [
            h('div', { key: 'h', style: { display: 'flex', alignItems: 'baseline', gap: 8, borderBottom: S.borderWidth + ' solid ' + S.line2, paddingBottom: 4, marginBottom: 2 } }, [
              h('span', { key: 't', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, '能力（要做什么）'),
              h('span', { key: 'c', style: { ...S.hint, color: env.capabilities.some((cap) => cap.status !== 'ok') ? S.warn : S.muted } },
                env.capabilities.filter((cap) => cap.status === 'ok').length + ' / ' + env.capabilities.length + ' 可用'),
            ]),
            ...env.capabilities.map((cap) => h('div', {
              key: 'cap-' + cap.id,
              style: { display: 'flex', gap: 8, alignItems: 'baseline', padding: '2px 0' },
            }, [
              h('span', { key: 'lv', style: { color: cap.status === 'ok' ? S.ok : cap.status === 'warn' ? S.warn : S.danger, flex: '0 0 auto' } }, cap.status === 'ok' ? '✓' : cap.status === 'warn' ? '!' : '✗'),
              h('span', { key: 'l', style: { color: S.text, flex: '0 0 auto', minWidth: 48 } }, cap.label || cap.id),
              h('span', { key: 'r', style: { ...S.hint, flex: '0 0 auto' } }, cap.route || (cap.status === 'unregistered' ? '未登记' : '')),
              h('span', { key: 'm', style: { ...S.hint, wordBreak: 'break-all' } }, cap.status === 'ok'
                ? (cap.needs || []).map((n) => n.id + (n.source === 'override' ? '（覆盖）' : '') + (n.status === 'skip' ? '（未声明）' : '')).join(' · ')
                : cap.status === 'warn' ? '待启动：' + (cap.pending || cap.missing || []).join('；') : '缺：' + (cap.missing || []).join('；')),
            ])),
          ])
          : null,
        // 按"是什么"分组：运行环境（能力跑起来要的） / 本机资源与工具
        (() => {
          const groups = [
            { key: 'runtime', title: '运行环境（缺了能力跑不了）', kinds: ['runtime', 'service', 'node', 'model'] },
            { key: 'host', title: '本机资源与工具', kinds: ['tool', 'storage'] },
          ]
          const declaration = checks.find((item) => item.kind === 'declaration')
          return h('div', null, [
            declaration ? h('div', { key: 'decl', style: { ...S.hint, marginTop: 8 } },
              '引擎声明：' + String(declaration.detail || '').split(' · ').slice(1).join(' · ') + (declaration.level === 'ok' ? '' : '（' + declaration.detail + '）')) : null,
            ...groups.map((group) => {
              const rows = checks.filter((item) => group.kinds.includes(item.kind))
              if (rows.length === 0) return null
              const failed = rows.filter((item) => item.level === 'fail').length
              const warned = rows.filter((item) => item.level === 'warn').length
              const bad = failed + warned
              return h('div', { key: 'grp-' + group.key, style: { marginTop: 10 } }, [
                h('div', { key: 'h', style: { display: 'flex', alignItems: 'baseline', gap: 8, borderBottom: S.borderWidth + ' solid ' + S.line2, paddingBottom: 4, marginBottom: 2 } }, [
                  h('span', { key: 't', style: { ...S.hint, color: S.text, fontWeight: S.weightMedium } }, group.title),
                  h('span', { key: 'c', style: { ...S.hint, color: failed ? S.danger : warned ? S.warn : S.muted } }, failed ? failed + ' 项异常' : warned ? warned + ' 项待启动' : '全部通过'),
                ]),
                ...rows.map((item, index) => h('div', {
                  key: 'ck-' + group.key + '-' + index,
                  style: { padding: '5px 0', borderTop: S.borderWidth + ' solid ' + S.line },
                }, [
                  h('div', { key: 'r', style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' } }, [
                    h('span', { key: 'lv', style: { color: colorOf(item.level), fontWeight: S.weightMedium, flex: '0 0 auto' } }, item.level === 'ok' ? '✓' : item.level === 'warn' ? '!' : '✗'),
                    h('span', { key: 't', style: { color: S.text, fontWeight: S.weightMedium, flex: '0 0 auto' } }, item.title || item.id),
                    item.requiredBy && item.requiredBy.length ? h('span', { key: 'rb', style: { ...S.badge, flex: '0 0 auto' } }, item.requiredBy.join('/') + ' 需要') : null,
                    h('span', { key: 'd', style: { ...S.hint, fontFamily: S.fontCode, fontSize: S.fontXs, wordBreak: 'break-all', flex: '1 1 200px' } }, item.detail || ''),
                  ].filter(Boolean)),
                  item.fix ? h('div', { key: 'f', style: { ...S.warnLine, marginTop: 2 } }, '怎么补：' + item.fix) : null,
                ].filter(Boolean))),
              ])
            }),
          ])
        })(),

        ]),
        h('div', { key: 'tip', style: { ...S.hint, marginTop: 8 } },
          '环境由智能体负责准备（assets_doctor → assets_setup / assets_comfy）；这里只显示体检结果。'),
      ])
    }
