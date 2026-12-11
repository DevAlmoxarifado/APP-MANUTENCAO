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

/* TESTE DE 15 DIAS POR LÍDER (pedido do usuário)
   Cada conta de líder nova ganha 15 dias de teste. O teste é guardado na própria
   conta (usuarios[i].teste = { de: 'aaaa-mm-dd', ate: 'aaaa-mm-dd' }).
   O teste do líder vale como licença para TODA a equipe: o líder cadastra os
   técnicos e todos entram normalmente enquanto o teste estiver valendo (antes,
   só o líder conseguia entrar e a equipe ficava travada na tela de bloqueio).
   Regra que continua: um teste por app — se um líder já usou o teste, outro
   líder não ganha outro (a não ser que o DEV use "Apagar o teste"). */
var LIC_TESTE_DIAS = 15;

// Existe teste em andamento no app? (para o link "Acesso teste"/"Teste de 15 dias")
function licTemTeste() {
    return (usuarios || []).some(function (u) {
        return u && u.teste && u.teste.de;
    });
}

/* Teste do líder VÁLIDO para toda a equipe: devolve o dono do teste que ainda
   está valendo (ou null). É o que libera técnicos e compras no período de teste. */
function licTesteDaEquipe() {
    var lista = usuarios || [];
    for (var i = 0; i < lista.length; i++) {
        var u = lista[i];
        if (!u || u.papel !== "admin" || !licTesteDe(u)) continue;
        if (licDias(u.teste.ate) >= 0) return u;
    }
    return null;
}

// Teste da equipe ainda valendo? (serve para todos, não só para o líder)
function licTesteEquipeAtivo() {
    return !!licTesteDaEquipe();
}

// Data final (ISO) do teste que está valendo para a equipe, ou ""
function licTesteEquipeAte() {
    var u = licTesteDaEquipe();
    return u ? licTesteDe(u) : "";
}

// Data final (ISO) do teste de um usuário, ou "" se não tem
function licTesteDe(u) {
    return (u && u.teste && u.teste.ate) ? String(u.teste.ate) : "";
}

// O teste deste usuário já venceu? (sem teste = falso)
function licTesteVenceu(u) {
    var d = licTesteDe(u);
    return !!d && licDias(d) < 0;
}

/* O líder atual está dentro dos 15 dias de teste?
   Só conta para líder (admin), não para o DEV nem para técnico. */
function licTesteAtivo() {
    var u = (typeof user === "function") ? user() : null;
    if (!u || u.papel !== "admin") return false;
    var d = licTesteDe(u);
    if (!d) return false;
    return licDias(d) >= 0;
}

/* Algum teste (do líder logado ou de outro líder da equipe) está valendo?
   Vale para todo mundo: técnicos e compras entram enquanto o teste durar. */
function licTesteValendo() {
    return licTesteAtivo() || licTesteEquipeAtivo();
}

// Dias inteiros entre hoje e uma data ISO (negativo = já passou)
function licDias(dataIso) {
    if (!dataIso) return 0;
    var a = dataDe(hoje());
    var b = dataDe(String(dataIso).slice(0, 10));
    return Math.round((b - a) / 86400000);
}

/* Começa o teste de 15 dias se este líder ainda não tem teste E nenhum outro
   líder usou o teste neste app. Devolve true quando começou. */
var licTesteAvisado = false;
function licIniciarTeste(u) {
    if (!u || u.papel !== "admin") return false;
    if (u.teste && u.teste.de) return false;                 // este líder já tem teste
    if (licTemTeste()) return false;                          // já houve teste neste app
    u.teste = { de: hoje(), ate: iso(new Date(dataDe(hoje()).getTime() + LIC_TESTE_DIAS * 86400000)) };
    if (!empresa.licenca) empresa.licenca = { teste: true, desde: hoje() };
    if (empresa.licenca && !empresa.licenca.desde) empresa.licenca.desde = hoje();
    salvar();
    return true;
}

