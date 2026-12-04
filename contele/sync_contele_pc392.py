# ======== CONFIGURAÇÃO ========
CONTELE_KEY = "COLE_AQUI_A_CHAVE_DO_CONTELE_FLEET"   
WEBMAP_ID = "699d64937a184cf89462f290d1a8e6c7"         
TAG = "pc392-contele"
MANTER_DIAS = 30          
HORAS_SEM_SINAL = 3        

CONTRATO = "392"          
PLACAS = []               
GRUPO_VEICULOS = ""        
MCP_URL = "https://cgv-prd-mcp-api.contele.io/mcp"
CAMADA_ID = "9bcb433e59eb4e43a56cfe25df90f304"   # item VEÍCULOS DAS EQUIPES – CONTELE FLEET (PC 392); vazio = procura pela tag


import json
import datetime as dt

SITUACAO = {"vehicleOn": "ligado", "vehicleOff": "desligado", "noCommunication": "sem comunicação", "systemModule": "módulo do sistema"}

CAMPOS_ATUAL = [
    {"name": "OBJECTID", "type": "esriFieldTypeOID", "alias": "OBJECTID", "nullable": False, "editable": False},
    {"name": "veiculo_id", "type": "esriFieldTypeString", "alias": "ID do veículo (Contele)", "length": 32},
    {"name": "veiculo", "type": "esriFieldTypeString", "alias": "Veículo", "length": 120},
    {"name": "placa", "type": "esriFieldTypeString", "alias": "Placa", "length": 20},
    {"name": "modelo", "type": "esriFieldTypeString", "alias": "Modelo", "length": 120},
    {"name": "motorista", "type": "esriFieldTypeString", "alias": "Motorista", "length": 150},
    {"name": "situacao", "type": "esriFieldTypeString", "alias": "Situação", "length": 30},
    {"name": "ignicao", "type": "esriFieldTypeString", "alias": "Ignição", "length": 12},
    {"name": "velocidade", "type": "esriFieldTypeInteger", "alias": "Velocidade (km/h)"},
    {"name": "latitude", "type": "esriFieldTypeDouble", "alias": "Latitude"},
    {"name": "longitude", "type": "esriFieldTypeDouble", "alias": "Longitude"},
    {"name": "posicao_em", "type": "esriFieldTypeDate", "alias": "Posição em", "length": 8},
    {"name": "minutos_desde_posicao", "type": "esriFieldTypeInteger", "alias": "Minutos desde a posição"},
    {"name": "sincronizado_em", "type": "esriFieldTypeDate", "alias": "Sincronizado em", "length": 8},
]
CAMPOS_TRAJETO = [
    {"name": "OBJECTID", "type": "esriFieldTypeOID", "alias": "OBJECTID", "nullable": False, "editable": False},
    {"name": "veiculo_id", "type": "esriFieldTypeString", "alias": "ID do veículo", "length": 32},
    {"name": "placa", "type": "esriFieldTypeString", "alias": "Placa", "length": 20},
    {"name": "motorista", "type": "esriFieldTypeString", "alias": "Motorista", "length": 150},
    {"name": "posicao_em", "type": "esriFieldTypeDate", "alias": "Posição em", "length": 8},
    {"name": "ignicao", "type": "esriFieldTypeString", "alias": "Ignição", "length": 12},
    {"name": "velocidade", "type": "esriFieldTypeInteger", "alias": "Velocidade (km/h)"},
]
for _c in CAMPOS_ATUAL + CAMPOS_TRAJETO:
    _c.setdefault("nullable", True); _c.setdefault("editable", True)

def simbolo(cor, tam=12):
    return {"type": "esriSMS", "style": "esriSMSSquare", "color": cor, "size": tam, "angle": 45,
            "outline": {"type": "esriSLS", "style": "esriSLSSolid", "color": [255, 255, 255, 255], "width": 2}}

