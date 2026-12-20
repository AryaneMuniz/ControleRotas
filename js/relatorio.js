// relatorio.js — relatório do mês para baixar (arquivo .html que abre no navegador e pode
// ser impresso ou salvo em PDF): resultado, custo por km, cada motorista, custos, rotas
// e pagamentos. Puro (sem tela). Testado em testes/calc.test.js. Nada verde aqui.

import { reais, nomeMes, dataCurta, mesDe, resumoMes, custosDoMes, porMotorista } from "./calc.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tabela = (cab, linhas, total) => `<div class="tab"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
  <tbody>${linhas.join("")}</tbody>${total ? `<tfoot>${total}</tfoot>` : ""}</table></div>`;

export function relatorioMes(E, mes, hoje) {
  const r = resumoMes(E, mes);
  const nomeMot = (id) => E.motoristas.find((m) => m.id === id)?.nome || "Sem motorista";
  const rotas = E.rotas.filter((x) => mesDe(x.data) === mes && x.status === "feita").sort((a, b) => (a.data < b.data ? -1 : 1));
  const custos = custosDoMes(E, mes).sort((a, b) => (a.data < b.data ? -1 : 1));
  const pags = E.pagamentos.filter((p) => mesDe(p.data) === mes).sort((a, b) => (a.data < b.data ? -1 : 1));
  const pm = porMotorista(E, mes);
  const cobrado = E.campos?.cobrado !== false, comKm = E.campos?.km !== false && r.km > 0;
  const titulo = nomeMes(mes);

  const placar = [
    ...(cobrado ? [[reais(r.recebido), "recebido das rotas"]] : []),
    [reais(r.gastos), "gasto no mês"],
    ...(cobrado ? [[reais(r.resultado), "resultado", r.resultado < 0 ? "neg" : "pos"]] : []),
    [String(r.rotas), r.rotas === 1 ? "rota feita" : "rotas feitas"],
    ...(comKm ? [[`${r.km.toLocaleString("pt-BR")} km`, "rodados"], [reais(r.custoKm), "custo por km"]] : []),
  ];

  const corpo = `
  <section>
    <div class="placar">${placar.map(([v, t, c]) => `<div class="${c || ""}"><b>${v}</b><span>${t}</span></div>`).join("")}</div>
    <h3>Para onde foi o dinheiro</h3>
    ${tabela(["", "Valor"], [
      ...(cobrado ? [`<tr><td>Recebido das rotas</td><td>${reais(r.recebido)}</td></tr>`] : []),
      `<tr><td>Motoristas</td><td>${reais(r.motoristas)}</td></tr>`,
      `<tr><td>Custos fixos</td><td>${reais(r.fixos)}</td></tr>`,
      `<tr><td>Custos variáveis</td><td>${reais(r.variaveis)}</td></tr>`,
      ...r.porCategoria.filter(([c]) => c !== "Motoristas").map(([c, v]) => `<tr class="sub"><td>${esc(c)}</td><td>${reais(v)}</td></tr>`),
    ], cobrado ? `<tr><td>Resultado</td><td>${reais(r.resultado)}</td></tr>` : `<tr><td>Total gasto</td><td>${reais(r.gastos)}</td></tr>`)}
  </section>

  ${pm.length ? `<section><h2>Motoristas</h2>
    ${tabela(["Motorista", "Rotas", ...(comKm ? ["Km"] : []), "Ganhou no mês", "Pago no mês", "Falta pagar"],
      pm.map((x) => `<tr><td>${esc(x.m.nome)}</td><td>${x.rotas}</td>${comKm ? `<td>${x.km.toLocaleString("pt-BR")}</td>` : ""}<td>${reais(x.ganhou)}</td><td>${reais(x.pago)}</td><td>${x.aPagar ? reais(x.aPagar) : "–"}</td></tr>`))}
    <p class="nota">"Falta pagar" é tudo o que está pendente hoje, inclusive de meses anteriores.</p></section>` : ""}

  <section><h2>Rotas feitas (${rotas.length})</h2>
    ${rotas.length ? tabela(["Data", "Rota", "Motorista", ...(comKm ? ["Km"] : []), ...(cobrado ? ["Recebido"] : []), "Motorista ganha"],
      rotas.map((x) => `<tr><td>${dataCurta(x.data)}</td><td>${esc(x.nome || "Rota")}</td><td>${esc(nomeMot(x.motoristaId))}</td>${comKm ? `<td>${Number(x.km) || ""}</td>` : ""}${cobrado ? `<td>${reais(x.valorCobrado || 0)}</td>` : ""}<td>${reais(x.valorMotorista || 0)}</td></tr>`))
      : `<p class="nota">Nenhuma rota feita neste mês.</p>`}
  </section>

  <section><h2>Custos (${custos.length})</h2>
    ${custos.length ? tabela(["Data", "Custo", "Tipo", "Valor"],
      custos.map((c) => `<tr><td>${dataCurta(c.data)}</td><td>${esc(c.desc || c.cat)}${c.desc && c.cat ? ` <small>${esc(c.cat)}</small>` : ""}</td><td>${c.tipo === "fixo" ? "Fixo" : "Variável"}${c.recorrente ? " (repete)" : ""}</td><td>${reais(c.valor)}</td></tr>`),
      `<tr><td colspan="3">Total</td><td>${reais(r.fixos + r.variaveis)}</td></tr>`)
      : `<p class="nota">Nenhum custo lançado neste mês.</p>`}
  </section>

  <section><h2>Pagamentos feitos (${pags.length})</h2>
    ${pags.length ? tabela(["Data", "Motorista", "Rotas", "Valor"],
      pags.map((p) => `<tr><td>${dataCurta(p.data)}</td><td>${esc(nomeMot(p.motoristaId))}</td><td>${p.rotas.length}</td><td>${reais(p.valor)}</td></tr>`),
      `<tr><td colspan="3">Total pago</td><td>${reais(pags.reduce((s, p) => s + p.valor, 0))}</td></tr>`)
      : `<p class="nota">Nenhum pagamento neste mês.</p>`}
  </section>`;

  const limpo = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
  const html = `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(E.empresa || "Controle de Rotas")} · ${esc(titulo)}</title>
