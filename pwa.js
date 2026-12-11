/* ==========================================
   PWA - instalação do app no celular / computador

   Como cada plataforma instala:
   - Android / Chrome / Edge / computador: o navegador avisa o app pelo evento
     "beforeinstallprompt" e o botão "Instalar aplicativo" abre a janela do sistema.
   - iPhone / iPad (Safari): NÃO existe esse evento nem API de instalação. A única
     forma é o usuário tocar em Compartilhar > "Adicionar à Tela de Início".
     Por isso aqui mostramos o passo a passo do Safari, com botão de ajuda.
   - iPhone usando Chrome/Outro navegador: só o Safari consegue instalar. O app avisa.
   ========================================== */
var pwaEvento = null;

function pwaInstalado() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function pwaEhIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
           (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

// iOS com navegador que não seja o Safari (Chrome, Firefox, Instagram...):
// nesses o "Adicionar à Tela de Início" não existe, é preciso abrir no Safari.
function pwaIOSOutroNavegador() {
    if (!pwaEhIOS()) return false;
    var ua = navigator.userAgent;
    if (/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV|Line|WhatsApp/i.test(ua)) return true;
    // navegador embutido (aberto de dentro de outro app) também não instala
    return !/Safari/i.test(ua);
}

/* Passo a passo visual da instalação no iPhone */
function pwaPassoAPassoIOS() {
    var noSafari = pwaIOSOutroNavegador();
    var h = '<div class="sheet-alca"></div><h2><i class="fa-solid fa-mobile-screen"></i> Instalar no iPhone / iPad</h2>' +
        (noSafari
            ? '<div class="lic-linha ruim" style="margin:0 0 14px"><b>Abra pelo Safari</b>' +
              '<small>Este navegador não consegue instalar o app. Copie o endereço abaixo e cole no <b>Safari</b>.</small></div>' +
              '<p class="dica" style="margin:0 0 14px;word-break:break-all"><b>' + esc(location.href) + '</b></p>' +
              '<button class="btn-pri cheio" onclick="pwaCopiarEndereco()"><i class="fa-solid fa-copy"></i> Copiar endereço</button>'
            : '') +
        '<p class="dica" style="margin:14px 0 6px">São 3 passos, no <b>Safari</b>:</p>' +
        '<div class="passo"><b>1.</b> Toque no botão <b>Compartilhar</b> ' +
            '<i class="fa-solid fa-arrow-up-from-bracket"></i> (o quadradinho com a seta para cima, na barra de baixo).</div>' +
        '<div class="passo"><b>2.</b> Role a lista e toque em <b>Adicionar à Tela de Início</b>.</div>' +
        '<div class="passo"><b>3.</b> Toque em <b>Adicionar</b> (canto superior direito). O ícone do app aparece na tela do iPhone.</div>' +
        '<p class="dica" style="margin:14px 0 0">Pronto: o app abre em tela cheia, sem a barra do navegador, e continua ' +
            'funcionando com internet fraca. Seu login e as OS continuam iguais.</p>' +
        '<div class="sheet-acoes"><button class="btn-sec" onclick="fecharOS()">Fechar</button></div>';
    $("sheet").innerHTML = h;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
}

function pwaCopiarEndereco() {
    var txt = location.href;
    var feito = function () { toast("Endereço copiado ✔"); };
    var falhou = function () { pedirValor({ ic: "fa-copy", titulo: "Copie o endereço", sim: "Fechar", nao: "",
        texto: "Copie o link abaixo e cole no Safari:", valor: txt, tipo: "text" }, function () {}); };
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(feito).catch(falhou);
            return;
        }
    } catch (e) {}
    falhou();
}

