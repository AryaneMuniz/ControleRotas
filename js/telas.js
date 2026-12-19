// telas.js — devolve o HTML de cada tela (só desenha; quem reage aos toques é o app.js).
// Todo texto digitado passa pelo esc() antes de virar HTML.

import {
  CATEGORIAS, FREQUENCIAS, DIAS_SEMANA, reais, paraCampo, quando, dataCurta, nomeMes, mesDe,
  vencimento, custosDoMes, resumoMes, descreverFrequencia, proximoDia,
} from "./calc.js";
import { icone } from "./icones.js";

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nomeMot = (E, id) => E.motoristas.find((m) => m.id === id)?.nome || "Sem motorista";
const ativos = (E) => E.motoristas.filter((m) => m.ativo).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
const sel = (cond) => (cond ? " selected" : "");
const marc = (cond) => (cond ? " checked" : "");

const STATUS = {
  atrasado: "Atrasado",
  hoje: "Hoje",
  breve: "Em breve",
  futuro: "Programado",
};

function topo(titulo, { voltar, extra = "" } = {}) {
  return `<header class="topo">
    ${voltar ? `<a class="icone-bt" href="${voltar}" aria-label="Voltar">${icone("voltar")}</a>` : ""}
    <h1>${titulo}</h1>${extra}
  </header>`;
}

function seletorMes(mes, acao) {
  return `<div class="mes">
    <button class="icone-bt" data-acao="${acao}" data-n="-1" aria-label="Mês anterior">${icone("esq")}</button>
    <strong>${nomeMes(mes)}</strong>
    <button class="icone-bt" data-acao="${acao}" data-n="1" aria-label="Próximo mês">${icone("dir")}</button>
  </div>`;
}

// ---------- Início ----------
export function telaInicio(E, hoje, mes) {
  const pag = ativos(E).map((m) => ({ m, v: vencimento(E, m, hoje) })).filter((x) => x.v.status !== "nada").sort((a, b) => (a.v.data < b.v.data ? -1 : 1));
  const deHoje = E.rotas.filter((r) => r.data === hoje).sort((a, b) => (a.status > b.status ? -1 : 1));
  const r = resumoMes(E, mes);
  const maior = Math.max(r.recebido, r.motoristas, r.fixos, r.variaveis, 1);
  const linha = (rot, v, cls) => `<div class="barra-linha"><span>${rot}</span><b>${reais(v)}</b><i class="${cls}" style="width:${(v / maior) * 100}%"></i></div>`;

  const vazioTudo = !E.motoristas.length && !E.rotas.length && !E.custos.length;
  return `
  ${topo(E.empresa ? esc(E.empresa) : "Controle de Rotas", { extra: `<a class="icone-bt" href="#ajustes" aria-label="Ajustes">${icone("ajustes")}</a>` })}
  ${vazioTudo ? `
  <section class="bloco boas-vindas">
    <h2>Vamos começar</h2>
    <p>Cadastre os motoristas, com quanto cada um ganha por rota e o dia em que você paga. Depois é só lançar as rotas e os custos.</p>
    <a class="botao" href="#motorista-novo">${icone("motorista")} Cadastrar motorista</a>
  </section>` : ""}

  <section class="bloco">
    <h2>Pagamentos</h2>
    ${pag.length ? pag.map(({ m, v }) => `
      <a class="item pagar ${v.status}" href="#pagar-${m.id}">
        <span class="princ"><b>${esc(m.nome)}</b><small>${v.rotas.length} rota(s)${v.custos.length ? ` + ${v.custos.length} reembolso(s)` : ""} · ${quando(v.data, hoje)}</small></span>
        <span class="valor">${reais(v.total)}<em class="selo ${v.status}">${STATUS[v.status]}</em></span>
      </a>`).join("") : `<p class="apagado">Nenhum pagamento pendente.</p>`}
  </section>

  <section class="bloco">
    <div class="titulo-linha"><h2>Rotas de hoje</h2><a class="chip" href="#rota-nova">${icone("mais")} Nova rota</a></div>
    ${deHoje.length ? deHoje.map((x) => itemRota(E, x, hoje)).join("") : `<p class="apagado">Nenhuma rota para hoje.</p>`}
  </section>

  <section class="bloco">
    ${seletorMes(mes, "mesInicio")}
    <div class="resultado"><span>Resultado do mês</span><b class="${r.resultado < 0 ? "neg" : ""}">${reais(r.resultado)}</b>
      <small>${r.rotas} rota(s) feita(s)${r.km ? ` · ${r.km.toLocaleString("pt-BR")} km` : ""}</small></div>
    ${linha("Recebido das rotas", r.recebido, "c-rec")}
    ${linha("Motoristas", r.motoristas, "c-mot")}
    ${linha("Custos fixos", r.fixos, "c-fix")}
    ${linha("Custos variáveis", r.variaveis, "c-var")}
    ${r.porCategoria.length ? `<h3>Para onde foi o dinheiro</h3>
      ${r.porCategoria.map(([cat, v]) => `<div class="barra-linha fina"><span>${esc(cat)}</span><b>${reais(v)}</b><i class="c-mot" style="width:${(v / r.porCategoria[0][1]) * 100}%"></i></div>`).join("")}` : ""}
  </section>`;
}

