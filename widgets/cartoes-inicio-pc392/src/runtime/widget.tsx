import { React, type AllWidgetProps, DataSourceComponent, type DataSource } from 'jimu-core'
import { T, S, FONTE, fmt, buscar, vazio, nomeDe, type Fonte } from 'widgets/shared-code/pc392'
import { U, Icone, EstiloUI, Tendencia, Mini, janelas, semanas, ErroCaixa } from 'widgets/shared-code/ui-pc392'

// Cartões do topo do Início (substituem os 4 textos dinâmicos + o cartão de assertividade): número grande,
// comparação "últimos 30 dias × 30 anteriores" e minigráfico das últimas 10 semanas. Respeita o filtro do cabeçalho.
// useDataSources: [0] OCORRÊNCIAS · [1] RELATÓRIOS · [2] EXTENSÃO PERCORRIDA.

const CAMPOS = [
  ['objectid', 'data_rel_v', 'vaz_confirmado', 'rua_esq_vaz'],
  ['objectid', 'data_relatorio', 'ligacao_total'],
  ['objectid', 'data_rel_r', 'km_percorrido']
]

const CSS = `
.cin{height:100%;width:100%;box-sizing:border-box;font-family:${FONTE};color:${T.text};display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;padding:2px}
.cin *{box-sizing:border-box}
.cin-c{background:#fff;border:1px solid ${T.border};border-radius:${U.raio};box-shadow:${U.sombra};padding:10px 14px;display:flex;flex-direction:column;min-width:0;overflow:hidden;position:relative}
.cin-c:before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.cin-h{display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:${T.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cin-h .ic{width:24px;height:24px;border-radius:7px;display:flex;align-items:center;justify-content:center;background:var(--cs);color:var(--c);flex:none}
.cin-m{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;margin-top:auto}
.cin-v{font-size:clamp(20px,1.9vw,30px);font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
.cin-v small{font-size:.5em;color:${T.muted};font-weight:600;margin-left:4px}
.cin-s{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:${T.muted};margin-top:3px;min-height:18px}
.cin-s b{color:#15803d}
.cin-h{flex:none}
.cin-s{flex-wrap:nowrap;overflow:hidden;white-space:nowrap}
.cin-c svg{flex:none}
/* telas baixas (notebook 1366×768 e afins): o cartão encolhe sem perder o título */
@media (max-height:900px){.cin{gap:8px}.cin-c{padding:7px 12px}.cin-h{font-size:10.5px;gap:6px}.cin-h .ic{width:20px;height:20px;border-radius:6px}.cin-v{font-size:clamp(18px,1.7vw,26px)}.cin-s{font-size:11px;margin-top:1px;min-height:0}.cin-m svg{height:22px;width:64px}}
@media (max-height:700px){.cin-s{display:none}}
@media (max-width:1250px){.cin-m svg{display:none}.cin-h .ic{display:none}}
@media (max-width:860px){.cin{grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:1fr}}
@media (max-width:640px){.cin{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.cin-c{padding:6px 10px}.cin-h{font-size:10px;letter-spacing:.03em}.cin-v{font-size:19px}.cin-s{font-size:10.5px;min-height:0}}
`

const ehVal = (f: Fonte, v: any, re: RegExp) => !vazio(v) && re.test(String(nomeDe(f, 'vaz_confirmado', v) || v).trim())

