/* ==========================================
   DEV — super menu, Portão do DEV e contas DEV
   Carregue este arquivo DEPOIS do script.js.

   Regras (não mudar sem revisar):
   - Ninguém da equipe vê o painel do DEV: ele só aparece no Perfil de quem
     entrou com o papel "dev".
   - O líder NUNCA cria conta DEV: o seletor "Acesso" da tela Equipe e do editor
     de perfil não tem a opção DEV, e a função addTecnico/salvarEditor recusa.
   - Conta DEV só nasce pelo "Portão do DEV", escondido na tela de login
     (20 toques no logo da empresa), com o código do DEV.
   - O código não fica escrito no app: fica em localStorage "mc_dev_codigo"
     (deste aparelho). Se o banco já tiver um DEV cadastrado, o código guardado
     na empresa (empresa.dev) vale em qualquer aparelho.
   - O líder também perde o "Dados e backup" e o "Trocar o banco": essas telas
     ficaram só para o DEV.
   ========================================== */

/* ---------- 1. CÓDIGO DO DEV ---------- */

function devSelo() {
    // resumo do código (não mostra o código, só confere se é o mesmo)
    var s = String(devCodigoAtual() || "");
    if (!s) return "";
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
    var t = "0000" + h;
    return "C" + t.slice(-5);
}

function devCodigoLocal() {
    try { return String(localStorage.getItem("mc_dev_codigo") || ""); } catch (e) { return ""; }
}

function devCodigoDoBanco() {
    return (empresa && empresa.dev && typeof empresa.dev === "object") ? String(empresa.dev.codigo || "") : "";
}

// O código que vale neste aparelho: o do banco primeiro, depois o deste aparelho
function devCodigoAtual() {
    return devCodigoDoBanco() || devCodigoLocal();
}

// Já existe alguém com papel DEV na equipe?
function devExisteConta() {
    return usuarios.some(function (u) { return u && u.papel === "dev"; });
}

// Confere o que a pessoa digitou (aceita maiúsculas/minúsculas e espaços sobrando)
function devCodigoConfere(txt) {
    var t = normalizarCodigoDev(txt);
    if (!t) return false;
    // 1) a senha padrão do DEV vale em todos os apps que ele vende. Fica ANTES do
    //    código guardado de propósito: um código trocado antigo neste banco não
    //    pode trancar o DEV fora depois de uma atualização.
    if (t === normalizarCodigoDev(CODIGO_DEV)) return true;
    var guardado = normalizarCodigoDev(devCodigoAtual());
    if (guardado) return t === guardado;
    return false;
}

function normalizarCodigoDev(t) {
    return String(t == null ? "" : t).replace(/\s+/g, "").toUpperCase();
}

// Troca a senha (só o DEV logado). Guarda na empresa (vale em todos os aparelhos)
// e neste aparelho. A senha padrão (CODIGO_DEV) continua valendo sempre.
function devTrocarCodigo() {
    if (!ehDev()) { toast("Só o DEV pode trocar a senha"); return; }
    pedirValor({
        ic: "fa-key", titulo: "Senha do DEV",
        sim: "Trocar senha", nao: "Cancelar",
        texto: 'A senha é pedida quando alguém abre o <b>Portão do DEV</b> ' +
               '(20 toques no logo da tela de login). Use 8 caracteres ou mais. ' +
               'Ela fica guardada no banco e vale em todos os aparelhos.' +
               '<br><br><small>A senha padrão do aplicativo continua funcionando.</small>',
        dica: "Nova senha", valor: "", tipo: "text"
    }, function (v) {
        var novo = normalizarCodigoDev(v);
        if (novo.length < 8) { toast("Use uma senha com 8 caracteres ou mais"); return; }
        fecharDlg();
        if (!empresa.dev || typeof empresa.dev !== "object") empresa.dev = {};
        empresa.dev.codigo = novo;
        empresa.dev.em = Date.now();
        try { localStorage.setItem("mc_dev_codigo", novo); } catch (e) {}
        salvar();
        renderDevUi();
        toast("Senha do DEV atualizada ✔");
    });
}

/* ---------- 2. PORTÃO DO DEV (na tela de login) ---------- */

/* Aviso dentro da janela do Portão. O toast fica atrás da tela de bloqueio da
   licença, então a senha errada precisa aparecer no próprio campo branco. */
