/**
 * 宿主目录选择器共享槽：app 装配时注入，ResourcePicker 等视图读取。
 * 没装到宿主能力时返回 null，调用方退回粘贴路径。
 */
let chooser = null

export function setDirectoryPicker(fn) {
  chooser = typeof fn === 'function' ? fn : null
}

export function getDirectoryPicker() {
  return chooser
}