<style>
  * { box-sizing: border-box; }
  body { font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #121418; margin: 0; background: #eceef1; }
  main { max-width: 900px; margin: 0 auto; padding: 24px 16px 40px; }
  header { background: #121418; color: #fff; border-radius: 14px; padding: 20px 22px; border-bottom: 5px dashed #fff; }
  header h1 { margin: 0 0 4px; font-size: 26px; }
  header p { margin: 0; opacity: .8; }
  header .mes { font-size: 20px; font-weight: 800; opacity: 1; margin-top: 6px; color: #ff5a2c; }
  section { background: #fff; border-radius: 14px; padding: 18px 20px; margin-top: 16px; }
  h2 { margin: 0 0 10px; font-size: 19px; }
  h3 { margin: 18px 0 8px; font-size: 16px; }
  .placar { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 10px; }
  .placar div { border-top: 3px solid #121418; padding-top: 6px; }
  .placar b { display: block; font-size: 22px; }
  .placar .neg b { color: #c63d16; }
  .placar span { font-size: 13px; color: #5b616b; }
  .tab { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: .03em; color: #5b616b; border-bottom: 2px solid #c9ccd2; padding: 6px; }
  td { padding: 6px; border-bottom: 1px solid #e4e6ea; }
  td:last-child, th:last-child { text-align: right; white-space: nowrap; }
  tfoot td { font-weight: 800; border-top: 2px solid #121418; border-bottom: 0; }
  tr.sub td:first-child { padding-left: 22px; color: #5b616b; }
  small { color: #5b616b; }
  .nota { color: #5b616b; font-size: 13px; margin: 8px 0 0; }
  .imprimir { display: block; margin: 16px auto 0; font: 700 16px system-ui, sans-serif; color: #fff; background: #ff5a2c; border: 0; border-radius: 999px; padding: 12px 22px; cursor: pointer; }
  .rodape { color: #5b616b; font-size: 13px; text-align: center; margin-top: 18px; }
  @media print {
    body { background: #fff; } main { padding: 0; } .imprimir { display: none; }
    header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    section { border: 1px solid #d5d8dd; break-inside: avoid-page; }
    tr { break-inside: avoid; }
  }
</style></head><body><main>
<header>
  <h1>${esc(E.empresa || "Controle de Rotas")}</h1>
  <p>Relatório do mês</p>
  <p class="mes">${esc(titulo)}</p>
</header>
${corpo}
<button class="imprimir" onclick="print()">Imprimir ou salvar em PDF</button>
<p class="rodape">Feito no Controle de Rotas em ${hoje.split("-").reverse().join("/")}.</p>
</main></body></html>`;
  return { nome: `relatorio-rotas-${limpo(titulo)}.html`, html };
}
