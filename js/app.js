// app.js — liga tudo: guarda o estado, escolhe a tela pelo endereço (#inicio, #rotas,
// #rota-<id>, #custos, #custo-novo, #motoristas, #pagar-<id>...) e reage aos toques.

import { carregar, salvar, vazio, novoId, normalizar } from "./dados.js";
import { telaInicio, telaRotas, telaRota, telaCustos, telaCusto, telaMotoristas, telaMotorista, telaPagar, telaAjustes, esc, CORES } from "./telas.js";
import { centavos, reais, paraCampo, hojeISO, somaDias, somaMes, mesDe, vencimento, dataCurta, linkWhatsApp } from "./calc.js";
import { arquivoAgenda, arquivoUmDia, linkGoogle } from "./agenda.js";
import { pedirPermanencia, salvarCopia } from "./copia.js";
import { relatorioMes } from "./relatorio.js";

let E = carregar() || vazio();
const app = document.getElementById("app");
let mesInicio = mesDe(hojeISO());
let mesCustos = mesInicio;
let filtroRotas = "proximas";
let rascunho = null, rascunhoNovo = false, abertoEm = ""; // rota sendo editada

const $ = (id) => document.getElementById(id);
const motorista = (id) => E.motoristas.find((m) => m.id === id);
function guardar() {
  if (!salvar(E)) avisar("Não consegui salvar neste aparelho. Baixe uma cópia de segurança.");
}
function rota() {
  const h = location.hash.slice(1) || "inicio";
  const i = h.indexOf("-");
  return i < 0 ? [h, ""] : [h.slice(0, i), h.slice(i + 1)];
}

// ---------- Aparência (Ajustes): cor de destaque e tamanho da letra ----------
function aplicarAparencia() {
  const c = CORES[E.cor] || CORES.laranja;
  const r = document.documentElement.style;
  r.setProperty("--destaque", c.cor);
  r.setProperty("--destaque-escuro", c.escuro);
  r.setProperty("--sobre", c.sobre);
  r.zoom = { normal: 1, grande: 1.12, maior: 1.25 }[E.letra] || 1;
}

// ---------- Desenhar ----------
function desenhar() {
  const hoje = hojeISO();
  const [tela, id] = rota();
  let html = "";
  if (tela === "rotas") html = telaRotas(E, hoje, filtroRotas);
  else if (tela === "rota") {
    if (abertoEm !== location.hash) {
      abertoEm = location.hash;
      rascunhoNovo = id === "nova";
      rascunho = rascunhoNovo
        ? { id: novoId(), data: hoje, nome: "", motoristaId: "", valorMotorista: 0, valorCobrado: 0, km: "", paradas: [], status: "planejada", obs: "", pagamentoId: null }
        : E.rotas.find((r) => r.id === id);
    }
    html = rascunho ? telaRota(E, rascunho, rascunhoNovo, hoje) : naoAchei("#rotas");
  } else if (tela === "custos") html = telaCustos(E, mesCustos);
  else if (tela === "custo") {
    const c = id === "novo" ? { tipo: "variavel", cat: "Combustível", data: hoje, valor: 0 } : E.custos.find((x) => x.id === id);
    html = c ? telaCusto(E, c, id === "novo") : naoAchei("#custos");
  } else if (tela === "motoristas") html = telaMotoristas(E, hoje);
  else if (tela === "motorista") {
    const m = id === "novo" ? { nome: "", dias: [5], ativo: true, ...E.padrao } : motorista(id);
    html = m ? telaMotorista(E, m, id === "novo", hoje) : naoAchei("#motoristas");
  } else if (tela === "pagar") {
    const m = motorista(id);
    html = m ? telaPagar(E, m, hoje) : naoAchei("#motoristas");
  } else if (tela === "ajustes") html = telaAjustes(E);
  else html = telaInicio(E, hoje, mesInicio);
  if (tela !== "rota") abertoEm = "";

  document.body.dataset.tela = ["rotas","rota","custos","custo","motoristas","motorista","pagar","ajustes"].includes(tela) ? tela : "inicio";
  const foco = document.activeElement?.id;
  app.innerHTML = html;
  const secao = { rota: "rotas", custo: "custos", motorista: "motoristas", pagar: "motoristas", ajustes: "inicio" }[tela] || tela;
  document.querySelectorAll(".abas a").forEach((a) => a.setAttribute("aria-current", a.dataset.secao === secao ? "page" : "false"));
  if (foco && $(foco) && !$(foco).matches("button")) $(foco).focus({ preventScroll: true });
}
const naoAchei = (volta) => `<section class="bloco"><p>Não encontrei isso aqui.</p><a class="botao" href="${volta}">Voltar</a></section>`;

