// dados.js — onde os dados moram: no localStorage DESTE aparelho (nada vai para a internet
// nem para o GitHub). Celular e tablet guardam cada um os seus: para passar de um para o
// outro, use a cópia de segurança (Ajustes).
//
// Formato (valores em centavos, datas "AAAA-MM-DD"):
// {
//   versao: 1, empresa: "", hora: "08:00",          // hora do lembrete na agenda
//   motoristas: [{ id, nome, tel, valorRota, freq, dia, inicio, dias: [5, 20], ativo }],
//   rotas:      [{ id, data, nome, motoristaId, valorMotorista, valorCobrado, km,
//                  paradas: [{ id, txt, ok }], status: "planejada" | "feita", obs, pagamentoId }],
//   custos:     [{ id, data, tipo: "fixo" | "variavel", cat, desc, valor, motoristaId,
//                  reembolsar, repete, fim: "AAAA-MM", pagamentoId }],
//   pagamentos: [{ id, motoristaId, data, valor, rotas: [ids], custos: [ids], bonus, desconto, obs }]
// }

import { CATEGORIAS } from "./calc.js";

const CHAVE = "controleRotas.v1";

// Ajustes (tela Ajustes). Tudo tem um padrão, e backup antigo ganha os que faltarem.
export function padroes() {
  return {
    avisos: { noDia: true, vespera: true, doisDias: false }, // alarmes do lembrete na agenda
    diasBreve: 3,                                           // "em breve" = faltam até N dias
    campos: { cobrado: true, km: true, paradas: true, obs: true }, // campos da rota
    categorias: structuredClone(CATEGORIAS),
    padrao: { freq: "semanal", dia: 5, valorRota: 0 },      // motorista novo já vem assim
    rodape: "",                                             // texto no fim do recibo
    letra: "normal",                                        // normal | grande | maior
    cor: "laranja",                                         // cor de destaque
    lembrarBackup: 7,                                       // avisar se ficar N dias sem cópia (0 = nunca)
    ultimoBackup: "",                                       // dia da última cópia baixada
  };
}

export function vazio() {
  return { versao: 1, empresa: "", hora: "08:00", ...padroes(), motoristas: [], rotas: [], custos: [], pagamentos: [] };
}

export function normalizar(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.motoristas)) throw new Error("Esse arquivo não é um backup do Controle de Rotas.");
  const p = padroes();
  const n = { ...vazio(), ...e };
  for (const k of ["avisos", "campos", "padrao"]) n[k] = { ...p[k], ...(e[k] || {}) };
  n.categorias = {
    fixo: Array.isArray(e.categorias?.fixo) && e.categorias.fixo.length ? e.categorias.fixo : p.categorias.fixo,
    variavel: Array.isArray(e.categorias?.variavel) && e.categorias.variavel.length ? e.categorias.variavel : p.categorias.variavel,
  };
  for (const k of ["motoristas", "rotas", "custos", "pagamentos"]) if (!Array.isArray(n[k])) n[k] = [];
  n.rotas.forEach((r) => { r.paradas ??= []; r.status ??= "planejada"; });
  n.motoristas.forEach((m) => { m.ativo = m.ativo !== false; m.freq ??= "semanal"; });
  return n;
}

export function carregar() {
  try {
    const t = localStorage.getItem(CHAVE);
    return t ? normalizar(JSON.parse(t)) : null;
  } catch {
    return null;
  }
}

export function salvar(e) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(e));
    return true;
  } catch {
    return false;
  }
}

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