// ---------- Rotas ----------
function itemRota(E, r, hoje) {
  const feitas = r.paradas.filter((p) => p.ok).length;
  return `<a class="item rota ${r.status}" href="#rota-${r.id}">
    <span class="princ"><b>${esc(r.nome || "Rota sem nome")}</b>
      <small>${quando(r.data, hoje)} · ${esc(nomeMot(E, r.motoristaId))}${r.paradas.length ? ` · ${feitas}/${r.paradas.length} paradas` : ""}</small></span>
    <span class="valor">${r.valorMotorista ? reais(r.valorMotorista) : ""}<em class="selo ${r.status === "feita" ? "feita" : "planejada"}">${r.status === "feita" ? (r.pagamentoId ? "Paga" : "Feita") : "Planejada"}</em></span>
  </a>`;
}

export function telaRotas(E, hoje, filtro) {
  const proximas = E.rotas.filter((r) => r.status !== "feita").sort((a, b) => (a.data < b.data ? -1 : 1));
  const feitas = E.rotas.filter((r) => r.status === "feita").sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 80);
  const lista = filtro === "feitas" ? feitas : proximas;
  return `
  ${topo("Rotas", { extra: `<a class="botao pequeno" href="#rota-nova">${icone("mais")} Nova</a>` })}
  <div class="abas-mini" role="tablist">
    <button role="tab" data-acao="filtroRotas" data-f="proximas" aria-selected="${filtro !== "feitas"}">A fazer (${proximas.length})</button>
    <button role="tab" data-acao="filtroRotas" data-f="feitas" aria-selected="${filtro === "feitas"}">Feitas</button>
  </div>
  <section class="bloco">
    ${lista.length ? lista.map((r) => itemRota(E, r, hoje)).join("") : `<p class="apagado">${filtro === "feitas" ? "Nenhuma rota feita ainda." : "Nenhuma rota a fazer. Toque em Nova para montar uma."}</p>`}
  </section>`;
}