/* Cartão "Instalar aplicativo" na tela Perfil */
function pwaRender() {
    var box = document.getElementById("pwaCard");
    if (!box) return;

    if (pwaInstalado()) {
        box.style.display = "none";
        return;
    }
    box.style.display = "block";

    var corpo = document.getElementById("pwaCorpo");
    if (!corpo) return;

    if (pwaEvento) {
        corpo.innerHTML =
            '<p class="dica" style="margin:0 0 12px">Instale o app na tela inicial: abre em tela cheia, como um aplicativo, e continua abrindo mesmo com internet fraca.</p>' +
            '<button class="btn-pri cheio" style="margin-top:0" onclick="pwaInstalar()"><i class="fa-solid fa-download"></i> Instalar aplicativo</button>';
    } else if (pwaEhIOS()) {
        corpo.innerHTML =
            '<p class="dica" style="margin:0 0 12px">' +
                (pwaIOSOutroNavegador()
                    ? 'Para instalar no iPhone, abra este endereço no <b>Safari</b> (este navegador não instala).'
                    : 'No iPhone/iPad a instalação é pelo <b>Safari</b>: botão <b>Compartilhar</b> ' +
                      '<i class="fa-solid fa-arrow-up-from-bracket"></i> e depois <b>Adicionar à Tela de Início</b>.') +
            '</p>' +
            '<button class="btn-pri cheio" style="margin-top:0" onclick="pwaPassoAPassoIOS()"><i class="fa-solid fa-circle-question"></i> Ver o passo a passo</button>';
    } else {
        corpo.innerHTML =
            '<p class="dica" style="margin:0 0 12px">Para instalar, abra o menu do navegador (⋮) e escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>. ' +
            'No computador, procure o ícone de instalar na barra de endereço.</p>' +
            '<button class="btn-sec cheio" style="margin-top:0" onclick="pwaPassoAPassoIOS()"><i class="fa-solid fa-circle-question"></i> Não encontrei: ver ajuda</button>';
    }
}

function pwaInstalar() {
    if (!pwaEvento) return;
    pwaEvento.prompt();
    pwaEvento.userChoice.then(function (r) {
        if (r.outcome === "accepted") toast("Instalando o aplicativo...");
        pwaEvento = null;
        pwaRender();
    });
}

window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    pwaEvento = e;
    pwaRender();
});

window.addEventListener("appinstalled", function () {
    pwaEvento = null;
    pwaRender();
    toast("Aplicativo instalado ✔");
});

/* ==========================================
   AVISO DE VERSÃO NOVA
   O app guarda o nome da versão (v26, v27...) num banco do próprio navegador.
   Se o servidor entregar uma versão diferente da que está rodando, é porque
   saiu atualização. O técnico vê o aviso e toca em "Atualizar".
========================================== */
var pwaVersaoServidor = "";     // versão que está publicada no site
var pwaVersaoRodando = "";      // versão com que este app abriu (só o service worker informa)
var pwaAvisoAdiado = "";        // versão que o técnico tocou em "Agora não"
var pwaAtualizando = 0;         // quando o botão Atualizar foi tocado (trava de segurança)

