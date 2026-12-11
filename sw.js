/* ==========================================
   SERVICE WORKER - app instalável e uso offline
   Não precisa mexer: ao publicar uma versão nova,
   o app se atualiza sozinho quando o aparelho tem internet.
========================================== */
var VERSAO = "manutencao-v50";
var CACHE_APP = VERSAO + "-app";
var CACHE_LIVRE = VERSAO + "-externo";   // ícones, fontes e bibliotecas de CDN
var CACHE_FOTOS = VERSAO + "-fotos";     // fotos do Supabase Storage
var MAX_FOTOS = 150;

var ARQUIVOS = [
    "./",
    "index.html",
    "style.css",
    "script.js",
    "dev.js",
    "licenca.js",
    "supabase.js",
    "pwa.js",
    "sw.js",
    "manifest.webmanifest",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "icons/apple-touch-icon.png",
    "icons/favicon-32.png"
];

self.addEventListener("install", function (e) {
    e.waitUntil(
        // allSettled: um arquivo faltando (ex.: ícone) não impede o app de ficar offline
        caches.open(CACHE_APP)
            .then(function (c) {
                return Promise.allSettled(ARQUIVOS.map(function (f) { return c.add(f); }));
            })
            .then(function () { return self.skipWaiting(); })
            .then(function () {
                // avisa as abas abertas que a versão nova está pronta (botão Atualizar)
                return self.clients.matchAll({ type: "window", includeUncontrolled: true });
            })
            .then(function (lista) {
                (lista || []).forEach(function (c) {
                    try { c.postMessage({ tipo: "pronto", versao: VERSAO }); } catch (err) {}
                });
            })
    );
});

// Responde a pergunta do app: "qual é a versão instalada aqui?"
// Quem pergunta pode ser uma aba que este worker ainda não controla: nesse caso
// `e.source` pode vir vazio. Então a resposta vai para o cliente identificado
// na mensagem e, de garantia, para todas as abas abertas.
self.addEventListener("message", function (e) {
    if (!e.data || e.data.tipo !== "versao") return;
    e.waitUntil(
        (function () {
            var envios = [];
            if (e.source) {
                envios.push(Promise.resolve().then(function () {
                    try { e.source.postMessage({ tipo: "versao", versao: VERSAO }); } catch (err) {}
                }));
            }
            if (typeof e.data.cliente === "string" && e.data.cliente) {
                envios.push(self.clients.get(e.data.cliente).then(function (c) {
                    if (c) { try { c.postMessage({ tipo: "versao", versao: VERSAO }); } catch (err) {} }
                }).catch(function () {}));
            }
            if (!envios.length) {
                envios.push(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (lista) {
                    (lista || []).forEach(function (c) {
                        try { c.postMessage({ tipo: "versao", versao: VERSAO }); } catch (err) {}
                    });
                }));
            }
            return Promise.all(envios);
        })()
    );
});

self.addEventListener("activate", function (e) {
    e.waitUntil(
        caches.keys().then(function (nomes) {
            return Promise.all(nomes.filter(function (n) {
                return n.indexOf(VERSAO) !== 0;
            }).map(function (n) { return caches.delete(n); }));
        }).then(function () { return self.clients.claim(); })
            .catch(function () { return self.clients.claim(); })
    );
});

function limitar(nome, max) {
    caches.open(nome).then(function (c) {
        c.keys().then(function (ks) {
            if (ks.length > max) {
                ks.slice(0, ks.length - max).forEach(function (k) { c.delete(k); });
            }
        });
    });
}

// Rede primeiro (pega a versão nova); se demorar ou falhar, usa o que está guardado
function redePrimeiro(req) {
    return new Promise(function (resolve) {
        var respondeu = false;

        function doCache() {
            return caches.match(req, { ignoreSearch: true }).then(function (r) {
                return r || (req.mode === "navigate" ? caches.match("index.html") : undefined);
            });
        }

        var tempo = setTimeout(function () {
            doCache().then(function (r) { if (r && !respondeu) { respondeu = true; resolve(r); } });
        }, 4000);

        fetch(req).then(function (res) {
            clearTimeout(tempo);
            if (res && res.ok) {   // só guarda resposta boa: erro 404/500 não entra no cache
                var copia = res.clone();
                caches.open(CACHE_APP).then(function (c) { c.put(req, copia); });
            }
            if (!respondeu) { respondeu = true; resolve(res); }
        }).catch(function () {
            clearTimeout(tempo);
            if (respondeu) return;
            doCache().then(function (r) {
                respondeu = true;
                resolve(r || new Response("Sem conexão", { status: 503, statusText: "Offline" }));
            });
        });
    });
}

