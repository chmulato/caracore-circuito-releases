/*
 * Circuito Ferradura — camada PWA do curso: registro do service worker,
 * cartao de instalacao e indicador de rede. Tudo local, sem CDN.
 *
 * O service worker so existe em origem segura; em file:// (caso do .exe, que
 * abre o curso do disco) ele nao registra e o script falha silencioso, sem
 * erro de console e sem mudar a pagina. O aviso de rede e o cartao de
 * instalacao aparecem em qualquer origem porque nao dependem do worker.
 */

(function () {
  "use strict";

  var host = location.hostname || "";
  var local = host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host === "";
  var seguro = window.isSecureContext === true || (local && location.protocol === "http:");

  var pedido_instalacao = null;
  var caixa = null;
  var status = null;
  var cartao = null;
  var titulo = null;
  var texto = null;
  var modo = "";

  function leia(chave) {
    try {
      return localStorage.getItem(chave);
    } catch (erro) {
      return null;
    }
  }

  function grave(chave, valor) {
    try {
      localStorage.setItem(chave, valor);
    } catch (erro) {
      /* aba privada ou file:// sem armazenamento: segue sem memoria */
    }
  }

  function ja_instalado() {
    return (
      window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone === true
    );
  }

  function eh_ios() {
    return (
      /iPad|iPhone|iPod/.test(navigator.userAgent || "") ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    );
  }

  function pintar() {
    if (!status) {
      return;
    }
    status.textContent = navigator.onLine ? "Online" : "Modo Offline Local";
    status.classList.toggle("pwa-status--offline", !navigator.onLine);
  }

  function mostrar_cartao(tipo, cab, corpo) {
    modo = tipo;
    titulo.textContent = cab;
    texto.textContent = corpo;
    cartao.hidden = false;
  }

  function fechar_cartao() {
    cartao.hidden = true;
    if (modo === "ios") {
      grave("pwa_dica_ios", "1");
    }
  }

  function instalar() {
    if (!pedido_instalacao) {
      return;
    }
    pedido_instalacao.prompt();
    pedido_instalacao.userChoice
      .then(function (escolha) {
        pedido_instalacao = null;
        cartao.hidden = true;
        if (escolha && escolha.outcome === "accepted") {
          grave("pwa_instalado", "1");
        }
      })
      .catch(function () {
        cartao.hidden = true;
      });
  }

  function oferecer() {
    if (!cartao || ja_instalado() || leia("pwa_instalado") === "1") {
      return;
    }
    if (pedido_instalacao) {
      mostrar_cartao(
        "prompt",
        "Instalar o Circuito Ferradura",
        "Abre em tela cheia, fora da aba do navegador, e continua funcionando sem internet."
      );
      return;
    }
    if (eh_ios() && leia("pwa_dica_ios") !== "1") {
      mostrar_cartao(
        "ios",
        "Instalar no iPhone ou iPad",
        "Toque no botão Compartilhar e depois em Adicionar à Tela de Início."
      );
    }
  }

  function construir() {
    if (caixa || !document.body) {
      return;
    }

    caixa = document.createElement("div");
    caixa.className = "pwa-aviso";

    status = document.createElement("span");
    status.className = "pwa-status";
    status.id = "pwa-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    caixa.appendChild(status);

    cartao = document.createElement("div");
    cartao.className = "pwa-instalar";
    cartao.hidden = true;

    titulo = document.createElement("p");
    titulo.className = "pwa-instalar-titulo";
    cartao.appendChild(titulo);

    texto = document.createElement("p");
    texto.className = "pwa-instalar-texto";
    cartao.appendChild(texto);

    var acoes = document.createElement("div");
    acoes.className = "pwa-acoes";

    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "pwa-botao";
    botao.textContent = "Instalar";
    botao.addEventListener("click", instalar);
    acoes.appendChild(botao);

    var fechar = document.createElement("button");
    fechar.type = "button";
    fechar.className = "pwa-botao pwa-fechar";
    fechar.setAttribute("aria-label", "Fechar aviso");
    fechar.textContent = "x";
    fechar.addEventListener("click", fechar_cartao);
    acoes.appendChild(fechar);

    cartao.appendChild(acoes);
    caixa.appendChild(cartao);
    document.body.appendChild(caixa);

    pintar();
    window.addEventListener("online", pintar);
    window.addEventListener("offline", pintar);
    oferecer();
  }

  window.addEventListener("beforeinstallprompt", function (evento) {
    evento.preventDefault();
    pedido_instalacao = evento;
    oferecer();
  });

  window.addEventListener("appinstalled", function () {
    pedido_instalacao = null;
    grave("pwa_instalado", "1");
    if (cartao) {
      cartao.hidden = true;
    }
  });

  function registrar() {
    navigator.serviceWorker
      .register("sw.js", { scope: "./" })
      .then(function (registro) {
        if (navigator.onLine) {
          registro.update().catch(function () {
            /* sem rede ou servidor fora: o curso continua do cache */
          });
        }
      })
      .catch(function () {
        /* navegador sem service worker disponivel: o curso continua normal */
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", construir);
  } else {
    construir();
  }

  if (!("serviceWorker" in navigator) || location.protocol === "file:" || !seguro) {
    return;
  }

  if (document.readyState === "complete") {
    registrar();
  } else {
    window.addEventListener("load", registrar, { once: true });
  }
})();