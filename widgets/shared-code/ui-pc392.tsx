import { React } from 'jimu-core'
import { T, S, FONTE, fmt } from './pc392'

// Peças visuais comuns do app PC 392: ícones SVG (no lugar de emojis, que mudam de aparência em cada computador),
// esqueleto de carregamento, estado vazio, caixa de erro com "Tentar de novo", selo de tendência, minigráfico e
// cores de meta. Tudo usa as cores do tema (T e S em pc392.ts).

/** Medidas do tema (cantos, sombras), para os widgets ficarem com a mesma cara. */
export const U = {
  raio: '12px', raioP: '8px',
  sombra: '0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.08)',
  sombraAlta: '0 6px 18px rgba(16,24,40,.12)',
  ok: '#15803d', atencao: '#d97706', ruim: '#dc2626'
}

// ---------- ícones (traço 2px, 24×24) ----------
const P: { [n: string]: string } = {
  alerta: 'M12 3 2 20h20L12 3zM12 10v4M12 17.5v.01',
  ok: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.8 2.8L16.5 9.5',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  fechar: 'M6 6l12 12M18 6 6 18',
  pino: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  calendario: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8.5 3v4M15.5 3v4',
  equipe: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.6-3.5 3.2-5.5 6.5-5.5s5.9 2 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2',
  mapa: 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20',
  baixar: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  imprimir: 'M7 9V4h10v5M7 17H5a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 19 17h-2M7 14h10v6H7z',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  atualizar: 'M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4',
  telaCheia: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  sairTela: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  play: 'M7 4.5v15l12-7.5-12-7.5z',
  stop: 'M6 6h12v12H6z',
  raio: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
  voltar: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  carro: 'M3 16.5v-4l2.2-5A2 2 0 0 1 7 6.3h10a2 2 0 0 1 1.8 1.2l2.2 5v4M3 16.5h18M3 16.5V19M21 16.5V19M6.5 13.5h.01M17.5 13.5h.01M5 12.5h14',
  filtro: 'M4 5h16l-6.2 7.5V19l-3.6 1.5v-8L4 5z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.8v.01',
  setor: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  relogio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  alvo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 12.5a.5.5 0 1 0 0-1',
  losango: 'M12 3l9 9-9 9-9-9 9-9z',
  documento: 'M14 3H7a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V7.5L14 3zM14 3v4.5h4.5M9 12.5h6M9 16h6',
  regua: 'M3 15.5 15.5 3 21 8.5 8.5 21 3 15.5zM7 11.5l2 2M10 8.5l2 2M13 5.5l2 2',
  casa: 'M4 11 12 4l8 7M6 9.5V20h12V9.5M10 20v-5h4v5',
  gota: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z',
  lista: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  grafico: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
  busca: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5',
  seta: 'M5 12h14M13 6l6 6-6 6',
  menos: 'M5 12h14',
  editar: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
  inicio: 'M4 11 12 4l8 7v9h-5v-6H9v6H4v-9z',
  som: 'M4 9.5h4L13 5v14l-5-4.5H4v-5zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  semSom: 'M4 9.5h4L13 5v14l-5-4.5H4v-5zM17 9.5l5 5M22 9.5l-5 5',
  camadas: 'M12 3 2.5 8 12 13l9.5-5L12 3zM2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5'
}
export type NomeIcone = keyof typeof P
export function Icone ({ n, s = 16, cor = 'currentColor', titulo, estilo }: { n: string, s?: number, cor?: string, titulo?: string, estilo?: React.CSSProperties }) {
  const d = P[n]; if (!d) return null
  const cheio = n === 'play' || n === 'stop'
  return (
    <svg className='ui-ic' width={s} height={s} viewBox='0 0 24 24' fill={cheio ? cor : 'none'} stroke={cor} strokeWidth={2} strokeLinecap='round' strokeLinejoin='round'
      role={titulo ? 'img' : undefined} aria-hidden={titulo ? undefined : true} aria-label={titulo} style={{ flex: 'none', verticalAlign: '-0.18em', ...estilo }}>
      {titulo && <title>{titulo}</title>}
      <path d={d} />
    </svg>
  )
}