function avisoDev(msg) {
    var d = $("dlgConf");
    var campo = d && d.querySelector(".dlg-campo");
    var erro = d && d.querySelector(".dlg-erro-primeiro");
    if (d && campo && !erro) {
        erro = document.createElement("div");
        erro.className = "dlg-erro-primeiro";
        campo.parentNode.insertBefore(erro, campo.nextSibling);
    }
    if (erro) erro.textContent = msg;
    if (campo) {
        campo.value = "";
        campo.classList.add("invalido");
        setTimeout(function () { campo.classList.remove("invalido"); }, 1200);
        try { campo.focus(); } catch (e) {}
    }
    if (!campo) toast(msg);
}

// Confirmação do código no Portão: libera o app neste aparelho mesmo com a
// licença vencida (o DEV precisa entrar para renovar). Vale só nesta aba/sessão.
var devSessaoPortao = 0;

// Código do DEV conferido nesta abertura do app (Portão do login)
var devPortaoOk = false;

// 20 toques no logo da empresa abrem o Portão do DEV (ninguém da equipe sabe
// disso). Cada toque pode vir até 2,5 s depois do anterior: cansar a mão não
// perde a conta. Passou mais tempo que isso, a contagem recomeça.
var DEV_TOQUES_LOGO = 20;

function devToqueLogin() {
    var ag = Date.now();
    if (!devToquesLogin || ag - devToquesLogin.ultimo > 2500) devToquesLogin = { n: 0, ultimo: ag };
    devToquesLogin.n++;
    devToquesLogin.ultimo = ag;
    // Faltando 5 toques, o app dá uma dica discreta: ninguém da equipe chega
    // nessa contagem sem querer.
    if (devToquesLogin.n === DEV_TOQUES_LOGO - 5) toast("Faltam 5 toques");
    if (devToquesLogin.n < DEV_TOQUES_LOGO) return;
    devToquesLogin = null;
    abrirPortaoDev();
}

function abrirPortaoDev() {
    var devs = usuarios.filter(function (u) { return u && u.papel === "dev"; });
    var quem = devs.length ? devs.map(function (u) { return esc(u.nome); }).join(", ") : "";

    // Sempre o mesmo caminho: a janela do app (camada 10001, na frente da tela de
    // licença). Antes, com a licença vencida, caía em devPortaoBloqueio() e a tela
    // "Acesso do DEV" abria outro formulário, confundindo quem só queria o código.
    pedirValor({
        ic: "fa-code", titulo: "Portão do DEV",
        sim: "Entrar", nao: "Sair",
        texto: 'Área reservada a quem cuida do aplicativo.<br><br>' +
               (quem
                    ? '<b>Conta DEV deste banco:</b> ' + quem + '<br>Digite a <b>senha do DEV</b> para entrar ' +
                      'na conta, criar outra conta DEV ou abrir o banco de dados.'
                    : 'Ainda não existe conta DEV neste banco. Digite a <b>senha do DEV</b> para ' +
                      '<b>criar a primeira</b>.') +
               '<br><br><small>A conta DEV fica oculta da equipe: ninguém a vê na lista de usuários.</small>',
        dica: "Senha do DEV", valor: "", tipo: "text"
    }, function (v) {
        if (!devCodigoConfere(v)) {
            avisoDev("Senha do DEV incorreta");
            return;
        }
        fecharDlg();
        devPortaoGuardarCodigo(v);
        // Confirmação do código já libera o app neste aparelho (o DEV precisa entrar
        // mesmo com a licença vencida, para renovar)
        if (typeof devSessaoPortao !== "undefined") devSessaoPortao = Date.now();
        abrirModoDev();
        if (typeof licAplicar === "function") licAplicar();
    });
}

/* Portão do DEV com o app bloqueado pela licença.
   ATENÇÃO: hoje `abrirPortaoDev()` não chama mais esta tela (ela confundia, tinha
   dois campos). Continua aqui só como reserva. Ela exige a senha padrão do DEV
   junto com a senha de 4 números da conta. */