export function telaRota(E, r, novo, hoje) {
  const paga = !!r.pagamentoId;
  const pg = paga ? E.pagamentos.find((p) => p.id === r.pagamentoId) : null;
  const trava = paga ? " disabled" : "";
  return `
  ${topo(novo ? "Nova rota" : "Rota", { voltar: "#rotas" })}
  <section class="bloco form">
    ${paga ? `<p class="aviso-info">Já paga ao motorista em ${dataCurta(pg?.data || r.data)}. Motorista e valor ficam travados.</p>` : ""}
    <label for="rNome">Nome da rota</label>
    <input id="rNome" data-r="nome" autocomplete="off" placeholder="Ex.: Centro + Zona Sul" value="${esc(r.nome)}">
    <div class="duas">
      <div><label for="rData">Dia</label><input type="date" id="rData" data-r="data" value="${r.data}"></div>
      <div><label for="rKm">Km (opcional)</label><input id="rKm" data-r="km" inputmode="numeric" value="${esc(r.km || "")}"></div>
    </div>
    <label for="rMot">Motorista</label>
    <select id="rMot" data-r="motoristaId"${trava}>
      <option value="">Escolher depois</option>
      ${E.motoristas.filter((m) => m.ativo || m.id === r.motoristaId).map((m) => `<option value="${m.id}"${sel(m.id === r.motoristaId)}>${esc(m.nome)}</option>`).join("")}
    </select>
    <div class="duas">
      <div><label for="rValMot">Pagar ao motorista</label><input id="rValMot" data-r="valorMotorista" inputmode="decimal" placeholder="0,00" value="${paraCampo(r.valorMotorista)}"${trava}></div>
      <div><label for="rValCob">Recebido pela rota</label><input id="rValCob" data-r="valorCobrado" inputmode="decimal" placeholder="opcional" value="${paraCampo(r.valorCobrado)}"></div>
    </div>

    <h2>Paradas <small>${r.paradas.length}</small></h2>
    <div class="paradas">
      ${r.paradas.map((p, i) => `
      <div class="parada${p.ok ? " ok" : ""}">
        <label class="ck" for="pk-${p.id}" aria-label="Entregue"><input type="checkbox" id="pk-${p.id}" data-pok="${p.id}"${marc(p.ok)}></label>
        <label for="pt-${p.id}" class="oculto">Parada ${i + 1}</label>
        <input id="pt-${p.id}" data-ptxt="${p.id}" autocomplete="off" value="${esc(p.txt)}">
        <button class="icone-bt" data-acao="paradaSobe" data-id="${p.id}" aria-label="Subir parada"${i ? "" : " disabled"}>${icone("cima")}</button>
        <button class="icone-bt" data-acao="paradaTira" data-id="${p.id}" aria-label="Tirar parada">${icone("lixo")}</button>
      </div>`).join("")}
    </div>
    <div class="add-parada">
      <label for="novaParada" class="oculto">Nova parada</label>
      <textarea id="novaParada" rows="1" autocomplete="off" placeholder="Endereço, cliente ou bairro"></textarea>
      <button class="botao" data-acao="paradaAdd">${icone("mais")}<span class="oculto">Adicionar parada</span></button>
    </div>
    <p class="dica">Dá para colar várias de uma vez, uma por linha.</p>

    <label for="rObs">Observação</label>
    <textarea id="rObs" data-r="obs" rows="2">${esc(r.obs || "")}</textarea>

    <div class="acoes">
      ${novo
        ? `<button class="botao grande" data-acao="rotaCriar">Criar rota</button>`
        : `<button class="botao grande" data-acao="rotaStatus">${r.status === "feita" ? "Voltar para planejada" : `${icone("check")} Marcar como feita`}</button>`}
    </div>
    ${novo ? "" : `<div class="acoes">
      <button class="chip" data-acao="rotaRepetir">${icone("repetir")} Repetir esta rota</button>
      ${paga ? "" : `<button class="chip perigo" data-acao="rotaExcluir">${icone("lixo")} Excluir</button>`}
    </div>
    <p class="dica">As mudanças são salvas sozinhas.</p>`}
  </section>`;
}

// ---------- Custos ----------
export function telaCustos(E, mes) {
  const lista = custosDoMes(E, mes);
  const fixos = lista.filter((c) => c.tipo === "fixo"), vars = lista.filter((c) => c.tipo !== "fixo");
  const soma = (l) => l.reduce((s, c) => s + c.valor, 0);
  const item = (c) => `<a class="item" href="#custo-${c.id}">
      <span class="princ"><b>${esc(c.desc || c.cat)}</b><small>${dataCurta(c.data)} · ${esc(c.cat)}${c.repete ? " · todo mês" : ""}${c.motoristaId ? " · " + esc(nomeMot(E, c.motoristaId)) : ""}${c.reembolsar ? (c.pagamentoId ? " · reembolsado" : " · reembolsar") : ""}</small></span>
      <span class="valor">${reais(c.valor)}</span></a>`;
  return `
  ${topo("Custos", { extra: `<a class="botao pequeno" href="#custo-novo">${icone("mais")} Lançar</a>` })}
  <section class="bloco">
    ${seletorMes(mes, "mesCustos")}
    <div class="dois-num">
      <div><span>Fixos</span><b class="c-fix-t">${reais(soma(fixos))}</b></div>
      <div><span>Variáveis</span><b class="c-var-t">${reais(soma(vars))}</b></div>
    </div>
  </section>
  <section class="bloco"><h2>Fixos</h2>${fixos.map(item).join("") || `<p class="apagado">Nenhum custo fixo neste mês.</p>`}</section>
  <section class="bloco"><h2>Variáveis</h2>${vars.map(item).join("") || `<p class="apagado">Nenhum custo variável neste mês.</p>`}</section>`;
}

