// ===================================
// Circuito Ferradura — Scripts JavaScript
// Palotina, 1993 · Cara Core Informática
// ===================================

// Virar flashcards (frente/verso)
function initFlashcards() {
    document.querySelectorAll('.flashcard').forEach(card => {
        card.addEventListener('click', function () { this.classList.toggle('flipped'); });
    });
}

// ── LGPD ────────────────────────────────────────────

function hasLGPDConsent() {
    return localStorage.getItem('lgpd_consent_ferradura') === 'accepted';
}

function checkLGPDConsent() {
    if (!hasLGPDConsent()) {
        console.warn('⚠️ Consentimento LGPD não fornecido (Circuito Ferradura).');
        return false;
    }
    return true;
}

// ── Checklist de progresso ───────────────────────────

function initChecklist() {
    if (!checkLGPDConsent()) {
        console.warn('⚠️ Progresso não será salvo: consentimento LGPD ausente.');
        return;
    }

    const checkboxes = document.querySelectorAll('.checklist-item input[type="checkbox"]');
    const storageKey = 'circuito_ferradura_progress';
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');

    checkboxes.forEach((cb, i) => {
        const id = cb.id || `cf-cb-${i}`;
        cb.id = id;
        if (saved[id]) cb.checked = true;
        if (cb.dataset.cfBound === '1') return;
        cb.dataset.cfBound = '1';

        cb.addEventListener('change', function () {
            if (!hasLGPDConsent()) {
                alert('⚠️ Para salvar o progresso, aceite o banner LGPD.');
                this.checked = !this.checked;
                return;
            }
            saved[id] = this.checked;
            localStorage.setItem(storageKey, JSON.stringify(saved));
            updateProgress();
        });
    });

    updateProgress();
}

function updateProgress() {
    const all = document.querySelectorAll('.checklist-item input[type="checkbox"]');
    const done = document.querySelectorAll('.checklist-item input[type="checkbox"]:checked').length;
    const el = document.getElementById('progress-indicator');
    if (el && all.length > 0) {
        const pct = Math.round((done / all.length) * 100);
        el.innerHTML = `🏁 Progresso: ${done}/${all.length} (${pct}%)
            <div class="progress mt-2" style="height:8px;">
              <div class="progress-bar" role="progressbar"
                   style="width:${pct}%; background:var(--verde-pista);"
                   aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"></div>
            </div>`;
    }
}

// ── Certificado ──────────────────────────────────────