// Lê a versão publicada (sw.js é um arquivo pequeno e sempre vem da rede)
function pwaConferirVersao() {
    return fetch("sw.js?ver=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.text(); })
        .then(function (txt) {
            var m = /VERSAO\s*=\s*["']([^"']+)["']/.exec(txt);
            pwaVersaoServidor = m ? m[1] : "";
            if (pwaVersaoRodando) pwaGravarVersaoLida(true);
            pwaRenderAvisoVersao();
            pwaRenderMenuStatus();
            return pwaVersaoServidor;
        })
        .catch(function () { return ""; });
}

// Confere agora e, se a internet falhar, tenta mais duas vezes
function pwaVerificarAtualizacao() {
    pwaConferirVersao().then(function (v) {
        if (v) return;
        setTimeout(pwaConferirVersao, 15000);
        setTimeout(pwaConferirVersao, 60000);
    });
    if (pwaRegistro) { try { pwaRegistro.update(); } catch (e) {} }
}

function pwaVersaoDiferente() {
    // Durante a atualização a pergunta fica desligada: senão a janela reabria e
    // "engolia" o toque no botão.
    if (pwaAtualizando) return false;
    return !!(pwaVersaoServidor && pwaVersaoRodando && pwaVersaoServidor !== pwaVersaoRodando);
}

// Guarda "esta versão já foi lida" (para o aviso não aparecer a cada abertura)
function pwaGravarVersaoLida(silencioso) {
    try {
        if (!silencioso) localStorage.setItem("mc_versao_lida", pwaVersaoServidor);
        else if (!localStorage.getItem("mc_versao_lida")) localStorage.setItem("mc_versao_lida", pwaVersaoRodando);
    } catch (e) {}
}

function pwaVersaoLida() {
    try { return localStorage.getItem("mc_versao_lida") || ""; } catch (e) { return ""; }
}

// Por que o app pode estar em outra versão: o service worker não está no comando
// (acontece em navegador que não aceita, ao abrir como arquivo ou na 1ª visita)
function pwaSemServiceWorker() {
    return !("serviceWorker" in navigator) || !navigator.serviceWorker.controller;
}

// Texto da janela, explicando o que fazer em cada situação
function pwaPreencherJanela() {
    var txt = document.getElementById("updTxt");
    var dica = document.getElementById("updDica");
    if (!txt || !dica) return;

    txt.innerHTML = "Saiu uma versão nova do aplicativo" +
        (pwaVersaoServidor ? " (<b>" + pwaVersaoServidor.replace(/^manutencao-/, "") + "</b>)" : "") +
        ". Baixando a atualização você recebe as correções e melhorias mais recentes.";

    if (!("serviceWorker" in navigator)) {
        dica.textContent = "Este navegador não guarda o app para uso offline. Toque em Baixar atualização para carregar a versão nova.";
    } else if (pwaSemServiceWorker()) {
        dica.textContent = "Toque em Baixar atualização. A página fecha e abre de novo com a versão nova. " +
            "Se nada mudar, feche o app e abra outra vez.";
    } else {
        dica.textContent = "Toque em Baixar atualização. O app fecha e abre de novo sozinho, em alguns segundos. " +
            "As OS e fotos salvas neste aparelho continuam salvas.";
    }
}

// Faixa fina no topo do app, só quando existe versão nova por instalar
function pwaRenderAvisoVersao() {
    var box = document.getElementById("avisoVersao");
    if (box) {
        if (!pwaVersaoDiferente()) { box.style.display = "none"; box.innerHTML = ""; }
        else {
            box.style.display = "";
            box.innerHTML =
                '<i class="fa-solid fa-cloud-arrow-down" style="margin-top:2px"></i>' +
                '<div><b>Atualização disponível</b><small>Toque em atualizar para receber as melhorias mais recentes.</small></div>' +
                '<button class="btn-pri" onclick="pwaAbrirAviso()">Atualizar</button>';
        }
    }
    // A janela grande só aparece na abertura do app (ou pelo Perfil), para não
    // atrapalhar quem está digitando uma OS. Se ela está aberta e o app já se
    // atualizou, fecha sozinha.
    var janela = document.getElementById("upd");
    if (janela && janela.classList.contains("on") && !pwaVersaoDiferente()) pwaFecharAviso();
    // Se acabou de descobrir que há versão nova, oferece a janela na hora
    setTimeout(pwaMostrarSeDesatualizado, 700);
}

// Mostra a janela "Atualização do aplicativo"
function pwaAbrirAviso() {
    if (!pwaVersaoDiferente()) return;
    var janela = document.getElementById("upd");
    if (!janela) return;
    pwaPreencherJanela();
    janela.classList.add("on");
}

function pwaFecharAviso() {
    var janela = document.getElementById("upd");
    if (!janela) return;
    janela.classList.remove("on");
    if (pwaVersaoDiferente()) pwaAvisoAdiado = pwaVersaoServidor;   // só lembra nesta abertura
}

// Avisa sem depender do HTML do app: usa o alerta do próprio celular, que fica
// por cima de tudo (serve de "estou baixando, aguarde"). Não trava a página:
// o alerta roda depois de um respiro e some sozinho quando o app recarrega.
function pwaMensagemSistema(texto) {
    try {
        if (!pwaMensagemSistema.usou) {
            pwaMensagemSistema.usou = true;
            setTimeout(function () { try { alert(texto); } catch (e) {} }, 60);
        }
    } catch (e) {}
}

// Botão Atualizar: baixa a versão, descarta o que está guardado no aparelho e
// recarrega o app buscando tudo da internet.
function pwaAtualizarAgora() {
    if (window.__pwaBaixando) return;      // toque duplo: não faz duas vezes
    window.__pwaBaixando = true;

    pwaAtualizando = Date.now();
    pwaVersaoServidor = "";
    pwaAvisoAdiado = "";
    try { localStorage.setItem("mc_versao_lida", "atualizando"); } catch (e) {}
    try { localStorage.removeItem("mc_versao_rodando"); } catch (e) {}
    try {
        // aviso do sistema (aparece por cima de tudo, mesmo no celular) + o do app
        pwaMensagemSistema("Baixando a versão nova... o app abre de novo sozinho");
        toast("Baixando a versão nova...");
    } catch (e) {}

    // o aviso de versão nova NÃO pode fechar a janela reabrindo ela em seguida
    pwaFecharAviso();

    var foi = false;
    function recarregar() {
        if (foi) return;
        foi = true;
        try { location.replace(location.pathname + "?v=" + Date.now()); }
        catch (e) { try { location.reload(); } catch (e2) {} }
    }

    // Limpeza do service worker e do cache (não pode segurar a recarga)
    var limpeza = Promise.resolve();
    try {
        if ("serviceWorker" in navigator) {
            limpeza = navigator.serviceWorker.getRegistrations().then(function (regs) {
                return Promise.all((regs || []).map(function (r) {
                    return Promise.resolve(r.update().catch(function () {})).then(function () {
                        return r.unregister().catch(function () {});
                    });
                }));
            }).catch(function () {});
        }
        if ("caches" in window) {
            limpeza = limpeza.then(function () {
                return caches.keys().then(function (ns) {
                    return Promise.all((ns || []).map(function (n) { return caches.delete(n).catch(function () {}); }));
                });
            }).catch(function () {});
        }
    } catch (e) {}

    // Plano B: baixa os arquivos com fetch (sem cache) e recarrega de qualquer jeito
    function forcar() {
        var arquivos = ["index.html", "style.css", "script.js", "dev.js", "licenca.js",
                        "supabase.js", "pwa.js", "manifest.webmanifest"];
        var conta = 0;
        function fim() {
            conta++;
            if (conta >= arquivos.length) recarregar();
        }
        var sai = setTimeout(recarregar, 5000);   // nunca passa de 5 s aqui
        arquivos.forEach(function (a) {
            fetch(a + "?v=" + Date.now(), { cache: "no-store" })
                .then(function (r) { return r.text(); })
                .then(fim, fim);
        });
        setTimeout(function () { clearTimeout(sai); recarregar(); }, 5000);
    }

    var garantia = setTimeout(forcar, 6000);
    limpeza.then(function () { clearTimeout(garantia); recarregar(); })
           .catch(function () { clearTimeout(garantia); recarregar(); });
}

/* ==========================================
   TELA "ATUALIZAÇÕES E CONEXÃO" (Perfil)
   Mostra, em linguagem simples, se este celular está com a versão nova e se
   as OS estão chegando ao banco. Disponível para todos os técnicos.
========================================== */
function abrirStatusApp() {
    if (typeof user !== "function" || !user()) return;
    var ok = typeof sbOnline !== "undefined" && sbOnline;
    var semLib = (typeof sb === "undefined") || !sb;
    var rtOk = (typeof sbRtOk === "undefined") ? null : sbRtOk;
    var ultimo = (typeof sbUltimoEnvio === "number" && sbUltimoEnvio) ? fmtTs(sbUltimoEnvio) : "—";
    var pend = 0;
    try { pend = (typeof sbPendentes === "function") ? sbPendentes() : 0; } catch (e) { pend = 0; }

    var nova = pwaVersaoDiferente();

    function linha(ok, titulo, detalhe) {
        return '<div class="conf-linha ' + (ok ? "ok" : "ruim") + '">' +
            '<i class="fa-solid ' + (ok ? "fa-circle-check" : "fa-circle-exclamation") + '"></i>' +
            '<div><b>' + titulo + '</b><small>' + detalhe + '</small></div></div>';
    }

    var h = '<div class="sheet-alca"></div><h2>Atualizações e conexão</h2>' +

        '<div class="form-titulo" style="margin-top:0"><i class="fa-solid fa-mobile-screen-button"></i> Versão do app</div>' +
        (nova
            ? linha(false, "Versão nova disponível", "Seu app está em " + pwaVersaoRodando + " e já existe a " + pwaVersaoServidor + ".") +
              '<button class="btn-pri cheio" onclick="pwaAtualizarAgora()"><i class="fa-solid fa-cloud-arrow-down"></i> Baixar atualização agora</button>' +
              '<p class="dica">Depois de atualizar, o app fecha e abre sozinho. Demora alguns segundos.</p>'
            : linha(true, "Seu app está atualizado", pwaVersaoRodando ? "Versão instalada: " + pwaVersaoRodando + "." : "Versão não informada pelo navegador.")) +

        '<div class="form-titulo"><i class="fa-solid fa-cloud-arrow-up"></i> Sincronização</div>' +
        linha(!semLib, semLib ? "Supabase não carregou" : "Conectado ao banco",
              semLib ? "Sem internet ou bloqueio do aparelho. As OS ficam salvas aqui até conseguir." : "Endereço e chave do banco estão corretos.") +
        linha(ok, ok ? "Dados sincronizados" : "Ainda não sincronizado",
              ok ? "Último envio: " + ultimo + ". Nada pendente."
                 : "Os dados continuam salvos neste aparelho e sobem quando a internet voltar.") +
        (pend ? linha(false, pend + (pend === 1 ? " OS ainda neste aparelho" : " OS ainda neste aparelho"),
              "Aguardando envio. Toque em Testar agora para enviar já.") : "") +
        linha(rtOk, rtOk === null ? "Aviso ao vivo: testando" : (rtOk ? "Aviso ao vivo ligado" : "Aviso ao vivo desligado"),
              rtOk ? "As OS dos colegas aparecem em segundos." : "Sem aviso instantâneo: o app busca as novidades a cada minuto.") +

        '<div class="sheet-acoes" style="margin-top:14px">' +
            '<button class="btn-sec" onclick="testarConexao()"><i class="fa-solid fa-plug-circle-check"></i> Testar agora</button>' +
            '<button class="btn-pri" onclick="fecharOS()">Fechar</button>' +
        '</div>';

    var folha = document.getElementById("sheet");
    if (!folha) return;
    folha.innerHTML = h;
    document.getElementById("overlay").classList.add("on");
    folha.classList.add("on");
    document.body.classList.add("folha-aberta");
    folha.scrollTop = 0;

    pwaConferirVersao();   // aproveita para conferir a versão publicada
}

// Escreve o resumo no cartão do Perfil ("Tudo sincronizado" / "Versão nova disponível")
function pwaRenderMenuStatus() {
    var el = document.getElementById("mcStatusApp");
    if (!el) return;
    if (pwaVersaoDiferente()) {
        el.textContent = "Versão nova disponível: toque para atualizar";
        el.classList.add("alerta");
        return;
    }
    var ok = typeof sbOnline !== "undefined" && sbOnline;
    var pend = 0;
    try { pend = (typeof sbPendentes === "function") ? sbPendentes() : 0; } catch (e) { pend = 0; }
    el.classList.toggle("alerta", !ok || pend > 0);
    el.textContent = !ok ? "Sem conexão com o banco: toque para ver"
        : pend ? pend + " OS aguardando envio: toque para ver"
        : "App atualizado e OS sincronizadas";
}

// Atualiza o cartão ao abrir o Perfil (junto com o cartão de instalação)
var pwaIrOriginal = ir;
ir = function (nome) {
    pwaIrOriginal(nome);
    if (nome === "perfil") {
        pwaRender();
        pwaRenderMenuStatus();
        pwaConferirVersao();
    }
};

/* Service worker (só funciona em https ou localhost) */
var pwaRegistro = null;
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").then(function (reg) {
            pwaRegistro = reg;
            // Pergunta ao servidor se saiu versão nova (ao abrir, a cada 15 min e
            // quando o app volta para a tela)
            pwaVerificarAtualizacao();
            setInterval(pwaVerificarAtualizacao, 15 * 60 * 1000);
        }).catch(function () {
            pwaVerificarAtualizacao();
        });
    });

    // Quando uma versão nova assume o controle, avisa e oferece recarregar.
    // Antes: recarregava sozinho (o técnico perdia o que estava digitando).
    navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (viewAtual === "nova" || (document.getElementById("sheet") && document.getElementById("sheet").classList.contains("on"))) {
            toast("Versão nova pronta: feche esta tela e atualize");
        }
        // o worker mudou: pergunta de novo com que versão o app está rodando
        if (typeof pwaPerguntarVersao === "function") pwaPerguntarVersao();
        pwaRenderAvisoVersao();
    });
}

