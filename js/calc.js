// calc.js — as contas do app (datas, dinheiro, quanto pagar a cada motorista, resumo do mês).
// É "puro": recebe dados e devolve resultado, sem tela nem armazenamento. Testado em testes/.
// Dinheiro sempre em CENTAVOS (número inteiro), para não errar arredondamento.

export const CATEGORIAS = {
  fixo: ["Aluguel", "Seguro", "Parcela do veículo", "IPVA / licenciamento", "Celular / internet", "Contador", "Impostos", "Outros"],
  variavel: ["Combustível", "Manutenção", "Pedágio", "Estacionamento", "Alimentação", "Lavagem", "Multa", "Outros"],
};

export const FREQUENCIAS = {
  semanal: "Toda semana",
  duas: "A cada 2 semanas",
  mensal: "Todo mês",
  rota: "No dia de cada rota",
};

export const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// ---------- Dinheiro ----------
// "1.234,56" / "1234.5" / "80" → centavos. Vazio ou inválido → 0.
export function centavos(txt) {
  let s = String(txt ?? "").trim().replace(/[R$\s]/g, "");
  if (!s) return 0;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function reais(c) {
  return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Para preencher campos de valor: 12345 → "123,45"
export function paraCampo(c) {
  return c ? (c / 100).toFixed(2).replace(".", ",") : "";
}

// ---------- Datas (texto "AAAA-MM-DD", sempre no fuso do aparelho) ----------
const partes = (iso) => iso.split("-").map(Number);
const deData = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const hojeISO = (d = new Date()) => deData(d);
export function somaDias(iso, n) {
  const [a, m, d] = partes(iso);
  return deData(new Date(a, m - 1, d + n));
}
export function diaDaSemana(iso) {
  const [a, m, d] = partes(iso);
  return new Date(a, m - 1, d).getDay();
}
export function diasEntre(de, ate) {
  const [a1, m1, d1] = partes(de), [a2, m2, d2] = partes(ate);
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 864e5);
}
const ultimoDia = (a, m) => new Date(a, m, 0).getDate(); // m de 1 a 12
export const mesDe = (iso) => iso.slice(0, 7);
export function somaMes(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function nomeMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  const n = MESES[m - 1];
  return `${n[0].toUpperCase() + n.slice(1)} de ${a}`;
}
export function dataCurta(iso) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}
export function quando(iso, hoje) {
  const n = diasEntre(hoje, iso);
  if (n === 0) return "hoje";
  if (n === 1) return "amanhã";
  if (n === -1) return "ontem";
  if (n < 0) return `há ${-n} dias`;
  if (n < 7) return `${DIAS_SEMANA[diaDaSemana(iso)]}, ${dataCurta(iso)}`;
  return dataCurta(iso);
}

// ---------- Dia de pagamento de cada motorista ----------
// m.freq: "semanal" (m.dia = 0..6), "duas" (m.inicio = um dia de pagamento), "mensal" (m.dias = [5] ou [5, 20]; 31 = último dia), "rota"
// Devolve o primeiro dia de pagamento que é igual ou depois de "base".
export function proximoDia(m, base) {
  if (m.freq === "semanal") return somaDias(base, (Number(m.dia) - diaDaSemana(base) + 7) % 7);
  if (m.freq === "duas") {
    const ini = m.inicio || base;
    const k = Math.ceil(diasEntre(ini, base) / 14);
    return somaDias(ini, k * 14);
  }
  if (m.freq === "mensal") {
    const dias = (m.dias?.length ? m.dias : [1]).map(Number);
    const [a, mm] = partes(base);
    for (let i = 0; i < 3; i++) {
      const d = new Date(a, mm - 1 + i, 1);
      const ano = d.getFullYear(), mes = d.getMonth() + 1;
      const opcoes = dias.map((x) => Math.min(x, ultimoDia(ano, mes))).sort((x, y) => x - y);
      for (const x of opcoes) {
        const iso = `${ano}-${String(mes).padStart(2, "0")}-${String(x).padStart(2, "0")}`;
        if (iso >= base) return iso;
      }
    }
  }
  return base; // "rota": paga no próprio dia
}

export function descreverFrequencia(m) {
  if (m.freq === "semanal") return `Toda ${DIAS_SEMANA[m.dia]}`.replace("Toda sábado", "Todo sábado").replace("Toda domingo", "Todo domingo");
  if (m.freq === "duas") return `A cada 2 semanas (${DIAS_SEMANA[diaDaSemana(m.inicio)]})`;
  if (m.freq === "mensal") return "Todo dia " + (m.dias || []).map((d) => (Number(d) === 31 ? "último" : d)).join(" e ");
  return "No dia de cada rota";
}

// ---------- O que falta pagar ----------
// Rotas FEITAS e ainda não pagas + custos que o motorista pagou do bolso (reembolsar).
export function pendentes(E, motoristaId) {
  const rotas = E.rotas.filter((r) => r.motoristaId === motoristaId && r.status === "feita" && !r.pagamentoId && r.valorMotorista > 0);
  const custos = E.custos.filter((c) => c.motoristaId === motoristaId && c.reembolsar && !c.pagamentoId);
  const total = rotas.reduce((s, r) => s + r.valorMotorista, 0) + custos.reduce((s, c) => s + c.valor, 0);
  return { rotas, custos, total };
}