// Avisa uma vez por sessão quando o teste vai terminar / terminou.
// O líder vê "seu teste"; o técnico vê que o teste da equipe está acabando.
function licAvisoTeste() {
    if (licTesteAvisado) return;
    var u = (typeof user === "function") ? user() : null;
    if (!u) return;
    var fim = "";
    if (u.papel === "admin" && u.teste && u.teste.ate) fim = u.teste.ate;
    else if (licTesteEquipeAtivo()) fim = licTesteEquipeAte();
    if (!fim) return;
    var d = licDias(fim);
    if (d > 7) return;
    if (licPaga()) return;                   // já tem licença paga: o cartão do Perfil avisa
    licTesteAvisado = true;
    var quem = (u.papel === "admin") ? "Seu teste" : "O teste da equipe";
    var txt = d < 0
        ? (u.papel === "admin"
            ? "Seu teste de 15 dias terminou. Escolha uma licença para continuar usando."
            : "O teste de 15 dias da equipe terminou. Fale com o líder para liberar o aplicativo.")
        : quem + " grátis termina em " + (d === 0 ? "hoje" : d + (d === 1 ? " dia" : " dias")) +
          (u.papel === "admin" ? ". Escolha uma licença no Perfil > Licença." : ".");
    // na tela de login (o toast fica atrás do bloqueio da licença) vai para o aviso da tela
    var elErro = $("loginErro");
    if (elErro && $("login") && $("login").classList.contains("on")) {
        elErro.innerHTML = txt;
        elErro.classList.add("on");
        return;
    }
    toast(txt);
}

function licDados() {
    if (!empresa) return null;
    if (!empresa.licenca || typeof empresa.licenca !== "object") return null;
    return empresa.licenca;
}

// Dias que faltam (negativo = venceu há N dias). Sem licença paga, olha o teste.
// O teste do líder vale para todos: o técnico também vê os dias que restam.
function licDiasRestantes() {
    var l = licDados();
    if (l && l.ate) return licDias(l.ate);
    var u = (typeof user === "function") ? user() : null;
    if (u && u.papel === "admin" && licTesteDe(u)) return licDias(licTesteDe(u));
    if (licTesteEquipeAtivo()) return licDias(licTesteEquipeAte());
    return null;
}

// "ativa" | "vencendo" (7 dias ou menos) | "vencida" | "sem"
function licSituacao() {
    var l = licDados();
    if (!l || !l.ate) {
        var u = (typeof user === "function") ? user() : null;
        var fimTeste = "";
        if (u && u.papel === "admin" && licTesteDe(u)) fimTeste = licTesteDe(u);
        else if (licTesteEquipeAtivo()) fimTeste = licTesteEquipeAte();
        if (fimTeste) {
            var dt = licDias(fimTeste);
            if (dt < 0) return "vencida";
            return dt <= 7 ? "vencendo" : "ativa";
        }
        return "sem";
    }
    var d = licDiasRestantes();
    if (d < 0) return "vencida";
    if (d <= 7) return "vencendo";
    return "ativa";
}

/* Licença paga valendo (não conta o teste) */
function licPaga() {
    var d = licDiasRestantes();
    var l = licDados();
    return !!(l && l.ate) && d !== null && d >= 0;
}

