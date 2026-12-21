import { onActivated, onDeactivated, onUnmounted } from 'vue'
import { L } from './locales'
// One guard covers route changes, identity switches and browser reloads.
const pending = new Set<() => boolean>()
export const hasChanges = () => Array.from(pending).some((fn) => fn())
function unload(event: BeforeUnloadEvent) {
  if (hasChanges()) {
    event.preventDefault()
    event.returnValue = true
  }
}
export function confirmDiscard() {
  return !hasChanges() || window.confirm(L('放弃未保存的修改？', 'Discard unsaved changes?'))
}
export function useUnsaved(test: () => boolean) {
  onActivated(() => pending.add(test))
  onDeactivated(() => pending.delete(test))
  pending.add(test)
  window.addEventListener('beforeunload', unload)
  onUnmounted(() => {
    pending.delete(test)
    if (!pending.size) window.removeEventListener('beforeunload', unload)
  })
}
