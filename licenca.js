/* ==========================================
   LICENÇA DE USO DO APLICATIVO
   Carregue este arquivo DEPOIS do dev.js.

   Como funciona (pedido do usuário):
   - O cliente paga a mensalidade. O DEV gera um CÓDIGO de licença de 1 a 12 meses.
   - O cliente digita o código no app (Perfil > Licença > "Ativar licença").
   - Com a licença válida o app abre normalmente. Quando vence, o app fica
     BLOQUEADO (só abre a tela de licença) até o DEV mandar um código de renovação.
   - Os códigos são assinados com uma chave que fica no app (LIC_CHAVE). Por isso é
     preciso que o código seja gerado POR ESTE APP (Painel do DEV > Licenças), porque
     só ele tem a chave. É uma trava de negócio (não é criptografia de segurança):
     alguém com acesso ao código-fonte pode burlar, como em qualquer app só com
     Javascript no aparelho.
   - A licença fica em empresa.licenca (tabela config do Supabase), então vale em
     todos os aparelhos do cliente. O código do DEV nunca bloqueia o app.
   ========================================== */

var LIC_CHAVE = "PACKIA-LIC-2026-MANUTENCAO";   // chave dos códigos (não mudar sem combinar)
var LIC_DIAS_MES = 30;                          // 1 mês = 30 dias
// Preço da mensalidade: R$ 100,00 por mês e R$ 100,00 a mais por mês adicional.
// Para outro valor, mude aqui: o valor aparece no app inteiro (cliente e DEV).
var LIC_VALOR_MES = 100;

// Desconto por tempo de contrato (pedido do usuário): 3 meses 5%, 6 meses 10%, 12 meses 15%
var LIC_DESCONTOS = { 3: 5, 6: 10, 12: 15 };

/* ---------- 1. ASSINATURA DO CÓDIGO ---------- */

// Desconto (%) do contrato de N meses. Só vale para 3, 6 e 12 meses.
function licDesconto(meses) {
    return Number(LIC_DESCONTOS[Number(meses)]) || 0;
}

// Preço cheio (sem desconto): 1 mês = R$ 100, 2 = R$ 200, ...
function licPrecoCheio(meses) {
    return Math.max(1, Number(meses) || 1) * LIC_VALOR_MES;
}

// Preço com o desconto do contrato, arredondado em centavos
function licPreco(meses) {
    var cheio = licPrecoCheio(meses);
    var d = licDesconto(meses);
    return d ? Math.round(cheio * (100 - d)) / 100 : cheio;
}

// Quanto o cliente economiza no contrato
function licEconomia(meses) {
    return Math.round((licPrecoCheio(meses) - licPreco(meses)) * 100) / 100;
}

// Texto de dinheiro: "R$ 100,00" · "R$ 1.190,00" (ponto de milhar, como no Brasil)
function licDinheiro(v) {
    var n = (Math.round((Number(v) || 0) * 100) / 100).toFixed(2).replace(".", ",");
    var partes = n.split(",");
    partes[0] = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return "R$ " + partes.join(",");
}

// Texto do preço: "R$ 100,00"
function licPrecoTexto(meses) {
    return licDinheiro(licPreco(meses));
}

// Lista de preços (1, 3, 6 e 12 meses) em linhas, igual ao painel do DEV
function licTabelaPrecos() {
    return [1, 3, 6, 12].map(function (m) {
        var d = licDesconto(m);
        var porMes = licPreco(m) / m;
        return '<div class="lic-item' + (d ? " com-desc" : "") + '">' +
            '<div class="lic-item-l">' +
                '<b>' + m + (m === 1 ? " mês" : " meses") + '</b>' +
                '<small>' + (d
                    ? '<s>' + licDinheiro(licPrecoCheio(m)) + '</s> · economize ' + licDinheiro(licEconomia(m))
                    : 'mensalidade') + '</small>' +
            '</div>' +
            '<div class="lic-item-r">' +
                '<span>' + licDinheiro(licPreco(m)) + '</span>' +
                '<small>' + licDinheiro(porMes) + '/mês</small>' +
                (d ? '<em class="lic-desc">-' + d + '%</em>' : '') +
            '</div>' +
        '</div>';
    }).join("");
}