// ---------- Avisos, confirmação e painel ----------
let tempoAviso;
function avisar(texto) {
  const el = $("aviso");
  el.textContent = texto;
  el.classList.add("on");
  clearTimeout(tempoAviso);
  tempoAviso = setTimeout(() => el.classList.remove("on"), 3500);
}
function confirmar(texto, ok = "Sim") {
  const d = $("dlg");
  d.querySelector("p").textContent = texto;
  d.querySelector("[value=ok]").textContent = ok;
  d.returnValue = "";
  d.showModal();
  return new Promise((res) => d.addEventListener("close", () => res(d.returnValue === "ok"), { once: true }));
}
function painel(html) {
  const d = $("painel");
  d.querySelector(".conteudo").innerHTML = html;
  d.showModal();
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const ta = document.createElement("textarea");
    ta.value = texto; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
  }
  avisar("Copiado!");
}
function baixar(nome, texto, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nome;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const arquivoNome = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "motorista";

// ---------- Recibo ----------
function textoRecibo(p) {
  const m = motorista(p.motoristaId);
  const linhas = [`Recibo de pagamento${E.empresa ? " · " + E.empresa : ""}`, `Motorista: ${m?.nome || ""}`, `Data: ${p.data.split("-").reverse().join("/")}`, ""];
  const rs = E.rotas.filter((r) => p.rotas.includes(r.id)).sort((a, b) => (a.data < b.data ? -1 : 1));
  if (rs.length) linhas.push(`Rotas (${rs.length}):`, ...rs.map((r) => `- ${dataCurta(r.data)} ${r.nome || "Rota"}: ${reais(r.valorMotorista)}`));
  const cs = E.custos.filter((c) => p.custos.includes(c.id));
  if (cs.length) linhas.push("Reembolsos:", ...cs.map((c) => `- ${dataCurta(c.data)} ${c.desc || c.cat}: ${reais(c.valor)}`));
  if (p.bonus) linhas.push(`Bônus: + ${reais(p.bonus)}`);
  if (p.desconto) linhas.push(`Vale / desconto: − ${reais(p.desconto)}`);
  linhas.push("", `Total pago: ${reais(p.valor)}`);
  if (p.obs) linhas.push(p.obs);
  if (E.rodape) linhas.push("", E.rodape);
  return linhas.join("\n");
}
function mostrarRecibo(p) {
  painel(`<h2>Recibo</h2><pre id="reciboTxt">${esc(textoRecibo(p))}</pre>
    <div class="acoes"><button class="botao" data-acao="copiarRecibo">Copiar</button>
    <a class="botao" href="${linkWhatsApp(motorista(p.motoristaId)?.tel, textoRecibo(p))}" target="_blank" rel="noopener">WhatsApp${motorista(p.motoristaId)?.tel ? ` de ${esc(motorista(p.motoristaId).nome.split(" ")[0])}` : ""}</a>
    ${navigator.share ? `<button class="botao claro" data-acao="enviarRecibo">Outro app</button>` : ""}</div>
    ${motorista(p.motoristaId)?.tel ? "" : `<p class="dica">Cadastre o telefone do motorista para o WhatsApp já abrir a conversa dele.</p>`}`);
}

// ---------- Total da tela Pagar ----------
function totalPagar() {
  let t = 0;
  document.querySelectorAll("#formPagar [data-v]").forEach((c) => { if (c.checked) t += Number(c.dataset.v); });
  t += centavos($("pBonus")?.value) - centavos($("pDesc")?.value);
  if ($("pTotal")) $("pTotal").textContent = reais(t);
  return t;
}

// ---------- Ações dos botões (data-acao="...") ----------
const acoes = {
  mesInicio(b) { mesInicio = somaMes(mesInicio, Number(b.dataset.n)); desenhar(); },
  mesCustos(b) { mesCustos = somaMes(mesCustos, Number(b.dataset.n)); desenhar(); },
  filtroRotas(b) { filtroRotas = b.dataset.f; desenhar(); },

  // --- rota ---
  paradaAdd() {
    const el = $("novaParada");
    const novas = el.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!novas.length) return el.focus();
    rascunho.paradas.push(...novas.map((txt) => ({ id: novoId(), txt, ok: false })));
    if (!rascunhoNovo) guardar();
    desenhar();
    $("novaParada").focus();
  },
  paradaTira(b) {
    rascunho.paradas = rascunho.paradas.filter((p) => p.id !== b.dataset.id);
    if (!rascunhoNovo) guardar();
    desenhar();
  },
  paradaSobe(b) {
    const l = rascunho.paradas, i = l.findIndex((p) => p.id === b.dataset.id);
    if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
    if (!rascunhoNovo) guardar();
    desenhar();
  },
  rotaCriar() {
    const pendente = $("novaParada")?.value.trim();
    if (pendente) acoes.paradaAdd();
    E.rotas.push(rascunho);
    guardar();
    avisar("Rota criada.");
    location.hash = "#rota-" + rascunho.id;
  },
  rotaStatus() {
    rascunho.status = rascunho.status === "feita" ? "planejada" : "feita";
    if (rascunho.status === "feita" && !rascunho.motoristaId) avisar("Rota feita. Escolha o motorista para ela entrar no pagamento.");
    else avisar(rascunho.status === "feita" ? "Rota marcada como feita." : "Rota voltou para planejada.");
    guardar(); desenhar();
  },
  rotaRepetir() {
    const hoje = hojeISO();
    const prox = somaDias(rascunho.data, 1);
    const nova = {
      ...structuredClone(rascunho), id: novoId(), data: prox < hoje ? hoje : prox, status: "planejada", pagamentoId: null,
      paradas: rascunho.paradas.map((p) => ({ id: novoId(), txt: p.txt, ok: false })),
    };
    E.rotas.push(nova);
    guardar();
    avisar(`Rota repetida para ${dataCurta(nova.data)}.`);
    location.hash = "#rota-" + nova.id;
  },
  async rotaExcluir() {
    if (!(await confirmar(`Excluir a rota ${rascunho.nome || "sem nome"} de ${dataCurta(rascunho.data)}?`, "Excluir"))) return;
    E.rotas = E.rotas.filter((r) => r.id !== rascunho.id);
    guardar();
    location.hash = "#rotas";
  },

  // --- custo ---
  custoSalvar() {
    const [, id] = rota();
    const valor = centavos($("cValor").value);
    if (valor <= 0) { avisar("Coloque o valor do custo."); return $("cValor").focus(); }
    const dados = {
      valor,
      tipo: document.querySelector("[name=cTipo]:checked").value,
      cat: $("cCat").value,
      desc: $("cDesc").value.trim(),
      data: $("cData").value || hojeISO(),
      repete: $("cRepete").checked,
      fim: $("cRepete").checked ? $("cFim").value || "" : "",
      motoristaId: $("cMot").value,
    };
    dados.reembolsar = !!dados.motoristaId && $("cReemb").checked;
    if (id === "novo") E.custos.push({ id: novoId(), pagamentoId: null, ...dados });
    else Object.assign(E.custos.find((c) => c.id === id), dados);
    guardar();
    mesCustos = mesDe(dados.data);
    avisar(id === "novo" ? "Custo lançado." : "Custo salvo.");
    location.hash = "#custos";
  },
  async custoExcluir() {
    const [, id] = rota();
    const c = E.custos.find((x) => x.id === id);
    const extra = c.repete ? " Ele sai de todos os meses. Se só parou agora, use o campo Último mês." : "";
    if (!(await confirmar(`Excluir ${c.desc || c.cat} (${reais(c.valor)})?${extra}`, "Excluir"))) return;
    E.custos = E.custos.filter((x) => x.id !== id);
    guardar();
    location.hash = "#custos";
  },

  // --- motorista ---
  motSalvar() {
    const [, id] = rota();
    const nome = $("mNome").value.trim();
    if (!nome) { avisar("Coloque o nome do motorista."); return $("mNome").focus(); }
    const freq = $("mFreq").value;
    const dias = [$("mDia1").value, $("mDia2").value].map((x) => parseInt(x, 10)).filter((x) => x >= 1 && x <= 31);
    if (freq === "mensal" && !dias.length) { avisar("Coloque o dia do mês do pagamento."); return $("mDia1").focus(); }
    const dados = {
      nome, tel: $("mTel").value.trim(), valorRota: centavos($("mValor").value), freq,
      dia: Number($("mDia").value), inicio: $("mInicio").value || hojeISO(), dias: [...new Set(dias)].sort((a, b) => a - b),
    };
    if (id === "novo") {
      E.motoristas.push({ id: novoId(), ativo: true, ...dados });
      guardar();
      avisar(`${nome} cadastrado. Que tal pôr o lembrete na agenda?`);
      location.hash = "#motoristas";
    } else {
      Object.assign(motorista(id), dados, { ativo: $("mAtivo").checked });
      guardar();
      avisar("Salvo.");
      desenhar();
    }
  },
  agendaUm(b) {
    const m = motorista(b.dataset.id);
    const hoje = hojeISO();
    const porRota = m.freq === "rota";
    const v = vencimento(E, m, hoje);
    const data = porRota ? (v.total ? v.data : hoje) : null;
    painel(`<h2>Lembrete: pagar ${esc(m.nome)}</h2>
      <p>${porRota ? `Quem recebe no dia de cada rota não tem dia fixo: o lembrete é de um dia só (${dataCurta(data)}).` : "O lembrete se repete em todo dia de pagamento, às " + esc(E.hora) + (E.avisos.vespera || E.avisos.doisDias ? ", e avisa também antes, como está nos Ajustes." : ".")}</p>
      <div class="acoes coluna">
        <button class="botao" data-acao="baixarAgenda" data-id="${m.id}">Agenda Samsung (baixar arquivo)</button>
        <a class="botao claro" href="${esc(linkGoogle(m, { hoje, hora: E.hora, data }))}" target="_blank" rel="noopener">Abrir no Google Agenda</a>
      </div>
      <p class="dica">Na Agenda Samsung: toque na notificação do download e escolha Agenda. Mudou o dia de pagamento? Faça de novo e apague o lembrete antigo.</p>`);
  },
  baixarAgenda(b) {
    const m = motorista(b.dataset.id);
    const hoje = hojeISO();
    const texto = m.freq === "rota"
      ? arquivoUmDia({ titulo: `Pagar ${m.nome}`, data: (() => { const v = vencimento(E, m, hoje); return v.total ? v.data : hoje; })(), hora: E.hora, avisos: E.avisos })
      : arquivoAgenda([m], { hoje, hora: E.hora, empresa: E.empresa, avisos: E.avisos });
    baixar(`pagar-${arquivoNome(m.nome)}.ics`, texto, "text/calendar");
    avisar("Arquivo baixado. Abra e escolha a Agenda.");
  },
  agendaTodos() {
    const lista = E.motoristas.filter((m) => m.ativo && m.freq !== "rota");
    if (!lista.length) return avisar("Ninguém com dia fixo de pagamento.");
    baixar("pagamentos-motoristas.ics", arquivoAgenda(lista, { hoje: hojeISO(), hora: E.hora, empresa: E.empresa, avisos: E.avisos }), "text/calendar");
    const fora = E.motoristas.filter((m) => m.ativo && m.freq === "rota").length;
    avisar(`Lembretes de ${lista.length} motorista(s) baixados.${fora ? ` ${fora} recebe(m) por rota: faça o lembrete de cada um.` : ""}`);
  },

  // --- pagamento ---
  pagar(b) {
    const m = motorista(b.dataset.id);
    const rotas = [...document.querySelectorAll("[data-pr]:checked")].map((c) => c.dataset.pr);
    const custos = [...document.querySelectorAll("[data-pc]:checked")].map((c) => c.dataset.pc);
    const bonus = centavos($("pBonus").value), desconto = centavos($("pDesc").value);
    const valor = totalPagar();
    if (!rotas.length && !custos.length && !bonus) return avisar("Marque pelo menos uma rota ou coloque um valor.");
    const p = { id: novoId(), motoristaId: m.id, data: $("pData").value || hojeISO(), valor, rotas, custos, bonus, desconto, obs: $("pObs").value.trim() };
    E.pagamentos.push(p);
    E.rotas.forEach((r) => { if (rotas.includes(r.id)) r.pagamentoId = p.id; });
    E.custos.forEach((c) => { if (custos.includes(c.id)) c.pagamentoId = p.id; });
    guardar();
    location.hash = "#motorista-" + m.id;
    avisar(`Pagamento de ${reais(valor)} registrado.`);
    setTimeout(() => mostrarRecibo(p), 50);
  },
  recibo(b) { mostrarRecibo(E.pagamentos.find((p) => p.id === b.dataset.id)); },
  copiarRecibo() { copiar($("reciboTxt").textContent); },
  enviarRecibo() { navigator.share({ text: $("reciboTxt").textContent }).catch(() => {}); },
  async desfazerPag(b) {
    const p = E.pagamentos.find((x) => x.id === b.dataset.id);
    if (!(await confirmar(`Desfazer o pagamento de ${reais(p.valor)} de ${dataCurta(p.data)}? As rotas voltam para "a pagar".`, "Desfazer"))) return;
    E.rotas.forEach((r) => { if (r.pagamentoId === p.id) r.pagamentoId = null; });
    E.custos.forEach((c) => { if (c.pagamentoId === p.id) c.pagamentoId = null; });
    E.pagamentos = E.pagamentos.filter((x) => x.id !== p.id);
    guardar(); desenhar();
  },

  // --- ajustes ---
  catAdd(b) {
    E.categorias[b.dataset.tipo].push("Nova categoria");
    guardar(); desenhar();
    const el = $(`cat-${b.dataset.tipo}-${E.categorias[b.dataset.tipo].length - 1}`);
    el?.focus(); el?.select();
  },
  catTira(b) {
    const l = E.categorias[b.dataset.tipo];
    if (l.length > 1) l.splice(Number(b.dataset.i), 1);
    guardar(); desenhar();
  },
  async apagarTudo() {
    if (!(await confirmar("Apagar TODOS os dados deste aparelho (motoristas, rotas, custos, pagamentos e ajustes)? Não tem volta. Se quiser guardar, baixe a cópia antes.", "Apagar tudo"))) return;
    E = vazio();
    guardar(); aplicarAparencia();
    location.hash = "#inicio";
    desenhar();
    avisar("Tudo apagado.");
  },
  relatorioMes() {
    const r = relatorioMes(E, mesInicio, hojeISO());
    baixar(r.nome, r.html, "text/html;charset=utf-8");
    avisar("Relatório baixado. Abra o arquivo para ver ou imprimir.");
  },
  async backup() {
    const r = await salvarCopia(`controle-de-rotas-${hojeISO()}.json`, JSON.stringify(E, null, 1));
    if (r === "cancelado") return;
    E.ultimoBackup = hojeISO();
    guardar();
    if (rota()[0] === "inicio" || rota()[0] === "ajustes") desenhar();
    avisar(r === "compartilhado" ? "Cópia salva." : "Cópia baixada. Guarde no Drive ou mande para o outro aparelho.");
  },
};

