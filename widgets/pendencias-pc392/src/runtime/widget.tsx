import { React, type AllWidgetProps, DataSourceComponent, type DataSource, jimuHistory } from 'jimu-core'
import { T, S, FONTE, fmt, rest } from 'widgets/shared-code/pc392'
import { acharProgramacao, BotaoCriarCampos } from 'widgets/shared-code/configurar'
import { DiagnosticoMapa } from 'widgets/shared-code/diagnostico-mapa'
import { U, Icone, EstiloUI } from 'widgets/shared-code/ui-pc392'

// Início: o que precisa de ação agora. Cada cartão leva à página onde se resolve.
// useDataSources: [0] OCORRÊNCIAS (camada), [1] data view "aguardando OS", [2] data view "aguardando validação", [3] RELATÓRIOS.
// As contagens respeitam o filtro do cabeçalho (as mesmas listas das páginas de destino).
// config.paginas: { abrirOS, validar, programacao }; config.programacaoUrl (opcional): mostra "programadas para hoje".

const CSS = `
.pdc{height:100%;width:100%;overflow:auto;background:#fff;border:1px solid ${T.border};border-radius:${U.raio};box-shadow:${U.sombra};font-family:${FONTE};color:${T.text};padding:14px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px}
.pdc *{box-sizing:border-box}
.pdc-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.pdc-h b{font-size:14px;color:${T.navy}}
.pdc-h small{font-size:11px;color:${T.muted}}
.pdc-c{display:flex;align-items:center;gap:11px;width:100%;border:1px solid ${T.border};border-radius:10px;background:#fff;padding:10px 11px;font:inherit;color:inherit;text-align:left;cursor:pointer;transition:box-shadow .12s,border-color .12s}
.pdc-c:hover{box-shadow:0 4px 14px rgba(16,24,40,.10);border-color:var(--c)}
.pdc-c .ic{width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:var(--cs);color:var(--c);flex:none}
.pdc-c .tx{flex:1;min-width:0}
.pdc-c .t{font-size:13px;font-weight:600;display:flex;align-items:center;gap:8px}
.pdc-c .n{font-size:12px;font-weight:700;color:#fff;background:var(--c);border-radius:999px;padding:1px 9px;font-variant-numeric:tabular-nums}
.pdc-c .s{font-size:11px;color:${T.muted};margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pdc-c .ir{flex:none;display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--c);border:1px solid var(--c);border-radius:8px;padding:4px 10px}
.pdc-c:hover .ir{background:var(--c);color:#fff}
.pdc-c.zero{background:#fbfcfd}
.pdc-c.zero .n{background:${T.border};color:${T.muted}}
.pdc-c.zero .ir{color:${T.muted};border-color:${T.border}}
.pdc-ok{font-size:11px;color:${S.reparado};font-weight:600}
.pdc-aviso{border:1px solid #fcd9a8;background:#fff8ed;border-radius:10px;padding:10px 12px;font-size:12px;line-height:1.45;display:flex;flex-direction:column;gap:8px}
.pdc-aviso b{color:#9a4b05}
.pdc-aj{margin-top:auto;border:1px dashed ${T.border};background:#fbfcfd;color:${T.navy};border-radius:8px;padding:7px 10px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;text-align:left;display:flex;align-items:center;gap:7px}
.pdc-aj:hover{border-color:${T.navy};background:#fff}
.pdc-rod{font-size:11px;color:${T.muted};border-top:1px solid #eef1f4;padding-top:8px;display:flex;align-items:center;gap:6px}
.pdc-rod i{width:8px;height:8px;border-radius:50%;display:inline-block}
@media (max-width:1250px){.pdc{padding:10px;gap:8px}.pdc-c{padding:8px 9px;gap:8px}.pdc-c .ic{width:28px;height:28px;border-radius:8px}.pdc-c .t{font-size:12px;flex-wrap:wrap;gap:3px 6px;line-height:1.25}.pdc-c .ir{padding:3px 7px}}
@media (max-width:1100px) and (min-width:641px){.pdc-c .ic{display:none}}
`

const hojeISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const ha = (ms: number) => {
  const min = Math.round((Date.now() - ms) / 60000)
  if (min < 60) return `há ${Math.max(1, min)} min`
  const h = Math.round(min / 60); if (h < 48) return `há ${h} h`
  return `há ${Math.round(h / 24)} dias`
}

const Widget = (props: AllWidgetProps<any>) => {
  const uds: any[] = (props.useDataSources as any) || []
  const pag = { abrirOS: 'page_18', validar: 'page_8', programacao: 'page_14', monitoramento: '', ...(props.config?.paginas || {}) }
  const [progUrl, setProgUrl] = React.useState(String(props.config?.programacaoUrl || '').replace(/\/+$/, ''))
  const procurouProg = React.useRef(false)
  const procurarProg = (camada: string) => {
    if (progUrl || procurouProg.current || !camada) return
    procurouProg.current = true
    acharProgramacao(camada).then(u => { if (u) setProgUrl(u) })
  }
  const [faltam, setFaltam] = React.useState<string[]>([])
  const [ajustar, setAjustar] = React.useState(false)
  const dss = React.useRef<Array<DataSource | null>>([])
  const [n, setN] = React.useState<{ semOS: number | null, validar: number | null, devolvidos: number | null, hoje: number | null, ultimo: number | null, rede: number | null }>({ semOS: null, validar: null, devolvidos: null, hoje: null, ultimo: null, rede: null })
  const timer = React.useRef<any>(null)

  const contar = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const [oc, vSem, vVal, rel] = dss.current as any[]
      const cnt = async (ds: any, where = '1=1') => { try { const r = await ds?.queryCount?.({ where }); return r ? Number(r.count ?? 0) : null } catch (e) { return null } }
      const campos = Object.keys(oc?.getSchema?.()?.fields || {})
      const temStatus = campos.includes('status_os')
      if (oc) setFaltam(['num_os', 'status_os'].filter(x => !campos.includes(x)))
      // vazamentos de REDE ainda não reparados (tipo = Local_vaz cujo nome contém "rede")
      const defs = oc?.getLayerDefinition?.()?.fields || []
      const cods = (campo: string, re: RegExp) => { const f = defs.find((x: any) => x.name === campo); return (f?.domain?.codedValues || []).filter((cv: any) => re.test(String(cv.name)) || re.test(String(cv.code))).map((cv: any) => `'${String(cv.code).replace(/'/g, "''")}'`) }
      const redes = cods('Local_vaz', /rede/i); const sims = [...new Set(["'sim'", "'Sim'", "'SIM'", ...cods('vaz_repaarado', /^sim$/i)])]
      const whereRede = campos.includes('Local_vaz')
        ? `(${redes.length ? `Local_vaz IN (${redes.join(',')})` : "UPPER(Local_vaz) LIKE '%REDE%'"}) AND (vaz_repaarado IS NULL OR vaz_repaarado NOT IN (${sims.join(',')}))`
        : ''
      const [semOS, validar, devolvidos, rede] = await Promise.all([cnt(vSem), cnt(vVal), temStatus ? cnt(oc, "status_os = 'devolvida'") : Promise.resolve(null), whereRede ? cnt(oc, whereRede) : Promise.resolve(null)])
      let ultimo: number | null = null
      try {
        const u = String(rel?.url || '').replace(/\/+$/, '')
        if (u) { const r = await rest(`${u}/query`, { where: '1=1', outFields: 'data_relatorio', orderByFields: 'data_relatorio DESC', resultRecordCount: 1, returnGeometry: 'false' }); ultimo = r.features?.[0]?.attributes?.data_relatorio ?? null }
      } catch (e) { ultimo = null }
      let hoje: number | null = null
      if (progUrl) {
        try {
          const d = hojeISO()
          const r = await rest(`${progUrl}/query`, { where: `data_prog >= timestamp '${d} 00:00:00' AND data_prog < timestamp '${d} 23:59:59' AND (status_prog IS NULL OR status_prog <> 'cancelada')`, returnCountOnly: 'true' })
          hoje = r.count ?? null
        } catch (e) { hoje = NaN } // consulta falhou: mostra '—' em vez de ficar carregando
      }
      setN({ semOS, validar, devolvidos, hoje, ultimo, rede })
    }, 400)
  }, [progUrl])
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const Cartao = ({ v, cor, titulo, sub, page, ic }: { v: number | null, cor: string, titulo: string, sub: string, page: string, ic: string }) => (
    <button type='button' className={`pdc-c ${v === 0 ? 'zero' : ''}`} style={{ '--c': v === 0 ? U.ok : cor, '--cs': `${v === 0 ? U.ok : cor}1a` } as any} onClick={() => jimuHistory.changePage(page)}>
      <span className='ic'><Icone n={v === 0 ? 'ok' : ic} s={19} /></span>
      <span className='tx'><div className='t'>{titulo}<span className='n'>{v === null ? '…' : (v === undefined || isNaN(v)) ? '—' : fmt(v)}</span></div><div className='s'>{v === 0 ? <span className='pdc-ok'>Nada pendente</span> : sub}</div></span>
      <span className='ir'>Ir<Icone n='seta' s={12} /></span>
    </button>
  )
  const recente = n.ultimo !== null && Date.now() - n.ultimo < 36 * 3600000

  return (
    <div className='jimu-widget pdc'>
      <style>{CSS}</style><EstiloUI />
      {uds.map((u, i) => (
        <DataSourceComponent key={u.dataSourceId} useDataSource={u} widgetId={props.id}
          onDataSourceCreated={(d: any) => { dss.current[i] = d; if (i === 0) procurarProg(String(d.url || '')); contar() }}
          onDataSourceInfoChange={contar} onQueryRequired={contar} />
      ))}
      <div className='pdc-h'><b>O que precisa de ação</b><small>no filtro atual</small></div>
      {faltam.length > 0 && dss.current[0] && (
        <div className='pdc-aviso'>
          <span><b>Abrir OS e Validar estão sem dados:</b> a camada OCORRÊNCIAS ainda não tem os campos do fluxo de OS ({faltam.join(', ')}…).</span>
          <BotaoCriarCampos layerUrl={String((dss.current[0] as any).url || '')} />
        </div>
      )}
      {!faltam.length && <Cartao v={n.semOS} cor={S.semOS} titulo='Aguardando OS' sub='vazamentos sem OS ou devolvidos · Fluxo de OS' page={pag.abrirOS} ic='documento' />}
      {!faltam.length && <Cartao v={n.validar} cor={S.osAberta} titulo='Aguardando validação' sub='OS aberta, sem confirmação/reparo · Fluxo de OS' page={pag.validar} ic='relogio' />}
      {n.rede !== null && pag.monitoramento && <Cartao v={n.rede} cor={S.devolvido} titulo='Rede em alerta' sub='vazamentos de rede ainda não reparados · Visão Executiva' page={pag.monitoramento} ic='alerta' />}
      {n.devolvidos !== null && <Cartao v={n.devolvidos} cor={S.devolvido} titulo='Devolvidos para nova OS' sub='precisam de uma nova OS · Fluxo de OS' page={pag.abrirOS} ic='voltar' />}
      {progUrl && <Cartao v={n.hoje} cor={T.navy} titulo='Programadas para hoje' sub='equipes em campo hoje · Programação' page={pag.programacao} ic='calendario' />}
      <button type='button' className='pdc-aj' onClick={() => setAjustar(true)} title='Lista as camadas do mapa, aponta duplicadas, traz redes/DN do Mapa de Despachante e deixa o mapa mais leve'><Icone n='camadas' s={14} />Ajustar camadas do mapa</button>
      {ajustar && <DiagnosticoMapa webmap={props.config?.webmapItemId || '699d64937a184cf89462f290d1a8e6c7'} onFechar={mudou => { setAjustar(false); if (mudou) window.location.reload() }} />}
      <div className='pdc-rod'>
        <i style={{ background: n.ultimo === null ? T.border : recente ? '#16a34a' : '#d97706' }} />
        {n.ultimo === null ? 'Verificando último relatório…' : <>Último relatório recebido {ha(n.ultimo)}</>}
      </div>
    </div>
  )
}

export default Widget
