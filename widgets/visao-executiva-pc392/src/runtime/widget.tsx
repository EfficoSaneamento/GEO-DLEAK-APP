import { React, type AllWidgetProps, DataSourceComponent, type DataSource } from 'jimu-core'
import { loadArcGISJSAPIModules } from 'jimu-arcgis'
import { S, fmt, buscar, atualizarCamada, dataBR, vazio, nomeDe, dia, rotuloMes, type Fonte } from 'widgets/shared-code/pc392'
import { MapaPC392, SVG_CANO_QUEBRADO, SVG_CANO_REMENDADO } from 'widgets/shared-code/mapa-pc392'
import { calcular, editDateValido, periodosIgnorar } from 'widgets/shared-code/volume-pc392'
import { type Sit, type Veic, COR, ROT, urlCarro, haQuanto, hora, acharCamada, lerVeiculos, SYNC_ATRASADO_MIN } from 'widgets/shared-code/frota-pc392'
import { Icone, Esqueleto, EstiloUI } from 'widgets/shared-code/ui-pc392'
import { LOGO_EFFICOGIS_CLARO } from './logo-efficogis'

// Visão Executiva (modo TV): Central de Monitoramento + Veículos numa tela só, escura, com letras grandes,
// relógio e atualização automática (vazamentos a cada 2 min, veículos a cada 1 min). Botão de tela cheia e
// "tour" opcional que passa pelos vazamentos de rede em alerta. Respeita o filtro do cabeçalho.
// useDataSources: [0] OCORRÊNCIAS. config: { calculo, editDateIgnorar, webmapItemId, camadaUrl, tourSeg } (iguais aos
// da Central de Monitoramento e da página Veículos).

const CAMPOS = ['objectid', 'data_rel_v', 'endereco_vaz', 'Num_imovel_vaz', 'Local_vaz', 'vaz_confirmado', 'vaz_repaarado', 'medicao_vaz', 'tipo_vaz', 'EditDate', 'planta_v', 'subsetor_abastecimento_v']
const WEBMAP = '699d64937a184cf89462f290d1a8e6c7'
const ATUALIZA_OC_MS = 120000
const ATUALIZA_VEIC_MS = 60000
const DIA = 86400000
const svgUrl = (s: string) => `data:image/svg+xml;utf8,${encodeURIComponent(s)}`

interface Alerta { id: number, quando: number, end: string, setor: string, planta: string, tipo: string }

// Identidade visual Effico: verde-petróleo escuro, verde Effico (#687c5a) e menta como destaque
const C = { bg: '#0b1917', painel: '#12241f', borda: 'rgba(190,220,195,.11)', texto: '#eef3ee', fraco: '#9bb2a4', verde: '#7fd18b', vermelho: '#f87171', ambar: '#fbbf24', azul: '#3fd6b0', effico: '#8fae7a' }

