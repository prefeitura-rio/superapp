/**
 * Carrossel de banners da home (v3) — Figma "Novo Banner".
 *
 * Três faixas de largura:
 * - mobile (< 500px): 120px de altura, texto nos 58% da esquerda;
 * - intermediário (500–767px): mesma altura, ilustração centrada em 79%;
 * - tablet/desktop (≥ 768px): 160px de altura, ilustração centrada em 75%.
 *
 * Gradientes, cores e posições vêm do Figma. Por isso as classes arbitrárias
 * ficam aqui, num só lugar.
 */
import {
  SAPUCAI_ACESSIVEL,
  SAPUCAI_ACESSIVEL_BASE_PATH,
} from '@/constants/sapucai-acessivel'

export type HomeBannerShape = 'circle' | 'diamond' | 'tilted-square'

/** Cores do texto, das formas decorativas e dos indicadores (classes Tailwind). */
export type HomeBannerColors = {
  /** Texto e anel de foco do banner. */
  text: string
  /** Preenchimento das três formas, da maior para a menor. */
  shapes: readonly [string, string, string]
  /** Indicador do banner ativo. */
  dotActive: string
  /** Indicadores dos outros banners. */
  dotInactive: string
  /** Contorno de foco do indicador (variante `group-focus-visible`). */
  dotFocus: string
}

/** Branco sobre os gradientes escuros: as cores dos banners sem `colors`. */
export const defaultHomeBannerColors: HomeBannerColors = {
  text: 'text-white focus-visible:ring-white',
  shapes: ['bg-white/7', 'bg-white/10', 'bg-white/12'],
  dotActive: 'bg-white',
  dotInactive: 'bg-white/60',
  dotFocus: 'group-focus-visible:outline-white',
}

export type HomeBanner = {
  id: 'sapucai-acessivel' | 'boas-vindas' | 'trabalho' | 'cursos'
  title: string
  /** Tipografia do título quando difere do padrão (classes Tailwind). */
  titleClassName?: string
  /** Posição do bloco de título e subtítulo quando difere do padrão. */
  textBlockClassName?: string
  /** Subtítulo curto, até 767px. */
  subtitle: string
  /** Subtítulo longo, a partir de 768px. */
  subtitleWide: string
  /**
   * Espaço entre título e subtítulo. No Figma ele varia: 4px no
   * intermediário em todos os banners e no mobile só no banner de boas-vindas
   * (título em duas linhas); 0 no tablet/desktop.
   */
  subtitleClassName: string
  cta: string
  href: string
  /** Fundo em gradiente (classe Tailwind). */
  backgroundClassName: string
  /**
   * Cor do texto do botão (classe Tailwind) e, quando difere do padrão, a
   * posição, a altura e a tipografia dele.
   */
  ctaClassName: string
  /** Sem ele, `defaultHomeBannerColors` (branco). */
  colors?: HomeBannerColors
  shape: HomeBannerShape
  /** Posição das formas quando difere do padrão (o centro segue a ilustração). */
  shapesClassName?: string
  /** Ícones de Carnaval sobre as formas, atrás da ilustração. */
  decoration?: 'carnaval'
  illustration: {
    /**
     * PNG em `public/banners/home`, exportado do Figma em 4x a partir do banner
     * intermediário: é o tamanho em que a figura aparece mais inteira, então o
     * recorte cobre o que aparece nas três faixas de largura.
     */
    src: string
    width: number
    height: number
    alt: string
    /** Posição e largura por faixa de largura (classes Tailwind). */
    className: string
    sizes: string
  }
}

export const HOME_BANNER_AUTOPLAY_MS = 8000

