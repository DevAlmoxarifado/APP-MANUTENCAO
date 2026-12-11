/* ==========================================
   EQUIPAMENTOS
   Cadastro de máquinas, com foto e desenho explodido.
   Cada equipamento tem a lista das peças que usa (vinculadas ao estoque).
   No desenho, cada peça recebe um número no ponto onde ela fica.
   Os dados ficam em empresa.equipamentos: já são salvos e sincronizados.
========================================== */
var equipAberto = null;     // id do equipamento aberto na ficha
var equipMarcando = null;   // id da peça aguardando o toque no desenho
var equipTmp = null;        // imagens do formulário de equipamento (antes de salvar)
var equipFormId = null;     // equipamento que está sendo editado no formulário

function equipLista() {
    if (!empresa) empresa = { nome: "", logo: "" };
    if (!Array.isArray(empresa.equipamentos)) empresa.equipamentos = [];
    return empresa.equipamentos;
}

function equipDe(id) {
    id = Number(id);
    return equipLista().filter(function (q) { return q.id === id; })[0];
}

function equipAtual() { return equipAberto ? equipDe(equipAberto) : null; }

function equipPecaDe(q, pid) {
    pid = Number(pid);
    return (q.pecas || []).filter(function (p) { return p.id === pid; })[0];
}

function equipProxNum(q) {
    var m = 0;
    (q.pecas || []).forEach(function (p) { if (Number(p.num) > m) m = Number(p.num); });
    return m + 1;
}

// Situação de uma peça: quanto falta para o equipamento ficar completo
function equipSituacao(p) {
    var e = estItem(p.estId);
    if (!e) return { cls: "off", tx: "Fora do estoque", falta: 0, saldo: 0, e: null };
    var saldo = saldoEstoque(e);
    var pend = pendenteCompra(e.id);
    var falta = arred(Math.max(0, (Number(p.qtd) || 0) - saldo - pend));
    if (falta > 0) return { cls: "off", tx: "Faltam " + fmtQtd(falta), falta: falta, saldo: saldo, e: e };
    if (pend > 0) return { cls: "baixo", tx: "Pedido a chegar", falta: 0, saldo: saldo, e: e };
    return { cls: "ok", tx: "Em estoque", falta: 0, saldo: saldo, e: e };
}

function equipContarFaltas(q) {
    var n = 0;
    (q.pecas || []).forEach(function (p) { if (equipSituacao(p).cls === "off") n++; });
    return n;
}

// Tira o aviso de erro assim que o usuário corrige o campo
function limparErroAoMudar(campoId, bordaId) {
    var c = $(campoId), b = $(bordaId);
    if (!c || !b) return;
    var tira = function () { b.classList.remove("invalido"); };
    c.addEventListener("input", tira);
    c.addEventListener("change", tira);
}

function abrirFolha(h) {
    var _sh = $("sheet");
    var _rolagem = (_sh && _sh.classList.contains("on")) ? _sh.scrollTop : 0;
    $("sheet").innerHTML = h;
    if (_rolagem) _sh.scrollTop = _rolagem;
    $("overlay").classList.add("on");
    $("sheet").classList.add("on");
    document.body.classList.add("folha-aberta");
}

/* Ajusta o quadro do desenho para a imagem inteira caber na tela (sem rolar),
   mantendo a proporção. As marcas ficam certas porque o quadro tem o tamanho exato da imagem. */
function ajustarDesenhoEquip(img) {
    var box = img && img.parentNode;
    if (!box || !img.naturalWidth || !img.naturalHeight) return;
    var pai = box.parentNode;
    var larg = (pai && pai.clientWidth) || box.clientWidth || 300;
    var altMax = Math.max(220, window.innerHeight * (box.classList.contains("marcando") ? 0.8 : 0.68));
    var w = Math.min(larg, altMax * (img.naturalWidth / img.naturalHeight), img.naturalWidth);
    box.style.width = Math.round(w) + "px";
}

function reajustarDesenhosEquip() {
    var l = document.querySelectorAll(".eq-desenho img");
    for (var i = 0; i < l.length; i++) ajustarDesenhoEquip(l[i]);
}
window.addEventListener("resize", reajustarDesenhosEquip);
window.addEventListener("orientationchange", function () { setTimeout(reajustarDesenhosEquip, 250); });

