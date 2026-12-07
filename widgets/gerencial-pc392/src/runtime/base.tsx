/** @jsx jsx */
// Base única de vazamentos: a mesma tabela agrupada por relatório, por rua ou sem agrupamento (um vazamento por linha).
// Linha de grupo = resumo (clique abre os vazamentos e mostra no mapa); linha de vazamento = EF.VAZ (clique = foco no mapa).
import { React, jsx } from 'jimu-core'
import { fmt, T, dataBR } from 'widgets/shared-code/pc392'
import { COR_SIT, ROT_SIT, corTipo } from 'widgets/shared-code/mapa-pc392'
import { ORDEM_SIT, type Resumo, type Sit, type VazLinha, type RelatorioLinha, type RuaLinha } from './calc'

export type Agrupar = 'rel' | 'rua' | 'vaz'
type Ordem = 'data' | 'vaz' | 'nome'

interface Grupo {
  k: string
  rel?: RelatorioLinha
  rua?: RuaLinha
  vaz: VazLinha[] // vazamentos do grupo que passam nos filtros
  total: number // vazamentos do grupo (sem filtros de situação/tipo)
}

const norm = (x: string) => (x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
const POR_PAG = 15

export const CSS_BASE = `
.gpc-ag{display:inline-flex;border:1px solid #d6dde4;border-radius:8px;overflow:hidden}
.gpc-ag button{border:0;background:#fff;padding:6px 12px;font:inherit;font-size:12px;cursor:pointer;color:${T.navy}}
.gpc-ag button+button{border-left:1px solid #d6dde4}
.gpc-ag button.on{background:${T.navy};color:#fff;font-weight:600}
.gpc-rl tr.g td{background:#f4f7f9;font-weight:600;border-top:1px solid #dfe5ea}
.gpc-rl tr.g:hover td{background:#e9eff4}
.gpc-rl tr.g .seta{display:inline-block;width:14px;color:${T.muted};transition:transform .15s}
.gpc-rl tr.g.aberto .seta{transform:rotate(90deg)}
.gpc-rl tr.f td.e:first-child{padding-left:30px}
.gpc-rl .tp{display:inline-flex;gap:8px;flex-wrap:nowrap;font-weight:500;color:${T.muted};font-size:11px;white-space:nowrap}
.gpc-rl .tp i,.gpc-rl .dt{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;vertical-align:baseline}
.gpc-rl .st{border-radius:999px;padding:1px 8px;font-weight:600;white-space:nowrap;font-size:11px}
.gpc-rl .ok{color:#2e7d32;font-weight:700}
.gpc-lnk{border:0;background:none;color:${T.navy};text-decoration:underline;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.gpc-rl small.sub{display:block;color:${T.muted};font-weight:400;font-size:11px}
`

export function BaseVazamentos ({ r, agrupar, onAgrupar, selRel, selRua, selVaz, onRel, onRua, onVaz }: {
  r: Resumo, agrupar: Agrupar, onAgrupar: (a: Agrupar) => void
  selRel: number | null, selRua: string | null, selVaz: number | null
  onRel: (x: RelatorioLinha) => void, onRua: (x: RuaLinha) => void, onVaz: (x: VazLinha) => void
}) {
  const [q, setQ] = React.useState('')
  const [ordem, setOrdem] = React.useState<Ordem>('data')
  const [sit, setSit] = React.useState<Sit | ''>('')
  const [tipo, setTipo] = React.useState('')
  const [soVaz, setSoVaz] = React.useState(false)
  const [abertos, setAbertos] = React.useState<Set<string>>(new Set())
  const [pag, setPag] = React.useState(0)
  const rot = ROT_SIT(r.temOS)
  const tipos = r.tipos

  // ---- filtros sobre a base (vazamentos) ----
  const qq = q.trim()
  const pedeVaz = /^ef\.?\s*vaz/i.test(qq) // "EF.VAZ 5" = vazamento; "Nº 5" ou "5" no modo relatório = relatório
  const t = norm(qq.replace(/^(ef\.?\s*vaz\.?|n[ºo°.]*|rel\.?)\s*/i, ''))
  const num = /^\d+$/.test(t)
  const casaVaz = (x: VazLinha) => !t || (num ? (agrupar === 'rel' && !pedeVaz ? false : String(x.id) === t || x.os === t) : norm(`${x.rua} ${x.numero} ${x.setor} ${x.planta} ${x.tecnico} ${x.tipo} ${dataBR(x.data)} ${x.os}`).includes(t))
  const passa = (x: VazLinha) => (!sit || x.sit === sit) && (!tipo || x.tipo === tipo)
  const filtrando = !!(sit || tipo)

  const grupos: Grupo[] = React.useMemo(() => {
    if (agrupar === 'vaz') return []
    const porChave = new Map<string, VazLinha[]>()
    r.porVaz.forEach(v => {
      const k = agrupar === 'rel' ? (v.relatorio === null ? '' : String(v.relatorio)) : v.chaveRua
      if (!porChave.has(k)) porChave.set(k, []); porChave.get(k).push(v)
    })
    const base: Grupo[] = agrupar === 'rel'
      ? r.porRelatorio.map(rel => { const vs = porChave.get(String(rel.id)) || []; return { k: String(rel.id), rel, vaz: vs, total: vs.length } })
      : r.porRua.map(rua => { const vs = porChave.get(rua.chave) || []; return { k: rua.chave || '—', rua, vaz: vs, total: vs.length } })
    return base
  }, [r, agrupar])

  const lista = React.useMemo(() => {
    if (agrupar === 'vaz') {
      const l = r.porVaz.filter(x => passa(x) && casaVaz(x))
      if (ordem === 'nome') l.sort((a, b) => a.rua.localeCompare(b.rua, 'pt-BR') || (Number(a.numero) || 0) - (Number(b.numero) || 0))
      else if (ordem === 'vaz') l.sort((a, b) => b.id - a.id)
      return l
    }
    const casaGrupo = (g: Grupo) => {
      if (!t) return true
      if (g.rel) return num ? !pedeVaz && String(g.rel.id) === t : norm(`${g.rel.planta} ${g.rel.tecnico} ${g.rel.setor} ${dataBR(g.rel.data)}`).includes(t)
      return !num && norm(`${g.rua.nome} ${g.rua.setor}`).includes(t)
    }
    const l = grupos.map(g => {
      const gCasa = casaGrupo(g)
      const vs = g.vaz.filter(v => passa(v) && (gCasa || casaVaz(v)))
      return { ...g, vaz: vs, gCasa }
    }).filter(g => (g.gCasa || g.vaz.length) && (!(soVaz || filtrando) || g.vaz.length))
    const dataG = (g: Grupo) => g.rel ? (g.rel.data || 0) : (g.rua.ultimo || 0)
    if (ordem === 'vaz') l.sort((a, b) => b.vaz.length - a.vaz.length || dataG(b) - dataG(a))
    else if (ordem === 'nome') l.sort((a, b) => a.rel ? b.rel.id - a.rel.id : a.rua.nome.localeCompare(b.rua.nome, 'pt-BR'))
    else l.sort((a, b) => dataG(b) - dataG(a) || (a.rel ? b.rel.id - a.rel.id : 0))
    return l
  }, [r, grupos, agrupar, t, ordem, sit, tipo, soVaz]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => { setPag(0) }, [q, ordem, sit, tipo, soVaz, agrupar, r])
  React.useEffect(() => { setAbertos(new Set()) }, [agrupar])
  React.useEffect(() => { setOrdem(o => (agrupar === 'vaz' && o === 'vaz') ? 'data' : o) }, [agrupar])

  // ---- resumo (sempre sobre os vazamentos que passam nos filtros) ----
  const vazF: VazLinha[] = agrupar === 'vaz' ? (lista as VazLinha[]) : (lista as Array<Grupo & { gCasa: boolean }>).flatMap(g => g.vaz)
  const relsF: RelatorioLinha[] = agrupar === 'rel' ? (lista as Grupo[]).map(g => g.rel) : []
  const nRel = agrupar === 'rel' ? relsF.length : new Set(vazF.map(v => v.relatorio).filter(x => x !== null)).size
  const nRua = new Set(vazF.map(v => v.chaveRua).filter(Boolean)).size
  const km = agrupar === 'rel' ? relsF.reduce((s, x) => s + x.km, 0) : null
  const conta = (f: (v: VazLinha) => boolean) => vazF.filter(f).length

  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAG))
  const p = Math.min(pag, paginas - 1)
  const vis = lista.slice(p * POR_PAG, (p + 1) * POR_PAG)
  const z = <span className='z'>–</span>
  const n = (v: number, d = 0) => v ? fmt(v, d) : z
  const resumoTipos = (vs: VazLinha[]) => {
    const m = new Map<string, number>(); vs.forEach(v => m.set(v.tipo, (m.get(v.tipo) || 0) + 1))
    return <span className='tp'>{[...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tp, c]) => <span key={tp}><i style={{ background: corTipo(tp) }} />{tp} {c}</span>)}{m.size > 3 ? <span>+{m.size - 3}</span> : null}</span>
  }
  const alternar = (k: string) => setAbertos(a => { const b = new Set(a); if (b.has(k)) b.delete(k); else b.add(k); return b })
  const COLS = 14 + (r.temOS ? 1 : 0)

  const linhaVaz = (x: VazLinha, filho: boolean) => (
    <tr key={`v${x.id}`} className={`${filho ? 'f' : ''} ${selVaz === x.id ? 'sel' : ''}`} title={`Ver no mapa o EF.VAZ.${x.id}`} onClick={() => onVaz(x)}>
      <td className='e'><span className='gpc-nr'>EF.VAZ.{x.id}</span>{agrupar !== 'rel' && x.relatorio ? <small className='sub'>relatório Nº {x.relatorio}</small> : null}</td>
      <td className='e'>{x.data ? dataBR(x.data) : z}</td>
      <td className='e' title={x.tecnico}>{x.tecnico || z}</td>
      <td className='e'>{x.planta || z}</td>
      <td className='e'>{x.setor || z}</td>
      <td className='e' title={`${x.rua}${x.numero ? `, ${x.numero}` : ''}`}>{x.rua ? `${x.rua}${x.numero ? `, ${x.numero}` : ''}` : z}</td>
      <td className='e'><i className='dt' style={{ background: corTipo(x.tipo) }} />{x.tipo}</td>
      <td className='e'><span className='st' style={{ background: `${COR_SIT[x.sit]}22`, color: COR_SIT[x.sit] }}>{rot[x.sit]}</span></td>
      {r.temOS && <td className='e'>{x.os || z}</td>}
      <td>{z}</td><td>{z}</td><td className='v'>1</td>
      <td>{x.confirmado ? <span className='ok'>✓</span> : z}</td><td>{x.reparado ? <span className='ok'>✓</span> : z}</td>
    </tr>
  )

  return (
    <React.Fragment>
      <div className='gpc-rl-res'>
        <div>Relatórios<b>{fmt(nRel)}</b></div>
        <div>Ruas<b>{fmt(nRua)}</b></div>
        <div>Vazamentos<b>{fmt(vazF.length)}</b></div>
        <div>Confirmados<b>{fmt(conta(v => v.confirmado))}</b></div>
        <div>Reparados<b>{fmt(conta(v => v.reparado))}</b></div>
        {km !== null && <div>Km percorridos<b>{fmt(km, 1)}</b></div>}
        {km !== null && <div>Vazamentos por km<b>{km ? fmt(vazF.length / km, 2) : '–'}</b></div>}
      </div>
      <div className='gpc-rl-bar'>
        <span className='gpc-ag' role='group' aria-label='Agrupar por'>
          {([['rel', 'Por relatório'], ['rua', 'Por rua'], ['vaz', 'Por vazamento']] as Array<[Agrupar, string]>).map(([k, tx]) =>
            <button key={k} type='button' className={agrupar === k ? 'on' : ''} onClick={() => onAgrupar(k)}>{tx}</button>)}
        </span>
        <input className='gpc-busca' type='search' placeholder='Buscar por nº do relatório, EF.VAZ, rua, planta, técnico, setor, OS ou data…' value={q} onChange={e => setQ(e.target.value)} aria-label='Buscar' />
        <select value={sit} onChange={e => setSit(e.target.value as Sit | '')} aria-label='Situação'>
          <option value=''>Todas as situações</option>{ORDEM_SIT.map(s => <option key={s} value={s}>{rot[s]}</option>)}
        </select>
        <select value={tipo} onChange={e => setTipo(e.target.value)} aria-label='Tipo'>
          <option value=''>Todos os tipos</option>{tipos.map(tp => <option key={tp} value={tp}>{tp}</option>)}
        </select>
        <select value={ordem} onChange={e => setOrdem(e.target.value as Ordem)} aria-label='Ordenar'>
          <option value='data'>Mais recentes</option>
          {agrupar !== 'vaz' && <option value='vaz'>Mais vazamentos</option>}
          <option value='nome'>{agrupar === 'rel' ? 'Nº do relatório' : agrupar === 'rua' ? 'Nome da rua' : 'Rua'}</option>
        </select>
        {agrupar === 'rel' && <label><input type='checkbox' checked={soVaz} onChange={e => setSoVaz(e.target.checked)} />só com vazamento</label>}
        {agrupar !== 'vaz' && <button type='button' className='gpc-lnk' onClick={() => setAbertos(a => a.size ? new Set() : new Set(vis.map(g => (g as Grupo).k)))}>{abertos.size ? 'Recolher todos' : 'Abrir todos da página'}</button>}
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className='gpc-rl'>
          <thead><tr>
            <th className='e'>{agrupar === 'rel' ? 'Nº relatório / EF.VAZ' : agrupar === 'rua' ? 'Rua / EF.VAZ' : 'EF.VAZ'}</th>
            <th className='e'>Data</th><th className='e'>Técnico</th><th className='e'>Planta</th><th className='e'>Setor</th><th className='e'>Endereço</th>
            <th className='e'>Tipo</th><th className='e'>Situação</th>{r.temOS && <th className='e'>OS</th>}
            <th>Km</th><th>Ligações</th><th>Vazamentos</th><th>Confirm.</th><th>Reparados</th>
          </tr></thead>
          <tbody>
            {agrupar === 'vaz' && (vis as VazLinha[]).map(x => linhaVaz(x, false))}
            {agrupar !== 'vaz' && (vis as Grupo[]).map(g => {
              const aberto = abertos.has(g.k)
              const conf = g.vaz.filter(v => v.confirmado).length; const rep = g.vaz.filter(v => v.reparado).length
              const clicar = () => { if (g.vaz.length) alternar(g.k); if (g.rel) onRel(g.rel); else onRua(g.rua) }
              const sel = g.rel ? selRel === g.rel.id : selRua === g.rua.nome
              return (
                <React.Fragment key={g.k}>
                  <tr className={`g ${aberto ? 'aberto' : ''} ${sel ? 'sel' : ''}`} onClick={clicar}
                    title={g.vaz.length ? `${aberto ? 'Fechar' : 'Abrir'} os ${g.vaz.length} vazamentos e ver no mapa` : 'Sem vazamento apontado'}>
                    {g.rel
                      ? <React.Fragment>
                          <td className='e'><span className='seta'>{g.vaz.length ? '›' : ''}</span><span className='gpc-nr'>Nº {g.rel.id}</span></td>
                          <td className='e'>{dataBR(g.rel.data)}{g.rel.turno && g.rel.turno.toLowerCase() !== 'diurno' ? <small style={{ color: T.muted }}> · {g.rel.turno}</small> : null}</td>
                          <td className='e' title={g.rel.tecnico}>{g.rel.tecnico || z}</td>
                          <td className='e'>{g.rel.planta || z}</td>
                          <td className='e'>{g.rel.setor || z}</td>
                          <td className='e'>{g.vaz.length ? <span className='tp'>{fmt(new Set(g.vaz.map(v => v.chaveRua).filter(Boolean)).size)} rua(s)</span> : z}</td>
                        </React.Fragment>
                      : <React.Fragment>
                          <td className='e' title={g.rua.nome}><span className='seta'>{g.vaz.length ? '›' : ''}</span>{g.rua.nome}</td>
                          <td className='e'>{g.rua.ultimo ? dataBR(g.rua.ultimo) : z}<small className='sub'>último apontamento</small></td>
                          <td className='e'><span className='tp'>{fmt(new Set(g.vaz.map(v => v.tecnico).filter(Boolean)).size)} técnico(s)</span></td>
                          <td className='e'><span className='tp'>{fmt(g.rua.plantas)} planta(s)</span></td>
                          <td className='e'>{g.rua.setor || z}</td>
                          <td className='e'><span className='tp'>{fmt(g.rua.relatorios)} relatório(s)</span></td>
                        </React.Fragment>}
                    <td className='e'>{g.vaz.length ? resumoTipos(g.vaz) : z}</td>
                    <td className='e'>{z}</td>
                    {r.temOS && <td className='e'>{z}</td>}
                    <td>{g.rel ? n(g.rel.km, 2) : z}</td><td>{g.rel ? n(g.rel.ligacoes) : z}</td>
                    <td className='v'>{n(g.vaz.length)}{filtrando && g.total !== g.vaz.length ? <small className='sub'>de {fmt(g.total)}</small> : null}</td>
                    <td>{n(conf)}</td><td>{n(rep)}</td>
                  </tr>
                  {aberto && g.vaz.map(v => linhaVaz(v, true))}
                </React.Fragment>
              )
            })}
            {!vis.length && <tr><td colSpan={COLS} className='e' style={{ textAlign: 'center', color: T.muted, padding: 16 }}>Nada encontrado.</td></tr>}
          </tbody>
          {lista.length > 0 && (
            <tfoot><tr>
              <td className='e' colSpan={8 + (r.temOS ? 1 : 0)}>Total ({fmt(lista.length)} {agrupar === 'rel' ? 'relatórios' : agrupar === 'rua' ? 'ruas' : 'vazamentos'})</td>
              <td>{km !== null ? fmt(km, 2) : z}</td><td>{agrupar === 'rel' ? fmt(relsF.reduce((s, x) => s + x.ligacoes, 0)) : z}</td>
              <td>{fmt(vazF.length)}</td><td>{fmt(conta(v => v.confirmado))}</td><td>{fmt(conta(v => v.reparado))}</td>
            </tr></tfoot>
          )}
        </table>
      </div>
      <div className='gpc-pag'>
        <span>{lista.length ? `Mostrando ${fmt(p * POR_PAG + 1)}–${fmt(Math.min(lista.length, (p + 1) * POR_PAG))} de ${fmt(lista.length)} ${agrupar === 'rel' ? 'relatórios' : agrupar === 'rua' ? 'ruas' : 'vazamentos'}` : ''}</span>
        {paginas > 1 && <div>
          <button type='button' disabled={p === 0} onClick={() => setPag(0)}>«</button>
          <button type='button' disabled={p === 0} onClick={() => setPag(p - 1)}>‹ Anterior</button>
          <span style={{ alignSelf: 'center' }}>Página {p + 1} de {paginas}</span>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(p + 1)}>Próxima ›</button>
          <button type='button' disabled={p >= paginas - 1} onClick={() => setPag(paginas - 1)}>»</button>
        </div>}
      </div>
    </React.Fragment>
  )
}
