import { React, type AllWidgetProps } from 'jimu-core'
import type { IMConfig } from '../config'
import { carregarDados, carregarConteudo, temSessao, entrar, URL_PADRAO, ErroSessao, type Conteudo } from './dados'
import { sincronizarAoAbrir, salvarChave, type EstadoTabela } from './tabela'
import { Esqueleto, UI_CSS } from 'widgets/shared-code/ui-pc392'

// A página original usa a paleta oliva do GitHub Pages; aqui ela recebe a paleta do app (azul-marinho/cinza).
// O dourado fica: é a cor da bonificação.
const TROCA_CORES: Array<[string, string]> = [
  ['#5B6B4A', '#1f3b4d'], ['#4a5a3b', '#16303f'], ['#3f4a34', '#16303f'], ['#9fb08c', '#8ea6b6'], ['#eef1ea', '#eaf0f4'],
  ['#f4f4f2', '#eef2f5'], ['#1a1a1a', '#1f2933'], ['#52514e', '#5f6b76'], ['#898781', '#7b8794'], ['#e6e5df', '#e3e8ec'],
  ['#b9b8b2', '#b8c3cc'], ['#f0f0ee', '#eef2f5'], ['#f7f7f5', '#f5f8fa']
]
// Nomes mais claros (título e abas). A 3ª aba não está "em desenvolvimento": é onde ficam metas, medição, lançamentos e RDC.
const TROCA_TEXTOS: Array<[string, string]> = [
  ['<h1>PC 392 - GE D.LEAK (SBESP-NORTE)</h1>', '<h1>Bonificação da equipe <small>PC 392 · DV Extremo Norte II · SABESP</small></h1>'],
  ['data-view="automatico">ArcGIS<', 'data-view="automatico" title="Só o que veio dos relatórios do ArcGIS">Resultado (ArcGIS)<'],
  ['data-view="manual">ArcGis + Medias<', 'data-view="manual" title="ArcGIS somado às médias lançadas à mão">Resultado + lançamentos<'],
  ['data-view="gerencial">Gerencial (Em desenvolvimento)', 'data-view="gerencial" title="Metas, medição, lançamento manual, presença e conferência RDC">Metas, lançamentos e RDC'],
  ['<title>PC 392 - GE D.LEAK (SBESP-NORTE)</title>', '<title>Bonificação · PC 392</title>']
]
// Visual alinhado ao app: faixa azul-marinho, abas em pílula, cartões e tabelas no mesmo padrão do Gerencial.
const TEMA = `<style id="tema-pc392">
:root{--header-bg:#1f3b4d;--header-bg-dark:#16303f;--olive-tint:#eaf0f4;--card-border:#dde3e8;--card-shadow:0 1px 2px rgba(16,24,40,.05);--text-dark:#1f2933;--text-secondary:#5f6b76;--text-muted:#7b8794;--gridline:#e3e8ec;--bg-page:#eef2f5}
body{font-family:"Segoe UI",Roboto,Arial,sans-serif;background:var(--bg-page);color:var(--text-dark)}
header{background:linear-gradient(120deg,#16303f 0%,#1f3b4d 45%,#24566b 100%)!important;padding:16px 28px 18px!important;position:relative;overflow:hidden}
header:after{content:"";position:absolute;right:-70px;top:-90px;width:300px;height:300px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.10),rgba(255,255,255,0) 70%);pointer-events:none}
header>*{position:relative;z-index:1}
header h1{font-size:1.25rem!important;letter-spacing:-.01em;display:flex;flex-direction:column;gap:2px}
header h1 small{font-size:.72rem;font-weight:400;color:rgba(255,255,255,.7);letter-spacing:0}
.filtro-box{border-radius:10px!important}
.backup-acoes .btn-manual-secundario{background:rgba(255,255,255,.1)!important;color:#fff!important;border:1px solid rgba(255,255,255,.3)!important}
.tabs-nav{position:sticky;top:0;z-index:30;background:var(--bg-page);padding:12px 24px 8px!important;gap:6px!important;flex-wrap:wrap;border-bottom:1px solid #dde3e8;max-width:none!important}
.tab-btn{background:#fff!important;border:1px solid #dde3e8!important;border-radius:999px!important;padding:8px 16px!important;font-size:.82rem!important;color:#5f6b76!important;margin:0!important}
.tab-btn:hover{border-color:#1f3b4d!important;color:#1f3b4d!important}
.tab-btn.active{background:#1f3b4d!important;border-color:#1f3b4d!important;color:#fff!important}
main{gap:20px!important;padding:18px 24px 40px!important}
.section-title{font-size:.95rem!important;text-transform:none!important;letter-spacing:0!important;color:#1f3b4d!important;gap:8px}
.section-title:before{content:"";width:4px;height:16px;border-radius:2px;background:#8C6D1F;display:inline-block;flex:none}
.card,.top3-card,.kpi-tile{border-radius:12px!important;border:1px solid #dde3e8!important;box-shadow:0 1px 2px rgba(16,24,40,.05)!important}
.card-title{text-transform:none!important;font-size:.88rem!important;letter-spacing:0!important;color:#1f3b4d!important}
.kpi-strip{gap:12px!important}
.kpi-tile{padding:14px 16px!important}
.kpi-label{font-size:.7rem!important;text-transform:uppercase;letter-spacing:.05em;font-weight:700;color:#5f6b76!important}
.kpi-value{font-size:1.8rem!important;font-variant-numeric:tabular-nums;color:#1f2933}
.kpi-sub{color:#7b8794!important}
.kpi-icon{background:#eaf0f4!important;color:#1f3b4d!important;border-radius:10px!important}
.kpi-tile.destaque{background:linear-gradient(180deg,#fffaf0,#fff)!important}
.top3-card.top3-1{background:linear-gradient(180deg,#fffaf0,#fff)!important}
.insight-item{border-bottom-color:#eef1f4!important}
.btn-manual{border-radius:8px!important}
.btn-manual-secundario{border-color:#c9d4dc!important}
.tabela-manual thead th{background:#f7f9fb!important;color:#5f6b76!important;border-bottom:1px solid #dde3e8!important}
.tabela-manual tbody tr:nth-child(even) td{background:#fafbfc}
.tabela-manual tbody tr:hover td{background:#eef4f8}
.manual-aviso{background:#f7f9fb;border:1px solid #e3e8ec;border-radius:8px;padding:8px 10px;color:#5f6b76!important}
#status-msg{color:#5f6b76}
*{scrollbar-width:thin;scrollbar-color:#c9d4dc transparent}
@media (max-width:700px){header{padding:12px 14px!important}.tabs-nav{padding:10px 12px 6px!important}main{padding:12px!important}}
</style>`
const montarPagina = (html: string) => TROCA_TEXTOS.reduce((h, [de, para]) => h.split(de).join(para),
  TROCA_CORES.reduce((h, [de, para]) => h.replace(new RegExp(de + '\\b', 'gi'), para), html)
).replace('</head>', `${TEMA}</head>`)