function devPortaoBloqueio(devs) {
    var box = $("licBloqueio");
    if (!box) return;
    devs = devs || usuarios.filter(function (u) { return u && u.papel === "dev"; });
    var quem = devs.length ? devs.map(function (u) { return esc(u.nome); }).join(", ") : "";

    box.innerHTML =
        '<div class="lic-card">' +
            '<div class="lic-ico dev"><i class="fa-solid fa-code"></i></div>' +
            '<h2>Portão do DEV</h2>' +
            '<p class="lic-txt">Área reservada a quem cuida do aplicativo.<br>' +
                (quem ? '<b>DEV deste banco:</b> ' + quem
                      : 'Ainda não existe conta DEV neste banco: a senha do DEV cria a primeira.') +
            '</p>' +

            (devs.length
                ? '<label class="campo" style="text-align:left"><span>Entrar como DEV</span>' +
                  '<select id="devPortaoQuem">' +
                      devs.map(function (u) {
                          return '<option value="' + u.id + '">' + esc(u.nome) + '</option>';
                      }).join("") +
                  '</select></label>' +
                  '<label class="campo" style="text-align:left"><span>Senha do DEV (4 números)</span>' +
                  '<input type="password" id="devPortaoSenha" inputmode="numeric" maxlength="4" placeholder="••••"></label>' +
                  '<button class="btn-pri cheio" onclick="devPortaoEntrar()"><i class="fa-solid fa-right-to-bracket"></i> Entrar na conta DEV</button>'
                : "") +

            '<label class="campo" style="text-align:left;margin-top:12px"><span>Senha do DEV</span>' +
            '<input type="text" id="devPortaoCodigo" placeholder="Senha do DEV" autocomplete="off"></label>' +
            '<button class="btn-sec cheio" onclick="devPortaoCodigoOk()"><i class="fa-solid fa-user-shield"></i> ' +
                (devs.length ? 'Criar outra conta DEV' : 'Criar a primeira conta DEV') + '</button>' +
            '<button class="btn-sec cheio" onclick="devPortaoBanco()"><i class="fa-solid fa-right-left"></i> Trocar o banco deste aparelho</button>' +
            '<button class="btn-sec cheio" onclick="licGarantirFechado()"><i class="fa-solid fa-xmark"></i> Fechar e ver a tela de licença</button>' +
            '<p class="dica" style="margin:14px 0 0">A senha é a mesma do Portão do login (20 toques no logo). ' +
                'O líder não vê nada disto.</p>' +
        '</div>';

    box.classList.add("on");

    // Enter no campo de senha entra
    var sen = $("devPortaoSenha");
    if (sen) {
        sen.addEventListener("keydown", function (ev) {
            if (ev.key === "Enter") devPortaoEntrar();
        });
        sen.focus();
    }
    var cod = $("devPortaoCodigo");
    if (cod && !devs.length) cod.focus();
}

// "Entrar na conta DEV" pela tela de bloqueio
function devPortaoEntrar() {
    var sel = $("devPortaoQuem"), sen = $("devPortaoSenha");
    var u = userPorId(Number((sel || {}).value));
    if (!u || u.papel !== "dev") { toast("Conta DEV não encontrada"); return; }
    var pin = String((sen || {}).value || "").replace(/\D/g, "");
    if (pin !== String(u.pin)) {
        toast("Senha incorreta");
        if (sen) { sen.value = ""; sen.focus(); }
        return;
    }
    // No app bloqueado, o código do DEV deste banco é o que libera o aparelho
    devSessaoPortao = Date.now();
    licGarantirFechado();
    devBancoAberto = null;
    // entra como DEV já "por dentro" do app, sem passar pela trava de licença
    // (o DEV pode entrar com o app vencido: é ele quem renova)
    sessao = u.id;
    iniciarSessao(u.id);
    if (typeof licAplicar === "function") licAplicar();
    toast("Bem-vindo, DEV ✔");
}

// Guarda o código digitado no Portão. Se ele for o de fábrica, não grava nada:
// gravar o código de fábrica "queimava" o código (depois ele deixava de valer).
// A marca de "código confirmado" (devPortaoOk) vale só nesta abertura do app e
// serve para devCriarConta/abrirDevFerramentas saberem que a pessoa digitou o
// código certo. Antes, `devCodigoGuardado` nunca era preenchido com o código de
// fábrica e "Criar a primeira conta DEV" respondia "Confirme o código do DEV
// primeiro" logo depois de a pessoa ter feito isso.
function devPortaoGuardarCodigo(txt) {
    var t = normalizarCodigoDev(txt);
    devCodigoGuardado = (t === normalizarCodigoDev(CODIGO_DEV)) ? "" : t;
    devPortaoOk = true;
}

// "Criar conta DEV" pela tela de bloqueio: exige o código do DEV
function devPortaoCodigoOk() {
    var cod = $("devPortaoCodigo");
    if (!devCodigoConfere((cod || {}).value)) { toast("Senha do DEV incorreta"); return; }
    devPortaoGuardarCodigo((cod || {}).value);
    devSessaoPortao = Date.now();
    licGarantirFechado();
    devCriarConta();
}

