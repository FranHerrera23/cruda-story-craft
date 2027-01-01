(() => {
  if (!document.body.matches('.cr-work,.cr-meet')) return
  const expand = 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5'
  const contract = 'M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5'
  let active = false
  const pane = () => document.querySelector('.cr-work #reading,.cr-meet #detail .cr-scroll')
  const label = () => active ? 'Salir de pantalla completa' : 'Pantalla completa'
  const title = () => active ? 'Salir de pantalla completa · Esc' : 'Leer en pantalla completa'

  function capturePosition() {
    const scroll = pane()
    if (!scroll) return () => {}
    const top = scroll.getBoundingClientRect().top
    const anchor = [...scroll.querySelectorAll('h1,h2,h3,p,li,figure,.prose,.outline,.callout,.panel')]
      .find(el => el.getBoundingClientRect().bottom > top + 8)
    if (!anchor) return () => {}
    let target = anchor
    const rect = anchor.getBoundingClientRect()
    // A text range also preserves the visible line inside long, unbroken notes.
    const x = rect.left + Math.min(12, rect.width / 2)
    const y = Math.max(top + 10, rect.top + 10)
    const caret = document.caretPositionFromPoint?.(x, y)
    const range = caret ? document.createRange() : document.caretRangeFromPoint?.(x, y)
    if (caret) range.setStart(caret.offsetNode, caret.offset)
    if (range && anchor.contains(range.startContainer) && range.startContainer.nodeType === Node.TEXT_NODE) {
      const node = range.startContainer, offset = Math.min(range.startOffset, Math.max(0, node.length - 1))
      range.setStart(node, offset)
      range.setEnd(node, Math.min(offset + 1, node.length))
      if (range.getBoundingClientRect().height) target = range
    }
    const offset = target.getBoundingClientRect().top - top
    return () => {
      if (scroll.isConnected && anchor.isConnected)
        scroll.scrollTop += target.getBoundingClientRect().top - scroll.getBoundingClientRect().top - offset
    }
  }
  function setMode(on, restorePosition = true) {
    if (on === active) return
    const restore = restorePosition ? capturePosition() : () => {}
    active = on
    document.body.classList.toggle('fullscreen-reading', active)
    const button = document.querySelector('[data-reading-toggle]')
    if (button) {
      button.setAttribute('aria-pressed', String(active))
      button.setAttribute('aria-label', label())
      button.title = title()
      button.querySelector('span').textContent = active ? 'Salir' : 'Pantalla completa'
      button.querySelector('path').setAttribute('d', active ? contract : expand)
    }
    restore()
  }
  window.CRReadingMode = {
    button: () => `<button type="button" data-reading-toggle aria-label="${label()}" aria-pressed="${active}" title="${title()}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="${active ? contract : expand}"/></svg><span class="fullscreen-label">${active ? 'Salir' : 'Pantalla completa'}</span></button>`,
    exit: () => setMode(false, false)
  }
  document.addEventListener('click', ev => {
    if (ev.target.closest('[data-reading-toggle]')) setMode(!active)
  })
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !active || document.querySelector('dialog[open]')) return
    ev.preventDefault()
    setMode(false)
    document.querySelector('[data-reading-toggle]')?.focus({preventScroll: true})
  })
})()