// Resumo numérico (estável em qualquer navegador, só com contas simples)
function licHash(txt) {
    var s = String(txt || ""), h1 = 7, h2 = 11;
    for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        h1 = (h1 * 33 + c) % 1000003;
        h2 = (h2 * 31 + c * (i + 1)) % 1000033;
    }
    return (h1 * 1000 + h2) % 100000000;
}

// Base32 curto sem letras confundíveis (sem O, I, L)
var LIC_ALFA = "0123456789ABCDEFGHJKMNPQRSTUVWXYZ";

function licBase32Num(n, tam) {
    var out = "";
    n = Math.abs(Math.floor(n));
    for (var i = 0; i < tam; i++) {
        out = LIC_ALFA.charAt(n % LIC_ALFA.length) + out;
        n = Math.floor(n / LIC_ALFA.length);
    }
    return out;
}

// Conteúdo assinado de um código
function licAssinatura(meses, seq) {
    return licHash(meses + "-" + seq + "-" + LIC_CHAVE + "-MANUT");
}

/* Gera o código que o DEV manda para o cliente.
   meses: 1 a 12 · seq: número de controle (01 a 99) para não repetir código.
   Formato: LIC-MMSS-XXXXXX (MM = meses com 2 dígitos, SS = número de controle) */
function licGerarCodigo(meses, seq) {
    meses = Math.max(1, Math.min(12, Math.round(Number(meses) || 1)));
    seq = Math.max(1, Math.min(99, Math.round(Number(seq) || 1)));
    var dois = function (n) { return n < 10 ? "0" + n : String(n); };
    var assin = licBase32Num(licAssinatura(meses, seq), 6);
    return "LIC-" + dois(meses) + dois(seq) + "-" + assin;
}

/* Lê um código digitado. Devolve { ok, meses, seq, motivo } */
function licLerCodigo(txt) {
    var t = String(txt || "").toUpperCase()
        .replace(/[^A-Z0-9]/g, "");    // tira espaços, hifens e acentos
    // o prefixo LIC não entra na troca de letras parecidas (L por 1)
    var pref = "";
    if (t.indexOf("LIC") === 0) { pref = "LIC"; t = t.slice(3); }
    // letras que se confundem com números na hora de digitar
    t = t.replace(/O/g, "0").replace(/[IL]/g, "1");
    t = pref + t;
    // LIC + 2 meses + 2 de controle + 6 de assinatura = 13 caracteres
    var m = t.match(/^LIC(\d{2})(\d{2})([0-9A-Z]{6})$/);
    if (!m) return { ok: false, motivo: "Código inválido. Confira as letras e números." };
    var meses = Number(m[1]), seq = Number(m[2]), assin = m[3];
    if (meses < 1 || meses > 12) return { ok: false, motivo: "Código inválido (meses)." };
    if (seq < 1) return { ok: false, motivo: "Código inválido (número de controle)." };
    if (licBase32Num(licAssinatura(meses, seq), 6) !== assin) {
        return { ok: false, motivo: "Código não confere. Peça um novo código ao DEV." };
    }
    return { ok: true, meses: meses, seq: seq };
}

/* ---------- 2. ESTADO DA LICENÇA ---------- */

function licDados() {
    if (!empresa) return null;
    if (!empresa.licenca || typeof empresa.licenca !== "object") return null;
    return empresa.licenca;
}

// Dias que faltam (negativo = venceu há N dias). Sem licença devolve null.
function licDiasRestantes() {
    var l = licDados();
    if (!l || !l.ate) return null;
    var a = dataDe(hoje());
    var b = dataDe(l.ate);
    return Math.round((b - a) / 86400000);
}

// "ativa" | "vencendo" (7 dias ou menos) | "vencida" | "sem"
function licSituacao() {
    var l = licDados();
    if (!l || !l.ate) return "sem";
    var d = licDiasRestantes();
    if (d < 0) return "vencida";
    if (d <= 7) return "vencendo";
    return "ativa";
}

