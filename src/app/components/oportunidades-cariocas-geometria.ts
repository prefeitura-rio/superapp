// Geometria dos grafismos do card "Cursos Gratuitos" a partir de 577px
// (handoff PREF-716, seção Responsividade).
//
// O Figma desenha o card com a personagem à direita em dois quadros só: o de
// 576px (card de 268px: nó 22434:66768, grupo 22434:66895) e o desktop (card de
// 428px: nó 22434:67038, grupo 22434:67216). Entre eles, cada medida varia
// linearmente com a largura do card, para a personagem e os quadrados nunca
// cobrirem o título e o subtítulo, que têm largura fixa. A largura do card é
// `(janela − 40px) / 2` até a janela de 896px e fica em 428px depois disso.

/** Card de 268px: quadro de 576px, `(576 − 2×16 − 8) / 2`. */
export const LARGURA_CARD_QUADRO_576 = 268
/** Card de 428px: quadro desktop, `(896 − 2×16 − 8) / 2`. */
export const LARGURA_CARD_DESKTOP = 428

/** O valor de uma medida (px) em cada um dos dois quadros do Figma. */
export interface MedidaPorQuadro {
  quadro576: number
  desktop: number
}

/** Medida (px) num card com a largura dada, linear entre os dois quadros. */
export function medidaNaLargura(
  medida: MedidaPorQuadro,
  larguraDoCard: number
): number {
  const progresso =
    (larguraDoCard - LARGURA_CARD_QUADRO_576) /
    (LARGURA_CARD_DESKTOP - LARGURA_CARD_QUADRO_576)
  return medida.quadro576 + (medida.desktop - medida.quadro576) * progresso
}

function arredondar(valor: number): number {
  return Math.round(valor * 10000) / 10000
}

/**
 * A mesma medida em CSS: `calc(<fixo>px + <inclinação>cqw)`, em que 1cqw é 1% da
 * largura do container (o grupo de grafismos, que tem a largura do card).
 */
export function medidaCss(medida: MedidaPorQuadro): string {
  const inclinacao =
    (medida.desktop - medida.quadro576) /
    (LARGURA_CARD_DESKTOP - LARGURA_CARD_QUADRO_576)
  const fixo = medida.desktop - inclinacao * LARGURA_CARD_DESKTOP
  const porLargura = arredondar(inclinacao * 100)
  if (porLargura === 0) return `${arredondar(fixo)}px`
  const sinal = porLargura < 0 ? '-' : '+'
  return `calc(${arredondar(fixo)}px ${sinal} ${Math.abs(porLargura)}cqw)`
}

// Grupo "Cursos" do quadro de 576px: caixa de 186px em (168, 36) do card, com o
// quadrado maior na caixa inteira e o menor a 31,08px de cada borda. O Figma
// mede os quadrados (girados em 45°) pela caixa que os contém; o CSS gira o
// quadrado de lado `caixa / √2` em torno do centro, que é o mesmo.
const GRUPO_576 = { x: 168, y: 36 }

function quadrado576(caixa: number, deslocamento: number) {
  const lado = caixa / Math.SQRT2
  const centroX = GRUPO_576.x + deslocamento + caixa / 2
  const centroY = GRUPO_576.y + deslocamento + caixa / 2
  return {
    lado,
    // `right` e `top` do quadrado antes de girar.
    right: LARGURA_CARD_QUADRO_576 - centroX - lado / 2,
    top: centroY - lado / 2,
  }
}

const QUADRADO_MAIOR_576 = quadrado576(186, 0)
const QUADRADO_MENOR_576 = quadrado576(123.83, 31.08)

// Personagem no quadro de 576px: 84,65×152,97px a (16,58; 5,21) do grupo.
const PERSONAGEM_576 = {
  largura: 84.65,
  altura: 152.97,
  right: LARGURA_CARD_QUADRO_576 - (GRUPO_576.x + 16.58 + 84.65),
  top: GRUPO_576.y + 5.21,
}

/**
 * Medidas (px) do grupo de grafismos do card "Cursos Gratuitos". Os valores
 * `desktop` são os que já estavam no componente, então o card de 428px (janela
 * de 896px em diante) não muda.
 */
export const GEOMETRIA_CURSOS = {
  quadradoMaior: {
    lado: { quadro576: QUADRADO_MAIOR_576.lado, desktop: 205.061 },
    right: { quadro576: QUADRADO_MAIOR_576.right, desktop: -20.56 },
    top: { quadro576: QUADRADO_MAIOR_576.top, desktop: 49.5 },
    raio: { quadro576: 14.733, desktop: 22.971 },
  },
  quadradoMenor: {
    lado: { quadro576: QUADRADO_MENOR_576.lado, desktop: 136.52 },
    right: { quadro576: QUADRADO_MENOR_576.right, desktop: 13.77 },
    top: { quadro576: QUADRADO_MENOR_576.top, desktop: 83.7 },
    raio: { quadro576: 14.733, desktop: 22.971 },
  },
  personagem: {
    largura: { quadro576: PERSONAGEM_576.largura, desktop: 132 },
    altura: { quadro576: PERSONAGEM_576.altura, desktop: 239 },
    right: { quadro576: PERSONAGEM_576.right, desktop: 69.15 },
    top: { quadro576: PERSONAGEM_576.top, desktop: 15.13 },
  },
} as const satisfies Record<string, Record<string, MedidaPorQuadro>>
