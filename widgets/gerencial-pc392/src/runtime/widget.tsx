import { React, type AllWidgetProps, DataSourceComponent, type DataSource, type IMUseDataSource } from 'jimu-core'
import { buscar, fmt, pct, T, S, FONTE, baixarCSV, imprimirPainel, filtroAtual, dia, dataBR } from 'widgets/shared-code/pc392'
import { calcular, kpisDoMes, ORDEM_SIT, type Resumo, type Mes, type Rua, type Setor, type RelatorioLinha, type RuaLinha } from './calc'
import { MapaPC392, COR_SIT, ROT_SIT, corTipo, whereValores } from 'widgets/shared-code/mapa-pc392'
import { Icone, Esqueleto, ErroCaixa, EstiloUI, Tendencia, SeloMeta, corMeta, UI_CSS } from 'widgets/shared-code/ui-pc392'

// Visão gerencial PC 392, organizada em 3 faixas:
//  1. Funil (apontados → com OS → confirmados → reparados) + km e vazamentos por km
//  2. Mapa (vazamentos por situação, com o filtro do cabeçalho) + ruas com mais vazamentos (clique = destaca no mapa)
//  3. Evolução mensal (gráfico + explicação + tabela mês a mês), destaques automáticos, tipo e setor detalhado
// useDataSources (ordem fixa no config): 0 = OCORRÊNCIAS, 1 = RELATÓRIOS, 2 = EXTENSÃO PERCORRIDA.
// config.metas.apontadosMes (opcional): linha de meta. config.webmapItemId (opcional): mapa de fundo.

const CAMPOS = [
  ['objectid', 'data_rel_v', 'endereco_vaz', 'Num_imovel_vaz', 'planta_v', 'Local_vaz', 'vaz_confirmado', 'vaz_repaarado', 'tipo_vaz', 'regional', 'subsetor_abastecimento_v', 'num_os', 'status_os', 'parentglobalid'],
  ['objectid', 'globalid', 'data_relatorio', 'lider_tecnico', 'ligacao_total', 'planta', 'equipe_1', 'turno_executado', 'extensao_total', 'subsetor_abastecimento'],
  ['data_rel_r', 'km_percorrido', 'lider_tecnico_r']
]
const WEBMAP = '699d64937a184cf89462f290d1a8e6c7'

const CSS = `
.gpc{height:100%;width:100%;overflow:auto;background:${T.bg};font-family:${FONTE};color:${T.text};box-sizing:border-box;padding:12px}
.gpc *{box-sizing:border-box}
.gpc-grid{display:grid;gap:12px;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:min-content}
.gpc-card{background:#fff;border:1px solid ${T.border};border-radius:12px;box-shadow:0 1px 2px rgba(16,24,40,.05);padding:14px 16px;min-width:0;break-inside:avoid}
.gpc-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:0 0 10px;flex-wrap:wrap}
.gpc-h b{font-size:14px;font-weight:700;color:${T.navy}}
.gpc-h small{font-size:11px;color:${T.muted}}
.gpc-nota{font-size:11px;color:${T.muted};margin-top:8px}
.gpc-msg{display:flex;align-items:center;justify-content:center;height:100%;color:${T.muted};font-size:13px}
.gpc-i{display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;font-size:10px;font-weight:700;font-style:normal;cursor:help;margin-left:5px;vertical-align:1px;background:#eef2f5;color:${T.muted}}

/* cabeçalho */
.gpc-top{grid-column:span 12;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:2px 2px 0}
.gpc-top h2{margin:0;font-size:19px;color:${T.navy}}
.gpc-top p{margin:2px 0 0;font-size:12px;color:${T.muted}}
.gpc-top p b{color:${T.text};font-weight:600}
.gpc-acoes{display:flex;gap:8px}
.gpc-btn{display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid ${T.border};border-radius:8px;padding:7px 12px;font:inherit;font-size:12px;font-weight:600;color:${T.navy};cursor:pointer}
.gpc-btn:hover{border-color:${T.navy}}
.gpc-btn svg{width:14px;height:14px}

/* funil */
.gpc-funil{grid-column:span 12;display:flex;align-items:stretch;gap:0;overflow-x:auto;width:100%}
.gpc-k{flex:1;min-width:150px;background:#fff;border:1px solid ${T.border};border-radius:12px;padding:12px 14px;position:relative;overflow:hidden}
.gpc-k:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.gpc-k .t{font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${T.muted}}
.gpc-k .v{font-size:28px;font-weight:700;line-height:1.1;margin-top:4px;font-variant-numeric:tabular-nums}
.gpc-k .s{font-size:12px;color:${T.muted};margin-top:3px}
.gpc-k .s b{font-weight:600}
.gpc-seta{flex:none;width:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:1px}
.gpc-seta b{font-size:14px;color:${T.navy};font-variant-numeric:tabular-nums}
.gpc-seta svg{width:40px;height:10px}
.gpc-seta small{font-size:10px;color:${T.muted};line-height:1.15}
.gpc-sep{flex:none;width:12px}

/* mapa + ruas */
.gpc-main{grid-column:span 12;display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:12px;height:max(540px,calc(100vh - 330px))}
.gpc-mapa{display:flex;flex-direction:column;padding:12px}
.gpc-leg{display:flex;flex-wrap:wrap;gap:6px}
.gpc-chip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;border:1px solid ${T.border};border-radius:999px;padding:3px 10px;background:#fff;color:${T.text}}
.gpc-chip i{width:9px;height:9px;border-radius:50%;display:inline-block}
.gpc-chip b{font-variant-numeric:tabular-nums}
.gpc-foco{display:flex;align-items:center;gap:8px;background:${T.navy};color:#fff;border-radius:8px;padding:6px 10px;font-size:12px;margin-bottom:8px}
.gpc-foco button{margin-left:auto;border:0;background:rgba(255,255,255,.16);color:#fff;border-radius:6px;padding:3px 9px;font:inherit;font-size:12px;cursor:pointer}
.gpc-mapa-c{flex:1;min-height:0}
.gpc-ruas{display:flex;flex-direction:column;padding:12px 12px 8px;min-height:0}
.gpc-dim{display:flex;background:#eef2f5;border-radius:8px;padding:3px;gap:2px}
.gpc-dim button{border:0;background:none;border-radius:6px;padding:4px 12px;font:inherit;font-size:12px;color:${T.muted};cursor:pointer}
.gpc-dim button.on{background:#fff;color:${T.navy};font-weight:600;box-shadow:0 1px 2px rgba(16,24,40,.12)}
.gpc-tps{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:5px;font-size:11.5px;color:${T.muted}}
.gpc-tps i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px}
.gpc-tps b{color:${T.text};font-variant-numeric:tabular-nums}
.gpc-mx{width:100%;border-collapse:separate;border-spacing:3px;font-size:12px}
.gpc-mx th{font-size:11px;font-weight:600;color:${T.muted};text-align:center;padding:2px 4px;white-space:nowrap}
.gpc-mx th.p{text-align:left}
.gpc-mx td{text-align:center;border-radius:5px;padding:5px 4px;font-variant-numeric:tabular-nums;min-width:44px}
.gpc-mx td.p{text-align:left;font-weight:600;white-space:nowrap;max-width:180px;overflow:hidden;text-overflow:ellipsis;cursor:pointer;color:${T.navy}}
.gpc-mx td.t{font-weight:700}
.gpc-busca{width:100%;height:32px;border:1px solid ${T.border};border-radius:8px;padding:0 10px;font:inherit;font-size:13px;margin-bottom:8px;background:#f7f9fb}
.gpc-busca:focus{outline:none;border-color:${T.accent};background:#fff}
.gpc-lista{flex:1;overflow:auto;margin:0 -4px;padding:0 4px}
.gpc-rua{display:block;width:100%;border:0;background:none;text-align:left;font:inherit;color:inherit;padding:8px 8px;border-radius:8px;cursor:pointer}
.gpc-rua:hover{background:#f3f6f9}
.gpc-rua.sel{background:#eaf1f6;box-shadow:inset 3px 0 0 ${T.navy}}
.gpc-rua .l{display:flex;align-items:center;gap:8px;font-size:12.5px}
.gpc-rua .o{flex:none;width:22px;height:22px;border-radius:6px;background:#f1f4f7;color:${T.muted};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.gpc-rua .o.top{background:${T.navy};color:#fff}
.gpc-rua .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.gpc-rua .x{font-weight:700;font-variant-numeric:tabular-nums}
.gpc-pilha{display:flex;height:6px;border-radius:3px;overflow:hidden;background:#eef2f5;margin:6px 0 0 30px;gap:1px}
.gpc-pilha span{height:100%}
.gpc-vaz{margin:4px 0 6px 30px;border-left:2px solid #e3e9ee;padding-left:8px;display:flex;flex-direction:column;gap:2px}
.gpc-vaz button{display:flex;align-items:center;gap:8px;border:0;background:none;padding:4px 6px;border-radius:6px;font:inherit;font-size:12px;color:inherit;cursor:pointer;text-align:left}
.gpc-vaz button:hover,.gpc-vaz button.foco{background:#f3f6f9}
.gpc-vaz .id{font-weight:700;white-space:nowrap}
.gpc-vaz .m{color:${T.muted};flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gpc-tag{font-size:10.5px;font-weight:700;border-radius:999px;padding:1px 8px;white-space:nowrap}

/* gráfico mensal */
.gpc-ch{position:relative}
.gpc-ch svg text{font-family:${FONTE}}
.gpc-tip{position:absolute;pointer-events:none;background:#fff;border:1px solid ${T.border};border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.14);padding:8px 10px;font-size:12px;min-width:170px;z-index:2}
.gpc-tip .m{font-weight:700;margin-bottom:4px;color:${T.navy}}
.gpc-tip .r{display:flex;justify-content:space-between;gap:12px;line-height:1.6}
.gpc-tip .r span{color:${T.muted}}
.gpc-tip .r i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px}
.gpc-legm{display:flex;gap:14px;font-size:11px;color:${T.muted};flex-wrap:wrap}
.gpc-legm i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.gpc-legb{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;font-size:11px;color:${T.muted};margin:6px 0 8px;padding:6px 8px;background:#f7f9fb;border-radius:6px}
.gpc-legb>b{color:${T.text};font-weight:600;margin-right:2px}
.gpc-legb i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.gpc-legb .esc{display:inline-block;width:70px;height:10px;border-radius:3px;vertical-align:-1px;margin:0 5px}
.gpc-legc{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:3px 14px;font-size:11px;color:${T.muted};margin:8px 0 2px;padding:8px 10px;background:#f7f9fb;border-radius:6px}
.gpc-legc b{color:${T.text}}

/* destaques e rankings */
.gpc-ins{display:flex;flex-direction:column;gap:10px}
.gpc-in{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45}
.gpc-in .ic{flex:none;width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;background:#eef3f7;color:${T.navy}}
.gpc-rk{display:flex;flex-direction:column;gap:9px}
.gpc-ri{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:4px 10px;align-items:center;font-size:12px}
.gpc-ri .o{width:20px;height:20px;border-radius:6px;background:#f1f4f7;color:${T.muted};font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center}
.gpc-ri .o.top{background:${T.navy};color:#fff}
.gpc-ri .n{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gpc-ri .x{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.gpc-ri .x small{font-weight:400;color:${T.muted};margin-left:4px}
.gpc-ri .b{grid-column:2 / 4;height:6px;border-radius:3px;background:#eef2f5;overflow:hidden}
.gpc-ri .b div{height:100%;border-radius:3px}
.gpc-ri .sub{grid-column:2 / 4;font-size:11px;color:${T.muted};margin-top:-2px}
.gpc-exp{font-size:12px;line-height:1.5;color:${T.text};background:#f7f9fb;border:1px solid #edf1f4;border-radius:8px;padding:6px 10px;margin:0 0 10px}
.gpc-exp summary{cursor:pointer;font-weight:600;color:${T.navy};font-size:11.5px;list-style:none;display:flex;align-items:center;gap:6px}
.gpc-exp summary::-webkit-details-marker{display:none}
.gpc-exp summary:before{content:'';width:0;height:0;border-left:5px solid ${T.navy};border-top:4px solid transparent;border-bottom:4px solid transparent;transition:transform .15s}
.gpc-exp[open] summary:before{transform:rotate(90deg)}
.gpc-exp[open] summary{margin-bottom:6px}
.gpc-tl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.gpc-idx{grid-column:span 12;display:flex;gap:6px;flex-wrap:wrap;position:sticky;top:-12px;z-index:3;background:${T.bg};padding:6px 0}
.gpc-idx button{border:1px solid ${T.border};background:#fff;border-radius:999px;padding:4px 12px;font:inherit;font-size:12px;color:${T.navy};cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.gpc-idx button:hover{border-color:${T.navy};background:#f3f6f9}
.gpc-exp b{color:${T.navy}}
.gpc-tab{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.gpc-tab th{font-size:10.5px;font-weight:700;color:${T.muted};text-transform:uppercase;letter-spacing:.03em;text-align:right;padding:6px 8px;border-bottom:1px solid ${T.border};white-space:nowrap;position:sticky;top:0;background:#fff}
.gpc-tab th:first-child,.gpc-tab td:first-child{text-align:left}
.gpc-tab td{text-align:right;padding:6px 8px;border-bottom:1px solid #f0f3f6;white-space:nowrap}
.gpc-tab td.l{text-align:left;white-space:normal;color:${T.muted};font-size:11.5px;min-width:150px}
.gpc-tab tr.atual td{background:#fbfcfd;font-style:italic}
.gpc-tab tr.tot td{font-weight:700;border-top:2px solid ${T.border};border-bottom:0}
.gpc-tab .up{color:#15803d;font-size:11px}.gpc-tab .dn{color:${T.red};font-size:11px}
.gpc-tabw{overflow-x:auto;margin-top:12px}
.gpc-tps2{display:flex;flex-wrap:wrap;gap:2px 8px}
.gpc-tps2 i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:3px}
.gpc-st{display:flex;flex-direction:column;gap:10px}
.gpc-se{border:1px solid #edf1f4;border-radius:10px;padding:10px 12px}
.gpc-se .cab{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.gpc-se .cab b{font-size:14px;color:${T.navy}}
.gpc-se .cab .q{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums}
.gpc-se .cab small{color:${T.muted};font-size:11.5px}
.gpc-se .num{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:8px}
.gpc-se .num div{font-size:11px;color:${T.muted}}
.gpc-se .num b{display:block;font-size:15px;color:${T.text};font-variant-numeric:tabular-nums}
.gpc-se .pilha{display:flex;height:8px;border-radius:4px;overflow:hidden;background:#eef2f5;margin-top:8px;gap:1px}
.gpc-se .rod{font-size:11.5px;color:${T.muted};margin-top:6px;display:flex;flex-wrap:wrap;gap:4px 12px}
.gpc-rl-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px}
.gpc-rl-bar .gpc-busca{flex:1;min-width:200px;margin:0}
.gpc-rl-bar select{height:32px;border:1px solid ${T.border};border-radius:8px;padding:0 8px;font:inherit;font-size:12.5px;background:#fff;color:${T.text}}
.gpc-rl-bar label{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:${T.muted};cursor:pointer;white-space:nowrap}
.gpc-rl-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin-bottom:10px}
.gpc-rl-res div{border:1px solid #edf1f4;border-radius:8px;padding:7px 10px;font-size:11px;color:${T.muted};background:#fafbfc}
.gpc-rl-res b{display:block;font-size:17px;color:${T.navy};font-variant-numeric:tabular-nums;margin-top:1px}
.gpc-rl{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.gpc-rl thead th{background:${T.navy};color:#fff;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.03em;padding:8px;text-align:right;white-space:nowrap;position:sticky;top:0;z-index:1}
.gpc-rl thead th.e{text-align:left}
.gpc-rl thead th:first-child{border-top-left-radius:8px}.gpc-rl thead th:last-child{border-top-right-radius:8px}
.gpc-rl thead th button{all:unset;cursor:pointer}
.gpc-rl thead th i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;border:1px solid rgba(255,255,255,.7)}
.gpc-rl td{padding:7px 8px;border-bottom:1px solid #edf1f4;text-align:right;white-space:nowrap}
.gpc-rl td.e{text-align:left;max-width:200px;overflow:hidden;text-overflow:ellipsis}
.gpc-rl tbody tr:nth-child(even) td{background:#f8fafc}
.gpc-rl tbody tr{cursor:pointer}
.gpc-rl tbody tr:hover td{background:#eef4f8}
.gpc-rl tbody tr.sel td{background:#e3eef6;box-shadow:inset 0 1px 0 ${T.navy},inset 0 -1px 0 ${T.navy}}
.gpc-rl td .z{color:#c3ccd5}
.gpc-rl td.v{font-weight:700;color:${T.navy}}
.gpc-rl tfoot td{font-weight:700;border-top:2px solid ${T.navy};border-bottom:0;background:#f3f6f9;padding:8px}
.gpc-nr{display:inline-block;font-family:ui-monospace,Consolas,monospace;font-weight:700;font-size:11.5px;color:${T.navy};background:#eaf1f6;border:1px solid #d5e2ec;border-radius:5px;padding:1px 7px}
.gpc-pag{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;font-size:12px;color:${T.muted};flex-wrap:wrap}
.gpc-pag div{display:flex;gap:6px}
.gpc-pag button{border:1px solid ${T.border};background:#fff;border-radius:6px;padding:4px 10px;font:inherit;font-size:12px;color:${T.navy};cursor:pointer}
.gpc-pag button:disabled{opacity:.4;cursor:default}
.gpc-rod{grid-column:span 12;font-size:11px;color:${T.muted};text-align:right}
@media (max-width:1100px){.gpc-main{grid-template-columns:1fr;height:auto}.gpc-mapa{height:460px}.gpc-ruas{height:460px}.gpc-w8,.gpc-w4{grid-column:span 12!important}}
@media (max-width:640px){.gpc{padding:8px}.gpc-funil{flex-direction:column;overflow:visible}.gpc-seta{width:auto;flex-direction:row;gap:8px;padding:2px 0}.gpc-seta svg{transform:rotate(90deg);width:18px}.gpc-sep{height:8px}.gpc-k{min-width:0}.gpc-idx{flex-wrap:nowrap;overflow-x:auto}.gpc-idx button{flex:none}.gpc-se .num{grid-template-columns:repeat(2,minmax(0,1fr))}.gpc-top h2{font-size:17px}.gpc-acoes{width:100%}.gpc-acoes .gpc-btn{flex:1;justify-content:center}}
@media print{.gpc{overflow:visible;height:auto}.gpc-acoes,.gpc-mapa,.gpc-busca,.gpc-idx,.gpc-rl-bar,.gpc-pag div{display:none}.gpc-rl thead th{position:static}.gpc-main{grid-template-columns:1fr;height:auto}.gpc-lista{overflow:visible}}
`

