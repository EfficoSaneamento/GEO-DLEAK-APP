// Persistência dos dados digitados na Bonificação (presença, metas, medição, RDC, lançamentos manuais)
// numa tabela do ArcGIS, no formato chave/valor: uma linha por chave "pc392_*" do antigo localStorage.
// Campos esperados na tabela: chave (texto), valor (texto longo), atualizado_em (data), atualizado_por (texto).
import { SessionManager } from 'jimu-core'
import { rest } from './dados'

export const PREFIXO = 'pc392_'

export interface EstadoTabela {
  url: string
  oidCampo: string
  oids: { [chave: string]: number }
}

function usuario (): string {
  try { return (SessionManager.getInstance().getMainSession() as any)?.username || '' } catch (e) { return '' }
}

/** Lê a tabela, grava os valores no localStorage (a tabela manda) e sobe o que só existe no navegador. */
export async function sincronizarAoAbrir (urlTabela: string): Promise<EstadoTabela> {
  const url = urlTabela.replace(/\/+$/, '')
  const info = await rest(url, {})
  const oidCampo: string = info.objectIdField || (info.fields || []).find((f: any) => f.type === 'esriFieldTypeOID')?.name || 'objectid'
  const est: EstadoTabela = { url, oidCampo, oids: {} }

  const linhas: any[] = []
  for (let offset = 0; offset < 1000000;) {
    const j = await rest(`${url}/query`, { where: '1=1', outFields: `${oidCampo},chave,valor`, resultOffset: offset, resultRecordCount: 1000, returnGeometry: 'false' })
    const f = j.features || []
    f.forEach((x: any) => linhas.push(x.attributes))
    offset += f.length
    if (!f.length || (f.length < 1000 && !j.exceededTransferLimit)) break
  }

  const naTabela = new Set<string>()
  linhas.forEach(a => {
    const k = String(a.chave || '')
    if (!k.startsWith(PREFIXO)) return
    est.oids[k] = a[oidCampo]
    naTabela.add(k)
    try {
      if (a.valor === null || a.valor === undefined) window.localStorage.removeItem(k)
      else window.localStorage.setItem(k, String(a.valor))
    } catch (e) { /* storage bloqueado: segue só com a tabela */ }
  })

  // migração: o que está só neste navegador vai para a tabela
  const soLocal: string[] = []
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i)
      if (k && k.startsWith(PREFIXO) && !naTabela.has(k)) soLocal.push(k)
    }
  } catch (e) { /* sem storage */ }
  for (const k of soLocal) await salvarChave(est, k, window.localStorage.getItem(k))
  return est
}

/** Grava (ou apaga, se valor = null) uma chave na tabela. */
export async function salvarChave (est: EstadoTabela, chave: string, valor: string | null): Promise<void> {
  const oid = est.oids[chave]
  if (valor === null) {
    if (oid === undefined) return
    const r = await rest(`${est.url}/applyEdits`, { deletes: String(oid) })
    if (!r.deleteResults?.[0]?.success) throw new Error(r.deleteResults?.[0]?.error?.description || 'falha ao apagar')
    delete est.oids[chave]
    return
  }
  const attributes: any = { chave, valor, atualizado_em: Date.now(), atualizado_por: usuario() }
  if (oid !== undefined) {
    attributes[est.oidCampo] = oid
    const r = await rest(`${est.url}/applyEdits`, { updates: JSON.stringify([{ attributes }]) })
    if (!r.updateResults?.[0]?.success) throw new Error(r.updateResults?.[0]?.error?.description || 'falha ao salvar')
  } else {
    const r = await rest(`${est.url}/applyEdits`, { adds: JSON.stringify([{ attributes }]) })
    const res = r.addResults?.[0]
    if (!res?.success) throw new Error(res?.error?.description || 'falha ao salvar')
    est.oids[chave] = res.objectId
  }
}
