// Cálculos da visão gerencial (tudo no navegador, a partir das linhas já filtradas pelo filtro do cabeçalho)

export type Linha = { [campo: string]: any }
export type Dominios = { [campo: string]: { [code: string]: string } }

export interface Fonte { linhas: Linha[], campos: string[], dominios: Dominios }

export interface Mes { mes: string, rotulo: string, apontados: number, confirmados: number, naoConfirmados: number, reparados: number, comOS: number, km: number, relatorios: number, dias: number, porTipo: { [tipo: string]: number } }

/** Detalhe por setor (subsetor de abastecimento) */
export interface Setor { nome: string, apontados: number, confirmados: number, naoConfirmados: number, reparados: number, aguardando: number, porSit: { [k in Sit]?: number }, porTipo: Array<{ nome: string, valor: number }>, ruas: number, plantas: number, ultimo: number | null }

/** Indicadores de um mês (mesmas fórmulas dos cards do topo) */
export function kpisDoMes (m: Mes) {
  return {
    taxaConf: (m.confirmados + m.naoConfirmados) ? m.confirmados / (m.confirmados + m.naoConfirmados) : null,
    vazKm: m.km ? m.apontados / m.km : null,
    relDia: m.dias ? m.relatorios / m.dias : null,
    taxaRep: m.confirmados ? m.reparados / m.confirmados : null
  }
}

/** Situação de cada vazamento (mesma regra do mapa e das etiquetas). Sem os campos de OS, "Sem OS" vira "Em análise". */
export type Sit = 'devolvido' | 'reparado' | 'confirmado' | 'naoConfirmado' | 'osAberta' | 'semOS'
export const ORDEM_SIT: Sit[] = ['semOS', 'osAberta', 'confirmado', 'naoConfirmado', 'devolvido']
export interface VazRua { id: number, data: any, numero: string, tipo: string, sit: Sit, os: string }
export interface Rua { nome: string, brutos: string[], total: number, porSit: { [k in Sit]?: number }, vazamentos: VazRua[] }

/** Uma rua (endereco_vaz, sem diferenciar acento/maiúscula) com os vazamentos apontados nela */
export interface RuaLinha { chave: string, nome: string, setor: string, ultimo: number | null, relatorios: number, plantas: number, plantasNomes: string[], vazamentos: number, confirmados: number, reparados: number, porTipo: { [tipo: string]: number }, km: number, ligacoes: number, trechos: number[] }

/** Um vazamento (OCORRÊNCIAS) com o relatório em que foi apontado */
export interface VazLinha { id: number, data: number | null, rua: string, chaveRua: string, numero: string, setor: string, planta: string, tipo: string, sit: Sit, relatorio: number | null, tecnico: string, tecnicos: string[], os: string, confirmado: boolean, reparado: boolean }
/** chave de agrupamento de rua: sem acento, maiúsculas, espaços simples ('' = rua não informada) */
export const chaveRua = (v: any) => vazio(v) ? '' : String(v).trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()