function verDesenhoEquip(id) {
    var q = equipDe(id);
    if (q && q.desenho) verFoto(q.desenho);
}

function verFotoEquip(id) {
    var q = equipDe(id);
    if (q && q.foto) verFoto(q.foto);
}

/* ----- Lista ----- */
function renderEquipamentos() {
    var box = $("equipLista");
    if (!box) return;
    var busca = (($("equipBusca") && $("equipBusca").value) || "").trim().toLowerCase();
    var todos = equipLista();
    var lista = todos.filter(function (q) {
        if (!busca) return true;
        return [q.nome, q.codigo, q.setor].join(" ").toLowerCase().indexOf(busca) !== -1;
    }).sort(porNome);

    if (!lista.length) {
        box.innerHTML = '<div class="vazio" style="padding:18px 0">' + (todos.length
            ? "Nenhum equipamento encontrado."
            : (ehAdmin() ? "Nenhum equipamento cadastrado. Toque em Novo equipamento." : "Nenhum equipamento cadastrado ainda.")) + "</div>";
        return;
    }

    box.innerHTML = lista.map(function (q) {
        var pecas = q.pecas || [];
        var faltas = equipContarFaltas(q);
        var meta = [q.codigo, q.setor].filter(Boolean).map(esc).join(" · ");
        return '<div class="eq-card" onclick="abrirEquip(' + q.id + ')">' +
            '<div class="eq-thumb">' + (q.foto ? '<img src="' + esc(q.foto) + '" alt="">' : '<i class="fa-solid fa-industry"></i>') + '</div>' +
            '<div class="eq-info"><b>' + esc(q.nome) + '</b>' +
                (meta ? '<small>' + meta + '</small>' : '') +
                '<small>' + pecas.length + (pecas.length === 1 ? " peça" : " peças") +
                (faltas ? ' · <span class="eq-falta">' + faltas + ' em falta</span>' : '') + '</small></div>' +
            '<i class="fa-solid fa-chevron-right eq-seta"></i></div>';
    }).join("");
}

function abrirEquip(id) {
    equipAberto = Number(id);
    equipMarcando = null;
    ir("p-equip");
}