const CSS = `
.vex{position:relative;height:100%;width:100%;background:radial-gradient(1100px 520px at -5% -10%,rgba(104,124,90,.32),transparent 60%),radial-gradient(900px 600px at 105% 110%,rgba(31,74,74,.45),transparent 60%),${C.bg};color:${C.texto};font-family:"Segoe UI",Roboto,Arial,sans-serif;box-sizing:border-box;padding:clamp(8px,1vw,18px);display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:clamp(8px,.9vw,16px);overflow:hidden}
.vex *{box-sizing:border-box}
.vex-top{display:flex;align-items:center;gap:clamp(10px,1.4vw,28px)}
.vex-marca{display:flex;align-items:center;gap:12px;min-width:0}
.vex-marca .lg{height:clamp(38px,3.2vw,62px);width:auto;flex:none;display:block}
.vex-marca .sep{width:1px;align-self:stretch;margin:4px 2px;background:linear-gradient(180deg,transparent,rgba(190,220,195,.35),transparent);flex:none}
.vex-marca h1{margin:0;color:${C.texto};font-size:clamp(17px,1.5vw,30px);font-weight:700;letter-spacing:.01em;white-space:nowrap}
.vex-marca h1 b{color:${C.effico};font-weight:800}
.vex-marca p{margin:2px 0 0;font-size:clamp(11px,.8vw,15px);color:${C.fraco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-dir{margin-left:auto;display:flex;align-items:center;gap:clamp(10px,1.2vw,24px)}
.vex-vivo{display:inline-flex;align-items:center;gap:8px;font-size:clamp(11px,.8vw,15px);color:${C.fraco};white-space:nowrap}
.vex-vivo i{width:10px;height:10px;border-radius:50%;background:${C.verde};animation:vexp 2s infinite}
.vex-vivo.atraso i{background:${C.ambar};animation:none}
@keyframes vexp{0%{box-shadow:0 0 0 0 rgba(74,222,128,.7)}70%{box-shadow:0 0 0 10px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}
.vex-rel{text-align:right;line-height:1}
.vex-rel b{display:block;font-size:clamp(26px,2.6vw,54px);font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.02em}
.vex-rel span{font-size:clamp(11px,.8vw,15px);color:${C.fraco};text-transform:capitalize}
.vex-bt{border:1px solid ${C.borda};background:rgba(255,255,255,.05);color:${C.texto};border-radius:10px;height:clamp(32px,2.4vw,44px);padding:0 clamp(10px,.8vw,16px);font:inherit;font-size:clamp(12px,.8vw,15px);cursor:pointer;white-space:nowrap}
.vex-bt:hover{background:rgba(255,255,255,.12)}
.vex-bt.on{border-color:${C.azul};color:${C.azul}}
.vex-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(8px,.8vw,16px)}
.vex-k{background:linear-gradient(180deg,rgba(255,255,255,.025),transparent),${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,.9vw,18px) clamp(12px,1vw,20px);position:relative;overflow:hidden;min-width:0}
.vex-k:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--c)}
.vex-k .t{font-size:clamp(10px,.72vw,14px);font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:${C.fraco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-k .v{font-size:clamp(26px,2.7vw,58px);font-weight:700;line-height:1.08;margin-top:4px;font-variant-numeric:tabular-nums;white-space:nowrap}
.vex-k .v small{font-size:.45em;font-weight:600;color:${C.fraco};margin-left:6px}
.vex-k .s{font-size:clamp(11px,.78vw,15px);color:${C.fraco};margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-k .s b{color:var(--c)}
.vex-k.alerta .v{color:${C.vermelho}}
.vex-k.alerta.pulsa{animation:vexa 2.4s infinite}
@keyframes vexa{0%,100%{box-shadow:0 0 0 0 rgba(248,113,113,0)}50%{box-shadow:0 0 0 3px rgba(248,113,113,.35)}}
.vex-corpo{display:grid;grid-template-columns:minmax(0,1fr) clamp(320px,26vw,520px);gap:clamp(8px,.8vw,16px);min-height:0}
.vex-mapa{position:relative;border-radius:14px;overflow:hidden;border:1px solid ${C.borda};background:#0f201d;min-height:0}
.vex-mapa .mpc{height:100%}
.vex-leg{position:absolute;left:12px;bottom:12px;z-index:3;background:rgba(11,25,23,.88);border:1px solid ${C.borda};border-radius:10px;padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px 16px;font-size:clamp(11px,.75vw,14px);max-width:calc(100% - 24px)}
.vex-leg span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.vex-leg img{height:18px}
.vex-foco{position:absolute;right:12px;top:12px;z-index:3;background:rgba(11,25,23,.92);border:1px solid rgba(248,113,113,.5);border-radius:12px;padding:10px 14px;max-width:min(420px,60%);font-size:clamp(12px,.85vw,16px)}
.vex-foco .h{color:${C.vermelho};font-weight:700;font-size:.85em;letter-spacing:.06em;text-transform:uppercase}
.vex-lado{min-width:0;display:grid;grid-template-rows:auto minmax(0,1fr);gap:clamp(8px,.8vw,16px);min-height:0}
.vex-p{min-width:0;background:${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,.9vw,16px);display:flex;flex-direction:column;min-height:0}
.vex-p h3{margin:0 0 8px;font-size:clamp(12px,.85vw,16px);font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${C.fraco};display:flex;justify-content:space-between;align-items:center;gap:8px}
.vex-p h3 small{font-weight:600;letter-spacing:0;text-transform:none;font-size:.9em}
.vex-fr{display:flex;flex-direction:column;gap:6px;max-height:34vh;overflow:hidden}
.vex-v{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:10px;background:rgba(255,255,255,.035);border:1px solid transparent}
.vex-v img{width:clamp(34px,2.4vw,46px);flex:none}
.vex-v .c{flex:1;min-width:0}
.vex-v .pl{font-size:clamp(14px,1vw,19px);font-weight:700;letter-spacing:.03em}
.vex-v .m{font-size:clamp(11px,.75vw,14px);color:${C.fraco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-tag{font-size:clamp(10px,.72vw,13px);font-weight:700;border-radius:999px;padding:3px 10px;white-space:nowrap}
.vex-av{flex:1;min-height:0;overflow:hidden;position:relative}
.vex-avl{display:flex;flex-direction:column;gap:6px}
.vex-avl.rola{animation:vexr var(--dur) linear infinite}
.vex-av:hover .vex-avl.rola{animation-play-state:paused}
@keyframes vexr{0%{transform:translateY(0)}100%{transform:translateY(-50%)}}
.vex-a{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-radius:10px;background:rgba(248,113,113,.07);border-left:4px solid ${C.vermelho}}
.vex-a.sel{background:rgba(248,113,113,.2)}
.vex-a img{width:clamp(26px,1.8vw,34px);flex:none}
.vex-a .c{flex:1;min-width:0}
.vex-a .l1{display:flex;justify-content:space-between;gap:8px;font-size:clamp(12px,.85vw,16px);font-weight:700}
.vex-a .l1 span{font-weight:500;color:${C.fraco};font-size:.85em;white-space:nowrap}
.vex-a .l2{font-size:clamp(11px,.78vw,15px);color:#cfdcd3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-novo{font-size:10px;font-weight:800;color:#fff;background:${C.vermelho};border-radius:999px;padding:1px 7px;margin-left:6px;vertical-align:2px}
.vex-ok{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;color:${C.verde};font-size:clamp(14px,1vw,20px);font-weight:600}
.vex-msg{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;color:${C.fraco};font-size:clamp(12px,.85vw,16px);padding:12px;line-height:1.5}
.vex-rod{display:flex;align-items:center;gap:14px;background:${C.painel};border:1px solid ${C.borda};border-radius:12px;padding:8px 14px;overflow:hidden;font-size:clamp(12px,.85vw,16px)}
.vex-rod .r{flex:none;font-weight:700;color:${C.azul};letter-spacing:.06em;text-transform:uppercase;font-size:.85em}
.vex-tk{flex:1;overflow:hidden;white-space:nowrap;mask-image:linear-gradient(90deg,transparent,#000 3%,#000 97%,transparent)}
.vex-tk div{display:inline-block;padding-left:100%;animation:vext var(--dur) linear infinite}
.vex-tk span{margin-right:48px}
.vex-tk b{color:#fff}
@keyframes vext{0%{transform:translateX(0)}100%{transform:translateX(-100%)}}
.vex-aviso{color:${C.ambar}}
.vex-dots{display:inline-flex;gap:5px;align-items:center}
.vex-dots i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.22);cursor:pointer}
.vex-dots i.on{background:${C.azul};width:20px;border-radius:4px}
.vex-slide{min-height:0;display:grid;gap:clamp(8px,.8vw,16px);animation:vexf .6s ease}
@keyframes vexf{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.vex-sl-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.vex-sl-h h2{margin:0;font-size:clamp(16px,1.3vw,26px)}
.vex-sl-h span{color:${C.fraco};font-size:clamp(11px,.8vw,15px)}
.vex-ev{grid-template-columns:minmax(0,1fr) clamp(240px,20vw,380px);grid-template-rows:minmax(0,1fr)}
.vex-ch{background:${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,1vw,20px);display:flex;flex-direction:column;min-height:0}
.vex-ch svg{flex:1;min-height:0;width:100%}
.vex-ch svg text{font-family:"Segoe UI",Roboto,Arial,sans-serif}
.vex-st{display:flex;flex-direction:column;gap:clamp(8px,.8vw,16px)}
.vex-st .vex-k{flex:1;display:flex;flex-direction:column;justify-content:center}
.vex-se{background:${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,1vw,20px);display:flex;flex-direction:column;gap:clamp(6px,.6vw,12px);min-height:0;overflow:hidden}
.vex-sr{display:grid;grid-template-columns:clamp(26px,1.8vw,36px) minmax(120px,1.2fr) minmax(0,3fr) repeat(3,minmax(70px,.7fr));gap:clamp(8px,.8vw,16px);align-items:center;font-size:clamp(12px,.95vw,18px)}
.vex-sr.h{font-size:clamp(10px,.72vw,13px);color:${C.fraco};text-transform:uppercase;letter-spacing:.06em;font-weight:700}
.vex-sr .o{width:clamp(24px,1.7vw,34px);height:clamp(24px,1.7vw,34px);border-radius:8px;background:rgba(255,255,255,.07);display:flex;align-items:center;justify-content:center;font-weight:700;color:${C.fraco}}
.vex-sr .o.top{background:${C.azul};color:${C.bg}}
.vex-sr .n{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-sr .b{height:clamp(10px,.8vw,16px);border-radius:6px;background:rgba(255,255,255,.06);overflow:hidden;display:flex}
.vex-sr .b span{height:100%}
.vex-sr .x{text-align:right;font-variant-numeric:tabular-nums;font-weight:700}
.vex-novoal{position:absolute;left:50%;top:clamp(70px,7vw,120px);transform:translateX(-50%);z-index:20;background:#7f1d1d;border:2px solid ${C.vermelho};color:#fff;border-radius:16px;padding:clamp(10px,1vw,18px) clamp(16px,1.6vw,30px);box-shadow:0 12px 40px rgba(0,0,0,.5);display:flex;gap:14px;align-items:center;font-size:clamp(14px,1.1vw,22px);animation:vexn 1s ease 3;max-width:80%}
.vex-novoal small{display:block;color:#fecaca;font-size:.75em;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.vex-novoal button{border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:4px 8px;cursor:pointer;margin-left:6px}
@keyframes vexn{0%,100%{box-shadow:0 12px 40px rgba(0,0,0,.5)}50%{box-shadow:0 0 0 8px rgba(248,113,113,.45)}}
@media (max-width:1100px){.vex{overflow:auto;grid-template-rows:auto auto auto auto}.vex-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.vex-corpo{grid-template-columns:1fr}.vex-mapa{height:460px}.vex-fr{max-height:none}.vex-av{max-height:420px}}
@media (max-width:640px){.vex-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.vex-top{flex-wrap:wrap}.vex-dir{margin-left:0}}
@media (prefers-reduced-motion:reduce){.vex-avl.rola,.vex-tk div,.vex-vivo i,.vex-k.alerta.pulsa{animation:none}}
`