function licAtiva() {
    var s = licSituacao();
    return s === "ativa" || s === "vencendo";
}

// Quem entra mesmo com a licença vencida: DEV, o Portão do DEV e a tela do banco
function licPodeEntrar() {
    return ehDev() || !!devBancoAberto || (typeof devSessaoPortao !== "undefined" && devSessaoPortao > 0);
}

function licAplicar() {
    document.body.classList.toggle("lic-bloqueada", !licAtiva() && !licPodeEntrar());
    // com o app liberado a tela de bloqueio não pode continuar na frente
    if (licAtiva() || licPodeEntrar()) licGarantirLiberado();
}

/* Ativa/renova com um código. Devolve { ok, motivo } */
function licAtivar(codigo) {
    var r = licLerCodigo(codigo);
    if (!r.ok) return r;

    var l = licDados() || {};
    var hojeD = dataDe(hoje());
    // Renovação antes do fim: soma em cima do que resta. Vencida: começa hoje.
    var base = hojeD;
    if (l.ate) {
        var fim = dataDe(l.ate);
        if (fim > hojeD) base = fim;
    }
    var novoFim = new Date(base.getTime() + r.meses * LIC_DIAS_MES * 86400000);

    empresa.licenca = {
        ate: iso(novoFim),
        meses: r.meses,
        seq: r.seq,
        desde: l.desde || hoje(),
        ativada: hoje(),
        vezes: (Number(l.vezes) || 0) + 1,
        ultimoCodigo: String(codigo || "").trim().toUpperCase()
    };
    salvar();
    licAplicar();
    renderLicenca();
    return { ok: true, ate: empresa.licenca.ate };
}

// O DEV libera o app do cliente por dentro (sem código) — útil em teste
function licLiberarDireto(meses) {
    if (!ehDev()) { toast("Só o DEV libera a licença"); return; }
    meses = Math.max(1, Math.min(12, Number(meses) || 1));
    var l = licDados() || {};
    var hojeD = dataDe(hoje());
    var base = hojeD;
    if (l.ate) {
        var fim = dataDe(l.ate);
        if (fim > hojeD) base = fim;
    }
    empresa.licenca = {
        ate: iso(new Date(base.getTime() + meses * LIC_DIAS_MES * 86400000)),
        meses: meses,
        seq: l.seq || 0,
        desde: l.desde || hoje(),
        ativada: hoje(),
        vezes: (Number(l.vezes) || 0) + 1,
        manual: true,
        ultimoCodigo: l.ultimoCodigo || ""
    };
    salvar();
    licAplicar();
    renderLicenca();
}

/* ---------- 3. BLOQUEIO ---------- */

var licUltimoAviso = "";

// Chamada antes de abrir o app e em cada redesenho
function licConferir() {
    licAplicar();
    if (licAtiva() || licPodeEntrar()) { licGarantirLiberado(); return false; }
    licMostrarBloqueio();
    return true;
}

function licGarantirLiberado() {
    var box = $("licBloqueio");
    if (box) {
        box.classList.remove("on");
        // o Portão do DEV monta o conteúdo dele dentro desta caixa: limpa ao fechar
        if (box.querySelector(".lic-ico.dev")) box.innerHTML = "";
    }
}

// Fecha a tela de bloqueio e volta a mostrar a tela de licença normal
function licGarantirFechado() {
    var box = $("licBloqueio");
    if (!box) return;
    if (!licAtiva() && !licPodeEntrar()) {
        licPintarBloqueio();      // volta ao conteúdo de bloqueio
        box.classList.add("on");
    } else {
        licGarantirLiberado();
    }
}

/* Abrir a tela de login mesmo com a licença vencida (para o DEV entrar).
   O login fica por cima da tela de bloqueio; quem não é DEV continua travado. */