// ---------- Eventos ----------
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-acao]");
  if (b && acoes[b.dataset.acao]) { e.preventDefault(); acoes[b.dataset.acao](b, e); }
});

// Enter no campo de nova parada = adicionar
app.addEventListener("keydown", (e) => {
  // (é um textarea para aceitar colar várias linhas; Enter sozinho adiciona)
  if (e.key === "Enter" && !e.shiftKey && e.target.id === "novaParada") { e.preventDefault(); acoes.paradaAdd(); }
});

app.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.r && rascunho) {
    const k = el.dataset.r;
    if (k === "nome" || k === "obs" || k === "km") rascunho[k] = el.value;
    else if (k === "valorMotorista" || k === "valorCobrado") rascunho[k] = centavos(el.value);
    else return;
    if (!rascunhoNovo) guardar();
  } else if (el.dataset.ptxt && rascunho) {
    rascunho.paradas.find((p) => p.id === el.dataset.ptxt).txt = el.value;
    if (!rascunhoNovo) guardar();
  } else if (el.id === "pBonus" || el.id === "pDesc") totalPagar();
  else if (el.id === "aEmpresa") { E.empresa = el.value; guardar(); }
  else if (el.id === "aRodape") { E.rodape = el.value; guardar(); }
  else if (el.dataset.cat) { E.categorias[el.dataset.cat][Number(el.dataset.i)] = el.value; guardar(); }
  else if (el.dataset.aj && "dinheiro" in el.dataset) { definir(el.dataset.aj, centavos(el.value)); guardar(); }
});

