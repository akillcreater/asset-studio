/**
 * 任务操作函数：确认 / 导出 / 交付 / 保留 / 排序 / 审计等。
 * 状态与回调由 TaskDetail 容器注入；这里不做渲染，不直接依赖 app 闭包。
 */
export function createTaskActions(deps) {
  const { api, session, taskId, keeps, stackPicked, deliverExportId, formatPng, formatAtlas, setMessage, setError, setExporting, setKeeps, setImageTick, setStackPicked, setStackSelect, setChipDrag, setChipOver, chipOverRef, setAuditBusy, setAuditData, setRefMsg, refreshBus, load, mark, fill, t, onChanged, onMessage } = deps

      const runStage = async (stageId) => {
        try {
          const body = await api.post('stagerun', { session, taskId, stageId })
          if (body.error) throw new Error(body.error)
          mark('stage-run', stageId + ' ' + (body.blocked ? 'blocked' : 'ok'))
          setMessage(body.blocked
            ? (stageId + ' 未通过：' + (body.blockReason || '脚本判定未通过'))
            : (stageId + ' 通过（' + body.resultId + '）'))
          void load()
          if (onChanged) onChanged()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
      const submitConfirm = async () => {
        try {
          const body = await api.post('confirm', { session, taskId, note: '' })
          if (body.error) throw new Error(body.error)
          mark('confirm', body.decision.id)
          setMessage('已确认 ' + body.decision.id + '（' + body.decision.stack.length + ' 层），可以导出')
          void load()
          if (onChanged) onChanged()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
      const mergePicked = async () => {
        const order = keeps.map((item) => item.resultId + '#' + item.index)
        const keys = order.filter((key) => stackPicked.includes(key))
        const layers = keys.map((key) => {
          const [resultId, index] = key.split('#')
          return { resultId, index: Number(index) }
        })
        if (layers.length < 2) { setMessage('至少选两层'); return }
        try {
          const body = await api.post('merge', { session, taskId, layers })
          if (body.error) throw new Error(body.error)
          mark('merge', body.resultId)
          setMessage('已合并 → ' + body.resultId + '，去「历史轮次」里勾选')
          setStackPicked([])
          setStackSelect(false)
          void load()
          if (onChanged) onChanged()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
      const startChipDrag = (event, order) => {
        if (event.button !== 0) return
        event.preventDefault()
        const chips = Array.from(document.querySelectorAll('[data-chip]')).map((el) => ({ el, order: Number(el.getAttribute('data-chip')) }))
        setChipDrag(order)
        setChipOver(order)
        chipOverRef.current = order
        const onMove = (moveEvent) => {
          let over = chips.length
          for (let i = 0; i < chips.length; i += 1) {
            const rect = chips[i].el.getBoundingClientRect()
            if (moveEvent.clientX < rect.left + rect.width / 2) { over = i; break }
          }
          chipOverRef.current = over
          setChipOver(over)
        }
        const onUp = () => {
          window.removeEventListener('pointermove', onMove)
          window.removeEventListener('pointerup', onUp)
          const over = chipOverRef.current
          setChipDrag(-1)
          setChipOver(-1)
          chipOverRef.current = -1
          if (over < 0) return
          const target = over > order ? over - 1 : over
          if (target !== order) void moveKeep(order, target)
        }
        window.addEventListener('pointermove', onMove)
        window.addEventListener('pointerup', onUp)
      }
      const moveKeep = async (from, to) => {
        const keys = keeps.map((item) => item.resultId + '#' + item.index)
        if (to < 0 || to >= keys.length || from === to) return
        const [moved] = keys.splice(from, 1)
        keys.splice(to, 0, moved)
        try {
          const body = await api.post('reorder', { session, taskId, keys })
          if (body.error) throw new Error(body.error)
          setKeeps(body.keeps || [])
          mark('reorder', keys.join(' > '))
          if (typeof load === 'function') void load()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
      const toggleKeep = async (resultId, index, on) => {
        try {
          const body = await api.keep(session, taskId, resultId, index, on)
          if (body.error) throw new Error(body.error)
          setKeeps(Array.isArray(body.keeps) ? body.keeps : [])
          setImageTick((n) => n + 1)
          mark('keep', resultId + '#' + index + ' ' + (on ? 'on' : 'off'))
          refreshBus.emit()
        } catch (failure) { setMessage(String((failure && failure.message) || failure)) }
      }

  
    const submitDeliver = async () => {
        try {
          const body = await api.post('deliver', { session, taskId, note: '', exportId: deliverExportId })
          if (body.error) throw new Error(body.error)
          setMessage('已交付 ' + body.id + '（' + body.fileCount + ' 个文件）')
          mark('deliver-ok', body.id)
          await load()
          if (onChanged) onChanged()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
    const doExport = async () => {
        setExporting(true)
        setMessage('')
        try {
          const formats = formatPng && formatAtlas ? 'both' : formatPng ? 'png' : 'atlas'
          const body = await api.post('export', { session, taskId, formats })
          if (body.error) throw new Error(body.error)
          setMessage(fill(t('exported'), { count: body.fileCount }))
          mark('export-ok', taskId + ' ' + body.exportId)
          await load()
          if (onChanged) onChanged()
        } catch (failure) {
          mark('export-fail', failure)
          setError(String((failure && failure.message) || failure))
        } finally { setExporting(false) }
      }
        const postInput = async (action, inputId, extra) => {
        try {
          const body = await api.post('input', Object.assign({ session, taskId, action, inputId }, extra || {}))
          if (body && body.error) throw new Error(body.error)
          if (typeof onMessage === 'function') onMessage('输入池已更新')
          await load()
          if (onChanged) onChanged()
        } catch (failure) {
          if (typeof onMessage === 'function') onMessage(String((failure && failure.message) || failure))
        }
      }
      const commitKeepMeta = async (resultId, index, name) => {
        try {
          const body = await api.post('keepmeta', { session, taskId, resultId, index, name })
          if (body && body.error) throw new Error(body.error)
            setMessage(name ? '已命名为「' + name + '」' : '已清除命名')
          await load()
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        }
      }
      const runAudit = async () => {
        setAuditBusy(true)
        try {
          const body = await api.post('audit', { session, taskId })
          if (body && body.error) throw new Error(body.error)
          setAuditData(body)
        } catch (failure) {
          setMessage(String((failure && failure.message) || failure))
        } finally { setAuditBusy(false) }
      }
      const openWith = async (abs, mode) => {
        if (!abs) return
        try {
          const body = await api.post('osopen', { path: abs, mode })
          if (body.error) throw new Error(body.error)
          setRefMsg(mode === 'folder' ? '已在资源管理器中定位' : '已交给外部编辑器')
        } catch (failure) { setRefMsg(String((failure && failure.message) || failure)) }
      }

  return { runStage, submitConfirm, mergePicked, startChipDrag, moveKeep, toggleKeep, submitDeliver, doExport, postInput, commitKeepMeta, runAudit, openWith }
}
