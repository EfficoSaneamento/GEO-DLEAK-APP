import { vazio, nomeDe, type Fonte } from './pc392'
import { PADRAO_VIAB, editDateValido, type Periodos } from './volume-pc392'

// Perdas e perdas evitadas AO LONGO DO TEMPO, por vazamento (Visão Executiva).
// Vazão de cada tipologia = a mesma da Viabilidade Técnica P.607-26 (orifício: Q = Cd · π/4 · DN² · √(2·g·H)),
// com DN por tipo (rede 5 mm, ramal/colar/sem tipo 2 mm, cavalete 1 mm), Cd 0,6 e H 52,35 mca (config.calculo).
//   aberto   : perdido = Q(L/s) × 3,6 × horas desde o apontamento
//   reparado : perdido = Q(L/s) × 3,6 × horas entre apontamento e reparo
//              evitado = Q(L/s) × 3,6 × horas desde o reparo (até o horizonte de avaliação, padrão 365 dias)
//   descartado (cliente respondeu "não") e fraude: fora das perdas.
// Data do reparo = EditDate do registro com vaz_repaarado = sim (fora dos períodos de carga em massa de config.editDateIgnorar).
// Sem data de reparo válida → o vazamento NÃO entra nas contas (não se inventa a data) e é contado à parte.
// R$ = volume × tarifa (config.calculo.tarifa). Valores são equivalentes tarifários estimados, não receita.

export interface TarifaHist { valor: number, categoria?: string, fonte?: string, vigencia?: string, alteradoEm?: string, obs?: string }
export interface Tarifa { valor: number | null, categoria: string, fonte: string, vigencia: string, historico: TarifaHist[] }

/** config.calculo.tarifa = { valor, categoria, fonte, vigencia, historico[] }; aceita o antigo config.calculo.tarifaM3. */
export function lerTarifa (cfg: any): Tarifa {
  const t = cfg?.tarifa || {}
  const valor = Number(t.valor ?? cfg?.tarifaM3)
  return {
    valor: valor > 0 ? valor : null,
    categoria: String(t.categoria || ''),
    fonte: String(t.fonte || cfg?.fonteTarifa || ''),
    vigencia: String(t.vigencia || ''),
    historico: Array.isArray(t.historico) ? t.historico : []
  }
}

export type Grupo = 'rede' | 'ramal' | 'cavalete'
export type Estado = 'aberto' | 'reparado' | 'descartado'
export interface VazPerda {
  id: number, grupo: Grupo, tipo: string, conf: 'sim' | 'nao' | 'pendente', estado: Estado,
  apontado: number | null, reparo: number | null, qLs: number, setor: string, planta: string, end: string, semDataReparo: boolean
}
export interface Perdas {
  lista: VazPerda[]
  horizonteMs: number
  tarifa: Tarifa
  vazaoLs: { [g in Grupo]: number }
  semDataReparo: number // reparados sem data de reparo válida (fora das contas)
  semApontamento: number // sem data de apontamento (fora das contas)
  descartados: number
  fraudes: number
  p: any
}

const H_MS = 3600000
const vazaoLs = (dn: number, h: number, cd: number) => cd * (Math.PI / 4) * dn * dn * Math.sqrt(2 * 9.8 * h) * 1000 // L/s

export function grupoDe (tipo: string): Grupo | null {
  if (/fraude/i.test(tipo)) return null
  if (/cavalete/i.test(tipo)) return 'cavalete'
  if (/rede/i.test(tipo)) return 'rede'
  return 'ramal' // ramal, colar de tomada e sem tipo (mesma regra da P.607-26 no app)
}