function gerarCodigoCertificado(nome) {
    const normalizado = nome.trim().toUpperCase();
    let hash = 2166136261;
    for (let i = 0; i < normalizado.length; i++) {
        hash ^= normalizado.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    const num = (hash >>> 0) % 100000000;
    return `CF-1993-${String(num).padStart(8, '0')}`;
}

// O certificado so sai com as 6 fases concluidas e com consentimento LGPD.
// Sem os dois nao ha como comprovar o percurso, e o codigo nao e assinatura:
// e um hash local do nome (FNV-1a de 32 bits), entao nada aqui valida nada
// contra servidor algum. As duas fontes do mapa sao reutilizadas em vez de
// relidas, porque progressoSalvoParaMapa() ja devolve vazio sem consentimento.
function estadoDoCertificado() {
    const pontos = checkpointsDoCircuito();
    const salvo = progressoSalvoParaMapa();
    return {
        consentiu: hasLGPDConsent(),
        total: pontos.length,
        feitos: pontos.filter(function (p) { return !!salvo[p.id]; }).length
    };
}

function mostrarAvisoDoCertificado(mensagem) {
    const aviso = document.getElementById('cert-aviso');
    if (!aviso) return;
    aviso.textContent = mensagem;
    aviso.classList.toggle('d-none', !mensagem);
}

function travarCertificadoPeloProgresso() {
    const estado = estadoDoCertificado();
    if (!estado.consentiu) {
        mostrarAvisoDoCertificado('Para gerar o certificado e preciso aceitar o banner de '
            + 'protecao de dados (LGPD) e concluir os ' + estado.total + ' checkpoints do '
            + 'circuito. Sem consentimento o progresso nao e lido nem gravado.');
        return true;
    }
    if (estado.feitos < estado.total) {
        mostrarAvisoDoCertificado('Faltam ' + (estado.total - estado.feitos) + ' de '
            + estado.total + ' checkpoints (' + estado.feitos + '/' + estado.total
            + ' concluidos). Conclua as 6 fases do circuito e volte para gerar o certificado.');
        return true;
    }
    mostrarAvisoDoCertificado('');
    return false;
}

function gerarCertificado(ev) {
    ev.preventDefault();
    const nome = document.getElementById('cert-nome-input').value.trim();
    const data = document.getElementById('cert-data-input').value;

    if (!nome) { alert('Por favor, informe o nome do aluno.'); return; }

    if (travarCertificadoPeloProgresso()) return;

    const codigo = gerarCodigoCertificado(nome);
    const dataFmt = data
        ? new Date(data + 'T12:00:00').toLocaleDateString('pt-BR', { day:'2-digit', month:'long', year:'numeric' })
        : new Date().toLocaleDateString('pt-BR', { day:'2-digit', month:'long', year:'numeric' });

    document.getElementById('cert-nome').textContent = nome;
    document.getElementById('cert-data').textContent = dataFmt;
    document.getElementById('cert-codigo').textContent = codigo;
    const info = document.getElementById('cert-codigo-info');
    if (info) info.textContent = codigo;
    document.getElementById('form-certificado').classList.add('d-none');
    document.getElementById('certificado-gerado').classList.remove('d-none');
}

// ── Quiz / Mundo do Conhecimento ─────────────────────

function initQuiz() {
    const form = document.getElementById('quiz-form');
    if (!form) return;

    form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        let acertos = 0, total = 0;
        document.querySelectorAll('.quiz-question').forEach(q => {
            total++;
            const correta = q.dataset.answer;
            const selecionada = q.querySelector('input[type=radio]:checked');
            const feedback = q.querySelector('.quiz-feedback');
            if (selecionada && selecionada.value === correta) {
                acertos++;
                if (feedback) { feedback.textContent = '✅ Correto!'; feedback.className = 'quiz-feedback text-success fw-bold'; }
            } else {
                if (feedback) {
                    const textoCorreta = q.querySelector(`input[value="${correta}"]`);
                    const label = textoCorreta ? textoCorreta.nextElementSibling?.textContent : correta;
                    feedback.textContent = `❌ Incorreto. Resposta: ${label || correta}`;
                    feedback.className = 'quiz-feedback text-danger fw-bold';
                }
            }
        });
        const resultado = document.getElementById('quiz-resultado');
        if (resultado) {
            const pct = Math.round((acertos / total) * 100);
            resultado.innerHTML = `<strong>🏁 Resultado: ${acertos}/${total} (${pct}%)</strong><br>
                ${pct >= 70 ? '🎉 Aprovado! Parabéns, piloto!' : '📚 Continue estudando. A pista de Palotina exige prática!'}`;
            resultado.className = `alert mt-3 ${pct >= 70 ? 'alert-success' : 'alert-warning'}`;
            resultado.classList.remove('d-none');
        }
    });
}