export const homeBanners: HomeBanner[] = [
  {
    id: 'boas-vindas',
    title: 'Carioca Digital e 1746 agora são Pref.Rio',
    subtitle: 'Acesse tudo em um só lugar',
    subtitleWide: 'Acesse tudo o que você precisa da Prefeitura em um só lugar',
    subtitleClassName: 'mt-1 md:mt-0',
    cta: 'Saiba mais',
    href: '/servicos',
    backgroundClassName:
      'bg-[linear-gradient(135deg,#0A4FB0_0%,#1565D8_38.89%,#2083EC_70.71%)]',
    ctaClassName: 'text-[#0A4FB0]',
    shape: 'circle',
    illustration: {
      src: '/banners/home/boas-vindas.png',
      width: 600,
      height: 424,
      alt: '',
      className:
        'top-2 left-[83%] w-[205.8px] min-[500px]:top-3.5 min-[500px]:left-[79%] min-[500px]:w-[150px] md:top-[5.5px] md:left-[75%] md:w-[277px]',
      sizes: '(min-width: 768px) 277px, 206px',
    },
  },
  {
    id: 'trabalho',
    title: 'Encontre seu trabalho',
    subtitle: 'no Oportunidades Cariocas',
    subtitleWide: 'Cadastre seu currículo no Oportunidades Cariocas',
    subtitleClassName: 'min-[500px]:mt-1 md:mt-0',
    cta: 'Ver vagas',
    href: '/servicos/trabalho',
    backgroundClassName: 'bg-[linear-gradient(90deg,#0A6B8F_0%,#3A9DC6_100%)]',
    ctaClassName: 'text-[#0A6B8F]',
    shape: 'diamond',
    illustration: {
      src: '/banners/home/trabalho.png',
      width: 594,
      height: 480,
      alt: '',
      // O recorte começa 2px abaixo do topo da ilustração de 148,5px (1,35%).
      className:
        '-top-[9.75px] left-[85.2%] w-[166.7px] min-[500px]:top-0 min-[500px]:left-[79%] min-[500px]:w-[148.5px] md:-top-[17px] md:left-[75%] md:w-56',
      sizes: '(min-width: 768px) 224px, 167px',
    },
  },
  {
    id: 'cursos',
    title: 'Cursos da prefeitura',
    subtitle: 'Gratuitos e com certificado',
    subtitleWide:
      'Cursos gratuitos e com certificado no Oportunidades Cariocas',
    subtitleClassName: 'min-[500px]:mt-1 md:mt-0',
    cta: 'Ver cursos',
    href: '/servicos/cursos',
    backgroundClassName:
      'bg-[linear-gradient(135deg,#3556D6_0%,#5274EE_70.71%)]',
    ctaClassName: 'text-[#3556D6]',
    shape: 'tilted-square',
    illustration: {
      src: '/banners/home/cursos.png',
      width: 424,
      height: 416,
      alt: '',
      className:
        'top-4 left-[80%] w-[106px] min-[500px]:left-[79%] md:top-2 md:left-[75%] md:w-[166.6px]',
      sizes: '(min-width: 768px) 167px, 106px',
    },
  },
]

/**
 * Banner do Sapucaí Acessível (Figma "Sapucaí acessível", node 166-2): fundo
 * pastel, então texto, botão e indicadores em azul-marinho. Fica fora de
 * `homeBanners` porque só existe com `FEATURE_SAPUCAI_ACESSIVEL`.
 */
export const sapucaiAcessivelBanner: HomeBanner = {
  id: 'sapucai-acessivel',
  title: SAPUCAI_ACESSIVEL.titulo,
  titleClassName: 'md:text-xl md:leading-7',
  textBlockClassName: 'md:top-5',
  subtitle: SAPUCAI_ACESSIVEL.frase,
  subtitleWide: SAPUCAI_ACESSIVEL.frase,
  subtitleClassName:
    'mt-1 text-sapucai-texto md:mt-0.5 md:text-sm md:leading-5',
  cta: 'Saiba mais',
  href: SAPUCAI_ACESSIVEL_BASE_PATH,
  backgroundClassName: 'bg-sapucai-hero',
  ctaClassName:
    'text-sapucai-titulo md:bottom-5 md:h-7 md:px-4 md:text-[13px] md:leading-4',
  colors: {
    text: 'text-sapucai-titulo focus-visible:ring-sapucai-titulo',
    shapes: [
      'bg-sapucai-icone-lilas/16',
      'bg-sapucai-icone-lilas/24',
      'bg-sapucai-icone-lilas/30',
    ],
    dotActive: 'bg-sapucai-titulo',
    dotInactive: 'bg-sapucai-titulo/35',
    dotFocus: 'group-focus-visible:outline-sapucai-titulo',
  },
  shape: 'circle',
  shapesClassName: 'left-[83%]',
  decoration: 'carnaval',
  illustration: {
    // O PNG oficial (1080×1350, com margem transparente) ocupa a caixa da
    // ilustração do Figma: 112px de altura no mobile e 149px a partir de 768px.
    src: '/banners/home/sapucai-acessivel.png',
    width: 1080,
    height: 1350,
    alt: '',
    className: 'top-2 left-[83%] w-[90px] md:top-1.5 md:left-[75%] md:w-30',
    sizes: '(min-width: 768px) 120px, 90px',
  },
}

/** Banners da home, com o do Sapucaí Acessível em 1º quando a feature está ligada. */
export function getHomeBanners(sapucaiAcessivelEnabled: boolean): HomeBanner[] {
  return sapucaiAcessivelEnabled
    ? [sapucaiAcessivelBanner, ...homeBanners]
    : homeBanners
}