export function telaCusto(E, c, novo) {
  const cats = CATEGORIAS[c.tipo === "fixo" ? "fixo" : "variavel"];
  return `
  ${topo(novo ? "Lançar custo" : "Custo", { voltar: "#custos" })}
  <section class="bloco form">
    <label for="cValor">Valor</label>
    <input id="cValor" class="valor-grande" inputmode="decimal" placeholder="0,00" value="${paraCampo(c.valor)}">
    <div class="segmento" role="radiogroup" aria-label="Tipo">
      <label><input type="radio" name="cTipo" value="variavel"${marc(c.tipo !== "fixo")}><span>Variável</span></label>
      <label><input type="radio" name="cTipo" value="fixo"${marc(c.tipo === "fixo")}><span>Fixo</span></label>
    </div>
    <label for="cCat">Categoria</label>
    <select id="cCat">${[...new Set([...cats, c.cat].filter(Boolean))].map((x) => `<option${sel(x === c.cat)}>${esc(x)}</option>`).join("")}</select>
    <label for="cDesc">Descrição (opcional)</label>
    <input id="cDesc" autocomplete="off" placeholder="Ex.: Troca de óleo do Fiorino" value="${esc(c.desc || "")}">
    <label for="cData">Dia</label>
    <input type="date" id="cData" value="${c.data}">
    <label class="ck" for="cRepete"><input type="checkbox" id="cRepete"${marc(c.repete)}><span>Repete todo mês</span></label>
    <div id="cFimCaixa"${c.repete && !novo ? "" : " hidden"}>
      <label for="cFim">Último mês (deixe vazio se continua)</label>
      <input type="month" id="cFim" value="${c.fim || ""}">
    </div>
    <label for="cMot">Ligado a um motorista (opcional)</label>
    <select id="cMot">
      <option value="">Nenhum</option>
      ${E.motoristas.filter((m) => m.ativo || m.id === c.motoristaId).map((m) => `<option value="${m.id}"${sel(m.id === c.motoristaId)}>${esc(m.nome)}</option>`).join("")}
    </select>
    <label class="ck" for="cReemb"${c.motoristaId ? "" : " hidden"}><input type="checkbox" id="cReemb"${marc(c.reembolsar)}${c.pagamentoId ? " disabled" : ""}><span>O motorista pagou do bolso: devolver no pagamento</span></label>
    ${c.repete && !novo ? `<p class="dica">Mudar aqui muda todos os meses deste custo.</p>` : ""}
    <button class="botao grande" data-acao="custoSalvar">${novo ? "Lançar custo" : "Salvar"}</button>
    ${novo ? "" : `<div class="acoes"><button class="chip perigo" data-acao="custoExcluir">${icone("lixo")} Excluir</button></div>`}
  </section>`;
}

// ---------- Motoristas ----------
export function telaMotoristas(E, hoje) {
  const lista = ativos(E);
  const fora = E.motoristas.filter((m) => !m.ativo);
  const card = (m) => {
    const v = vencimento(E, m, hoje);
    return `<div class="cartao">
      <a class="item" href="#motorista-${m.id}">
        <span class="princ"><b>${esc(m.nome)}</b><small>${descreverFrequencia(m)}${m.valorRota ? ` · ${reais(m.valorRota)} por rota` : ""}</small></span>
        <span class="valor">${v.total ? reais(v.total) : "Em dia"}${v.total ? `<em class="selo ${v.status}">${v.status === "hoje" ? "Hoje" : `${STATUS[v.status]} · ${quando(v.data, hoje)}`}</em>` : `<em class="selo planejada">Próximo: ${quando(v.data, hoje)}</em>`}</span>
      </a>
      <div class="acoes">
        ${v.total ? `<a class="botao pequeno" href="#pagar-${m.id}">Pagar</a>` : ""}
        <button class="chip" data-acao="agendaUm" data-id="${m.id}">${icone("agenda")} Lembrete na agenda</button>
      </div>
    </div>`;
  };
  return `
  ${topo("Motoristas", { extra: `<a class="botao pequeno" href="#motorista-novo">${icone("mais")} Novo</a>` })}
  <section class="bloco">
    ${lista.length ? lista.map(card).join("") : `<p class="apagado">Nenhum motorista ainda.</p>`}
    ${lista.length > 1 ? `<button class="botao claro largo" data-acao="agendaTodos">${icone("agenda")} Lembretes de todos na agenda</button>` : ""}
  </section>
  ${fora.length ? `<section class="bloco"><details><summary>Não trabalham mais (${fora.length})</summary>
    ${fora.map((m) => `<a class="item" href="#motorista-${m.id}"><span class="princ"><b>${esc(m.nome)}</b></span></a>`).join("")}</details></section>` : ""}`;
}

