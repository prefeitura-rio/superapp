const LETTER_SPACING = ['0em', '0.05em', '0.12em'] as const
// Nível 0 = sem preferência: a altura de linha fica com o CSS do app (Tailwind
// leading-*, componentes). Só os níveis 1 e 2 sobrescrevem.
const LINE_HEIGHT = [null, '1.65', '2.0'] as const

const PROP_LS = '--a11y-letter-spacing'
const PROP_LH = '--a11y-line-height'
// Classe no <html> que liga a regra `line-height … !important` de ui/styles.ts.
const LINE_HEIGHT_CLASS = 'a11y-line-height'

export const LetterSpacing = {
  applyLetterSpacing(level: 0 | 1 | 2): void {
    document.documentElement.style.setProperty(PROP_LS, LETTER_SPACING[level])
  },
  applyLineHeight(level: 0 | 1 | 2): void {
    const html = document.documentElement
    const value = LINE_HEIGHT[level]
    if (value === null) {
      html.style.removeProperty(PROP_LH)
      html.classList.remove(LINE_HEIGHT_CLASS)
      return
    }
    html.style.setProperty(PROP_LH, value)
    html.classList.add(LINE_HEIGHT_CLASS)
  },
  reset(): void {
    const html = document.documentElement
    html.style.removeProperty(PROP_LS)
    html.style.removeProperty(PROP_LH)
    html.classList.remove(LINE_HEIGHT_CLASS)
  },
}