// Descobre com que versão o app abriu.
// IMPORTANTE: a versão guardada no aparelho NÃO serve para comparar, porque o
// service worker (que guarda o app) pode ficar meses num arquivo antigo —
// assim o aviso de "versão nova" aparecia sempre. Só o service worker atual
// informa a versão de verdade (mensagem abaixo).
pwaVersaoRodando = "";

if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (ev) {
        if (ev.data && ev.data.tipo === "pronto") {
            // versão nova baixada: mostra o aviso já
            if (typeof pwaConferirVersao === "function") pwaConferirVersao();
            return;
        }
        if (!ev.data || ev.data.tipo !== "versao" || !ev.data.versao) return;
        pwaRecebeuVersao(ev.data.versao);
    });

    // A 1ª abertura (e a de quem trocou de versão) acontece ANTES de o service
    // worker estar no comando da página: nesse momento o "controller" não existe
    // e a pergunta ia embora sem resposta — o app ficava sem saber a versão e o
    // aviso de atualização nunca aparecia. Agora pergunta ao worker que está
    // ativo no registro (existe mesmo sem controlar a página).
    pwaPerguntarVersao();
}

// Guarda a versão que o service worker informou e atualiza as telas
function pwaRecebeuVersao(v) {
    if (!v) return;
    var mudou = (pwaVersaoRodando !== v);
    pwaVersaoRodando = v;
    try { localStorage.setItem("mc_versao_rodando", v); } catch (e) {}
    if (typeof pwaRenderAvisoVersao === "function") pwaRenderAvisoVersao();
    if (typeof pwaRenderMenuStatus === "function") pwaRenderMenuStatus();
    return mudou;
}