export function calcularPerdas (f: Fonte, cfg: any, ignorar: Periodos = []): Perdas {
  const p = { ...PADRAO_VIAB, horizonteEvitadoDias: 365, ...(cfg || {}) }
  const q = { rede: vazaoLs(p.dnRede, p.pressaoMca, p.cd), ramal: vazaoLs(p.dnRamal, p.pressaoMca, p.cd), cavalete: vazaoLs(p.dnCavalete, p.pressaoMca, p.cd) }
  const ehSim = (c: string, v: any) => !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(f, c, v).toLowerCase() === 'sim')
  const ehNao = (v: any) => !vazio(v) && /^n[aã]o$/i.test(String(nomeDe(f, 'vaz_confirmado', v) || v).trim())
  const lista: VazPerda[] = []; let semDataReparo = 0; let semApontamento = 0; let descartados = 0; let fraudes = 0
  f.linhas.forEach(l => {
    const tipo = nomeDe(f, 'Local_vaz', l.Local_vaz)
    const grupo = grupoDe(tipo)
    if (!grupo) { fraudes++; return }
    const rep = ehSim('vaz_repaarado', l.vaz_repaarado)
    const conf = ehSim('vaz_confirmado', l.vaz_confirmado) ? 'sim' : ehNao(l.vaz_confirmado) ? 'nao' : 'pendente'
    const estado: Estado = rep ? 'reparado' : conf === 'nao' ? 'descartado' : 'aberto'
    if (estado === 'descartado') descartados++
    const apontado = Number(l.data_rel_v) || null
    let reparo = rep ? editDateValido(l.EditDate, ignorar) : null
    if (reparo !== null && apontado !== null && reparo < apontado) reparo = null
    const semData = rep && reparo === null
    if (semData) semDataReparo++
    if (!apontado) semApontamento++
    lista.push({
      id: Number(l.objectid), grupo, tipo, conf, estado, apontado, reparo, qLs: q[grupo], semDataReparo: semData,
      setor: nomeDe(f, 'subsetor_abastecimento_v', l.subsetor_abastecimento_v),
      planta: vazio(l.planta_v) ? '' : String(l.planta_v),
      end: vazio(l.endereco_vaz) ? '' : `${String(l.endereco_vaz).trim()}${vazio(l.Num_imovel_vaz) ? '' : `, ${l.Num_imovel_vaz}`}`
    })
  })
  return { lista, horizonteMs: Math.max(0, Number(p.horizonteEvitadoDias) || 0) * 24 * H_MS, tarifa: lerTarifa(p), vazaoLs: q, semDataReparo, semApontamento, descartados, fraudes, p }
}

/** Volume perdido (m³) de um vazamento até o instante `agora` (0 se fora da conta). */
export function perdidoM3 (v: VazPerda, agora: number): number {
  if (v.estado === 'descartado' || !v.apontado || v.semDataReparo) return 0
  const fim = v.estado === 'reparado' ? (v.reparo as number) : agora
  return Math.max(0, fim - v.apontado) / H_MS * v.qLs * 3.6
}
/** Volume que deixou de ser perdido (m³) desde o reparo, até o horizonte. */
export function evitadoM3 (v: VazPerda, agora: number, horizonteMs: number): number {
  if (v.estado !== 'reparado' || !v.reparo || !v.apontado) return 0
  const dt = Math.min(Math.max(0, agora - v.reparo), horizonteMs || Infinity)
  return dt / H_MS * v.qLs * 3.6
}

/** Dias de um mês na receita recorrente (volume que cada reparo deixa de perder por mês). */
export const DIAS_MES = 30
export interface Totais { perdido: number, perdidoConf: number, perdidoPend: number, evitado: number, abertos: number, reparadosNaConta: number, recorrenteMesM3: number, reparados: number }
export function totaisEm (p: Perdas, agora: number): Totais {
  let perdido = 0; let perdidoConf = 0; let perdidoPend = 0; let evitado = 0; let abertos = 0; let reparadosNaConta = 0; let recorrenteMesM3 = 0; let reparados = 0
  for (const v of p.lista) {
    const x = perdidoM3(v, agora)
    perdido += x
    if (v.conf === 'sim') perdidoConf += x; else perdidoPend += x
    evitado += evitadoM3(v, agora, p.horizonteMs)
    if (v.estado === 'aberto' && v.apontado) abertos++
    if (v.estado === 'reparado' && !v.semDataReparo && v.apontado) reparadosNaConta++
    // recorrente: todo reparo (com ou sem data) deixa de perder Q × 3,6 × 24 × 30 por mês
    if (v.estado === 'reparado') { reparados++; recorrenteMesM3 += v.qLs * 3.6 * 24 * DIAS_MES }
  }
  return { perdido, perdidoConf, perdidoPend, evitado, abertos, reparadosNaConta, recorrenteMesM3, reparados }
}
