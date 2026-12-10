import { expect, test } from '@playwright/test'
import { applyE2ECookieConsent } from './fixtures/auth'

/**
 * Card "Cursos Gratuitos" da seção "Oportunidades Cariocas" da home, entre 577px
 * (o card de 268px do quadro de 576px do Figma) e o desktop (card de 428px):
 * a personagem e os quadrados decorativos não cobrem o título, o subtítulo nem
 * o botão. O axe-core não vê isso (os grafismos têm `pointer-events: none`), e
 * o contraste real atrás do texto caía para 1:1 nessa faixa (DEV-1169).
 *
 * A posição vem de `oportunidades-cariocas-geometria.ts`, medida em `cqw` (1% da
 * largura do card): só um navegador real a resolve, por isso este spec mede as
 * caixas renderizadas.
 */

const LARGURAS_DA_JANELA = [577, 600, 640, 700, 780, 896, 1024, 1366]

test.describe('Home: card "Cursos Gratuitos" a partir de 577px', () => {
  test.beforeEach(async ({ context }) => {
    await applyE2ECookieConsent(context)
  })

  for (const largura of LARGURAS_DA_JANELA) {
    test(`a personagem fica à direita do texto com a janela em ${largura}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 900 })
      await page.goto('/')

      const card = page.getByRole('link', { name: /Cursos Gratuitos/ }).first()
      await card.scrollIntoViewIfNeeded()
      await expect(card).toBeVisible()
      // Só a personagem do grupo que aparece nessa largura tem caixa.
      const personagem = card.locator('img:visible')
      await expect(personagem).toHaveCount(1)

      const cardBox = await card.boundingBox()
      const personagemBox = await personagem.boundingBox()
      if (!cardBox || !personagemBox) throw new Error('Card sem caixa na tela')
      const personagemEsquerda = personagemBox.x - cardBox.x

      // A caixa do texto, não a do elemento (que ocupa a largura do conteúdo),
      // com a DM Sans já carregada: a fonte reserva muda a largura do texto.
      await page.evaluate(() => document.fonts.ready)
      const textos = await card.evaluate(el =>
        Array.from(el.querySelectorAll('p, span')).map(texto => {
          const intervalo = document.createRange()
          intervalo.selectNodeContents(texto)
          return {
            texto: (texto.textContent ?? '').trim(),
            direita:
              intervalo.getBoundingClientRect().right -
              el.getBoundingClientRect().left,
          }
        })
      )

      expect(textos.map(t => t.texto)).toEqual([
        'Cursos Gratuitos',
        'Aulas presenciais e online',
        'Ver cursos',
      ])
      for (const { texto, direita } of textos) {
        expect(
          direita,
          `«${texto}» termina em ${direita.toFixed(1)}px e a personagem começa em ${personagemEsquerda.toFixed(1)}px (card de ${cardBox.width}px)`
        ).toBeLessThanOrEqual(personagemEsquerda)
      }
    })
  }
})
