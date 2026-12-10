import Image from 'next/image'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import {
  bannerCursosIcon,
  bannerTrabalhoIcon,
} from '@/constants/bucket/banners'
import {
  GEOMETRIA_CURSOS,
  LARGURA_CARD_DESKTOP,
  medidaCss,
} from './oportunidades-cariocas-geometria'

// Card "Vagas de Trabalho" (handoff PREF-714). O fundo é o do Figma (#5D83B5)
// escurecido no mesmo tom para os textos do handoff passarem em WCAG 1.4.3 (AA):
// #F9FAFB (título) 5,6:1 e #E2E8F0 (subtítulo) 4,8:1 sobre #436693.
const BANNER_TRABALHO_FUNDO = '#436693'
const BANNER_TRABALHO_TITULO = '#F9FAFB'
const BANNER_TRABALHO_SUBTITULO = '#E2E8F0'

// Posição e tamanho da personagem e das bolas do card "Vagas de Trabalho" a
// partir de 577 px. O texto fica no canto superior esquerdo e termina em x≈178
// (fim do subtítulo), então o grupo tem de ficar à direita disso em qualquer
// largura do card (WCAG 1.4.3). O Figma (handoff PREF-716) define duas larguras:
//  - estreita: card de 268 px, quadro de 576 px (nó 22434:66768), com a
//    personagem menor (108×196) encostada à direita;
//  - larga: card de 428 px, desktop a partir de 896 px (nó 22434:67038).
// Entre as duas, cada medida é interpolada pela largura do card (`cqw`: o grupo
// é um container e não tem padding, então 100cqw é a largura do card) e fica
// presa nas duas pontas. Na ponta estreita as bolas ficam 45 px mais à direita
// do que no quadro do Figma: ali elas passariam atrás do fim do título e do
// subtítulo. A borda esquerda da bola maior fica em x≈180 em qualquer largura.
const CARD_ESTREITO = 268
const CARD_LARGO = 428

function acompanhaLarguraDoCard(estreito: number, largo: number): string {
  const porPx = (largo - estreito) / (CARD_LARGO - CARD_ESTREITO)
  const base = Number((estreito - porPx * CARD_ESTREITO).toFixed(3))
  const porCqw = Number((porPx * 100).toFixed(3))
  const sinal = porCqw < 0 ? '-' : '+'
  const [menor, maior] =
    estreito < largo ? [estreito, largo] : [largo, estreito]
  return `clamp(${menor}px, calc(${base}px ${sinal} ${Math.abs(porCqw)}cqw), ${maior}px)`
}

type Faixa = readonly [estreito: number, largo: number]

interface MedidasDoGrupo {
  width: Faixa
  height: Faixa
  right: Faixa
  top: Faixa
}

const PERSONAGEM_TRABALHO: MedidasDoGrupo = {
  width: [108.49, 152],
  height: [195.94, 275],
  right: [-0.49, 60.51],
  top: [35.73, 5.37],
}
const BOLA_MAIOR_TRABALHO: MedidasDoGrupo = {
  width: [158.54, 222.829],
  height: [155.41, 218.417],
  right: [-70.64, 25.1],
  top: [54.3, 31.47],
}
const BOLA_MENOR_TRABALHO: MedidasDoGrupo = {
  width: [113.05, 158.889],
  height: [110.81, 155.743],
  right: [-47.85, 57.07],
  top: [76.6, 62.81],
}

function posicaoTrabalho({
  width,
  height,
  right,
  top,
}: MedidasDoGrupo): CSSProperties {
  return {
    position: 'absolute',
    width: acompanhaLarguraDoCard(...width),
    height: acompanhaLarguraDoCard(...height),
    right: acompanhaLarguraDoCard(...right),
    top: acompanhaLarguraDoCard(...top),
  }
}