// ── Inicialização ─────────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {
    initFlashcards();
    initChecklist();
    initQuiz();

    const certForm = document.getElementById('certificate-form');
    if (certForm) certForm.addEventListener('submit', gerarCertificado);

    // A faixa e `position: fixed`, entao nao empurra nada: sem folga no corpo, o
    // pe da pagina fica sob ela na rolagem maxima e nenhum dedo alcanca. Aqui a
    // faixa e da pagina (nao injetada pelo analytics.js), entao a folga mora no
    // controle dela: mede a altura real, soma 12 px e devolve o corpo ao normal.
    function syncLgpdClearance() {
        const faixa = document.getElementById('lgpd-banner');
        const visivel = faixa && !faixa.classList.contains('d-none') &&
            getComputedStyle(faixa).display !== 'none';
        document.body.style.paddingBottom = visivel
            ? (Math.ceil(faixa.getBoundingClientRect().height) + 12) + 'px'
            : '';
    }
    window.addEventListener('resize', syncLgpdClearance);

    // LGPD banner
    if (!localStorage.getItem('lgpd_consent_ferradura')) {
        const banner = document.getElementById('lgpd-banner');
        if (banner) banner.classList.remove('d-none');
        syncLgpdClearance();
    }

    document.getElementById('lgpd-accept')?.addEventListener('click', () => {
        localStorage.setItem('lgpd_consent_ferradura', 'accepted');
        localStorage.setItem('lgpd_consent_ferradura_date', new Date().toISOString());
        document.getElementById('lgpd-banner')?.classList.add('d-none');
        syncLgpdClearance();
        initChecklist();
    });

    document.getElementById('lgpd-deny')?.addEventListener('click', () => {
        localStorage.setItem('lgpd_consent_ferradura', 'denied');
        localStorage.removeItem('circuito_ferradura_progress');
        document.getElementById('lgpd-banner')?.classList.add('d-none');
        syncLgpdClearance();
        alert('Você optou por não salvar dados. O progresso não será registrado.');
    });

    document.getElementById('lgpd-preferencias')?.addEventListener('click', () => {
        document.getElementById('lgpd-banner')?.classList.remove('d-none');
        syncLgpdClearance();
    });

    document.getElementById('btn-imprimir-registro')?.addEventListener('click', () => {
        window.print();
    });
});

// ── Mapa em espiral de Fibonacci ──────────────────────

// Níveis do mapa: 1, 3, 5, 8, 13 e 21 checkpoints. Somam 51 dos 56 do
// circuito, então o nível final fecha os 5 que sobram e isso fica declarado na
// legenda. A tabela de fases tem de bater com os ids f<N>-<M> das páginas:
// scripts/test_local_pwa.py mede os dois lados.
var ESPIRAL_FASES = [
    { fase: 1, arquivo: "fase_01.html", titulo: "O Terreno Vazio", pontos: 12 },
    { fase: 2, arquivo: "fase_02.html", titulo: "A Curva da Paineira", pontos: 10 },
    { fase: 3, arquivo: "fase_03.html", titulo: "O Salto da Rampa", pontos: 10 },
    { fase: 4, arquivo: "fase_04.html", titulo: "A Subida de Recuperação", pontos: 8 },
    { fase: 5, arquivo: "fase_05.html", titulo: "A Grande Corrida", pontos: 8 },
    { fase: 6, arquivo: "fase_06.html", titulo: "O Lucro na Calçada", pontos: 8 }
];
var ESPIRAL_NIVEIS = [1, 3, 5, 8, 13, 21];

function checkpointsDoCircuito() {
    const pontos = [];
    ESPIRAL_FASES.forEach(function (fase) {
        for (let n = 1; n <= fase.pontos; n++) {
            pontos.push({
                id: "f" + fase.fase + "-" + n,
                fase: fase.fase,
                numero: n,
                arquivo: fase.arquivo,
                titulo: fase.titulo
            });
        }
    });
    return pontos;
}

function nivelDoIndice(indice) {
    let acumulado = 0;
    for (let k = 0; k < ESPIRAL_NIVEIS.length; k++) {
        acumulado += ESPIRAL_NIVEIS[k];
        if (indice < acumulado) return k + 1;
    }
    return ESPIRAL_NIVEIS.length + 1;
}

function tamanhosDosNiveis(total) {
    const tamanhos = ESPIRAL_NIVEIS.slice();
    const resto = total - tamanhos.reduce(function (soma, n) { return soma + n; }, 0);
    if (resto > 0) tamanhos.push(resto);
    return tamanhos;
}

// O mapa só lê progresso com consentimento. Sem ele nasce vazio e nada é
// gravado; ao negar (lgpd-deny) a chave é apagada e o próximo desenho volta a
// mostrar o circuito inteiro sem registro.
function progressoSalvoParaMapa() {
    if (!hasLGPDConsent()) return {};
    return JSON.parse(localStorage.getItem("circuito_ferradura_progress") || "{}");
}

