# GEO D.LEAK — App de gestão de vazamentos PC 392 (DV Extremo Norte II · Sabesp)

App do ArcGIS Experience Builder (Developer Edition) para a gestão do contrato PC 392:
pendências, monitoramento, veículos das equipes, visão gerencial, programação, fluxo de OS,
relatórios e bonificação.

> ## 🔒 Login no ArcGIS é obrigatório, sempre
> O app, as camadas e os mapas **só funcionam com login no ArcGIS Online** (organização Effico).
> Nenhum dado é aberto ao público: as camadas têm o acesso anônimo desligado, e todas as leituras
> e gravações usam o token da sessão do usuário logado.
> Este repositório tem **só código e configuração**: nenhuma senha, token ou chave de API.
> Quem só tiver o código **não acessa os dados**.

## Site publicado

**https://efficosaneamento.github.io/GEO-DLEAK-APP/** → botão "Abrir o GEO D.LEAK" (`geo-dleak/`).
É o pacote do botão *Download* do Experience Builder, com um portão de login (`geo-dleak/ajustes/login.js`):
o app só aparece depois do login na conta ArcGIS da Effico.

**Bonificação:** o widget aqui é só um carregador. A página, as regras e os nomes ficam num item do ArcGIS
compartilhado **só com a organização** (tag `pc392-bonificacao-conteudo`), lido com o login de quem abre.
Sem login, ou sem conta na organização, nada aparece. Para mudar a Bonificação, edite a cópia-mestra
(fora do Git) e rode `publicar_bonificacao_arcgis.py`, que atualiza o item.

## Estrutura

| Pasta | O que tem |
|---|---|
| `widgets/` | Os widgets próprios (`*-pc392`) e o código compartilhado (`shared-code/`). O widget **Bonificação** só carrega o conteúdo do ArcGIS depois do login (ver acima). |
| `config/config.json` | Configuração do app (id 2): páginas, menu, widgets e fontes de dados. |
| `contele/` | Notebook do ArcGIS que traz a posição dos veículos do **Contele Fleet** (a cada 15 min). |
| `sync_os/` | Script que leva a gestão de OS da planilha gerencial para a camada (simulação → backup → piloto → gravação). |
| `testes/` | Testes automáticos dos widgets (jsdom, dados simulados). |
| `atualizar-copia.ps1` | Copia a versão atual de `C:\exb` e da pasta do projeto para cá, antes de cada commit. |

## Instalar os widgets no Experience Builder

1. Copie as pastas de `widgets/` para `C:\exb\client\your-extensions\widgets\`.
2. Copie `config/config.json` para `C:\exb\server\public\apps\2\resources\config\`.
3. Em `C:\exb\client`, rode `npm start` (ou `npm run build:dev`). Widget **novo** só entra
   depois de reiniciar o `npm start` ou rodar o `build:dev`.
4. Abra o app e **faça login no ArcGIS**.

## Contele Fleet (veículos)

- O Notebook `contele/Sincronizar Contele PC392.ipynb` roda **no ArcGIS Online**, como tarefa
  agendada a cada 15 minutos. Ele grava a camada `VEICULOS_CONTELE_PC392` (tag `pc392-contele`).
- A chave da Contele fica **só no Notebook privado do ArcGIS** e nunca no app nem neste repositório.
  No arquivo daqui está o texto `COLE_AQUI_A_CHAVE_DO_CONTELE_FLEET`.
- O token da Contele tem data de validade: quando vencer, a tarefa falha e a página **Veículos** avisa.
- Só entram os veículos com **"PC 392" no nome** no Contele.

## Sync da planilha de OS (`sync_os/`)

Roda no Python do ArcGIS Pro, com o login do Pro (`GIS("pro")`). Etapas, uma de cada vez:
`simular` (só lê) → `backup` → `piloto` (20 registros) → `aplicar` → `desfazer` (se preciso).
Regra: **só preenche campo vazio**, nunca sobrescreve o que foi feito no app.
Planilhas, backups, relatórios e logs **não** vão para o Git (`.gitignore`).

## Testes

```
node testes/rodar.js
```
Usam dados simulados (nenhum dado real). Esperam o Experience Builder em `C:\exb`.

## Atualizar este repositório

```
powershell -ExecutionPolicy Bypass -File .\atualizar-copia.ps1
git add -A
git commit -m "Atualiza app GEO D.LEAK"
git push
```
Antigo repositório `GE-D.LEAK` (será descontinuado): este repositório é o novo lugar do app.