/** nome da rua sem numeração nem complemento ("Rua X 56, Lote 20" → "RUA X"; hífen e ponto viram espaço) */
export function baseRua (v: any): string {
  const t = chaveRua(v).split(',')[0].replace(/[-.]/g, ' ').replace(/'/g, '').split(' ').filter(Boolean)
  while (t.length > 2 && /\d/.test(t[t.length - 1])) t.pop()
  return t.length >= 2 ? t.join(' ') : chaveRua(v)
}
/** semelhança entre dois nomes (Dice dos pares de letras, 0 a 1) */
export function parecido (a: string, b: string): number {
  const pares = (x: string) => { const y = x.replace(/ /g, ''); const m = new Map<string, number>(); for (let i = 0; i < y.length - 1; i++) { const p = y.slice(i, i + 2); m.set(p, (m.get(p) || 0) + 1) } return m }
  const A = pares(a); const B = pares(b); let na = 0; let nb = 0; let comum = 0
  A.forEach(v => { na += v }); B.forEach(v => { nb += v })
  A.forEach((v, p) => { comum += Math.min(v, B.get(p) || 0) })
  return na && nb ? 2 * comum / (na + nb) : 0
}

/** Um relatório de campo (camada RELATÓRIOS) com os vazamentos apontados nele (OCORRÊNCIAS.parentglobalid = globalid) */
export interface RelatorioLinha {
  id: number // objectid = número do relatório
  globalid: string
  data: number | null
  planta: string
  tecnico: string
  equipe: string
  tecnicos: string[] // equipe completa do relatório: técnico líder + equipe 1 + equipe 2, sem repetir
  turno: string
  setor: string
  km: number
  ligacoes: number
  vazamentos: number
  confirmados: number
  reparados: number
  porTipo: { [tipo: string]: number }
}

export interface Resumo {
  temOS: boolean
  porSit: { [k in Sit]?: number }
  ruas: Rua[]
  apontados: number
  validados: number
  confirmados: number
  reparados: number
  comOS: number | null // null = campo num_os ainda não existe
  devolvidos: number | null
  km: number
  relatorios: number
  diasTrabalhados: number
  ligacoes: number
  mensal: Mes[]
  porTipo: Array<{ nome: string, valor: number }> // Local_vaz (Rede, Ramal, Registro…)
  porUvv: Array<{ nome: string, valor: number }> // tipo_vaz (UVV/VV) — só no Excel
  plantas: Rua[]
  tipos: string[] // tipos presentes, do mais ao menos frequente
  tipoPorPlanta: Array<{ planta: string, total: number, porTipo: { [tipo: string]: number } }> // plantas com mais vazamentos × tipo
  porRelatorio: RelatorioLinha[] // um por relatório do filtro, do mais recente ao mais antigo
  porVaz: VazLinha[] // um por vazamento, do mais recente ao mais antigo
  kmTrecho: number[] // km de cada trecho da camada de ruas percorridas (índice = RuaLinha.trechos)
  porRua: RuaLinha[] // uma por rua (endereco_vaz), da com mais vazamentos para a com menos
  temVinculo: boolean // OCORRÊNCIAS tem parentglobalid e RELATÓRIOS tem globalid
  porRegional: Array<{ nome: string, valor: number }>
  setores: Setor[]
  campoRegional: string
  tecnicos: Array<{ nome: string, km: number, relatorios: number, ligacoes: number }>
}

const diaBR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
const dia = (ms: any): string | null => (ms === null || ms === undefined || ms === '') ? null : diaBR.format(new Date(Number(ms)))
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const vazio = (v: any) => v === null || v === undefined || String(v).trim() === ''
const nomeDe = (f: Fonte, campo: string, v: any): string => {
  if (vazio(v)) return 'Não informado'
  const d = f.dominios[campo]
  return String((d && d[String(v)]) ?? v).trim()
}
const ehSim = (f: Fonte, campo: string, v: any) => !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(f, campo, v).toLowerCase() === 'sim')

function agrupar (f: Fonte, campo: string, top = 8): Array<{ nome: string, valor: number }> {
  const m = new Map<string, number>()
  f.linhas.forEach(l => { const n = nomeDe(f, campo, l[campo]); m.set(n, (m.get(n) || 0) + 1) })
  const lista = [...m.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
  if (lista.length <= top) return lista
  const resto = lista.slice(top - 1).reduce((s, x) => s + x.valor, 0)
  return [...lista.slice(0, top - 1), { nome: 'Outros', valor: resto }]
}

/** Tipo do vazamento = onde foi apontado (Local_vaz: Rede, Ramal, Registro…). UVV/VV (tipo_vaz) é outra classificação. */
export const tipoDe = (oc: Fonte, l: Linha) => nomeDe(oc, 'Local_vaz', l.Local_vaz)

export function situacaoDe (oc: Fonte, l: Linha): Sit {
  if (String(l.status_os || '').toLowerCase() === 'devolvida') return 'devolvido'
  if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) return 'confirmado' // reparado também conta como confirmado
  if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) return 'confirmado'
  if (!vazio(l.vaz_confirmado)) return 'naoConfirmado'
  if (!vazio(l.num_os)) return 'osAberta'
  return 'semOS'
}