// Quando e quanto pagar. status: "atrasado" | "hoje" | "breve" (até 3 dias) | "futuro" | "nada"
export function vencimento(E, m, hoje) {
  const p = pendentes(E, m.id);
  if (!p.total) return { ...p, status: "nada", data: proximoDia(m, hoje) };
  const base = [...p.rotas.map((r) => r.data), ...p.custos.map((c) => c.data)].sort()[0];
  const data = proximoDia(m, base);
  const n = diasEntre(hoje, data);
  const breve = Number.isFinite(Number(E.diasBreve)) ? Number(E.diasBreve) : 3; // Ajustes
  const status = n < 0 ? "atrasado" : n === 0 ? "hoje" : n <= breve ? "breve" : "futuro";
  return { ...p, status, data };
}

// ---------- Custos do mês ----------
// Custo com "repete" conta todo mês a partir do mês dele (até "fim", se tiver), no mesmo dia.
export function custosDoMes(E, mes) {
  const lista = [];
  for (const c of E.custos) {
    const inicio = mesDe(c.data);
    if (!c.repete) {
      if (inicio === mes) lista.push({ ...c });
      continue;
    }
    if (mes < inicio || (c.fim && mes > c.fim)) continue;
    const [a, m] = mes.split("-").map(Number);
    const dia = Math.min(Number(c.data.slice(8)), ultimoDia(a, m));
    lista.push({ ...c, data: `${mes}-${String(dia).padStart(2, "0")}`, recorrente: inicio !== mes });
  }
  return lista.sort((x, y) => (x.data < y.data ? 1 : -1));
}

// Resumo do mês: o que entrou, o que saiu e o resultado.
export function resumoMes(E, mes) {
  const rotas = E.rotas.filter((r) => mesDe(r.data) === mes && r.status === "feita");
  const custos = custosDoMes(E, mes);
  const recebido = rotas.reduce((s, r) => s + (r.valorCobrado || 0), 0);
  const motoristas = rotas.reduce((s, r) => s + (r.valorMotorista || 0), 0);
  const fixos = custos.filter((c) => c.tipo === "fixo").reduce((s, c) => s + c.valor, 0);
  const variaveis = custos.filter((c) => c.tipo !== "fixo").reduce((s, c) => s + c.valor, 0);
  const porCategoria = {};
  for (const c of custos) porCategoria[c.cat] = (porCategoria[c.cat] || 0) + c.valor;
  if (motoristas) porCategoria["Motoristas"] = motoristas;
  const km = rotas.reduce((s, r) => s + (Number(r.km) || 0), 0);
  const combustivel = custos.filter((c) => /combust/i.test(c.cat || "")).reduce((s, c) => s + c.valor, 0);
  const gastos = motoristas + fixos + variaveis;
  return {
    combustivel,
    custoKm: km ? Math.round(gastos / km) : 0,            // centavos por km (tudo que saiu ÷ km)
    combustivelKm: km ? Math.round(combustivel / km) : 0, // centavos por km só de combustível
    recebidoKm: km ? Math.round(recebido / km) : 0,
    rotas: rotas.length, km, recebido, motoristas, fixos, variaveis,
    gastos: motoristas + fixos + variaveis,
    resultado: recebido - motoristas - fixos - variaveis,
    porCategoria: Object.entries(porCategoria).sort((a, b) => b[1] - a[1]),
  };
}

// Resumo de cada motorista no mês: rotas feitas, km, quanto ganhou, quanto foi pago e o que falta pagar.
// Entra quem está ativo ou teve movimento no mês. Ordem: quem tem mais a pagar primeiro, depois por nome.
export function porMotorista(E, mes) {
  return E.motoristas.map((m) => {
    const rotas = E.rotas.filter((r) => r.motoristaId === m.id && r.status === "feita" && mesDe(r.data) === mes);
    const pago = E.pagamentos.filter((p) => p.motoristaId === m.id && mesDe(p.data) === mes).reduce((s, p) => s + (p.valor || 0), 0);
    return {
      m,
      rotas: rotas.length,
      km: rotas.reduce((s, r) => s + (Number(r.km) || 0), 0),
      ganhou: rotas.reduce((s, r) => s + (r.valorMotorista || 0), 0),
      pago,
      aPagar: pendentes(E, m.id).total,
    };
  })
    .filter((x) => x.m.ativo || x.rotas || x.pago || x.aPagar)
    .sort((a, b) => b.aPagar - a.aPagar || a.m.nome.localeCompare(b.m.nome, "pt-BR"));
}

// Link do WhatsApp com o texto pronto. Com telefone, abre direto a conversa
// (número brasileiro sem o 55 ganha o 55); sem telefone, o WhatsApp pede para escolher o contato.
export function linkWhatsApp(tel, texto) {
  let n = String(tel || "").replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  return `https://wa.me/${n.length >= 12 ? n : ""}?text=${encodeURIComponent(texto)}`;
}