// "Trocar o banco" pela tela de bloqueio
function devPortaoBanco() {
    devSessaoPortao = Date.now();
    licGarantirFechado();
    devAbrirBanco();
}

// Depois da senha certa: o que o DEV quer fazer nesta tela
function abrirModoDev() {
    var devs = usuarios.filter(function (u) { return u && u.papel === "dev"; });
    var h = '<div class="sheet-alca"></div><h2><i class="fa-solid fa-code"></i> Portão do DEV</h2>' +
        '<p class="dica" style="margin:0 0 14px">Senha confirmada. Escolha o que fazer:</p>' +
        '<div class="dev-portao">' +
        (devs.length
            ? '<button class="btn-pri cheio" onclick="fecharOS();devEntrarComo(' + devs[0].id + ')"><i class="fa-solid fa-right-to-bracket"></i> Entrar como ' + esc(devs[0].nome) + ' (DEV)</button>'
            : '<button class="btn-pri cheio" onclick="devCriarConta()"><i class="fa-solid fa-user-shield"></i> Criar a primeira conta DEV</button>') +
        (devs.length
            ? '<button class="btn-sec cheio" onclick="devCriarConta()"><i class="fa-solid fa-user-plus"></i> Criar outra conta DEV</button>'
            : "") +
        '<button class="btn-sec cheio" onclick="fecharOS();devAbrirBanco()"><i class="fa-solid fa-right-left"></i> Trocar o banco de dados deste aparelho</button>' +
        '<button class="btn-sec cheio" onclick="fecharOS()"><i class="fa-solid fa-xmark"></i> Fechar</button>' +
        '</div>' +
        '<p class="dica" style="margin:14px 0 0"><i class="fa-solid fa-lock"></i> A conta DEV fica oculta da equipe e ' +
        'o líder não tem como criar outra: a opção DEV não existe nos seletores de acesso.</p>';
    $("sheet").innerHTML = h;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
}

// Entra direto na conta DEV (pede a senha antes, para ninguém entrar sem saber)
function devEntrarComo(id) {
    var u = userPorId(id);
    if (!u || u.papel !== "dev") { toast("Conta DEV não encontrada"); return; }
    pedirValor({
        ic: "fa-key", titulo: "Senha do DEV", sim: "Entrar", nao: "Cancelar",
        texto: 'Digite a senha de <b>' + esc(u.nome) + '</b> para abrir o app.',
        dica: "Senha", valor: "", tipo: "password"
    }, function (p) {
        var pin = String(p || "").replace(/\D/g, "");
        if (pin !== String(u.pin)) { toast("Senha incorreta"); return; }
        fecharDlg();
        iniciarSessao(u.id);
        toast("Bem-vindo, DEV ✔");
    });
}

/* ---------- 3. CRIAR CONTA DEV ---------- */