function desenharEspiral() {
    const caixa = document.getElementById("espiral-fibonacci-conteudo");
    if (!caixa) return;

    const pontos = checkpointsDoCircuito();
    const total = pontos.length;
    const consentiu = hasLGPDConsent();
    const salvo = progressoSalvoParaMapa();
    const feitos = pontos.filter(function (p) { return !!salvo[p.id]; }).length;

    const voltas = 7;
    const raioInicial = 50;
    const crescimento = 210;
    const centro = 300;

    function noTraco(parte) {
        const angulo = parte * voltas * 2 * Math.PI - Math.PI / 2;
        const raio = raioInicial + crescimento * parte;
        return {
            x: centro + raio * Math.cos(angulo),
            y: centro + raio * Math.sin(angulo)
        };
    }

    let traco = "";
    const amostras = 480;
    for (let s = 0; s <= amostras; s++) {
        const p = noTraco(s / amostras);
        traco += (s === 0 ? "M" : "L") + p.x.toFixed(1) + "," + p.y.toFixed(1) + " ";
    }

    let nos = "";
    pontos.forEach(function (p, i) {
        const pos = noTraco((i + 0.5) / total);
        const feito = !!salvo[p.id];
        const estado = feito ? "concluído" : (consentiu ? "pendente" : "sem registro");
        const classe = feito ? "espiral-no--feito"
            : (consentiu ? "espiral-no--pendente" : "espiral-no--sem-registro");
        const nivel = nivelDoIndice(i);
        nos += '<a class="espiral-no ' + classe + '" href="' + p.arquivo + "#" + p.id + '" '
            + 'data-nivel="' + nivel + '" '
            + 'aria-label="Fase ' + p.fase + ", ponto " + p.numero + " — " + p.titulo + ": " + estado + '">'
            + '<circle cx="' + pos.x.toFixed(1) + '" cy="' + pos.y.toFixed(1) + '" r="11"></circle>'
            + "<title>Fase " + p.fase + " · ponto " + p.numero + " · nível " + nivel + " · " + estado
            + "</title></a>";
    });

    caixa.innerHTML = '<svg class="espiral-svg" viewBox="0 0 600 600" '
        + 'preserveAspectRatio="xMidYMid meet" '
        + 'aria-label="Mapa do Circuito Ferradura em espiral de Fibonacci: '
        + feitos + " de " + total + " checkpoints concluídos\">"
        + '<path class="espiral-traco" d="' + traco + '"></path>' + nos + "</svg>";

    const resumo = document.getElementById("espiral-fibonacci-resumo");
    if (resumo) {
        const pct = total ? Math.round((feitos / total) * 100) : 0;
        resumo.textContent = consentiu
            ? "🏁 Progresso no mapa: " + feitos + "/" + total + " checkpoints (" + pct + "%)"
            : "🔒 Consentimento LGPD ausente — o mapa não lê nem grava progresso.";
        resumo.className = "espiral-resumo "
            + (consentiu ? "espiral-resumo--ok" : "espiral-resumo--fechado");
    }

    const legenda = document.getElementById("espiral-fibonacci-legenda");
    if (legenda) {
        let limite = 0;
        const niveis = tamanhosDosNiveis(total).map(function (n, k) {
            const de = limite + 1;
            limite += n;
            return '<li class="espiral-nivel"><strong>Nível ' + (k + 1) + "</strong> · " + n
                + (n === 1 ? " ponto" : " pontos") + " <span>(checkpoints " + de + " a " + limite
                + ")</span></li>";
        }).join("");
        // A 360 px a espiral é visão geral: 56 nós não cabem em 44 px de alvo
        // tocável, então os alvos de toque ficam nos cartões por fase.
        const fases = ESPIRAL_FASES.map(function (f) {
            const concluidos = pontos.filter(function (p) {
                return p.fase === f.fase && !!salvo[p.id];
            }).length;
            return '<li class="espiral-fase"><a href="' + f.arquivo + '"><strong>Fase ' + f.fase
                + "</strong> · " + f.titulo + " <span>" + concluidos + "/" + f.pontos
                + "</span></a></li>";
        }).join("");
        legenda.innerHTML = '<p class="espiral-legenda-titulo">Níveis da espiral</p>'
            + '<ul class="espiral-niveis">' + niveis + "</ul>"
            + '<p class="espiral-legenda-titulo">Checkpoints por fase</p>'
            + '<ul class="espiral-fases">' + fases + "</ul>";
    }
}