export function telaMotorista(E, m, novo, hoje) {
  const pags = E.pagamentos.filter((p) => p.motoristaId === m.id).sort((a, b) => (a.data < b.data ? 1 : -1));
  const v = novo ? null : vencimento(E, m, hoje);
  const d = m.dias || [5];
  return `
  ${topo(novo ? "Novo motorista" : esc(m.nome), { voltar: "#motoristas" })}
  <section class="bloco form" id="formMot" data-freq="${m.freq}">
    <label for="mNome">Nome</label>
    <input id="mNome" autocomplete="off" value="${esc(m.nome)}">
    <label for="mTel">Telefone (opcional)</label>
    <input id="mTel" type="tel" autocomplete="off" value="${esc(m.tel || "")}">
    <label for="mValor">Quanto ganha por rota (padrão)</label>
    <input id="mValor" inputmode="decimal" placeholder="0,00" value="${paraCampo(m.valorRota)}">
    <p class="dica">Vem preenchido em cada rota nova, e dá para mudar rota a rota.</p>
    <label for="mFreq">Quando você paga</label>
    <select id="mFreq">${Object.entries(FREQUENCIAS).map(([k, t]) => `<option value="${k}"${sel(k === m.freq)}>${t}</option>`).join("")}</select>
    <div class="so-semanal">
      <label for="mDia">Dia da semana</label>
      <select id="mDia">${DIAS_SEMANA.map((t, i) => `<option value="${i}"${sel(Number(m.dia ?? 5) === i)}>${t}</option>`).join("")}</select>
    </div>
    <div class="so-duas">
      <label for="mInicio">Próximo dia de pagamento</label>
      <input type="date" id="mInicio" value="${m.inicio || proximoDia({ freq: "semanal", dia: 5 }, hoje)}">
    </div>
    <div class="so-mensal duas">
      <div><label for="mDia1">Dia do mês</label><input id="mDia1" inputmode="numeric" value="${d[0] ?? ""}"></div>
      <div><label for="mDia2">2º dia (opcional)</label><input id="mDia2" inputmode="numeric" placeholder="ex.: 20" value="${d[1] ?? ""}"></div>
    </div>
    <p class="dica so-mensal">31 = último dia do mês.</p>
    ${novo ? "" : `<label class="ck" for="mAtivo"><input type="checkbox" id="mAtivo"${marc(m.ativo)}><span>Ainda trabalha comigo</span></label>`}
    <button class="botao grande" data-acao="motSalvar">${novo ? "Cadastrar" : "Salvar"}</button>
  </section>
  ${novo ? "" : `
  <section class="bloco">
    <h2>A pagar</h2>
    ${v.total ? `<div class="resultado"><b>${reais(v.total)}</b><small>${STATUS[v.status]} · ${quando(v.data, hoje)}</small></div>
      <a class="botao largo" href="#pagar-${m.id}">Pagar agora</a>` : `<p class="apagado">Nada pendente. Próximo dia de pagamento: ${quando(v.data, hoje)}.</p>`}
    <button class="chip" data-acao="agendaUm" data-id="${m.id}">${icone("agenda")} Lembrete na agenda</button>
  </section>
  <section class="bloco">
    <h2>Pagamentos feitos</h2>
    ${pags.length ? pags.map((p) => `<div class="item">
        <span class="princ"><b>${reais(p.valor)}</b><small>${dataCurta(p.data)} · ${p.rotas.length} rota(s)${p.obs ? " · " + esc(p.obs) : ""}</small></span>
        <span class="acoes">
          <button class="icone-bt" data-acao="recibo" data-id="${p.id}" aria-label="Copiar recibo">${icone("copiar")}</button>
          <button class="icone-bt" data-acao="desfazerPag" data-id="${p.id}" aria-label="Desfazer pagamento">${icone("lixo")}</button>
        </span></div>`).join("") : `<p class="apagado">Nenhum ainda.</p>`}
  </section>`}`;
}