function BannerCursos() {
  return (
    <Link
      href="/servicos/cursos"
      className="relative flex h-60 min-[577px]:h-40 flex-1 flex-col items-start gap-6 overflow-hidden rounded-2xl p-4"
      style={{ background: 'hsl(214.2857deg 43.75% 87.451%)' }}
    >
      {/* Grupo mobile: quadrados + imagem centralizados horizontalmente como unidade */}
      <div
        className="pointer-events-none absolute min-[577px]:hidden"
        style={{ inset: 0 }}
      >
        {/* Quadrado maior (atrás) */}
        <div
          style={{
            position: 'absolute',
            width: '142.833px',
            height: '142.833px',
            right: 'calc(50% - 117.42px)',
            bottom: '-49.75px',
            borderRadius: '16px',
            background: 'hsl(214.0541deg 38.9474% 81.3725%)',
            boxShadow: '2px -2px 6px 0 rgba(0,0,0,0.15)',
            transform: 'rotate(-135deg)',
          }}
        />
        {/* Quadrado menor (frente) */}
        <div
          style={{
            position: 'absolute',
            width: '102.295px',
            height: '102.295px',
            right: 'calc(50% - 97.3px)',
            bottom: '-29.48px',
            borderRadius: '16px',
            background: 'hsl(214.6667deg 32.3741% 72.7451%)',
            boxShadow: '2px -2px 6px 0 rgba(0,0,0,0.15)',
            transform: 'rotate(-135deg)',
          }}
        />
        {/* Imagem */}
        <Image
          src={bannerCursosIcon}
          alt=""
          width={92}
          height={166}
          style={{
            position: 'absolute',
            right: 'calc(50% - 46px)',
            bottom: '-49px',
          }}
        />
      </div>

      {/* Grupo desktop: quadrados + imagem ancorados à direita como unidade.
          Container de 1cqw = 1% da largura do card (no máximo a do desktop): as
          medidas variam com ela entre o quadro de 576px e o desktop do Figma, para
          a personagem não cobrir o texto (geometria em oportunidades-cariocas-geometria.ts). */}
      <div
        className="pointer-events-none absolute hidden @container min-[577px]:block"
        style={{
          position: 'absolute',
          right: '0',
          top: '0',
          bottom: '0',
          width: '100%',
          maxWidth: `${LARGURA_CARD_DESKTOP}px`,
        }}
      >
        {/* Quadrado maior (atrás) */}
        <div
          style={{
            position: 'absolute',
            width: medidaCss(GEOMETRIA_CURSOS.quadradoMaior.lado),
            height: medidaCss(GEOMETRIA_CURSOS.quadradoMaior.lado),
            right: medidaCss(GEOMETRIA_CURSOS.quadradoMaior.right),
            top: medidaCss(GEOMETRIA_CURSOS.quadradoMaior.top),
            borderRadius: medidaCss(GEOMETRIA_CURSOS.quadradoMaior.raio),
            background: 'hsl(214.0541deg 38.9474% 81.3725%)',
            boxShadow: '2px -2px 6px 0 rgba(0,0,0,0.15)',
            transform: 'rotate(-135deg)',
          }}
        />
        {/* Quadrado menor (frente) */}
        <div
          style={{
            position: 'absolute',
            width: medidaCss(GEOMETRIA_CURSOS.quadradoMenor.lado),
            height: medidaCss(GEOMETRIA_CURSOS.quadradoMenor.lado),
            right: medidaCss(GEOMETRIA_CURSOS.quadradoMenor.right),
            top: medidaCss(GEOMETRIA_CURSOS.quadradoMenor.top),
            borderRadius: medidaCss(GEOMETRIA_CURSOS.quadradoMenor.raio),
            background: 'hsl(214.6667deg 32.3741% 72.7451%)',
            boxShadow: '2px -2px 6px 0 rgba(0,0,0,0.15)',
            transform: 'rotate(-135deg)',
          }}
        />
        {/* Imagem */}
        <Image
          src={bannerCursosIcon}
          alt=""
          width={132}
          height={239}
          style={{
            position: 'absolute',
            width: medidaCss(GEOMETRIA_CURSOS.personagem.largura),
            height: medidaCss(GEOMETRIA_CURSOS.personagem.altura),
            right: medidaCss(GEOMETRIA_CURSOS.personagem.right),
            top: medidaCss(GEOMETRIA_CURSOS.personagem.top),
          }}
        />
      </div>

      {/* Conteúdo */}
      <div className="relative z-10 flex flex-col">
        <p className="text-sm min-[577px]:text-base font-medium text-foreground leading-4 min-[577px]:leading-5 tracking-normal">
          Cursos Gratuitos
        </p>
        <p
          className="text-xs min-[577px]:text-sm font-normal leading-4 min-[577px]:leading-5 tracking-normal"
          style={{ color: '#45556C' }}
        >
          Aulas presenciais e online
        </p>
        <span
          className="inline-flex items-center rounded-full bg-white self-start text-xs min-[577px]:text-sm font-normal leading-4 min-[577px]:leading-5 tracking-normal mt-4.25"
          style={{ padding: '2px 12px', color: '#1D293D' }}
        >
          Ver cursos
        </span>
      </div>
    </Link>
  )
}