/** Agrupa os vazamentos por um campo de local (endereco_vaz = ruas, planta_v = plantas), sem diferenciar acento/maiúscula. */
function agruparLocal (oc: Fonte, campo: string, semNome: string): Rua[] {
  const ruas = new Map<string, Rua & { _b: Set<string> }>()
  if (!oc.campos.includes(campo)) return []
  oc.linhas.forEach(l => {
    const bruto = vazio(l[campo]) ? '' : String(l[campo])
    const nome = bruto ? bruto.trim().replace(/\s+/g, ' ') : semNome
    const chave = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    if (!ruas.has(chave)) ruas.set(chave, { nome, brutos: [], total: 0, porSit: {}, vazamentos: [], _b: new Set() })
    const r = ruas.get(chave)
    const sit = situacaoDe(oc, l)
    r.total++; r.porSit[sit] = (r.porSit[sit] || 0) + 1; r._b.add(bruto)
    r.vazamentos.push({ id: l.objectid, data: l.data_rel_v, numero: vazio(l.Num_imovel_vaz) ? '' : String(l.Num_imovel_vaz), tipo: tipoDe(oc, l), sit, os: vazio(l.num_os) ? '' : String(l.num_os) })
  })
  return [...ruas.values()].map(({ _b, ...r }) => ({ ...r, brutos: [..._b], vazamentos: r.vazamentos.sort((a, b) => Number(b.data || 0) - Number(a.data || 0)) }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome))
}