function initEspiralFibonacci() {
    desenharEspiral();
    // Registrado depois dos botões do banner: na negativa a chave é apagada
    // antes de o mapa ser redesenhado.
    document.getElementById("lgpd-accept")?.addEventListener("click", desenharEspiral);
    document.getElementById("lgpd-deny")?.addEventListener("click", desenharEspiral);
}

// ── Editor das provas do ábaco ────────────────────────

// A barra rápida leva os símbolos pedidos (: ( ) [ ] _ e indentação) mais aspas
// e comentário, que as provas do ábaco usam o tempo todo.
var PROVA_SIMBOLOS = [
    { rotulo: ":", simbolo: ":" },
    { rotulo: "(", simbolo: "(" },
    { rotulo: ")", simbolo: ")" },
    { rotulo: "[", simbolo: "[" },
    { rotulo: "]", simbolo: "]" },
    { rotulo: "_", simbolo: "_" },
    { rotulo: '"', simbolo: '"' },
    { rotulo: "#", simbolo: "#" },
    { rotulo: "⇥", simbolo: "indentar" }
];

// Separa o código do material da saída que o material imprime: linha que é só
// um <span class="result"> é saída; o resto é código, sem o prompt ">>> ".
function extrairProva(pre) {
    const code = pre.querySelector("code");
    if (!code) return null;
    const codigo = [];
    const saida = [];
    code.innerHTML.split("\n").forEach(function (linha) {
        const limpa = linha.trim();
        if (/^<span class="result">[\s\S]*<\/span>$/.test(limpa)) {
            saida.push(linha.replace(/<[^>]+>/g, ""));
        } else {
            codigo.push(linha.replace(/<[^>]+>/g, "").replace(/^>>> /, ""));
        }
    });
    return { codigo: codigo.join("\n"), saida: saida.join("\n") };
}