function BannerTrabalho() {
  return (
    <Link
      href="/servicos/trabalho"
      className="relative flex h-60 min-[577px]:h-40 flex-1 flex-col items-start gap-6 overflow-hidden rounded-2xl p-4"
      style={{ background: BANNER_TRABALHO_FUNDO }}
    >
      {/* Bolas + imagem — grupo a partir de 577 px, ancorado à direita. Sem
          padding, então 100cqw é a largura inteira do card. */}
      <div
        className="@container pointer-events-none absolute hidden min-[577px]:block"
        style={{ inset: 0 }}
      >
        {/* Bola maior — mesmo centro da bola menor */}
        <div
          style={{
            ...posicaoTrabalho(BOLA_MAIOR_TRABALHO),
            borderRadius: '1242.403px',
            background: 'rgba(255,255,255,0.15)',
            boxShadow:
              '1.244px 1.244px 9.079px 0 rgba(255,255,255,0.13) inset, 0 4.975px 41.04px 0 rgba(255,255,255,0.25)',
            transform: 'rotate(45deg)',
          }}
        />
        {/* Bola menor */}
        <div
          style={{
            ...posicaoTrabalho(BOLA_MENOR_TRABALHO),
            borderRadius: '1242.403px',
            background: 'rgba(255,255,255,0.15)',
            boxShadow:
              '1.244px 1.244px 9.079px 0 rgba(255,255,255,0.13) inset, 0 4.975px 41.04px 0 rgba(255,255,255,0.25)',
            transform: 'rotate(45deg)',
          }}
        />
        {/* Imagem */}
        <Image
          src={bannerTrabalhoIcon}
          alt=""
          width={152}
          height={275}
          style={posicaoTrabalho(PERSONAGEM_TRABALHO)}
        />
      </div>

      {/* Bola menor — mobile */}
      <div
        className="pointer-events-none absolute min-[577px]:hidden"
        style={{
          width: '127.761px',
          height: '125.231px',
          left: '50%',
          top: '146.82px',
          borderRadius: '999px',
          background: 'rgba(255,255,255,0.15)',
          boxShadow:
            '1px 1px 7.3px 0 rgba(255,255,255,0.13) inset, 0 4px 33px 0 rgba(255,255,255,0.25)',
          transform: 'translateX(-50%) rotate(45deg)',
        }}
      />
      {/* Bola maior — mobile */}
      <div
        className="pointer-events-none absolute min-[577px]:hidden"
        style={{
          width: '179.174px',
          height: '175.626px',
          left: '50%',
          top: '121.63px',
          borderRadius: '999px',
          background: 'rgba(255,255,255,0.15)',
          boxShadow:
            '1px 1px 7.3px 0 rgba(255,255,255,0.13) inset, 0 4px 33px 0 rgba(255,255,255,0.25)',
          transform: 'translateX(-50%) rotate(45deg)',
        }}
      />
      {/* Imagem da personagem — mobile */}
      <Image
        src={bannerTrabalhoIcon}
        alt=""
        width={119}
        height={216}
        className="pointer-events-none absolute object-cover min-[577px]:hidden"
        style={{ left: '50%', bottom: '-96px', transform: 'translateX(-50%)' }}
      />

      {/* Conteúdo */}
      <div className="relative z-10 flex flex-col">
        <p
          className="text-sm min-[577px]:text-base font-medium leading-4 min-[577px]:leading-5 tracking-normal"
          style={{ color: BANNER_TRABALHO_TITULO }}
        >
          Vagas de Trabalho
        </p>
        <p
          className="text-xs min-[577px]:text-sm font-normal leading-4 min-[577px]:leading-5 tracking-normal"
          style={{ color: BANNER_TRABALHO_SUBTITULO }}
        >
          Cadastre o seu currículo
        </p>
        <span
          className="inline-flex items-center rounded-full bg-white self-start text-xs min-[577px]:text-sm font-normal leading-4 min-[577px]:leading-5 tracking-normal mt-4.25"
          style={{ padding: '2px 12px', color: '#1D293D' }}
        >
          Ver vagas
        </span>
      </div>
    </Link>
  )
}

export function OportunidadesCariocas() {
  return (
    <div className="px-4 mt-6">
      <h2 className="text-md font-medium text-foreground mb-2">
        Oportunidades Cariocas
      </h2>
      <div className="flex gap-2">
        <BannerCursos />
        <BannerTrabalho />
      </div>
    </div>
  )
}