type Sinc = 'local' | 'abrindo' | 'salvo' | 'salvando' | 'erro'
const FONTE = '"Segoe UI", Roboto, Arial, sans-serif'

/**
 * Bonificação PC 392 (GE D.LEAK). A página roda num iframe da mesma origem do app.
 * - Conteúdo (página, regras, nomes): item do ArcGIS compartilhado só com a organização (config.itemConteudo),
 *   lido DEPOIS do login. O código do app não tem nada sensível; sem login, nada aparece.
 * - Relatórios: camada RELATÓRIOS, consultada com o login ArcGIS do app.
 * - Dados digitados: tabela do ArcGIS (config.tabelaUrl); sem tabela configurada, ficam só no navegador.
 */
const Widget = (props: AllWidgetProps<IMConfig>) => {
  const url = String(props.config?.serviceUrl || URL_PADRAO)
  const tabelaUrl = String(props.config?.tabelaUrl || '').trim()
  const itemConteudo = String(props.config?.itemConteudo || '').trim()
  const frame = React.useRef<HTMLIFrameElement>(null)
  const [logado, setLogado] = React.useState(() => temSessao(url))
  const [erroLogin, setErroLogin] = React.useState('')
  const [conteudo, setConteudo] = React.useState<Conteudo | null>(null)
  const [erroConteudo, setErroConteudo] = React.useState('')
  const orfaos = React.useRef<{ [k: string]: string }>({})

  // 0. depois do login: baixa o conteúdo protegido do ArcGIS
  React.useEffect(() => {
    if (!logado) { setConteudo(null); return }
    let vivo = true
    setErroConteudo('')
    carregarConteudo(url, itemConteudo)
      .then(c => { if (vivo) { orfaos.current = c.orfaos; setConteudo(c) } })
      .catch(e => {
        if (!vivo) return
        if (e instanceof ErroSessao && !temSessao(url)) { setLogado(false); return }
        setErroConteudo(String(e?.message || e))
      })
    return () => { vivo = false }
  }, [logado, url, itemConteudo])
  const pagina = React.useMemo(() => conteudo ? montarPagina(conteudo.html) : '', [conteudo])
  const [sinc, setSinc] = React.useState<Sinc>(tabelaUrl ? 'abrindo' : 'local')
  const [erroSinc, setErroSinc] = React.useState('')
  const est = React.useRef<EstadoTabela | null>(null)
  const pendentes = React.useRef<{ [k: string]: { valor: string | null, t: any } }>({})
  const emVoo = React.useRef(0)

  // 1. ao abrir: puxa a tabela para o navegador antes de mostrar a página
  React.useEffect(() => {
    if (!logado || !tabelaUrl) return
    let vivo = true
    setSinc('abrindo')
    sincronizarAoAbrir(tabelaUrl)
      .then(e => { if (vivo) { est.current = e; setSinc('salvo') } })
      .catch(e => {
        if (!vivo) return
        if (e instanceof ErroSessao) { setLogado(false); return }
        setErroSinc(String(e?.message || e)); setSinc('erro')
      })
    return () => { vivo = false }
  }, [logado, tabelaUrl])

  // 2. cada alteração na página vai para a tabela (agrupada por chave, 1 s depois da última mudança)
  const gravar = React.useCallback(async (chave: string, valor: string | null) => {
    if (!est.current) return
    emVoo.current++; setSinc('salvando')
    try {
      await salvarChave(est.current, chave, valor)
      setErroSinc('')
    } catch (e) {
      setErroSinc(String((e as any)?.message || e))
      // tenta de novo em 15 s
      pendentes.current[chave] = { valor, t: setTimeout(() => { delete pendentes.current[chave]; gravar(chave, valor) }, 15000) }
    } finally {
      emVoo.current--
      if (emVoo.current === 0) setSinc(Object.keys(pendentes.current).length ? 'erro' : 'salvo')
    }
  }, [])

  React.useLayoutEffect(() => {
    const f: any = frame.current
    if (!f) return
    f.__carregar = () => carregarDados(url, orfaos.current).catch(e => {
      if (e instanceof ErroSessao) setLogado(false)
      throw e
    })
    f.__salvar = (chave: string, valor: string | null) => {
      if (!est.current) return
      const p = pendentes.current[chave]
      if (p) clearTimeout(p.t)
      setSinc('salvando')
      pendentes.current[chave] = { valor, t: setTimeout(() => { delete pendentes.current[chave]; gravar(chave, valor) }, 1000) }
    }
  })

  // ao sair da aba com algo pendente, grava na hora
  React.useEffect(() => () => {
    Object.keys(pendentes.current).forEach(k => { const p = pendentes.current[k]; clearTimeout(p.t); gravar(k, p.valor) })
  }, [gravar])

  const fazerLogin = async () => {
    setErroLogin('')
    try { await entrar(); setLogado(temSessao(url)) } catch (e) { setErroLogin('Não foi possível entrar. Tente de novo.') }
  }

  const caixa = (conteudo: React.ReactNode) => (
    <div className='jimu-widget' style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#eef2f5', fontFamily: FONTE }}>
      <div style={{ background: '#fff', border: '1px solid #dde3e8', borderRadius: 8, padding: 24, maxWidth: 420, textAlign: 'center', boxShadow: '0 1px 3px rgba(16,24,40,.1)' }}>
        <div style={{ fontSize: 16, fontWeight: 600, color: '#1f3b4d', marginBottom: 8 }}>Bonificação PC 392</div>
        {conteudo}
      </div>
    </div>
  )

  if (!logado) {
    return caixa(<>
      <div style={{ fontSize: 13, color: '#5f6b76', marginBottom: 16 }}>Entre com a conta ArcGIS para carregar os relatórios.</div>
      <button type='button' onClick={fazerLogin} style={{ background: '#1f3b4d', color: '#fff', border: 0, borderRadius: 6, padding: '8px 18px', fontSize: 14, cursor: 'pointer' }}>Entrar com ArcGIS</button>
      {erroLogin && <div style={{ color: '#dc2626', fontSize: 12, marginTop: 10 }}>{erroLogin}</div>}
    </>)
  }
  if (erroConteudo) {
    return caixa(<>
      <div style={{ fontSize: 13, color: '#dc2626', marginBottom: 8 }}>Não foi possível abrir a Bonificação.</div>
      <div style={{ fontSize: 12, color: '#5f6b76', marginBottom: 16 }}>{erroConteudo}</div>
      <button type='button' onClick={() => { setErroConteudo(''); setLogado(false); setTimeout(() => setLogado(temSessao(url)), 0) }} style={{ background: '#1f3b4d', color: '#fff', border: 0, borderRadius: 6, padding: '8px 18px', fontSize: 14, cursor: 'pointer' }}>Tentar de novo</button>
    </>)
  }
  if (!conteudo) return caixa(<><style>{UI_CSS}</style><div style={{ fontSize: 13, color: '#5f6b76', marginBottom: 8 }}>Carregando a Bonificação do ArcGIS…</div><Esqueleto linhas={5} /></>)
  if (sinc === 'abrindo') return caixa(<><style>{UI_CSS}</style><div style={{ fontSize: 13, color: '#5f6b76', marginBottom: 8 }}>Carregando os dados salvos no ArcGIS…</div><Esqueleto linhas={5} /></>)
  if (sinc === 'erro' && !est.current) {
    return caixa(<>
      <div style={{ fontSize: 13, color: '#dc2626', marginBottom: 8 }}>Não foi possível abrir a tabela de dados da bonificação.</div>
      <div style={{ fontSize: 12, color: '#5f6b76', marginBottom: 16 }}>{erroSinc}</div>
      <button type='button' onClick={() => { setErroSinc(''); setSinc('abrindo'); setLogado(false); setTimeout(() => setLogado(true), 0) }} style={{ background: '#1f3b4d', color: '#fff', border: 0, borderRadius: 6, padding: '8px 18px', fontSize: 14, cursor: 'pointer' }}>Tentar de novo</button>
    </>)
  }

  const selo: { [s in Sinc]?: [string, string, string] } = {
    local: ['● Salvo só neste navegador', '#d97706', 'A tabela do ArcGIS ainda não foi configurada: o que for digitado fica só neste navegador. Use "Backup completo" para não perder.'],
    salvo: ['● Salvo no ArcGIS', '#16a34a', 'Tudo o que é digitado aqui é gravado na tabela do ArcGIS e aparece para toda a equipe.'],
    salvando: ['● Salvando…', '#2563eb', 'Gravando as últimas alterações na tabela do ArcGIS.'],
    erro: ['● Erro ao salvar — tentando de novo', '#dc2626', erroSinc || 'Falha ao gravar na tabela do ArcGIS.']
  }
  const [txt, cor, dica] = selo[sinc] || selo.local

  return (
    <div className='jimu-widget' style={{ height: '100%', width: '100%', overflow: 'hidden', position: 'relative' }}>
      <iframe
        ref={frame}
        title='Bonificação PC 392'
        srcDoc={pagina}
        style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
      />
      <div title={dica} style={{ position: 'absolute', right: 16, bottom: 12, background: '#fff', border: '1px solid #dde3e8', borderRadius: 999, padding: '4px 12px', fontSize: 12, fontWeight: 600, color: cor, fontFamily: FONTE, boxShadow: '0 1px 3px rgba(16,24,40,.12)', pointerEvents: 'auto' }}>
        {txt}
      </div>
    </div>
  )
}

export default Widget
