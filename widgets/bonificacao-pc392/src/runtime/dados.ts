// Leitura da camada RELATÓRIOS — mesma lógica do antigo scripts/export_pc392.py do GitHub,
// mas rodando no navegador com o login ArcGIS de quem abriu o app (sem senha guardada, sem cópia pública dos dados).
import { SessionManager } from 'jimu-core'

export const URL_PADRAO = 'https://services6.arcgis.com/QJAp6nG4ishOkuMg/arcgis/rest/services/service_54092af3defc462aa66799c7dd2fb04b_form/FeatureServer/0'

const CAMPOS = ['objectid', 'data_relatorio', 'lider_tecnico', 'equipe_1', 'equipe_2', 'ligacao_total']
const CAMPOS_DOMINIO = ['lider_tecnico', 'equipe_1', 'equipe_2']
// Códigos que já apareceram sem nome no domínio: vêm do item privado do ArcGIS (campo "orfaos"), não do código.
type Orfaos = { [k: string]: string }
const POR_PAGINA = 1000
const TAG_CONTEUDO = 'pc392-bonificacao-conteudo'

/** URL REST do portal da sessão (ex.: https://org.maps.arcgis.com/sharing/rest). */
function portalRest (url: string): string {
  const s = sessao(url)
  const p = String(s?.portal || 'https://www.arcgis.com/sharing/rest').replace(/\/+$/, '')
  return /\/sharing\/rest$/.test(p) ? p : `${p}/sharing/rest`
}

export interface Conteudo { html: string, orfaos: Orfaos }

/**
 * Lê o conteúdo da Bonificação (página, regras e nomes) do item do ArcGIS compartilhado só com a organização.
 * Sem login (ou sem permissão no item), dá ErroSessao: nada sensível fica no código do app.
 */
export async function carregarConteudo (urlCamada: string, itemId?: string): Promise<Conteudo> {
  const base = portalRest(urlCamada)
  let id = String(itemId || '').trim()
  if (!id) {
    const busca = await rest(`${base}/search`, { q: `tags:"${TAG_CONTEUDO}"`, num: 5 })
    id = (busca.results || []).find((r: any) => (r.tags || []).includes(TAG_CONTEUDO))?.id || ''
    if (!id) throw new Error('Não encontrei o item com o conteúdo da Bonificação no ArcGIS (tag pc392-bonificacao-conteudo). Peça acesso ao administrador.')
  }
  const d = await rest(`${base}/content/items/${id}/data`, {})
  if (!d || typeof d.html !== 'string' || !d.html) throw new ErroSessao('Sua conta não tem acesso ao conteúdo da Bonificação.')
  return { html: d.html, orfaos: d.orfaos || {} }
}

export interface Registro { id: number, data: string, ligacoes: number, participantes: string[] }
export interface Dados { gerado_em: string, registros: Registro[] }

export class ErroSessao extends Error {
  constructor (msg = 'É preciso entrar com a conta ArcGIS para ver a bonificação.') { super(msg); this.name = 'ErroSessao' }
}

function sessao (url: string): any {
  try {
    const sm = SessionManager.getInstance()
    return sm.getSessionByUrl(url) || sm.getMainSession() || null
  } catch (e) { return null }
}
export const temSessao = (url: string) => !!sessao(url)
export async function entrar () { await SessionManager.getInstance().signIn({ popup: true }) }

export async function rest (url: string, params: { [k: string]: string | number }): Promise<any> {
  const s = sessao(url)
  let token: string | null = null
  try { token = s ? await s.getToken(url) : null } catch (e) { token = null }
  const corpo = new URLSearchParams({ f: 'json' })
  Object.keys(params).forEach(k => { corpo.set(k, String(params[k])) })
  if (token) corpo.set('token', token)
  const r = await fetch(url, { method: 'POST', body: corpo })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const j = await r.json()
  if (j.error) {
    if ([401, 403, 498, 499].includes(Number(j.error.code))) throw new ErroSessao()
    throw new Error(j.error.message || 'erro do ArcGIS')
  }
  return j
}

const dataBrasilia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })

function nome (dominio: { [code: string]: string } | undefined, codigo: any, orfaos: Orfaos): string | null {
  if (codigo === null || codigo === undefined || codigo === '') return null
  let n = (dominio && dominio[String(codigo)]) ?? String(codigo)
  n = n ? String(n).trim() : ''
  if (n && orfaos[n]) n = orfaos[n]
  return n || null
}

export async function carregarDados (urlCamada: string, orfaos: Orfaos = {}): Promise<Dados> {
  const url = urlCamada.replace(/\/+$/, '')

  // domínios (código -> nome) dos campos de equipe
  const info = await rest(url, {})
  const dominios: { [campo: string]: { [code: string]: string } } = {}
  ;(info.fields || []).forEach((f: any) => {
    if (CAMPOS_DOMINIO.includes(f.name) && f.domain?.type === 'codedValue') {
      dominios[f.name] = {}
      f.domain.codedValues.forEach((cv: any) => { dominios[f.name][String(cv.code)] = cv.name })
    }
  })

  // registros, paginados
  const atributos: any[] = []
  for (let offset = 0; offset < 1000000;) {
    const j = await rest(`${url}/query`, {
      where: '1=1', outFields: CAMPOS.join(','), orderByFields: 'objectid ASC',
      resultOffset: offset, resultRecordCount: POR_PAGINA, returnGeometry: 'false'
    })
    const feats = j.features || []
    feats.forEach((f: any) => atributos.push(f.attributes))
    offset += feats.length // avança pelo que veio: o serviço pode limitar a página abaixo de POR_PAGINA
    if (!feats.length || (feats.length < POR_PAGINA && !j.exceededTransferLimit)) break
  }

  const registros: Registro[] = []
  atributos.forEach(a => {
    if (a.data_relatorio === null || a.data_relatorio === undefined) return
    const participantes: string[] = []
    CAMPOS_DOMINIO.forEach(c => {
      const n = nome(dominios[c], a[c], orfaos)
      if (n && !participantes.includes(n)) participantes.push(n)
    })
    const lig = Number(a.ligacao_total)
    registros.push({
      id: Number(a.objectid),
      // data em horário de Brasília (lançamento às 23h não pode virar o dia seguinte em UTC)
      data: dataBrasilia.format(new Date(Number(a.data_relatorio))),
      ligacoes: Number.isFinite(lig) ? lig : 0,
      participantes
    })
  })

  return { gerado_em: new Date().toISOString(), registros }
}
