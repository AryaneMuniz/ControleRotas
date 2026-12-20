// Rodar: node --test testes/   (nomes e valores inventados: o repositório é público)
import { test } from "node:test";
import assert from "node:assert/strict";
import { centavos, reais, proximoDia, vencimento, custosDoMes, resumoMes, somaDias, diasEntre, somaMes, descreverFrequencia } from "../js/calc.js";
import { regra, arquivoAgenda } from "../js/agenda.js";

test("dinheiro", () => {
  assert.equal(centavos("1.234,56"), 123456);
  assert.equal(centavos("80"), 8000);
  assert.equal(centavos("12.5"), 1250);
  assert.equal(centavos("R$ 45,90"), 4590);
  assert.equal(centavos(""), 0);
  assert.equal(centavos("abc"), 0);
  assert.equal(reais(123456).replace(/\s/g, " "), "R$ 1.234,56");
});

test("datas", () => {
  assert.equal(somaDias("2026-12-30", 3), "2027-01-02");
  assert.equal(diasEntre("2026-12-19", "2027-01-02"), 14);
  assert.equal(somaMes("2026-12", 1), "2027-01");
  assert.equal(somaMes("2026-01", -1), "2025-12");
});

test("próximo dia de pagamento", () => {
  // 19/12/2026 é sábado
  assert.equal(proximoDia({ freq: "semanal", dia: 5 }, "2026-12-19"), "2026-12-25"); // sexta
  assert.equal(proximoDia({ freq: "semanal", dia: 6 }, "2026-12-19"), "2026-12-19"); // hoje mesmo
  assert.equal(proximoDia({ freq: "duas", inicio: "2026-12-04" }, "2026-12-19"), "2027-01-01");
  assert.equal(proximoDia({ freq: "duas", inicio: "2027-01-15" }, "2026-12-19"), "2027-01-01"); // anda para trás também
  assert.equal(proximoDia({ freq: "mensal", dias: [5, 20] }, "2026-12-19"), "2026-12-20");
  assert.equal(proximoDia({ freq: "mensal", dias: [5, 20] }, "2026-12-21"), "2027-01-05");
  assert.equal(proximoDia({ freq: "mensal", dias: [31] }, "2027-02-10"), "2027-02-28"); // último dia
  assert.equal(proximoDia({ freq: "rota" }, "2026-12-19"), "2026-12-19");
});

test("texto da frequência", () => {
  assert.equal(descreverFrequencia({ freq: "semanal", dia: 5 }), "Toda sexta");
  assert.equal(descreverFrequencia({ freq: "semanal", dia: 6 }), "Todo sábado");
  assert.equal(descreverFrequencia({ freq: "mensal", dias: [5, 31] }), "Todo dia 5 e último");
});

const base = () => ({
  motoristas: [{ id: "m1", nome: "Carlos", freq: "semanal", dia: 5 }],
  rotas: [
    { id: "r1", data: "2026-12-14", motoristaId: "m1", status: "feita", valorMotorista: 15000, valorCobrado: 40000, km: 120 },
    { id: "r2", data: "2026-12-16", motoristaId: "m1", status: "feita", valorMotorista: 15000, valorCobrado: 38000, km: 90 },
    { id: "r3", data: "2026-12-20", motoristaId: "m1", status: "planejada", valorMotorista: 15000 },
    { id: "r4", data: "2026-12-10", motoristaId: "m1", status: "feita", valorMotorista: 15000, pagamentoId: "p1", valorCobrado: 30000 },
  ],
  custos: [
    { id: "c1", data: "2026-12-15", tipo: "variavel", cat: "Combustível", valor: 25000, motoristaId: "m1", reembolsar: true },
    { id: "c2", data: "2026-11-05", tipo: "fixo", cat: "Seguro", valor: 50000, repete: true },
    { id: "c3", data: "2026-12-02", tipo: "variavel", cat: "Pedágio", valor: 1800 },
    { id: "c4", data: "2026-10-31", tipo: "fixo", cat: "Aluguel", valor: 120000, repete: true, fim: "2026-11" },
  ],
});

test("quanto e quando pagar", () => {
  const E = base();
  const v = vencimento(E, E.motoristas[0], "2026-12-19");
  assert.equal(v.total, 15000 + 15000 + 25000); // 2 rotas feitas não pagas + reembolso
  assert.deepEqual(v.rotas.map((r) => r.id), ["r1", "r2"]);
  assert.equal(v.data, "2026-12-18"); // primeira sexta depois da rota mais antiga (14/12)
  assert.equal(v.status, "atrasado");
  assert.equal(vencimento(E, E.motoristas[0], "2026-12-17").status, "breve");
  // tudo pago → nada
  E.rotas.forEach((r) => (r.pagamentoId = "x"));
  E.custos[0].pagamentoId = "x";
  assert.equal(vencimento(E, E.motoristas[0], "2026-12-19").status, "nada");
});

test("custos que se repetem", () => {
  const E = base();
  const dez = custosDoMes(E, "2026-12");
  assert.deepEqual(dez.map((c) => c.id).sort(), ["c1", "c2", "c3"]); // aluguel terminou em novembro
  assert.equal(dez.find((c) => c.id === "c2").data, "2026-12-05");
  assert.equal(custosDoMes(E, "2026-11").find((c) => c.id === "c4").data, "2026-11-30"); // dia 31 → 30
  assert.equal(custosDoMes(E, "2026-10").length, 1);
});