DESENHO_ATUAL = {
    "renderer": {"type": "uniqueValue", "field1": "situacao", "defaultSymbol": simbolo([148, 163, 184, 255]), "defaultLabel": "Outros",
                 "uniqueValueInfos": [
                     {"value": "ligado", "label": "Ligado (em operação)", "symbol": simbolo([22, 163, 74, 255], 14)},
                     {"value": "desligado", "label": "Desligado", "symbol": simbolo([37, 99, 235, 255])},
                     {"value": "sem comunicação", "label": "Sem comunicação", "symbol": simbolo([148, 163, 184, 255])}]},
    "labelingInfo": [{"labelExpressionInfo": {"expression": "IIf(IsEmpty($feature.motorista), $feature.placa, $feature.placa + ' · ' + $feature.motorista)"},
                      "labelPlacement": "esriServerPointLabelPlacementAboveCenter",
                      "symbol": {"type": "esriTS", "color": [31, 41, 51, 255], "haloColor": [255, 255, 255, 255], "haloSize": 1.5, "font": {"family": "Arial", "size": 9, "weight": "bold"}},
                      "minScale": 80000, "maxScale": 0}],
}
DESENHO_TRAJETO = {"renderer": {"type": "simple", "symbol": {"type": "esriSMS", "style": "esriSMSCircle", "color": [31, 59, 77, 140], "size": 4,
                                                            "outline": {"type": "esriSLS", "style": "esriSLSSolid", "color": [255, 255, 255, 120], "width": 0.5}}}}


def ms(d):
    return int(d.timestamp() * 1000)

def ler_data(txt):
    """Horário do rastreador (ISO 8601 em UTC, ex.: 2026-12-02T19:45:37.000Z) → datetime UTC. Sem fuso = UTC."""
    if txt in (None, ""):
        return None
    s = str(txt).strip().replace("Z", "+00:00").replace(" ", "T", 1)
    try:
        d = dt.datetime.fromisoformat(s)
    except ValueError:
        return None
    return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).astimezone(dt.timezone.utc)

def ponto_de(item):
    """last_positions às vezes vem como lista: usa o último ponto; senão last_point_tracker."""
    lp = item.get("last_positions")
    if isinstance(lp, list):
        lp = lp[-1] if lp else None
    return lp if isinstance(lp, dict) and lp.get("lat") is not None else (item.get("last_point_tracker") or {})

