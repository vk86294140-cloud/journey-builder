import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// jsdom implements <dialog> but not the modal methods, so the component under
// test would throw on mount. Keep the shim minimal: toggle `open` the way a
// browser does and let everything else behave as ordinary DOM.
const dialog = globalThis.HTMLDialogElement?.prototype
if (dialog && typeof dialog.showModal !== 'function') {
  dialog.showModal = function showModal(this: HTMLDialogElement) { this.open = true }
  dialog.close = function close(this: HTMLDialogElement) { this.open = false }
}

afterEach(() => {
  cleanup()
  localStorage.clear()
})
