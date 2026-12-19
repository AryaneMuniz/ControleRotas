// agenda.js — lembrete de pagamento na agenda do celular (Agenda Samsung, Google Agenda...).
// O app não consegue mandar notificação sozinho com ele fechado (isso exigiria um servidor).
// A agenda consegue: o app gera um evento que se REPETE no dia do pagamento, com alarme,
// e a agenda do celular avisa mesmo com o app fechado.

import { proximoDia, diaDaSemana } from "./calc.js";

const SIGLA = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// Regra de repetição no padrão das agendas (RFC 5545).
export function regra(m) {
  if (m.freq === "semanal") return `FREQ=WEEKLY;BYDAY=${SIGLA[m.dia]}`;
  if (m.freq === "duas") return `FREQ=WEEKLY;INTERVAL=2;BYDAY=${SIGLA[diaDaSemana(m.inicio)]}`;
  if (m.freq === "mensal") return `FREQ=MONTHLY;BYMONTHDAY=${(m.dias || [1]).map((d) => (Number(d) === 31 ? -1 : Number(d))).join(",")}`;
  return null; // "rota": não tem dia fixo
}

const limpa = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/[;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
const compacta = (iso, hora) => iso.replace(/-/g, "") + "T" + hora.replace(":", "") + "00";

// Alarmes conforme os Ajustes: na hora, 1 dia antes, 2 dias antes (padrão: na hora + 1 dia antes).
function alarmes(titulo, avisos = { noDia: true, vespera: true }) {
  const l = [];
  const um = (gatilho, texto) => l.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${limpa(texto)}`, `TRIGGER:${gatilho}`, "END:VALARM");
  if (avisos.noDia) um("PT0M", titulo);
  if (avisos.vespera) um("-P1D", "Amanhã: " + titulo);
  if (avisos.doisDias) um("-P2D", "Em 2 dias: " + titulo);
  if (!l.length) um("PT0M", titulo); // sem nenhum marcado, avisa pelo menos na hora
  return l;
}

// Um evento (VEVENT) para um motorista. hora = "08:00".
function evento(m, hoje, hora, empresa, carimbo, avisos) {
  const r = regra(m);
  const inicio = proximoDia(m, hoje);
  const [h, min] = hora.split(":").map(Number);
  const fim = `${String(h).padStart(2, "0")}:${String(Math.min(min + 30, 59)).padStart(2, "0")}`;
  const titulo = `Pagar ${m.nome}`;
  const texto = `Dia de pagar ${m.nome}${empresa ? " (" + empresa + ")" : ""}. Abra o Controle de Rotas para ver o valor.`;
  return [
    "BEGIN:VEVENT",
    `UID:pagamento-${m.id}@controle-rotas`,
    `DTSTAMP:${carimbo}`,
    `DTSTART:${compacta(inicio, hora)}`,
    `DTEND:${compacta(inicio, fim)}`,
    ...(r ? [`RRULE:${r}`] : []),
    `SUMMARY:${limpa(titulo)}`,
    `DESCRIPTION:${limpa(texto)}`,
    ...alarmes(titulo, avisos),
    "END:VEVENT",
  ];
}

// Arquivo .ics com um ou vários motoristas. A agenda abre e pergunta onde salvar.
export function arquivoAgenda(motoristas, { hoje, hora = "08:00", empresa = "", avisos, agora = new Date() }) {
  const carimbo = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Controle de Rotas//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const m of motoristas) linhas.push(...evento(m, hoje, hora, empresa, carimbo, avisos));
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}

// Alternativa: abre o Google Agenda já com o evento preenchido (a pessoa só toca em Salvar).
export function linkGoogle(m, { hoje, hora = "08:00", data }) {
  const r = regra(m);
  const dia = data || proximoDia(m, hoje);
  const ini = compacta(dia, hora);
  const fim = compacta(dia, hora.slice(0, 3) + "30");
  const q = new URLSearchParams({ action: "TEMPLATE", text: `Pagar ${m.nome}`, dates: `${ini}/${fim}`, ctz: "America/Sao_Paulo", details: "Abra o Controle de Rotas para ver o valor." });
  if (r && !data) q.set("recur", "RRULE:" + r);
  return "https://calendar.google.com/calendar/render?" + q.toString();
}

// Lembrete de um dia só (para quem recebe "no dia de cada rota" ou um pagamento atrasado).
export function arquivoUmDia({ titulo, data, hora = "08:00", avisos, agora = new Date() }) {
  const carimbo = agora.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Controle de Rotas//PT-BR", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:aviso-${data}-${Math.random().toString(36).slice(2, 8)}@controle-rotas`,
    `DTSTAMP:${carimbo}`,
    `DTSTART:${compacta(data, hora)}`,
    `DTEND:${compacta(data, hora.slice(0, 3) + "30")}`,
    `SUMMARY:${limpa(titulo)}`,
    ...alarmes(titulo, avisos),
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n") + "\r\n";
}