function licAbrirLogin() {
    var lg = $("login");
    if (!lg) return;
    // O login NÃO libera a licença: só quem entrar como DEV entra com o app
    // vencido. Aqui só tiramos a tela de bloqueio da frente e abrimos o login.
    var box = $("licBloqueio");
    if (box) box.classList.remove("on");
    lg.classList.add("on");
    lg.classList.add("por-cima");
    if (typeof renderLogin === "function") licSemQuebrar(renderLogin);
}

// Botão do bloco "Entrar" na tela de bloqueio
function licEntrarBloqueio() {
    licAbrirLogin();
}

// Chama uma função de desenho do app sem deixar um erro dela travar a tela
function licSemQuebrar(fn) {
    try { fn(); } catch (e) { /* o app desenha de novo no próximo redesenho */ }
}

function licMostrarBloqueio() {
    var box = $("licBloqueio");
    if (!box) return;
    licPintarBloqueio();
    box.classList.add("on");
}

function licPintarBloqueio() {
    var box = $("licBloqueio");
    if (!box) return;
    var l = licDados();
    var quem = (empresa && empresa.nome) ? empresa.nome : "este aplicativo";
    var venceu = l && l.ate ? "A licença de <b>" + esc(quem) + "</b> venceu em <b>" + fmtData(l.ate) + "</b>." : "Nenhuma licença ativa em <b>" + esc(quem) + "</b>.";
    box.innerHTML =
        '<div class="lic-card">' +
            '<div class="lic-ico"><i class="fa-solid fa-lock"></i></div>' +
            '<h2>Aplicativo bloqueado</h2>' +
            '<p class="lic-txt">' + venceu + '</p>' +
            '<p class="lic-txt">Fale com o desenvolvedor para renovar a mensalidade e receba o <b>código de renovação</b>.</p>' +
            '<button class="btn-pri cheio" onclick="licPedirCodigo()"><i class="fa-solid fa-key"></i> Já tenho o código de renovação</button>' +
            '<button class="btn-sec cheio" onclick="licEntrarBloqueio()"><i class="fa-solid fa-user"></i> Entrar na minha conta</button>' +
            '<div class="lic-contato" id="licContato">' + licContatoHTML() + '</div>' +
            '<button class="lic-dev" onclick="licToqueDev()" aria-label="DEV"><i class="fa-solid fa-code"></i></button>' +
        '</div>';
}

function licContatoHTML() {
    var dev = (empresa && empresa.dev && typeof empresa.dev === "object") ? empresa.dev : {};
    var tel = String(dev.tel || "").trim();
    var nome = String(dev.contato || "").trim();
    var precos = '<div class="lic-precos" style="margin:14px 0 0">' + licTabelaPrecos() + '</div>' +
        '<p class="dica" style="margin:6px 0 0">Mensalidade de <b>' + licPrecoTexto(1) + '</b> por mês.</p>';
    if (!tel && !nome) {
        return precos + '<p class="dica" style="margin:10px 0 0">Contato do desenvolvedor: ' +
               '<b>fale com quem instalou o aplicativo</b>.</p>';
    }
    var soDigitos = tel.replace(/\D/g, "");
    var link = soDigitos ? '<a class="btn-sec cheio" style="margin-top:10px" href="https://wa.me/55' + soDigitos +
        '" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Falar com o DEV</a>' : "";
    return precos + '<p class="dica" style="margin:10px 0 0">Contato do desenvolvedor: <b>' + esc(nome || "DEV") + '</b>' +
        (tel ? ' · ' + esc(tel) : '') + '</p>' + link;
}

// 7 toques na fechadura da tela de bloqueio abrem o Portão do DEV
var licToques = null;
function licToqueDev() {
    var ag = Date.now();
    if (!licToques || ag - licToques.ultimo > 2500) licToques = { n: 0, ultimo: ag };
    licToques.n++;
    licToques.ultimo = ag;
    if (licToques.n < 7) return;
    licToques = null;
    abrirPortaoDev();
}

/* ---------- 4. TELA DO CLIENTE (ativação e situação) ---------- */