// ---------- CSS comum (incluir uma vez por widget: <EstiloUI />) ----------
export const UI_CSS = `
.ui-esq{display:flex;flex-direction:column;gap:10px;padding:4px 0;width:100%}
.ui-esq i{display:block;height:12px;border-radius:6px;background:linear-gradient(90deg,#e8edf1 0%,#f4f7f9 40%,#e8edf1 80%);background-size:300% 100%;animation:uiesq 1.4s ease-in-out infinite}
.ui-esq i.g{height:28px;width:45%}
.ui-esq i.c{height:90px;border-radius:10px}
.ui-esq.esc i{background:linear-gradient(90deg,rgba(255,255,255,.06) 0%,rgba(255,255,255,.13) 40%,rgba(255,255,255,.06) 80%);background-size:300% 100%}
@keyframes uiesq{0%{background-position:100% 0}100%{background-position:0 0}}
.ui-vazio{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:22px 16px;color:${T.muted};font-family:${FONTE}}
.ui-vazio .ic{width:44px;height:44px;border-radius:50%;background:#eef2f5;display:flex;align-items:center;justify-content:center;color:${T.navy};margin-bottom:2px}
.ui-vazio b{font-size:14px;color:${T.text}}
.ui-vazio span{font-size:12.5px;line-height:1.45;max-width:340px}
.ui-vazio button,.ui-erro button{margin-top:6px;border:1px solid ${T.border};background:#fff;color:${T.navy};border-radius:8px;padding:6px 14px;font:inherit;font-size:12.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ui-vazio button:hover,.ui-erro button:hover{border-color:${T.navy}}
.ui-erro{display:flex;gap:10px;align-items:flex-start;background:#fef2f2;border:1px solid #f3c4c4;color:#991b1b;border-radius:10px;padding:10px 12px;font-size:12.5px;line-height:1.45;font-family:${FONTE}}
.ui-erro .c{flex:1;min-width:0;word-break:break-word}
.ui-erro b{display:block;font-size:13px}
.ui-tend{display:inline-flex;align-items:center;gap:3px;font-size:11.5px;font-weight:700;border-radius:999px;padding:1px 7px;white-space:nowrap;font-variant-numeric:tabular-nums}
.ui-tend.bom{color:#15803d;background:#dcfce7}
.ui-tend.ruim{color:#b91c1c;background:#fee2e2}
.ui-tend.neutro{color:${T.muted};background:#eef2f5}
.ui-tend svg{width:9px;height:9px}
.ui-meta{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;border-radius:999px;padding:1px 8px}
.ui-ic{display:inline-block}
.ui-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
/* telas de toque (celular/tablet): botões com área mínima de 40px */
@media (pointer:coarse){.fos-btn,.ppc-btn,.gpc-btn,.vpc-btn,.dvo-btn,.ind-btn,.ui-vazio button,.ui-erro button,.gpc-idx button,.pdc-c{min-height:40px}.gpc-dim button,.mon-abas button{min-height:36px}}
`
export const EstiloUI = () => <style>{UI_CSS}</style>

// ---------- carregando / vazio / erro ----------
/** Blocos cinza pulsando no lugar do "Carregando…". tipo: 'lista' | 'cartoes' | 'numero' */
export function Esqueleto ({ linhas = 4, tipo = 'lista', escuro = false }: { linhas?: number, tipo?: 'lista' | 'cartoes' | 'numero', escuro?: boolean }) {
  return (
    <div className={`ui-esq ${escuro ? 'esc' : ''}`} role='status' aria-label='Carregando'>
      {tipo === 'numero' && <><i style={{ width: '60%' }} /><i className='g' /></>}
      {tipo === 'cartoes' && Array.from({ length: linhas }).map((_, i) => <i key={i} className='c' />)}
      {tipo === 'lista' && Array.from({ length: linhas }).map((_, i) => <i key={i} style={{ width: `${92 - (i % 3) * 14}%` }} />)}
      <span className='ui-sr'>Carregando…</span>
    </div>
  )
}
export function Vazio ({ icone = 'busca', titulo, texto, acao, onAcao }: { icone?: string, titulo: string, texto?: React.ReactNode, acao?: string, onAcao?: () => void }) {
  return (
    <div className='ui-vazio'>
      <div className='ic'><Icone n={icone} s={22} /></div>
      <b>{titulo}</b>
      {texto && <span>{texto}</span>}
      {acao && onAcao && <button type='button' onClick={onAcao}>{acao}</button>}
    </div>
  )
}
export function ErroCaixa ({ titulo = 'Não foi possível carregar', msg, onTentar }: { titulo?: string, msg: string, onTentar?: () => void }) {
  return (
    <div className='ui-erro' role='alert'>
      <Icone n='alerta' s={18} />
      <div className='c'><b>{titulo}</b>{msg}{onTentar && <div><button type='button' onClick={onTentar}><Icone n='atualizar' s={13} />Tentar de novo</button></div>}</div>
    </div>
  )
}