/* ----- Ficha: desenho + peças ----- */
function renderEquipFicha() {
    var box = $("equipFicha");
    if (!box) return;
    var q = equipAtual();
    if (!q) { box.innerHTML = '<p class="dica">Equipamento não encontrado.</p>'; return; }

    var adm = ehAdmin();
    var pecas = (q.pecas || []).slice().sort(function (a, b) { return (Number(a.num) || 0) - (Number(b.num) || 0); });
    var faltas = equipContarFaltas(q);
    var meta = [q.codigo, q.setor].filter(Boolean).map(esc).join(" · ");

    var h = '<div class="peca-card">' +
        '<div class="peca-topo">' +
            '<div class="peca-foto' + (q.foto ? " tem" : "") + '"' + (q.foto ? ' onclick="verFotoEquip(' + q.id + ')"' : "") + '>' +
                (q.foto ? '<img src="' + esc(q.foto) + '" alt="Foto do equipamento">' : '<i class="fa-solid fa-industry"></i>') +
            '</div>' +
            '<div class="peca-info">' +
                '<h2>' + esc(q.nome) + '</h2>' +
                '<p class="peca-meta">' + (meta || "Sem código ou setor") + '</p>' +
                '<p class="peca-meta">' + pecas.length + (pecas.length === 1 ? " peça" : " peças") +
                    (faltas ? ' · <span class="eq-falta">' + faltas + ' em falta</span>' : "") + '</p>' +
            '</div>' +
        '</div>';
    if (q.desc) h += '<p class="peca-desc">' + esc(q.desc) + '</p>';

    // Desenho explodido com os números das peças
    h += '<div class="peca-sec"><div class="peca-sec-t"><i class="fa-solid fa-diagram-project"></i> Desenho explodido</div>';
    if (equipMarcando) {
        var mp = equipPecaDe(q, equipMarcando);
        h += '<div class="eq-banner"><i class="fa-solid fa-hand-pointer"></i>' +
            '<span>Toque no desenho onde fica a peça nº <b>' + (mp ? mp.num : "") + '</b>.</span>' +
            '<button class="eq-cancel" onclick="cancelarMarca()">Cancelar</button></div>';
    }
    if (q.desenho) {
        h += '<div class="eq-desenho' + (equipMarcando ? " marcando" : "") + '" onclick="marcarNoDesenho(event)">' +
            '<img src="' + esc(q.desenho) + '" alt="Desenho explodido" draggable="false" onload="ajustarDesenhoEquip(this)">' +
            pecas.filter(function (p) { return p.x != null && p.y != null; }).map(function (p) {
                var s = equipSituacao(p);
                var mk = s.cls === "off" ? "falta" : (s.cls === "baixo" ? "pend" : "ok");
                return '<span class="eq-marc ' + mk + '" style="left:' + p.x + '%;top:' + p.y + '%" onclick="clicMarca(event,' + p.id + ')">' + esc(String(p.num)) + '</span>';
            }).join("") +
        '</div>';
        if (!equipMarcando) {
            h += '<p class="dica" style="margin:8px 0 0">Verde: em estoque · Laranja: pedido a chegar · Vermelho: falta. Toque em um número para ver a peça.</p>';
        }
    } else {
        h += '<p class="peca-vazio">Nenhum desenho cadastrado.' + (adm ? " Toque em Adicionar desenho." : "") + '</p>';
    }
    if (adm) {
        h += '<div class="eq-acoes">' + (q.desenho ? '<button class="btn-sec" onclick="verDesenhoEquip(' + q.id + ')"><i class="fa-solid fa-magnifying-glass-plus"></i> Ampliar desenho</button>' : '') + '<button class="btn-sec" onclick="escolherImagemEquip(\'desenho\', ' + q.id + ')">' +
             '<i class="fa-solid fa-image"></i> ' + (q.desenho ? "Trocar desenho" : "Adicionar desenho") + '</button></div>';
    }
    h += '</div>';

    // Peças que o equipamento usa
    h += '<div class="peca-sec"><div class="peca-sec-t"><i class="fa-solid fa-gears"></i> Peças que este equipamento usa</div>';
    if (!pecas.length) {
        h += '<p class="peca-vazio">Nenhuma peça cadastrada ainda.' + (adm ? " Toque em Adicionar peça." : "") + '</p>';
    } else {
        h += pecas.map(function (p) {
            var s = equipSituacao(p), e = s.e;
            var nome = e ? e.nome : "Peça";
            var cod = e && e.codigo ? e.codigo + " · " : "";
            return '<div class="eq-peca" onclick="abrirComp(' + p.id + ')">' +
                '<span class="eq-num">' + esc(String(p.num)) + '</span>' +
                '<div class="eq-peca-tx"><b>' + esc(nome) + '</b>' +
                    '<small>' + esc(cod) + 'Usa ' + fmtQtd(p.qtd) + ' ' + esc(e ? e.un : "") +
                    ' · Saldo ' + (e ? fmtQtd(s.saldo) : "—") + '</small></div>' +
                '<span class="sit ' + s.cls + '">' + esc(s.tx) + '</span>' +
            '</div>';
        }).join("");
    }
    var linha = "";
    if (adm) linha += '<button class="btn-pri" onclick="formComp(null)"><i class="fa-solid fa-plus"></i> Adicionar peça</button>';
    if (faltas && podeCompras()) {
        linha += '<button class="btn-sec" onclick="solicitarFaltas()"><i class="fa-solid fa-cart-arrow-down"></i> Pedir o que falta (' + faltas + ')</button>';
    }
    if (linha) h += '<div class="eq-acoes">' + linha + '</div>';
    h += '</div>';

    if (adm) {
        h += '<div class="eq-acoes" style="margin-top:18px">' +
            '<button class="btn-sec" onclick="formEquip(' + q.id + ')"><i class="fa-solid fa-pen"></i> Editar equipamento</button>' +
            '<button class="btn-sec" onclick="excluirEquip(' + q.id + ')"><i class="fa-solid fa-trash"></i> Excluir</button>' +
        '</div>';
    }

    h += '</div>';
    box.innerHTML = h;
}

function marcarNoDesenho(ev) {
    if (!equipMarcando) return;
    var q = equipAtual();
    var p = q ? equipPecaDe(q, equipMarcando) : null;
    var box = ev.currentTarget;
    if (!p || !box || !box.getBoundingClientRect) return;
    var r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var x = (ev.clientX - r.left) / r.width * 100;
    var y = (ev.clientY - r.top) / r.height * 100;
    p.x = Math.max(0, Math.min(100, Math.round(x * 10) / 10));
    p.y = Math.max(0, Math.min(100, Math.round(y * 10) / 10));
    equipMarcando = null;
    salvar();
    renderEquipFicha();
    toast("Peça nº " + p.num + " marcada no desenho ✔");
}

