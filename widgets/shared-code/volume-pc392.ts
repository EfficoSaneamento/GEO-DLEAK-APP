import { vazio, nomeDe, type Fonte } from './pc392'

// Volumes e valores do monitoramento (desperdiçado / recuperado / R$). Usado pela Central de Monitoramento e pela Visão Executiva.
// Parâmetros em config.calculo (ver comentário na Central de Monitoramento).

const FATOR: { [u: string]: number } = { 'L/h': 0.001, 'L/min': 0.06, 'm3/h': 1, 'm3/dia': 1 / 24 } // -> m³/h

/** Método da Viabilidade Técnica P.607-26 (aba "CALC REC VPR_DV"), por vazamento:
 *  vazão Q (m³/h) = Cd · (π/4 · DN²) · √(2·9,8·H) · 3600   — orifício; DN pelo tipo (rede 5 mm, ramal 2 mm, cavalete 1 mm)
 *  volume = Q × 24 h × duração (visível 7 dias = 1 conhecimento + 1 locação + 5 reparo; não visível 9 dias = 1 + 1 + 7)
 *  desperdiçado = soma dos encontrados · recuperado = soma dos reparados. R$ = volume × tarifa (quando houver tarifa). */
export const PADRAO_VIAB = { metodo: 'viabilidade', cd: 0.6, pressaoMca: 52.35, dnRede: 0.005, dnRamal: 0.002, dnCavalete: 0.001, diasVisivel: 7, diasNaoVisivel: 9, tarifaM3: null as number | null }
const vazaoOrificio = (dn: number, h: number, cd: number) => cd * (Math.PI / 4) * dn * dn * Math.sqrt(2 * 9.8 * h) * 3600
function calcularViabilidade (f: Fonte, cfg: any) {
  const p = { ...PADRAO_VIAB, ...cfg }
  const ehSim = (c: string, v: any) => !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(f, c, v).toLowerCase() === 'sim')
  let desperdicado = 0; let recuperado = 0; let semTipo = 0; const porTipo = { rede: 0, ramal: 0, cavalete: 0 }
  f.linhas.forEach(l => {
    const tipo = nomeDe(f, 'Local_vaz', l.Local_vaz)
    if (/fraude/i.test(tipo)) return // fraude não é vazamento físico
    const grupo = /cavalete/i.test(tipo) ? 'cavalete' : /rede/i.test(tipo) ? 'rede' : 'ramal' // ramal, colar de tomada e sem tipo = ramal
    if (!/ramal|colar|rede|cavalete/i.test(tipo)) semTipo++
    porTipo[grupo]++
    const dn = grupo === 'rede' ? p.dnRede : grupo === 'cavalete' ? p.dnCavalete : p.dnRamal
    const visivel = /^vv$/i.test(nomeDe(f, 'tipo_vaz', l.tipo_vaz).trim()) // VV = visível; UVV/sem informação = não visível
    const vol = vazaoOrificio(dn, p.pressaoMca, p.cd) * 24 * (visivel ? p.diasVisivel : p.diasNaoVisivel)
    desperdicado += vol
    if (ehSim('vaz_repaarado', l.vaz_repaarado)) recuperado += vol
  })
  const tarifa = Number(p.tarifaM3) > 0 ? Number(p.tarifaM3) : null
  return { desperdicado, recuperado, valorReal: tarifa ? desperdicado * tarifa : null, receita: tarifa ? recuperado * tarifa : null, tarifa, semVazao: 0, semTipo, metodo: 'viabilidade', p, porTipo }
}

// Cargas em massa (ex.: importação da planilha de OS) mudam o EditDate de muitos registros de uma vez.
// config.editDateIgnorar = [[inicioMs, fimMs], …]: EditDate dentro desses períodos não conta como data de reparo.
export type Periodos = Array<[number, number]>
export const editDateValido = (v: any, ignorar: Periodos = []): number | null => {
  const t = Number(v); if (!t) return null
  return ignorar.some(([a, b]) => t >= a && t <= b) ? null : t
}
/** Lê config.editDateIgnorar com segurança. */
export const periodosIgnorar = (x: any): Periodos => Array.isArray(x) ? x.filter((p: any) => Array.isArray(p) && p.length === 2).map((p: any) => [Number(p[0]), Number(p[1])] as [number, number]) : []

/** Cálculo de volume e valores (só roda quando config.calculo estiver completo). */
export function calcular (f: Fonte, cfg: any, ignorar: Periodos = []): any {
  if (cfg?.metodo === 'viabilidade') return calcularViabilidade(f, cfg)
  const unidade = cfg?.unidade; const metodo = cfg?.metodo; const tarifa = Number(cfg?.tarifaM3)
  if (!FATOR[unidade] || !['mensal', 'tempoReal'].includes(metodo) || !(tarifa > 0)) return null
  const padrao: { [t: string]: number } = cfg?.vazaoPadraoM3h || {}
  const agora = Date.now(); const H = 3600000
  let desperdicado = 0; let recuperado = 0; let semVazao = 0
  const ehSim = (c: string, v: any) => !vazio(v) && (String(v).toLowerCase() === 'sim' || nomeDe(f, c, v).toLowerCase() === 'sim')
  f.linhas.forEach(l => {
    const tipo = nomeDe(f, 'Local_vaz', l.Local_vaz)
    const med = Number(l.medicao_vaz)
    const vazao = med > 0 ? med * FATOR[unidade] : (Number(padrao[tipo]) || 0) // m³/h
    if (!vazao) { semVazao++; return }
    const det = Number(l.data_rel_v) || agora
    const reparado = ehSim('vaz_repaarado', l.vaz_repaarado)
    const rep = reparado ? (editDateValido(l.EditDate, ignorar) || agora) : agora
    desperdicado += vazao * Math.max(0, rep - det) / H
    if (reparado) recuperado += metodo === 'mensal' ? vazao * 720 : vazao * Math.max(0, agora - rep) / H
  })
  return { desperdicado, recuperado, valorReal: desperdicado * tarifa, receita: recuperado * tarifa, tarifa, semVazao, metodo }
}
