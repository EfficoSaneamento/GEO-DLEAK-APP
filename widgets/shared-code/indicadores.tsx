import { React, type AllWidgetProps, DataSourceComponent, type DataSource } from 'jimu-core'
import { buscar, fmt, pct, T, S, dia, rotuloMes, dataBR, vazio, nomeDe, ehSim, baixarCSV, type Fonte } from './pc392'
import { MapaPC392, COR_SIT, ROT_SIT, corTipo, whereValores, type Sit } from './mapa-pc392'
import { Icone, Esqueleto, ErroCaixa, EstiloUI } from './ui-pc392'

// Indicadores PC 392: a mesma lógica do painel antigo (ArcGIS Dashboards) com o visual do app.
//  useDataSources: [0] OCORRÊNCIAS, [1] RELATÓRIOS, [2] EXTENSÃO PERCORRIDA. Respeita o filtro do cabeçalho
//  e tem filtros próprios (período, tipo de vazamento, validado pelo cliente).
const WEBMAP = '699d64937a184cf89462f290d1a8e6c7'
const CAMPOS_OC = ['objectid', 'data_rel_v', 'endereco_vaz', 'Num_imovel_vaz', 'Local_vaz', 'tipo_vaz', 'vaz_confirmado', 'vaz_repaarado', 'num_os', 'status_os']
const CAMPOS_REL = ['objectid', 'data_relatorio', 'ligacao_total']
const CAMPOS_EXT = ['objectid', 'data_rel_r', 'km_percorrido', 'diametro_rede']

type Conf = 'sim' | 'nao' | 'aguardando'
type Periodo = 'tudo' | 'mes' | '30d' | 'ano' | 'faixa'
type Aba = 'tipos' | 'diaria' | 'vazkm' | 'diametro'
const ORDEM_SIT: Sit[] = ['semOS', 'osAberta', 'confirmado', 'reparado', 'naoConfirmado', 'devolvido']
const COR_CONF: { [k in Conf]: string } = { sim: S.confirmado, nao: '#94a3b8', aguardando: '#d6dde3' }
const ROT_CONF: { [k in Conf]: string } = { sim: 'Confirmado (Sim)', nao: 'Não confirmado (Não)', aguardando: 'Aguardando validação' }

interface Vz { id: number, data: number | null, dia: string | null, rua: string, ruaBruta: string, numero: string, tipoCod: string, tipo: string, visivel: string, conf: Conf, sit: Sit, os: string }
interface Base { vz: Vz[], ext: Array<{ dia: string | null, km: number, diam: number | null }>, rel: Array<{ dia: string | null, lig: number }>, tipos: Array<{ cod: string, nome: string }> }