// Ajustes com caminho (data-aj="avisos.vespera"): caixinhas e menus.
function definir(caminho, valor) {
  const [a, b] = caminho.split(".");
  if (b) E[a][b] = valor; else E[a] = valor;
}

app.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.r && rascunho) {
    const k = el.dataset.r;
    if (k === "data") rascunho.data = el.value || hojeISO();
    else if (k === "motoristaId") {
      const antes = motorista(rascunho.motoristaId)?.valorRota || 0;
      rascunho.motoristaId = el.value;
      const novoValor = motorista(el.value)?.valorRota || 0;
      if (novoValor && (!rascunho.valorMotorista || rascunho.valorMotorista === antes)) {
        rascunho.valorMotorista = novoValor;
        $("rValMot").value = paraCampo(novoValor);
      }
    } else return;
    if (!rascunhoNovo) guardar();
  } else if (el.dataset.pok && rascunho) {
    rascunho.paradas.find((p) => p.id === el.dataset.pok).ok = el.checked;
    el.closest(".parada").classList.toggle("ok", el.checked);
    if (!rascunhoNovo) guardar();
  } else if (el.name === "cTipo") {
    const tipo = el.value;
    $("cCat").innerHTML = E.categorias[tipo].map((x) => `<option>${esc(x)}</option>`).join("");
    if (rota()[1] === "novo") $("cRepete").checked = tipo === "fixo";
  } else if (el.id === "cMot") $("cReemb").closest("label").hidden = !el.value;
  else if (el.id === "cRepete") $("cFimCaixa").hidden = !el.checked;
  else if (el.id === "mFreq") $("formMot").dataset.freq = el.value;
  else if (el.closest("#formPagar")) totalPagar();
  else if (el.dataset.aj && !("dinheiro" in el.dataset)) {
    const v = el.type === "checkbox" ? el.checked : /^(diasBreve|padrao\.dia|lembrarBackup)$/.test(el.dataset.aj) ? Number(el.value) : el.value;
    definir(el.dataset.aj, v);
    guardar();
    if (el.dataset.aj === "padrao.freq") $("formPadrao").dataset.freq = el.value;
    if (el.dataset.aj.startsWith("avisos")) avisar("Salvo. Refaça os lembretes para valer na agenda.");
  } else if (el.name === "aLetra" || el.name === "aCor") {
    E[el.name === "aLetra" ? "letra" : "cor"] = el.value;
    guardar(); aplicarAparencia();
  } else if (el.id === "aHora") { E.hora = el.value || "08:00"; guardar(); avisar("Hora salva. Refaça os lembretes para valer na agenda."); }
});