/** Dois bipes curtos (Web Audio). Os navegadores só tocam som depois de um clique na página — por isso o botão "Som". */
function bipe () {
  try {
    const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext; if (!Ctx) return
    const ctx = new Ctx()
    ;[0, 0.28].forEach(t0 => {
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = 880
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t0); g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t0 + 0.2)
      o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + 0.22)
    })
    setTimeout(() => { try { ctx.close() } catch (e) { /* ok */ } }, 1000)
  } catch (e) { /* sem som */ }
}

const ehNao = (f: Fonte, v: any) => !vazio(v) && /^n[aã]o$/i.test(String(nomeDe(f, 'vaz_confirmado', v) || v).trim())

type MesV = { mes: string, ap: number, cf: number, nao: number }
function TelaEvolucao ({ mensal }: { mensal: MesV[] }) {
  const W = 1000; const H = 420; const m = { l: 56, r: 56, t: 24, b: 40 }
  const iw = W - m.l - m.r; const ih = H - m.t - m.b
  const max = Math.max(1, ...mensal.map(x => x.ap))
  const y = (v: number) => m.t + ih - v / max * ih
  const yp = (p: number) => m.t + ih - p / 100 * ih
  const gw = iw / Math.max(1, mensal.length); const bw = Math.min(34, gw / 2 - 6)
  const taxa = (x: MesV) => x.cf + x.nao ? x.cf / (x.cf + x.nao) * 100 : null
  const pts = mensal.map((x, i) => [m.l + gw * i + gw / 2, taxa(x)] as [number, number | null]).filter(p => p[1] !== null) as Array<[number, number]>
  const media = mensal.length ? mensal.reduce((s, x) => s + x.ap, 0) / mensal.length : 0
  const melhor = mensal.reduce((b, x) => (!b || x.ap > b.ap ? x : b), null as MesV | null)
  const tot = mensal.reduce((s, x) => ({ cf: s.cf + x.cf, nao: s.nao + x.nao }), { cf: 0, nao: 0 })
  const atual = (dia(Date.now()) || '').slice(0, 7)
  return (
    <div className='vex-slide vex-ev'>
      <div className='vex-ch'>
        <div className='vex-sl-h'><h2>Evolução mensal</h2><span>apontados · confirmados · assertividade (linha) · últimos {mensal.length} meses</span></div>
        {mensal.length
          ? <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio='none' role='img' aria-label='Evolução mensal'>
              {[0.25, 0.5, 0.75, 1].map(f => <line key={f} x1={m.l} x2={W - m.r} y1={m.t + ih - f * ih} y2={m.t + ih - f * ih} stroke='rgba(255,255,255,.06)' />)}
              <line x1={m.l} x2={W - m.r} y1={m.t + ih} y2={m.t + ih} stroke='rgba(255,255,255,.2)' />
              {mensal.map((x, i) => {
                const cx = m.l + gw * i + gw / 2; const ult = i === mensal.length - 1
                return (
                  <g key={x.mes} opacity={ult ? 1 : 0.8}>
                    <rect x={cx - bw - 2} y={y(x.ap)} width={bw} height={m.t + ih - y(x.ap)} rx={4} fill='#64748b' />
                    <rect x={cx + 2} y={y(x.cf)} width={bw} height={m.t + ih - y(x.cf)} rx={4} fill={C.verde} />
                    <text x={cx - bw / 2 - 2} y={y(x.ap) - 8} textAnchor='middle' fontSize='15' fontWeight='700' fill={C.texto}>{fmt(x.ap)}</text>
                    <text x={cx} y={H - 12} textAnchor='middle' fontSize='15' fill={ult ? C.texto : C.fraco} fontWeight={ult ? 700 : 400}>{rotuloMes(x.mes)}{x.mes === atual ? '*' : ''}</text>
                  </g>
                )
              })}
              {pts.length > 1 && <polyline points={pts.map(([x, p]) => `${x},${yp(p)}`).join(' ')} fill='none' stroke={C.azul} strokeWidth={3} strokeLinejoin='round' />}
              {pts.map(([x, p], i) => <g key={i}><circle cx={x} cy={yp(p)} r={5} fill={C.bg} stroke={C.azul} strokeWidth={3} /><text x={x} y={yp(p) - 12} textAnchor='middle' fontSize='13' fontWeight='700' fill={C.azul}>{fmt(p, 0)}%</text></g>)}
            </svg>
          : <div className='vex-msg'>Sem dados no filtro atual.</div>}
        <div className='vex-leg' style={{ position: 'static', marginTop: 8, alignSelf: 'flex-start' }}>
          <span><i style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: '#64748b' }} />Apontados</span>
          <span><i style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: C.verde }} />Confirmados</span>
          <span><i style={{ display: 'inline-block', width: 16, height: 3, background: C.azul }} />Assertividade do mês</span>
          <span>* mês em andamento</span>
        </div>
      </div>
      <div className='vex-st'>
        <div className='vex-k' style={{ '--c': C.effico } as any}><div className='t'>Média mensal</div><div className='v'>{fmt(media, 0)}</div><div className='s'>vazamentos apontados por mês</div></div>
        <div className='vex-k' style={{ '--c': C.azul } as any}><div className='t'>Melhor mês</div><div className='v'>{melhor ? fmt(melhor.ap) : '—'}</div><div className='s'>{melhor ? rotuloMes(melhor.mes) : ''}</div></div>
        <div className='vex-k' style={{ '--c': C.verde } as any}><div className='t'>Assertividade no período</div><div className='v'>{tot.cf + tot.nao ? `${fmt(tot.cf / (tot.cf + tot.nao) * 100, 1)}%` : '—'}</div><div className='s'>{fmt(tot.cf)} confirmados de {fmt(tot.cf + tot.nao)} validados</div></div>
      </div>
    </div>
  )
}
function TelaSetores ({ setores }: { setores: Array<{ nome: string, ap: number, cf: number, nao: number, alerta: number }> }) {
  const top = setores.slice(0, 10); const max = Math.max(1, ...top.map(s => s.ap))
  return (
    <div className='vex-slide' style={{ gridTemplateRows: 'minmax(0,1fr)' }}>
      <div className='vex-se'>
        <div className='vex-sl-h'><h2>Setores com mais vazamentos</h2><span>{fmt(setores.length)} setores no filtro · barra = apontados (verde = confirmados)</span></div>
        <div className='vex-sr h'><span /><span>Setor</span><span>Apontados</span><span style={{ textAlign: 'right' }}>Total</span><span style={{ textAlign: 'right' }}>Assertiv.</span><span style={{ textAlign: 'right' }}>Rede em alerta</span></div>
        {top.map((s, i) => (
          <div key={s.nome} className='vex-sr'>
            <span className={`o ${i < 3 ? 'top' : ''}`}>{i + 1}</span>
            <span className='n' title={s.nome}>{s.nome}</span>
            <span className='b' style={{ width: `${Math.max(4, s.ap / max * 100)}%` }}><span style={{ width: `${s.cf / s.ap * 100}%`, background: C.verde }} /><span style={{ flex: 1, background: '#64748b' }} /></span>
            <span className='x'>{fmt(s.ap)}</span>
            <span className='x' style={{ color: C.verde }}>{s.cf + s.nao ? `${fmt(s.cf / (s.cf + s.nao) * 100, 0)}%` : '—'}</span>
            <span className='x' style={{ color: s.alerta ? C.vermelho : C.fraco }}>{fmt(s.alerta)}</span>
          </div>
        ))}
        {!top.length && <div className='vex-msg'>Sem dados no filtro atual.</div>}
      </div>
    </div>
  )
}