// ---------- Pagar ----------
export function telaPagar(E, m, hoje) {
  const v = vencimento(E, m, hoje);
  return `
  ${topo(`Pagar ${esc(m.nome)}`, { voltar: `#motorista-${m.id}` })}
  <section class="bloco form" id="formPagar">
    ${v.total ? "" : `<p class="apagado">Nada pendente para ${esc(m.nome)}.</p>`}
    ${v.rotas.length ? `<h2>Rotas</h2>` : ""}
    ${v.rotas.map((r) => `<label class="item ck-linha" for="pr-${r.id}">
        <input type="checkbox" id="pr-${r.id}" data-pr="${r.id}" data-v="${r.valorMotorista}" checked>
        <span class="princ"><b>${esc(r.nome || "Rota")}</b><small>${dataCurta(r.data)}</small></span><span class="valor">${reais(r.valorMotorista)}</span></label>`).join("")}
    ${v.custos.length ? `<h2>Reembolsos</h2>` : ""}
    ${v.custos.map((c) => `<label class="item ck-linha" for="pc-${c.id}">
        <input type="checkbox" id="pc-${c.id}" data-pc="${c.id}" data-v="${c.valor}" checked>
        <span class="princ"><b>${esc(c.desc || c.cat)}</b><small>${dataCurta(c.data)}</small></span><span class="valor">${reais(c.valor)}</span></label>`).join("")}
    <div class="duas">
      <div><label for="pBonus">Bônus / extra (+)</label><input id="pBonus" inputmode="decimal" placeholder="0,00"></div>
      <div><label for="pDesc">Vale / desconto (−)</label><input id="pDesc" inputmode="decimal" placeholder="0,00"></div>
    </div>
    <label for="pData">Dia do pagamento</label>
    <input type="date" id="pData" value="${hoje}">
    <label for="pObs">Observação (opcional)</label>
    <input id="pObs" autocomplete="off" placeholder="Ex.: Pix">
    <div class="resultado"><span>Total</span><b id="pTotal">${reais(v.total)}</b></div>
    <button class="botao grande" data-acao="pagar" data-id="${m.id}">Registrar pagamento</button>
  </section>`;
}

// ---------- Ajustes ----------
export function telaAjustes(E) {
  return `
  ${topo("Ajustes", { voltar: "#inicio" })}
  <section class="bloco form">
    <label for="aEmpresa">Nome da empresa (aparece no topo)</label>
    <input id="aEmpresa" autocomplete="off" value="${esc(E.empresa)}">
    <label for="aHora">Hora do lembrete de pagamento</label>
    <input type="time" id="aHora" value="${E.hora}">
  </section>
  <section class="bloco">
    <h2>Lembrete de pagamento</h2>
    <p>Em Motoristas, toque em <b>Lembrete na agenda</b>. O celular baixa um arquivo de agenda: abra a notificação do download e escolha <b>Agenda</b> (Samsung) ou <b>Google Agenda</b>. O evento se repete no dia de pagar e avisa na hora escolhida e um dia antes, mesmo com o app fechado.</p>
    <p class="dica">Mudou o dia de pagamento de alguém? Faça o lembrete de novo e apague o antigo na agenda.</p>
  </section>
  <section class="bloco">
    <h2>Cópia de segurança</h2>
    <p class="dica">Os dados ficam só neste aparelho. Para usar no celular e no tablet, baixe a cópia em um e restaure no outro. Guarde uma cópia no Drive de vez em quando.</p>
    <div class="acoes">
      <button class="botao" data-acao="backup">${icone("baixar")} Baixar cópia</button>
      <label class="botao claro" for="arquivoBackup">Restaurar de um arquivo</label>
    </div>
  </section>`;
}