// Toque num número do desenho: abre a peça (em modo marcar, o toque vai para o desenho)
function clicMarca(ev, pid) {
    if (equipMarcando) return;
    ev.stopPropagation();
    abrirComp(pid);
}

function cancelarMarca() {
    equipMarcando = null;
    renderEquipFicha();
}

function iniciarMarca(pid) {
    equipMarcando = Number(pid);
    fecharOS();
    renderTudo();
    var d = document.querySelector("#equipFicha .eq-desenho");
    if (d && d.scrollIntoView) d.scrollIntoView({ behavior: "smooth", block: "center" });
}

function abrirComp(pid) {
    var q = equipAtual();
    var p = q ? equipPecaDe(q, pid) : null;
    if (!p) return;
    if (ehAdmin()) { formComp(p.id); return; }
    var s = equipSituacao(p);
    if (s.e) abrirPeca(s.e.id);
}

/* ----- Peça do equipamento (formulário) ----- */
function formComp(pid) {
    if (!ehAdmin()) return;
    var q = equipAtual();
    if (!q) return;
    var p = pid ? equipPecaDe(q, pid) : null;
    if (pid && !p) return;
    var selId = p ? p.estId : null;
    var opts = '<option value="">Selecione a peça</option>' + estoque.slice().sort(porNome).map(function (e) {
        return '<option value="' + e.id + '"' + (e.id === selId ? " selected" : "") + ">" +
            esc(e.nome) + (e.codigo ? " (" + esc(e.codigo) + ")" : "") + "</option>";
    }).join("");
    var qtd = p ? String(p.qtd).replace(".", ",") : "1";
    var num = p ? p.num : equipProxNum(q);

    var h = '<div class="sheet-alca"></div>' +
        '<div class="cad-cab"><button type="button" class="cad-voltar" onclick="fecharOS()" aria-label="Voltar"><i class="fa-solid fa-arrow-left"></i></button>' +
        '<div class="cad-cab-tx"><h2>' + (p ? "Editar peça" : "Nova peça do equipamento") + '</h2><small>' + esc(q.nome) + '</small></div></div>' +
        '<div class="cad-sec"><div class="cad-sec-t"><span class="cad-ic"><i class="fa-solid fa-gears"></i></span>Peça usada</div>' +
            '<label class="campo" id="cEqPeca"><span>Peça do estoque *</span><select id="eqPecaSel">' + opts + '</select><em class="erro">Escolha a peça do estoque.</em></label>' +
            '<div class="linha2">' +
                '<label class="campo" id="cEqQtd"><span>Quantidade por equipamento *</span><input type="text" id="eqPecaQtd" inputmode="decimal" maxlength="8" value="' + qtd + '" placeholder="Ex: 2"><em class="erro">Informe a quantidade.</em></label>' +
                '<label class="campo"><span>Nº no desenho</span><input type="text" id="eqPecaNum" inputmode="numeric" maxlength="4" value="' + esc(String(num)) + '"></label>' +
            '</div>' +
            '<p class="dica" style="margin:0">Se a peça ainda não estiver no estoque, cadastre-a primeiro na tela Estoque.</p>' +
        '</div>';

    h += '<div class="cad-rodape">' +
        (p ? '<button class="cad-excluir" onclick="excluirComp(' + p.id + ')" aria-label="Remover peça"><i class="fa-solid fa-trash"></i></button>'
           : '<button class="btn-sec" onclick="fecharOS()">Cancelar</button>') +
        (p && q.desenho ? '<button class="btn-sec" onclick="iniciarMarca(' + p.id + ')"><i class="fa-solid fa-location-crosshairs"></i> Marcar no desenho</button>' : "") +
        '<button class="btn-pri cad-salvar" onclick="salvarComp(' + (p ? p.id : "null") + ')"><i class="fa-solid fa-check"></i> Salvar</button>' +
    '</div>';
    abrirFolha(h);
    limparErroAoMudar("eqPecaSel", "cEqPeca");
    limparErroAoMudar("eqPecaQtd", "cEqQtd");
}