// Pergunta a versão ao service worker ativo (tenta de novo se ainda não houver)
function pwaPerguntarVersao() {
    if (!("serviceWorker" in navigator)) return Promise.resolve("");
    function perguntar(reg) {
        var w = (reg && (reg.active || reg.waiting || reg.installing)) || navigator.serviceWorker.controller;
        if (!w) return false;
        try { w.postMessage({ tipo: "versao" }); } catch (e) { return false; }
        return true;
    }
    var pronto = navigator.serviceWorker.ready
        .then(function (reg) { return perguntar(reg); })
        .catch(function () { return false; });
    pronto.then(function (foi) { if (!foi && navigator.serviceWorker.controller) perguntar(null); });

    // rede lenta / instalação em andamento: tenta mais vezes, sem travar o app
    [1500, 4000, 9000].forEach(function (ms) {
        setTimeout(function () {
            if (pwaVersaoRodando) return;
            navigator.serviceWorker.getRegistration().then(function (reg) {
                if (reg) perguntar(reg);
                else if (navigator.serviceWorker.controller) perguntar(null);
            }).catch(function () {});
        }, ms);
    });
    return pronto;
}

pwaRender();
pwaRenderAvisoVersao();
pwaRenderMenuStatus();

/* ==========================================
   ABERTURA DO APP: confere a versão publicada e, se estiver desatualizado,
   abre a janela "Atualização do aplicativo" (uma vez por abertura).
   - Não abre dentro do login com a tela de senha aberta nem em "Nova OS",
     para não atrapalhar quem está digitando.
   - Se o técnico tocar em "Agora não", só volta a perguntar na próxima abertura.
   - Sem internet, não faz nada (o app segue com a versão que está no aparelho).
========================================= */
function pwaChecarAoAbrir() {
    if (!navigator.onLine) return;
    pwaVerificarAtualizacao();
    [4000, 12000, 30000].forEach(function (ms) {
        setTimeout(function () {
            if (!navigator.onLine || pwaAvisoAdiado || pwaVersaoDiferente()) return;
            pwaConferirVersao();
        }, ms);
    });
}

