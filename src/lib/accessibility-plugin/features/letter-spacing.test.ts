import { afterEach, describe, expect, it } from 'vitest'
import { CSS } from '../ui/styles'
import { LetterSpacing } from './letter-spacing'

const PROP_LH = '--a11y-line-height'
const LINE_HEIGHT_CLASS = 'a11y-line-height'

function html(): HTMLElement {
  return document.documentElement
}

describe('LetterSpacing — altura de linha', () => {
  afterEach(() => {
    LetterSpacing.reset()
  })

  it('sem preferência (nível 0) não grava a variável nem a classe no <html>', () => {
    LetterSpacing.applyLineHeight(0)

    expect(html().style.getPropertyValue(PROP_LH)).toBe('')
    expect(html().classList.contains(LINE_HEIGHT_CLASS)).toBe(false)
  })

  it.each([
    [1, '1.65'],
    [2, '2.0'],
  ] as const)('nível %i grava %s e liga a classe no <html>', (level, value) => {
    LetterSpacing.applyLineHeight(level)

    expect(html().style.getPropertyValue(PROP_LH)).toBe(value)
    expect(html().classList.contains(LINE_HEIGHT_CLASS)).toBe(true)
  })

  it('voltar ao nível 0 remove a variável e a classe', () => {
    LetterSpacing.applyLineHeight(2)
    LetterSpacing.applyLineHeight(0)

    expect(html().style.getPropertyValue(PROP_LH)).toBe('')
    expect(html().classList.contains(LINE_HEIGHT_CLASS)).toBe(false)
  })

  it('reset remove a variável e a classe', () => {
    LetterSpacing.applyLineHeight(1)
    LetterSpacing.reset()

    expect(html().style.getPropertyValue(PROP_LH)).toBe('')
    expect(html().classList.contains(LINE_HEIGHT_CLASS)).toBe(false)
  })
})

describe('CSS do plugin — line-height !important', () => {
  // Toda regra que força line-height com !important precisa depender da classe
  // a11y-line-height; sem ela, os leading-* do app (Tailwind) valem.
  const forcedRules = [...CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
    ([, , body]) => /line-height:[^;]*!important/.test(body)
  )

  it('existe a regra de altura de linha forçada', () => {
    expect(forcedRules.length).toBeGreaterThan(0)
  })

  it('só age com a classe a11y-line-height no <html>', () => {
    for (const [, selector] of forcedRules) {
      for (const part of selector.split(',')) {
        expect(part.trim()).toMatch(/^html\.a11y-line-height\b/)
      }
    }
  })
})
