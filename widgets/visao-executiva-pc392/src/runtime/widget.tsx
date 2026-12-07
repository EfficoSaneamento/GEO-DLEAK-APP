import { React, type AllWidgetProps, DataSourceComponent, type DataSource } from 'jimu-core'
import { loadArcGISJSAPIModules } from 'jimu-arcgis'
import { S, fmt, buscar, atualizarCamada, dataBR, vazio, nomeDe, dia, rotuloMes, type Fonte } from 'widgets/shared-code/pc392'
import { MapaPC392 } from 'widgets/shared-code/mapa-pc392'
import { editDateValido, periodosIgnorar } from 'widgets/shared-code/volume-pc392'
import { calcularPerdas, totaisEm, DIAS_MES, perdidoM3, evitadoM3, type VazPerda, type Grupo } from 'widgets/shared-code/perdas-pc392'
import { PNG_ALERTA, PNG_FOCO, PNG_REPARADA, PNG_SETA } from 'widgets/shared-code/icones-pc392'
import { type Sit, type Veic, COR, ROT, urlCarro, haQuanto, hora, acharCamada, lerVeiculos, SYNC_ATRASADO_MIN } from 'widgets/shared-code/frota-pc392'
import { Icone, Esqueleto, EstiloUI } from 'widgets/shared-code/ui-pc392'
import { LOGO_EFFICOGIS_CLARO } from './logo-efficogis'

// Visão Executiva (modo TV): Central de Monitoramento + Veículos numa tela só, escura, com letras grandes,
// relógio e atualização automática (vazamentos a cada 2 min, veículos a cada 1 min). Botão de tela cheia e
// "tour" opcional que passa pelos vazamentos de rede em alerta. Respeita o filtro do cabeçalho.
// useDataSources: [0] OCORRÊNCIAS. config: { calculo, editDateIgnorar, webmapItemId, camadaUrl, tourSeg } (iguais aos
// da Central de Monitoramento e da página Veículos).

const CAMPOS = ['objectid', 'data_rel_v', 'endereco_vaz', 'Num_imovel_vaz', 'Local_vaz', 'vaz_confirmado', 'vaz_repaarado', 'medicao_vaz', 'tipo_vaz', 'EditDate', 'planta_v', 'subsetor_abastecimento_v', 'obs_confimacao', 'local_confirmado', 'status_os', 'motivo_devolucao', 'num_os']
const WEBMAP = '699d64937a184cf89462f290d1a8e6c7'
const ATUALIZA_OC_MS = 120000
const ATUALIZA_VEIC_MS = 60000
const DIA = 86400000

interface Alerta { id: number, quando: number, end: string, setor: string, planta: string, tipo: string, v: VazPerda }
/** WHERE dos vazamentos de rede em alerta (mesma regra do mapa: rede, não reparado, não descartado pelo cliente) */
const WHERE_ALERTA = "Local_vaz = 'rede' AND (vaz_repaarado IS NULL OR vaz_repaarado <> 'sim') AND (vaz_confirmado IS NULL OR vaz_confirmado <> 'nao')"

// Identidade visual Effico: verde-petróleo escuro, verde Effico (#687c5a) e menta como destaque
const C = { bg: '#0b1917', painel: '#12241f', borda: 'rgba(190,220,195,.11)', texto: '#eef3ee', fraco: '#9bb2a4', verde: '#7fd18b', vermelho: '#f87171', ambar: '#fbbf24', azul: '#3fd6b0', effico: '#8fae7a' }