// Validação local e leve: estrutura do código e comparação com a referência.
// O navegador não executa Python, e o painel diz isso.
function validarProvaPython(codigo, referencia) {
    // Colar de um editor Windows traz \r: é fronteira com o aluno, então limpa.
    const fonte = codigo.replace(/\r/g, "");
    const linhas = fonte.split("\n");
    const checagens = [];

    function marca(nome, ok, detalhe) {
        checagens.push({ nome: nome, ok: ok, detalhe: detalhe });
    }

    const pares = { "(": ")", "[": "]", "{": "}" };
    const fechaPara = { ")": "(", "]": "[", "}": "{" };
    const pilha = [];
    let aspasAberta = null;
    let comentario = false;
    let desequilibrio = "";
    for (let i = 0; i < fonte.length; i++) {
        const c = fonte[i];
        if (c === "\n") { comentario = false; continue; }
        if (comentario) continue;
        if (aspasAberta) { if (c === aspasAberta) aspasAberta = null; continue; }
        if (c === "#") { comentario = true; continue; }
        if (c === '"' || c === "'") { aspasAberta = c; continue; }
        if (pares[c]) { pilha.push(c); continue; }
        if (fechaPara[c]) {
            if (!pilha.length || pilha[pilha.length - 1] !== fechaPara[c]) {
                desequilibrio = "há um fechamento sem abertura";
                break;
            }
            pilha.pop();
        }
    }
    marca("Parênteses, colchetes e chaves fecham",
        !desequilibrio && pilha.length === 0 && !aspasAberta,
        desequilibrio
            || (pilha.length ? "faltam " + pilha.length + " fechamento(s)" : "")
            || (aspasAberta ? 'aspas "' + aspasAberta + '" não fecharam' : ""));

    const comTab = linhas.some(function (l) { return l.indexOf("\t") !== -1; });
    marca("Indentação com espaços, sem tabulação", !comTab,
        comTab ? "o material indenta com 4 espaços por nível" : "");

    const sobrouPrompt = linhas.some(function (l) { return /^\s*>>>\s?/.test(l); });
    marca("Sem prompt de console no código", !sobrouPrompt,
        sobrouPrompt ? 'remova os ">>> " — o editor já é o console' : "");

    const inicioBloco = /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/;
    const semDoisPontos = linhas.filter(function (l) {
        return inicioBloco.test(l) && l.indexOf(":") === -1;
    });
    marca("Blocos com dois-pontos", semDoisPontos.length === 0,
        semDoisPontos.length ? 'linha ' + (linhas.indexOf(semDoisPontos[0]) + 1) + ": \""
            + semDoisPontos[0].trim().slice(0, 48) + "\"" : "");

    function normaliza(linha) {
        return linha.replace(/#.*$/, "").replace(/\s+/g, " ").trim();
    }
    const minhas = linhas.map(normaliza).filter(Boolean);
    const daMaterial = referencia.split("\n").map(normaliza).filter(Boolean);
    let divergencia = -1;
    for (let i = 0; i < Math.max(minhas.length, daMaterial.length); i++) {
        if (minhas[i] !== daMaterial[i]) { divergencia = i; break; }
    }
    const conformidade = divergencia === -1
        ? "Idêntico à referência do material (" + minhas.length + " linhas de código)."
        : "Difere da referência na linha " + (divergencia + 1) + ": seu código \""
          + (divergencia < minhas.length ? minhas[divergencia] : "(linha a menos)")
          + "\", material \"" + (divergencia < daMaterial.length ? daMaterial[divergencia] : "(linha a mais)")
          + "\".";

    const problemas = checagens.filter(function (c) { return !c.ok; }).length;
    return {
        checagens: checagens,
        problemas: problemas,
        conformidade: conformidade,
        titulo: problemas === 0
            ? "✅ Estrutura válida: " + checagens.length + " checagens passaram."
            : "❌ " + problemas + " de " + checagens.length + " checagens com problema."
    };
}

function montarRelatorioProva(alvo, relatorio, saidaMaterial) {
    alvo.textContent = "";

    const titulo = document.createElement("p");
    titulo.className = "prova-saida-titulo";
    titulo.textContent = "Validação local — o navegador não executa Python.";
    alvo.appendChild(titulo);

    const veredito = document.createElement("p");
    veredito.className = "prova-saida-veredito "
        + (relatorio.problemas === 0 ? "prova-saida--ok" : "prova-saida--erro");
    veredito.textContent = relatorio.titulo;
    alvo.appendChild(veredito);

    const lista = document.createElement("ul");
    lista.className = "prova-saida-checagens";
    relatorio.checagens.forEach(function (c) {
        const item = document.createElement("li");
        item.className = c.ok ? "prova-checagem--ok" : "prova-checagem--erro";
        item.textContent = (c.ok ? "✔ " : "✖ ") + c.nome
            + (c.ok || !c.detalhe ? "" : " — " + c.detalhe);
        lista.appendChild(item);
    });
    alvo.appendChild(lista);

    const conformidade = document.createElement("p");
    conformidade.className = "prova-saida-conformidade";
    conformidade.textContent = relatorio.conformidade;
    alvo.appendChild(conformidade);

    if (saidaMaterial.trim()) {
        const rotulo = document.createElement("p");
        rotulo.className = "prova-saida-rotulo";
        rotulo.textContent = "Saída do material para esta prova (não produzida pelo seu código):";
        alvo.appendChild(rotulo);

        const esperado = document.createElement("pre");
        esperado.className = "prova-saida-esperada";
        esperado.textContent = saidaMaterial;
        alvo.appendChild(esperado);
    }
}

function inserirNoEditor(textarea, insercao) {
    const inicio = textarea.selectionStart;
    const fim = textarea.selectionEnd;
    textarea.value = textarea.value.slice(0, inicio) + insercao + textarea.value.slice(fim);
    const cursor = inicio + insercao.length;
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
}

function indentarNoEditor(textarea) {
    const inicio = textarea.selectionStart;
    const fim = textarea.selectionEnd;
    const valor = textarea.value;
    if (fim > inicio && valor.slice(inicio, fim).indexOf("\n") !== -1) {
        const linhaInicial = valor.lastIndexOf("\n", inicio - 1) + 1;
        const bloco = valor.slice(linhaInicial, fim).split("\n")
            .map(function (l) { return "    " + l; }).join("\n");
        textarea.value = valor.slice(0, linhaInicial) + bloco + valor.slice(fim);
        textarea.focus();
        textarea.setSelectionRange(linhaInicial, linhaInicial + bloco.length);
        return;
    }
    inserirNoEditor(textarea, "    ");
}

function initEditorProvas() {
    const blocos = document.querySelectorAll("pre.console-block.code-python");
    blocos.forEach(function (pre, indice) {
        if (pre.dataset.cfEditor === "1") return;
        const prova = extrairProva(pre);
        if (!prova) return;
        pre.dataset.cfEditor = "1";

        const numero = indice + 1;
        const caixa = document.createElement("div");
        caixa.className = "prova-editor";

        const cabecalho = document.createElement("div");
        cabecalho.className = "prova-editor-cabecalho";
        const titulo = document.createElement("strong");
        titulo.textContent = "Prova " + numero + " — sua vez de editar";
        const legenda = document.createElement("span");
        legenda.className = "prova-editor-legenda";
        legenda.textContent = "Edite, valide e compare com a referência do material.";
        cabecalho.appendChild(titulo);
        cabecalho.appendChild(legenda);
        caixa.appendChild(cabecalho);

        const textarea = document.createElement("textarea");
        textarea.className = "prova-textarea";
        textarea.rows = 10;
        textarea.spellcheck = false;
        textarea.autocapitalize = "off";
        textarea.autocomplete = "off";
        textarea.value = prova.codigo;
        textarea.setAttribute("aria-label", "Editor da prova " + numero + " do ábaco");
        caixa.appendChild(textarea);

        const barra = document.createElement("div");
        barra.className = "prova-simbolos";
        barra.setAttribute("role", "group");
        barra.setAttribute("aria-label", "Barra rápida de símbolos para o celular");
        PROVA_SIMBOLOS.forEach(function (s) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = "prova-simbolo";
            botao.textContent = s.rotulo;
            botao.setAttribute("aria-label",
                s.simbolo === "indentar" ? "Indentar com 4 espaços" : 'Inserir "' + s.simbolo + '"');
            botao.addEventListener("click", function () {
                if (s.simbolo === "indentar") indentarNoEditor(textarea);
                else inserirNoEditor(textarea, s.simbolo);
            });
            barra.appendChild(botao);
        });
        caixa.appendChild(barra);

        const saida = document.createElement("div");
        saida.className = "prova-saida";
        saida.hidden = true;
        saida.setAttribute("role", "status");
        caixa.appendChild(saida);

        const acoes = document.createElement("div");
        acoes.className = "prova-acoes";
        const executar = document.createElement("button");
        executar.type = "button";
        executar.className = "prova-botao prova-botao--executar";
        executar.textContent = "▶ Executar / Validar";
        executar.addEventListener("click", function () {
            montarRelatorioProva(saida, validarProvaPython(textarea.value, prova.codigo), prova.saida);
            saida.hidden = false;
        });
        const restaurar = document.createElement("button");
        restaurar.type = "button";
        restaurar.className = "prova-botao prova-botao--secundario";
        restaurar.textContent = "↺ Restaurar referência";
        restaurar.addEventListener("click", function () {
            textarea.value = prova.codigo;
            saida.hidden = true;
            saida.textContent = "";
            textarea.focus();
        });
        acoes.appendChild(executar);
        acoes.appendChild(restaurar);
        caixa.appendChild(acoes);

        pre.insertAdjacentElement("afterend", caixa);
    });
}

// ── Sprint 1: mapa em espiral e editor das provas ─────

document.addEventListener("DOMContentLoaded", function () {
    initEspiralFibonacci();
    initEditorProvas();
});
