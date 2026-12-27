/**
 * 交付 → 导出到目录（files 模式）。
 * ExportDirControl：动作按钮 + 弹窗（放主操作栏，与交付按钮同组）；
 * ExportDirHistory：父目录新建子目录导出后的历史（动作下面）。
 * 同 workspace 复用图层的目录记忆。
 */
import { React, h } from '../react.js'
import { Btn, Field, Modal, fmtTime } from '../controls.js'

export const NEED = ['api']

function dirStoreKey(workspaceDir) {
  return 'asset-studio:publish-dir:' + String(workspaceDir || '').toLowerCase()
}

function readSavedDir(workspaceDir) {
  try { return localStorage.getItem(dirStoreKey(workspaceDir)) || '' } catch (error) { return '' }
}

function saveDir(workspaceDir, dir) {
  try { localStorage.setItem(dirStoreKey(workspaceDir), dir) } catch (error) { /* 忽略 */ }
}

function folderBasename(dir) {
  return String(dir || '').split(/[\\/]/).filter(Boolean).pop() || String(dir || '')
}

export function ExportDirControl(props) {
  const S = props.S
  const api = props.api
  const session = props.session
  const taskId = props.taskId
  const workspaceDir = props.workspaceDir || ''
  const exportId = String(props.exportId || '')
  const canExport = props.exportCurrent === true && exportId !== ''
  const [open, setOpen] = React.useState(false)
  const [parentDir, setParentDir] = React.useState('')
  const [folderName, setFolderName] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const [tone, setTone] = React.useState('info')
  const [result, setResult] = React.useState(null)
  const defaultName = taskId + '-' + (exportId || 'latest')

  const openDialog = () => {
    setParentDir(readSavedDir(workspaceDir))
    setFolderName(defaultName)
    setMessage('')
    setTone('info')
    setResult(null)
    setOpen(true)
  }

  const openFolder = (dir) => { void api.post('osopen', { path: dir, mode: 'folder' }) }

  const submit = async () => {
    if (parentDir.trim() === '') { setTone('danger'); setMessage('先填父目录'); return }
    setBusy(true); setMessage(''); setTone('info'); setResult(null)
    try {
      const body = await api.post('exportdir', {
        session, taskId, parentDir: parentDir.trim(), name: folderName.trim(), exportId,
      })
      if (body && body.error) throw new Error(body.error)
      saveDir(workspaceDir, parentDir.trim())
      setTone('ok')
      setResult(body)
      setMessage('已导出到目录：' + body.dir + '（' + body.fileCount + ' 个文件）')
      if (props.onDone) await props.onDone()
    } catch (failure) {
      setTone('danger')
      setMessage(String((failure && failure.message) || failure))
    } finally { setBusy(false) }
  }

  return [
    h(Btn, {
      key: 'open', tone: 'quiet', size: 'sm', disabled: !canExport || busy, 'data-probe': 'exportdir-open',
      title: canExport ? '把这次导出按原文件散写到一个新建子目录（不打包 zip）' : '先确认并导出当前版本，才能导出到目录',
      onClick: openDialog,
    }, '导出到目录…'),
    h(Modal, {
      key: 'dialog', S, open, size: 'standard', title: '导出到目录',
      onClose: () => { if (!busy) setOpen(false) },
      footer: [
        h('span', { key: 's', style: { ...S.type.hint, flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: tone === 'danger' ? S.danger : tone === 'ok' ? S.ok : S.muted } }, message || '会在父目录下新建子文件夹，文件按原相对路径写入'),
        h(Btn, { key: 'ok', tone: 'primary', size: 'md', disabled: busy || parentDir.trim() === '', 'data-probe': 'exportdir-submit', onClick: () => { void submit() } }, busy ? '导出中…' : '导出'),
      ],
    }, [
      h('div', { key: 'form', style: { display: 'flex', flexDirection: 'column', gap: 6 } }, [
        h('span', { key: 'l', style: S.type.hint }, '父目录（绝对路径，会记住上次填写）'),
        h(Field, { key: 'f', value: parentDir, placeholder: '目标父目录的绝对路径', onChange: (event) => setParentDir(event.target.value) }),
        h('span', { key: 'l2', style: S.type.hint }, '新建子文件夹名（默认任务-导出号；同名会自动加 -2）'),
        h(Field, { key: 'f2', value: folderName, placeholder: defaultName, onChange: (event) => setFolderName(event.target.value) }),
        h('span', { key: 'h', style: S.type.hint }, '写入 ' + exportId + ' 的全部导出文件 + deliver.json 回执；同名目录存在时自动追加序号，不覆盖已有文件。'),
      ]),
      result
        ? h('div', { key: 'result', style: { ...S.type.hint, marginTop: 8, wordBreak: 'break-all' } }, [
          h('div', { key: 'p' }, '目录：' + result.dir),
          h('div', { key: 'h' }, '文件：' + result.fileCount + ' 个 · ' + Math.round(Number(result.bytes || 0) / 1024) + ' KB · 含 deliver.json 回执'),
          h('div', { key: 'a', style: S.actions }, [
            h(Btn, { key: 'o', tone: 'quiet', size: 'sm', onClick: () => openFolder(result.dir) }, '打开文件夹'),
          ]),
        ])
        : null,
    ]),
  ]
}

export function ExportDirHistory(props) {
  const S = props.S
  const api = props.api
  const records = Array.isArray(props.records) ? props.records : []
  if (records.length === 0) return null
  const openFolder = (dir) => { void api.post('osopen', { path: dir, mode: 'folder' }) }
  return h('div', { key: 'export-dir-history', 'data-probe': 'export-dir-history', style: { display: 'flex', flexDirection: 'column', gap: 4 } }, [
    h('div', { key: 'title', style: { ...S.type.hint, color: S.text, fontWeight: S.weightMedium } }, '导出到目录历史（' + records.length + '）'),
    ...records.slice().reverse().map((item) => h('div', {
      key: item.id || item.dir,
      style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: S.fontXs, borderTop: S.borderWidth + ' solid ' + S.line, paddingTop: 3 },
    }, [
      h('span', { key: 'id', style: { fontFamily: S.fontCode, color: S.muted } }, String(item.id || '')),
      h('span', { key: 'dir', title: item.dir, style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, folderBasename(item.dir)),
      h('span', { key: 'n', style: S.type.hint }, String(item.fileCount == null ? '?' : item.fileCount) + ' 个文件'),
      h('span', { key: 't', style: S.type.hint }, fmtTime(item.at)),
      h(Btn, { key: 'open', tone: 'quiet', size: 'sm', onClick: () => openFolder(item.dir) }, '文件夹'),
    ])),
  ])
}