const CSS = `
.vex{position:relative;height:100%;width:100%;background:radial-gradient(1100px 520px at -5% -10%,rgba(104,124,90,.32),transparent 60%),radial-gradient(900px 600px at 105% 110%,rgba(31,74,74,.45),transparent 60%),${C.bg};color:${C.texto};font-family:"Segoe UI",Roboto,Arial,sans-serif;box-sizing:border-box;container-type:inline-size;container-name:vex;padding:clamp(8px,1vw,18px);display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;gap:clamp(8px,.9vw,16px);overflow:hidden}
.vex *{box-sizing:border-box}
.vex-top{display:flex;align-items:center;gap:clamp(10px,1.4vw,28px);min-width:0}
.vex-marca{display:flex;align-items:center;gap:12px;min-width:0}
.vex-marca .lg{height:clamp(38px,3.2vw,62px);width:auto;flex:none;display:block}
.vex-marca .sep{width:1px;align-self:stretch;margin:4px 2px;background:linear-gradient(180deg,transparent,rgba(190,220,195,.35),transparent);flex:none}
.vex-marca h1{margin:0;color:${C.texto};font-size:clamp(17px,1.5vw,30px);font-weight:700;letter-spacing:.01em;white-space:nowrap}
.vex-marca h1 b{color:${C.effico};font-weight:800}
.vex-marca p{margin:2px 0 0;font-size:clamp(11px,.8vw,15px);color:${C.fraco};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-dir{margin-left:auto;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:clamp(8px,1vw,20px);min-width:0}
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
.vex-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:clamp(8px,.8cqw,16px)}
.vex-k{background:linear-gradient(180deg,rgba(255,255,255,.025),transparent),${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,.9cqw,18px) clamp(12px,1cqw,20px);position:relative;overflow:hidden;min-width:0;display:flex;flex-direction:column;min-height:clamp(104px,7.4cqw,156px)}
.vex-k:before{content:"";position:absolute;left:0;right:0;top:0;height:4px;background:var(--c)}
.vex-k .t{font-size:clamp(10px,.7cqw,14px);font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${C.fraco};line-height:1.25;min-height:2.5em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vex-k.alerta .t,.vex-k:has(.ic) .t{padding-right:clamp(30px,2.4cqw,46px)}
.vex-k .v{font-size:clamp(24px,2.5cqw,54px);font-weight:700;line-height:1.08;margin-top:auto;padding-top:4px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-k .v small{font-size:.45em;font-weight:600;color:${C.fraco};margin-left:6px}
.vex-k .s{font-size:clamp(11px,.74cqw,15px);color:${C.fraco};margin-top:4px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.vex-k .s b{color:var(--c)}
.vex-k.alerta .v{color:${C.vermelho}}
.vex-k.alerta.pulsa{animation:vexa 2.4s infinite}
@keyframes vexa{0%,100%{box-shadow:0 0 0 0 rgba(248,113,113,0)}50%{box-shadow:0 0 0 3px rgba(248,113,113,.35)}}
.vex-corpo{display:grid;grid-template-columns:minmax(0,7fr) minmax(320px,3fr);gap:clamp(8px,.8vw,16px);min-height:0}
.vex-mapa{position:relative;border-radius:14px;overflow:hidden;border:1px solid ${C.borda};background:#0f201d;min-height:0}
.vex-mapa .mpc{height:100%}
.vex-leg{position:absolute;left:12px;bottom:12px;z-index:3;background:rgba(11,25,23,.88);border:1px solid ${C.borda};border-radius:10px;padding:8px 12px;display:flex;flex-wrap:wrap;gap:6px 16px;font-size:clamp(11px,.75vw,14px);max-width:calc(100% - 24px)}
.vex-leg span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.vex-leg img{height:18px}
.vex-foco{position:absolute;right:12px;top:12px;z-index:3;background:rgba(11,25,23,.92);border:1px solid rgba(248,113,113,.5);border-radius:12px;padding:10px 14px;max-width:min(420px,60%);font-size:clamp(12px,.85vw,16px)}
.vex-foco .h{color:${C.vermelho};font-weight:700;font-size:.85em;letter-spacing:.06em;text-transform:uppercase}
.vex-lado{min-width:0;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:clamp(8px,.8vw,16px);min-height:0}
.vex-p{min-width:0;background:${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(10px,.9vw,16px);display:flex;flex-direction:column;min-height:0}
.vex-p h3{margin:0 0 8px;font-size:clamp(12px,.85vw,16px);font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${C.fraco};display:flex;justify-content:space-between;align-items:center;gap:8px}
.vex-p h3 small{font-weight:600;letter-spacing:0;text-transform:none;font-size:.9em}
.vex-frota{min-width:0;background:${C.painel};border:1px solid ${C.borda};border-radius:14px;padding:clamp(8px,.7cqw,12px) clamp(10px,.9cqw,16px);display:flex;flex-direction:column;gap:6px}
.vex-frota .lin{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap;font-size:clamp(11px,.74cqw,14px);color:${C.fraco}}
.vex-frota .lin b.tit{color:${C.texto};font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:.95em}
.vex-frota .lin .q{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.vex-frota .lin .q i{width:8px;height:8px;border-radius:50%;display:inline-block}
.vex-frota .lin .q b{color:${C.texto};font-variant-numeric:tabular-nums}
.vex-frota .lin .hr{margin-left:auto;white-space:nowrap}
.vex-fr{display:flex;flex-wrap:wrap;gap:4px 6px}
.vex-v{display:inline-flex;align-items:center;gap:5px;padding:2px 8px 2px 4px;border-radius:999px;background:rgba(255,255,255,.04);border:1px solid var(--c, transparent);font-size:clamp(11px,.72cqw,13px);font-weight:700;letter-spacing:.03em;white-space:nowrap}
.vex-v img{width:clamp(18px,1.3cqw,24px);flex:none}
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
.vex-sl-h h2{margin:0;font-size:clamp(16px,1.3vw,26px);color:${C.texto};font-weight:700}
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
/* cards executivos */
.vex-k.clic{cursor:pointer;transition:border-color .15s,transform .15s}
.vex-k.clic:hover{border-color:rgba(190,220,195,.35)}
.vex-k.clic.on{border-color:var(--c);box-shadow:0 0 0 1px var(--c) inset}
.vex-k .v2{font-size:clamp(14px,1.15cqw,26px);font-weight:700;line-height:1.15;margin-top:2px;font-variant-numeric:tabular-nums;color:var(--c);white-space:nowrap}
.vex-k .s2{font-size:clamp(10px,.7cqw,13px);color:${C.ambar};margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vex-k .ic{position:absolute;right:clamp(8px,.8cqw,14px);top:clamp(8px,.8cqw,14px);width:clamp(24px,1.9cqw,38px);height:auto;opacity:.95}
.vex-k.perda .v,.vex-k.perda .t{color:${C.vermelho}}
.vex-k.evit .v,.vex-k.evit .t{color:${C.verde}}
.vex-k .v .cont{display:inline-block;min-width:5ch}
/* alertas */
.vex-ord{display:inline-flex;gap:4px}
.vex-ord button{border:1px solid ${C.borda};background:transparent;color:${C.fraco};border-radius:999px;padding:1px 8px;font:inherit;font-size:.78em;cursor:pointer;letter-spacing:0;text-transform:none}
.vex-ord button.on{color:${C.texto};border-color:${C.azul}}
.vex-a{cursor:pointer}
.vex-a:hover{background:rgba(248,113,113,.14)}
.vex-a .l3{display:flex;gap:10px;flex-wrap:wrap;font-size:clamp(11px,.75vw,14px);margin-top:2px}
.vex-a .l3 b{font-variant-numeric:tabular-nums}
.vex-a .l3 .r{color:${C.vermelho};font-weight:700}
/* ficha contextual */
.vex-ficha{position:absolute;right:12px;top:12px;bottom:12px;z-index:4;width:min(400px,46%);background:rgba(11,25,23,.96);border:1px solid rgba(248,113,113,.55);border-radius:14px;padding:14px 16px;overflow:auto;font-size:clamp(12px,.82vw,15px);box-shadow:0 12px 40px rgba(0,0,0,.45)}
.vex-ficha .cab{display:flex;align-items:center;gap:10px}
.vex-ficha .cab img{width:44px}
.vex-ficha .cab b{font-size:1.25em}
.vex-ficha .x{margin-left:auto}
.vex-ficha dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:10px 0 0}
.vex-ficha dt{color:${C.fraco}}
.vex-ficha dd{margin:0;text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.vex-ficha dd.r{color:${C.vermelho}}
.vex-ficha h4{margin:12px 0 4px;font-size:.78em;letter-spacing:.06em;text-transform:uppercase;color:${C.fraco}}
.vex-ficha .ctx{display:flex;flex-direction:column;gap:3px}
.vex-ficha .nota{font-size:.82em;color:${C.fraco};margin-top:6px;line-height:1.4}
.vex-ficha .acoes{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
/* aviso de reparo */
.vex-rep{position:absolute;right:clamp(12px,1.2vw,24px);top:clamp(70px,7vw,120px);z-index:21;width:min(440px,90%);background:linear-gradient(135deg,#14532d,#0f3d2a);border:2px solid ${C.verde};color:#fff;border-radius:16px;padding:14px 18px;box-shadow:0 12px 40px rgba(0,0,0,.5);animation:vexrep .6s ease}
@keyframes vexrep{from{opacity:0;transform:translateY(-10px) scale(.98)}to{opacity:1;transform:none}}
.vex-rep small{display:block;color:#bbf7d0;font-size:.78em;font-weight:800;letter-spacing:.08em}
.vex-rep b{font-size:1.15em}
.vex-rep ul{margin:6px 0 0;padding-left:18px;font-size:.92em;line-height:1.5}
.vex-rep .cab{display:flex;gap:12px;align-items:center}
.vex-rep img{width:42px}
.vex-rep button{margin-left:auto;border:0;background:rgba(255,255,255,.15);color:#fff;border-radius:8px;padding:4px 8px;cursor:pointer}
/* janelas (não confirmados, simulador) */
.vex-jan{position:absolute;inset:0;z-index:30;background:rgba(3,10,9,.72);display:flex;align-items:center;justify-content:center;padding:24px}
.vex-jan>div{background:${C.painel};border:1px solid ${C.borda};border-radius:16px;width:min(980px,100%);max-height:100%;overflow:auto;padding:18px 22px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.vex-jan h2{margin:0;font-size:clamp(16px,1.2vw,24px);color:${C.texto};display:flex;align-items:center;gap:10px}
.vex-jan h2 .x{margin-left:auto}
.vex-jan .sub{color:${C.fraco};font-size:.9em;margin:4px 0 12px}
.vex-jan .grade{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
.vex-jan .bl{border:1px solid ${C.borda};border-radius:12px;padding:10px 12px}
.vex-jan .bl h3{margin:0 0 6px;font-size:.8em;letter-spacing:.06em;text-transform:uppercase;color:${C.fraco}}
.vex-jan .ln{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.05);font-size:.92em}
.vex-jan .ln b{font-variant-numeric:tabular-nums}
.vex-sim{display:grid;grid-template-columns:minmax(220px,300px) minmax(0,1fr);gap:16px}
.vex-sim label{display:flex;flex-direction:column;gap:3px;font-size:.85em;color:${C.fraco};margin-bottom:8px}
.vex-sim input,.vex-sim select{height:34px;border-radius:8px;border:1px solid ${C.borda};background:#0b1917;color:${C.texto};padding:0 10px;font:inherit;font-size:1.05em}
.vex-sim .res{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:10px}
.vex-sim .res div{border:1px solid ${C.borda};border-radius:10px;padding:8px 10px;font-size:.8em;color:${C.fraco}}
.vex-sim .res b{display:block;font-size:1.5em;color:${C.texto};font-variant-numeric:tabular-nums}
.vex-sim .res .r b{color:${C.vermelho}}.vex-sim .res .g b{color:${C.verde}}
.vex-selo{display:inline-block;font-size:.72em;font-weight:800;letter-spacing:.08em;color:#0b1917;background:${C.ambar};border-radius:6px;padding:2px 8px}
@container vex (max-width:1400px){.vex-corpo{grid-template-columns:minmax(0,1fr) minmax(300px,34%)}.vex-k .t{font-size:11px}.vex-k .v{font-size:clamp(22px,2.9cqw,40px)}.vex-k .v2{font-size:clamp(13px,1.4cqw,20px)}.vex-k .s,.vex-k .s2{font-size:11px}}
@container vex (max-width:1280px){.vex-top{flex-wrap:wrap}.vex-dir{margin-left:0;flex:1 1 100%;justify-content:space-between}}
@container vex (max-width:1100px){.vex-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.vex-k{min-height:118px}.vex-k .v{font-size:clamp(24px,4cqw,40px)}.vex-k .v2{font-size:clamp(14px,2cqw,22px)}.vex-ficha{width:auto;left:12px}.vex-sim{grid-template-columns:1fr}.vex-corpo{grid-template-columns:1fr}.vex-mapa{height:min(460px,60vh)}.vex-av{max-height:420px}}
@container vex (max-width:640px){.vex-dir{justify-content:flex-start;gap:6px}.vex-bt{height:32px;padding:0 10px;font-size:12px}.vex-rel b{font-size:26px}.vex-marca p{white-space:normal}.vex-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.vex-k{min-height:108px}.vex-k .v{font-size:clamp(22px,7cqw,34px)}.vex-k .v2{font-size:clamp(13px,3.6cqw,18px)}.vex-top{flex-wrap:wrap}.vex-dir{margin-left:0}}
@container vex (max-width:380px){.vex-kpis{grid-template-columns:1fr}}
@media (max-width:1100px){.vex{overflow:auto;grid-template-rows:auto auto auto auto;align-content:start}.vex-slide{min-height:min(560px,75vh)}.vex-ch svg{min-height:300px}}
@media (max-width:700px){.vex-ev{grid-template-columns:1fr}.vex-st{flex-direction:row;flex-wrap:wrap}.vex-st .vex-k{flex:1 1 140px}.vex-sr{grid-template-columns:24px minmax(90px,1fr) repeat(2,minmax(56px,.6fr));font-size:12px}.vex-sr>:nth-child(3),.vex-sr>:nth-child(6){display:none}}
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
  const W = 1000; const H = 420; const m = { l: 56, r: 56, t: 30, b: 40 }
  const iw = W - m.l - m.r; const ih = H - m.t - m.b
  const max = Math.max(1, ...mensal.map(x => x.ap))
  // barras nos 66% de baixo; linha de assertividade numa faixa própria no alto (rótulos não se sobrepõem)
  const y = (v: number) => m.t + ih - v / max * ih * 0.66
  const yp = (p: number) => m.t + ih * 0.24 * (1 - p / 100)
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

const H_MS = 3600000
const m3 = (v: number, d = 0) => `${fmt(v, d)} m³`
const brl = (v: number, d = 0) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: d, maximumFractionDigits: d })
/** "10 dias", "1 dia e 4 h", "5 h" */
const duracao = (ms: number) => {
  if (!(ms > 0)) return '—'
  const h = ms / H_MS
  if (h < 24) return `${fmt(Math.max(1, Math.floor(h)))} h`
  const d = Math.floor(h / 24)
  return d >= 3 ? `${fmt(d)} dias` : `${d} dia${d > 1 ? 's' : ''} e ${Math.floor(h - d * 24)} h`
}
/** R$ curto para os cards: acima de 1 milhão vira "R$ 4,13 mi" */
const brlCurto = (v: number) => Math.abs(v) >= 1e6 ? `R$ ${fmt(v / 1e6, 2)} mi` : brl(v, 0)
const ROT_GRUPO: { [g in Grupo]: string } = { rede: 'Rede', ramal: 'Ramal', cavalete: 'Cavalete' }

/** Simulador de impacto (não mistura com os números reais) */
interface SimIn { grupo: Grupo, qLs: number, dias: number, tarifa: number, posDias: number, origem?: string }
function Simulador ({ ini, vazoes, onFechar }: { ini: SimIn, vazoes: { [g in Grupo]: number }, onFechar: () => void }) {
  const [x, setX] = React.useState<SimIn>(ini)
  const [txt, setTxt] = React.useState<{ [k: string]: string }>({ qLs: String(ini.qLs).replace('.', ','), dias: String(ini.dias).replace('.', ','), tarifa: String(ini.tarifa).replace('.', ','), posDias: String(ini.posDias).replace('.', ',') })
  const campo = (k: 'qLs' | 'dias' | 'tarifa' | 'posDias', v: string) => { setTxt({ ...txt, [k]: v }); setX({ ...x, [k]: Math.max(0, Number(v.replace(',', '.')) || 0) }) }
  const perdido = x.qLs * 3.6 * x.dias * 24
  const evitado = x.qLs * 3.6 * x.posDias * 24
  const W = 640; const H = 260; const m = { l: 64, r: 16, t: 18, b: 34 }
  const tot = Math.max(1, x.dias + x.posDias)
  const maxV = Math.max(1, perdido, evitado)
  const px = (d: number) => m.l + d / tot * (W - m.l - m.r)
  const py = (v: number) => m.t + (H - m.t - m.b) * (1 - v / maxV)
  return (
    <div className='vex-jan' onClick={e => { if (e.target === e.currentTarget) onFechar() }}>
      <div role='dialog' aria-label='Simulador de impacto'>
        <h2><Icone n='grafico' s={18} /> Simulador de impacto de vazamentos <span className='vex-selo'>SIMULAÇÃO</span><button type='button' className='vex-bt x' onClick={onFechar}><Icone n='fechar' s={13} /> Fechar</button></h2>
        <div className='sub'>{x.origem ? `Parâmetros preenchidos a partir de ${x.origem}. ` : ''}Os resultados daqui não entram nos indicadores reais. Volume = vazão (L/s) × 3,6 × horas.</div>
        <div className='vex-sim'>
          <div>
            <label>Tipologia
              <select value={x.grupo} onChange={e => { const g = e.target.value as Grupo; const q = +vazoes[g].toFixed(4); setX({ ...x, grupo: g, qLs: q }); setTxt({ ...txt, qLs: String(q).replace('.', ',') }) }}>
                {(['rede', 'ramal', 'cavalete'] as Grupo[]).map(g => <option key={g} value={g}>{ROT_GRUPO[g]} (P.607-26: {fmt(vazoes[g], 3)} L/s)</option>)}
              </select></label>
            <label>Vazão estimada (L/s)<input inputMode='decimal' value={txt.qLs} onChange={e => campo('qLs', e.target.value)} /></label>
            <label>Tempo em aberto (dias)<input inputMode='decimal' value={txt.dias} onChange={e => campo('dias', e.target.value)} /></label>
            <label>Tarifa de referência (R$/m³)<input inputMode='decimal' value={txt.tarifa} onChange={e => campo('tarifa', e.target.value)} /></label>
            <label>Período avaliado após o reparo (dias)<input inputMode='decimal' value={txt.posDias} onChange={e => campo('posDias', e.target.value)} /></label>
          </div>
          <div>
            <div className='res'>
              <div className='r'>Volume perdido<b>{m3(perdido, 1)}</b></div>
              <div className='r'>Valor equivalente perdido<b>{brl(perdido * x.tarifa, 2)}</b></div>
              <div className='g'>Perdas evitadas<b>{m3(evitado, 1)}</b></div>
              <div className='g'>Benefício econômico estimado<b>{brl(evitado * x.tarifa, 2)}</b></div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role='img' aria-label='Evolução das perdas antes e depois do reparo'>
              <line x1={m.l} x2={W - m.r} y1={py(0)} y2={py(0)} stroke='rgba(255,255,255,.25)' />
              {[0.5, 1].map(f => <g key={f}><line x1={m.l} x2={W - m.r} y1={py(maxV * f)} y2={py(maxV * f)} stroke='rgba(255,255,255,.07)' /><text x={m.l - 6} y={py(maxV * f) + 4} textAnchor='end' fontSize='11' fill={C.fraco}>{fmt(maxV * f, 0)} m³</text></g>)}
              <polyline points={`${px(0)},${py(0)} ${px(x.dias)},${py(perdido)} ${px(tot)},${py(perdido)}`} fill='none' stroke={C.vermelho} strokeWidth={3} />
              <polyline points={`${px(x.dias)},${py(0)} ${px(tot)},${py(evitado)}`} fill='none' stroke={C.verde} strokeWidth={3} />
              <line x1={px(x.dias)} x2={px(x.dias)} y1={m.t} y2={py(0)} stroke={C.ambar} strokeDasharray='4 4' />
              <text x={px(x.dias)} y={m.t - 4} textAnchor='middle' fontSize='12' fill={C.ambar}>reparo</text>
              <text x={m.l} y={H - 10} fontSize='11' fill={C.fraco}>apontamento</text>
              <text x={W - m.r} y={H - 10} textAnchor='end' fontSize='11' fill={C.fraco}>{fmt(tot, 0)} dias</text>
            </svg>
            <div className='vex-leg' style={{ position: 'static' }}><span><i style={{ display: 'inline-block', width: 16, height: 3, background: C.vermelho }} />perda acumulada (m³)</span><span><i style={{ display: 'inline-block', width: 16, height: 3, background: C.verde }} />perdas evitadas após o reparo (m³)</span></div>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Não confirmados pelo cliente: situação e motivos (sem chamar de falso positivo) */
function NaoConfirmados ({ fonte, onFechar }: { fonte: Fonte, onFechar: () => void }) {
  const ls = fonte.linhas.filter(l => ehNao(fonte, l.vaz_confirmado))
  const conta = (f: (l: any) => string) => {
    const m = new Map<string, number>(); ls.forEach(l => { const k = f(l) || 'Não informado'; m.set(k, (m.get(k) || 0) + 1) })
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }
  const txt = (l: any, c: string) => vazio(l[c]) ? '' : String(nomeDe(fonte, c, l[c]) || l[c]).trim().replace(/\s+/g, ' ')
  const blocos: Array<[string, Array<[string, number]>]> = [
    ['Motivo informado (observação da confirmação)', conta(l => txt(l, 'obs_confimacao').slice(0, 80)).slice(0, 12)],
    ['Tipologia apontada', conta(l => nomeDe(fonte, 'Local_vaz', l.Local_vaz))],
    ['Situação da OS', fonte.campos.includes('status_os') ? conta(l => txt(l, 'status_os')) : []],
    ['Setor de abastecimento', conta(l => nomeDe(fonte, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v)).slice(0, 8)],
    ['Reparo registrado no app', conta(l => /^sim$/i.test(txt(l, 'vaz_repaarado')) ? 'Sim (verificar: reparado e não confirmado)' : 'Não')]
  ]
  return (
    <div className='vex-jan' onClick={e => { if (e.target === e.currentTarget) onFechar() }}>
      <div role='dialog' aria-label='Não confirmados pelo cliente'>
        <h2><Icone n='info' s={18} /> {fmt(ls.length)} vazamentos não confirmados pelo cliente<button type='button' className='vex-bt x' onClick={onFechar}><Icone n='fechar' s={13} /> Fechar</button></h2>
        <div className='sub'>Registros em que o cliente respondeu “não” na validação. Eles entram na assertividade (confirmados ÷ avaliados) e saem das perdas, mas <b>não são tratados automaticamente como falso positivo</b>: veja abaixo a situação e o motivo de cada grupo.</div>
        <div className='grade'>
          {blocos.filter(b => b[1].length).map(([t, itens]) => (
            <div className='bl' key={t}><h3>{t}</h3>{itens.map(([k, v]) => <div className='ln' key={k}><span>{k}</span><b>{fmt(v)}</b></div>)}</div>
          ))}
        </div>
        <div className='sub' style={{ marginTop: 12 }}>EF.VAZ: {ls.slice(0, 60).map(l => l.objectid).join(', ')}{ls.length > 60 ? ` … (+${fmt(ls.length - 60)})` : ''}</div>
      </div>
    </div>
  )
}

interface Ctx { redes: string[], setor: string, planta: string, vizinhos: number, vizAlerta: number, veics: string[], carregando: boolean }
interface Ficha { a: Alerta, ctx: Ctx }
const Widget = (props: AllWidgetProps<any>) => {
  const uds: any[] = (props.useDataSources as any) || []
  const webmap = props.config?.webmapItemId || WEBMAP
  const ignorar = React.useMemo(() => periodosIgnorar(props.config?.editDateIgnorar), [props.config?.editDateIgnorar])
  const tourMs = Math.max(5, Number(props.config?.tourSeg) || 10) * 1000
  const notifMs = Math.max(5, Number(props.config?.notifReparoSeg) || 25) * 1000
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
  const rodizioMs = Math.max(3, Number(props.config?.rodizioSeg) || 5) * 1000
  const [rodizio, setRodizio] = React.useState(props.config?.rodizioAutomatico !== false)
  const [slide, setSlide] = React.useState(0)
  const [som, setSom] = React.useState(false)
  const somRef = React.useRef(false); somRef.current = som
  const [novoAl, setNovoAl] = React.useState<Alerta | null>(null)
  const vistos = React.useRef<{ ids: Set<number>, where: string } | null>(null)
  const [ordem, setOrdem] = React.useState<'volume' | 'valor' | 'tempo'>('volume')
  const [pausaAte, setPausaAte] = React.useState(0)
  const [destRede, setDestRede] = React.useState(false)
  const [ficha, setFicha] = React.useState<Ficha | null>(null)
  const fichaRef = React.useRef<{ extent: any } | null>(null)
  const [reparos, setReparos] = React.useState<Array<{ v: VazPerda, chave: number }>>([])
  const estadosAnt = React.useRef<{ m: Map<number, string>, where: string } | null>(null)
  const notificados = React.useRef<Set<number>>(new Set())
  const [janNao, setJanNao] = React.useState(false)
  const [sim, setSim] = React.useState<SimIn | null>(null)
  // veículos
  const [urlV, setUrlV] = React.useState('')
  const [procV, setProcV] = React.useState(true)
  const [veics, setVeics] = React.useState<Veic[] | null>(null)
  const [erroV, setErroV] = React.useState('')
  // mapa
  const mapa = React.useRef<any>(null) // { view, gl, fx, Graphic, oc, ge, wm }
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

  // ---- relógio e contadores de perdas (a cada 1 s) ----
  React.useEffect(() => { const t = setInterval(() => setAgora(new Date()), 1000); return () => clearInterval(t) }, [])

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

  // ---- mapa: recebe a MapView do mapa compartilhado e põe os carrinhos (e o destaque) por cima ----
  const aoView = React.useCallback((view: any) => {
    loadArcGISJSAPIModules(['esri/layers/GraphicsLayer', 'esri/Graphic']).then(([GraphicsLayer, Graphic]) => {
      const gl = new GraphicsLayer({ title: 'Veículos', listMode: 'hide' })
      const fx = new GraphicsLayer({ title: 'Destaque', listMode: 'hide' })
      view.map.add(gl); view.map.add(fx)
      const campos = (l: any) => new Set((l.fields || []).map((f: any) => String(f.name).toLowerCase()))
      const vazs = view.map.allLayers.toArray().filter((l: any) => l.type === 'feature' && campos(l).has('vaz_confirmado') && l.renderer?.type !== 'heatmap')
      const oc = vazs.find((l: any) => /service_54092af3defc462aa66799c7dd2fb04b/.test(String(l.url || ''))) || vazs[0] || null
      mapa.current = { view, gl, fx, Graphic, oc, enquadrou: false }
      loadArcGISJSAPIModules(['esri/geometry/geometryEngine', 'esri/geometry/support/webMercatorUtils'])
        .then(([ge, wm]) => { if (mapa.current) { mapa.current.ge = ge; mapa.current.wm = wm } }).catch(() => { /* sem distâncias exatas */ })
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
      m.gl.add(new m.Graphic({ geometry, attributes: { id: v.id }, symbol: { type: 'text', text: v.placa, color: [255, 255, 255, 1], haloColor: [11, 25, 23, 1], haloSize: 2, yoffset: -25, font: { size: 11, weight: 'bold', family: 'Segoe UI' } } }))
    })
  }, [veics, mapaOk])

  // ---- números ----
  const ehSimF = (c: string, v: any) => !!fonte && !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(fonte, c, v).toLowerCase() === 'sim')
  const perdas = React.useMemo(() => fonte ? calcularPerdas(fonte, props.config?.calculo, ignorar) : null, [fonte, ignorar, props.config?.calculo])
  const n = React.useMemo(() => {
    if (!fonte || !perdas) return null
    const t0 = Date.now()
    let conf = 0; let nao = 0; let rep = 0; let novos7 = 0; let rep7 = 0
    fonte.linhas.forEach(l => {
      const sim = ehSimF('vaz_confirmado', l.vaz_confirmado); const r = ehSimF('vaz_repaarado', l.vaz_repaarado)
      if (sim) conf++; else if (ehNao(fonte, l.vaz_confirmado)) nao++
      if (r) { rep++; const q = editDateValido(l.EditDate, ignorar); if (q && t0 - q < 7 * DIA) rep7++ }
      if (Number(l.data_rel_v) && t0 - Number(l.data_rel_v) < 7 * DIA) novos7++
    })
    // alertas = rede, não reparado, não descartado pelo cliente (mesma regra do mapa)
    const alertas: Alerta[] = perdas.lista.filter(v => v.grupo === 'rede' && v.estado === 'aberto')
      .map(v => ({ id: v.id, quando: v.apontado || 0, end: v.end || 'Endereço não informado', setor: v.setor, planta: v.planta, tipo: v.tipo, v }))
    const redeOk = perdas.lista.filter(v => v.grupo === 'rede' && v.estado === 'reparado').length
    const redeDesc = perdas.lista.filter(v => v.grupo === 'rede' && v.estado === 'descartado').length
    // por mês (data do apontamento) e por setor
    const meses = new Map<string, { ap: number, cf: number, nao: number }>()
    const setores = new Map<string, { ap: number, cf: number, nao: number, alerta: number }>()
    const alertaIds = new Set(alertas.map(a => a.id))
    fonte.linhas.forEach(l => {
      const sim = ehSimF('vaz_confirmado', l.vaz_confirmado); const nn = !sim && ehNao(fonte, l.vaz_confirmado)
      const d = dia(l.data_rel_v)
      if (d) { const k = d.slice(0, 7); const m = meses.get(k) || { ap: 0, cf: 0, nao: 0 }; m.ap++; if (sim) m.cf++; if (nn) m.nao++; meses.set(k, m) }
      const st = nomeDe(fonte, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v) || 'Não informado'
      const x = setores.get(st) || { ap: 0, cf: 0, nao: 0, alerta: 0 }; x.ap++; if (sim) x.cf++; if (nn) x.nao++
      if (alertaIds.has(Number(l.objectid))) x.alerta++
      setores.set(st, x)
    })
    const mensal = [...meses.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-12).map(([mes, v]) => ({ mes, ...v }))
    const porSetor = [...setores.entries()].map(([nome, v]) => ({ nome, ...v })).sort((a, b) => b.ap - a.ap)
    return { total: fonte.linhas.length, conf, nao, rep, novos7, rep7, alertas, redeOk, redeDesc, mensal, porSetor }
  }, [fonte, perdas, ignorar]) // eslint-disable-line react-hooks/exhaustive-deps

  const agoraMs = agora.getTime()
  const tot = React.useMemo(() => perdas ? totaisEm(perdas, agoraMs) : null, [perdas, agoraMs])
  const tarifa = perdas?.tarifa.valor ?? null
  const reais = (v: number, d = 2) => tarifa !== null ? brl(v * tarifa, d) : '—'

  const temDados = !!n
  // ---- rodízio de telas (pausa enquanto a ficha de um vazamento estiver aberta) ----
  React.useEffect(() => {
    if (!rodizio || ficha || tour || !temDados) return // só roda depois que os dados carregam
    const t = setTimeout(() => setSlide(x => (x + 1) % 3), rodizioMs)
    return () => clearTimeout(t)
  }, [rodizio, rodizioMs, ficha, tour, slide, temDados])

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

  // ---- reparo detectado entre duas leituras (aberto → reparado, mesmo filtro): aviso verde, uma vez por vazamento ----
  React.useEffect(() => {
    if (!perdas) return
    const m = new Map(perdas.lista.map(v => [v.id, v.estado] as [number, string]))
    const ant = estadosAnt.current
    estadosAnt.current = { m, where }
    if (!ant || ant.where !== where) return
    const novos = perdas.lista.filter(v => v.estado === 'reparado' && ant.m.get(v.id) === 'aberto' && !notificados.current.has(v.id))
    if (!novos.length) return
    novos.forEach(v => notificados.current.add(v.id))
    const chave = Date.now()
    setReparos(r => [...r, ...novos.slice(0, 3).map(v => ({ v, chave }))])
    if (somRef.current) bipe()
    const t = setTimeout(() => setReparos(r => r.filter(x => x.chave !== chave)), notifMs)
    return () => clearTimeout(t)
  }, [perdas]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- tour: passa pelos vazamentos de rede em alerta (mais novos primeiro) e volta à visão geral ----
  const porData = React.useMemo(() => (n?.alertas || []).slice().sort((a, b) => b.quando - a.quando), [n])
  const nTour = Math.min(8, porData.length)
  React.useEffect(() => {
    if (!tour || !nTour || slide !== 0 || ficha) { setPasso(-1); return }
    const t = setInterval(() => setPasso(p => (p + 1 >= nTour ? -1 : p + 1)), tourMs)
    return () => clearInterval(t)
  }, [tour, nTour, tourMs, slide, ficha])
  const focoAlerta = passo >= 0 ? porData[passo] : null
  React.useEffect(() => {
    const m = mapa.current; if (!m || !mapaOk || ficha) return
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

  /** Consulta espacial ao redor do vazamento: rede próxima (diâmetro/material), setor, planta, vazamentos e veículos próximos */
  const contexto = async (m: any, g: any, a: Alerta): Promise<Ctx> => {
    const camadas = m.view.map.allLayers.toArray().filter((l: any) => l.type === 'feature' && typeof l.queryFeatures === 'function')
    const por = (re: RegExp, tipo: string) => camadas.find((l: any) => re.test(String(l.title || '')) && (!l.geometryType || l.geometryType === tipo))
    const valor = (l: any, at: any, re: RegExp) => {
      const f = (l.fields || []).find((x: any) => re.test(x.name) || re.test(x.alias || '')); if (!f) return ''
      const v = at?.[f.name]; if (vazio(v)) return ''
      const cv = f.domain?.codedValues?.find((c: any) => String(c.code) === String(v))
      return String(cv ? cv.name : v)
    }
    const perto = (l: any, dist: number, outFields: string[] = ['*']) => Promise.resolve(l.queryFeatures({ geometry: g, distance: dist, units: 'meters', spatialRelationship: 'intersects', outFields, returnGeometry: true, num: 20 }))
      .then((r: any) => r?.features || []).catch(() => [])
    const dist = (x: any) => { try { return m.ge && x ? m.ge.distance(g, x, 'meters') : null } catch (e) { return null } }
    const ctx: Ctx = { redes: [], setor: '', planta: a.planta, vizinhos: 0, vizAlerta: 0, veics: [], carregando: false }
    const rede = por(/rede de [áa]gua|^rede\b|adutora/i, 'esriGeometryPolyline') || por(/rede de [áa]gua|^rede\b|adutora/i, 'polyline')
    if (rede) {
      const fs = await perto(rede, 40)
      ctx.redes = fs.map((f: any) => ({ f, d: dist(f.geometry) })).sort((x: any, y: any) => (x.d ?? 1e9) - (y.d ?? 1e9)).slice(0, 3).map(({ f, d }: any) => {
        const dn = valor(rede, f.attributes, /diam|^dn$|bitola/i); const mat = valor(rede, f.attributes, /mater/i)
        return [`${rede.title}${d !== null ? ` a ${fmt(d, 0)} m` : ''}`, dn ? `DN ${dn}` : '', mat].filter(Boolean).join(' · ')
      })
    }
    const setorL = por(/setor/i, 'polygon') || por(/setor/i, 'esriGeometryPolygon')
    if (setorL) { const fs = await perto(setorL, 0); if (fs[0]) ctx.setor = valor(setorL, fs[0].attributes, /^nome|setor|name/i) }
    const plantaL = por(/planta/i, 'polygon') || por(/planta/i, 'esriGeometryPolygon')
    if (plantaL && !ctx.planta) { const fs = await perto(plantaL, 0); if (fs[0]) ctx.planta = valor(plantaL, fs[0].attributes, /planta|inserido|nome|codigo/i) }
    const viz = await perto(m.oc, 200, [m.oc.objectIdField])
    const ids = viz.map((f: any) => Number(f.attributes?.[m.oc.objectIdField])).filter((x: number) => x && x !== a.id)
    const alertaIds = new Set((n?.alertas || []).map(x => x.id))
    ctx.vizinhos = ids.length; ctx.vizAlerta = ids.filter((x: number) => alertaIds.has(x)).length
    // veículos próximos: distância na projeção do mapa (Web Mercator) corrigida pela latitude
    let gm = g
    try { if (g?.spatialReference?.isWGS84 && m.wm) gm = m.wm.geographicToWebMercator(g) } catch (e) { /* ok */ }
    if (gm && isFinite(gm.x) && isFinite(gm.y)) {
      const lat = Math.atan(Math.sinh(gm.y / 6378137))
      ctx.veics = (veics || []).filter(v => v.geom).map(v => ({ v, d: Math.hypot(v.geom.x - gm.x, v.geom.y - gm.y) * Math.cos(lat) }))
        .filter(x => isFinite(x.d) && x.d < 5000).sort((x, y) => x.d - y.d).slice(0, 3)
        .map(({ v, d }) => `${v.placa} · ${ROT[v.sit].toLowerCase()} · a ${d < 1000 ? `${fmt(d, 0)} m` : `${fmt(d / 1000, 1)} km`}`)
    }
    return ctx
  }

  // ---- clique num alerta: pausa rodízio/tour, zoom, halo forte, consulta espacial e ficha ----
  const abrirFicha = async (a: Alerta) => {
    setPausaAte(Date.now() + 60000)
    setTour(false); setPasso(-1); setSlide(0); setDestRede(false)
    const m = mapa.current
    if (!fichaRef.current) { let ext = null; try { ext = m?.view?.extent?.clone ? m.view.extent.clone() : m?.view?.extent } catch (e) { /* ok */ } fichaRef.current = { extent: ext } }
    setFicha({ a, ctx: { redes: [], setor: '', planta: a.planta, vizinhos: 0, vizAlerta: 0, veics: [], carregando: true } })
    const fim = (ctx?: Ctx) => setFicha(f => f && f.a.id === a.id ? { ...f, ctx: ctx || { ...f.ctx, carregando: false } } : f)
    if (!m?.oc) { fim(); return }
    try {
      const r = await m.oc.queryFeatures({ objectIds: [a.id], returnGeometry: true, outFields: [m.oc.objectIdField] })
      const g = r?.features?.[0]?.geometry; if (!g) { fim(); return }
      m.view.goTo({ target: g, zoom: 18 }, { duration: 900 }).catch(() => {})
      try { m.fx.removeAll(); m.fx.add(new m.Graphic({ geometry: g, symbol: { type: 'picture-marker', url: PNG_FOCO, width: 84, height: 84 } })) } catch (e) { /* ok */ }
      fim(await contexto(m, g, a))
    } catch (e) { fim() }
  }
  const fecharFicha = () => {
    const m = mapa.current; const ant = fichaRef.current
    try { m?.fx?.removeAll() } catch (e) { /* ok */ }
    if (m && ant?.extent) m.view.goTo(ant.extent, { duration: 900 }).catch(() => {})
    fichaRef.current = null
    setFicha(null)
  }

  if (!uds.length) return <div className='vex'><style>{CSS}</style>Configure a camada OCORRÊNCIAS.</div>

  const cont = (s: Sit) => (veics || []).filter(v => v.sit === s).length
  const ultimaSync = Math.max(0, ...(veics || []).map(v => v.sync || 0)) || null
  const atrasoV = ultimaSync !== null && Date.now() - ultimaSync > SYNC_ATRASADO_MIN * 60000
  const assert = n && n.conf + n.nao ? n.conf / (n.conf + n.nao) * 100 : null
  const recente = (ms: number) => ms && Date.now() - ms < 48 * 3600000
  const dataLonga = agora.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long' })
  const relogio = agora.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })
  const filtrado = where && where !== '1=1'

  const Kpi = ({ t, v, s, c, cls = '', v2, s2, ic, onClick, titulo }: { t: string, v: React.ReactNode, s: React.ReactNode, c: string, cls?: string, v2?: React.ReactNode, s2?: React.ReactNode, ic?: string, onClick?: () => void, titulo?: string }) => (
    <div className={`vex-k ${cls} ${onClick ? 'clic' : ''}`} style={{ '--c': c } as any} onClick={onClick} title={titulo}
      role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}>
      {ic && <img className='ic' src={ic} alt='' />}
      <div className='t'>{t}</div><div className='v'>{v}</div>{v2 !== undefined && <div className='v2'>{v2}</div>}{s2 && <div className='s2'>{s2}</div>}<div className='s'>{s}</div>
    </div>
  )

  // lista de alertas com perda individual (ordenável; rola sozinha e pausa quando alguém mexe)
  const alertas = n?.alertas || []
  const ordenados = alertas.map(a => ({ a, vol: perdidoM3(a.v, agoraMs) }))
    .sort((x, y) => ordem === 'tempo' ? (x.a.quando - y.a.quando) : (y.vol - x.vol) || (x.a.quando - y.a.quando)).map(x => x.a)
  const pausado = agoraMs < pausaAte || !!ficha
  const rolar = ordenados.length > 6 && !pausado
  const listaAv = rolar ? [...ordenados.slice(0, 40), ...ordenados.slice(0, 40)] : ordenados.slice(0, 80)
  const interagiu = () => setPausaAte(Date.now() + 20000)
  const ticker: React.ReactNode[] = n
    ? [
        <span key='a'>Assertividade <b>{assert === null ? '—' : `${fmt(assert, 1)}%`}</b> ({fmt(n.conf)} confirmados de {fmt(n.conf + n.nao)} avaliados)</span>,
        <span key='b'>Últimos 7 dias: <b>{fmt(n.novos7)}</b> vazamentos apontados · <b>{fmt(n.rep7)}</b> reparados</span>,
        <span key='c'>Rede: <b>{fmt(alertas.length)}</b> em alerta · <b>{fmt(n.redeOk)}</b> reparados</span>,
        tot ? <span key='d'>Perdas estimadas: <b>{m3(tot.perdido)}</b> · receita recuperada recorrente: <b>{tarifa !== null ? `${brl(tot.recorrenteMesM3 * tarifa, 0)}/mês` : `${m3(tot.recorrenteMesM3)}/mês`}</b>{tarifa !== null ? ` · tarifa ${brl(tarifa, 2)}/m³` : ''}</span> : null,
        veics ? <span key='e'>Frota: <b>{fmt(cont('ligado'))}</b> ligados · {fmt(cont('desligado'))} desligados · {fmt(cont('semSinal'))} sem comunicação{ultimaSync ? ` · Contele às ${hora(ultimaSync)}` : ''}</span> : null,
        filtrado ? <span key='f' className='vex-aviso'>Filtro do cabeçalho ativo</span> : null
      ].filter(Boolean)
    : []
  const fv = ficha?.a.v
  const fichaAberto = fv ? Math.max(0, agoraMs - (fv.apontado || agoraMs)) : 0
  const tituloPerdas = perdas
    ? `Vazão P.607-26: rede ${fmt(perdas.vazaoLs.rede, 3)} L/s · ramal ${fmt(perdas.vazaoLs.ramal, 3)} L/s · cavalete ${fmt(perdas.vazaoLs.cavalete, 3)} L/s. ` +
      `Tarifa: ${tarifa !== null ? `${brl(tarifa, 2)}/m³ · ${perdas.tarifa.categoria} · ${perdas.tarifa.fonte}${perdas.tarifa.vigencia ? ` · vigência ${perdas.tarifa.vigencia}` : ''}` : 'não configurada'}. ` +
      'Valores = equivalentes tarifários estimados, não receita.'
    : ''

  return (
    <div className='jimu-widget vex' ref={raiz}>
      <style>{CSS}</style><EstiloUI />
      <DataSourceComponent useDataSource={uds[0]} widgetId={props.id} onDataSourceCreated={(ds) => { dsRef.current = ds; recarregar() }}
        onQueryRequired={() => recarregar()} onCreateDataSourceFailed={() => setErro('Não foi possível abrir a camada OCORRÊNCIAS.')} />

      <div className='vex-top'>
        <div className='vex-marca'>
          <img className='lg' src={LOGO_EFFICOGIS_CLARO} alt='EfficoGIS' /><span className='sep' />
          <div><h1>Visão Executiva · <b>Geo D.Leak</b></h1><p>PC 392 · DV Extremo Norte II · Sabesp · Pirituba, Freguesia do Ó e Santana</p></div>
        </div>
        <div className='vex-dir'>
          <span className={`vex-vivo ${atrasoV ? 'atraso' : ''}`}><i />{quando ? `Atualizado às ${quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Carregando…'}</span>
          <span className='vex-dots' aria-label='Telas'>{['Mapa e frota', 'Evolução mensal', 'Setores'].map((t, i) => <i key={t} className={slide === i ? 'on' : ''} title={t} onClick={() => setSlide(i)} />)}</span>
          <button type='button' className={`vex-bt ${rodizio ? 'on' : ''}`} onClick={() => setRodizio(!rodizio)} title={`Alterna sozinho entre as telas (mapa, evolução mensal e setores) a cada ${fmt(rodizioMs / 1000)} s. Pausa durante o tour e com a ficha aberta.`}><Icone n='atualizar' s={13} /> {rodizio ? 'Rodízio ligado' : 'Rodízio'}</button>
          <button type='button' className={`vex-bt ${som ? 'on' : ''}`} onClick={() => { const x = !som; setSom(x); if (x) bipe() }} title='Bipe quando surgir um vazamento de rede novo ou um reparo'><Icone n={som ? 'som' : 'semSom'} s={14} /></button>
          <button type='button' className={`vex-bt ${tour ? 'on' : ''}`} onClick={() => { if (ficha) fecharFicha(); setSlide(0); setTour(!tour) }} title='Passa pelos vazamentos de rede em alerta, um a um'>{tour ? <><Icone n='stop' s={13} /> Parar tour</> : <><Icone n='play' s={13} /> Tour</>}</button>
          <button type='button' className='vex-bt' onClick={() => setSim({ grupo: 'rede', qLs: +(perdas?.vazaoLs.rede || 0).toFixed(4), dias: 10, tarifa: tarifa ?? 0, posDias: 30 })} title='Simulador de impacto de vazamentos (não altera os números reais)'><Icone n='grafico' s={13} /> Simulador</button>
          <button type='button' className='vex-bt' onClick={alternarTela} title='Tela cheia (TV)'>{cheia ? <><Icone n='sairTela' s={14} /> Sair da tela cheia</> : <><Icone n='telaCheia' s={14} /> Tela cheia</>}</button>
          <div className='vex-rel'><b>{relogio}</b><span>{dataLonga}</span></div>
        </div>
      </div>

      <div className='vex-kpis'>
        <Kpi t='Vazamentos apontados' c={C.effico} v={n ? fmt(n.total) : '…'} s={n ? <><b>+{fmt(n.novos7)}</b> nos últimos 7 dias · todas as tipologias</> : ''} />
        <Kpi t='Confirmados pelo cliente' c={C.verde} v={n ? fmt(n.conf) : '…'} s2={n ? `${fmt(n.nao)} não confirmados` : undefined}
          s={n ? <><b>{assert === null ? '—' : `${fmt(assert, 1)}%`}</b> de assertividade</> : ''} onClick={n ? () => setJanNao(true) : undefined}
          titulo='Assertividade = confirmados ÷ avaliados pelo cliente (sim + não). Clique para ver a situação e os motivos dos não confirmados.' />
        <Kpi t='Vazamentos de rede em alerta' c={C.vermelho} cls={`alerta ${alertas.length ? 'pulsa' : ''} ${destRede ? 'on' : ''}`} ic={PNG_ALERTA} v={n ? fmt(alertas.length) : '…'}
          s={n ? (destRede ? 'destacados no mapa · clique para limpar' : 'pendentes de reparo · clique para ver no mapa') : ''}
          onClick={n ? () => { if (ficha) fecharFicha(); setSlide(0); setDestRede(!destRede) } : undefined}
          titulo={n ? `Rede não reparada e não descartada pelo cliente. ${fmt(n.redeOk)} de rede já reparados${n.redeDesc ? ` · ${fmt(n.redeDesc)} de rede não confirmados pelo cliente (fora do alerta)` : ''}.` : undefined} />
        <Kpi t='Perdas acumuladas' c={C.vermelho} cls='perda' titulo={tituloPerdas}
          v={tot ? <span className='cont'>{fmt(tot.perdido, 0)}<small>m³</small></span> : (fonte ? '—' : '…')}
          v2={tot ? (tarifa !== null ? <span title={brl(tot.perdido * tarifa, 2)}>{brlCurto(tot.perdido * tarifa)}</span> : '—') : undefined}
          s={tot ? <>{m3(tot.perdidoConf)} de confirmados · {m3(tot.perdidoPend)} em validação</> : ''} />
        <Kpi t='Receita recuperada recorrente' c={C.verde} cls='evit'
          titulo={`Receita recuperada recorrente (por mês) = soma das vazões dos vazamentos reparados × 3,6 × 24 h × ${DIAS_MES} dias × tarifa${tarifa !== null ? ` (${brl(tarifa, 2)}/m³)` : ''}. É o que os reparos deixam de perder a cada mês. Equivalente tarifário estimado, não é receita faturada.`}
          v={tot ? (tarifa !== null ? <span className='cont' title={`${brl(tot.recorrenteMesM3 * tarifa, 2)}/mês`}>{brlCurto(tot.recorrenteMesM3 * tarifa)}<small>/mês</small></span> : <span className='cont'>{fmt(tot.recorrenteMesM3, 0)}<small>m³/mês</small></span>) : (fonte ? '—' : '…')}
          v2={tot && tarifa !== null ? `${m3(tot.recorrenteMesM3)}/mês` : undefined}
          s={tot ? <>{fmt(tot.reparados)} reparos · evitado desde os reparos: {m3(tot.evitado)}{tarifa !== null ? ` (${reais(tot.evitado, 0)})` : ''}</> : ''} />
        <Kpi t='Equipes em campo' c={COR.ligado} v={veics ? <>{fmt(cont('ligado'))}<small>de {fmt(veics.length)}</small></> : (procV ? '…' : '—')}
          s={veics ? (atrasoV ? <span className='vex-aviso'>Contele sem atualizar desde {hora(ultimaSync)}</span> : `baseado na telemetria dos veículos · Contele ${haQuanto(ultimaSync)}`) : (urlV || procV ? '' : 'camada de veículos não encontrada')} />
      </div>

      {novoAl && (
        <div className='vex-novoal' role='alert'>
          <img src={PNG_ALERTA} alt='' style={{ width: 44 }} />
          <div><small>Novo vazamento de rede detectado</small><b>EF.VAZ.{novoAl.id}</b> · {novoAl.end}{novoAl.setor && novoAl.setor !== 'Não informado' ? ` · ${novoAl.setor}` : ''}</div>
          <button type='button' onClick={() => setNovoAl(null)} aria-label='Fechar'><Icone n='fechar' s={14} /></button>
        </div>
      )}
      {reparos.slice(-1).map(({ v, chave }) => {
        const aberto = (v.reparo || 0) - (v.apontado || 0); const perd = perdidoM3(v, agoraMs); const dia1 = v.qLs * 3.6 * 24
        return (
          <div className='vex-rep' role='status' key={`${v.id}-${chave}`}>
            <div className='cab'><img src={v.grupo === 'rede' ? PNG_REPARADA : PNG_SETA} alt='' /><div><small>VAZAMENTO REPARADO</small><b>EF.VAZ.{v.id}{v.setor && v.setor !== 'Não informado' ? ` — ${v.setor}` : ''}</b></div>
              <button type='button' onClick={() => setReparos(r => r.filter(x => x.v.id !== v.id))} aria-label='Fechar'><Icone n='fechar' s={14} /></button></div>
            <ul>
              <li>Reparo: {v.reparo ? `${dataBR(v.reparo)} ${hora(v.reparo)}` : 'data não informada'}</li>
              <li>Tempo total em aberto: {v.reparo && v.apontado ? duracao(aberto) : '—'}</li>
              <li>Volume perdido até o reparo: {v.reparo ? `${m3(perd, 1)} (${reais(perd)})` : '—'}</li>
              <li>Deixa de desperdiçar: {m3(dia1, 1)}/dia ({reais(dia1)}/dia)</li>
            </ul>
          </div>
        )
      })}
      {slide === 1 && n && <TelaEvolucao mensal={n.mensal} />}
      {slide === 2 && n && <TelaSetores setores={n.porSetor} />}
      <div className='vex-corpo' style={slide !== 0 ? { display: 'none' } : undefined}>
        <div className='vex-mapa'>
          {erro
            ? <div className='vex-msg' style={{ height: '100%', color: C.vermelho }}>Erro ao carregar: {erro}</div>
            : <MapaPC392 webmap={webmap} temOS={false} ocWhere={where} monitor limpo onView={aoView} destaque={destRede ? WHERE_ALERTA : null} />}
          <div className='vex-leg'>
            <span><img src={PNG_ALERTA} alt='' style={{ height: 24 }} />Rede em alerta</span>
            <span><img src={PNG_REPARADA} alt='' />Rede reparada</span>
            <span><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#60a5fa' }} />Ramal</span>
            <span><img src={PNG_SETA} alt='' style={{ height: 13 }} />Ramal reparado</span>
            {(['ligado', 'desligado', 'semSinal'] as Sit[]).map(s => <span key={s}><img src={urlCarro(COR[s])} alt='' />{ROT[s]}</span>)}
          </div>
          {focoAlerta && !ficha && (
            <div className='vex-foco'>
              <div className='h'><Icone n='alerta' s={13} /> Vazamento de rede em alerta · {passo + 1} de {nTour}</div>
              <div style={{ fontWeight: 700, marginTop: 2 }}>EF.VAZ.{focoAlerta.id} · {focoAlerta.end}</div>
              <div style={{ color: C.fraco, fontSize: '.88em' }}>{[`detectado em ${dataBR(focoAlerta.quando)}`, focoAlerta.setor && focoAlerta.setor !== 'Não informado' ? focoAlerta.setor : '', focoAlerta.planta ? `planta ${focoAlerta.planta}` : ''].filter(Boolean).join(' · ')}</div>
            </div>
          )}
          {ficha && fv && (
            <div className='vex-ficha' role='dialog' aria-label={`Vazamento EF.VAZ.${ficha.a.id}`}>
              <div className='cab'><img src={PNG_ALERTA} alt='' /><div><b>EF.VAZ.{ficha.a.id}</b><div style={{ color: C.fraco }}>{ficha.a.end}</div></div>
                <button type='button' className='vex-bt x' onClick={fecharFicha}><Icone n='voltar' s={13} /> Voltar</button></div>
              <dl>
                <dt>Tipologia</dt><dd>{ficha.a.tipo}</dd>
                <dt>Status</dt><dd className='r'>Em alerta · {fv.conf === 'sim' ? 'confirmado pelo cliente' : 'aguardando validação'}</dd>
                <dt>Apontamento</dt><dd>{fv.apontado ? `${dataBR(fv.apontado)} ${hora(fv.apontado)}` : '—'}</dd>
                <dt>Tempo em aberto</dt><dd>{duracao(fichaAberto)}</dd>
                <dt>Vazão estimada</dt><dd>{fmt(fv.qLs, 3)} L/s ({fmt(fv.qLs * 3.6, 2)} m³/h)</dd>
                <dt>Perda por hora</dt><dd>{m3(fv.qLs * 3.6, 2)} · {reais(fv.qLs * 3.6)}</dd>
                <dt>Perda por dia</dt><dd>{m3(fv.qLs * 3.6 * 24, 1)} · {reais(fv.qLs * 3.6 * 24)}</dd>
                <dt>Volume acumulado</dt><dd className='r'>{m3(perdidoM3(fv, agoraMs), 2)}</dd>
                <dt>Valor acumulado</dt><dd className='r'>{reais(perdidoM3(fv, agoraMs))}</dd>
              </dl>
              <h4>Contexto no mapa</h4>
              {ficha.ctx.carregando
                ? <div className='nota'>Consultando as camadas próximas…</div>
                : <div className='ctx'>
                    <div>Setor: <b>{ficha.ctx.setor || fv.setor || '—'}</b> · Planta: <b>{ficha.ctx.planta || '—'}</b></div>
                    <div>Rede próxima: {ficha.ctx.redes.length ? ficha.ctx.redes.map((r, i) => <div key={i}><b>{r}</b></div>) : <b>nenhuma rede encontrada a até 40 m</b>}</div>
                    <div>Outros vazamentos a até 200 m: <b>{fmt(ficha.ctx.vizinhos)}</b>{ficha.ctx.vizAlerta ? <> ({fmt(ficha.ctx.vizAlerta)} de rede em alerta)</> : null}</div>
                    <div>Veículos a até 5 km: {ficha.ctx.veics.length ? ficha.ctx.veics.map((v, i) => <div key={i}><b>{v}</b></div>) : <b>nenhum</b>}</div>
                    <div className='nota'>A rede mais próxima não é necessariamente a rede afetada. Diâmetro e material aparecem quando a camada tiver esses campos.</div>
                  </div>}
              <div className='acoes'>
                <button type='button' className='vex-bt' onClick={() => setSim({ grupo: fv.grupo, qLs: +fv.qLs.toFixed(4), dias: +(fichaAberto / 86400000).toFixed(1), tarifa: tarifa ?? 0, posDias: 30, origem: `EF.VAZ.${ficha.a.id}` })}><Icone n='grafico' s={13} /> Simular este vazamento</button>
              </div>
            </div>
          )}
        </div>

        <div className='vex-lado'>
          <div className='vex-p'>
            <h3>Vazamentos em alerta <small style={{ color: C.vermelho }}>{n ? `${fmt(alertas.length)} de rede` : ''}</small></h3>
            {n && !!alertas.length && (
              <div className='vex-ord' role='group' aria-label='Ordenar alertas' style={{ marginBottom: 6 }}>
                {([['volume', 'Maior volume'], ['valor', 'Maior R$'], ['tempo', 'Mais tempo aberto']] as const).map(([k, t]) => <button key={k} type='button' className={ordem === k ? 'on' : ''} onClick={() => { setOrdem(k); interagiu() }}>{t}</button>)}
              </div>
            )}
            {!n && <Esqueleto linhas={6} escuro />}
            {n && !alertas.length && <div className='vex-ok'><Icone n='ok' s={22} />&nbsp;Nenhum vazamento de rede em alerta</div>}
            {n && !!alertas.length && (
              <div className='vex-av' onWheel={interagiu} onTouchStart={interagiu} onMouseDown={interagiu} style={!rolar ? { overflowY: 'auto' } : undefined}>
                <div className={`vex-avl ${rolar ? 'rola' : ''}`} style={{ '--dur': `${Math.max(30, Math.min(ordenados.length, 40) * 4)}s` } as any}>
                  {listaAv.map((a, i) => {
                    const vol = perdidoM3(a.v, agoraMs)
                    return (
                      <div key={`${a.id}-${i}`} className={`vex-a ${focoAlerta?.id === a.id || ficha?.a.id === a.id ? 'sel' : ''}`} onClick={() => { abrirFicha(a) }} role='button' tabIndex={0}
                        onKeyDown={e => { if (e.key === 'Enter') abrirFicha(a) }} title='Ver no mapa e abrir a ficha'>
                        <img src={PNG_ALERTA} alt='' />
                        <div className='c'>
                          <div className='l1'><div>EF.VAZ.{a.id}{recente(a.quando) && <span className='vex-novo'>NOVO</span>}</div><span>{dataBR(a.quando)}</span></div>
                          <div className='l2'>Rede — {a.setor && a.setor !== 'Não informado' ? a.setor : 'setor não informado'}{a.planta ? ` · planta ${a.planta}` : ''}</div>
                          <div className='l3'><span><b>{duracao(agoraMs - a.quando)}</b> em aberto</span><span><b>{m3(vol, 2)}</b></span><span className='r'>{reais(vol)}</span></div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
          <div className='vex-frota' aria-label='Resumo da frota'>
            <div className='lin'>
              <b className='tit'>Frota</b>
              {veics && (['ligado', 'desligado', 'semSinal'] as Sit[]).map(k => <span key={k} className='q'><i style={{ background: COR[k] }} /><b>{fmt(cont(k))}</b> {ROT[k].toLowerCase()}</span>)}
              {procV && <span>procurando a camada de veículos…</span>}
              {!procV && !urlV && <span>camada de veículos não encontrada</span>}
              {erroV && <span style={{ color: C.vermelho }}>erro: {erroV}</span>}
              {veics && !veics.length && <span>nenhum veículo na camada</span>}
              <span className='hr' style={{ color: atrasoV ? C.ambar : undefined }}>{ultimaSync ? `Contele às ${hora(ultimaSync)}` : ''}</span>
            </div>
            {!!veics?.length && (
              <div className='vex-fr'>
                {veics.map(v => (
                  <span key={v.id} className='vex-v' style={{ '--c': v.sit === 'ligado' ? COR.ligado : 'transparent' } as any}
                    title={`${v.placa} · ${ROT[v.sit]}${v.sit === 'ligado' && v.velocidade !== null ? ` · ${fmt(v.velocidade)} km/h` : ''} · posição ${haQuanto(v.em)}`}>
                    <img src={urlCarro(COR[v.sit])} alt='' />{v.placa}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className='vex-rod'>
        <span className='r'>Resumo</span>
        <div className='vex-tk'><div style={{ '--dur': `${Math.max(40, ticker.length * 12)}s` } as any}>{ticker}</div></div>
      </div>
      {janNao && fonte && <NaoConfirmados fonte={fonte} onFechar={() => setJanNao(false)} />}
      {sim && perdas && <Simulador ini={sim} vazoes={perdas.vazaoLs} onFechar={() => setSim(null)} />}
    </div>
  )
}

export default Widget
