/**
 * 任务 UI 状态 hook：选择、折叠、对比、筛选、偏好等纯前端状态。
 *
 * 不依赖 api、不轮询、不负责数据；TaskDetail 只负责把结果分发给视图。
 */
import { React } from '../react.js'

export function useTaskUi() {
  const [openSections, setOpenSections] = React.useState({})
  const [capsOpen, setCapsOpen] = React.useState(false)
  const [openLayerId, setOpenLayerId] = React.useState('__none__')
  const [openExportId, setOpenExportId] = React.useState('__none__')
  const [compareMode, setCompareMode] = React.useState('')
  const [compareWide, setCompareWide] = React.useState(true)
  const compareRef = React.useRef(null)
  const [stackSelect, setStackSelect] = React.useState(false)
  const [stackFilter, setStackFilter] = React.useState('all')
  const [stackPicked, setStackPicked] = React.useState([])
  const [hiddenKeys, setHiddenKeys] = React.useState([])
  const [formatPng, setFormatPng] = React.useState(true)
  const [formatAtlas, setFormatAtlas] = React.useState(true)
  const [importCenter, setImportCenter] = React.useState(false)
  const [copyMsg, setCopyMsg] = React.useState({ stage: '', text: '' })
  const [refMsg, setRefMsg] = React.useState('')

  React.useEffect(() => {
    const node = compareRef.current
    if (!node || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver((entries) => {
      const width = entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0
      setCompareWide(width >= 720)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [compareMode])

  return {
    openSections, setOpenSections,
    capsOpen, setCapsOpen,
    openLayerId, setOpenLayerId,
    openExportId, setOpenExportId,
    compareMode, setCompareMode,
    compareWide, compareRef,
    stackSelect, setStackSelect,
    stackFilter, setStackFilter,
    stackPicked, setStackPicked,
    hiddenKeys, setHiddenKeys,
    formatPng, setFormatPng,
    formatAtlas, setFormatAtlas,
    importCenter, setImportCenter,
    copyMsg, setCopyMsg,
    refMsg, setRefMsg,
  }
}
