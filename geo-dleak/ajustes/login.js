/* Portão de login: o app GEO D.LEAK só aparece depois do login na conta ArcGIS da organização.
   Carregado no <head> (antes do app) pelo index.html; o publicar-site.ps1 reinsere a cada novo download.
   Usa o próprio login do Experience Builder (SessionManager.signIn, janela do ArcGIS + jimu-core/oauth-callback.html),
   então a sessão fica a mesma que o app usa para ler os dados. */
(function () {
  'use strict';
  var PORTAL_PADRAO = 'https://efficoutilities.maps.arcgis.com';
  var ESPERA_SESSAO_MS = 6000; // tempo para o ExB restaurar um login já salvo neste navegador

  // 1) esconde o app já, antes de ele desenhar (visibility mantém o tamanho para mapas e gráficos)
  var raiz = document.documentElement;
  raiz.classList.add('fx-trava');
  var estilo = document.createElement('style');
  estilo.textContent =
    'html.fx-trava body > :not(#fx-login){visibility:hidden !important}' +
    '#fx-login{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:stretch;justify-content:center;' +
    'background:#0a1520;font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:#1f2933}' +
    '#fx-login .fx-lado{flex:1.15;position:relative;overflow:hidden;color:#fff;padding:56px 60px;display:flex;flex-direction:column;justify-content:center;' +
    'background:radial-gradient(circle at 18% 22%,rgba(14,165,233,.35),transparent 45%),radial-gradient(circle at 85% 80%,rgba(14,124,134,.45),transparent 50%),linear-gradient(135deg,#0d2230 0%,#1f3b4d 55%,#0e4f57 100%)}' +
    '#fx-login .fx-lado:after{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:22px 22px;pointer-events:none}' +
    '#fx-login .fx-marca{display:flex;align-items:center;gap:14px;margin-bottom:34px;position:relative;z-index:1}' +
    '#fx-login .fx-lg{width:56px;height:56px;border-radius:15px;background:linear-gradient(135deg,#1d4ed8,#0ea5e9);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:21px;box-shadow:0 10px 30px rgba(14,165,233,.35)}' +
    '#fx-login .fx-nm{font-size:24px;font-weight:800;letter-spacing:.06em}#fx-login .fx-ct{font-size:13px;color:rgba(255,255,255,.7)}' +
    '#fx-login .fx-lado h2{position:relative;z-index:1;margin:0;font-size:34px;line-height:1.15;max-width:520px}' +
    '#fx-login .fx-lado .fx-sub{position:relative;z-index:1;margin:12px 0 30px;color:rgba(255,255,255,.75);font-size:15px;max-width:480px;line-height:1.55}' +
    '#fx-login ul{position:relative;z-index:1;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}' +
    '#fx-login li{display:flex;align-items:center;gap:12px;font-size:14.5px;color:rgba(255,255,255,.9)}' +
    '#fx-login li span{width:34px;height:34px;border-radius:10px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;flex:none}' +
    '#fx-login li svg{width:18px;height:18px}' +
    '#fx-login .fx-form{flex:1;display:flex;align-items:center;justify-content:center;background:#eef2f5;padding:32px 20px}' +
    '#fx-login .fx-cx{background:#fff;border-radius:16px;padding:38px 38px 30px;width:min(400px,100%);box-shadow:0 18px 50px rgba(16,24,40,.14);border:1px solid #dde3e8}' +
    '#fx-login h1{margin:0 0 4px;font-size:22px;color:#1f3b4d}#fx-login h1 span{color:#0e7c86}' +
    '#fx-login p{margin:8px 0 0;font-size:14px;color:#5f6b76;line-height:1.5}' +
    '#fx-login button{margin-top:24px;width:100%;padding:13px 16px;border:0;border-radius:10px;background:#0e7c86;color:#fff;font-weight:600;font-size:15px;font-family:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 6px 16px rgba(14,124,134,.3)}' +
    '#fx-login button:hover{background:#0b6870}#fx-login button[disabled]{opacity:.6;cursor:wait}' +
    '#fx-login .fx-erro{color:#b42318;background:#fef3f2;border:1px solid #fecdca;border-radius:8px;padding:8px 10px}#fx-login small{display:flex;gap:8px;align-items:flex-start;margin-top:18px;font-size:12px;color:#7b8794;line-height:1.45}' +
    '#fx-login small svg{flex:none;width:14px;height:14px;margin-top:1px}' +
    '#fx-login .fx-giro{width:28px;height:28px;margin:20px 0 0;border:3px solid #dfe6ea;border-top-color:#0e7c86;border-radius:50%;animation:fx-giro 1s linear infinite}' +
    '@keyframes fx-giro{to{transform:rotate(360deg)}}' +
    '@media (max-width:860px){#fx-login{flex-direction:column;overflow:auto}#fx-login .fx-lado{flex:none;padding:28px 24px}#fx-login .fx-lado h2{font-size:22px}#fx-login .fx-lado .fx-sub{margin:8px 0 0;font-size:13.5px}#fx-login ul{display:none}#fx-login .fx-marca{margin-bottom:18px}#fx-login .fx-form{flex:1;align-items:flex-start}}' +
    '@media (prefers-reduced-motion:reduce){#fx-login .fx-giro{animation-duration:3s}}';
  (document.head || raiz).appendChild(estilo);

  var caixa, msg, botao, giro;
  function montar() {
    if (document.getElementById('fx-login')) return;
    var g = document.createElement('div');
    g.id = 'fx-login';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.setAttribute('aria-labelledby', 'fx-login-t');
    var IC = {
      gota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z"/></svg>',
      mapa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20"/></svg>',
      grafico: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3"/></svg>',
      carro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 16.5v-4l2.2-5A2 2 0 0 1 7 6.3h10a2 2 0 0 1 1.8 1.2l2.2 5v4M3 16.5h18M3 16.5V19M21 16.5V19M5 12.5h14"/></svg>',
      cadeado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>',
      entrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l4-4-4-4M14 12H4"/></svg>'
    };
    g.innerHTML = '<div class="fx-lado"><div class="fx-marca"><div class="fx-lg">DL</div><div><div class="fx-nm">GEO D.LEAK</div><div class="fx-ct">Effico Saneamento</div></div></div>' +
      '<h2>Gestão de perdas · PC 392</h2><p class="fx-sub">DV Extremo Norte II · Sabesp. Varredura, ordens de serviço, monitoramento da rede e frota num só lugar.</p>' +
      '<ul><li><span>' + IC.gota + '</span>Vazamentos apontados, confirmados e reparados</li><li><span>' + IC.mapa + '</span>Mapa com setores, plantas e redes</li>' +
      '<li><span>' + IC.grafico + '</span>Indicadores e relatórios gerenciais</li><li><span>' + IC.carro + '</span>Veículos das equipes em tempo real</li></ul></div>' +
      '<div class="fx-form"><div class="fx-cx"><h1 id="fx-login-t">Entrar <span>no painel</span></h1>' +
      '<p class="fx-msg">Verificando acesso…</p><div class="fx-giro" aria-hidden="true"></div>' +
      '<button type="button" hidden>' + IC.entrar + 'Entrar com a conta ArcGIS</button>' +
      '<small>' + IC.cadeado + '<span>Acesso restrito a usuários da organização Effico no ArcGIS Online. Os dados só aparecem depois do login.</span></small></div></div>';
    document.body.appendChild(g);
    caixa = g; msg = g.querySelector('.fx-msg'); botao = g.querySelector('button'); giro = g.querySelector('.fx-giro');
    botao.addEventListener('click', entrar);
  }
  function pedirLogin(texto, erro) {
    montar();
    msg.textContent = texto;
    msg.classList.toggle('fx-erro', !!erro);
    giro.hidden = true;
    botao.hidden = false;
    botao.disabled = false;
    botao.focus();
  }
  function liberar() {
    raiz.classList.remove('fx-trava');
    if (caixa && caixa.parentNode) caixa.parentNode.removeChild(caixa);
    // mapas e gráficos recalculam o tamanho ao aparecer
    try { window.dispatchEvent(new Event('resize')); } catch (e) {}
  }

  // 2) espera o Experience Builder carregar e restaurar a sessão
  function gerente() {
    if (!window.System || !System.import) return Promise.reject(new Error('aguardando'));
    return System.import('jimu-core').then(function (jc) { return jc.SessionManager.getInstance(); });
  }
  function portal(sm) {
    var p = null;
    try { p = sm.getMainPortal && sm.getMainPortal(); } catch (e) {}
    return (p && p.portalUrl) || PORTAL_PADRAO;
  }
  function sessaoAtual(sm) {
    var s = null;
    try { s = sm.getMainSession && sm.getMainSession(); } catch (e) {}
    if (!s) { try { s = sm.getSessionByUrl && sm.getSessionByUrl(portal(sm)); } catch (e) {} }
    return s;
  }
  var inicio = Date.now();
  function verificar() {
    gerente().then(function (sm) {
      if (sessaoAtual(sm)) return liberar();
      if (Date.now() - inicio < ESPERA_SESSAO_MS) return setTimeout(verificar, 300);
      pedirLogin('Para abrir o painel, entre com a sua conta ArcGIS.');
    }).catch(function () {
      // ExB ainda carregando (SystemJS/jimu-core): tenta de novo; se demorar demais, oferece o login
      if (Date.now() - inicio < ESPERA_SESSAO_MS * 3) return setTimeout(verificar, 300);
      pedirLogin('Não foi possível carregar o login. Verifique a conexão e tente de novo.', true);
    });
  }

  // 3) botão: abre a janela de login do ArcGIS (o mesmo fluxo do app); libera ao voltar
  function entrar() {
    botao.disabled = true;
    msg.classList.remove('fx-erro');
    msg.textContent = 'Conclua o login na janela do ArcGIS…';
    gerente().then(function (sm) {
      return sm.signIn({ popup: true, desUrl: portal(sm) }).then(function () {
        if (sessaoAtual(sm)) liberar();
        else pedirLogin('O login não foi concluído. Tente de novo.', true);
      });
    }).catch(function (e) {
      var bloqueado = e && /popup|blocked|window/i.test(String(e.message || e));
      pedirLogin(bloqueado
        ? 'O navegador bloqueou a janela de login. Permita pop-ups para este site e tente de novo.'
        : 'O login não foi concluído. Tente de novo.', true);
    });
  }

  function comecar() { montar(); verificar(); }
  if (document.body) comecar();
  else document.addEventListener('DOMContentLoaded', comecar);
})();