function licPedirCodigo() {
    pedirValor({
        ic: "fa-key", titulo: "Ativar licença",
        sim: "Ativar", nao: "Cancelar",
        texto: 'Digite o <b>código de licença</b> que o desenvolvedor enviou. ' +
               'Cada código libera de <b>1 a 12 meses</b> de uso. Se a licença ainda estiver valendo, ' +
               'os meses são somados ao tempo que resta.',
        dica: "LIC-...", valor: "", tipo: "text"
    }, function (v) {
        var r = licAtivar(v);
        if (!r.ok) { toast(r.motivo || "Código inválido"); return; }
        fecharDlg();
        fecharOS();
        licConferir();
        // Licença nova: entra normal (o cliente já está logado, ou volta ao login)
        if (user()) { renderTudo(); } else { mostrarLogin(); }
        toast("Licença ativa até " + fmtData(r.ate) + " ✔");
    });
}

/* Cartão da licença no Perfil do líder.
   No perfil do DEV ele NÃO aparece: quem cobra a mensalidade é o DEV, então ele
   usa o painel Ferramentas DEV > Licença do cliente (sem "Contratar" para si). */
function renderLicenca() {
    var box = $("licCard");
    if (!box) return;
    var mostrar = !!user() && ehLider() && !ehDev();
    box.style.display = mostrar ? "block" : "none";
    if (!mostrar) return;

    var s = licSituacao(), d = licDiasRestantes(), l = licDados();
    var cor = s === "ativa" ? "ok" : (s === "vencendo" ? "aviso" : (s === "vencida" ? "ruim" : "sem"));
    var titulo = s === "sem" ? "Sem licença ativa"
        : (s === "vencida" ? "Licença vencida" : (s === "vencendo" ? "Licença vencendo" : "Licença ativa"));
    var linha = "";
    if (s === "sem") {
        linha = "Ative o código recebido do DEV para liberar o aplicativo.";
    } else if (d < 0) {
        linha = "Venceu em <b>" + fmtData(l.ate) + "</b> (há " + Math.abs(d) + (Math.abs(d) === 1 ? " dia" : " dias") + ").";
    } else if (d === 0) {
        linha = "Vence <b>hoje</b> (" + fmtData(l.ate) + "). Renove para não bloquear.";
    } else {
        linha = "Vence em <b>" + fmtData(l.ate) + "</b> · faltam <b>" + d + (d === 1 ? " dia" : " dias") + "</b>.";
    }

    var barra = "";
    if (l && l.ate && s !== "sem") {
        var total = Math.max(1, (Number(l.meses) || 1) * LIC_DIAS_MES);
        var pct = Math.max(0, Math.min(100, Math.round((Math.max(0, d) / total) * 100)));
        barra = '<div class="lic-barra ' + cor + '"><i style="width:' + pct + '%"></i></div>';
    }

    box.innerHTML =
        '<div class="form-titulo"><i class="fa-solid fa-id-card-clip"></i> Licença do aplicativo</div>' +
        '<div class="lic-linha ' + cor + '">' +
            '<b>' + titulo + '</b><small>' + linha + '</small>' + barra +
        '</div>' +
        (l && l.ate ? '<p class="dica" style="margin:8px 0 12px">Última ativação: ' + fmtData(l.ativada || l.desde) +
            (l.meses ? ' · ' + l.meses + (l.meses === 1 ? ' mês' : ' meses') : '') +
            (l.vezes > 1 ? ' · ' + l.vezes + ' renovações' : '') + '</p>'
            : '<p class="dica" style="margin:8px 0 12px">Contrate com o DEV e ative o código aqui.</p>') +
        '<div class="lic-precos">' + licTabelaPrecos() + '</div>' +
        '<button class="btn-pri cheio" onclick="abrirContratar()"><i class="fa-solid fa-cart-plus"></i> Contratar / renovar licença</button>' +
        '<button class="btn-sec cheio" onclick="licPedirCodigo()"><i class="fa-solid fa-key"></i> Ativar código de licença</button>';
}