function pwaMostrarSeDesatualizado() {
    if (pwaAtualizando) return;          // já está atualizando: não reabre a janela
    if (!pwaVersaoDiferente() || pwaAvisoAdiado) return;
    var login = document.getElementById("login");
    var pin = document.getElementById("loginPin");
    if (login && login.classList.contains("on") && pin && pin.style.display !== "none") return;   // digitando a senha
    if (viewAtual === "nova") return;                                                            // digitando uma OS
    pwaAbrirAviso();
}

if (navigator.onLine) {
    window.addEventListener("load", function () { setTimeout(pwaChecarAoAbrir, 1200); });
} else {
    window.addEventListener("online", pwaChecarAoAbrir);
}

// Quando o app volta para a tela (celular desbloqueado / troca de aba)
// Usa onvisibilitychange em vez de addEventListener: se o arquivo for carregado
// duas vezes, não fica com dois ouvintes nem estoura erro.
document.onvisibilitychange = function () {
    if (document.visibilityState !== "visible") return;
    if (!navigator.onLine) return;
    pwaVerificarAtualizacao();
    setTimeout(pwaMostrarSeDesatualizado, 1200);
};

// Ao ficar concluída a conferência (pwaConferirVersao chama esta função),
// a própria pwaRenderAvisoVersao já oferece a janela.

