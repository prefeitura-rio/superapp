import { COOKIE_CONSENT_COOKIE, COOKIE_CONSENT_VERSION } from './consent'

/**
 * Atributo que o script abaixo põe no `<html>` quando o cidadão já escolheu.
 * O CSS em `globals.css` usa esse atributo para esconder o banner que veio
 * no HTML.
 */
export const COOKIE_CONSENT_PRE_PAINT_ATTRIBUTE = 'data-cookie-consent'

/** Marca o banner renderizado antes de o cliente ler o cookie. */
export const COOKIE_BANNER_PENDING_ATTRIBUTE = 'data-cookie-banner-pending'

/**
 * Script inline do `<head>`, que roda antes da primeira pintura.
 *
 * As páginas públicas saem do CDN com cache público, então o servidor não
 * sabe se o cidadão já escolheu: o HTML sempre traz o banner. Sem este script,
 * o banner só poderia aparecer depois da hidratação, e no celular ele vira o
 * LCP da página, preso ao download e à execução de todo o JS.
 *
 * O script repete a validação de `parseCookieConsent` (versão e campos). Se
 * divergir, o efeito é só visual e some na hidratação, que é quem decide.
 */
export const cookieConsentPrePaintScript = `(function(){try{var p=${JSON.stringify(
  `${COOKIE_CONSENT_COOKIE}=`
)};var r=document.cookie.split('; ').find(function(c){return c.indexOf(p)===0});if(!r)return;var d=JSON.parse(decodeURIComponent(r.slice(p.length)));if(d&&d.v===${COOKIE_CONSENT_VERSION}&&typeof d.at==='string'&&typeof d.analytics==='boolean'){document.documentElement.setAttribute(${JSON.stringify(
  COOKIE_CONSENT_PRE_PAINT_ATTRIBUTE
)},'')}}catch(e){}})()`