test("resumo do mês", () => {
  const r = resumoMes(base(), "2026-12");
  assert.equal(r.rotas, 3);
  assert.equal(r.km, 210);
  assert.equal(r.recebido, 108000);
  assert.equal(r.motoristas, 45000);
  assert.equal(r.fixos, 50000);
  assert.equal(r.variaveis, 26800);
  assert.equal(r.resultado, 108000 - 45000 - 50000 - 26800);
  assert.deepEqual(r.porCategoria[0], ["Seguro", 50000]);
});

test("lembrete na agenda", () => {
  assert.equal(regra({ freq: "semanal", dia: 5 }), "FREQ=WEEKLY;BYDAY=FR");
  assert.equal(regra({ freq: "duas", inicio: "2026-12-18" }), "FREQ=WEEKLY;INTERVAL=2;BYDAY=FR");
  assert.equal(regra({ freq: "mensal", dias: [5, 31] }), "FREQ=MONTHLY;BYMONTHDAY=5,-1");
  assert.equal(regra({ freq: "rota" }), null);
  const ics = arquivoAgenda([{ id: "m1", nome: "Carlos, o Rápido", freq: "semanal", dia: 5 }], { hoje: "2026-12-19", hora: "08:00", agora: new Date(Date.UTC(2026, 11, 19, 12)) });
  assert.match(ics, /DTSTART:20261225T080000\r\n/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=FR\r\n/);
  assert.match(ics, /SUMMARY:Pagar Carlos\\, o Rápido\r\n/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
});

test("resumo por motorista", async () => {
  const { porMotorista } = await import("../js/calc.js");
  const E = {
    motoristas: [{ id: "m1", nome: "Zeca", ativo: true }, { id: "m2", nome: "Beto", ativo: true }, { id: "m3", nome: "Antigo", ativo: false }],
    rotas: [
      { id: "r1", motoristaId: "m1", data: "2026-12-02", status: "feita", valorMotorista: 10000, km: 40, pagamentoId: "p1" },
      { id: "r2", motoristaId: "m1", data: "2026-12-09", status: "feita", valorMotorista: 12000, km: "35" },
      { id: "r3", motoristaId: "m2", data: "2026-11-30", status: "feita", valorMotorista: 9000 },
      { id: "r4", motoristaId: "m2", data: "2026-12-10", status: "planejada", valorMotorista: 9000 },
    ],
    custos: [{ id: "c1", motoristaId: "m1", data: "2026-12-09", valor: 2500, reembolsar: true }],
    pagamentos: [{ id: "p1", motoristaId: "m1", data: "2026-12-05", valor: 10000 }],
  };
  const l = porMotorista(E, "2026-12");
  assert.deepEqual(l.map((x) => x.m.nome), ["Zeca", "Beto"]);
  assert.deepEqual([l[0].rotas, l[0].km, l[0].ganhou, l[0].pago, l[0].aPagar], [2, 75, 22000, 10000, 14500]);
  assert.deepEqual([l[1].rotas, l[1].ganhou, l[1].aPagar], [0, 0, 9000]);
});

test("link do WhatsApp", async () => {
  const { linkWhatsApp } = await import("../js/calc.js");
  assert.equal(linkWhatsApp("(11) 98765-4321", "Oi, tudo bem?"), "https://wa.me/5511987654321?text=Oi%2C%20tudo%20bem%3F");
  assert.equal(linkWhatsApp("+55 11 98765-4321", "a"), "https://wa.me/5511987654321?text=a");
  assert.equal(linkWhatsApp("", "a b"), "https://wa.me/?text=a%20b");
});

test("custo por km", async () => {
  const { resumoMes } = await import("../js/calc.js");
  const E = {
    rotas: [{ id: "r", data: "2026-12-02", status: "feita", valorMotorista: 10000, valorCobrado: 30000, km: 100 }],
    custos: [{ id: "c", data: "2026-12-03", tipo: "variavel", cat: "Combustível", valor: 5000 }],
  };
  const r = resumoMes(E, "2026-12");
  assert.deepEqual([r.custoKm, r.combustivelKm, r.recebidoKm, r.combustivel], [150, 50, 300, 5000]);
});

test("relatório do mês", async () => {
  const { relatorioMes } = await import("../js/relatorio.js");
  const E = {
    empresa: "Entregas <Teste>", campos: { cobrado: true, km: true },
    motoristas: [{ id: "m1", nome: "Zeca", ativo: true }],
    rotas: [{ id: "r1", nome: "Centro", motoristaId: "m1", data: "2026-12-02", status: "feita", valorMotorista: 10000, valorCobrado: 30000, km: 100 },
            { id: "r2", nome: "Antiga", motoristaId: "m1", data: "2026-11-02", status: "feita", valorMotorista: 9000, valorCobrado: 0, km: 10 }],
    custos: [{ id: "c1", data: "2026-12-03", tipo: "variavel", cat: "Combustível", valor: 5000 }],
    pagamentos: [{ id: "p1", motoristaId: "m1", data: "2026-12-05", valor: 10000, rotas: ["r1"], custos: [] }],
  };
  const r = relatorioMes(E, "2026-12", "2026-12-20");
  assert.equal(r.nome, "relatorio-rotas-dezembro-de-2026.html");
  assert.match(r.html, /Entregas &lt;Teste&gt;/);
  assert.match(r.html, /Centro/);
  assert.doesNotMatch(r.html, /Antiga/);
  assert.match(r.html, /R\$\s?150,00/);  // resultado 300 - 100 - 50
  assert.doesNotMatch(r.html, /green|#0f0|#00ff00/i);
});
