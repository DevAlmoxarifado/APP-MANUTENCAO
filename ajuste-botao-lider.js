/* ==========================================
   Garante o botão "Criar o primeiro líder" na tela de login.
   Carregue DEPOIS do script.js e do dev.js.
   Não depende de usuarios.length no renderLogin: pinta o botão por conta própria.
   ========================================== */
(function () {
    function eqVazia() {
        return (typeof usuarios === "undefined") || !Array.isArray(usuarios) || usuarios.length === 0;
    }

    function pintarBotao() {
        var box = document.getElementById("loginPrimeiro");
        var login = document.getElementById("login");
        if (!box || !login) return;
        if (!login.classList.contains("on")) return;

        if (eqVazia()) {
            box.style.display = "block";
            // garante o botão dentro (caso o HTML venha de cache antigo, sem ele)
            if (!box.querySelector("button")) {
                box.innerHTML = '<button class="btn-sec cheio" onclick="primeiroAcesso()">' +
                    '<i class="fa-solid fa-user-shield"></i> Criar o primeiro líder</button>';
            }
        } else {
            box.style.display = "none";
        }
    }

    // Reforça o renderLogin sem reescrevê-lo
    var renderLoginOriginal = window.renderLogin;
    window.renderLogin = function () {
        try { if (typeof renderLoginOriginal === "function") renderLoginOriginal(); } catch (e) { console.warn("renderLogin:", e); }
        pintarBotao();
    };

    // Reforça o mostrarLogin
    var mostrarLoginOriginal = window.mostrarLogin;
    window.mostrarLogin = function () {
        try { if (typeof mostrarLoginOriginal === "function") mostrarLoginOriginal(); } catch (e) { console.warn("mostrarLogin:", e); }
        pintarBotao();
    };

    // Quando o app terminar de carregar os dados, repinta
    document.addEventListener("DOMContentLoaded", function () { setTimeout(pintarBotao, 300); });
    window.addEventListener("load", function () { setTimeout(pintarBotao, 800); });

    // Observa mudanças na tela de login
    var obs = new MutationObserver(pintarBotao);
    document.addEventListener("DOMContentLoaded", function () {
        var login = document.getElementById("login");
        if (login) obs.observe(login, { attributes: true, attributeFilter: ["class"] });
    });

    console.log("[botao-lider] ativo");
})();