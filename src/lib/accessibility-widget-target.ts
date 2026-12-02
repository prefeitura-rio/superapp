/**
 * Hosts que o VLibras e o plugin de recursos assistivos anexam direto no
 * `body`. Um pointerdown neles é "fora" de um diálogo e o fecharia.
 */
export const ACCESSIBILITY_WIDGET_ROOT_IDS = [
  'a11y-btn-wrapper',
  'a11y-panel',
  'a11y-vlibras-wrapper',
  'vlibras-access-wrapper',
  // Player do avatar: o widget cria este host no body ao abrir, fora do botão.
  'vlibras-app-root',
  'a11y-tts-widget',
  'a11y-mobile-overlay',
] as const

function hostOf(element: Element): Element {
  const root = element.getRootNode()
  return root instanceof ShadowRoot ? root.host : element
}

export function isAccessibilityWidgetTarget(
  target: EventTarget | null
): boolean {
  if (!(target instanceof Element)) return false
  const host = hostOf(target)
  return ACCESSIBILITY_WIDGET_ROOT_IDS.some(
    id => host.id === id || Boolean(host.closest(`#${id}`))
  )
}
