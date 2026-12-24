/*
 * Circuito Ferradura — service worker local-first.
 *
 * Instala a casca completa do curso (paginas, CSS, JS, imagens, icones e
 * manifesto) no primeiro carregamento e serve tudo a partir do cache depois
 * disso, inclusive em modo aviao. Nada de CDN: a lista abaixo so contem
 * arquivos que existem nesta oficina, com caminho relativo. Requisicoes de
 * outra origem passam direto pela rede e nunca entram no cache.
 *
 * Registro feito por assets/js/pwa.js, só em origem segura (https ou localhost).
 * Quando REVISAO_CASCA sobe, a casca troca de nome e o activate apaga as
 * revisoes anteriores sem tocar em caches de outras aplicacoes da mesma origem.
 * O espelho publico sobe a propria casca por fora desta oficina, entao a
 * revisao daqui precisa ficar sempre acima da que o ar serve: como a busca e
 * cache-first pelo nome, repetir um numero ja publicado entrega o conteudo
 * velho para quem ja instalou.
 */

var VERSAO = "2.0.24";
var REVISAO_CASCA = 23;
var PREFIXO = "circuito-ferradura-";
var CASCA = PREFIXO + "casca-" + VERSAO + "-r" + REVISAO_CASCA;
var RECURSOS = PREFIXO + "recursos-" + VERSAO + "-r" + REVISAO_CASCA;

var ARQUIVOS_CASCA = [
  "./",
  "./index.html",
  "./fase_01.html",
  "./fase_02.html",
  "./fase_03.html",
  "./fase_04.html",
  "./fase_05.html",
  "./fase_06.html",
  "./mundo_do_conhecimento.html",
  "./conclusao.html",
  "./apresentacao_circuito_ferradura.html",
  "./privacidade.html",
  "./manifest.webmanifest",
  "../assets/css/style.css",
  "../assets/css/bootstrap.min.css",
  "../assets/js/scripts.js",
  "../assets/js/bootstrap.bundle.min.js",
  "../assets/js/pwa.js",
  "../assets/js/cc-anuncio.js",
  "../assets/icons/icon-192.png",
  "../assets/icons/icon-512.png",
  "../assets/icons/icon-maskable-512.png",
  "../assets/icons/apple-touch-icon.png",
  "./assets/img/imagem_inicial.webp",
  "./assets/img/imagem_circuito.webp",
  "./assets/img/imagem_modulo_01.webp",
  "./assets/img/imagem_modulo_02.webp",
  "./assets/img/imagem_modulo_03.webp",
  "./assets/img/imagem_modulo_04.webp",
  "./assets/img/imagem_modulo_05.webp",
  "./assets/img/imagem_modulo_06.webp",
  "../assets/img/logo.png",
  "../assets/img/logo_p.png",
  "../assets/img/caracol.svg"
];

var ESSENCIAIS = [
  "./index.html",
  "./manifest.webmanifest",
  "../assets/css/bootstrap.min.css",
  "../assets/css/style.css",
  "../assets/js/scripts.js",
  "../assets/js/bootstrap.bundle.min.js",
  "../assets/js/pwa.js"
];

function cascar(cache, urls) {
  return Promise.all(
    urls.map(function (url) {
      return cache.add(new Request(url, { cache: "reload" })).catch(function () {
        return null;
      });
    })
  ).then(function (resultados) {
    var faltando = [];
    urls.forEach(function (url, i) {
      if (resultados[i] === null) {
        faltando.push(url);
      }
    });
    return faltando;
  });
}

self.addEventListener("install", function (evento) {
  evento.waitUntil(
    caches
      .open(CASCA)
      .then(function (cache) {
        return cascar(cache, ARQUIVOS_CASCA).then(function (faltando) {
          var sem_o_que_precisa = faltando.filter(function (url) {
            return ESSENCIAIS.indexOf(url) >= 0;
          });
          if (sem_o_que_precisa.length) {
            /* instalar casca sem o essencial e entregar curso quebrado: o
               navegador tenta de novo na proxima visita */
            throw new Error("casca sem o essencial: " + sem_o_que_precisa.join(", "));
          }
          if (faltando.length) {
            console.warn("circuito: " + faltando.length + " arquivos extras fora da casca");
          }
        });
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (evento) {
  evento.waitUntil(
    caches
      .keys()
      .then(function (chaves) {
        return Promise.all(
          chaves
            .filter(function (chave) {
              return (
                chave.indexOf(PREFIXO) === 0 && chave !== CASCA && chave !== RECURSOS
              );
            })
            .map(function (chave) {
              return caches.delete(chave);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

function mesmo_origem(url) {
  return url.origin === self.location.origin;
}

function fora_da_casca() {
  return new Response("", { status: 404, statusText: "fora da casca" });
}

self.addEventListener("fetch", function (evento) {
  var pedido = evento.request;

  if (pedido.method !== "GET") {
    return;
  }

  var url = new URL(pedido.url);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return;
  }

  if (!mesmo_origem(url)) {
    return;
  }

  if (url.pathname.indexOf("/__") === 0) {
    return;
  }

  if (pedido.mode === "navigate") {
    evento.respondWith(
      caches.match(pedido, { cacheName: CASCA, ignoreSearch: true }).then(function (resposta) {
        if (resposta) {
          return resposta;
        }
        return fetch(pedido)
          .then(function (nova) {
            evento.waitUntil(guardar(CASCA, pedido, nova));
            return nova;
          })
          .catch(function () {
            return caches
              .match("./index.html", { cacheName: CASCA, ignoreSearch: true })
              .then(function (chao) {
                return chao || fora_da_casca();
              });
          });
      })
    );
    return;
  }

  evento.respondWith(
    caches.match(pedido, { ignoreSearch: true }).then(function (resposta) {
      if (resposta) {
        return resposta;
      }
      return fetch(pedido)
        .then(function (nova) {
          evento.waitUntil(guardar(RECURSOS, pedido, nova));
          return nova;
        })
        .catch(function () {
          /* sem rede e sem cache: devolve resposta valida, nunca undefined */
          return fora_da_casca();
        });
    })
  );
});

function guardar(nome_cache, pedido, resposta) {
  if (!resposta || resposta.status !== 200 || resposta.type !== "basic") {
    return Promise.resolve();
  }
  return caches.open(nome_cache).then(function (cache) {
    return cache.put(pedido, resposta.clone());
  });
}

self.addEventListener("message", function (evento) {
  if (evento.data === "saltar-espera") {
    self.skipWaiting();
  }
});