function devCriarConta() {
    if (!devCodigoGuardado && !devPortaoOk && !ehDev()) { toast("Confirme o código do DEV primeiro"); return; }
    pedirValor({
        ic: "fa-user-shield", titulo: "Nova conta DEV", sim: "Continuar", nao: "Cancelar",
        texto: 'Crie a conta de quem cuida do aplicativo. Ela entra no app com o <b>nome</b> e uma ' +
               '<b>senha</b> (4 números) e vê o <b>super menu</b> com tudo do líder e as ferramentas de desenvolvimento.' +
               '<br><br>Esta conta fica <b>oculta da equipe</b>: só abre pelos 20 toques no logo da tela de login.',
        dica: "Nome do DEV", valor: "", tipo: "text"
    }, function (v) {
        var nome = String(v || "").trim();
        if (!nome) { toast("Informe o nome"); return; }
        var igual = usuarios.filter(function (u) { return (u.nome || "").toLowerCase() === nome.toLowerCase(); })[0];
        if (igual) { toast("Já existe alguém com esse nome"); return; }
        fecharDlg();
        pedirValor({
            ic: "fa-key", titulo: "Senha do DEV", sim: "Criar conta", nao: "Cancelar",
            texto: 'Digite a senha de <b>4 números</b> para <b>' + esc(nome) + '</b>.',
            dica: "4 números", valor: "", tipo: "password"
        }, function (p) {
            var pin = String(p || "").replace(/\D/g, "");
            if (!/^\d{4}$/.test(pin)) { toast("A senha precisa ter 4 números"); return; }
            fecharDlg();

            usuarios.push({
                id: proximoId(usuarios), nome: nome, papel: "dev", pin: pin,
                funcao: "Desenvolvedor", tel: "", foto: ""
            });
            // guarda a senha do DEV no banco: assim o Portão funciona em qualquer aparelho
            if (!empresa.dev || typeof empresa.dev !== "object") empresa.dev = {};
            if (!empresa.dev.codigo) empresa.dev.codigo = devCodigoGuardado || normalizarCodigoDev(devCodigoAtual());
            empresa.dev.em = Date.now();
            try { localStorage.setItem("mc_dev_codigo", empresa.dev.codigo); } catch (e) {}
            salvar();
            devCodigoGuardado = "";
            devPortaoOk = false;
            fecharOS();

            if (ehDev() || ehAdmin()) {
                renderTudo();
                toast("Conta DEV criada ✔ (escondida da equipe)");
                return;
            }
            // Fora da conta: a conta nova NÃO entra na lista do login (é oculta), e
            // pedir a senha de novo aqui só confundia. Quem confirmou a senha do DEV
            // no Portão já provou ser o dono: entra direto no app.
            devPortaoOk = true;
            renderLogin();
            iniciarSessao(usuarios[usuarios.length - 1].id);
            toast("Conta DEV criada ✔ Você já está dentro do app");
        });
    });
}

/* ---------- 4. TELA DO BANCO (pelo Portão, sem senha de ninguém) ---------- */

function devAbrirBanco() {
    devBancoAberto = { em: Date.now() };
    // o Portão do DEV sempre fura o bloqueio de licença neste aparelho
    if (typeof licAplicar === "function") licAplicar();
    abrirTrocarBanco();
}

/* ---------- 5. PAINEL DO DEV (Perfil) ---------- */

function renderDevUi() {
    var menu = $("menuDev");
    var eu = ehDev();
    document.body.classList.toggle("papel-dev", eu);

    if (menu) menu.style.display = eu ? "block" : "none";
    // Cartões "somente DEV" (banco, recomeço, dados e backup)
    document.querySelectorAll(".so-dev").forEach(function (el) {
        el.style.display = (eu || devBancoAberto) ? "" : "none";
    });

    if (!eu) {
        if ($("devEnvioCard")) $("devEnvioCard").style.display = "none";
        return;
    }

    var eq = usuarios.filter(function (u) { return u.id !== sessao; }).length;
    var devs = usuarios.filter(function (u) { return u.papel === "dev"; }).length;
    var lideres = usuarios.filter(function (u) { return u.papel === "admin"; }).length;
    if ($("mcEquipeDev")) $("mcEquipeDev").textContent = eq + (eq === 1 ? " pessoa · " : " pessoas · ") + devs + " DEV";
    if ($("mcEmpresaDev")) $("mcEmpresaDev").textContent = empresa.nome || "Logo e nome da empresa";
    if ($("mcSetoresDev")) $("mcSetoresDev").textContent = setores.length + (setores.length === 1 ? " setor" : " setores") + " · " + lideres + (lideres === 1 ? " líder" : " líderes");
    if ($("mcDadosDev")) {
        $("mcDadosDev").textContent = ordens.length + " OS · " + estoque.length + " materiais · banco " + bancoRotulo();
    }
    // Licença: no painel do DEV mostra a situação do cliente
    if ($("mcLicDev") && typeof licSituacao === "function") {
        var sl = licSituacao(), dl = licDiasRestantes();
        var ld = licDados();
        $("mcLicDev").textContent = sl === "sem" ? "Sem licença · app bloqueado"
            : (dl < 0 ? "Vencida em " + fmtData(ld.ate) + " · bloqueado"
                : "Até " + fmtData(ld.ate) + " · " + dl + (dl === 1 ? " dia" : " dias"));
        $("mcLicDev").classList.toggle("alerta", sl !== "ativa");
    }
    if ($("devEnvioCard")) $("devEnvioCard").style.display = "none";
}