function salvarComp(pid) {
    if (!ehAdmin()) return;
    var q = equipAtual();
    if (!q) return;
    var estId = Number($("eqPecaSel").value) || 0;
    var e = estId ? estItem(estId) : null;
    var qtd = lerNumero($("eqPecaQtd").value);
    var num = parseInt($("eqPecaNum").value, 10);
    var ok = true;
    if (!e) { $("cEqPeca").classList.add("invalido"); ok = false; }
    if (!(qtd > 0)) { $("cEqQtd").classList.add("invalido"); ok = false; }
    if (!ok) return;
    if (isNaN(num) || num < 1) {
        var atual = pid ? equipPecaDe(q, pid) : null;
        num = atual ? atual.num : equipProxNum(q);
    }

    var dup = (q.pecas || []).filter(function (x) { return x.estId === estId && x.id !== Number(pid); })[0];
    if (dup) { toast("Esta peça já está na lista deste equipamento"); return; }

    if (!q.pecas) q.pecas = [];
    var novoId = null;
    if (pid) {
        var p = equipPecaDe(q, pid);
        if (!p) return;
        p.estId = estId;
        p.qtd = arred(qtd);
        p.num = num;
    } else {
        novoId = proximoId(q.pecas);
        q.pecas.push({ id: novoId, estId: estId, qtd: arred(qtd), num: num, x: null, y: null });
    }

    salvar();
    fecharOS();
    if (novoId && q.desenho) equipMarcando = novoId;
    renderTudo();
    if (novoId && q.desenho) toast("Agora toque no desenho para marcar a peça nº " + num);
    else toast(pid ? "Peça atualizada ✔" : "Peça adicionada ✔");
}

function excluirComp(pid) {
    var q = equipAtual();
    if (!q || !ehAdmin()) return;
    var p = equipPecaDe(q, pid);
    if (!p) return;
    var e = estItem(p.estId);
    pedirConfirmacao({
        ic: "fa-gears", titulo: "Remover peça do equipamento?",
        texto: "<b>" + esc(e ? e.nome : "Peça") + "</b> sai da lista deste equipamento. O estoque não é alterado."
    }, function () {
        q.pecas = q.pecas.filter(function (x) { return x.id !== p.id; });
        if (equipMarcando === p.id) equipMarcando = null;
        salvar();
        fecharOS();
        renderTudo();
        toast("Peça removida");
    });
}

// Pedido de compra só do que falta (desconta estoque e pedidos já feitos)
function solicitarFaltas() {
    if (!podeCompras()) return;
    var q = equipAtual();
    if (!q) return;
    var lista = [];
    (q.pecas || []).forEach(function (p) {
        var s = equipSituacao(p);
        if (s.e && s.falta > 0) lista.push({ e: s.e, falta: s.falta, num: p.num });
    });
    if (!lista.length) { toast("Nada a pedir: o estoque cobre tudo"); return; }

    var txt = lista.map(function (x) {
        return "<b>" + esc(x.e.nome) + "</b>: " + fmtQtd(x.falta) + " " + esc(x.e.un);
    }).join("<br>");
    pedirConfirmacao({
        ic: "fa-cart-arrow-down", tipo: "azul", titulo: "Solicitar peças que faltam?",
        sim: "Solicitar", nao: "Cancelar",
        texto: "Será aberta uma solicitação de compra só para o que falta:<br><br>" + txt
    }, function () {
        lista.forEach(function (x) {
            compras.push({
                id: proximoId(compras), estId: x.e.id, nome: x.e.nome, un: x.e.un, qtd: x.falta,
                obs: "Equipamento: " + q.nome + " (peça nº " + x.num + ")",
                prior: "normal", urgente: false, por: sessao, em: Date.now(),
                status: "solicitada", receb: []
            });
        });
        salvar();
        renderTudo();
        toast("Solicitação de compra enviada ✔");
    });
}

/* ----- Equipamento (formulário) ----- */
function lerEquipCampos() {
    return {
        nome: $("eqpNome") ? $("eqpNome").value.trim() : "",
        codigo: $("eqCodigo") ? $("eqCodigo").value.trim().toUpperCase() : "",
        setor: $("eqSetor") ? $("eqSetor").value : "",
        desc: $("eqDesc") ? $("eqDesc").value.trim() : ""
    };
}

