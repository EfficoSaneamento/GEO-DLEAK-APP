import type { ImmutableObject } from 'jimu-core'

export interface Config {
  /** URL da camada RELATÓRIOS (FeatureServer/0 do item e21f3c1c57754af2910883ba12b508a7) */
  serviceUrl: string
  /** URL da tabela chave/valor onde ficam os dados digitados (presença, metas, medição, RDC, manuais).
   *  Vazia = continua salvando só no navegador. */
  tabelaUrl?: string
  /** ID do item do ArcGIS (compartilhado só com a organização) com a página, as regras e os nomes da Bonificação.
   *  Vazio = procura pela tag pc392-bonificacao-conteudo. */
  itemConteudo?: string
}

export type IMConfig = ImmutableObject<Config>