const CSS = `
.ind{height:100%;width:100%;overflow:auto;background:${T.bg};font-family:"Segoe UI",Roboto,Arial,sans-serif;color:${T.text};box-sizing:border-box;padding:12px;display:flex;flex-direction:column;gap:12px}
.ind *{box-sizing:border-box}
.ind-top{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:flex-end;justify-content:space-between;background:linear-gradient(120deg,#16303f 0%,#1f3b4d 50%,#24566b 100%);color:#fff;border-radius:12px;padding:12px 16px}
.ind-top h2{margin:0;font-size:18px;font-weight:700;letter-spacing:.2px}
.ind-top p{margin:2px 0 0;font-size:12px;color:rgba(255,255,255,.75)}
.ind-fil{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end}
.ind-f{display:flex;flex-direction:column;gap:4px;font-size:11px;color:rgba(255,255,255,.8)}
.ind-f>span{font-weight:600;letter-spacing:.03em;text-transform:uppercase}
.ind-seg{display:flex;flex-wrap:wrap;gap:3px;background:rgba(255,255,255,.1);border-radius:8px;padding:3px}
.ind-seg button{border:0;background:transparent;color:#fff;font:inherit;font-size:12px;padding:4px 10px;border-radius:6px;cursor:pointer;white-space:nowrap}
.ind-seg button:hover{background:rgba(255,255,255,.15)}
.ind-seg button.on{background:#fff;color:${T.navy};font-weight:600}
.ind-seg i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:0}
.ind-dt{display:flex;gap:4px;align-items:center}
.ind-dt input{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.12);color:#fff;border-radius:6px;padding:3px 6px;font:inherit;font-size:12px;color-scheme:dark}
.ind-limpa{border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.ind-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:10px}
.ind-k{background:#fff;border:1px solid ${T.border};border-radius:12px;padding:12px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 1px 2px rgba(16,24,40,.05);min-width:0;position:relative;overflow:hidden}
.ind-k:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.ind-k .ic{flex:none;width:40px;height:40px;border-radius:10px;background:color-mix(in srgb,var(--c) 12%,#fff);color:var(--c);display:flex;align-items:center;justify-content:center}
.ind-k .ic svg{width:22px;height:22px}
.ind-k .t{font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${T.muted};line-height:1.2}
.ind-k .v{font-size:24px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums;color:${T.text}}
.ind-k .s{font-size:11px;color:${T.muted};line-height:1.3}
.ind-k .s b{color:${T.text}}
.ind-main{display:grid;grid-template-columns:250px 270px minmax(0,1.25fr) minmax(0,1fr);gap:10px;min-height:560px;height:max(560px,calc(100vh - 330px))}
.ind-card{background:#fff;border:1px solid ${T.border};border-radius:12px;padding:12px;display:flex;flex-direction:column;min-height:0;min-width:0;box-shadow:0 1px 2px rgba(16,24,40,.05)}
.ind-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;font-size:13px;font-weight:700;color:${T.navy}}
.ind-h small{font-weight:400;color:${T.muted};font-size:11px}
.ind-busca{width:100%;border:1px solid ${T.border};border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;margin-bottom:6px}
.ind-scroll{flex:1;overflow:auto;min-height:0;margin:0 -4px;padding:0 4px}
.ind-rua{width:100%;display:grid;grid-template-columns:22px 1fr auto;gap:2px 8px;align-items:center;background:none;border:0;border-bottom:1px solid #f0f3f5;padding:7px 4px;font:inherit;font-size:12px;color:${T.text};cursor:pointer;text-align:left}
.ind-rua:hover{background:#f5f8fa}
.ind-rua.sel{background:#eaf0f4;border-radius:8px}
.ind-rua .o{font-size:11px;font-weight:700;color:${T.muted};text-align:center}
.ind-rua .o.top{color:#8C6D1F}
.ind-rua .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.ind-rua .x{font-weight:700;font-variant-numeric:tabular-nums}
.ind-rua .p{grid-column:2/4;height:6px;border-radius:3px;overflow:hidden;display:flex;background:#eef2f5}
.ind-vz{width:100%;display:grid;grid-template-columns:1fr auto;gap:1px 8px;background:none;border:0;border-bottom:1px solid #f0f3f5;padding:7px 4px;font:inherit;font-size:12px;color:${T.text};cursor:pointer;text-align:left}
.ind-vz:hover{background:#f5f8fa}
.ind-vz.sel{background:#eaf0f4;border-radius:8px}
.ind-vz .id{font-weight:700;color:${T.navy}}
.ind-vz .m{grid-column:1/3;color:${T.muted};font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ind-tag{font-size:10px;font-weight:600;border-radius:999px;padding:1px 8px;white-space:nowrap;align-self:center}
.ind-abas{display:flex;flex-wrap:wrap;gap:3px;background:#eef2f5;border-radius:8px;padding:3px;margin-bottom:8px}
.ind-abas button{border:0;background:transparent;padding:5px 10px;border-radius:6px;font:inherit;font-size:12px;color:${T.muted};cursor:pointer}
.ind-abas button.on{background:#fff;color:${T.navy};font-weight:600;box-shadow:0 1px 2px rgba(16,24,40,.12)}
.ind-ch{position:relative;flex:1;min-height:0}
.ind-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid ${T.border};border-radius:8px;box-shadow:0 4px 12px rgba(16,24,40,.15);padding:8px 10px;font-size:12px;min-width:170px;z-index:2}
.ind-tip .m{font-weight:700;margin-bottom:4px;color:${T.navy}}
.ind-tip .r{display:flex;justify-content:space-between;gap:12px}
.ind-tip i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}
.ind-leg{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:11px;color:${T.muted};padding:6px 8px;background:#f7f9fb;border-radius:6px;margin-top:6px}
.ind-leg>b{color:${T.text};font-weight:600}
.ind-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.ind-mapa{padding:0;overflow:hidden}
.ind-mapa .ind-h{padding:10px 12px 0;margin-bottom:6px}
.ind-mapa-c{flex:1;min-height:0;position:relative}
.ind-foco{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12px;background:#eaf0f4;margin:0 12px 6px;padding:5px 8px;border-radius:6px}
.ind-foco button{border:0;background:#fff;border-radius:5px;padding:2px 8px;font:inherit;font-size:11px;cursor:pointer;color:${T.navy}}
.ind-nota{font-size:11px;color:${T.muted}}
.ind-msg{display:flex;align-items:center;justify-content:center;height:100%;min-height:200px;color:${T.muted};font-size:13px;text-align:center}
.ind-btn{border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
@media (max-width:1300px){.ind-main{grid-template-columns:1fr 1fr;height:auto}.ind-main>.ind-card{height:460px}}
@media (max-width:760px){.ind-main{grid-template-columns:1fr}}
`

// ---------- ícones dos indicadores ----------
const ic = (d: React.ReactNode) => <svg viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' strokeLinecap='round' strokeLinejoin='round'>{d}</svg>
const IC = {
  km: ic(<><circle cx='13' cy='4' r='2' /><path d='M7 21l3-7 3 3v5M10 14l1-5 4 3 3 1M8 10l3-1' /></>),
  vaz: ic(<><path d='M3 8h11a3 3 0 013 3v1M3 5v6' /><path d='M18 15s-2 2.5-2 3.8a2 2 0 004 0C20 17.5 18 15 18 15z' /></>),
  casa: ic(<><path d='M3 11l9-7 9 7' /><path d='M5 10v10h14V10' /><path d='M10 20v-5h4v5' /></>),
  ok: ic(<path d='M5 12.5l4.5 4.5L19 7' />),
  graf: ic(<><path d='M4 19l5-6 4 3 7-9' /><circle cx='4' cy='19' r='1.2' /><circle cx='20' cy='7' r='1.2' /></>),
  caixa: ic(<><rect x='4' y='4' width='16' height='16' rx='2' /><path d='M8 12l3 3 5-6' /></>),
  alvo: ic(<><circle cx='12' cy='12' r='8' /><circle cx='12' cy='12' r='4' /><circle cx='12' cy='12' r='.8' /></>)
}