const mesAtual = () => (dia(Date.now()) || '').slice(0, 7)
function useLargura (ref: React.RefObject<HTMLElement>) {
  const [w, setW] = React.useState(600)
  React.useEffect(() => {
    if (!ref.current) return
    const ro = new (window as any).ResizeObserver((e: any) => { const x = Math.floor(e[0].contentRect.width); if (x > 0) setW(x) })
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [ref])
  return w
}
const passo = (max: number) => { const bruto = max / 4; const p = Math.pow(10, Math.floor(Math.log10(Math.max(bruto, 1)))); return ([1, 2, 2.5, 5, 10].find(k => k * p >= bruto) || 10) * p }
const barra = (x: number, y: number, w: number, h: number) => { if (h <= 0) return ''; const r = Math.min(4, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z` }
const Info = ({ t }: { t: string }) => <i className='gpc-i' title={t}>i</i>
/** Legenda das cores de situação (as mesmas do mapa). Mostra só as situações presentes. */
const LegSit = ({ temOS, presentes, titulo = 'Cores da barra:' }: { temOS: boolean, presentes?: { [k: string]: number }, titulo?: string }) => {
  const rot = ROT_SIT(temOS)
  const lista = ORDEM_SIT.filter(s => !presentes || presentes[s])
  return <div className='gpc-legb'><b>{titulo}</b>{lista.map(s => <span key={s}><i style={{ background: COR_SIT[s] }} />{rot[s]}</span>)}<span>· largura = proporção</span></div>
}
const variacao = (a: number, b: number) => { if (!b) return null; const v = (a - b) / b * 100; return { v, txt: `${v >= 0 ? '▲' : '▼'} ${fmt(Math.abs(v), 0)}%`, cor: Math.abs(v) < 0.5 ? T.muted : v > 0 ? '#15803d' : T.red } }

// ---------- gráfico mensal ----------
function Mensal ({ mensal, meta }: { mensal: Mes[], meta: number }) {
  const caixa = React.useRef<HTMLDivElement>(null)
  const W = useLargura(caixa)
  const [hov, setHov] = React.useState<number | null>(null)
  const H = 236; const m = { l: 40, r: 10, t: 18, b: 32 }
  const iw = W - m.l - m.r; const ih = H - m.t - m.b
  const maxV = Math.max(1, meta || 0, ...mensal.map(x => Math.max(x.apontados, x.confirmados)))
  const st = passo(maxV); const topo = Math.ceil(maxV / st) * st
  const y = (v: number) => m.t + ih - (v / topo) * ih
  const gw = iw / Math.max(1, mensal.length)
  const bw = Math.min(26, Math.max(6, (gw - 14) / 2))
  const atual = mesAtual()
  const ticks: number[] = []; for (let v = 0; v <= topo + 0.001; v += st) ticks.push(v)
  const h = hov !== null ? mensal[hov] : null
  return (
    <div className='gpc-ch' ref={caixa} onMouseLeave={() => setHov(null)}>
      <svg width='100%' height={H} viewBox={`0 0 ${W} ${H}`} role='img' aria-label='Apontados e confirmados por mês'>
        <defs>{[['gpc-h-tot', S.total], ['gpc-h-conf', S.confirmado]].map(([id, c]) => <pattern key={id} id={id} width='6' height='6' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'><rect width='6' height='6' fill={c} /><line x1='0' y1='0' x2='0' y2='6' stroke='#fff' strokeWidth='2.2' /></pattern>)}</defs>
        {ticks.map(v => <g key={v}><line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#c9d2da' : '#f3f5f7'} /><text x={m.l - 8} y={y(v) + 3.5} textAnchor='end' fontSize='10' fill='#9aa5b1'>{fmt(v)}</text></g>)}
        {mensal.map((x, i) => {
          const cx = m.l + gw * i + gw / 2; const parcial = x.mes === atual; const sel = hov === i
          const ultimo = i === mensal.length - 1; const realce = ultimo || sel
          const op = sel || ultimo ? 1 : hov !== null ? 0.45 : 0.72
          // ponto de meta: verde ≥ meta, âmbar ≥ 80%, vermelho abaixo (mês em andamento usa a projeção)
          const hojeD = Number((dia(Date.now()) || '01').slice(8, 10)); const diasM = new Date(Number(x.mes.slice(0, 4)), Number(x.mes.slice(5, 7)), 0).getDate()
          const cm = meta > 0 ? corMeta(parcial ? x.apontados / Math.max(1, hojeD) * diasM : x.apontados, meta) : null
          return (
            <g key={x.mes} onMouseEnter={() => setHov(i)}>
              <rect x={m.l + gw * i} y={m.t} width={gw} height={ih} fill={sel ? '#f3f6f9' : 'transparent'} />
              <g opacity={op}>
                <path d={barra(cx - bw - 1, y(x.apontados), bw, y(0) - y(x.apontados))} fill={parcial ? 'url(#gpc-h-tot)' : S.total} />
                <path d={barra(cx + 1, y(x.confirmados), bw, y(0) - y(x.confirmados))} fill={parcial ? 'url(#gpc-h-conf)' : S.confirmado} />
              </g>
              <text x={cx} y={H - 10} textAnchor='middle' fontSize='10.5' fill={sel || realce ? T.text : T.muted} fontWeight={sel || ultimo ? 700 : 400}>{x.rotulo}{parcial ? '*' : ''}</text>
              {cm && <circle cx={cx} cy={H - 3} r={2.6} fill={cm}><title>{parcial ? 'Projeção do mês vs meta' : 'Resultado do mês vs meta'}</title></circle>}
              {(gw >= 40 || ultimo || sel) && <text x={cx - bw / 2 - 1} y={y(x.apontados) - 5} textAnchor='middle' fontSize={ultimo || sel ? 10.5 : 9.5} fontWeight={ultimo || sel ? 700 : 500} fill={ultimo || sel ? T.text : T.muted}>{fmt(x.apontados)}</text>}
            </g>
          )
        })}
        {meta > 0 && <g pointerEvents='none'><line x1={m.l} x2={W - m.r} y1={y(meta)} y2={y(meta)} stroke={T.text} strokeWidth='1.5' strokeDasharray='5 4' /><rect x={W - m.r - 74} y={y(meta) - 17} width='74' height='15' rx='4' fill='#fff' /><text x={W - m.r - 2} y={y(meta) - 6} textAnchor='end' fontSize='10' fontWeight='700' fill={T.text}>Meta {fmt(meta)}</text></g>}
      </svg>
      {h && hov !== null && (
        <div className='gpc-tip' style={{ left: Math.min(Math.max(0, m.l + gw * hov + gw / 2 - 85), W - 180), top: 0 }}>
          <div className='m'>{h.rotulo}{h.mes === atual ? ' · mês em andamento' : ''}</div>
          <div className='r'><span><i style={{ background: S.total }} />Apontados</span><b>{fmt(h.apontados)}</b></div>
          <div className='r'><span><i style={{ background: S.confirmado }} />Confirmados</span><b>{fmt(h.confirmados)} · {pct(h.confirmados, h.apontados)}</b></div>
          <div className='r'><span><i style={{ background: S.reparado }} />Reparados</span><b>{fmt(h.reparados)}</b></div>
          <div className='r'><span>Km percorridos</span><b>{fmt(h.km, 1)}</b></div>
          {meta > 0 && <div className='r'><span>Da meta</span><b>{pct(h.apontados, meta)}</b></div>}
        </div>
      )}
    </div>
  )
}

// ---------- destaques ----------
const IC_DEST: { [k: string]: [string, string?] } = { '◷': ['relogio'], '▲': ['grafico', '#15803d'], '▼': ['grafico', '#dc2626'], '⌖': ['pino'], '!': ['alerta', '#d97706'], '◆': ['losango'], '▦': ['setor'] }
const LEG_DEST: { [k: string]: string } = { '◷': 'mês atual', '▲': 'subiu', '▼': 'caiu', '⌖': 'rua', '!': 'atenção', '◆': 'tipo', '▦': 'setor' }
function destaques (r: Resumo, meta: number): Array<[string, any]> {
  const out: Array<[string, any]> = []
  const ult = r.mensal[r.mensal.length - 1]; const pen = r.mensal[r.mensal.length - 2]
  if (ult && ult.mes === mesAtual()) {
    const hoje = Number((dia(Date.now()) || '01').slice(8, 10))
    const dias = new Date(Number(ult.mes.slice(0, 4)), Number(ult.mes.slice(5, 7)), 0).getDate()
    const proj = Math.round(ult.apontados / Math.max(1, hoje) * dias)
    out.push(['◷', <>Em <b>{ult.rotulo}</b> (até o dia {hoje}): <b>{fmt(ult.apontados)}</b> apontados; no ritmo atual, fecha em cerca de <b>{fmt(proj)}</b>{pen ? <> ({pen.rotulo}: {fmt(pen.apontados)})</> : null}{meta > 0 ? <>, <b>{pct(proj, meta)}</b> da meta</> : null}.</>])
  } else if (ult && pen) {
    const v = pen.apontados ? (ult.apontados - pen.apontados) / pen.apontados * 100 : 0
    out.push([v >= 0 ? '▲' : '▼', <><b>{ult.rotulo}</b> teve <b>{fmt(ult.apontados)}</b> apontados, <b>{fmt(Math.abs(v), 0)}% {v >= 0 ? 'a mais' : 'a menos'}</b> que {pen.rotulo}.</>])
  }
  const rua = r.ruas.find(x => x.nome !== 'Rua não informada')
  if (rua) out.push(['⌖', <>A rua com mais vazamentos é <b>{rua.nome}</b>: <b>{fmt(rua.total)}</b> ({pct(rua.total, r.apontados)} do total).</>])
  const semReparo = r.confirmados - r.reparados
  if (semReparo > 0) out.push(['!', <><b>{fmt(semReparo)}</b> vazamentos confirmados ainda sem reparo{r.devolvidos ? <> e <b>{fmt(r.devolvidos)}</b> devolvidos para nova OS</> : null}.</>])
  const t = r.porTipo.find(x => x.nome !== 'Outros' && x.nome !== 'Não informado')
  if (t && r.apontados) out.push(['◆', <>O tipo <b>{t.nome}</b> concentra <b>{pct(t.valor, r.apontados)}</b> dos vazamentos.</>])
  const st = r.setores[0]
  if (st && r.setores.length > 1 && st.nome !== 'Não informado') out.push(['▦', <>O setor <b>{st.nome}</b> concentra <b>{pct(st.apontados, r.apontados)}</b> dos apontamentos ({fmt(st.apontados)}), com <b>{pct(st.confirmados, st.confirmados + st.naoConfirmados)}</b> de assertividade.</>])
  return out.slice(0, 5)
}

type OrdemRel = 'data' | 'vaz' | 'num'
/** Relatórios de campo como num relatório impresso: Nº do relatório, data, planta, técnico, setor, km, ligações e vazamentos por tipo.
 *  Clique numa linha para ver no mapa os vazamentos daquele relatório. */
function RelatoriosTabela ({ r, sel, onSel }: { r: Resumo, sel: RelatorioLinha | null, onSel: (x: RelatorioLinha) => void }) {
  const [q, setQ] = React.useState('')
  const [ordem, setOrdem] = React.useState<OrdemRel>('data')
  const [soVaz, setSoVaz] = React.useState(false)
  const [pag, setPag] = React.useState(0)
  const POR_PAG = 15
  const tipos = r.tipos.slice(0, 5)
  const outros = r.tipos.length > tipos.length
  const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  const lista = React.useMemo(() => {
    const t = norm(q.trim().replace(/^(n[ºo°.]*|rel\.?)\s*/i, ''))
    const l = r.porRelatorio.filter(x => (!soVaz || x.vazamentos > 0) &&
      (!t || (/^\d+$/.test(t) ? String(x.id) === t : norm(`${x.planta} ${x.tecnico} ${x.setor} ${dataBR(x.data)}`).includes(t))))
    if (ordem === 'vaz') l.sort((a, b) => b.vazamentos - a.vazamentos || (b.data || 0) - (a.data || 0))
    else if (ordem === 'num') l.sort((a, b) => b.id - a.id)
    return l
  }, [r, q, ordem, soVaz])
  React.useEffect(() => { setPag(0) }, [q, ordem, soVaz, r])
  if (!r.temVinculo) return <div className='gpc-nota'>As camadas não têm o vínculo relatório → vazamento (campos globalid / parentglobalid).</div>
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAG))
  const p = Math.min(pag, paginas - 1)
  const vis = lista.slice(p * POR_PAG, (p + 1) * POR_PAG)
  const soma = (f: (x: RelatorioLinha) => number) => lista.reduce((s, x) => s + f(x), 0)
  const nOut = (x: RelatorioLinha) => Object.entries(x.porTipo).filter(([t]) => !tipos.includes(t)).reduce((s, [, v]) => s + v, 0)
  const totVaz = soma(x => x.vazamentos)
  const totKm = soma(x => x.km)
  const n = (v: number, dec = 0) => v ? fmt(v, dec) : <span className='z'>–</span>
  return (
    <>
      <div className='gpc-rl-res'>
        <div>Relatórios<b>{fmt(lista.length)}</b></div>
        <div>Com vazamento<b>{fmt(lista.filter(x => x.vazamentos).length)}</b></div>
        <div>Vazamentos<b>{fmt(totVaz)}</b></div>
        <div>Km percorridos<b>{fmt(totKm, 1)}</b></div>
        <div>Vazamentos por km<b>{totKm ? fmt(totVaz / totKm, 2) : '–'}</b></div>
      </div>
      <div className='gpc-rl-bar'>
        <input className='gpc-busca' type='search' placeholder='Buscar por nº do relatório, planta, técnico, setor ou data…' value={q} onChange={e => setQ(e.target.value)} aria-label='Buscar relatório' />
        <select value={ordem} onChange={e => setOrdem(e.target.value as OrdemRel)} aria-label='Ordenar'>
          <option value='data'>Mais recentes</option><option value='vaz'>Mais vazamentos</option><option value='num'>Nº do relatório</option>
        </select>
        <label><input type='checkbox' checked={soVaz} onChange={e => setSoVaz(e.target.checked)} />só com vazamento</label>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className='gpc-rl'>
          <thead><tr>
            <th className='e'>Nº relatório</th><th className='e'>Data</th><th className='e'>Planta</th><th className='e'>Técnico</th><th className='e'>Setor</th>
            <th>Km</th><th>Ligações</th><th>Vazamentos</th><th>Confirm.</th>
            {tipos.map(t => <th key={t}><i style={{ background: corTipo(t) }} />{t}</th>)}{outros && <th>Outros</th>}
          </tr></thead>
          <tbody>
            {vis.map(x => (
              <tr key={x.id} className={sel?.id === x.id ? 'sel' : ''} title={x.vazamentos ? `Ver no mapa os ${x.vazamentos} vazamentos do relatório Nº ${x.id}` : `Relatório Nº ${x.id} sem vazamento apontado`}
                onClick={() => onSel(x)}>
                <td className='e'><span className='gpc-nr'>Nº {x.id}</span></td>
                <td className='e'>{dataBR(x.data)}{x.turno && x.turno.toLowerCase() !== 'diurno' ? <small style={{ color: T.muted }}> · {x.turno}</small> : null}</td>
                <td className='e'>{x.planta || <span className='z'>–</span>}</td>
                <td className='e' title={x.tecnico}>{x.tecnico || <span className='z'>–</span>}</td>
                <td className='e'>{x.setor || <span className='z'>–</span>}</td>
                <td>{n(x.km, 2)}</td><td>{n(x.ligacoes)}</td><td className='v'>{n(x.vazamentos)}</td><td>{n(x.confirmados)}</td>
                {tipos.map(t => <td key={t}>{n(x.porTipo[t] || 0)}</td>)}{outros && <td>{n(nOut(x))}</td>}
              </tr>
            ))}
            {!vis.length && <tr><td colSpan={9 + tipos.length + (outros ? 1 : 0)} className='e' style={{ textAlign: 'center', color: T.muted, padding: 16 }}>Nenhum relatório encontrado.</td></tr>}
          </tbody>
          {lista.length > 0 && (
            <tfoot><tr>
              <td className='e' colSpan={5}>Total ({fmt(lista.length)} relatórios)</td>
              <td>{fmt(totKm, 2)}</td><td>{fmt(soma(x => x.ligacoes))}</td><td>{fmt(totVaz)}</td><td>{fmt(soma(x => x.confirmados))}</td>
              {tipos.map(t => <td key={t}>{fmt(soma(x => x.porTipo[t] || 0))}</td>)}{outros && <td>{fmt(soma(nOut))}</td>}
            </tr></tfoot>
          )}
        </table>
      </div>
      <div className='gpc-pag'>
        <span>{lista.length ? `Mostrando ${fmt(p * POR_PAG + 1)}–${fmt(Math.min(lista.length, (p + 1) * POR_PAG))} de ${fmt(lista.length)} relatórios` : ''}</span>
        {paginas > 1 && <div>
          <button type='button' disabled={p === 0} onClick={() => setPag(0)}>«</button>
          <button type='button' disabled={p === 0} onClick={() => setPag(p - 1)}>‹ Anterior</button>
          <span style={{ alignSelf: 'center' }}>Página {p + 1} de {paginas}</span>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(p + 1)}>Próxima ›</button>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(paginas - 1)}>»</button>
        </div>}
      </div>
    </>
  )
}

type OrdemRua = 'vaz' | 'data' | 'nome'
/** Vazamentos por rua (endereço do apontamento): setor, último apontamento, relatórios, plantas e tipos. Clique para ver a rua no mapa. */
function RuasTabela ({ r, sel, onSel }: { r: Resumo, sel: string | null, onSel: (x: RuaLinha) => void }) {
  const [q, setQ] = React.useState('')
  const [ordem, setOrdem] = React.useState<OrdemRua>('vaz')
  const [pag, setPag] = React.useState(0)
  const POR_PAG = 15
  const tipos = r.tipos.slice(0, 5)
  const outros = r.tipos.length > tipos.length
  const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
  const lista = React.useMemo(() => {
    const t = norm(q.trim())
    const l = r.porRua.filter(x => !t || norm(`${x.nome} ${x.setor}`).includes(t))
    if (ordem === 'data') l.sort((a, b) => (b.ultimo || 0) - (a.ultimo || 0) || b.vazamentos - a.vazamentos)
    else if (ordem === 'nome') l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    return l
  }, [r, q, ordem])
  React.useEffect(() => { setPag(0) }, [q, ordem, r])
  if (!r.porRua.length) return <div className='gpc-nota'>A camada de vazamentos não tem o campo de endereço (endereco_vaz).</div>
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAG))
  const p = Math.min(pag, paginas - 1)
  const vis = lista.slice(p * POR_PAG, (p + 1) * POR_PAG)
  const soma = (f: (x: RuaLinha) => number) => lista.reduce((s, x) => s + f(x), 0)
  const nOut = (x: RuaLinha) => Object.entries(x.porTipo).filter(([t]) => !tipos.includes(t)).reduce((s, [, v]) => s + v, 0)
  const totVaz = soma(x => x.vazamentos)
  const totConf = soma(x => x.confirmados)
  const n = (v: number) => v ? fmt(v) : <span className='z'>–</span>
  const comRua = lista.filter(x => x.nome !== 'Rua não informada')
  return (
    <>
      <div className='gpc-rl-res'>
        <div>Ruas<b>{fmt(comRua.length)}</b></div>
        <div>Com 2 ou mais vazamentos<b>{fmt(comRua.filter(x => x.vazamentos >= 2).length)}</b></div>
        <div>Vazamentos<b>{fmt(totVaz)}</b></div>
        <div>Confirmados<b>{fmt(totConf)}</b></div>
        <div>Vazamentos por rua<b>{comRua.length ? fmt(comRua.reduce((s, x) => s + x.vazamentos, 0) / comRua.length, 2) : '–'}</b></div>
      </div>
      <div className='gpc-rl-bar'>
        <input className='gpc-busca' type='search' placeholder='Buscar por rua ou setor…' value={q} onChange={e => setQ(e.target.value)} aria-label='Buscar rua' />
        <select value={ordem} onChange={e => setOrdem(e.target.value as OrdemRua)} aria-label='Ordenar'>
          <option value='vaz'>Mais vazamentos</option><option value='data'>Apontamento mais recente</option><option value='nome'>Nome da rua</option>
        </select>
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className='gpc-rl'>
          <thead><tr>
            <th className='e'>Rua</th><th className='e'>Setor</th><th className='e'>Último apontamento</th>
            <th>Relatórios</th><th>Plantas</th><th>Vazamentos</th><th>Confirm.</th><th>Reparados</th>
            {tipos.map(t => <th key={t}><i style={{ background: corTipo(t) }} />{t}</th>)}{outros && <th>Outros</th>}
          </tr></thead>
          <tbody>
            {vis.map(x => (
              <tr key={x.nome} className={sel === x.nome ? 'sel' : ''} title={`Ver no mapa os ${x.vazamentos} vazamentos da ${x.nome}`} onClick={() => onSel(x)}>
                <td className='e' title={x.nome}><b style={{ fontWeight: 600 }}>{x.nome}</b></td>
                <td className='e'>{x.setor || <span className='z'>–</span>}</td>
                <td className='e'>{x.ultimo ? dataBR(x.ultimo) : <span className='z'>–</span>}</td>
                <td>{n(x.relatorios)}</td><td>{n(x.plantas)}</td><td className='v'>{n(x.vazamentos)}</td><td>{n(x.confirmados)}</td><td>{n(x.reparados)}</td>
                {tipos.map(t => <td key={t}>{n(x.porTipo[t] || 0)}</td>)}{outros && <td>{n(nOut(x))}</td>}
              </tr>
            ))}
            {!vis.length && <tr><td colSpan={8 + tipos.length + (outros ? 1 : 0)} className='e' style={{ textAlign: 'center', color: T.muted, padding: 16 }}>Nenhuma rua encontrada.</td></tr>}
          </tbody>
          {lista.length > 0 && (
            <tfoot><tr>
              <td className='e' colSpan={5}>Total ({fmt(lista.length)} ruas)</td>
              <td>{fmt(totVaz)}</td><td>{fmt(totConf)}</td><td>{fmt(soma(x => x.reparados))}</td>
              {tipos.map(t => <td key={t}>{fmt(soma(x => x.porTipo[t] || 0))}</td>)}{outros && <td>{fmt(soma(nOut))}</td>}
            </tr></tfoot>
          )}
        </table>
      </div>
      <div className='gpc-pag'>
        <span>{lista.length ? `Mostrando ${fmt(p * POR_PAG + 1)}–${fmt(Math.min(lista.length, (p + 1) * POR_PAG))} de ${fmt(lista.length)} ruas` : ''}</span>
        {paginas > 1 && <div>
          <button type='button' disabled={p === 0} onClick={() => setPag(0)}>«</button>
          <button type='button' disabled={p === 0} onClick={() => setPag(p - 1)}>‹ Anterior</button>
          <span style={{ alignSelf: 'center' }}>Página {p + 1} de {paginas}</span>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(p + 1)}>Próxima ›</button>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(paginas - 1)}>»</button>
        </div>}
      </div>
    </>
  )
}

/** Plantas com mais vazamentos × tipo (cores = tipo; intensidade = quantidade). Clique na planta para vê-la no mapa. */
function TipoPorPlanta ({ r, onPlanta }: { r: Resumo, onPlanta: (nome: string) => void }) {
  if (!r.tipoPorPlanta.length) return <div className='gpc-nota'>{r.tipos.length ? 'A camada não tem o campo Planta preenchido.' : 'A camada não tem o campo "Indício apontado em".'}</div>
  const tipos = r.tipos.slice(0, 6)
  const max = Math.max(1, ...r.tipoPorPlanta.flatMap(p => tipos.map(t => p.porTipo[t] || 0)))
  const rgba = (h: string, a: number) => { const n = parseInt(h.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})` }
  return (
    <div style={{ overflowX: 'auto' }}>
      <div className='gpc-legb'>
        <b>Cor = tipo:</b>{tipos.map(t => <span key={t}><i style={{ background: corTipo(t), borderRadius: '50%' }} />{t}</span>)}
        <span>· <b style={{ color: T.text }}>intensidade = quantidade:</b> 1<span className='esc' style={{ background: `linear-gradient(90deg, ${rgba('#64748b', 0.12)}, ${rgba('#64748b', 0.72)})` }} />{fmt(max)}</span>
        <span>· “·” = nenhum</span>
      </div>
      <table className='gpc-mx'>
        <thead><tr><th className='p'>Planta</th>{tipos.map(t => <th key={t}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: corTipo(t), marginRight: 4 }} />{t}</th>)}<th>Total</th></tr></thead>
        <tbody>{r.tipoPorPlanta.map(p => (
          <tr key={p.planta}>
            <td className='p' title={`Ver a planta ${p.planta} no mapa`} onClick={() => onPlanta(p.planta)}>{p.planta}</td>
            {tipos.map(t => { const v = p.porTipo[t] || 0; return <td key={t} style={{ background: v ? rgba(corTipo(t), 0.12 + 0.6 * v / max) : '#f5f7f9', color: v / max > 0.6 ? '#fff' : T.text }}>{v || '·'}</td> })}
            <td className='t'>{fmt(p.total)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

function Ranking ({ itens, total, cor }: { itens: Array<{ nome: string, valor: number }>, total: number, cor: string | ((nome: string) => string) }) {
  if (!itens.length) return <div className='gpc-nota'>Sem dados no filtro atual.</div>
  const max = Math.max(1, ...itens.map(i => i.valor))
  return (
    <div className='gpc-rk'>
      {itens.map((i, k) => (
        <div className='gpc-ri' key={i.nome}>
          <span className={`o ${k < 3 && i.nome !== 'Outros' ? 'top' : ''}`}>{i.nome === 'Outros' ? '…' : k + 1}</span>
          <span className='n' title={i.nome}>{i.nome}</span>
          <span className='x'>{fmt(i.valor)}<small>{pct(i.valor, total)}</small></span>
          <span /><div className='b'><div style={{ width: `${(i.valor / max) * 100}%`, background: typeof cor === 'function' ? cor(i.nome) : cor }} /></div>
        </div>
      ))}
    </div>
  )
}

// ---------- ruas / plantas ----------
type Dim = 'ruas' | 'plantas'
function ListaRuas ({ r, dim, onDim, sel, onSel, foco, onFoco }: { r: Resumo, dim: Dim, onDim: (d: Dim) => void, sel: Rua | null, onSel: (x: Rua | null) => void, foco: number | null, onFoco: (id: number | null) => void }) {
  const [busca, setBusca] = React.useState('')
  const rot = ROT_SIT(r.temOS)
  const itens = dim === 'ruas' ? r.ruas : r.plantas
  const termo = busca.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  const lista = itens.filter(x => !termo || x.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().includes(termo))
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => { if (sel) ref.current?.querySelector('.gpc-rua.sel')?.scrollIntoView?.({ block: 'nearest' }) }, [sel])
  const nome = dim === 'ruas' ? 'ruas' : 'plantas'
  return (
    <div className='gpc-card gpc-ruas'>
      <div className='gpc-h'>
        <b>{dim === 'ruas' ? 'Ruas' : 'Plantas'} com mais vazamentos<Info t={`${dim === 'ruas' ? 'Ruas agrupadas pelo endereço do apontamento' : 'Plantas (quadrículas) informadas no apontamento (campo Planta)'}, sem diferenciar acentos/maiúsculas. A barra mostra a situação dos vazamentos. Clique para ver no mapa.`} /></b>
        <span className='gpc-dim' role='group' aria-label='Agrupar por'>
          <button type='button' className={dim === 'ruas' ? 'on' : ''} onClick={() => { setBusca(''); onDim('ruas') }}>Ruas</button>
          <button type='button' className={dim === 'plantas' ? 'on' : ''} onClick={() => { setBusca(''); onDim('plantas') }}>Plantas</button>
        </span>
      </div>
      <input className='gpc-busca' placeholder={dim === 'ruas' ? 'Buscar rua…' : 'Buscar planta…'} value={busca} onChange={e => setBusca(e.target.value)} />
      <div className='gpc-nota' style={{ margin: '-2px 0 6px' }}>{fmt(lista.length)} {nome} · número à direita = total de vazamentos</div>
      <LegSit temOS={r.temOS} presentes={r.porSit} titulo='Situação:' />
      <div className='gpc-lista' ref={ref}>
        {!itens.length && <div className='gpc-nota'>{dim === 'plantas' ? 'A camada não tem o campo Planta preenchido.' : 'Sem dados no filtro atual.'}</div>}
        {lista.slice(0, 300).map(x => {
          const k = itens.indexOf(x); const ativa = sel?.nome === x.nome
          return (
            <div key={x.nome}>
              <button type='button' className={`gpc-rua ${ativa ? 'sel' : ''}`} onClick={() => { onFoco(null); onSel(ativa ? null : x) }} title={ORDEM_SIT.filter(s => x.porSit[s]).map(s => `${rot[s]}: ${x.porSit[s]}`).join(' · ')}>
                <div className='l'><span className={`o ${k < 3 ? 'top' : ''}`}>{k + 1}</span><span className='n'>{x.nome}</span><span className='x'>{fmt(x.total)}</span></div>
                <div className='gpc-pilha'>{ORDEM_SIT.filter(s => x.porSit[s]).map(s => <span key={s} style={{ width: `${(x.porSit[s] / x.total) * 100}%`, background: COR_SIT[s] }} />)}</div>
              </button>
              {ativa && (
                <div className='gpc-vaz'>
                  {x.vazamentos.slice(0, 60).map(v => (
                    <button type='button' key={v.id} className={foco === v.id ? 'foco' : ''} onClick={() => onFoco(foco === v.id ? null : v.id)} title='Ver no mapa'>
                      <span className='id'>EF.VAZ.{v.id}</span>
                      <span className='m'>{dataBR(v.data)}{v.numero ? ` · nº ${v.numero}` : ''}{v.tipo && v.tipo !== 'Não informado' ? ` · ${v.tipo}` : ''}{v.os ? ` · OS ${v.os}` : ''}</span>
                      <span className='gpc-tag' style={{ color: COR_SIT[v.sit], background: `${COR_SIT[v.sit]}1a` }}>{rot[v.sit]}</span>
                    </button>
                  ))}
                  {x.vazamentos.length > 60 && <div className='gpc-nota'>Mostrando os 60 mais recentes de {x.vazamentos.length}.</div>}
                </div>
              )}
            </div>
          )
        })}
        {!!itens.length && !lista.length && <div className='gpc-nota'>Nada encontrado.</div>}
      </div>
    </div>
  )
}

// ---------- evolução mensal: explicação + tabela ----------
function TabelaMensal ({ mensal, meta, apontados }: { mensal: Mes[], meta: number, apontados: number }) {
  const atual = mesAtual()
  const tot = mensal.reduce((a, m) => ({ ap: a.ap + m.apontados, cf: a.cf + m.confirmados, nc: a.nc + m.naoConfirmados, rp: a.rp + m.reparados, km: a.km + m.km, rel: a.rel + m.relatorios, d: a.d + m.dias }), { ap: 0, cf: 0, nc: 0, rp: 0, km: 0, rel: 0, d: 0 })
  return (
    <div className='gpc-tabw'>
      <table className='gpc-tab'>
        <thead><tr>
          <th>Mês</th><th title='Vazamentos apontados pelas equipes no mês (data do apontamento)'>Apontados</th><th title='Variação dos apontados em relação ao mês anterior'>vs mês ant.</th>
          {meta > 0 && <th>% meta</th>}
          <th title='Confirmados pelo cliente'>Confirm.</th><th title='Validados e NÃO confirmados pelo cliente'>Não conf.</th><th title='Confirmados ÷ validados (sim + não) do mês'>Assertiv.</th>
          <th>Reparados</th><th>Km</th><th title='Apontados ÷ km percorridos'>Vaz/km</th><th>Relatórios</th><th>Dias</th><th style={{ textAlign: 'left' }}>Tipos apontados</th>
        </tr></thead>
        <tbody>
          {mensal.map((m, i) => {
            const v = i > 0 ? variacao(m.apontados, mensal[i - 1].apontados) : null
            const tps = Object.entries(m.porTipo).sort((a, b) => b[1] - a[1]).slice(0, 3)
            return (
              <tr key={m.mes} className={m.mes === atual ? 'atual' : ''}>
                <td><b>{m.rotulo}</b>{m.mes === atual ? ' *' : ''}</td>
                <td><b>{fmt(m.apontados)}</b></td>
                <td>{v ? <span className={v.v >= 0 ? 'up' : 'dn'}>{v.txt}</span> : '—'}</td>
                {meta > 0 && <td>{pct(m.apontados, meta)}</td>}
                <td>{fmt(m.confirmados)}</td><td>{fmt(m.naoConfirmados)}</td><td>{pct(m.confirmados, m.confirmados + m.naoConfirmados)}</td>
                <td>{fmt(m.reparados)}</td><td>{fmt(m.km, 1)}</td><td>{m.km > 0 ? fmt(m.apontados / m.km, 2) : '—'}</td>
                <td>{fmt(m.relatorios)}</td><td>{fmt(m.dias)}</td>
                <td className='l'><span className='gpc-tps2'>{tps.map(([t, q]) => <span key={t}><i style={{ background: corTipo(t) }} />{t} {fmt(q)}</span>)}</span></td>
              </tr>
            )
          })}
          <tr className='tot'>
            <td title={tot.ap !== apontados ? `O filtro tem ${fmt(apontados)} apontados; a tabela mostra só os últimos 12 meses com dados` : ''}>Total{tot.ap !== apontados ? ` (${mensal.length} meses)` : ''}</td><td>{fmt(tot.ap)}</td><td />{meta > 0 && <td />}
            <td>{fmt(tot.cf)}</td><td>{fmt(tot.nc)}</td><td>{pct(tot.cf, tot.cf + tot.nc)}</td><td>{fmt(tot.rp)}</td><td>{fmt(tot.km, 1)}</td>
            <td>{tot.km > 0 ? fmt(tot.ap / tot.km, 2) : '—'}</td><td>{fmt(tot.rel)}</td><td>{fmt(tot.d)}</td><td />
          </tr>
        </tbody>
      </table>
      <div className='gpc-legc'>
        <span><b>Apontados</b>: vazamentos encontrados pelas equipes no mês</span>
        <span><b>vs mês ant.</b>: <span className='up'>▲</span> subiu / <span className='dn'>▼</span> caiu em relação ao mês anterior</span>
        {meta > 0 && <span><b>% meta</b>: apontados ÷ meta mensal ({fmt(meta)})</span>}
        <span><b>Confirm.</b>: confirmados pelo cliente (Sabesp)</span>
        <span><b>Não conf.</b>: validados e não confirmados</span>
        <span><b>Assertiv.</b>: confirmados ÷ validados (sim + não)</span>
        <span><b>Reparados</b>: com reparo registrado</span>
        <span><b>Km</b>: extensão de rede percorrida</span>
        <span><b>Vaz/km</b>: apontados ÷ km (densidade)</span>
        <span><b>Relatórios</b>: relatórios diários entregues</span>
        <span><b>Dias</b>: dias com trabalho registrado</span>
        <span><b>Tipos apontados</b>: os 3 tipos mais comuns no mês</span>
        <span><b>*</b>: mês em andamento (números parciais)</span>
      </div>
    </div>
  )
}

// ---------- setores detalhados ----------
function Setores ({ r }: { r: Resumo }) {
  const rot = ROT_SIT(r.temOS)
  if (!r.setores.length) return <div className='gpc-nota'>A camada não tem o campo de subsetor de abastecimento.</div>
  return (
    <div className='gpc-st'>
      <LegSit temOS={r.temOS} presentes={r.porSit} titulo='Situação dos vazamentos:' />
      {r.setores.map(s => {
        const pend = s.confirmados - s.reparados
        return (
          <div className='gpc-se' key={s.nome}>
            <div className='cab'>
              <b>{s.nome}</b><span className='q'>{fmt(s.apontados)}</span><small>apontados · {pct(s.apontados, r.apontados)} do total{s.ultimo ? ` · último em ${dataBR(s.ultimo)}` : ''}</small>
            </div>
            <div className='pilha' title={ORDEM_SIT.filter(x => s.porSit[x]).map(x => `${rot[x]}: ${s.porSit[x]}`).join(' · ')}>
              {ORDEM_SIT.filter(x => s.porSit[x]).map(x => <span key={x} style={{ width: `${(s.porSit[x] / s.apontados) * 100}%`, background: COR_SIT[x] }} />)}
            </div>
            <div className='num'>
              <div>Confirmados<b>{fmt(s.confirmados)}</b></div>
              <div>Assertividade<b style={{ color: '#15803d' }}>{pct(s.confirmados, s.confirmados + s.naoConfirmados)}</b></div>
              <div>Não confirmados<b>{fmt(s.naoConfirmados)}</b></div>
              <div>Reparados<b>{fmt(s.reparados)}</b></div>
              <div>Confirm. sem reparo<b style={{ color: pend > 0 ? S.devolvido : T.text }}>{fmt(pend)}</b></div>
            </div>
            <div className='rod'>
              <span>Aguardando validação: <b>{fmt(s.aguardando)}</b></span>
              <span>{fmt(s.ruas)} ruas · {fmt(s.plantas)} plantas</span>
              <span className='gpc-tps2'>{s.porTipo.slice(0, 4).map(t => <span key={t.nome}><i style={{ background: corTipo(t.nome) }} />{t.nome} {fmt(t.valor)}</span>)}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ---------- funil ----------
function Funil ({ r, meta = 0, metaKm = 0, metaAssert = 0 }: { r: Resumo, meta?: number, metaKm?: number, metaAssert?: number }) {
  const ult = r.mensal[r.mensal.length - 1]; const pen = r.mensal[r.mensal.length - 2]
  // comparação entre meses FECHADOS (o mês em andamento é parcial e distorceria a tendência)
  const fech = ult && ult.mes === mesAtual() ? r.mensal.slice(-3, -1) : r.mensal.slice(-2)
  const [mA, mB] = fech.length === 2 ? [fech[1], fech[0]] : [null, null]
  const vs = mA ? `${mA.rotulo} vs ${mB.rotulo}` : ''
  const taxa = (x: Mes | null) => x && x.confirmados + x.naoConfirmados ? x.confirmados / (x.confirmados + x.naoConfirmados) * 100 : null
  const hojeD = Number((dia(Date.now()) || '01').slice(8, 10))
  const proj = ult && ult.mes === mesAtual() ? ult.apontados / Math.max(1, hojeD) * new Date(Number(ult.mes.slice(0, 4)), Number(ult.mes.slice(5, 7)), 0).getDate() : (ult?.apontados ?? null)
  const Seta = ({ v, txt }: { v: string, txt: string }) => (
    <div className='gpc-seta'><b>{v}</b><svg viewBox='0 0 40 10' fill='none' stroke='#b8c3cc' strokeWidth='1.5' strokeLinecap='round'><path d='M2 5h34M31 1.5l5 3.5-5 3.5' /></svg><small>{txt}</small></div>
  )
  const base = r.comOS ?? r.apontados
  return (
    <div className='gpc-funil'>
      <div className='gpc-k' style={{ '--c': S.total } as any}>
        <div className='t'>Apontados<Info t='Vazamentos apontados pelas equipes no período do filtro.' /></div>
        <div className='v'>{fmt(r.apontados)}</div>
        <div className='s gpc-tl'>{mA ? <><Tendencia atual={mA.apontados} anterior={mB.apontados} /> <span>{vs}</span></> : 'no período'}{meta > 0 && ult && <SeloMeta valor={proj} meta={meta} rotulo={`${ult.rotulo}: ${pct(proj || 0, meta)} da meta${ult.mes === mesAtual() ? ' (proj.)' : ''}`} />}</div>
        {r.porTipo.length > 0 && <div className='gpc-tps' title='Por tipo (onde o indício foi apontado)'>{r.porTipo.slice(0, 4).map(t => <span key={t.nome}><i style={{ background: corTipo(t.nome) }} />{t.nome} <b>{fmt(t.valor)}</b></span>)}</div>}
      </div>
      <Seta v={r.comOS === null ? '—' : pct(r.comOS, r.apontados)} txt='viraram OS' />
      <div className='gpc-k' style={{ '--c': S.osAberta } as any}>
        <div className='t'>Com OS<Info t='Vazamentos que já receberam número de OS (campo num_os).' /></div>
        <div className='v'>{r.comOS === null ? '—' : fmt(r.comOS)}</div>
        <div className='s'>{r.comOS === null ? 'campo num_os não criado' : `${pct(r.comOS, r.apontados)} dos apontados`}</div>
      </div>
      <Seta v={pct(r.confirmados, base)} txt='confirmados' />
      <div className='gpc-k' style={{ '--c': S.confirmado } as any}>
        <div className='t'>Confirmados<Info t='Vazamentos confirmados pelo cliente (vaz_confirmado = Sim). Taxa de assertividade = confirmados ÷ validados pelo cliente (sim + não). Os que aguardam validação não entram.' /></div>
        <div className='v'>{fmt(r.confirmados)}</div>
        <div className='s'><b style={{ color: '#15803d' }}>{pct(r.confirmados, r.validados)}</b> de assertividade{r.validados ? <> · {fmt(r.validados)} validados de {fmt(r.apontados)} apontados</> : null}</div>
        {(mA || metaAssert > 0) && <div className='s gpc-tl'>{mA && <><Tendencia atual={taxa(mA)} anterior={taxa(mB)} modo='pp' /> <span>assertividade {vs}</span></>}{metaAssert > 0 && r.validados > 0 && <SeloMeta valor={r.confirmados / r.validados * 100} meta={metaAssert} rotulo={`meta ${fmt(metaAssert, 0)}%`} />}</div>}
      </div>
      <Seta v={pct(r.reparados, r.confirmados)} txt='reparados' />
      <div className='gpc-k' style={{ '--c': S.reparado } as any}>
        <div className='t'>Reparados<Info t='Vazamentos com reparo registrado (vaz_repaarado = Sim).' /></div>
        <div className='v'>{fmt(r.reparados)}</div>
        <div className='s'>{r.devolvidos ? <><b style={{ color: S.devolvido }}>{fmt(r.devolvidos)}</b> devolvidos p/ nova OS</> : `${fmt(r.confirmados - r.reparados)} confirmados sem reparo`}</div>
      </div>
      <div className='gpc-sep' />
      <div className='gpc-k' style={{ '--c': T.navy } as any}>
        <div className='t'>Km percorridos<Info t='Soma da extensão de rede percorrida (camada EXTENSÃO PERCORRIDA) no período.' /></div>
        <div className='v'>{fmt(r.km, 0)}</div>
        <div className='s'>{fmt(r.relatorios)} relatórios em {fmt(r.diasTrabalhados)} dias</div>
        {(mA || metaKm > 0) && <div className='s gpc-tl'>{mA && <><Tendencia atual={mA.km} anterior={mB.km} /> <span>{vs}</span></>}{metaKm > 0 && ult && <SeloMeta valor={ult.mes === mesAtual() ? ult.km / Math.max(1, hojeD) * new Date(Number(ult.mes.slice(0, 4)), Number(ult.mes.slice(5, 7)), 0).getDate() : ult.km} meta={metaKm} rotulo={`${ult.rotulo}: ${pct(ult.km, metaKm)} da meta de km`} />}</div>}
      </div>
      <div className='gpc-sep' />
      <div className='gpc-k' style={{ '--c': T.navy } as any}>
        <div className='t'>Vazamentos / km<Info t='Vazamentos apontados ÷ km percorridos: densidade de vazamentos encontrados.' /></div>
        <div className='v'>{r.km > 0 ? fmt(r.apontados / r.km, 2) : '—'}</div>
        <div className='s'>{(() => { const a = ult ? kpisDoMes(ult).vazKm : null; return a !== null && a !== undefined ? `${ult.rotulo}: ${fmt(a, 2)}` : 'no período' })()}</div>
      </div>
    </div>
  )
}

const IcPdf = <svg viewBox='0 0 16 16' fill='none' stroke='currentColor' strokeWidth='1.4' strokeLinecap='round' strokeLinejoin='round'><path d='M4 1.5h5.5L13 5v9.5H4z' /><path d='M9.5 1.5V5H13' /></svg>
const IcXls = <svg viewBox='0 0 16 16' fill='none' stroke='currentColor' strokeWidth='1.4' strokeLinecap='round' strokeLinejoin='round'><rect x='2.5' y='2.5' width='11' height='11' rx='1.5' /><path d='M2.5 6.5h11M2.5 10h11M6.5 6.5v7' /></svg>

function exportarExcel (r: Resumo, filtro: string, quando: Date) {
  const k = (a: number, b: number) => b > 0 ? a / b : ''
  const rot = ROT_SIT(r.temOS)
  const L: Array<Array<string | number>> = [
    ['Visão gerencial PC 392 - DV Extremo Norte II'], ['Gerado em', quando.toLocaleString('pt-BR')], ['Filtro aplicado', filtro], [],
    ['FUNIL', 'Quantidade', '% dos apontados'],
    ['Apontados', r.apontados, 1], ['Com OS', r.comOS ?? 'campo não criado', r.comOS === null ? '' : k(r.comOS, r.apontados)],
    ['Confirmados pelo cliente', r.confirmados, k(r.confirmados, r.apontados)], ['Reparados', r.reparados, k(r.reparados, r.apontados)],
    ['Devolvidos para nova OS', r.devolvidos ?? 'campo não criado', ''],
    ['Validados pelo cliente (sim + não)', r.validados, k(r.validados, r.apontados)], ['Assertividade (confirmados ÷ validados)', k(r.confirmados, r.validados), ''], [],
    ['PRODUÇÃO', 'Valor'], ['Km percorridos', r.km], ['Vazamentos por km', k(r.apontados, r.km)], ['Relatórios', r.relatorios], ['Dias trabalhados', r.diasTrabalhados], [],
    ['RUAS COM MAIS VAZAMENTOS', 'Total', ...ORDEM_SIT.map(s => rot[s])], ...r.ruas.map(x => [x.nome, x.total, ...ORDEM_SIT.map(s => x.porSit[s] || 0)]), [],
    ['EVOLUÇÃO MENSAL', 'Apontados', 'Com OS', 'Confirmados', 'Não confirmados', 'Assertividade', 'Reparados', 'Km', 'Vazamentos/km', 'Relatórios', 'Dias trabalhados', ...r.tipos],
    ...r.mensal.map(m => [m.rotulo, m.apontados, m.comOS, m.confirmados, m.naoConfirmados, k(m.confirmados, m.confirmados + m.naoConfirmados), m.reparados, m.km, k(m.apontados, m.km), m.relatorios, m.dias, ...r.tipos.map(t => m.porTipo[t] || 0)]), [],
    ['PLANTAS COM MAIS VAZAMENTOS', 'Total', ...ORDEM_SIT.map(s => rot[s])], ...r.plantas.map(x => [x.nome, x.total, ...ORDEM_SIT.map(s => x.porSit[s] || 0)]), [],
    ['POR TIPO DE VAZAMENTO (Rede, Ramal, Registro…)', 'Quantidade'], ...r.porTipo.map(x => [x.nome, x.valor]), [],
    ['TIPO POR PLANTA', ...r.tipos, 'Total'], ...r.tipoPorPlanta.map(p => [p.planta, ...r.tipos.map(t => p.porTipo[t] || 0), p.total]), [],
    ...(r.porRua.length ? [['VAZAMENTOS POR RUA', 'Setor', 'Último apontamento', 'Relatórios', 'Plantas', 'Vazamentos', 'Confirmados', 'Reparados', ...r.tipos], ...r.porRua.map(x => [x.nome, x.setor, x.ultimo ? dataBR(x.ultimo) : '', x.relatorios, x.plantas, x.vazamentos, x.confirmados, x.reparados, ...r.tipos.map(t => x.porTipo[t] || 0)]), []] : []),
    ...(r.temVinculo ? [['VAZAMENTOS POR RELATÓRIO', 'Data', 'Planta', 'Técnico', 'Setor', 'Turno', 'Km', 'Ligações', 'Vazamentos', 'Confirmados', 'Reparados', ...r.tipos], ...r.porRelatorio.map(x => [`Nº ${x.id}`, dataBR(x.data), x.planta, x.tecnico, x.setor, x.turno, x.km, x.ligacoes, x.vazamentos, x.confirmados, x.reparados, ...r.tipos.map(t => x.porTipo[t] || 0)]), []] : []),
    ['UVV / VV (outra classificação)', 'Quantidade'], ...r.porUvv.map(x => [x.nome, x.valor]), [],
    ['POR SETOR (subsetor de abastecimento)', 'Apontados', '% do total', 'Confirmados', 'Assertividade', 'Não confirmados', 'Aguardando validação', 'Reparados', 'Confirmados sem reparo', 'Ruas', 'Plantas', ...r.tipos],
    ...r.setores.map(s => [s.nome, s.apontados, k(s.apontados, r.apontados), s.confirmados, k(s.confirmados, s.confirmados + s.naoConfirmados), s.naoConfirmados, s.aguardando, s.reparados, s.confirmados - s.reparados, s.ruas, s.plantas, ...r.tipos.map(t => s.porTipo.find(x => x.nome === t)?.valor || 0)])
  ]
  baixarCSV(`gerencial_pc392_${quando.toISOString().slice(0, 10)}.csv`, L)
}

const Widget = (props: AllWidgetProps<any>) => {
  const uds: IMUseDataSource[] = (props.useDataSources as any) || []
  const meta = Number(props.config?.metas?.apontadosMes) || 0
  const webmap = props.config?.webmapItemId || WEBMAP
  const dss = React.useRef<Array<DataSource | null>>([null, null, null])
  const painel = React.useRef<HTMLDivElement>(null)
  const [resumo, setResumo] = React.useState<Resumo | null>(null)
  const [erro, setErro] = React.useState('')
  const [quando, setQuando] = React.useState(new Date())
  const [where, setWhere] = React.useState('1=1')
  const [whereExt, setWhereExt] = React.useState('1=1')
  const [dim, setDim] = React.useState<Dim>('ruas')
  const [rua, setRua] = React.useState<Rua | null>(null) // rua OU planta escolhida (conforme dim)
  const [foco, setFoco] = React.useState<number | null>(null)
  const [relSel, setRelSel] = React.useState<RelatorioLinha | null>(null) // relatório escolhido na tabela (destaca seus vazamentos)
  const [abaRel, setAbaRel] = React.useState<'rel' | 'rua' | 'planta'>('rel')
  const [modoMapa, setModoMapa] = React.useState<'sit' | 'tipo'>('sit')
  const dimRef = React.useRef<Dim>('ruas'); dimRef.current = dim
  const timer = React.useRef<any>(null)
  const seq = React.useRef(0)

  const recarregar = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      if (dss.current.some(d => !d)) return
      const n = ++seq.current
      try {
        const [oc, rel, ext] = await Promise.all(dss.current.map((d, i) => buscar(d, CAMPOS[i])))
        if (n !== seq.current) return
        const r = calcular(oc, rel, ext)
        setResumo(r); setErro(''); setQuando(new Date())
        setWhere(String((dss.current[0] as any)?.getCurrentQueryParams?.()?.where || '1=1'))
        setWhereExt(String((dss.current[2] as any)?.getCurrentQueryParams?.()?.where || '1=1')) // filtro da extensão no mapa
        setRelSel(atual => atual ? (r.porRelatorio.find(x => x.id === atual.id) || null) : null)
        setRua(atual => atual ? ((dimRef.current === 'ruas' ? r.ruas : r.plantas).find(x => x.nome === atual.nome) || null) : null)
      } catch (e) { if (n === seq.current) setErro(String((e as any)?.message || e)) }
    }, 300)
  }, [])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  if (uds.length < 3) return <div className='gpc'><style>{CSS}</style><div className='gpc-msg'>Configure as fontes de dados: OCORRÊNCIAS, RELATÓRIOS e EXTENSÃO PERCORRIDA.</div></div>

  const filtro = filtroAtual(dss.current[0])
  const rodape = `Gerado em ${quando.toLocaleString('pt-BR')} · filtro aplicado: ${filtro}`
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  // clique num ponto do mapa: escolhe a rua (ou a planta) daquele vazamento na lista
  const escolherPorPonto = (p: { endereco: string, planta: string }) => {
    if (!resumo) return
    const valor = dim === 'ruas' ? p.endereco : p.planta
    const x = (dim === 'ruas' ? resumo.ruas : resumo.plantas).find(r => norm(r.nome) === norm(valor || ''))
    if (x) { setFoco(null); setRelSel(null); setRua(x) }
  }
  const destaque = relSel ? `parentglobalid = '${relSel.globalid.replace(/[^0-9a-fA-F{}-]/g, '')}'` : rua ? whereValores(dim === 'ruas' ? 'endereco_vaz' : 'planta_v', rua.brutos) : null
  const trocarDim = (d: Dim) => { setDim(d); setRua(null); setFoco(null); setRelSel(null) }
  const irMapa = () => painel.current?.querySelector('.gpc-main')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  const rot = resumo ? ROT_SIT(resumo.temOS) : null
  const periodo = resumo?.mensal.length ? `${resumo.mensal[0].rotulo} a ${resumo.mensal[resumo.mensal.length - 1].rotulo}` : ''

  return (
    <div className='jimu-widget gpc'>
      <style>{CSS}</style><EstiloUI />
      {[0, 1, 2].map(i => (
        <DataSourceComponent key={i} useDataSource={(props.useDataSources as any)[i]} widgetId={props.id}
          onDataSourceCreated={(ds) => { dss.current[i] = ds; recarregar() }} onQueryRequired={() => recarregar()}
          onCreateDataSourceFailed={() => setErro('Não foi possível abrir as camadas do mapa.')} />
      ))}
      {erro
        ? <div style={{ padding: 12 }}><ErroCaixa msg={erro} onTentar={recarregar} /></div>
        : !resumo
            ? <div style={{ padding: 12 }}><Esqueleto tipo='cartoes' linhas={1} /><Esqueleto linhas={8} /></div>
            : (
              <div className='gpc-grid' ref={painel}>
                <div className='gpc-top'>
                  <div>
                    <h2>Visão gerencial</h2>
                    <p>{periodo ? <>Dados de <b>{periodo}</b></> : null}{filtro !== 'nenhum' ? <> · filtro: <b>{filtro}</b></> : <> · sem filtro (use o filtro do cabeçalho)</>}</p>
                  </div>
                  <div className='gpc-acoes'>
                    <button type='button' className='gpc-btn' title='Abre a impressão: escolha "Salvar como PDF"' onClick={() => painel.current && imprimirPainel('Visão gerencial PC 392 - DV Extremo Norte II', CSS + UI_CSS, `<div class="gpc"><div class="gpc-grid">${painel.current.innerHTML}</div></div>`, rodape, { subtitulo: `PC 392 · DV Extremo Norte II · Sabesp${periodo ? ` · ${periodo}` : ''}`, numeros: [['Apontados', fmt(resumo.apontados)], ['Confirmados', fmt(resumo.confirmados)], ['Assertividade', pct(resumo.confirmados, resumo.validados)], ['Reparados', fmt(resumo.reparados)], ['Km percorridos', fmt(resumo.km, 0)]] })}>{IcPdf}Relatório PDF</button>
                    <button type='button' className='gpc-btn' title='Planilha com todos os números, inclusive as ruas' onClick={() => exportarExcel(resumo, filtro, quando)}>{IcXls}Excel</button>
                  </div>
                </div>

                <nav className='gpc-idx' aria-label='Seções'>
                  {([['gpc-s-funil', 'Funil', 'lista'], ['gpc-s-mapa', 'Mapa e ruas', 'mapa'], ['gpc-s-mensal', 'Evolução mensal', 'grafico'], ['gpc-s-dest', 'Destaques', 'info'], ['gpc-s-tipo', 'Por tipo', 'losango'], ['gpc-s-setor', 'Por setor', 'setor'], ['gpc-s-planta', 'Relatórios', 'documento']] as const).map(([id, t, ic]) => (
                    <button key={id} type='button' onClick={() => painel.current?.querySelector(`#${id}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })}><Icone n={ic} s={13} />{t}</button>
                  ))}
                </nav>
                <div id='gpc-s-funil' style={{ gridColumn: 'span 12', scrollMarginTop: 48 }}><Funil r={resumo} meta={meta} metaKm={Number(props.config?.metas?.kmMes) || 0} metaAssert={Number(props.config?.metas?.assertividade) || 0} /></div>
                <div className='gpc-legb' style={{ gridColumn: 'span 12', margin: '-4px 0 0' }}>
                  <b>Como ler:</b>
                  <span>cada cartão é uma etapa do vazamento (apontado → com OS → confirmado → reparado)</span>
                  <span>· <b style={{ color: T.text }}>→ %</b> = quanto passou da etapa anterior para a seguinte</span>
                  <span>· a cor da borda do cartão é a mesma do mapa</span>
                  <span>· selo verde/vermelho = variação entre os dois últimos meses fechados</span>{meta > 0 && <span>· selo com alvo = resultado do mês vs meta (verde ≥ 100%, âmbar ≥ 80%, vermelho abaixo)</span>}
                  <span>· <i className='gpc-i' style={{ fontStyle: 'normal' }}>i</i> = passe o mouse para a explicação</span>
                </div>

                <div className='gpc-main' id='gpc-s-mapa' style={{ scrollMarginTop: 48 }}>
                  <div className='gpc-card gpc-mapa'>
                    <div className='gpc-h'>
                      <b>Mapa dos vazamentos</b>
                      <span className='gpc-leg'>
                        {modoMapa === 'sit'
                          ? ORDEM_SIT.filter(s => resumo.porSit[s]).map(s => <span key={s} className='gpc-chip'><i style={{ background: COR_SIT[s] }} />{rot[s]} <b>{fmt(resumo.porSit[s])}</b></span>)
                          : resumo.porTipo.map(t => <span key={t.nome} className='gpc-chip'><i style={{ background: corTipo(t.nome) }} />{t.nome} <b>{fmt(t.valor)}</b></span>)}
                      </span>
                    </div>
                    {relSel && (
                      <div className='gpc-foco'>
                        <span><Icone n='documento' s={13} /> Relatório <b>Nº {relSel.id}</b> · {dataBR(relSel.data)}{relSel.planta ? ` · planta ${relSel.planta}` : ''} · {relSel.vazamentos ? `${fmt(relSel.vazamentos)} vazamento${relSel.vazamentos > 1 ? 's' : ''}` : 'sem vazamento apontado'}</span>
                        <button type='button' onClick={() => setRelSel(null)}><Icone n='fechar' s={11} /> Ver todos</button>
                      </div>
                    )}
                    {rua && !relSel && (
                      <div className='gpc-foco'>
                        <span><Icone n='pino' s={13} /> {dim === 'plantas' ? 'Planta ' : ''}<b>{rua.nome}</b> · {fmt(rua.total)} vazamentos{foco !== null ? ` · EF.VAZ.${foco}` : ''}</span>
                        <button type='button' onClick={() => { setRua(null); setFoco(null) }}><Icone n='fechar' s={11} /> Ver todos</button>
                      </div>
                    )}
                    <div className='gpc-mapa-c'>
                      <MapaPC392 webmap={webmap} temOS={resumo.temOS} ocWhere={where} extWhere={whereExt} destaque={destaque} focoId={foco}
                        tipos={resumo.tipos} onPonto={escolherPorPonto} onModo={setModoMapa} />
                    </div>
                  </div>
                  <ListaRuas r={resumo} dim={dim} onDim={trocarDim} sel={rua} onSel={x => { setRelSel(null); setRua(x) }} foco={foco} onFoco={setFoco} />
                </div>

                <div className='gpc-card gpc-w8' id='gpc-s-mensal' style={{ gridColumn: 'span 8', scrollMarginTop: 48 }}>
                  <div className='gpc-h'><b>Evolução mensal</b>
                    <span className='gpc-legm'>
                      <span><i style={{ background: S.total }} />Apontados</span><span><i style={{ background: S.confirmado }} />Confirmados</span>
                      {meta > 0 && <span><i style={{ background: 'transparent', borderTop: `2px dashed ${T.text}`, height: 0, borderRadius: 0, width: 14 }} />Meta</span>}
                      <span><i style={{ background: `repeating-linear-gradient(45deg, ${S.total} 0 3px, #fff 3px 5px)` }} />Mês em andamento (parcial)</span>
                    </span>
                  </div>
                  <details className='gpc-exp'><summary>Como ler este quadro</summary>
                    Mostra, <b>mês a mês</b> (últimos 12 meses com dados), quantos vazamentos as equipes de varredura <b>apontaram</b> (barra escura) e quantos o <b>cliente confirmou</b> (barra verde). O mês é o da <b>data do apontamento</b>: um vazamento apontado em outubro e confirmado em novembro conta em outubro.
                    A <b>assertividade</b> do mês é confirmados ÷ validados pelo cliente (sim + não). Os vazamentos ainda em validação não entram na conta; por isso meses recentes, com poucas OS respondidas, podem oscilar mais.
                    Os km e os relatórios vêm das camadas EXTENSÃO PERCORRIDA e RELATÓRIOS{meta > 0 ? <>; a linha tracejada é a meta mensal de <b>{fmt(meta)}</b> apontados</> : null}.
                  </details>
                  {resumo.mensal.length ? <Mensal mensal={resumo.mensal} meta={meta} /> : <div className='gpc-nota'>Sem dados no filtro atual.</div>}
                  <div className='gpc-nota'>Passe o mouse sobre um mês para ver os detalhes.{resumo.mensal.some(m => m.mes === mesAtual()) ? ' * mês em andamento (hachurado no gráfico, em itálico na tabela).' : ''}</div>
                  {resumo.mensal.length > 0 && <TabelaMensal mensal={resumo.mensal} meta={meta} apontados={resumo.apontados} />}
                </div>
                <div className='gpc-card gpc-w4' id='gpc-s-dest' style={{ gridColumn: 'span 4', scrollMarginTop: 48 }}>
                  <div className='gpc-h'><b>Destaques</b><small>gerados a partir dos dados</small></div>
                  <div className='gpc-ins'>{destaques(resumo, meta).map(([ic, txt], i) => <div className='gpc-in' key={i}><span className='ic' style={IC_DEST[ic]?.[1] ? { color: IC_DEST[ic][1], background: `${IC_DEST[ic][1]}1a` } : undefined}>{IC_DEST[ic] ? <Icone n={IC_DEST[ic][0]} s={14} /> : ic}</span><span>{txt}</span></div>)}</div>
                  <div className='gpc-legb'><b>Ícones:</b>{Object.entries(LEG_DEST).map(([k, t]) => <span key={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icone n={IC_DEST[k][0]} s={12} cor={IC_DEST[k][1] || T.navy} />{t}</span>)}</div>
                </div>

                <div className='gpc-card gpc-w4' id='gpc-s-tipo' style={{ gridColumn: 'span 4', scrollMarginTop: 48 }}>
                  <div className='gpc-h'><b>Por tipo de vazamento<Info t='Onde o indício foi apontado (campo "Indício apontado em": Rede, Ramal, Registro…). UVV/VV é outra classificação e não entra aqui (vai no Excel).' /></b><small>qtd · %</small></div>
                  <Ranking itens={resumo.porTipo} total={resumo.apontados} cor={corTipo} />
                  <div className='gpc-legb'><b>Legenda:</b><span>número = vazamentos do tipo</span><span>· % = parte do total apontado</span><span>· barra = comparada ao tipo com mais vazamentos</span><span>· a cor de cada tipo é a mesma no mapa e nas tabelas</span></div>
                </div>
                <div className='gpc-card gpc-w8' id='gpc-s-setor' style={{ gridColumn: 'span 8', scrollMarginTop: 48 }}>
                  <div className='gpc-h'><b>Por setor<Info t='Subsetor de abastecimento informado no apontamento (Santana, Freguesia do Ó, Pirituba…).' /></b><small>{fmt(resumo.setores.length)} setores no filtro</small></div>
                  <details className='gpc-exp'><summary>Como ler este quadro</summary>
                    Cada <b>setor</b> é um <b>subsetor de abastecimento</b> da Sabesp (Santana, Freguesia do Ó, Pirituba…), informado pela equipe no apontamento. Para cada um aparecem quantos vazamentos foram apontados, a <b>situação</b> (barra colorida, com as mesmas cores do mapa), quantos o cliente confirmou, a <b>assertividade</b>, os reparos, os <b>confirmados ainda sem reparo</b>, quantas ruas e plantas foram atingidas e os tipos mais comuns. Para ver um setor no mapa, use o filtro <b>Setor</b> do cabeçalho.
                  </details>
                  <Setores r={resumo} />
                </div>
                <div className='gpc-card' id='gpc-s-planta' style={{ gridColumn: 'span 12', scrollMarginTop: 48 }}>
                  <div className='gpc-h'>
                    <b>{abaRel === 'rua' ? 'Vazamentos por rua' : abaRel === 'planta' ? 'Vazamentos por planta' : 'Vazamentos por relatório'}<Info t={abaRel === 'rua' ? 'Cada linha é uma rua (endereço do apontamento), sem diferenciar acentos/maiúsculas. Setor = o mais frequente na rua. Relatórios e plantas = quantos diferentes apontaram vazamento ali. Clique numa linha para ver a rua no mapa.' : 'Cada linha é um relatório de campo (camada RELATÓRIOS), identificado pelo seu número. Os vazamentos são os apontados naquele relatório, separados por tipo. Clique numa linha para ver os vazamentos do relatório no mapa.'} /></b>
                    <span className='gpc-dim'>
                      <button type='button' className={abaRel === 'rel' ? 'on' : ''} onClick={() => setAbaRel('rel')}>Por relatório</button>
                      <button type='button' className={abaRel === 'rua' ? 'on' : ''} onClick={() => setAbaRel('rua')}>Por rua</button>
                      <button type='button' className={abaRel === 'planta' ? 'on' : ''} onClick={() => setAbaRel('planta')}>Por planta</button>
                    </span>
                  </div>
                  {abaRel === 'rel'
                    ? <RelatoriosTabela r={resumo} sel={relSel} onSel={x => { setRua(null); setFoco(null); setRelSel(x); if (x.vazamentos) irMapa() }} />
                    : abaRel === 'rua'
                    ? <RuasTabela r={resumo} sel={dim === 'ruas' && rua ? rua.nome : null} onSel={x => { const ru = resumo.ruas.find(y => y.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase() === x.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()); if (ru) { setDim('ruas'); setFoco(null); setRelSel(null); setRua(ru); irMapa() } }} />
                    : <>
                        <div className='gpc-nota' style={{ margin: '0 0 8px' }}>As 12 plantas com mais vazamentos. Vazamento sem planta preenchida usa a planta do seu relatório. Clique no nome da planta para vê-la no mapa.</div>
                        <TipoPorPlanta r={resumo} onPlanta={nome => { const p = resumo.plantas.find(x => x.nome === nome); if (p) { setDim('plantas'); setFoco(null); setRelSel(null); setRua(p); irMapa() } }} />
                      </>}
                </div>
                <div className='gpc-rod'>Respeita o filtro do cabeçalho · clique numa rua ou num ponto do mapa para destacar · atualizado às {quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
              </div>
              )}
    </div>
  )
}

export default Widget