export function calcular (oc: Fonte, rel: Fonte, ext: Fonte): Resumo {
  const tem = (f: Fonte, c: string) => f.campos.includes(c)
  const porSit: { [k in Sit]?: number } = {}
  oc.linhas.forEach(l => { const s = situacaoDe(oc, l); porSit[s] = (porSit[s] || 0) + 1 })

  const apontados = oc.linhas.length
  const validados = oc.linhas.filter(l => !vazio(l.vaz_confirmado)).length
  const confirmados = oc.linhas.filter(l => ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)).length
  const reparados = oc.linhas.filter(l => ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)).length
  const comOS = tem(oc, 'num_os') ? oc.linhas.filter(l => !vazio(l.num_os)).length : null
  const devolvidos = tem(oc, 'status_os') ? oc.linhas.filter(l => String(l.status_os || '').toLowerCase() === 'devolvida').length : null

  const km = ext.linhas.reduce((s, l) => s + (Number(l.km_percorrido) || 0), 0)
  const relatorios = rel.linhas.length
  const dias = new Set(rel.linhas.map(l => dia(l.data_relatorio)).filter(Boolean))
  const ligacoes = rel.linhas.reduce((s, l) => s + (Number(l.ligacao_total) || 0), 0)

  // últimos 12 meses com dados
  const mapa = new Map<string, { apontados: number, confirmados: number, naoConfirmados: number, reparados: number, comOS: number, km: number, relatorios: number, diasSet: Set<string>, porTipo: { [t: string]: number } }>()
  const pega = (mes: string) => { if (!mapa.has(mes)) mapa.set(mes, { apontados: 0, confirmados: 0, naoConfirmados: 0, reparados: 0, comOS: 0, km: 0, relatorios: 0, diasSet: new Set(), porTipo: {} }); return mapa.get(mes) }
  oc.linhas.forEach(l => {
    const d = dia(l.data_rel_v); if (!d) return
    const m = pega(d.slice(0, 7)); m.apontados++
    if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) m.confirmados++
    else if (!vazio(l.vaz_confirmado)) m.naoConfirmados++
    if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) m.reparados++
    if (!vazio(l.num_os)) m.comOS++
    const t = tipoDe(oc, l); m.porTipo[t] = (m.porTipo[t] || 0) + 1
  })
  ext.linhas.forEach(l => { const d = dia(l.data_rel_r); if (d) pega(d.slice(0, 7)).km += Number(l.km_percorrido) || 0 })
  rel.linhas.forEach(l => { const d = dia(l.data_relatorio); if (!d) return; const m = pega(d.slice(0, 7)); m.relatorios++; m.diasSet.add(d) })
  const mensal: Mes[] = [...mapa.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).slice(-12)
    .map(([mes, v]) => ({
      mes, rotulo: `${MESES[Number(mes.slice(5, 7)) - 1]}/${mes.slice(2, 4)}`,
      apontados: v.apontados, confirmados: v.confirmados, naoConfirmados: v.naoConfirmados, reparados: v.reparados, comOS: v.comOS, km: v.km, relatorios: v.relatorios, dias: v.diasSet.size, porTipo: v.porTipo
    }))

  // setor = subsetor de abastecimento (Santana, Freguesia do Ó, Pirituba…)
  const campoRegional = tem(oc, 'subsetor_abastecimento_v') ? 'subsetor_abastecimento_v' : (tem(oc, 'regional') ? 'regional' : '')

  // detalhe por setor: situação, assertividade, tipos, ruas/plantas atingidas
  const setores: Setor[] = []
  if (campoRegional) {
    const g = new Map<string, Linha[]>()
    oc.linhas.forEach(l => { const n = nomeDe(oc, campoRegional, l[campoRegional]); if (!g.has(n)) g.set(n, []); g.get(n).push(l) })
    const chave = (v: any) => String(v ?? '').trim().replace(/\s+/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    g.forEach((ls, nome) => {
      const porSitS: { [k in Sit]?: number } = {}; const tp = new Map<string, number>()
      let conf = 0; let nao = 0; let rep = 0; let ult: number | null = null
      ls.forEach(l => {
        const s = situacaoDe(oc, l); porSitS[s] = (porSitS[s] || 0) + 1
        if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) conf++; else if (!vazio(l.vaz_confirmado)) nao++
        if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) rep++
        const t = tipoDe(oc, l); tp.set(t, (tp.get(t) || 0) + 1)
        const d = Number(l.data_rel_v); if (d && (ult === null || d > ult)) ult = d
      })
      setores.push({
        nome, apontados: ls.length, confirmados: conf, naoConfirmados: nao, reparados: rep, aguardando: ls.length - conf - nao,
        porSit: porSitS, porTipo: [...tp.entries()].map(([n, v]) => ({ nome: n, valor: v })).sort((a, b) => b.valor - a.valor),
        ruas: new Set(ls.filter(l => !vazio(l.endereco_vaz)).map(l => chave(l.endereco_vaz))).size,
        plantas: new Set(ls.filter(l => !vazio(l.planta_v)).map(l => chave(l.planta_v))).size,
        ultimo: ult
      })
    })
    setores.sort((a, b) => b.apontados - a.apontados)
  }

  // vazamentos por relatório (OCORRÊNCIAS.parentglobalid → RELATÓRIOS.globalid)
  const guid = (v: any) => String(v ?? '').trim().replace(/[{}]/g, '').toLowerCase()
  const texto = (f: Fonte, c: string, v: any) => vazio(v) ? '' : nomeDe(f, c, v)
  const temVinculo = tem(oc, 'parentglobalid') && tem(rel, 'globalid')
  const porGuid = new Map<string, RelatorioLinha>()
  const porRelatorio: RelatorioLinha[] = temVinculo
    ? rel.linhas.map(l => {
        const x: RelatorioLinha = {
          id: Number(l.objectid), globalid: String(l.globalid ?? ''), data: vazio(l.data_relatorio) ? null : Number(l.data_relatorio),
          planta: texto(rel, 'planta', l.planta).trim(), tecnico: texto(rel, 'lider_tecnico', l.lider_tecnico), equipe: texto(rel, 'equipe_1', l.equipe_1),
          tecnicos: [...new Set([texto(rel, 'lider_tecnico', l.lider_tecnico), texto(rel, 'equipe_1', l.equipe_1), texto(rel, 'equipe_2', l.equipe_2)].map(s => s.trim()).filter(Boolean))],
          turno: texto(rel, 'turno_executado', l.turno_executado), setor: texto(rel, 'subsetor_abastecimento', l.subsetor_abastecimento),
          km: Number(l.extensao_total) || 0, ligacoes: Number(l.ligacao_total) || 0, vazamentos: 0, confirmados: 0, reparados: 0, porTipo: {}
        }
        porGuid.set(guid(l.globalid), x)
        return x
      })
    : []
  if (temVinculo) {
    oc.linhas.forEach(l => {
      const x = porGuid.get(guid(l.parentglobalid)); if (!x) return
      x.vazamentos++
      if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) x.confirmados++
      if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) x.reparados++
      const t = tipoDe(oc, l); x.porTipo[t] = (x.porTipo[t] || 0) + 1
    })
    porRelatorio.sort((a, b) => (b.data || 0) - (a.data || 0) || b.id - a.id)
  }

  // vazamentos por rua (setor = o mais frequente na rua; planta vazia herda a do relatório)
  const ruasM = new Map<string, RuaLinha & { _s: Map<string, number>, _r: Set<string>, _p: Set<string>, _e: Set<number> }>()
  // km/ligações da rua = trechos da camada de ruas percorridas (endereco) ligados à rua do vazamento:
  // mesmo endereço (com numeração) em qualquer relatório, ou a mesma rua no relatório em que o vazamento foi apontado:
  // nome sem numeração/complemento e, se não houver igual, o mais parecido do relatório (grafia: Av/Avenida, Souza/Sousa, Zumkeller/Zunkeller…)
  const extExato = new Map<string, number[]>(); const extRel = new Map<string, Map<string, number[]>>()
  const poe = (m: Map<string, number[]>, k: string, i: number) => { const a = m.get(k); if (a) a.push(i); else m.set(k, [i]) }
  if (tem(ext, 'endereco')) {
    ext.linhas.forEach((l, i) => {
      if (vazio(l.endereco)) return
      poe(extExato, chaveRua(l.endereco), i)
      if (vazio(l.parentglobalid)) return
      const g = guid(l.parentglobalid); if (!extRel.has(g)) extRel.set(g, new Map())
      poe(extRel.get(g), baseRua(l.endereco), i)
    })
  }
  const trechosDoRel = (pg: any, end: any): number[] => {
    const m = extRel.get(guid(pg)); if (!m) return []
    const b = baseRua(end); if (m.has(b)) return m.get(b)
    let melhor = ''; let nota = 0
    m.forEach((_, c) => { const d = parecido(b, c); if (d > nota) { nota = d; melhor = c } })
    return nota >= 0.8 ? m.get(melhor) : []
  }
  if (tem(oc, 'endereco_vaz')) {
    oc.linhas.forEach(l => {
      const nome = vazio(l.endereco_vaz) ? 'Rua não informada' : String(l.endereco_vaz).trim().replace(/\s+/g, ' ')
      const k = nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
      if (!ruasM.has(k)) ruasM.set(k, { chave: chaveRua(l.endereco_vaz), nome, setor: '', ultimo: null, relatorios: 0, plantas: 0, plantasNomes: [], vazamentos: 0, confirmados: 0, reparados: 0, porTipo: {}, km: 0, ligacoes: 0, trechos: [], _s: new Map(), _r: new Set(), _p: new Set(), _e: new Set() })
      const x = ruasM.get(k)
      x.vazamentos++
      if (ehSim(oc, 'vaz_confirmado', l.vaz_confirmado)) x.confirmados++
      if (ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)) x.reparados++
      const t = tipoDe(oc, l); x.porTipo[t] = (x.porTipo[t] || 0) + 1
      const d = vazio(l.data_rel_v) ? null : Number(l.data_rel_v); if (d && (!x.ultimo || d > x.ultimo)) x.ultimo = d
      const relDo = temVinculo && !vazio(l.parentglobalid) ? porGuid.get(guid(l.parentglobalid)) : null // relatório de origem: completa planta/setor vazios no apontamento
      const st = vazio(l.subsetor_abastecimento_v) ? (relDo?.setor || '') : nomeDe(oc, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v); if (st) x._s.set(st, (x._s.get(st) || 0) + 1)
      if (temVinculo && !vazio(l.parentglobalid)) x._r.add(guid(l.parentglobalid))
      if (!vazio(l.endereco_vaz)) {
        (extExato.get(chaveRua(l.endereco_vaz)) || []).forEach(i => x._e.add(i))
        if (!vazio(l.parentglobalid)) trechosDoRel(l.parentglobalid, l.endereco_vaz).forEach(i => x._e.add(i))
      }
      const pl = !vazio(l.planta_v) ? String(l.planta_v).trim() : (temVinculo ? porGuid.get(guid(l.parentglobalid))?.planta || '' : ''); if (pl) x._p.add(pl.toUpperCase())
    })
  }
  const porRua: RuaLinha[] = [...ruasM.values()].map(({ _s, _r, _p, _e, ...x }) => ({ ...x, trechos: [..._e], km: [..._e].reduce((t, i) => t + (Number(ext.linhas[i].km_percorrido) || 0), 0), ligacoes: [..._e].reduce((t, i) => t + (Number(ext.linhas[i].qtde_ligacoes_verificadas) || 0), 0), setor: [..._s.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '', relatorios: _r.size, plantas: _p.size, plantasNomes: [..._p].sort() }))
    .sort((a, b) => b.vazamentos - a.vazamentos || (b.ultimo || 0) - (a.ultimo || 0) || a.nome.localeCompare(b.nome))

  const porVaz: VazLinha[] = oc.linhas.map(l => {
    const relx = temVinculo && !vazio(l.parentglobalid) ? porGuid.get(guid(l.parentglobalid)) : undefined
    return {
      id: Number(l.objectid), data: vazio(l.data_rel_v) ? null : Number(l.data_rel_v),
      rua: vazio(l.endereco_vaz) ? '' : String(l.endereco_vaz).trim().replace(/\s+/g, ' '), chaveRua: chaveRua(l.endereco_vaz), numero: vazio(l.Num_imovel_vaz) ? '' : String(l.Num_imovel_vaz).trim(),
      setor: vazio(l.subsetor_abastecimento_v) ? (relx?.setor || '') : nomeDe(oc, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v),
      planta: !vazio(l.planta_v) ? String(l.planta_v).trim() : (relx?.planta || ''),
      tipo: tipoDe(oc, l), sit: situacaoDe(oc, l), relatorio: relx ? relx.id : null, tecnico: relx ? relx.tecnicos.join(', ') : '', tecnicos: relx ? relx.tecnicos : [], os: vazio(l.num_os) ? '' : String(l.num_os),
      confirmado: ehSim(oc, 'vaz_confirmado', l.vaz_confirmado), reparado: ehSim(oc, 'vaz_repaarado', l.vaz_repaarado)
    }
  }).sort((a, b) => (b.data || 0) - (a.data || 0) || b.id - a.id)

  // plantas e tipo × planta (vazamento sem planta herda a planta do relatório)
  const plantas = agruparLocal(oc, 'planta_v', 'Planta não informada')
  const contTipo = new Map<string, number>()
  oc.linhas.forEach(l => { const t = tipoDe(oc, l); contTipo.set(t, (contTipo.get(t) || 0) + 1) })
  const tipos = tem(oc, 'Local_vaz') ? [...contTipo.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]) : []
  const ocPlanta: Fonte = temVinculo && tem(oc, 'planta_v')
    ? { ...oc, linhas: oc.linhas.map(l => { const p = vazio(l.planta_v) ? porGuid.get(guid(l.parentglobalid))?.planta : ''; return p ? { ...l, planta_v: p } : l }) }
    : oc
  const tipoPorPlanta = tipos.length
    ? agruparLocal(ocPlanta, 'planta_v', 'Planta não informada').slice(0, 12).map(p => {
        const porTipo: { [t: string]: number } = {}
        p.vazamentos.forEach(v => { porTipo[v.tipo] = (porTipo[v.tipo] || 0) + 1 })
        return { planta: p.nome, total: p.total, porTipo }
      })
    : []

  // produção por técnico: relatórios/ligações (RELATÓRIOS) + km (EXTENSÃO)
  const t = new Map<string, { km: number, relatorios: number, ligacoes: number }>()
  const tec = (n: string) => { if (!t.has(n)) t.set(n, { km: 0, relatorios: 0, ligacoes: 0 }); return t.get(n) }
  rel.linhas.forEach(l => { const x = tec(nomeDe(rel, 'lider_tecnico', l.lider_tecnico)); x.relatorios++; x.ligacoes += Number(l.ligacao_total) || 0 })
  ext.linhas.forEach(l => { tec(nomeDe(ext, 'lider_tecnico_r', l.lider_tecnico_r)).km += Number(l.km_percorrido) || 0 })
  const tecnicos = [...t.entries()].map(([nome, v]) => ({ nome, ...v }))
    .filter(x => x.nome !== 'Não informado' || x.km > 0 || x.relatorios > 0)
    .sort((a, b) => b.km - a.km || b.relatorios - a.relatorios).slice(0, 10)

  return {
    temOS: tem(oc, 'num_os'), porSit, ruas: agruparLocal(oc, 'endereco_vaz', 'Rua não informada'),
    plantas, tipos, tipoPorPlanta, porRelatorio, porRua, kmTrecho: ext.linhas.map(l => Number(l.km_percorrido) || 0), porVaz, temVinculo, porUvv: tem(oc, 'tipo_vaz') ? agrupar(oc, 'tipo_vaz') : [],
    apontados, validados, confirmados, reparados, comOS, devolvidos, km, relatorios,
    diasTrabalhados: dias.size, ligacoes, mensal,
    porTipo: tem(oc, 'Local_vaz') ? agrupar(oc, 'Local_vaz', 99) : [],
    porRegional: campoRegional ? agrupar(oc, campoRegional, 99) : [],
    setores, campoRegional, tecnicos
  }
}