function equipCaixaImg(tipo, rotulo, src) {
    return '<div class="cad-foto-box' + (src ? " tem" : "") + '" onclick="escolherImagemEquip(\'' + tipo + '\', null)">' +
        (src
            ? '<img src="' + esc(src) + '" alt="' + rotulo + '">' +
              '<span class="cad-foto-troca"><i class="fa-solid fa-camera"></i> Trocar</span>' +
              '<button type="button" class="cad-foto-x" onclick="event.stopPropagation();removerImagemEquip(\'' + tipo + '\')" aria-label="Remover"><i class="fa-solid fa-xmark"></i></button>'
            : '<span class="cad-foto-mais"><i class="fa-solid fa-camera"></i></span>' +
              '<b>' + rotulo + '</b><small>Toque para escolher</small>') +
    '</div>';
}

function formEquip(id, rascunho) {
    if (!ehAdmin()) return;
    var q = id ? equipDe(id) : null;
    if (id && !q) return;
    equipFormId = q ? q.id : null;
    if (!rascunho) equipTmp = { foto: q ? (q.foto || "") : "", desenho: q ? (q.desenho || "") : "" };
    var t = equipTmp || { foto: "", desenho: "" };
    var v = function (campo) {
        if (rascunho) return rascunho[campo] || "";
        return q ? (q[campo] || "") : "";
    };

    var selSetor = v("setor");
    var listaSetores = (setores || []).slice();
    if (selSetor && listaSetores.indexOf(selSetor) === -1) listaSetores.push(selSetor);
    var opts = '<option value="">Selecione</option>' + listaSetores.map(function (s) {
        return '<option value="' + esc(s) + '"' + (s === selSetor ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");

    var h = '<div class="sheet-alca"></div>' +
        '<div class="cad-cab"><button type="button" class="cad-voltar" onclick="fecharOS()" aria-label="Voltar"><i class="fa-solid fa-arrow-left"></i></button>' +
        '<div class="cad-cab-tx"><h2>' + (q ? "Editar equipamento" : "Novo equipamento") + '</h2>' +
        '<small>' + (q ? esc(q.nome) : "Cadastro de máquinas") + '</small></div></div>' +

        '<div class="cad-sec"><div class="cad-duo">' +
            '<div class="cad-duo-col"><div class="cad-sec-t"><span class="cad-ic"><i class="fa-solid fa-camera"></i></span>Foto</div>' +
                equipCaixaImg("foto", "Foto", t.foto) + '</div>' +
            '<div class="cad-duo-col"><div class="cad-sec-t"><span class="cad-ic"><i class="fa-solid fa-diagram-project"></i></span>Desenho</div>' +
                equipCaixaImg("desenho", "Desenho explodido", t.desenho) + '</div>' +
        '</div><p class="dica" style="margin:8px 0 0">O desenho explodido serve para marcar onde fica cada peça.</p></div>' +

        '<div class="cad-sec"><div class="cad-sec-t"><span class="cad-ic"><i class="fa-solid fa-industry"></i></span>Dados do equipamento</div>' +
            '<label class="campo" id="cEqNome"><span>Nome *</span><input type="text" id="eqpNome" maxlength="60" value="' + esc(v("nome")) + '" placeholder="Ex: Modeladora GA-88M" autocomplete="off"><em class="erro">Informe o nome do equipamento.</em></label>' +
            '<div class="linha2">' +
                '<label class="campo"><span>Código / TAG</span><input type="text" id="eqCodigo" maxlength="30" value="' + esc(v("codigo")) + '" placeholder="Ex: GA-88M" autocomplete="off"></label>' +
                '<label class="campo"><span>Setor</span><select id="eqSetor">' + opts + '</select></label>' +
            '</div>' +
            '<label class="campo"><span>Observação <small class="opc">(opcional)</small></span><input type="text" id="eqDesc" maxlength="120" value="' + esc(v("desc")) + '" placeholder="Ex: Linha 2, prensa de borracha"></label>' +
        '</div>';

    h += '<div class="cad-rodape">' +
        '<div class="cad-rodape-tx"><small>Peças cadastradas</small><b>' + (q ? (q.pecas || []).length : 0) + '</b></div>' +
        (q ? '<button class="cad-excluir" onclick="excluirEquip(' + q.id + ')" aria-label="Excluir equipamento"><i class="fa-solid fa-trash"></i></button>'
           : '<button class="btn-sec" onclick="fecharOS()">Cancelar</button>') +
        '<button class="btn-pri cad-salvar" onclick="salvarEquip(' + (q ? q.id : "null") + ')"><i class="fa-solid fa-check"></i> Salvar</button>' +
    '</div>';

    abrirFolha(h);
    limparErroAoMudar("eqpNome", "cEqNome");
    if (!q) { var tn = $("eqpNome"); if (tn) tn.focus(); }
}

// Foto ou desenho: na ficha grava direto no equipamento; no formulário, espera o Salvar
function escolherImagemEquip(tipo, id) {
    if (!ehAdmin()) return;
    var inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.style.display = "none";
    inp.onchange = function () {
        var f = inp.files && inp.files[0];
        if (inp.parentNode) inp.parentNode.removeChild(inp);
        if (!f) return;
        fotoDoArquivo(f, function (url) {
            if (!url) return;
            if (id != null) {
                var q = equipDe(id);
                if (!q) return;
                q[tipo] = url;
                salvar();
                renderTudo();
                toast("Imagem atualizada ✔");
            } else {
                if (!equipTmp) equipTmp = { foto: "", desenho: "" };
                equipTmp[tipo] = url;
                formEquip(equipFormId, lerEquipCampos());
            }
        });
    };
    document.body.appendChild(inp);
    inp.click();
}

function removerImagemEquip(tipo) {
    if (!equipTmp) equipTmp = { foto: "", desenho: "" };
    equipTmp[tipo] = "";
    formEquip(equipFormId, lerEquipCampos());
}

function salvarEquip(id) {
    if (!ehAdmin()) return;
    var q = id ? equipDe(id) : null;
    if (id && !q) return;
    var c = lerEquipCampos();
    $("cEqNome").classList.remove("invalido");
    if (!c.nome) {
        $("cEqNome").classList.add("invalido");
        $("eqpNome").focus();
        return;
    }
    var img = equipTmp || { foto: "", desenho: "" };
    if (q) {
        q.nome = c.nome;
        q.codigo = c.codigo;
        q.setor = c.setor;
        q.desc = c.desc;
        q.foto = img.foto;
        q.desenho = img.desenho;
    } else {
        q = {
            id: proximoId(equipLista()), nome: c.nome, codigo: c.codigo, setor: c.setor,
            desc: c.desc, foto: img.foto, desenho: img.desenho, pecas: []
        };
        equipLista().push(q);
    }
    equipTmp = null;
    equipFormId = null;
    salvar();
    fecharOS();
    abrirEquip(q.id);
    toast(id ? "Equipamento atualizado ✔" : "Equipamento cadastrado ✔");
}

function excluirEquip(id) {
    var q = equipDe(id);
    if (!q || !ehAdmin()) return;
    pedirConfirmacao({
        ic: "fa-industry", titulo: "Excluir equipamento?",
        texto: "<b>" + esc(q.nome) + "</b> e a lista de peças dele serão apagados. As peças do estoque não são afetadas. Essa ação não pode ser desfeita."
    }, function () {
        empresa.equipamentos = equipLista().filter(function (x) { return x.id !== q.id; });
        equipAberto = null;
        equipMarcando = null;
        salvar();
        fecharOS();
        ir("p-equipamentos");
        toast("Equipamento excluído");
    });
}

/* ----- Ficha da peça: equipamentos que usam esta peça ----- */
function equipQueUsamHTML(estId) {
    var achados = [];
    equipLista().forEach(function (q) {
        (q.pecas || []).forEach(function (p) { if (p.estId === estId) achados.push({ q: q, p: p }); });
    });
    if (!achados.length) return '<p class="peca-vazio">Nenhum equipamento usa esta peça ainda.</p>';
    var e = estItem(estId);
    return achados.map(function (a) {
        return '<div class="eq-link" onclick="abrirEquip(' + a.q.id + ')">' +
            '<i class="fa-solid fa-industry"></i>' +
            '<span><b>' + esc(a.q.nome) + '</b>' +
            '<small>Peça nº ' + esc(String(a.p.num)) + ' · usa ' + fmtQtd(a.p.qtd) + ' ' + esc(e ? e.un : "") + ' por equipamento</small></span>' +
            '<i class="fa-solid fa-chevron-right"></i></div>';
    }).join("");
}
