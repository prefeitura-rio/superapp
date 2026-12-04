import {
  PASSO_TECLADO_MAPA_AMPLIADO,
  ZOOM_MAPA_AMPLIADO,
} from '@/constants/sapucai-como-chegar'

/** Tamanho em px (da área visível do mapa ou do mapa na escala 1×). */
export interface TamanhoMapa {
  largura: number
  altura: number
}

/**
 * O que a área visível mostra do mapa: a escala (1× a 5×) e o deslocamento,
 * em px, do canto superior esquerdo do mapa em relação ao da área.
 */
export interface VistaMapa {
  escala: number
  x: number
  y: number
}

/**
 * Tamanho do mapa na escala 1×: a largura da área visível (390px no celular,
 * 840px no desktop) e a altura na proporção da imagem.
 */
export function tamanhoBaseMapa(
  area: TamanhoMapa,
  imagem: TamanhoMapa
): TamanhoMapa {
  if (imagem.largura <= 0) return { largura: 0, altura: 0 }
  return {
    largura: area.largura,
    altura: (area.largura * imagem.altura) / imagem.largura,
  }
}

function limitarEixo(posicao: number, area: number, mapa: number): number {
  // O mapa nunca sai da área: maior que ela, a cobre; menor, fica dentro dela.
  const folga = area - mapa
  return Math.min(Math.max(posicao, Math.min(0, folga)), Math.max(0, folga))
}

/** Mantém o mapa dentro da área visível na escala da vista. */
export function limitarVista(
  vista: VistaMapa,
  area: TamanhoMapa,
  base: TamanhoMapa
): VistaMapa {
  return {
    escala: vista.escala,
    x: limitarEixo(vista.x, area.largura, base.largura * vista.escala),
    y: limitarEixo(vista.y, area.altura, base.altura * vista.escala),
  }
}

/** O enquadramento da rota: escala 1× e o mapa centrado na área. */
export function enquadramentoMapa(
  area: TamanhoMapa,
  base: TamanhoMapa
): VistaMapa {
  return {
    escala: ZOOM_MAPA_AMPLIADO.minimo,
    x: (area.largura - base.largura) / 2,
    y: (area.altura - base.altura) / 2,
  }
}

function limitarEscala(escala: number): number {
  return Math.min(
    Math.max(escala, ZOOM_MAPA_AMPLIADO.minimo),
    ZOOM_MAPA_AMPLIADO.maximo
  )
}

/**
 * Aproxima (`+1`, ×1,6) ou afasta (`-1`, ÷1,6) mantendo parado o ponto do mapa
 * que está no centro da área, sem passar de 5× nem de 1×.
 */
export function aplicarZoom(
  vista: VistaMapa,
  sentido: 1 | -1,
  area: TamanhoMapa,
  base: TamanhoMapa
): VistaMapa {
  const fator =
    sentido === 1 ? ZOOM_MAPA_AMPLIADO.passo : 1 / ZOOM_MAPA_AMPLIADO.passo
  const escala = limitarEscala(vista.escala * fator)
  // Arredonda para a escala voltar a 1× depois de aproximar e afastar.
  const escalaFinal = Math.round(escala * 1000) / 1000
  const centroX = area.largura / 2
  const centroY = area.altura / 2
  const proporcao = escalaFinal / vista.escala
  return limitarVista(
    {
      escala: escalaFinal,
      x: centroX - (centroX - vista.x) * proporcao,
      y: centroY - (centroY - vista.y) * proporcao,
    },
    area,
    base
  )
}

/**
 * Vista depois de uma tecla na área do mapa (DEV-967), ou `null` se a tecla
 * não mexe no mapa. As setas mostram o que está naquela direção (o mapa anda
 * para o lado oposto, como ao arrastar); `+`/`=` aproximam e `-`/`−` afastam.
 */
export function vistaPelaTecla(
  tecla: string,
  vista: VistaMapa,
  area: TamanhoMapa,
  base: TamanhoMapa
): VistaMapa | null {
  const passo = PASSO_TECLADO_MAPA_AMPLIADO
  switch (tecla) {
    case 'ArrowLeft':
      return arrastarVista(vista, passo, 0, area, base)
    case 'ArrowRight':
      return arrastarVista(vista, -passo, 0, area, base)
    case 'ArrowUp':
      return arrastarVista(vista, 0, passo, area, base)
    case 'ArrowDown':
      return arrastarVista(vista, 0, -passo, area, base)
    case '+':
    case '=':
      return aplicarZoom(vista, 1, area, base)
    case '-':
    case '−':
      return aplicarZoom(vista, -1, area, base)
    default:
      return null
  }
}

/** Move a vista pelo arrasto, sem tirar o mapa da área. */
export function arrastarVista(
  inicio: VistaMapa,
  deltaX: number,
  deltaY: number,
  area: TamanhoMapa,
  base: TamanhoMapa
): VistaMapa {
  return limitarVista(
    { escala: inicio.escala, x: inicio.x + deltaX, y: inicio.y + deltaY },
    area,
    base
  )
}