const Widget = (props: AllWidgetProps<any>) => {
  const uds: any[] = (props.useDataSources as any) || []
  const dss = React.useRef<Array<DataSource | null>>([null, null, null])
  const [f, setF] = React.useState<Array<Fonte | null>>([null, null, null])
  const [erro, setErro] = React.useState('')
  const timer = React.useRef<any>(null); const seq = React.useRef(0)

  const recarregar = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const n = ++seq.current
      try {
        const r = await Promise.all(dss.current.map((d, i) => d ? buscar(d, CAMPOS[i]) : Promise.resolve(null)))
        if (n === seq.current) { setF(r); setErro('') }
      } catch (e) { if (n === seq.current) setErro(String((e as any)?.message || e)) }
    }, 300)
  }, [])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const [oc, rel, ext] = f
  const c = React.useMemo(() => {
    const out: any = {}
    if (oc) {
      // apontamentos "vazios" (formulário enviado sem dados: sem rua de referência, data e tipo) não contam como apontados
      const temRef = oc.linhas.some(l => l.rua_esq_vaz !== undefined)
      const validos = temRef ? oc.linhas.filter(l => !vazio(l.rua_esq_vaz)) : oc.linhas
      const pts = validos.map(l => ({ t: Number(l.data_rel_v) || null }))
      const sim = oc.linhas.filter(l => ehVal(oc, l.vaz_confirmado, /^sim$/i))
      const nao = oc.linhas.filter(l => ehVal(oc, l.vaz_confirmado, /^n[aã]o$/i))
      const ptsSim = sim.map(l => ({ t: Number(l.data_rel_v) || null }))
      const ptsNao = nao.map(l => ({ t: Number(l.data_rel_v) || null }))
      const js = janelas(ptsSim); const jn = janelas(ptsNao)
      const ss = semanas(ptsSim); const sn = semanas(ptsNao)
      out.ap = { total: validos.length, j: janelas(pts), serie: semanas(pts) }
      out.nc = { total: nao.length, j: jn, serie: sn, pct: sim.length + nao.length ? nao.length / (sim.length + nao.length) * 100 : null }
      out.cf = {
        total: sim.length, validados: sim.length + nao.length,
        taxa: sim.length + nao.length ? sim.length / (sim.length + nao.length) * 100 : null,
        tAtual: js.atual + jn.atual ? js.atual / (js.atual + jn.atual) * 100 : null,
        tAnt: js.anterior + jn.anterior ? js.anterior / (js.anterior + jn.anterior) * 100 : null,
        serie: ss.map((x, i) => x + sn[i] ? x / (x + sn[i]) * 100 : NaN).filter(x => !isNaN(x))
      }
    }
    if (rel) {
      const pts = rel.linhas.map(l => ({ t: Number(l.data_relatorio) || null }))
      const lig = rel.linhas.map(l => ({ t: Number(l.data_relatorio) || null, v: Number(l.ligacao_total) || 0 }))
      out.rel = { total: rel.linhas.length, j: janelas(pts), serie: semanas(pts) }
      out.lig = { total: lig.reduce((s, x) => s + x.v, 0), j: janelas(lig), serie: semanas(lig) }
    }
    if (ext) {
      const km = ext.linhas.map(l => ({ t: Number(l.data_rel_r) || null, v: Number(l.km_percorrido) || 0 }))
      out.km = { total: km.reduce((s, x) => s + x.v, 0), j: janelas(km), serie: semanas(km) }
    }
    return out
  }, [oc, rel, ext])

  const Cartao = ({ t, ic, cor, v, sub, serie, tend }: { t: string, ic: string, cor: string, v: React.ReactNode, sub: React.ReactNode, serie?: number[], tend?: React.ReactNode }) => (
    <div className='cin-c' style={{ '--c': cor, '--cs': `${cor}1a` } as any}>
      <div className='cin-h'><span className='ic'><Icone n={ic} s={14} /></span>{t}</div>
      <div className='cin-m'>
        <div style={{ minWidth: 0 }}>
          <div className='cin-v'>{v}</div>
          <div className='cin-s'>{tend}{sub}</div>
        </div>
        {serie && <Mini valores={serie} cor={cor} larg={86} alt={30} />}
      </div>
    </div>
  )
  const carregando = <span style={{ color: '#c3ccd4' }}>…</span>
  const ult30 = 'últ. 30 dias'

  return (
    <div className='jimu-widget cin' role='region' aria-label='Indicadores principais'>
      <style>{CSS}</style><EstiloUI />
      {uds.map((u, i) => i < 3 && <DataSourceComponent key={i} useDataSource={u} widgetId={props.id} onDataSourceCreated={(d) => { dss.current[i] = d; recarregar() }} onQueryRequired={recarregar} onDataSourceInfoChange={recarregar} />)}
      {erro
        ? <div style={{ gridColumn: '1/-1' }}><ErroCaixa msg={erro} onTentar={recarregar} /></div>
        : <>
          <Cartao t='Relatórios de produção' ic='documento' cor={T.navy} v={c.rel ? fmt(c.rel.total) : carregando} serie={c.rel?.serie}
            tend={c.rel && <Tendencia atual={c.rel.j.atual} anterior={c.rel.j.anterior} />} sub={c.rel ? `${fmt(c.rel.j.atual)} nos ${ult30}` : ''} />
          <Cartao t='Extensão percorrida' ic='regua' cor={T.accent} v={c.km ? <>{fmt(c.km.total, 1)}<small>km</small></> : carregando} serie={c.km?.serie}
            tend={c.km && <Tendencia atual={c.km.j.atual} anterior={c.km.j.anterior} />} sub={c.km ? `${fmt(c.km.j.atual, 1)} km nos ${ult30}` : ''} />
          <Cartao t='Ligações verificadas' ic='casa' cor={S.osAberta} v={c.lig ? fmt(c.lig.total) : carregando} serie={c.lig?.serie}
            tend={c.lig && <Tendencia atual={c.lig.j.atual} anterior={c.lig.j.anterior} />} sub={c.lig ? `${fmt(c.lig.j.atual)} nos ${ult30}` : ''} />
          <Cartao t='Vazamentos apontados' ic='gota' cor={S.total} v={c.ap ? fmt(c.ap.total) : carregando} serie={c.ap?.serie}
            tend={c.ap && <Tendencia atual={c.ap.j.atual} anterior={c.ap.j.anterior} />} sub={c.ap ? `${fmt(c.ap.j.atual)} nos ${ult30}` : ''} />
          <Cartao t='Confirmados pelo cliente' ic='ok' cor={S.confirmado} serie={c.cf?.serie}
            v={c.cf ? <>{fmt(c.cf.total)}<small>{c.cf.taxa === null ? '' : `${fmt(c.cf.taxa, 1)}%`}</small></> : carregando}
            tend={c.cf && <Tendencia atual={c.cf.tAtual} anterior={c.cf.tAnt} modo='pp' />}
            sub={c.cf ? <span title='Assertividade = confirmados ÷ validados pelo cliente (sim + não)'>assertividade · {fmt(c.cf.validados)} validados</span> : ''} />
          <Cartao t='Não confirmados pelo cliente' ic='fechar' cor={S.naoConfirmado} serie={c.nc?.serie}
            v={c.nc ? <>{fmt(c.nc.total)}<small>{c.nc.pct === null ? '' : `${fmt(c.nc.pct, 1)}%`}</small></> : carregando}
            tend={c.nc && <Tendencia atual={c.nc.j.atual} anterior={c.nc.j.anterior} sobeEhBom={false} />}
            sub={c.nc ? <span title='Validados pelo cliente como NÃO (vaz_confirmado = Não)'>{fmt(c.nc.j.atual)} nos {ult30}</span> : ''} />
        </>}
    </div>
  )
}

export default Widget
