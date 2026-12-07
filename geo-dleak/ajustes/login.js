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
  // imagens ficam ao lado deste script (ajustes/)
  var BASE = (function () { try { return new URL('.', document.currentScript.src).href; } catch (e) { return '../../ajustes/'; } })();
  var estilo = document.createElement('style');
  estilo.textContent =
    'html.fx-trava body > :not(#fx-login){visibility:hidden !important}html.fx-trava:not(.fx-entrando) .esri-identity-modal{display:none !important}' +
    'html.fx-entrando .esri-identity-modal,html.fx-entrando .esri-identity-modal *{visibility:visible !important}html.fx-entrando #fx-login{z-index:0}' +
    '#fx-login{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:stretch;' +
    'background:#efefed;font-family:"Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:#1f2933}' +
    '#fx-login,#fx-login *{box-sizing:border-box}' +
    '#fx-login .fx-lado{flex:0 0 58%;background:#1d4a4a url("' + BASE + 'login-fundo.jpg") 47% 50%/cover no-repeat;position:relative}' +
    '#fx-login .fx-lado span{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}' +
    '#fx-login .fx-form{flex:1;display:flex;align-items:center;justify-content:center;padding:32px 24px;position:relative;overflow:hidden;' +
    'background:radial-gradient(120% 80% at 110% -10%,transparent 58%,rgba(255,255,255,.75) 58.3%,transparent 59%),' +
    'radial-gradient(120% 90% at 120% 110%,transparent 55%,rgba(255,255,255,.7) 55.3%,transparent 56%),' +
    'radial-gradient(90% 70% at 100% 0%,#f6f6f4,transparent 70%),#ececea}' +
    '#fx-login .fx-cx{background:#f8f8f7;border-radius:20px;padding:44px 40px 30px;width:min(440px,100%);box-shadow:0 20px 50px rgba(20,40,40,.13),0 2px 6px rgba(20,40,40,.06);border:1px solid #e3e6e3;text-align:center}' +
    '#fx-login h1{margin:0;font-size:30px;font-weight:600;color:#1f3442;letter-spacing:-.01em}#fx-login h1 b{color:#3d6b45;font-weight:800}' +
    '#fx-login p{margin:12px 0 0;font-size:16px;color:#4a5560;line-height:1.5}' +
    '#fx-login button{margin-top:30px;width:100%;min-height:84px;padding:14px 22px;border:0;border-radius:14px;color:#fff;font-weight:600;font-size:19px;line-height:1.25;font-family:inherit;cursor:pointer;' +
    'display:flex;align-items:center;gap:0;text-align:left;background:linear-gradient(120deg,#4a7a4c 0%,#2f5f4a 55%,#1f4a4a 100%);box-shadow:0 10px 24px rgba(31,74,74,.3);transition:filter .15s,transform .15s}' +
    '#fx-login button .ic{flex:none;width:58px;display:flex;justify-content:center;padding-right:18px;margin-right:22px;border-right:1px solid rgba(255,255,255,.4)}' +
    '#fx-login button svg{width:38px;height:38px}' +
    '#fx-login button:hover{filter:brightness(1.08);transform:translateY(-1px)}#fx-login button:focus-visible{outline:3px solid #9cc5a1;outline-offset:3px}#fx-login button[disabled]{opacity:.65;cursor:wait;transform:none}' +
    '#fx-login .fx-erro{color:#b42318;background:#fef3f2;border:1px solid #fecdca;border-radius:8px;padding:8px 10px;font-size:14px}' +
    '#fx-login small{display:flex;gap:8px;align-items:flex-start;justify-content:center;text-align:left;margin-top:22px;font-size:12px;color:#7b8794;line-height:1.45}' +
    '#fx-login small svg{flex:none;width:14px;height:14px;margin-top:1px}' +
    '#fx-login .fx-giro{width:30px;height:30px;margin:24px auto 0;border:3px solid #dfe6e2;border-top-color:#3d6b45;border-radius:50%;animation:fx-giro 1s linear infinite}' +
    '@keyframes fx-giro{to{transform:rotate(360deg)}}' +
    '@media (max-width:860px){#fx-login{flex-direction:column;overflow:auto}#fx-login .fx-lado{flex:0 0 42vh;min-height:240px}#fx-login .fx-form{flex:1;align-items:flex-start;padding:24px 16px}' +
    '#fx-login .fx-cx{padding:30px 22px 22px}#fx-login h1{font-size:24px}#fx-login button{min-height:68px;font-size:17px}}' +
    '@media (prefers-reduced-motion:reduce){#fx-login .fx-giro{animation-duration:3s}#fx-login button{transition:none}}';
  (document.head || raiz).appendChild(estilo);

  var caixa, msg, botao, giro, acompanhando = 0;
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
      entrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3.5h4.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H13M3.5 12H14M10 8l4 4-4 4"/></svg>'
    };
    g.innerHTML = '<div class="fx-lado" role="img" aria-label="EfficoGIS e Geo D.Leak, gestão inteligente de vazamentos"><span>EfficoGIS · Geo D.Leak</span></div>' +
      '<div class="fx-form"><div class="fx-cx"><h1 id="fx-login-t">Acessar o <b>EfficoGIS</b></h1>' +
      '<p class="fx-msg">Verificando acesso…</p><div class="fx-giro" aria-hidden="true"></div>' +
      '<button type="button" hidden><span class="ic">' + IC.entrar + '</span><span>Entrar com a<br>conta ArcGIS</span></button>' +
      '<small>' + IC.cadeado + '<span>Acesso restrito a usuários da organização Effico no ArcGIS Online. Os dados só aparecem depois do login.</span></small></div></div>';
    document.body.appendChild(g);
    caixa = g; msg = g.querySelector('.fx-msg'); botao = g.querySelector('button'); giro = g.querySelector('.fx-giro');
    // O diálogo de login da API do ArcGIS (calcite-dialog, escondido pelo CSS acima) mantém uma trava de foco
    // ativa que cancela, na captura do document, qualquer clique fora dele. A captura da window roda antes,
    // então o botão é tratado aqui (clique e teclado).
    window.addEventListener('click', function (e) {
      if (!botao || botao.hidden || botao.disabled || !botao.contains(e.target)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      entrar();
    }, true);
    window.addEventListener('keydown', function (e) {
      if (!botao || botao.hidden || botao.disabled || !caixa || !caixa.parentNode) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); entrar(); }
    }, true);
  }
  function pedirLogin(texto, erro) {
    montar();
    acompanhando++;
    raiz.classList.remove('fx-entrando');
    msg.textContent = texto;
    msg.classList.toggle('fx-erro', !!erro);
    giro.hidden = true;
    botao.hidden = false;
    botao.disabled = false;
    try { if (document.activeElement && document.activeElement !== document.body) botao.focus(); } catch (e) {}
  }
  function liberar() {
    raiz.classList.remove('fx-trava', 'fx-entrando');
    acompanhando++;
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
      pedirLogin('Entre com a sua conta ArcGIS.');
    }).catch(function () {
      // ExB ainda carregando (SystemJS/jimu-core): tenta de novo; se demorar demais, oferece o login
      if (Date.now() - inicio < ESPERA_SESSAO_MS * 3) return setTimeout(verificar, 300);
      pedirLogin('Não foi possível carregar o login. Verifique a conexão e tente de novo.', true);
    });
  }

  // 3) botão: abre a janela de login do ArcGIS (o mesmo fluxo do app); libera ao voltar.
  // Quando o app já pediu login, a API do ArcGIS fica esperando o "Ok" do diálogo dela ("Entre no ArcGIS Online"),
  // que fica escondido atrás desta tela. Então o botão aperta esse Ok no mesmo clique (o navegador só deixa abrir
  // a janela de login durante o clique do usuário) e acompanha a sessão até ela aparecer.
  function okDoDialogo() {
    var d = document.querySelector('.esri-identity-modal');
    if (!d) return false;
    var bs = d.querySelectorAll('calcite-button,button');
    for (var i = 0; i < bs.length; i++) {
      if (/^\s*ok\s*$/i.test(bs[i].textContent || '')) { bs[i].click(); return true; }
    }
    return false;
  }
  function acompanharSessao(desde) {
    var meu = ++acompanhando;
    (function passo() {
      if (meu !== acompanhando) return;
      gerente().then(function (sm) {
        if (sessaoAtual(sm)) return liberar();
        if (Date.now() - desde < 5 * 60000) return setTimeout(passo, 500);
        raiz.classList.remove('fx-entrando');
        pedirLogin('O login não foi concluído. Tente de novo.', true);
      }).catch(function () { setTimeout(passo, 500); });
    })();
  }
  function entrar() {
    botao.disabled = true;
    msg.classList.remove('fx-erro');
    msg.textContent = 'Conclua o login na janela do ArcGIS…';
    // mostra o diálogo da API por cima (caso a janela seja bloqueada, o usuário ainda vê o aviso dela)
    raiz.classList.add('fx-entrando');
    if (okDoDialogo()) { acompanharSessao(Date.now()); return; }
    acompanharSessao(Date.now());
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