// ---------- tendência e metas ----------
/** Selo ▲/▼ comparando com o período anterior. modo 'pct' = variação %; 'pp' = pontos percentuais (para taxas em %). */
export function Tendencia ({ atual, anterior, modo = 'pct', sobeEhBom = true, sufixo = '' }: { atual: number | null, anterior: number | null, modo?: 'pct' | 'pp' | 'num', sobeEhBom?: boolean, sufixo?: string }) {
  if (atual === null || anterior === null || !isFinite(atual) || !isFinite(anterior)) return null
  if (modo === 'pct' && anterior === 0) return null
  const dif = modo === 'pct' ? (atual - anterior) / anterior * 100 : atual - anterior
  const zero = Math.abs(dif) < (modo === 'num' ? 0.5 : 0.05)
  const sobe = dif > 0
  const cls = zero ? 'neutro' : (sobe === sobeEhBom ? 'bom' : 'ruim')
  const txt = zero ? 'estável' : `${sobe ? '+' : '−'}${fmt(Math.abs(dif), modo === 'num' ? 0 : 1)}${modo === 'pct' ? '%' : modo === 'pp' ? ' p.p.' : ''}`
  return (
    <span className={`ui-tend ${cls}`} title={`Comparado ao período anterior${sufixo ? ` (${sufixo})` : ''}`}>
      {!zero && <svg viewBox='0 0 10 10' aria-hidden><path d={sobe ? 'M5 1 9.5 9h-9z' : 'M5 9 .5 1h9z'} fill='currentColor' /></svg>}
      {txt}{sufixo ? <span style={{ fontWeight: 500, opacity: 0.8 }}>&nbsp;{sufixo}</span> : null}
    </span>
  )
}
/** Cor da faixa de meta: verde ≥ 100%, âmbar ≥ 80%, vermelho abaixo (ou o inverso quando menor é melhor). */
export function corMeta (valor: number | null, meta: number | null, maiorEhMelhor = true): string | null {
  if (valor === null || !meta) return null
  const r = maiorEhMelhor ? valor / meta : meta / Math.max(valor, 1e-9)
  return r >= 1 ? U.ok : r >= 0.8 ? U.atencao : U.ruim
}
export function SeloMeta ({ valor, meta, maiorEhMelhor = true, rotulo }: { valor: number | null, meta: number | null, maiorEhMelhor?: boolean, rotulo?: string }) {
  const c = corMeta(valor, meta, maiorEhMelhor); if (!c || valor === null || !meta) return null
  const p = valor / meta * 100
  return <span className='ui-meta' style={{ color: c, background: `${c}1a` }} title={`Meta: ${fmt(meta, meta % 1 ? 1 : 0)}`}><Icone n='alvo' s={11} />{rotulo || `${fmt(p, 0)}% da meta`}</span>
}

// ---------- minigráfico ----------
/** Linha pequena de tendência (últimas semanas/meses). Destaca o último ponto. */
export function Mini ({ valores, cor = S.total, larg = 96, alt = 28, area = true }: { valores: number[], cor?: string, larg?: number, alt?: number, area?: boolean }) {
  const v = valores.filter(x => isFinite(x))
  if (v.length < 2) return null
  const max = Math.max(...v, 1e-9); const min = Math.min(0, ...v)
  const x = (i: number) => 2 + i * (larg - 4) / (v.length - 1)
  const y = (n: number) => alt - 3 - (n - min) / (max - min || 1) * (alt - 6)
  const pts = v.map((n, i) => `${x(i).toFixed(1)},${y(n).toFixed(1)}`).join(' ')
  return (
    <svg width={larg} height={alt} viewBox={`0 0 ${larg} ${alt}`} aria-hidden style={{ display: 'block', overflow: 'visible' }}>
      {area && <polygon points={`${x(0)},${alt - 1} ${pts} ${x(v.length - 1)},${alt - 1}`} fill={cor} opacity={0.12} />}
      <polyline points={pts} fill='none' stroke={cor} strokeWidth={1.8} strokeLinejoin='round' strokeLinecap='round' />
      <circle cx={x(v.length - 1)} cy={y(v[v.length - 1])} r={2.8} fill='#fff' stroke={cor} strokeWidth={1.8} />
    </svg>
  )
}

// ---------- datas para comparação ----------
const DIA = 86400000
/** Soma por janela: os últimos `dias` dias até agora e os `dias` anteriores. */
export function janelas (datas: Array<{ t: number | null, v?: number }>, dias = 30, agora = Date.now()) {
  let atual = 0; let anterior = 0
  datas.forEach(({ t, v = 1 }) => {
    if (!t) return
    const d = agora - t
    if (d >= 0 && d < dias * DIA) atual += v
    else if (d >= dias * DIA && d < 2 * dias * DIA) anterior += v
  })
  return { atual, anterior }
}
/** Série semanal (últimas `n` semanas, mais antiga primeiro). */
export function semanas (datas: Array<{ t: number | null, v?: number }>, n = 10, agora = Date.now()) {
  const out = new Array(n).fill(0)
  datas.forEach(({ t, v = 1 }) => {
    if (!t) return
    const k = Math.floor((agora - t) / (7 * DIA))
    if (k >= 0 && k < n) out[n - 1 - k] += v
  })
  return out
}