/* Janela "Ferramentas DEV" (aberta pelo painel do DEV) */
function abrirDevFerramentas() {
    if (!ehDev()) { toast("Só o DEV abre as ferramentas"); return; }

    var devs = usuarios.filter(function (u) { return u.papel === "dev"; });
    var cupo = empresa && empresa.dev && empresa.dev.em ? fmtTs(empresa.dev.em) : "—";

    var h = '<div class="sheet-alca"></div><h2><i class="fa-solid fa-screwdriver-wrench"></i> Ferramentas DEV</h2>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-id-card-clip"></i> Licença do cliente</h4>' +
            '<p class="dica">Gere o código de 1 a 12 meses, veja a validade e bloqueie o app quando vencer.</p>' +
            '<button class="btn-pri cheio" onclick="fecharOS();abrirDevLicencas()"><i class="fa-solid fa-id-card-clip"></i> Abrir licença do cliente</button>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-right-left"></i> Banco de dados</h4>' +
            '<p class="dica">Em uso: <b>' + esc(bancoRotulo()) + '</b>' +
                ((typeof mcBanco !== "undefined" && mcBanco) ? " (escolhido neste aparelho)" : " (o do supabase.js)") + '</p>' +
            '<button class="btn-sec cheio" onclick="abrirTrocarBanco()"><i class="fa-solid fa-link"></i> Trocar o banco deste aparelho</button>' +
            '<button class="btn-sec cheio" onclick="abrirDadosConexao()"><i class="fa-solid fa-plug-circle-check"></i> Diagnóstico da conexão</button>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-key"></i> Senha do DEV</h4>' +
            '<p class="dica">A senha é pedida no <b>Portão do DEV</b> (20 toques no logo da tela de login). ' +
                'Selo da senha em uso: <b>' + esc(devSelo() || "—") + '</b>' +
                (devCodigoDoBanco() ? ' · guardada no banco (vale em todos os aparelhos)' : ' · guardada neste aparelho') +
                '.<br>A senha padrão do aplicativo continua valendo sempre. Última troca: ' + esc(cupo) + '</p>' +
            '<button class="btn-sec cheio" onclick="devTrocarCodigo()"><i class="fa-solid fa-key"></i> Trocar a senha do DEV</button>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-users-gear"></i> Contas DEV</h4>' +
            '<p class="dica">' + (devs.length
                ? devs.map(function (u) { return '<b>' + esc(u.nome) + '</b> (id ' + u.id + ')'; }).join(", ")
                : "Nenhuma conta DEV neste banco.") + '</p>' +
            '<button class="btn-sec cheio" onclick="fecharOS();devCriarConta()"><i class="fa-solid fa-user-plus"></i> Criar conta DEV</button>' +
            '<p class="dica" style="margin:8px 0 0">Contas DEV ficam <b>ocultas da equipe</b> e só são criadas aqui, com a senha. O líder não tem esta opção.</p>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-broom"></i> Manutenção</h4>' +
            '<button class="btn-sec cheio" onclick="fecharOS();forcarEnvio()"><i class="fa-solid fa-cloud-arrow-up"></i> Forçar envio ao servidor</button>' +
            '<button class="btn-sec cheio" onclick="fecharOS();abrirRelatorios()"><i class="fa-solid fa-file-pdf"></i> Relatórios</button>' +
            '<button class="btn-perigo cheio" onclick="fecharOS();ir(\'p-dados\')"><i class="fa-solid fa-database"></i> Dados, backup e recomeço</button>' +
        '</div>' +

        '<div class="dev-bloco">' +
            '<h4><i class="fa-solid fa-code"></i> Versão</h4>' +
            '<p class="dica">App: <b>' + esc(devVersaoApp()) + '</b> · script.js, supabase.js, dev.js</p>' +
            '<button class="btn-sec cheio" onclick="fecharOS();location.reload()"><i class="fa-solid fa-rotate-right"></i> Recarregar o app</button>' +
        '</div>' +

        '<div class="sheet-acoes"><button class="btn-pri" style="margin-top:0" onclick="fecharOS()">Fechar</button></div>';

    $("sheet").innerHTML = h;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
}

function devVersaoApp() {
    var v = "";
    try { v = String(localStorage.getItem("mc_versao_rodando") || ""); } catch (e) {}
    return v || "—";
}

// Força a leitura + envio de tudo pelo Supabase (sem esperar o ciclo automático)
function forcarEnvio() {
    if (!ehDev()) return;
    toast("Enviando…");
    var p = (typeof sbAtualizar === "function") ? sbAtualizar() : null;
    if (p && typeof p.then === "function") {
        p.then(function () { toast("Sincronização pedida ✔"); })
         .catch(function () { toast("Não foi possível agora"); });
    }
}