// ---------- utilidades ----------
const diaBR = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
const hoje = () => diaBR(new Date())
const somaDias = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10) }
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
const sqlTxt = (v: string) => `'${v.replace(/'/g, "''")}'`
/** Dia de Brasília 'AAAA-MM-DD' -> instante UTC da meia-noite (03:00 UTC), no formato do WHERE do ArcGIS */
const tsBR = (d: string) => `timestamp '${d} 03:00:00'`
function useLargura (ref: React.RefObject<HTMLElement>) {
  const [w, setW] = React.useState(600); const [h, setH] = React.useState(300)
  React.useEffect(() => {
    if (!ref.current) return
    const RO = (window as any).ResizeObserver
    if (!RO) return
    const ro = new RO((e: any) => { const r = e[0].contentRect; if (r.width > 0) setW(Math.floor(r.width)); if (r.height > 0) setH(Math.floor(r.height)) })
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [ref])
  return [w, h]
}
const passo = (max: number) => { const bruto = max / 4; const p = Math.pow(10, Math.floor(Math.log10(Math.max(bruto, 1e-9)))); return ([1, 2, 2.5, 5, 10].find(k => k * p >= bruto) || 10) * p }

function situacao (oc: Fonte, l: any): Sit {
  if (String(l.status_os || '').toLowerCase() === 'devolvida') return 'devolvido'
  if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) return 'reparado'
  if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) return 'confirmado'
  if (!vazio(l.vaz_confirmado)) return 'naoConfirmado'
  if (!vazio(l.num_os)) return 'osAberta'
  return 'semOS'
}

function montarBase (oc: Fonte, rel: Fonte, ext: Fonte): Base {
  const vz: Vz[] = oc.linhas.map(l => {
    const ruaBruta = vazio(l.endereco_vaz) ? '' : String(l.endereco_vaz)
    return {
      id: Number(l.objectid), data: vazio(l.data_rel_v) ? null : Number(l.data_rel_v), dia: dia(l.data_rel_v),
      rua: ruaBruta ? ruaBruta.trim().replace(/\s+/g, ' ') : 'Rua não informada', ruaBruta,
      numero: vazio(l.Num_imovel_vaz) ? '' : String(l.Num_imovel_vaz).trim(),
      tipoCod: vazio(l.Local_vaz) ? '' : String(l.Local_vaz), tipo: nomeDe(oc, 'Local_vaz', l.Local_vaz),
      visivel: vazio(l.tipo_vaz) ? '' : nomeDe(oc, 'tipo_vaz', l.tipo_vaz),
      conf: ehSim(oc, 'vaz_confirmado', l.vaz_confirmado) ? 'sim' : vazio(l.vaz_confirmado) ? 'aguardando' : 'nao',
      sit: situacao(oc, l), os: vazio(l.num_os) ? '' : String(l.num_os)
    }
  })
  const cont = new Map<string, { nome: string, n: number }>()
  vz.forEach(v => { const c = cont.get(v.tipoCod) || { nome: v.tipo, n: 0 }; c.n++; cont.set(v.tipoCod, c) })
  return {
    vz,
    ext: ext.linhas.map(l => ({ dia: dia(l.data_rel_r), km: Number(l.km_percorrido) || 0, diam: vazio(l.diametro_rede) ? null : Number(l.diametro_rede) })),
    rel: rel.linhas.map(l => ({ dia: dia(l.data_relatorio), lig: Number(l.ligacao_total) || 0 })),
    tipos: [...cont.entries()].sort((a, b) => b[1].n - a[1].n).map(([cod, x]) => ({ cod, nome: x.nome }))
  }
}

/** Faixa de dias [de, até] (inclusive) do período escolhido; null = sem limite */
function faixa (p: Periodo, de: string, ate: string): [string | null, string | null] {
  const h = hoje()
  if (p === 'mes') return [`${h.slice(0, 7)}-01`, h]
  if (p === '30d') return [somaDias(h, -29), h]
  if (p === 'ano') return [`${h.slice(0, 4)}-01-01`, h]
  if (p === 'faixa') return [de || null, ate || null]
  return [null, null]
}
const dentro = (d: string | null, [a, b]: [string | null, string | null]) => (!a && !b) || (!!d && (!a || d >= a) && (!b || d <= b))