/* Janela "Contratar / renovar" (o líder escolhe os meses; o DEV envia o código) */
function abrirContratar() {
    var l = licDados();
    var dev = (empresa && empresa.dev && typeof empresa.dev === "object") ? empresa.dev : {};
    var soDigitos = String(dev.tel || "").replace(/\D/g, "");

    var h = '<div class="sheet-alca"></div><h2><i class="fa-solid fa-cart-plus"></i> Contratar licença</h2>' +
        '<p class="dica" style="margin:0 0 12px">Mensalidade de <b>' + licPrecoTexto(1) + '</b> por mês. ' +
            'Contratando <b>3, 6 ou 12 meses</b> você tem desconto (veja a lista). ' +
            'Depois fale com o DEV: ele confirma o pagamento e envia o <b>código de licença</b>.</p>' +
        '<div class="lic-precos">' + licTabelaPrecos() + '</div>' +
        '<label class="campo"><span>Meses</span><select id="licMeses">' +
            (function () {
                var o = "";
                for (var i = 1; i <= 12; i++) {
                    o += '<option value="' + i + '"' + (i === 1 ? " selected" : "") + '>' +
                         i + (i === 1 ? " mês" : " meses") + ' · ' + licDinheiro(licPreco(i)) +
                         (licDesconto(i) ? ' (-' + licDesconto(i) + '%)' : '') + '</option>';
                }
                return o;
            })() +
        '</select></label>' +
        '<div class="lic-resumo" id="licResumo"></div>' +
        '<p class="dica" style="margin:14px 0 8px"><b>Como pagar:</b> combine com o desenvolvedor. ' +
            'O aplicativo libera assim que você digitar o código.</p>' +
        (soDigitos ? '<a class="btn-pri cheio" style="margin-top:0" href="https://wa.me/55' + soDigitos +
            '" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Falar com o DEV para contratar</a>' : "") +
        '<button class="btn-sec cheio" onclick="fecharOS();licPedirCodigo()"><i class="fa-solid fa-key"></i> Já recebi o código</button>' +
        '<div class="sheet-acoes"><button class="btn-sec" onclick="fecharOS()">Fechar</button></div>' +
        '<p class="dica" style="margin:12px 0 0">Licença atual: ' +
            (l && l.ate ? 'até <b>' + fmtData(l.ate) + '</b>' + (licDiasRestantes() >= 0 ? ' (faltam ' + licDiasRestantes() + ' dias)' : ' (vencida)') : '<b>não ativada</b>') +
        '</p>';

    $("sheet").innerHTML = h;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
    $("licMeses").onchange = licResumoContratar;
    licResumoContratar();
}

function licResumoContratar() {
    var el = $("licResumo");
    if (!el) return;
    var meses = Number(($("licMeses") || {}).value || 1);
    var l = licDados();
    var base = dataDe(hoje());
    if (l && l.ate) {
        var fim = dataDe(l.ate);
        if (fim > base) base = fim;
    }
    var novo = new Date(base.getTime() + meses * LIC_DIAS_MES * 86400000);
    var desc = licDesconto(meses);
    el.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Com <b>' + meses +
        (meses === 1 ? ' mês' : ' meses') + '</b> (' + (meses * LIC_DIAS_MES) + ' dias), a licença vai até <b>' +
        fmtData(iso(novo)) + '</b>' + (l && l.ate && dataDe(l.ate) > dataDe(hoje()) ? ' (somando o tempo que resta)' : '') +
        '<br><b>Valor: ' + licDinheiro(licPreco(meses)) + '</b>' +
        (desc
            ? ' <s>' + licDinheiro(licPrecoCheio(meses)) + '</s> · desconto de ' + desc + '% (economize ' + licDinheiro(licEconomia(meses)) + ')'
            : ' (' + meses + ' × ' + licPrecoTexto(1) + ')');
}

/* ---------- 5. LADO DO DEV (Painel) ---------- */

var licSeqDev = 0;   // número de controle do último código gerado