// Restaurar backup (o campo de arquivo fica no index.html, fora das telas)
$("arquivoBackup").addEventListener("change", async (e) => {
  const arq = e.target.files[0];
  e.target.value = "";
  if (!arq) return;
  try {
    const novo = normalizar(JSON.parse(await arq.text()));
    const msg = `Trocar os dados deste aparelho pela cópia (${novo.motoristas.length} motorista(s), ${novo.rotas.length} rota(s), ${novo.custos.length} custo(s))? O que está aqui agora será substituído.`;
    if (!(await confirmar(msg, "Restaurar"))) return;
    E = novo;
    guardar(); aplicarAparencia();
    location.hash = "#inicio";
    desenhar();
    avisar("Cópia restaurada.");
  } catch (err) {
    avisar(err.message.startsWith("Esse") ? err.message : "Não consegui ler esse arquivo.");
  }
});

$("painel").addEventListener("click", (e) => { if (e.target.id === "painel" || e.target.closest("[data-fechar]")) $("painel").close(); });
addEventListener("hashchange", () => { scrollTo(0, 0); desenhar(); });

// Voltou para o app (ficou aberto de um dia para o outro)? Atualiza "hoje" nas listas.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && ["inicio", "motoristas", "rotas"].includes(rota()[0])) desenhar();
});

pedirPermanencia();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
aplicarAparencia();
desenhar();