function licAtiva() {
    var s = licSituacao();
    if (s === "ativa" || s === "vencendo") return true;
    // Teste do líder valendo libera a equipe inteira (técnicos e compras)
    return licTesteEquipeAtivo();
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

// O DEV libera o app do cliente por dentro (sem código) — útil em teste.
// `dias` é livre: o DEV digita quantos dias quiser. O limite de 12 meses existe
// só para o código de licença; aqui é liberação manual, então não se aplica.
function licLiberarDireto(meses, dias) {
    if (!ehDev()) { toast("Só o DEV libera a licença"); return; }
    // Compatibilidade: quem chamar só com meses continua funcionando
    var qtdDias;
    if (dias == null) qtdDias = Math.round((Number(meses) || 1) * LIC_DIAS_MES);
    else qtdDias = Math.round(Number(dias) || 0);
    qtdDias = Math.max(1, Math.min(36500, qtdDias));   // até 100 anos
    var l = licDados() || {};
    var hojeD = dataDe(hoje());
    var base = hojeD;
    if (l.ate) {
        var fim = dataDe(l.ate);
        if (fim > hojeD) base = fim;
    }
    empresa.licenca = {
        ate: iso(new Date(base.getTime() + qtdDias * 86400000)),
        dias: qtdDias,                                  // dias somados nesta liberação
        meses: Math.max(1, Math.round(qtdDias / LIC_DIAS_MES)),  // só para a barra de progresso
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

/* Chamada antes de abrir o app e em cada redesenho. Recebe o usuário que está
   entrando (opcional) para começar o teste de 15 dias quando for um líder novo. */
function licConferir(quem) {
    var u = quem || ((typeof user === "function") ? user() : null);
    // Líder novo (primeiro acesso ou criado pelo DEV): ganha 15 dias de teste
    if (u && u.papel === "admin" && licIniciarTeste(u)) {
        toast("Teste de 15 dias liberado ✔ Aproveite o aplicativo");
    }
    licAplicar();
    if (licAtiva() || licPodeEntrar()) { licGarantirLiberado(); licAvisoTeste(); return false; }
    // Teste vencido: a própria tela de bloqueio já explica; não repete em aviso
    licTesteAvisado = true;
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
    var u = (typeof user === "function") ? user() : null;
    var quem = (empresa && empresa.nome) ? empresa.nome : "este aplicativo";
    var testeVenceu = !!(u && u.papel === "admin" && u.teste && u.teste.ate && licDias(u.teste.ate) < 0);
    var ehEquipe = !!u && u.papel !== "admin" && u.papel !== "dev";
    var venceu;
    if (l && l.ate) {
        venceu = "A licença de <b>" + esc(quem) + "</b> venceu em <b>" + fmtData(l.ate) + "</b>.";
    } else if (testeVenceu) {
        venceu = "O <b>teste de 15 dias</b> terminou em <b>" + fmtData(u.teste.ate) + "</b>.";
    } else if (quem === "este aplicativo") {
        venceu = "O <b>teste de 15 dias</b> deste aplicativo terminou e <b>nenhuma licença</b> foi ativada.";
    } else {
        venceu = "O <b>teste de 15 dias</b> de <b>" + esc(quem) + "</b> terminou e nenhuma licença foi ativada.";
    }
    // Técnico/Compras não libera licença: quem libera é o líder
    var pedido = ehEquipe
        ? '<p class="lic-txt">Peça ao <b>líder da equipe</b> para ativar a licença. ' +
              'Assim que ele liberar, você volta a entrar normalmente.</p>'
        : '<p class="lic-txt">Para continuar usando, escolha uma das licenças abaixo. ' +
              'Depois de pagar, você recebe o <b>código de licença</b> e libera o aplicativo.</p>';
    box.innerHTML =
        '<div class="lic-card">' +
            '<div class="lic-ico"><i class="fa-solid fa-lock"></i></div>' +
            '<h2>Aplicativo bloqueado</h2>' +
            '<p class="lic-txt">' + venceu + '</p>' +
            pedido +
            (ehEquipe ? '' : '<div class="lic-precos">' + licTabelaPrecos() + '</div>') +
            (ehEquipe ? '' : '<button class="btn-pri cheio" onclick="licPedirCodigo()"><i class="fa-solid fa-key"></i> Já tenho o código de licença</button>') +
            '<button class="btn-sec cheio" onclick="licEntrarBloqueio()"><i class="fa-solid fa-user"></i> Entrar na minha conta</button>' +
            (ehEquipe ? '' : '<div class="lic-contato" id="licContato">' + licContatoHTML() + '</div>') +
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

/* Cartão da licença no Perfil do líder (e aviso simples para o técnico).
   No perfil do DEV ele NÃO aparece: quem cobra a mensalidade é o DEV, então ele
   usa o painel Ferramentas DEV > Licença do cliente (sem "Contratar" para si). */
function renderLicenca() {
    var box = $("licCard");
    if (!box) return;
    var u = user();
    var ehEquipe = !!u && !ehLider() && !ehDev();
    var mostrar = !!u && !ehDev();
    box.style.display = mostrar ? "block" : "none";
    if (!mostrar) return;

    // Técnico/Compras: só vê quantos dias de teste a equipe ainda tem (não ativa licença)
    if (ehEquipe) {
        var fimEq = licTesteEquipeAte();
        var sEq = licSituacao();
        var corEq = sEq === "ativa" ? "ok" : (sEq === "vencendo" ? "aviso" : "ruim");
        box.innerHTML = '<div class="form-titulo"><i class="fa-solid fa-id-card-clip"></i> Licença do aplicativo</div>' +
            '<div class="lic-linha ' + corEq + '"><b>' + (sEq === "vencendo" ? "Teste da equipe terminando" : "Teste da equipe") + '</b>' +
            '<small>' + (fimEq
                ? (licDias(fimEq) < 0
                    ? "O teste de 15 dias da equipe terminou. Fale com o líder para liberar o aplicativo."
                    : "Teste grátis até <b>" + fmtData(fimEq) + "</b> · faltam <b>" + licDias(fimEq) +
                      (licDias(fimEq) === 1 ? " dia" : " dias") + "</b>.")
                : "Nenhum teste ativo. Fale com o líder da equipe.") + '</small></div>';
        return;
    }

    var s = licSituacao(), d = licDiasRestantes(), l = licDados();
    var emTeste = !!(u && u.papel === "admin" && licTesteDe(u)) && !licPaga();
    var dataFim = emTeste ? licTesteDe(u) : ((l && l.ate) ? l.ate : "");
    var cor = s === "ativa" ? "ok" : (s === "vencendo" ? "aviso" : (s === "vencida" ? "ruim" : "sem"));
    var titulo = emTeste
        ? (s === "vencida" ? "Teste de 15 dias terminado" : (s === "vencendo" ? "Teste de 15 dias terminando" : "Teste de 15 dias"))
        : (s === "sem" ? "Sem licença ativa"
            : (s === "vencida" ? "Licença vencida" : (s === "vencendo" ? "Licença vencendo" : "Licença ativa")));
    var linha = "";
    if (emTeste) {
        if (d < 0) {
            linha = "O teste terminou em <b>" + fmtData(dataFim) + "</b>. " +
                    "Para continuar usando, escolha uma das licenças abaixo.";
        } else if (d === 0) {
            linha = "O teste termina <b>hoje</b> (" + fmtData(dataFim) + "). Escolha uma licença para não parar.";
        } else {
            linha = "Teste grátis até <b>" + fmtData(dataFim) + "</b> · faltam <b>" +
                    d + (d === 1 ? " dia" : " dias") + "</b>.";
        }
    } else if (s === "sem") {
        linha = "Ative o código recebido do DEV para liberar o aplicativo.";
    } else if (d < 0) {
        linha = "Venceu em <b>" + fmtData(dataFim) + "</b> (há " + Math.abs(d) + (Math.abs(d) === 1 ? " dia" : " dias") + ").";
    } else if (d === 0) {
        linha = "Vence <b>hoje</b> (" + fmtData(dataFim) + "). Renove para não bloquear.";
    } else {
        linha = "Vence em <b>" + fmtData(dataFim) + "</b> · faltam <b>" + d + (d === 1 ? " dia" : " dias") + "</b>.";
    }

    var barra = "";
    if (dataFim && s !== "sem") {
        var total = emTeste ? LIC_TESTE_DIAS : Math.max(1, (Number(l && l.meses) || 1) * LIC_DIAS_MES);
        var pct = Math.max(0, Math.min(100, Math.round((Math.max(0, d) / total) * 100)));
        barra = '<div class="lic-barra ' + cor + '"><i style="width:' + pct + '%"></i></div>';
    }

    box.innerHTML =
        '<div class="form-titulo"><i class="fa-solid fa-id-card-clip"></i> Licença do aplicativo</div>' +
        '<div class="lic-linha ' + cor + '">' +
            '<b>' + titulo + '</b><small>' + linha + '</small>' + barra +
        '</div>' +
        (emTeste
            ? '<p class="dica" style="margin:8px 0 12px">Teste começou em ' + fmtData(u.teste.de) +
              '. Durante o teste, <b>toda a equipe</b> usa o aplicativo normalmente. Depois dele o aplicativo ' +
              'só abre com uma licença.</p>'
            : (l && l.ate ? '<p class="dica" style="margin:8px 0 12px">Última ativação: ' + fmtData(l.ativada || l.desde) +
                (l.meses ? ' · ' + l.meses + (l.meses === 1 ? ' mês' : ' meses') : '') +
                (l.vezes > 1 ? ' · ' + l.vezes + ' renovações' : '') + '</p>'
                : '<p class="dica" style="margin:8px 0 12px">Contrate com o DEV e ative o código aqui.</p>')) +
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
        (function () {
            var u = user();
            if (!u || u.papel !== "admin" || !u.teste || !u.teste.ate) return "";
            var d = licDias(u.teste.ate);
            return '<div class="lic-resumo" style="margin:0 0 12px">' +
                '<i class="fa-solid fa-gift"></i> ' +
                (d < 0
                    ? 'Seu <b>teste de 15 dias</b> terminou. O aplicativo fica bloqueado até ativar uma licença.'
                    : 'Você está no <b>teste de 15 dias</b> e ainda tem <b>' + d + (d === 1 ? ' dia' : ' dias') +
                      '</b>. Contratando agora, os dias pagos <b>somam</b> ao teste.') +
                '</div>';
        })() +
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
        var fimL = dataDe(l.ate);
        if (fimL > base) base = fimL;
    }
    // Teste ainda valendo: os dias pagos somam ao que resta do teste
    var u = user();
    var emTeste = false;
    if (u && u.teste && u.teste.ate && !(l && l.ate)) {
        var fimT = dataDe(u.teste.ate);
        if (fimT > base) { base = fimT; emTeste = true; }
    }
    var novo = new Date(base.getTime() + meses * LIC_DIAS_MES * 86400000);
    var desc = licDesconto(meses);
    el.innerHTML = '<i class="fa-solid fa-calendar-check"></i> Com <b>' + meses +
        (meses === 1 ? ' mês' : ' meses') + '</b> (' + (meses * LIC_DIAS_MES) + ' dias), a licença vai até <b>' +
        fmtData(iso(novo)) + '</b>' +
        ((l && l.ate && dataDe(l.ate) > dataDe(hoje())) || emTeste ? ' (somando o tempo que resta)' : '') +
        '<br><b>Valor: ' + licDinheiro(licPreco(meses)) + '</b>' +
        (desc
            ? ' <s>' + licDinheiro(licPrecoCheio(meses)) + '</s> · desconto de ' + desc + '% (economize ' + licDinheiro(licEconomia(meses)) + ')'
            : ' (' + meses + ' × ' + licPrecoTexto(1) + ')');
}

/* ---------- 5. LADO DO DEV (Painel) ---------- */

var licSeqDev = 0;   // número de controle do último código gerado

// Linha do teste de 15 dias no painel do DEV (quem testou, até quando)
function licTesteTextoDev() {
    var com = (usuarios || []).filter(function (u) { return u && u.teste && u.teste.de; });
    if (!com.length) return '<br>Teste: <b>ainda não usado</b> (o próximo líder novo ganha 15 dias)';
    var txt = com.map(function (u) {
        var d = licDias(u.teste.ate);
        return '<b>' + esc(u.nome) + '</b>: ' + fmtData(u.teste.de) + ' a ' + fmtData(u.teste.ate) +
            (d < 0 ? ' (terminou)' : ' (faltam ' + d + ' dia(s))');
    }).join('<br>');
    return '<br>Teste (vale para a equipe toda): ' + txt;
}

/* O DEV libera/estende o teste de 15 dias de um líder sem precisar de código.
   Serve para quando o cliente está na fase de teste e a equipe precisa entrar. */
function devLicEstenderTeste(dias) {
    if (!ehDev()) { toast("Só o DEV libera o teste"); return; }
    dias = Math.max(1, Math.min(365, Number(dias) || LIC_TESTE_DIAS));
    var dono = null;
    (usuarios || []).forEach(function (u) {
        if (u && u.papel === "admin" && u.teste && u.teste.de && !dono) dono = u;
    });
    if (!dono) {
        (usuarios || []).forEach(function (u) {
            if (u && u.papel === "admin" && !dono) dono = u;
        });
    }
    if (!dono) { toast("Não há líder cadastrado para testar"); return; }
    // Conta a partir de hoje ou do fim atual (o que for maior): nunca encurta o teste
    var base = dataDe(hoje());
    if (dono.teste && dono.teste.ate) {
        var fim = dataDe(dono.teste.ate);
        if (fim > base) base = fim;
    }
    dono.teste = {
        de: (dono.teste && dono.teste.de) ? dono.teste.de : hoje(),
        ate: iso(new Date(base.getTime() + dias * 86400000))
    };
    if (!empresa.licenca) empresa.licenca = { teste: true, desde: hoje() };
    salvar();
    try { abrirDevLicencas(); } catch (e) {}
    toast("Teste liberado para " + dono.nome + " + " + dias + " dia(s) ✔ A equipe toda pode usar");
}

// O DEV apaga o teste: o próximo líder novo deste app ganha 15 dias outra vez
function devLicZerarTeste() {
    if (!ehDev()) { toast("Só o DEV apaga o teste"); return; }
    pedirConfirmacao({
        ic: "fa-rotate-left", tipo: "azul", titulo: "Apagar o teste?", sim: "Sim, apagar", nao: "Cancelar",
        texto: 'O histórico do <b>teste de 15 dias</b> será apagado. O próximo líder criado (ou o líder ' +
               'que ainda estiver sem teste) ganha 15 dias de teste novamente.'
    }, function () {
        (usuarios || []).forEach(function (u) { if (u && u.teste) delete u.teste; });
        salvar();
        try { abrirDevLicencas(); } catch (e) {}
        toast("Teste apagado: o próximo líder ganha 15 dias");
    });
}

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
                licTesteTextoDev() +
                '<br>Contato do DEV no app: ' + esc(dev.contato || "—") + ' · ' + esc(dev.tel || "—") + '</p>' +
            (l && l.ultimoCodigo ? '<p class="dica">Último código usado: <b>' + esc(l.ultimoCodigo) + '</b></p>' : '') +
            '<div class="dev-grade" style="margin-top:8px">' +
                '<button class="btn-sec" onclick="devLicEstenderTeste(15)">+15 dias de teste</button>' +
                '<button class="btn-sec" onclick="devLicEstenderTeste(30)">+30 dias de teste</button>' +
            '</div>' +
            '<p class="dica" style="margin:6px 0 0">O teste libera o aplicativo para o líder <b>e para toda a equipe</b> dele.</p>' +
            (licTemTeste() ? '<button class="btn-sec cheio" style="margin-top:8px" onclick="devLicZerarTeste()">' +
                '<i class="fa-solid fa-rotate-left"></i> Apagar o teste (cliente pode testar de novo)</button>' : '') +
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
            '<p class="dica">Para teste ou quando o cliente já pagou e você está no aparelho dele. ' +
                'Digite quantos <b>dias</b> quiser: eles são <b>somados</b> ao tempo que ainda resta.</p>' +
            '<div class="lic-linha ' + (l && l.ate ? (licDias(l.ate) < 0 ? "ruim" : (licDias(l.ate) <= 7 ? "aviso" : "ok")) : "aviso") + '" style="margin:0 0 10px">' +
                '<b>' + (l && l.ate
                    ? "Liberado até " + fmtData(l.ate)
                    : "Sem licença ativa agora") + '</b>' +
                '<small id="devLicSituacao">' + (l && l.ate
                    ? (licDias(l.ate) < 0
                        ? "Venceu há " + Math.abs(licDias(l.ate)) + " dia(s) · o cliente está bloqueado"
                        : "Faltam " + licDias(l.ate) + " dia(s) para o cliente · ainda dá para acrescentar")
                    : "O cliente só entra pelo teste de 15 dias, se ainda estiver valendo.") + '</small>' +
                (l && l.ate ? '<div class="lic-barra"><i style="width:' +
                    Math.max(0, Math.min(100, Math.round((Math.max(0, licDias(l.ate)) / Math.max(1, (Number(l.dias) || Number(l.meses) * LIC_DIAS_MES || 30))) * 100))) +
                    '%"></i></div>' : '') +
            '</div>' +
            /* Linha horizontal: campo de dias + botão Aplicar */
            '<div class="lib-linha">' +
                '<label class="lib-campo">' +
                    '<span>Dias</span>' +
                    '<input type="number" id="devLibDias" min="1" max="36500" step="1" value="30" inputmode="numeric" ' +
                        'oninput="devLibConferirDigito()" onkeydown="if(event.key===\'Enter\'){event.preventDefault();devLibAplicar();}">' +
                '</label>' +
                '<button class="btn-pri" id="devLibAplicar" onclick="devLibAplicar()">' +
                    '<i class="fa-solid fa-check"></i> Aplicar</button>' +
            '</div>' +
            /* Atalhos rápidos opcionais, só para não digitar */
            '<div class="lib-atalhos">' +
                '<button class="btn-sec" onclick="devLibAtalho(7)">7 dias</button>' +
                '<button class="btn-sec" onclick="devLibAtalho(15)">15 dias</button>' +
                '<button class="btn-sec" onclick="devLibAtalho(30)">30 dias</button>' +
                '<button class="btn-sec" onclick="devLibAtalho(365)">1 ano</button>' +
            '</div>' +
            '<p class="dica" id="devLibPrevia" style="margin:8px 0 0">' +
                'Informe os meses para ver até quando o cliente fica liberado.</p>' +
            '<div id="devLibAviso"></div>' +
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

/* Libera DIAS sem código e CONFIRMA na tela.
   O botão fica verde com o pulso, aparece uma faixa "Liberado até ..." mostrando
   a data nova, e o resumo de situação é atualizado no lugar. */
function devLicLiberar(dias, botao) {
    if (!ehDev()) return;
    dias = Math.max(1, Math.min(36500, Math.round(Number(dias) || 1)));
    var antes = licDados() && licDados().ate ? licDados().ate : "";
    var antesDias = antes ? licDias(antes) : null;

    licLiberarDireto(dias, dias);

    var l = licDados() || {};
    var depois = l.ate || "";
    var depoisDias = depois ? licDias(depois) : 0;

    // 1) efeito no botão tocado
    var btn = botao || null;
    if (btn) {
        btn.classList.add("liberou");
        var textoOriginal = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Aplicado';
        btn.disabled = true;
        setTimeout(function () {
            btn.classList.remove("liberou");
            btn.innerHTML = textoOriginal;
            btn.disabled = false;
        }, 1800);
    }

    // 2) faixa de confirmação logo abaixo do campo
    var box = $("devLibAviso");
    if (box) {
        var ganho = (depoisDias != null && antesDias != null && antesDias > 0)
            ? (depoisDias - antesDias)
            : dias;
        box.innerHTML =
            '<div class="liberou-box">' +
                '<div class="liberou-ico"><i class="fa-solid fa-check"></i></div>' +
                '<div><b>+' + devLibTexto(dias) + ' aplicado' + (dias === 1 ? "" : "s") + '!</b>' +
                '<small>Cliente liberado até <b>' + fmtData(depois) + '</b> · ' +
                    depoisDias + (depoisDias === 1 ? " dia" : " dias") + ' restantes' +
                    (ganho > 0 ? ' (+' + ganho + ' dias somados)' : '') + '</small></div>' +
            '</div>';
        box.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    // 3) atualiza a linha de situação no lugar (sem fechar a janela)
    var linha = $("devLicSituacao");
    if (linha) {
        linha.innerHTML = depoisDias < 0
            ? "Venceu há " + Math.abs(depoisDias) + " dia(s) · o cliente está bloqueado"
            : "Faltam " + depoisDias + " dia(s) para o cliente · ainda dá para acrescentar";
        linha.classList.add("valor-mudou");
        setTimeout(function () { linha.classList.remove("valor-mudou"); }, 1700);
    }
    var caixa = document.querySelector(".dev-bloco .lic-linha b");
    if (caixa && depois) caixa.textContent = "Liberado até " + fmtData(depois);

    // o campo continua com o valor digitado, para o DEV somar de novo se quiser
    devLibConferirDigito();

    renderLicenca();
    toast("Liberado até " + fmtData(depois) + " ✔");
}

/* Texto certo no singular/plural: 1 dia, 2 dias, 0 dias... */
function devLibTexto(dias) {
    return dias + (dias === 1 ? " dia" : " dias");
}

/* Lê o campo de dias. Devolve 0 quando está vazio ou inválido. */
function devLibDiasDigitados() {
    var el = $("devLibDias");
    if (!el) return 0;
    var v = Math.round(Number(String(el.value).replace(",", ".")));
    if (!isFinite(v) || v <= 0) return 0;
    return Math.min(36500, v);   // teto de 100 anos, só trava de segurança
}

/* Mostra, enquanto o DEV digita, até quando o cliente ficaria liberado */
function devLibConferirDigito() {
    var el = $("devLibDias");
    var previa = $("devLibPrevia");
    var btn = $("devLibAplicar");
    if (!el) return;

    var dias = devLibDiasDigitados();
    if (btn) btn.disabled = dias === 0;

    if (!previa) return;
    if (!dias) {
        previa.innerHTML = "Informe os dias para ver até quando o cliente fica liberado.";
        return;
    }

    // mesma conta do licLiberarDireto: soma ao que ainda resta
    var l = licDados() || {};
    var hojeD = dataDe(hoje());
    var base = hojeD;
    if (l.ate) {
        var fim = dataDe(l.ate);
        if (fim > hojeD) base = fim;
    }
    var nova = new Date(base.getTime() + dias * 86400000);
    var novosDias = Math.round((nova.getTime() - hojeD.getTime()) / 86400000);

    previa.innerHTML =
        '<i class="fa-solid fa-arrow-right"></i> Liberando <b>' + devLibTexto(dias) + '</b> o cliente fica ' +
        'liberado até <b>' + fmtData(iso(nova)) + '</b>, com <b>' + novosDias +
        (novosDias === 1 ? ' dia</b> pela frente.' : ' dias</b> pela frente.');
}

/* Botão "Aplicar": usa a quantidade de dias que o DEV digitou */
function devLibAplicar() {
    if (!ehDev()) return;
    var dias = devLibDiasDigitados();
    if (!dias) {
        var el = $("devLibDias");
        if (el) { el.classList.add("invalido"); el.focus(); }
        toast("Digite a quantidade de dias");
        return;
    }
    var el2 = $("devLibDias");
    if (el2) el2.classList.remove("invalido");
    devLicLiberar(dias, $("devLibAplicar"));
}

/* Atalhos: preenchem o campo e já mostram a prévia (não aplicam sozinhos) */
function devLibAtalho(dias) {
    var el = $("devLibDias");
    if (!el) return;
    el.value = String(dias);
    el.classList.remove("invalido");
    devLibConferirDigito();
}

function devLicZerar() {
    if (!ehDev()) return;
    pedirConfirmacao({
        ic: "fa-lock", titulo: "Bloquear o aplicativo?", sim: "Sim, bloquear", nao: "Cancelar",
        texto: 'A licença deste cliente será apagada e o app fica <b>bloqueado</b> até receber um código novo. ' +
               'Só o DEV continua entrando. O <b>teste de 15 dias não volta</b> (use "Apagar o teste" se quiser liberar outro teste).'
    }, function () {
        if (empresa && empresa.licenca) delete empresa.licenca;
        salvar();
        licAplicar();
        renderLicenca();
        fecharOS();
        toast("Licença apagada: app bloqueado para o cliente");
    });
}