function abrirDevLicencas() {
    if (!ehDev()) { toast("Só o DEV controla a licença"); return; }
    var l = licDados();
    var s = licSituacao(), d = licDiasRestantes();
    var dev = (empresa && empresa.dev && typeof empresa.dev === "object") ? empresa.dev : {};

    var h = '<div class="sheet-alca"></div><h2><i class="fa-solid fa-id-card-clip"></i> Licença do cliente</h2>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-circle-info"></i> Situação</h4>' +
            '<p class="dica">Cliente: <b>' + esc((empresa && empresa.nome) || "sem nome") + '</b><br>' +
                (l && l.ate
                    ? 'Licença até <b>' + fmtData(l.ate) + '</b> · ' +
                      (d < 0 ? "venceu há " + Math.abs(d) + " dia(s)" : "faltam <b>" + d + " dia(s)</b>") +
                      '<br>' + (l.meses ? l.meses + (l.meses === 1 ? ' mês' : ' meses') + ' contratado(s) · ' : '') +
                      'valor ' + licPrecoTexto(l.meses || 1) +
                      ' · ativações: ' + (l.vezes || 1) + ' · desde ' + fmtData(l.desde || l.ativada)
                    : '<b>Sem licença ativa</b> (cliente bloqueado)') +
                '<br>Mensalidade: <b>' + licPrecoTexto(1) + '</b> por mês' +
                '<br>Contato do DEV no app: ' + esc(dev.contato || "—") + ' · ' + esc(dev.tel || "—") + '</p>' +
            (l && l.ultimoCodigo ? '<p class="dica">Último código usado: <b>' + esc(l.ultimoCodigo) + '</b></p>' : '') +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-key"></i> Gerar código de licença</h4>' +
            '<p class="dica">Escolha os meses que o cliente contratou e envie o código gerado. ' +
                'Ele digita em <b>Perfil &gt; Licença &gt; Ativar código</b>.</p>' +
            '<label class="campo"><span>Meses</span><select id="devLicMeses" onchange="devLicPreco()">' +
                (function () {
                    var o = "";
                    for (var i = 1; i <= 12; i++) {
                        o += '<option value="' + i + '"' + (i === 1 ? " selected" : "") + '>' +
                             i + (i === 1 ? " mês" : " meses") + ' · ' + licDinheiro(licPreco(i)) + '</option>';
                    }
                    return o;
                })() +
            '</select></label>' +
            '<div class="lic-resumo" id="devLicPrecoBox"></div>' +
            '<button class="btn-pri cheio" onclick="devLicGerar()"><i class="fa-solid fa-wand-magic-sparkles"></i> Gerar código</button>' +
            '<div id="devLicSaida"></div>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-user-gear"></i> Contato que o cliente vê</h4>' +
            '<p class="dica">Aparece na tela de licença (e quando o app está bloqueado), para o cliente pedir renovação.</p>' +
            '<label class="campo"><span>Nome / empresa do DEV</span><input type="text" id="devLicNome" maxlength="40" placeholder="Ex: Packia Sistemas" value="' + esc(dev.contato || "") + '"></label>' +
            '<label class="campo"><span>WhatsApp / telefone</span><input type="tel" id="devLicTel" maxlength="20" placeholder="(11) 99999-9999" value="' + esc(dev.tel || "") + '"></label>' +
            '<button class="btn-sec cheio" onclick="devLicSalvarContato()"><i class="fa-solid fa-check"></i> Salvar contato</button>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-unlock"></i> Liberar sem código</h4>' +
            '<p class="dica">Para teste ou quando o cliente já pagou e você está no aparelho dele.</p>' +
            '<div class="dev-grade">' +
                '<button class="btn-sec" onclick="devLicLiberar(1)">+1 mês</button>' +
                '<button class="btn-sec" onclick="devLicLiberar(3)">+3 meses</button>' +
                '<button class="btn-sec" onclick="devLicLiberar(12)">+12 meses</button>' +
            '</div>' +
            '<button class="btn-perigo cheio" style="margin-top:10px" onclick="devLicZerar()"><i class="fa-solid fa-lock"></i> Bloquear (zerar a licença)</button>' +
        '</div>' +

        '<div class="sheet-acoes"><button class="btn-pri" style="margin-top:0" onclick="fecharOS()">Fechar</button></div>';

    $("sheet").innerHTML = h;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
    devLicPreco();
}

