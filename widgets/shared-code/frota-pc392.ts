import { rest } from './pc392'
import { portal } from './configurar'

// Veículos das equipes (Contele Fleet): leitura das camadas que o Notebook "Sincronizar Contele PC392" atualiza.
// Usado pela página Veículos e pela Visão Executiva. A chave da Contele nunca passa pelo app.

const CACHE = 'pc392_veiculos_url'
export const HORAS_SEM_SINAL = 3
export const SYNC_ATRASADO_MIN = 45

export type Sit = 'ligado' | 'desligado' | 'semSinal'
export const COR: { [k in Sit]: string } = { ligado: '#16a34a', desligado: '#2563eb', semSinal: '#94a3b8' }
export const ROT: { [k in Sit]: string } = { ligado: 'Ligado', desligado: 'Desligado', semSinal: 'Sem comunicação' }

export interface Veic { oid: number, id: string, nome: string, placa: string, modelo: string, motorista: string, sit: Sit, velocidade: number | null, lat: number | null, lon: number | null, em: number | null, sync: number | null, geom: any }

/** Carrinho visto de lado, na cor da situação (vira imagem para o mapa e para a lista). */
export const svgCarro = (cor: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="30" viewBox="0 0 44 30"><ellipse cx="22" cy="27.3" rx="17" ry="2.4" fill="rgba(0,0,0,.22)"/><path d="M3.5 21v-5c0-1.5 1-2.7 2.4-3l4.7-1 4.6-5.5A4 4 0 0 1 18.3 5h10.4a4 4 0 0 1 3.1 1.5l4.6 5.5 3.1.8c1.4.4 2.5 1.7 2.5 3.2V21a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2z" fill="${cor}" stroke="#fff" stroke-width="1.6"/><path d="M13.3 12l3.7-4.4c.4-.4.9-.6 1.5-.6h4.4v5zM25 7h3.8c.6 0 1.1.2 1.5.6L34 12h-9z" fill="#e0f2fe"/><circle cx="12" cy="23" r="3.7" fill="#1f2933" stroke="#fff" stroke-width="1.6"/><circle cx="33" cy="23" r="3.7" fill="#1f2933" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="23" r="1.3" fill="#cbd2d9"/><circle cx="33" cy="23" r="1.3" fill="#cbd2d9"/></svg>`
export const urlCarro = (cor: string) => 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svgCarro(cor))

export const semBarra = (u: string) => String(u || '').replace(/\/+$/, '').replace(/\/\d+$/, '')
export const haQuanto = (ms: number | null) => {
  if (!ms) return '—'
  const min = Math.max(0, Math.round((Date.now() - ms) / 60000))
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60); if (h < 48) return `há ${h} h${min % 60 ? ` ${min % 60} min` : ''}`
  return `há ${Math.round(h / 24)} dias`
}
export const hora = (ms: number | null) => ms ? new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : '—'
export const hojeISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
export const somaDia = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }

/** Situação: a do Contele, mas posição velha (mais de 3 h) conta como sem comunicação. */
export function situacao (txt: any, em: number | null): Sit {
  if (!em || Date.now() - em > HORAS_SEM_SINAL * 3600000) return 'semSinal'
  const s = String(txt || '').toLowerCase()
  if (s.startsWith('ligado')) return 'ligado'
  if (s.startsWith('desligado')) return 'desligado'
  return 'semSinal'
}

/** Acha a camada de veículos: config → cache do navegador → busca pela tag → camada no mapa do app. Devolve …/FeatureServer. */
export async function acharCamada (cfg: string, webmap: string): Promise<string> {
  if (cfg) return semBarra(cfg)
  const ok = async (u: string) => { try { const r = await rest(`${u}/0`, {}); return Array.isArray(r.fields) && r.fields.some((f: any) => f.name === 'veiculo_id') } catch (e) { return false } }
  try { const c = localStorage.getItem(CACHE); if (c && await ok(c)) return c } catch (e) { /* sem localStorage */ }
  const p = portal()
  const guardar = (u: string) => { try { localStorage.setItem(CACHE, u) } catch (e) { /* ok */ } return u }
  if (p) {
    try {
      const r = await rest(`${p}/search`, { q: 'tags:"pc392-contele" AND type:"Feature Service"', num: 10 })
      for (const it of (r.results || [])) { const u = semBarra(it.url); if (u && await ok(u)) return guardar(u) }
    } catch (e) { /* tenta pelo mapa */ }
    try {
      const d = await rest(`${p}/content/items/${webmap}/data`, {})
      const todas = (d.operationalLayers || []).flatMap((l: any) => [l, ...(l.layers || [])])
      const l = todas.find((x: any) => x.id === 'contele_veiculos_pc392') || todas.find((x: any) => /contele|ve[ií]culos/i.test(String(x.title || '')) && x.url)
      if (l?.url && await ok(semBarra(l.url))) return guardar(semBarra(l.url))
    } catch (e) { /* não achou */ }
  }
  return ''
}

/** Lê a posição atual de todos os veículos (camada /0), já ordenados: ligados, desligados, sem comunicação. */
export async function lerVeiculos (url: string): Promise<Veic[]> {
  const r = await rest(`${url}/0/query`, { where: '1=1', outFields: '*', returnGeometry: 'true', outSR: 102100, resultRecordCount: 500 })
  const lista: Veic[] = (r.features || []).map((f: any) => {
    const a = f.attributes || {}
    const em = a.posicao_em ? Number(a.posicao_em) : null
    const vel = a.velocidade === null || a.velocidade === undefined || a.velocidade === '' ? null : Number(a.velocidade)
    return {
      oid: a.OBJECTID ?? a.objectid, id: String(a.veiculo_id ?? a.OBJECTID), nome: String(a.veiculo || ''), placa: String(a.placa || a.veiculo || '—'),
      modelo: String(a.modelo || ''), motorista: String(a.motorista || '').trim(), sit: situacao(a.situacao, em), velocidade: isNaN(vel) ? null : vel,
      lat: a.latitude ?? null, lon: a.longitude ?? null, em, sync: a.sincronizado_em ? Number(a.sincronizado_em) : null, geom: f.geometry && f.geometry.x !== undefined ? f.geometry : null
    }
  })
  const ordem: Sit[] = ['ligado', 'desligado', 'semSinal']
  lista.sort((a, b) => ordem.indexOf(a.sit) - ordem.indexOf(b.sit) || a.placa.localeCompare(b.placa))
  return lista
}