// Cache primeiro (fontes, bibliotecas e fotos quase nunca mudam)
function cachePrimeiro(req, nomeCache, max) {
    return caches.open(nomeCache).then(function (c) {
        return c.match(req).then(function (r) {
            if (r) return r;
            return fetch(req).then(function (res) {
                if (res && (res.ok || res.type === "opaque")) {
                    // clone antes de devolver: guardar o mesmo objeto trava a resposta
                    c.put(req, res.clone()).then(function () {
                        if (max) limitar(nomeCache, max);
                    }).catch(function () {});
                }
                return res;
            }).catch(function () {
                return c.match(req).catch(function () { return undefined; });
            });
        });
    });
}

self.addEventListener("fetch", function (e) {
    var req = e.request;
    if (req.method !== "GET") return;

    var url = new URL(req.url);

    // Supabase: só as fotos ficam guardadas; dados (API) sempre direto da rede
    if (/(^|\.)supabase\.co$/.test(url.hostname)) {
        if (url.pathname.indexOf("/storage/v1/object/public/") === 0) {
            e.respondWith(cachePrimeiro(req, CACHE_FOTOS, MAX_FOTOS).catch(function () {
                return fetch(req);   // se o cache falhar, busca direto (antes a foto sumia)
            }));
        }
        return;
    }

    // Arquivos do próprio app
    if (url.origin === self.location.origin) {
        // A página em si (HTML) vai SEMPRE para a rede primeiro: com o cache na
        // frente, o app instalado abria com o HTML antigo, que carregava os
        // arquivos antigos e nunca mostrava/instalava a versão nova.
        // Sem internet, cai no cache (o app continua abrindo).
        if (req.mode === "navigate") {
            e.respondWith(
                fetch(req, { cache: "no-store" })
                    .then(function (res) {
                        if (res && res.ok) {
                            var copia = res.clone();
                            caches.open(CACHE_APP).then(function (c) { c.put(req, copia); }).catch(function () {});
                            caches.open(CACHE_APP).then(function (c) { c.put("index.html", res.clone ? res.clone() : res); }).catch(function () {});
                        }
                        return res;
                    })
                    .catch(function () {
                        return caches.match(req, { ignoreSearch: true })
                            .then(function (r) { return r || caches.match("index.html"); })
                            .then(function (r) { return r || new Response("Sem conexão", { status: 503, statusText: "Offline" }); });
                    })
            );
            return;
        }
        e.respondWith(redePrimeiro(req).catch(function () { return fetch(req); }));
        return;
    }

    // Bibliotecas e fontes de CDN
    // A biblioteca do Supabase (supabase-js) NÃO é guardada em cache: se a cópia
    // gravada vier corrompida, o celular fica preso com ela e o app mostra
    // "Biblioteca do Supabase não carregou" para sempre. Deixando ir direto
    // na rede, ela se recupera sozinha. Se a rede falhar, o supabase.js tem
    // um plano B que baixa de outro endereço.
    if (/supabase-js|jspdf/.test(url.pathname) && /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com/.test(url.hostname)) {
        return;
    }
    if (/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(url.hostname)) {
        e.respondWith(cachePrimeiro(req, CACHE_LIVRE, 0));
    }
});

// Toque em uma notificação: abre/foca o app e vai para a OS do aviso (quando houver)
self.addEventListener("notificationclick", function (e) {
    var dados = e.notification && e.notification.data ? e.notification.data : {};
    var osId = dados.osId;
    e.notification.close();
    e.waitUntil(
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (lista) {
            for (var i = 0; i < lista.length; i++) {
                var c = lista[i];
                if (!("focus" in c)) continue;
                // a aba já está aberta: avisa qual OS abrir e foca
                try {
                    if (osId != null) c.postMessage({ tipo: "abrirOS", id: osId });
                } catch (err) {}
                return c.focus();
            }
            return self.clients.openWindow("./");
        })
    );
});