const Widget = (props: AllWidgetProps<any>) => {
  const uds: any[] = (props.useDataSources as any) || []
  const webmap = props.config?.webmapItemId || WEBMAP
  const ignorar = React.useMemo(() => periodosIgnorar(props.config?.editDateIgnorar), [props.config?.editDateIgnorar])
  const tourMs = Math.max(5, Number(props.config?.tourSeg) || 10) * 1000
  const raiz = React.useRef<HTMLDivElement>(null)
  const dsRef = React.useRef<DataSource | null>(null)
  const [fonte, setFonte] = React.useState<Fonte | null>(null)
  const [where, setWhere] = React.useState('1=1')
  const [erro, setErro] = React.useState('')
  const [quando, setQuando] = React.useState<Date | null>(null)
  const [agora, setAgora] = React.useState(new Date())
  const [cheia, setCheia] = React.useState(false)
  const [tour, setTour] = React.useState(!!props.config?.tourAutomatico)
  const [passo, setPasso] = React.useState(-1)
  const rodizioMs = Math.max(10, Number(props.config?.rodizioSeg) || 25) * 1000
  const [rodizio, setRodizio] = React.useState(!!props.config?.rodizioAutomatico)
  const [slide, setSlide] = React.useState(0)
  const [som, setSom] = React.useState(false)
  const somRef = React.useRef(false); somRef.current = som
  const [novoAl, setNovoAl] = React.useState<Alerta | null>(null)
  const vistos = React.useRef<{ ids: Set<number>, where: string } | null>(null)
  // veículos
  const [urlV, setUrlV] = React.useState('')
  const [procV, setProcV] = React.useState(true)
  const [veics, setVeics] = React.useState<Veic[] | null>(null)
  const [erroV, setErroV] = React.useState('')
  // mapa
  const mapa = React.useRef<any>(null) // { view, gl, Graphic, oc }
  const [mapaOk, setMapaOk] = React.useState(false)
  const timer = React.useRef<any>(null); const seq = React.useRef(0)

  // ---- vazamentos ----
  const recarregar = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const ds: any = dsRef.current; if (!ds) return
      const n = ++seq.current
      try {
        const f = await buscar(ds, CAMPOS)
        if (n !== seq.current) return
        setFonte(f); setErro(''); setQuando(new Date()); setWhere(String(ds.getCurrentQueryParams?.()?.where || '1=1'))
      } catch (e) { if (n === seq.current) setErro(String((e as any)?.message || e)) }
    }, 250)
  }, [])
  React.useEffect(() => {
    const t = setInterval(() => { try { atualizarCamada(dsRef.current) } catch (e) { /* ok */ } recarregar() }, ATUALIZA_OC_MS)
    return () => { clearInterval(t); clearTimeout(timer.current) }
  }, [recarregar])

  // ---- relógio ----
  React.useEffect(() => { const t = setInterval(() => setAgora(new Date()), 15000); return () => clearInterval(t) }, [])

  // ---- tela cheia ----
  React.useEffect(() => {
    const f = () => setCheia(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])
  const alternarTela = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen?.()
      else raiz.current?.requestFullscreen?.()
    } catch (e) { /* navegador sem tela cheia */ }
  }

  // ---- veículos ----
  React.useEffect(() => {
    let vivo = true
    acharCamada(String(props.config?.camadaUrl || ''), webmap).then(u => { if (vivo) { setUrlV(u); setProcV(false) } }).catch(() => { if (vivo) setProcV(false) })
    return () => { vivo = false }
  }, [props.config?.camadaUrl, webmap])
  const carregarV = React.useCallback(async () => {
    if (!urlV) return
    try { setVeics(await lerVeiculos(urlV)); setErroV('') } catch (e) { setErroV(String((e as any)?.message || e)) }
  }, [urlV])
  React.useEffect(() => {
    carregarV()
    const t = setInterval(carregarV, ATUALIZA_VEIC_MS)
    return () => clearInterval(t)
  }, [carregarV])

  // ---- mapa: recebe a MapView do mapa compartilhado e põe os carrinhos por cima ----
  const aoView = React.useCallback((view: any) => {
    loadArcGISJSAPIModules(['esri/layers/GraphicsLayer', 'esri/Graphic']).then(([GraphicsLayer, Graphic]) => {
      const gl = new GraphicsLayer({ title: 'Veículos', listMode: 'hide' })
      view.map.add(gl)
      const campos = (l: any) => new Set((l.fields || []).map((f: any) => String(f.name).toLowerCase()))
      const vazs = view.map.allLayers.toArray().filter((l: any) => l.type === 'feature' && campos(l).has('vaz_confirmado') && l.renderer?.type !== 'heatmap')
      const oc = vazs.find((l: any) => /service_54092af3defc462aa66799c7dd2fb04b/.test(String(l.url || ''))) || vazs[0] || null
      mapa.current = { view, gl, Graphic, oc, enquadrou: false }
      // mapa de fundo escuro (combina com a tela); se não carregar, volta ao fundo original
      if (props.config?.mapaEscuro !== false && view.map.basemap) {
        const antigo = view.map.basemap
        try {
          view.map.basemap = 'dark-gray-vector'
          Promise.resolve(view.map.basemap?.load?.()).catch(() => { try { view.map.basemap = antigo } catch (e) { /* ok */ } })
        } catch (e) { try { view.map.basemap = antigo } catch (e2) { /* ok */ } }
      }
      setMapaOk(true)
    }).catch(() => { /* sem carrinhos, o mapa de vazamentos continua */ })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => () => { mapa.current = null }, [])

  React.useEffect(() => {
    const m = mapa.current; if (!m || !mapaOk || !veics) return
    m.gl.removeAll()
    veics.filter(v => v.geom).forEach(v => {
      const geometry = { type: 'point', x: v.geom.x, y: v.geom.y, spatialReference: { wkid: 102100 } }
      m.gl.add(new m.Graphic({ geometry, attributes: { id: v.id }, symbol: { type: 'picture-marker', url: urlCarro(COR[v.sit]), width: '44px', height: '30px' } }))
      m.gl.add(new m.Graphic({ geometry, attributes: { id: v.id }, symbol: { type: 'text', text: v.placa, color: [255, 255, 255, 1], haloColor: [10, 21, 32, 1], haloSize: 2, yoffset: -25, font: { size: 11, weight: 'bold', family: 'Segoe UI' } } }))
    })
  }, [veics, mapaOk])

  // ---- números ----
  const ehSimF = (c: string, v: any) => !!fonte && !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(fonte, c, v).toLowerCase() === 'sim')
  const n = React.useMemo(() => {
    if (!fonte) return null
    const t0 = Date.now()
    let conf = 0; let nao = 0; let rep = 0; let novos7 = 0; let rep7 = 0
    const alertas: Alerta[] = []; let redeOk = 0
    fonte.linhas.forEach(l => {
      const sim = ehSimF('vaz_confirmado', l.vaz_confirmado); const r = ehSimF('vaz_repaarado', l.vaz_repaarado)
      if (sim) conf++; else if (ehNao(fonte, l.vaz_confirmado)) nao++
      if (r) { rep++; const q = editDateValido(l.EditDate, ignorar); if (q && t0 - q < 7 * DIA) rep7++ }
      if (Number(l.data_rel_v) && t0 - Number(l.data_rel_v) < 7 * DIA) novos7++
      const tipo = nomeDe(fonte, 'Local_vaz', l.Local_vaz)
      if (/rede/i.test(tipo)) {
        if (r) redeOk++
        else alertas.push({ id: l.objectid, quando: Number(l.data_rel_v) || 0, end: vazio(l.endereco_vaz) ? 'Endereço não informado' : `${String(l.endereco_vaz).trim()}${vazio(l.Num_imovel_vaz) ? '' : `, ${l.Num_imovel_vaz}`}`, setor: nomeDe(fonte, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v), planta: vazio(l.planta_v) ? '' : String(l.planta_v), tipo })
      }
    })
    alertas.sort((a, b) => b.quando - a.quando)
    // por mês (data do apontamento) e por setor
    const meses = new Map<string, { ap: number, cf: number, nao: number }>()
    const setores = new Map<string, { ap: number, cf: number, nao: number, alerta: number }>()
    fonte.linhas.forEach(l => {
      const sim = ehSimF('vaz_confirmado', l.vaz_confirmado); const nn = !sim && ehNao(fonte, l.vaz_confirmado)
      const d = dia(l.data_rel_v)
      if (d) { const k = d.slice(0, 7); const m = meses.get(k) || { ap: 0, cf: 0, nao: 0 }; m.ap++; if (sim) m.cf++; if (nn) m.nao++; meses.set(k, m) }
      const st = nomeDe(fonte, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v) || 'Não informado'
      const x = setores.get(st) || { ap: 0, cf: 0, nao: 0, alerta: 0 }; x.ap++; if (sim) x.cf++; if (nn) x.nao++
      if (/rede/i.test(nomeDe(fonte, 'Local_vaz', l.Local_vaz)) && !ehSimF('vaz_repaarado', l.vaz_repaarado)) x.alerta++
      setores.set(st, x)
    })
    const mensal = [...meses.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([mes, v]) => ({ mes, ...v }))
    const porSetor = [...setores.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.ap - a.ap)
    return { total: fonte.linhas.length, conf, nao, rep, novos7, rep7, alertas, redeOk, mensal, porSetor, calc: calcular(fonte, props.config?.calculo, ignorar) }
  }, [fonte, ignorar, props.config?.calculo]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- rodízio de telas: mapa e frota → evolução mensal → setores ----
  React.useEffect(() => {
    if (!rodizio) return
    const t = setInterval(() => setSlide(x => (x + 1) % 3), rodizioMs)
    return () => clearInterval(t)
  }, [rodizio, rodizioMs])

  // ---- vazamento de rede NOVO: aviso grande na tela (e bipe, se o som estiver ligado) ----
  React.useEffect(() => {
    if (!n) return
    const ids = new Set(n.alertas.map(a => a.id))
    const v = vistos.current
    vistos.current = { ids, where }
    if (!v || v.where !== where) return // primeira leitura ou filtro trocado: não é "novo"
    const novos = n.alertas.filter(a => !v.ids.has(a.id))
    if (!novos.length) return
    setNovoAl(novos[0])
    if (somRef.current) bipe()
    const t = setTimeout(() => setNovoAl(null), 30000)
    return () => clearTimeout(t)
  }, [n]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- tour: passa pelos vazamentos de rede em alerta (mais novos primeiro) e volta à visão geral ----
  const nTour = Math.min(8, n?.alertas.length || 0)
  React.useEffect(() => {
    if (!tour || !nTour || slide !== 0) { setPasso(-1); return }
    const t = setInterval(() => setPasso(p => (p + 1 >= nTour ? -1 : p + 1)), tourMs)
    return () => clearInterval(t)
  }, [tour, nTour, tourMs, slide])
  const focoAlerta = passo >= 0 && n ? n.alertas[passo] : null
  React.useEffect(() => {
    const m = mapa.current; if (!m || !mapaOk) return
    let vivo = true
    try { m.hl?.remove() } catch (e) { /* ok */ }
    if (focoAlerta && m.oc) {
      m.oc.queryFeatures({ objectIds: [focoAlerta.id], returnGeometry: true, outFields: [m.oc.objectIdField] }).then(async (r: any) => {
        const f = r?.features?.[0]; if (!vivo || !f?.geometry) return
        m.view.goTo({ target: f.geometry, zoom: 16 }, { duration: 1200 }).catch(() => {})
        try { const lv = await m.view.whenLayerView(m.oc); if (vivo) m.hl = lv.highlight([f]) } catch (e) { /* ok */ }
      }).catch(() => {})
    } else if (m.inicio) {
      m.view.goTo(m.inicio, { duration: 1200 }).catch(() => {})
    }
    return () => { vivo = false }
  }, [focoAlerta?.id, mapaOk]) // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { // guarda a visão geral para voltar depois do tour
    const m = mapa.current; if (m && mapaOk && !m.inicio && m.view?.extent) { try { m.inicio = m.view.extent.clone ? m.view.extent.clone() : m.view.extent } catch (e) { /* ok */ } }
  }, [mapaOk, tour])

  if (!uds.length) return <div className='vex'><style>{CSS}</style>Configure a camada OCORRÊNCIAS.</div>

  const cont = (s: Sit) => (veics || []).filter(v => v.sit === s).length
  const ultimaSync = Math.max(0, ...(veics || []).map(v => v.sync || 0)) || null
  const atrasoV = ultimaSync !== null && Date.now() - ultimaSync > SYNC_ATRASADO_MIN * 60000
  const assert = n && n.conf + n.nao ? n.conf / (n.conf + n.nao) * 100 : null
  const calc = n?.calc
  const recente = (ms: number) => ms && Date.now() - ms < 48 * 3600000
  const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
  const dataLonga = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long' })
  const relogio = agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  const filtrado = where && where !== '1=1'

  const Kpi = ({ t, v, s, c, cls = '' }: { t: string, v: React.ReactNode, s: React.ReactNode, c: string, cls?: string }) => (
    <div className={`vex-k ${cls}`} style={{ '--c': c } as any}><div className='t' title={t}>{t}</div><div className='v'>{v}</div><div className='s'>{s}</div></div>
  )

  const alertas = n?.alertas || []
  const rolar = alertas.length > 6
  const listaAv = rolar ? [...alertas.slice(0, 40), ...alertas.slice(0, 40)] : alertas
  const ticker: React.ReactNode[] = n
    ? [
        <span key='a'>Assertividade <b>{assert === null ? '—' : `${fmt(assert, 1)}%`}</b> ({fmt(n.conf)} confirmados de {fmt(n.conf + n.nao)} validados)</span>,
        <span key='b'>Últimos 7 dias: <b>{fmt(n.novos7)}</b> vazamentos encontrados · <b>{fmt(n.rep7)}</b> reparados</span>,
        <span key='c'>Rede: <b>{fmt(alertas.length)}</b> em alerta · <b>{fmt(n.redeOk)}</b> reparados</span>,
        calc ? <span key='d'>Volume estimado: <b>{fmt(calc.desperdicado, 0)} m³</b> desperdiçados · <b>{fmt(calc.recuperado, 0)} m³</b> recuperados</span> : null,
        veics ? <span key='e'>Frota: <b>{fmt(cont('ligado'))}</b> ligados · {fmt(cont('desligado'))} desligados · {fmt(cont('semSinal'))} sem comunicação{ultimaSync ? ` · Contele às ${hora(ultimaSync)}` : ''}</span> : null,
        filtrado ? <span key='f' className='vex-aviso'>Filtro do cabeçalho ativo</span> : null
      ].filter(Boolean)
    : []

  return (
    <div className='jimu-widget vex' ref={raiz}>
      <style>{CSS}</style><EstiloUI />
      <DataSourceComponent useDataSource={uds[0]} widgetId={props.id} onDataSourceCreated={(ds) => { dsRef.current = ds; recarregar() }}
        onQueryRequired={() => recarregar()} onCreateDataSourceFailed={() => setErro('Não foi possível abrir a camada OCORRÊNCIAS.')} />

      <div className='vex-top'>
        <div className='vex-marca'>
          <img className='lg' src={LOGO_EFFICOGIS_CLARO} alt='EfficoGIS' /><span className='sep' />
          <div><h1>Visão Executiva · <b>PC 392</b></h1><p>DV Extremo Norte II · Sabesp · vazamentos e frota em tempo real</p></div>
        </div>
        <div className='vex-dir'>
          <span className={`vex-vivo ${atrasoV ? 'atraso' : ''}`}><i />{quando ? `Atualizado às ${quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Carregando…'}</span>
          <span className='vex-dots' aria-label='Telas'>{['Mapa e frota', 'Evolução mensal', 'Setores'].map((t, i) => <i key={t} className={slide === i ? 'on' : ''} title={t} onClick={() => setSlide(i)} />)}</span>
          <button type='button' className={`vex-bt ${rodizio ? 'on' : ''}`} onClick={() => setRodizio(!rodizio)} title='Alterna sozinho entre as telas: mapa e frota, evolução mensal e setores'><Icone n='atualizar' s={13} /> {rodizio ? 'Rodízio ligado' : 'Rodízio'}</button>
          <button type='button' className={`vex-bt ${som ? 'on' : ''}`} onClick={() => { const x = !som; setSom(x); if (x) bipe() }} title='Bipe quando surgir um vazamento de rede novo'><Icone n={som ? 'som' : 'semSom'} s={14} /></button>
          <button type='button' className={`vex-bt ${tour ? 'on' : ''}`} onClick={() => { setSlide(0); setTour(!tour) }} title='Passa pelos vazamentos de rede em alerta, um a um'>{tour ? <><Icone n='stop' s={13} /> Parar tour</> : <><Icone n='play' s={13} /> Tour</>}</button>
          <button type='button' className='vex-bt' onClick={alternarTela} title='Tela cheia (TV)'>{cheia ? <><Icone n='sairTela' s={14} /> Sair da tela cheia</> : <><Icone n='telaCheia' s={14} /> Tela cheia</>}</button>
          <div className='vex-rel'><b>{relogio}</b><span>{dataLonga}</span></div>
        </div>
      </div>

      <div className='vex-kpis'>
        <Kpi t='Vazamentos encontrados' c={C.effico} v={n ? fmt(n.total) : '…'} s={n ? <><b>+{fmt(n.novos7)}</b> nos últimos 7 dias</> : ''} />
        <Kpi t='Confirmados pelo cliente' c={C.verde} v={n ? <>{fmt(n.conf)}</> : '…'} s={n ? <><b>{assert === null ? '—' : `${fmt(assert, 1)}%`}</b> de assertividade</> : ''} />
        <Kpi t='Reparados' c={S.reparado} v={n ? fmt(n.rep) : '…'} s={n ? <><b>+{fmt(n.rep7)}</b> nos últimos 7 dias</> : ''} />
        <Kpi t='Rede em alerta' c={C.vermelho} cls={`alerta ${alertas.length ? 'pulsa' : ''}`} v={n ? fmt(alertas.length) : '…'} s={n ? `${fmt(n.redeOk)} vazamentos de rede já reparados` : ''} />
        <Kpi t={calc?.receita != null ? 'Receita recuperada' : 'Volume recuperado'} c={C.azul}
          v={calc ? (calc.receita != null ? brl(calc.receita) : <>{fmt(calc.recuperado, 0)}<small>m³</small></>) : '—'}
          s={calc ? (calc.receita != null ? `${fmt(calc.recuperado, 0)} m³ recuperados` : `de ${fmt(calc.desperdicado, 0)} m³ estimados`) : 'aguardando parâmetros'} />
        <Kpi t='Frota em campo' c={COR.ligado} v={veics ? <>{fmt(cont('ligado'))}<small>de {fmt(veics.length)}</small></> : (procV ? '…' : '—')}
          s={veics ? (atrasoV ? <span className='vex-aviso'>Contele sem atualizar desde {hora(ultimaSync)}</span> : `ligados agora · Contele ${haQuanto(ultimaSync)}`) : (urlV || procV ? '' : 'camada de veículos não encontrada')} />
      </div>

      {novoAl && (
        <div className='vex-novoal' role='alert'>
          <Icone n='alerta' s={30} />
          <div><small>Novo vazamento de rede detectado</small><b>EF.VAZ.{novoAl.id}</b> · {novoAl.end}{novoAl.setor && novoAl.setor !== 'Não informado' ? ` · ${novoAl.setor}` : ''}</div>
          <button type='button' onClick={() => setNovoAl(null)} aria-label='Fechar'><Icone n='fechar' s={14} /></button>
        </div>
      )}
      {slide === 1 && n && <TelaEvolucao mensal={n.mensal} />}
      {slide === 2 && n && <TelaSetores setores={n.porSetor} />}
      <div className='vex-corpo' style={slide !== 0 ? { display: 'none' } : undefined}>
        <div className='vex-mapa'>
          {erro
            ? <div className='vex-msg' style={{ height: '100%', color: C.vermelho }}>Erro ao carregar: {erro}</div>
            : <MapaPC392 webmap={webmap} temOS={false} ocWhere={where} monitor limpo onView={aoView} />}
          <div className='vex-leg'>
            <span><img src={svgUrl(SVG_CANO_QUEBRADO)} alt='' />Rede em alerta</span>
            <span><img src={svgUrl(SVG_CANO_REMENDADO)} alt='' />Rede reparada</span>
            {(['ligado', 'desligado', 'semSinal'] as Sit[]).map(s => <span key={s}><img src={urlCarro(COR[s])} alt='' />{ROT[s]}</span>)}
          </div>
          {focoAlerta && (
            <div className='vex-foco'>
              <div className='h'><Icone n='alerta' s={13} /> Vazamento de rede em alerta · {passo + 1} de {nTour}</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>EF.VAZ.{focoAlerta.id} · {focoAlerta.end}</div>
              <div style={{ color: C.fraco, fontSize: '.88em' }}>{[`detectado em ${dataBR(focoAlerta.quando)}`, focoAlerta.setor && focoAlerta.setor !== 'Não informado' ? focoAlerta.setor : '', focoAlerta.planta ? `planta ${focoAlerta.planta}` : ''].filter(Boolean).join(' · ')}</div>
            </div>
          )}
        </div>

        <div className='vex-lado'>
          <div className='vex-p'>
            <h3>Frota agora <small style={{ color: atrasoV ? C.ambar : C.fraco }}>{ultimaSync ? `Contele às ${hora(ultimaSync)}` : ''}</small></h3>
            <div className='vex-fr'>
              {procV && <div className='vex-msg'>Procurando a camada de veículos…</div>}
              {!procV && !urlV && <div className='vex-msg'>Camada de veículos não encontrada.</div>}
              {erroV && <div className='vex-msg' style={{ color: C.vermelho }}>Erro: {erroV}</div>}
              {veics && !veics.length && <div className='vex-msg'>Nenhum veículo na camada.</div>}
              {(veics || []).map(v => (
                <div key={v.id} className='vex-v'>
                  <img src={urlCarro(COR[v.sit])} alt='' />
                  <div className='c'>
                    <div className='pl'>{v.placa}</div>
                    <div className='m'>{v.motorista || 'Motorista não vinculado'} · posição {haQuanto(v.em)}</div>
                  </div>
                  <span className='vex-tag' style={{ color: v.sit === 'semSinal' ? C.fraco : COR[v.sit], background: `${COR[v.sit]}2b` }}>{ROT[v.sit]}{v.sit === 'ligado' && v.velocidade !== null ? ` · ${fmt(v.velocidade)} km/h` : ''}</span>
                </div>
              ))}
            </div>
          </div>
          <div className='vex-p'>
            <h3>Rede em alerta <small style={{ color: C.vermelho }}>{n ? `${fmt(alertas.length)} vazamentos` : ''}</small></h3>
            {!n && <Esqueleto linhas={6} escuro />}
            {n && !alertas.length && <div className='vex-ok'><Icone n='ok' s={22} />&nbsp;Nenhum vazamento de rede em alerta</div>}
            {n && !!alertas.length && (
              <div className='vex-av'>
                <div className={`vex-avl ${rolar ? 'rola' : ''}`} style={{ '--dur': `${Math.max(30, Math.min(alertas.length, 40) * 4)}s` } as any}>
                  {listaAv.map((a, i) => (
                    <div key={`${a.id}-${i}`} className={`vex-a ${focoAlerta?.id === a.id ? 'sel' : ''}`}>
                      <img src={svgUrl(SVG_CANO_QUEBRADO)} alt='' />
                      <div className='c'>
                        <div className='l1'><div>EF.VAZ.{a.id}{recente(a.quando) && <span className='vex-novo'>NOVO</span>}</div><span>{dataBR(a.quando)}</span></div>
                        <div className='l2'>{a.end}</div>
                        <div className='l2' style={{ color: C.fraco }}>{[a.setor && a.setor !== 'Não informado' ? a.setor : '', a.planta ? `planta ${a.planta}` : ''].filter(Boolean).join(' · ') || a.tipo}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className='vex-rod'>
        <span className='r'>Resumo</span>
        <div className='vex-tk'><div style={{ '--dur': `${Math.max(40, ticker.length * 12)}s` } as any}>{ticker}</div></div>
      </div>
    </div>
  )
}

export default Widget