// ---------- gráficos ----------
interface Ponto { x: string, rot: string, vals: number[], tip: Array<[string, string, string?]> }
function Barras ({ pontos, cores, empilhado = false, cem = false, rotY = '', linha }: { pontos: Ponto[], cores: string[], empilhado?: boolean, cem?: boolean, rotY?: string, linha?: boolean }) {
  const caixa = React.useRef<HTMLDivElement>(null)
  const [W, Hc] = useLargura(caixa)
  const [hov, setHov] = React.useState<number | null>(null)
  const H = Math.max(200, Hc); const m = { l: 44, r: 10, t: 16, b: pontos.length > 16 ? 34 : 40 }
  const iw = Math.max(10, W - m.l - m.r); const ih = Math.max(10, H - m.t - m.b)
  const tot = (p: Ponto) => p.vals.reduce((s, v) => s + v, 0)
  const maxV = cem ? 100 : Math.max(1e-9, ...pontos.map(p => empilhado ? tot(p) : Math.max(...p.vals)))
  const st = cem ? 25 : passo(maxV); const topo = cem ? 100 : Math.ceil(maxV / st) * st
  const y = (v: number) => m.t + ih - (v / topo) * ih
  const gw = iw / Math.max(1, pontos.length)
  const bw = empilhado || linha ? Math.min(46, gw * 0.62) : Math.min(22, (gw * 0.7) / pontos[0]?.vals.length || 1)
  const ticks: number[] = []; for (let v = 0; v <= topo + 1e-9; v += st) ticks.push(v)
  const casas = topo < 5 ? 2 : 0
  const pulo = Math.ceil(pontos.length / Math.max(1, Math.floor(iw / 46)))
  return (
    <div className='ind-ch' ref={caixa} onMouseLeave={() => setHov(null)}>
      <svg width='100%' height={H} viewBox={`0 0 ${W} ${H}`} role='img' aria-label={rotY}>
        {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#c9d2da' : '#edf1f4'} /><text x={m.l - 6} y={y(v) + 3.5} textAnchor='end' fontSize='10' fill={T.muted}>{fmt(v, casas)}{cem ? '%' : ''}</text></g>)}
        {rotY && <text x={10} y={m.t + ih / 2} fontSize='10' fill={T.muted} textAnchor='middle' transform={`rotate(-90 10 ${m.t + ih / 2})`}>{rotY}</text>}
        {pontos.map((p, i) => {
          const cx = m.l + gw * i + gw / 2; const t = tot(p)
          let acc = 0
          return (
            <g key={p.x} onMouseEnter={() => setHov(i)}>
              <rect x={m.l + gw * i} y={m.t} width={gw} height={ih} fill={hov === i ? '#f3f6f9' : 'transparent'} />
              {linha
                ? null
                : empilhado
                  ? p.vals.map((v, k) => {
                    const val = cem ? (t ? v / t * 100 : 0) : v
                    const y0 = y(acc + val); const h = y(acc) - y0; acc += val
                    return h > 0
                      ? <g key={k}><rect x={cx - bw / 2} y={y0} width={bw} height={h} fill={cores[k]} rx={k === p.vals.length - 1 || p.vals.slice(k + 1).every(z => !z) ? 3 : 0} />
                        {h > 14 && v > 0 && <text x={cx} y={y0 + h / 2 + 3.5} textAnchor='middle' fontSize='10' fontWeight='600' fill={k === 0 ? '#fff' : T.text}>{fmt(v)}</text>}</g>
                      : null
                  })
                  : p.vals.map((v, k) => <rect key={k} x={cx - (p.vals.length * bw) / 2 + k * bw + 0.5} y={y(v)} width={bw - 1} height={Math.max(0, y(0) - y(v))} fill={cores[k]} rx='2' />)}
              {(i % pulo === 0 || hov === i) && <text x={cx} y={H - m.b + 13} textAnchor='middle' fontSize='10' fill={hov === i ? T.text : T.muted} fontWeight={hov === i ? 700 : 400}>
                {p.rot.split('\n').map((s, k) => <tspan key={k} x={cx} dy={k ? 11 : 0}>{s}</tspan>)}
              </text>}
              {empilhado && !cem && t > 0 && <text x={cx} y={y(t) - 4} textAnchor='middle' fontSize='10' fontWeight='600' fill={T.text}>{fmt(t)}</text>}
              {cem && t > 0 && <text x={cx} y={m.t - 4} textAnchor='middle' fontSize='10' fontWeight='700' fill={T.navy}>{fmt(t)}</text>}
            </g>
          )
        })}
        {linha && pontos.length > 0 && <>
          <path d={pontos.map((p, i) => `${i ? 'L' : 'M'}${m.l + gw * i + gw / 2},${y(p.vals[0])}`).join('')} fill='none' stroke={cores[0]} strokeWidth='2.2' />
          {pontos.map((p, i) => <g key={p.x} pointerEvents='none'><circle cx={m.l + gw * i + gw / 2} cy={y(p.vals[0])} r='4' fill='#fff' stroke={cores[0]} strokeWidth='2' />
            {(pontos.length <= 14 || hov === i) && <text x={m.l + gw * i + gw / 2} y={y(p.vals[0]) - 8} textAnchor='middle' fontSize='10' fontWeight='600' fill={T.text}>{fmt(p.vals[0], 2)}</text>}</g>)}
        </>}
      </svg>
      {hov !== null && pontos[hov] && (
        <div className='ind-tip' style={{ left: Math.min(Math.max(0, m.l + gw * hov + gw / 2 - 90), W - 200), top: 4 }}>
          <div className='m'>{pontos[hov].rot.replace('\n', ' ')}</div>
          {pontos[hov].tip.map(([rot, val, cor]) => <div className='r' key={rot}><span>{cor ? <i style={{ background: cor }} /> : null}{rot}</span><b>{val}</b></div>)}
        </div>
      )}
    </div>
  )
}

function Barra ({ por }: { por: { [k in Sit]?: number } }) {
  const t = ORDEM_SIT.reduce((s, k) => s + (por[k] || 0), 0)
  return <span className='p'>{ORDEM_SIT.filter(k => por[k]).map(k => <span key={k} style={{ width: `${(por[k] / t) * 100}%`, background: COR_SIT[k] }} />)}</span>
}

// ---------- widget ----------
export const Indicadores = (props: AllWidgetProps<any>) => {
  const uds = (props.useDataSources as any) || []
  const webmap = props.config?.webmapItemId || WEBMAP
  const dss = React.useRef<Array<DataSource | null>>([null, null, null])
  const [base, setBase] = React.useState<Base | null>(null)
  const [erro, setErro] = React.useState('')
  const [where, setWhere] = React.useState('1=1')
  const [whereExt, setWhereExt] = React.useState('1=1')
  const [periodo, setPeriodo] = React.useState<Periodo>('tudo')
  const [de, setDe] = React.useState(''); const [ate, setAte] = React.useState('')
  const [tiposSel, setTiposSel] = React.useState<string[]>([])
  const [valid, setValid] = React.useState<'todos' | Conf>('todos')
  const [aba, setAba] = React.useState<Aba>('tipos')
  const [buscaRua, setBuscaRua] = React.useState(''); const [buscaVz, setBuscaVz] = React.useState('')
  const [rua, setRua] = React.useState<string | null>(null)
  const [foco, setFoco] = React.useState<number | null>(null)
  const timer = React.useRef<any>(null); const seq = React.useRef(0)

  const recarregar = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const n = uds.length >= 3 ? 3 : 1
      if (dss.current.slice(0, n).some(d => !d)) return
      const sq = ++seq.current
      try {
        const [oc, rel, ext] = await Promise.all([
          buscar(dss.current[0], CAMPOS_OC),
          n === 3 ? buscar(dss.current[1], CAMPOS_REL) : Promise.resolve({ linhas: [], campos: [], dominios: {} }),
          n === 3 ? buscar(dss.current[2], CAMPOS_EXT) : Promise.resolve({ linhas: [], campos: [], dominios: {} })
        ])
        if (sq !== seq.current) return
        setBase(montarBase(oc, rel as Fonte, ext as Fonte)); setErro('')
        setWhere(String((dss.current[0] as any)?.getCurrentQueryParams?.()?.where || '1=1'))
        setWhereExt(String((dss.current[2] as any)?.getCurrentQueryParams?.()?.where || '1=1'))
      } catch (e) { if (sq === seq.current) setErro(String((e as any)?.message || e)) }
    }, 300)
  }, [uds.length])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const fx = faixa(periodo, de, ate)
  const calc = React.useMemo(() => {
    if (!base) return null
    const vz = base.vz.filter(v => dentro(v.dia, fx) && (!tiposSel.length || tiposSel.includes(v.tipoCod)) && (valid === 'todos' || v.conf === valid))
    const ext = base.ext.filter(e => dentro(e.dia, fx)); const rel = base.rel.filter(r => dentro(r.dia, fx))
    const km = ext.reduce((s, e) => s + e.km, 0); const lig = rel.reduce((s, r) => s + r.lig, 0)
    const sim = vz.filter(v => v.conf === 'sim').length; const nao = vz.filter(v => v.conf === 'nao').length
    // ruas
    const ruas = new Map<string, { nome: string, brutos: Set<string>, total: number, por: { [k in Sit]?: number } }>()
    vz.forEach(v => {
      const k = norm(v.rua); const r = ruas.get(k) || { nome: v.rua, brutos: new Set<string>(), total: 0, por: {} }
      r.total++; r.brutos.add(v.ruaBruta); r.por[v.sit] = (r.por[v.sit] || 0) + 1; ruas.set(k, r)
    })
    const listaRuas = [...ruas.values()].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome))
    // por tipo × validação
    const porTipo = new Map<string, { nome: string, sim: number, nao: number, ag: number }>()
    vz.forEach(v => { const t = porTipo.get(v.tipoCod) || { nome: v.tipo, sim: 0, nao: 0, ag: 0 }; if (v.conf === 'sim') t.sim++; else if (v.conf === 'nao') t.nao++; else t.ag++; porTipo.set(v.tipoCod, t) })
    // diária (últimos 31 dias com dados no filtro)
    const dias = new Map<string, { ap: number, sim: number, km: number, lig: number }>()
    const pd = (d: string) => { if (!dias.has(d)) dias.set(d, { ap: 0, sim: 0, km: 0, lig: 0 }); return dias.get(d) }
    vz.forEach(v => { if (v.dia) { const x = pd(v.dia); x.ap++; if (v.conf === 'sim') x.sim++ } })
    ext.forEach(e => { if (e.dia) pd(e.dia).km += e.km })
    rel.forEach(r => { if (r.dia) pd(r.dia).lig += r.lig })
    const diaria = [...dias.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-31)
    // mensal (vaz/km)
    const meses = new Map<string, { ap: number, km: number }>()
    const pm = (mm: string) => { if (!meses.has(mm)) meses.set(mm, { ap: 0, km: 0 }); return meses.get(mm) }
    vz.forEach(v => { if (v.dia) pm(v.dia.slice(0, 7)).ap++ })
    ext.forEach(e => { if (e.dia) pm(e.dia.slice(0, 7)).km += e.km })
    const mensal = [...meses.entries()].filter(([, x]) => x.km > 0).sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-12)
    // diâmetro
    const diam = new Map<string, number>()
    ext.forEach(e => { const k = e.diam ? String(e.diam) : 'n/i'; diam.set(k, (diam.get(k) || 0) + e.km) })
    const porDiam = [...diam.entries()].sort((a, b) => (a[0] === 'n/i' ? 1e9 : Number(a[0])) - (b[0] === 'n/i' ? 1e9 : Number(b[0])))
    return { vz, km, lig, sim, nao, listaRuas, porTipo: [...porTipo.values()].sort((a, b) => (b.sim + b.nao + b.ag) - (a.sim + a.nao + a.ag)), diaria, mensal, porDiam }
  }, [base, fx[0], fx[1], tiposSel.join(','), valid])

  if (uds.length < 1) return <div className='ind'><style>{CSS}</style><div className='ind-msg'>Configure as fontes de dados: OCORRÊNCIAS, RELATÓRIOS e EXTENSÃO PERCORRIDA.</div></div>

  // filtros locais também no mapa
  const partesOc: string[] = []; const partesExt: string[] = []
  if (fx[0]) { partesOc.push(`data_rel_v >= ${tsBR(fx[0])}`); partesExt.push(`data_rel_r >= ${tsBR(fx[0])}`) }
  if (fx[1]) { partesOc.push(`data_rel_v < ${tsBR(somaDias(fx[1], 1))}`); partesExt.push(`data_rel_r < ${tsBR(somaDias(fx[1], 1))}`) }
  if (tiposSel.length) partesOc.push(`(${tiposSel.map(c => c ? `Local_vaz = ${sqlTxt(c)}` : "(Local_vaz IS NULL OR Local_vaz = '')").join(' OR ')})`)
  if (valid === 'sim') partesOc.push("vaz_confirmado = 'sim'")
  if (valid === 'nao') partesOc.push("vaz_confirmado = 'nao'")
  if (valid === 'aguardando') partesOc.push("(vaz_confirmado IS NULL OR vaz_confirmado = '')")
  const junta = (w: string, ps: string[]) => ps.length ? [`(${w})`, ...ps].join(' AND ') : w
  const ocWhere = junta(where, partesOc); const extWhere = junta(whereExt, partesExt)

  const ruaSel = calc && rua ? calc.listaRuas.find(r => norm(r.nome) === rua) : null
  const destaque = ruaSel ? whereValores('endereco_vaz', [...ruaSel.brutos]) : null
  const tR = norm(buscaRua.trim()); const tV = norm(buscaVz.trim())
  const ruasVis = calc ? calc.listaRuas.filter(r => !tR || norm(r.nome).includes(tR)) : []
  const vzVis = calc ? calc.vz.filter(v => (!ruaSel || norm(v.rua) === rua) && (!tV || norm(`EF.VAZ.${v.id} ${v.rua} ${v.numero} ${v.tipo} ${v.os}`).includes(tV))).sort((a, b) => b.id - a.id) : []
  const rot = ROT_SIT(true)
  const filtrosAtivos = periodo !== 'tudo' || tiposSel.length > 0 || valid !== 'todos'
  const textoPeriodo = periodo === 'tudo' ? 'todo o período' : fx[0] || fx[1] ? `${fx[0] ? dataBR(Date.parse(`${fx[0]}T15:00:00Z`)) : 'início'} a ${fx[1] ? dataBR(Date.parse(`${fx[1]}T15:00:00Z`)) : 'hoje'}` : 'todo o período'

  const exportar = () => {
    if (!calc) return
    baixarCSV(`indicadores_pc392_${hoje()}.csv`, [
      ['Indicadores PC 392', `período: ${textoPeriodo}`], [],
      ['Extensão percorrida (km)', calc.km], ['Vazamentos apontados', calc.vz.length], ['Ligações verificadas', calc.lig],
      ['Confirmados', calc.sim], ['Não confirmados', calc.nao], ['Vazamentos por km', calc.km ? calc.vz.length / calc.km : ''],
      ['Confirmados por km', calc.km ? calc.sim / calc.km : ''], ['Assertividade (conf ÷ validados)', calc.sim + calc.nao ? calc.sim / (calc.sim + calc.nao) : ''], [],
      ['VAZAMENTOS', 'Data', 'Endereço', 'Nº', 'Tipo', 'Visível', 'Validado', 'Situação', 'OS'],
      ...vzVis.map(v => [`EF.VAZ.${v.id}`, dataBR(v.data), v.rua, v.numero, v.tipo, v.visivel, ROT_CONF[v.conf], rot[v.sit], v.os])
    ])
  }

  return (
    <div className='jimu-widget ind'>
      <style>{CSS}</style><EstiloUI />
      {[0, 1, 2].slice(0, Math.min(3, uds.length)).map(i => (
        <DataSourceComponent key={i} useDataSource={uds[i]} widgetId={props.id}
          onDataSourceCreated={(ds) => { dss.current[i] = ds; recarregar() }} onQueryRequired={() => recarregar()}
          onCreateDataSourceFailed={() => setErro('Não foi possível abrir as camadas do mapa.')} />
      ))}

      <div className='ind-top'>
        <div>
          <h2>Indicadores · PC 392 GEO D.LEAK</h2>
          <p>DV Extremo Norte II · Sabesp · {textoPeriodo}{filtrosAtivos ? ' · filtros ativos' : ''}</p>
        </div>
        <div className='ind-fil'>
          <div className='ind-f'><span>Período</span>
            <div className='ind-seg'>{([['tudo', 'Tudo'], ['mes', 'Este mês'], ['30d', '30 dias'], ['ano', 'Este ano'], ['faixa', 'Escolher…']] as Array<[Periodo, string]>).map(([k, t]) =>
              <button type='button' key={k} className={periodo === k ? 'on' : ''} onClick={() => setPeriodo(k)}>{t}</button>)}</div>
          </div>
          {periodo === 'faixa' && <div className='ind-f'><span>De / até</span>
            <div className='ind-dt'><input type='date' value={de} onChange={e => setDe(e.target.value)} aria-label='De' /><input type='date' value={ate} onChange={e => setAte(e.target.value)} aria-label='Até' /></div>
          </div>}
          <div className='ind-f'><span>Tipo de vazamento</span>
            <div className='ind-seg'>
              <button type='button' className={!tiposSel.length ? 'on' : ''} onClick={() => setTiposSel([])}>Todos</button>
              {(base?.tipos || []).slice(0, 8).map(t => <button type='button' key={t.cod || 'ni'} className={tiposSel.includes(t.cod) ? 'on' : ''}
                onClick={() => setTiposSel(s => s.includes(t.cod) ? s.filter(x => x !== t.cod) : [...s, t.cod])}><i style={{ background: corTipo(t.nome) }} />{t.nome}</button>)}
            </div>
          </div>
          <div className='ind-f'><span>Validado pelo cliente</span>
            <div className='ind-seg'>{([['todos', 'Todos'], ['sim', 'Sim'], ['nao', 'Não'], ['aguardando', 'Aguardando']] as Array<['todos' | Conf, string]>).map(([k, t]) =>
              <button type='button' key={k} className={valid === k ? 'on' : ''} onClick={() => setValid(k)}>{t}</button>)}</div>
          </div>
          {filtrosAtivos && <button type='button' className='ind-limpa' onClick={() => { setPeriodo('tudo'); setTiposSel([]); setValid('todos'); setDe(''); setAte('') }}>Limpar filtros</button>}
          <button type='button' className='ind-btn' title='Planilha (CSV) com os indicadores e a lista de vazamentos do filtro' onClick={exportar}><Icone n='baixar' s={14} /> Excel</button>
        </div>
      </div>

      {erro
        ? <div style={{ padding: 12 }}><ErroCaixa msg={erro} onTentar={recarregar} /></div>
        : !calc
            ? <div style={{ padding: 12 }}><Esqueleto tipo='cartoes' linhas={1} /><Esqueleto linhas={8} /></div>
            : <>
              <div className='ind-kpis'>
                <div className='ind-k' style={{ '--c': T.navy } as any}><span className='ic'>{IC.km}</span><div><div className='t'>Extensão percorrida</div><div className='v'>{fmt(calc.km, 0)} <small style={{ fontSize: 13 }}>km</small></div><div className='s'>rede varrida pelas equipes</div></div></div>
                <div className='ind-k' style={{ '--c': S.total } as any}><span className='ic'>{IC.vaz}</span><div><div className='t'>Vazamentos apontados</div><div className='v'>{fmt(calc.vz.length)}</div><div className='s'>indícios encontrados</div></div></div>
                <div className='ind-k' style={{ '--c': '#0e7c86' } as any}><span className='ic'>{IC.casa}</span><div><div className='t'>Ligações verificadas</div><div className='v'>{fmt(calc.lig)}</div><div className='s'>soma dos relatórios diários</div></div></div>
                <div className='ind-k' style={{ '--c': S.confirmado } as any}><span className='ic'>{IC.ok}</span><div><div className='t'>Vazamentos confirmados</div><div className='v'>{fmt(calc.sim)}</div><div className='s'><b style={{ color: T.red }}>⊖ {fmt(calc.nao)}</b> não confirmados · {fmt(calc.vz.length - calc.sim - calc.nao)} aguardando</div></div></div>
                <div className='ind-k' style={{ '--c': '#7c3aed' } as any}><span className='ic'>{IC.graf}</span><div><div className='t'>Índice de vazamento por km</div><div className='v'>{calc.km ? fmt(calc.vz.length / calc.km, 2) : '—'}</div><div className='s'>apontados ÷ km percorridos</div></div></div>
                <div className='ind-k' style={{ '--c': '#d97706' } as any}><span className='ic'>{IC.caixa}</span><div><div className='t'>Índice por confirmação</div><div className='v'>{calc.km ? fmt(calc.sim / calc.km, 2) : '—'}</div><div className='s'>confirmados ÷ km percorridos</div></div></div>
                <div className='ind-k' style={{ '--c': '#15803d' } as any}><span className='ic'>{IC.alvo}</span><div><div className='t'>Assertividade</div><div className='v'>{calc.sim + calc.nao ? `${fmt(calc.sim / (calc.sim + calc.nao) * 100, 0)}%` : '—'}</div><div className='s'>confirmados ÷ validados pelo cliente</div></div></div>
              </div>
              <div className='ind-leg' style={{ marginTop: -4 }}>
                <b>Como ler:</b><span>km e ligações seguem só o <b style={{ color: T.text }}>período</b> (não têm tipo nem validação)</span>
                <span>· os demais seguem todos os filtros</span><span>· "validados" = confirmados + não confirmados</span><span>· o filtro do cabeçalho do app também vale aqui</span>
              </div>

              <div className='ind-main'>
                <div className='ind-card'>
                  <div className='ind-h'>Ruas com mais vazamentos <small>{fmt(ruasVis.length)}</small></div>
                  <input className='ind-busca' placeholder='Pesquisar rua…' value={buscaRua} onChange={e => setBuscaRua(e.target.value)} />
                  <div className='ind-scroll'>
                    {ruasVis.slice(0, 300).map((r, k) => {
                      const sel = rua === norm(r.nome)
                      return (
                        <button type='button' key={r.nome} className={`ind-rua ${sel ? 'sel' : ''}`} onClick={() => { setFoco(null); setRua(sel ? null : norm(r.nome)) }}
                          title={ORDEM_SIT.filter(s => r.por[s]).map(s => `${rot[s]}: ${r.por[s]}`).join(' · ')}>
                          <span className={`o ${k < 3 ? 'top' : ''}`}>{k + 1}</span><span className='n'>{r.nome}</span><span className='x'>{fmt(r.total)}</span>
                          <Barra por={r.por} />
                        </button>
                      )
                    })}
                    {!ruasVis.length && <div className='ind-nota'>Nenhuma rua encontrada.</div>}
                  </div>
                  <div className='ind-leg'><b>Barra:</b>{ORDEM_SIT.map(s => <span key={s}><i style={{ background: COR_SIT[s] }} />{rot[s]}</span>)}</div>
                </div>

                <div className='ind-card'>
                  <div className='ind-h'>Lista de vazamentos <small>{fmt(vzVis.length)}</small></div>
                  {ruaSel && <div className='ind-foco' style={{ margin: '0 0 6px' }}><span><Icone n='pino' s={13} /> <b>{ruaSel.nome}</b></span><button type='button' onClick={() => { setRua(null); setFoco(null) }}><Icone n='fechar' s={11} /> Todas</button></div>}
                  <input className='ind-busca' placeholder='Pesquisar EF.VAZ, rua, OS…' value={buscaVz} onChange={e => setBuscaVz(e.target.value)} />
                  <div className='ind-scroll'>
                    {vzVis.slice(0, 300).map(v => (
                      <button type='button' key={v.id} className={`ind-vz ${foco === v.id ? 'sel' : ''}`} onClick={() => setFoco(foco === v.id ? null : v.id)} title='Ver no mapa'>
                        <span className='id'>EF.VAZ.{v.id}</span>
                        <span className='ind-tag' style={{ color: COR_SIT[v.sit], background: `${COR_SIT[v.sit]}1a` }}>{rot[v.sit]}</span>
                        <span className='m'><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: corTipo(v.tipo), marginRight: 4 }} />{v.tipo}{v.visivel ? ` | ${v.visivel}` : ''} · {dataBR(v.data)}</span>
                        <span className='m'>{v.rua}{v.numero ? `, ${v.numero}` : ''}{v.os ? ` · OS ${v.os}` : ''}</span>
                      </button>
                    ))}
                    {vzVis.length > 300 && <div className='ind-nota' style={{ padding: 6 }}>Mostrando os 300 mais recentes de {fmt(vzVis.length)}. Use a pesquisa ou escolha uma rua.</div>}
                    {!vzVis.length && <div className='ind-nota'>Nenhum vazamento no filtro.</div>}
                  </div>
                  <div className='ind-leg'><b>Legenda:</b><span>● cor = tipo</span><span>· etiqueta = situação</span><span>· clique para ver no mapa</span></div>
                </div>

                <div className='ind-card'>
                  <div className='ind-abas' role='tablist'>
                    {([['tipos', 'Apontados × validados'], ['diaria', 'Produção diária'], ['vazkm', 'Vaz / km por mês'], ['diametro', 'Ø Rede por extensão']] as Array<[Aba, string]>).map(([k, t]) =>
                      <button type='button' role='tab' aria-selected={aba === k} key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{t}</button>)}
                  </div>
                  {aba === 'tipos' && (calc.porTipo.length
                    ? <>
                      <Barras empilhado cem cores={[COR_CONF.sim, COR_CONF.nao, COR_CONF.aguardando]} rotY='% dos apontados do tipo'
                        pontos={calc.porTipo.map(t => ({ x: t.nome, rot: t.nome.length > 12 ? t.nome.replace(/ (?=\S+$)/, '\n') : t.nome, vals: [t.sim, t.nao, t.ag], tip: [['Apontados', fmt(t.sim + t.nao + t.ag)], [ROT_CONF.sim, `${fmt(t.sim)} · ${pct(t.sim, t.sim + t.nao + t.ag)}`, COR_CONF.sim], [ROT_CONF.nao, fmt(t.nao), COR_CONF.nao], [ROT_CONF.aguardando, fmt(t.ag), COR_CONF.aguardando], ['Assertividade', pct(t.sim, t.sim + t.nao)]] }))} />
                      <div className='ind-leg'><b>Legenda:</b>{(['sim', 'nao', 'aguardando'] as Conf[]).map(c => <span key={c}><i style={{ background: COR_CONF[c] }} />{ROT_CONF[c]}</span>)}<span>· número no topo = total apontado do tipo · dentro da barra = quantidade</span></div>
                    </>
                    : <div className='ind-msg'>Sem vazamentos no filtro.</div>)}
                  {aba === 'diaria' && (calc.diaria.length
                    ? <>
                      <Barras cores={[S.total, S.confirmado]} rotY='vazamentos por dia'
                        pontos={calc.diaria.map(([d, x]) => ({ x: d, rot: `${d.slice(8, 10)}/${d.slice(5, 7)}`, vals: [x.ap, x.sim], tip: [['Apontados', fmt(x.ap), S.total], ['Confirmados', fmt(x.sim), S.confirmado], ['Km percorridos', fmt(x.km, 1)], ['Ligações verificadas', fmt(x.lig)], ['Vaz / km', x.km ? fmt(x.ap / x.km, 2) : '—']] }))} />
                      <div className='ind-leg'><b>Legenda:</b><span><i style={{ background: S.total }} />Apontados no dia</span><span><i style={{ background: S.confirmado }} />Já confirmados</span><span>· últimos {calc.diaria.length} dias com produção · passe o mouse para km e ligações</span></div>
                    </>
                    : <div className='ind-msg'>Sem produção no período.</div>)}
                  {aba === 'vazkm' && (calc.mensal.length
                    ? <>
                      <Barras linha cores={['#7c3aed']} rotY='vazamentos por km'
                        pontos={calc.mensal.map(([mm, x]) => ({ x: mm, rot: rotuloMes(mm), vals: [x.km ? x.ap / x.km : 0], tip: [['Vaz / km', x.km ? fmt(x.ap / x.km, 2) : '—', '#7c3aed'], ['Apontados', fmt(x.ap)], ['Km percorridos', fmt(x.km, 1)]] }))} />
                      <div className='ind-leg'><b>Legenda:</b><span><i style={{ background: '#7c3aed' }} />apontados no mês ÷ km percorridos no mês</span><span>· quanto maior, mais vazamentos por km varrido</span><span>· meses sem km ficam de fora</span></div>
                    </>
                    : <div className='ind-msg'>Sem km registrado no período.</div>)}
                  {aba === 'diametro' && (calc.porDiam.length
                    ? <>
                      <Barras cores={[T.navy]} rotY='km percorridos'
                        pontos={calc.porDiam.map(([d, km]) => ({ x: d, rot: d === 'n/i' ? 'Não inf.' : `Ø ${d}`, vals: [km], tip: [['Km percorridos', fmt(km, 1), T.navy], ['Do total', pct(km, calc.km)]] }))} />
                      <div className='ind-leg'><b>Legenda:</b><span><i style={{ background: T.navy }} />km de rede percorrida por diâmetro (mm)</span><span>· campo Ø Rede da camada EXTENSÃO PERCORRIDA</span></div>
                    </>
                    : <div className='ind-msg'>Sem extensão percorrida no período.</div>)}
                </div>

                <div className='ind-card ind-mapa'>
                  <div className='ind-h'>Mapa · PC 392 DV Extremo Norte II <small>segue os filtros</small></div>
                  {foco !== null && <div className='ind-foco'><span><Icone n='pino' s={13} /> EF.VAZ.{foco}</span><button type='button' onClick={() => setFoco(null)}><Icone n='fechar' s={11} /> Fechar</button></div>}
                  <div className='ind-mapa-c'>
                    <MapaPC392 webmap={webmap} temOS ocWhere={ocWhere} extWhere={extWhere} destaque={destaque} focoId={foco}
                      tipos={(base?.tipos || []).map(t => t.nome)}
                      onPonto={p => { const k = norm((p.endereco || '').trim().replace(/\s+/g, ' ')); if (calc.listaRuas.some(r => norm(r.nome) === k)) { setFoco(null); setRua(k) } }} />
                  </div>
                </div>
              </div>
            </>}
    </div>
  )
}