def posicoes(resposta, agora):
    """Resposta de obter_posicao_atual → posições válidas dos veículos."""
    saida = []
    for it in (resposta or {}).get("last_points", []):
        p = ponto_de(it)
        try:
            lat, lon = float(p.get("lat")), float(p.get("lng"))
        except (TypeError, ValueError):
            continue
        if not (-90 <= lat <= 90 and -180 <= lon <= 180) or (lat == 0 and lon == 0):
            continue
        v = it.get("vehicle") or {}
        quando = ler_data(p.get("timestamp"))
        minutos = int((agora - quando).total_seconds() // 60) if quando else None
        situacao = SITUACAO.get(it.get("current_vehicle_status"), it.get("current_vehicle_status") or "")
        if situacao == "módulo do sistema":
            continue
        if minutos is None or minutos > HORAS_SEM_SINAL * 60:
            situacao = "sem comunicação"
        tem_motorista = (it.get("link") or {}).get("has_link")
        motorista = ((it.get("driver") or {}).get("name") or "").strip() if tem_motorista else ""
        vid = v.get("id") or v.get("vehicle_id") or p.get("vehicle_id")
        if vid is None:
            continue
        saida.append({"veiculo_id": str(vid), "veiculo": (v.get("name") or "").strip(), "placa": (v.get("plate_number") or "").strip(),
                      "modelo": " ".join(x for x in [v.get("manufacturer"), v.get("model")] if x).strip(), "motorista": motorista,
                      "situacao": situacao, "ignicao": "ligada" if p.get("ignition") else "desligada", "velocidade": int(p.get("speed") or 0),
                      "lat": lat, "lon": lon, "quando": quando, "minutos": minutos})
    return saida

def do_filtro(nome, placa, vid, dados=None):
    """É veículo do contrato? Nome com "PC 392" (CONTRATO), ou placa em PLACAS; e, se houver, do GRUPO_VEICULOS."""
    import re
    ok = True
    if CONTRATO or PLACAS:
        padrao = re.compile(rf"PC\s*0*{re.escape(CONTRATO)}(?!\d)", re.I) if CONTRATO else None
        extras = {x.replace("-", "").upper() for x in PLACAS}
        ok = bool(padrao and padrao.search(nome or "")) or (placa or "").replace("-", "").upper() in extras
    grupo = (dados or {}).get("_ids_grupo")
    if ok and grupo is not None:
        ok = str(vid) in grupo
    return ok

def planejar(pos, existentes, agora):
    """Compara com a camada. existentes: {veiculo_id: {"oid", "posicao_em"(ms)}} → (adds, updates, trajeto)."""
    adds, updates, trajeto = [], [], []
    for p in pos:
        geom = {"x": p["lon"], "y": p["lat"], "spatialReference": {"wkid": 4326}}
        att = {"veiculo_id": p["veiculo_id"], "veiculo": p["veiculo"], "placa": p["placa"], "modelo": p["modelo"], "motorista": p["motorista"] or None,
               "situacao": p["situacao"], "ignicao": p["ignicao"], "velocidade": p["velocidade"], "latitude": p["lat"], "longitude": p["lon"],
               "posicao_em": ms(p["quando"]) if p["quando"] else None, "minutos_desde_posicao": p["minutos"], "sincronizado_em": ms(agora)}
        ant = existentes.get(p["veiculo_id"])
        if ant:
            updates.append({"attributes": {"OBJECTID": ant["oid"], **att}, "geometry": geom})
        else:
            adds.append({"attributes": att, "geometry": geom})
        if p["quando"] and (not ant or att["posicao_em"] != ant.get("posicao_em")):
            trajeto.append({"attributes": {"veiculo_id": p["veiculo_id"], "placa": p["placa"], "motorista": p["motorista"] or None,
                                           "posicao_em": att["posicao_em"], "ignicao": p["ignicao"], "velocidade": p["velocidade"]}, "geometry": geom})
    return adds, updates, trajeto

def contele_posicoes(chave, sessao_http, grupo=""):
    """Chama o servidor MCP do Contele Fleet: initialize → initialized → tools/call obter_posicao_atual.
    Com grupo: devolve também os IDs dos veículos daquele grupo (buscar_veiculos), em "_ids_grupo"."""
    h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "x-api-key": chave, "User-Agent": "pc392-sync/1.0"}
    def rpc(corpo, sid=None):
        hh = dict(h, **({"mcp-session-id": sid} if sid else {}))
        r = sessao_http.post(MCP_URL, data=json.dumps(corpo), headers=hh, timeout=90)
        if r.status_code in (401, 403):
            raise RuntimeError(f"O Contele Fleet recusou a chave (HTTP {r.status_code}): token vencido ou errado. Gere outro no Contele, cole em CONTELE_KEY e salve.")
        r.raise_for_status()
        msgs = [json.loads(l[5:]) for l in r.text.splitlines() if l.startswith("data:")] or ([r.json()] if r.text.strip() else [])
        return msgs, r.headers.get("mcp-session-id") or sid
    _, sid = rpc({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "pc392-sync", "version": "1.0"}}})
    rpc({"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)
    def ferramenta(nome, args, n):
        msgs, _ = rpc({"jsonrpc": "2.0", "id": n, "method": "tools/call", "params": {"name": nome, "arguments": args}}, sid)
        res = (msgs[-1] if msgs else {}).get("result", {})
        if res.get("isError"):
            raise RuntimeError(f"Erro do Contele Fleet ({nome}): " + json.dumps(res)[:300])
        return res.get("structuredContent") or json.loads(res["content"][0]["text"])
    dados = ferramenta("obter_posicao_atual", {}, 2)
    if grupo:
        gs = ferramenta("listar_grupos_veiculos", {"group_name": grupo, "per_page": 50}, 3)
        lista = next((v for v in (gs.values() if isinstance(gs, dict) else []) if isinstance(v, list)), gs if isinstance(gs, list) else [])
        g = next((x for x in lista if str(x.get("name") or x.get("group_name") or "").strip().lower() == grupo.strip().lower()), None)
        if not g:
            raise RuntimeError(f"Grupo de veículos \"{grupo}\" não encontrado no Contele.")
        vs = ferramenta("buscar_veiculos", {"group_id": g.get("id") or g.get("group_id"), "limit": 500}, 4)
        lv = next((v for v in (vs.values() if isinstance(vs, dict) else []) if isinstance(v, list)), vs if isinstance(vs, list) else [])
        dados["_ids_grupo"] = {str(v.get("id") or v.get("vehicle_id")) for v in lv}
    return dados

# %%
def executar():
    import requests
    from arcgis.gis import GIS
    from arcgis.features import FeatureLayerCollection

    if "COLE_AQUI" in CONTELE_KEY or not CONTELE_KEY.strip():
        raise RuntimeError("Falta a chave do Contele: cole em CONTELE_KEY e SALVE o Notebook (a tarefa agendada roda a versão salva).")
    gis = GIS("home")
    eu = getattr(gis.users, "me", None)
    if not eu:
        # Acontece quando a aba do Notebook ficou aberta muito tempo e o login venceu (a tarefa agendada não tem esse problema).
        raise RuntimeError("O Notebook está sem login no ArcGIS (sessão vencida). Feche esta aba, abra o Notebook de novo "
                           "(ou menu Kernel > Restart) e rode outra vez. Nada foi gravado.")
    print(f"Login ArcGIS: {eu.username}")
    agora = dt.datetime.now(dt.timezone.utc)

    # 1) Contele Fleet
    dados = contele_posicoes(CONTELE_KEY, requests.Session(), GRUPO_VEICULOS)
    pos = posicoes(dados, agora)
    pos = [p for p in pos if do_filtro(p["veiculo"], p["placa"], p["veiculo_id"], dados)]
    print(f"Contele Fleet: {len(pos)} veículos com posição ({sum(p['situacao'] == 'ligado' for p in pos)} ligados).")

    # 2) camadas (cria na primeira vez)
    item = gis.content.get(CAMADA_ID) if CAMADA_ID else None
    if CAMADA_ID and not item:
        # Nunca cria camada nova se a conhecida sumiu ou não está visível: evita duplicar a camada do app.
        raise RuntimeError(f"Não encontrei a camada dos veículos (item {CAMADA_ID}) com o login {eu.username}. Nada foi gravado.")
    itens = [item] if item else gis.content.search(f'tags:"{TAG}" AND type:"Feature Service"', max_items=5)
    if itens:
        item = itens[0]
    else:
        print("Criando as camadas…")
        item = gis.content.create_service("VEICULOS_CONTELE_PC392", service_type="featureService",
                                          create_params={"name": "VEICULOS_CONTELE_PC392", "capabilities": "Create,Delete,Query,Update,Editing",
                                                         "spatialReference": {"wkid": 102100, "latestWkid": 3857}, "hasStaticData": False, "maxRecordCount": 2000})
        flc = FeatureLayerCollection.fromitem(item)
        base = {"type": "Feature Layer", "geometryType": "esriGeometryPoint", "objectIdField": "OBJECTID", "hasAttachments": False,
                "capabilities": "Create,Delete,Query,Update,Editing", "supportedQueryFormats": "JSON", "maxRecordCount": 2000,
                "extent": {"xmin": -5210000, "ymin": -2730000, "xmax": -5150000, "ymax": -2690000, "spatialReference": {"wkid": 102100}}}
        flc.manager.add_to_definition({"layers": [
            {**base, "id": 0, "name": "Veículos - posição atual", "displayField": "placa", "fields": CAMPOS_ATUAL, "drawingInfo": DESENHO_ATUAL},
            {**base, "id": 1, "name": "Veículos - trajeto", "displayField": "placa", "fields": CAMPOS_TRAJETO, "drawingInfo": DESENHO_TRAJETO}]})
        item.update(item_properties={"title": "VEÍCULOS DAS EQUIPES – CONTELE FLEET (PC 392)", "tags": f"{TAG},PC 392,Contele",
                                     "snippet": "Posição atual dos veículos das equipes (Contele Fleet), atualizada por Notebook agendado."})
        wm = gis.content.get(WEBMAP_ID)
        try:
            # mesmo compartilhamento do mapa do app (API nova "Item.sharing"; a antiga fica de reserva)
            try:
                grupos = list(wm.sharing.groups.list())
                for g in grupos:
                    item.sharing.groups.add(g)
                if wm.access in ("org", "public"):
                    item.sharing.sharing_level = "ORGANIZATION"
            except AttributeError:
                ids = [g.id for g in wm.shared_with.get("groups", [])]
                if ids:
                    item.share(groups=ids, org=wm.access == "org")
        except Exception as e:
            print("Aviso: compartilhe o item com o grupo do app manualmente.", e)
        try:
            dados = wm.get_data()
            dados.setdefault("operationalLayers", []).append({
                "id": "contele_veiculos_pc392", "title": "Veículos das equipes (Contele)", "url": f"{item.url}/0", "itemId": item.id,
                "layerType": "ArcGISFeatureLayer", "visibility": False, "opacity": 1,  # desligada: a Visão Executiva e a página Veículos desenham os carrinhos
                "popupInfo": {"title": "{placa} · {veiculo}", "fieldInfos": [
                    {"fieldName": "motorista", "label": "Motorista", "visible": True},
                    {"fieldName": "situacao", "label": "Situação", "visible": True},
                    {"fieldName": "velocidade", "label": "Velocidade (km/h)", "visible": True},
                    {"fieldName": "posicao_em", "label": "Posição em", "visible": True, "format": {"dateFormat": "shortDateShortTime24"}},
                    {"fieldName": "modelo", "label": "Modelo", "visible": True}], "popupElements": [{"type": "fields"}]}})
            wm.update(data=json.dumps(dados))
            print("Camada adicionada ao mapa PC 392.")
        except Exception as e:
            print("Aviso: adicione a camada ao mapa PC 392 pelo Map Viewer.", e)

    atual, trajeto_lyr = item.layers[0], item.layers[1]

    # 3) grava
    feats = atual.query(where="1=1", out_fields="OBJECTID,veiculo_id,posicao_em", return_geometry=False).features
    existentes = {f.attributes["veiculo_id"]: {"oid": f.attributes["OBJECTID"], "posicao_em": f.attributes.get("posicao_em")} for f in feats}
    adds, updates, traj = planejar(pos, existentes, agora)
    if adds or updates:
        res = atual.edit_features(adds=adds or None, updates=updates or None)
        erros = [x for k in ("addResults", "updateResults") for x in res.get(k, []) if not x.get("success")]
        print(f"Posição atual: {len(adds)} novos, {len(updates)} atualizados, {len(erros)} erros.")
    if traj:
        trajeto_lyr.edit_features(adds=traj)
        print(f"Trajeto: {len(traj)} pontos novos.")
    ids = {p["veiculo_id"] for p in pos}
    # veículos do contrato pelo NOME, mesmo os que vieram sem posição nesta rodada
    pontos = (dados or {}).get("last_points", [])
    do_contrato = set()
    for it in pontos:
        v = it.get("vehicle") or {}
        vid = v.get("id") or v.get("vehicle_id") or ponto_de(it).get("vehicle_id")
        if vid is not None and do_filtro(v.get("name") or "", v.get("plate_number") or "", str(vid), dados):
            do_contrato.add(str(vid))
    fora = [k for k in existentes if k not in ids]
    # sem posição agora, mas ainda é do PC 392 → fica, como "sem comunicação"
    sumidos = [{"attributes": {"OBJECTID": existentes[k]["oid"], "situacao": "sem comunicação", "sincronizado_em": ms(agora)}} for k in fora if k in do_contrato or not pontos]
    if sumidos:
        atual.edit_features(updates=sumidos)
    # saiu do contrato (renomeado/transferido) → sai da camada. Se a Contele não devolveu nada, não apaga ninguém.
    saiu = [existentes[k]["oid"] for k in fora if pontos and k not in do_contrato]
    if saiu:
        atual.edit_features(deletes=",".join(str(x) for x in saiu))
        print(f"Removidos {len(saiu)} veículo(s) que não são mais do PC {CONTRATO}.")
    # 4) limpa o histórico antigo
    limite = (agora - dt.timedelta(days=MANTER_DIAS)).strftime("%Y-%m-%d %H:%M:%S")
    trajeto_lyr.delete_features(where=f"posicao_em < timestamp '{limite}'")
    print("Pronto:", agora.astimezone(dt.timezone(dt.timedelta(hours=-3))).strftime("%d/%m/%Y %H:%M"))

# Sempre executa no Notebook (lá __name__ == "__main__"). Sem a chave, dá ERRO de propósito:
# assim a tarefa agendada aparece como "falhou" no histórico, em vez de "sucesso" sem fazer nada.
if __name__ == "__main__":
    executar()