function devLicGerar() {
    if (!ehDev()) return;
    var meses = Number(($("devLicMeses") || {}).value || 1);
    var l = licDados() || {};
    // número de controle: nunca repete o último usado neste aparelho/banco
    var seq = Math.max(Number(l.seq) || 0, Number(licSeqDev) || 0) + 1;
    if (seq > 99) seq = 1;
    licSeqDev = seq;
    var codigo = licGerarCodigo(meses, seq);
    var saida = $("devLicSaida");
    if (!saida) return;
    saida.innerHTML =
        '<div class="lic-codigo" id="licCodigoBox">' + esc(codigo) + '</div>' +
        '<p class="dica">Código de <b>' + meses + (meses === 1 ? " mês" : " meses") + '</b> (' + (meses * LIC_DIAS_MES) + ' dias) · ' +
            'valor <b>' + licDinheiro(licPreco(meses)) + '</b>' +
            (licDesconto(meses) ? ' (desconto de ' + licDesconto(meses) + '%)' : '') + '. ' +
            'Envie para o cliente e peça para digitar em <b>Perfil &gt; Licença &gt; Ativar código</b>.</p>' +
        '<button class="btn-sec cheio" onclick="devLicCopiar()"><i class="fa-solid fa-copy"></i> Copiar código</button>' +
        '<button class="btn-sec cheio" onclick="devLicColarAqui()"><i class="fa-solid fa-check"></i> Ativar agora neste aparelho</button>';
}

// Mostra o valor antes de gerar o código (com o desconto do contrato)
function devLicPreco() {
    var el = $("devLicPrecoBox");
    if (!el) return;
    var meses = Number(($("devLicMeses") || {}).value || 1);
    var d = licDesconto(meses);
    el.innerHTML = '<i class="fa-solid fa-money-bill-wave"></i> ' + meses +
        (meses === 1 ? ' mês' : ' meses') + ' · valor <b>' + licDinheiro(licPreco(meses)) + '</b>' +
        (d ? ' <s>' + licDinheiro(licPrecoCheio(meses)) + '</s> (desconto de ' + d + '%)' : '');
}

function devLicCopiar() {
    var box = $("licCodigoBox");
    if (!box) return;
    var txt = box.textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { toast("Código copiado ✔"); },
            function () { toast("Não consegui copiar: toque e segure no código"); });
    } else {
        toast("Toque e segure no código para copiar");
    }
}

function devLicColarAqui() {
    var box = $("licCodigoBox");
    if (!box) return;
    var r = licAtivar(box.textContent);
    if (!r.ok) { toast(r.motivo || "Código inválido"); return; }
    fecharOS();
    licConferir();
    try { renderTudo(); } catch (e) { renderLicenca(); }
    toast("Licença ativa até " + fmtData(r.ate) + " ✔");
}

function devLicSalvarContato() {
    if (!ehDev()) return;
    if (!empresa.dev || typeof empresa.dev !== "object") empresa.dev = {};
    empresa.dev.contato = (($("devLicNome") || {}).value || "").trim();
    empresa.dev.tel = (($("devLicTel") || {}).value || "").trim();
    empresa.dev.em = Date.now();
    salvar();
    toast("Contato salvo ✔");
}

function devLicLiberar(meses) {
    if (!ehDev()) return;
    licLiberarDireto(meses);
    toast("Licença liberada por " + meses + (meses === 1 ? " mês" : " meses") + " ✔");
    try { abrirDevLicencas(); } catch (e) {}
}

function devLicZerar() {
    if (!ehDev()) return;
    pedirConfirmacao({
        ic: "fa-lock", titulo: "Bloquear o aplicativo?", sim: "Sim, bloquear", nao: "Cancelar",
        texto: 'A licença deste cliente será apagada e o app fica <b>bloqueado</b> até receber um código novo. ' +
               'Só o DEV continua entrando.'
    }, function () {
        if (empresa && empresa.licenca) delete empresa.licenca;
        salvar();
        licAplicar();
        renderLicenca();
        fecharOS();
        toast("Licença apagada: app bloqueado para o cliente");
    });
}
