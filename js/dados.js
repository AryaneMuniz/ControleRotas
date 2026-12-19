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

const CHAVE = "controleRotas.v1";

export function vazio() {
  return { versao: 1, empresa: "", hora: "08:00", motoristas: [], rotas: [], custos: [], pagamentos: [] };
}

export function normalizar(e) {
  if (!e || typeof e !== "object" || !Array.isArray(e.motoristas)) throw new Error("Esse arquivo não é um backup do Controle de Rotas.");
  const n = { ...vazio(), ...e };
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
