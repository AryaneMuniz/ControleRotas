# Controle de Rotas

App de celular e tablet para quem tem motoristas de entrega: rotas editáveis, quanto pagar a cada motorista, custos fixos e variáveis e lembrete de pagamento na agenda.

## O que faz

- **Rotas**: dia, motorista, valor do motorista (vem do padrão dele), valor recebido, km e paradas (adicionar, reordenar, marcar como entregue, colar várias de uma vez). Dá para repetir uma rota para o dia seguinte.
- **Motoristas**: nenhum é fixo. Cada um tem um valor padrão por rota e um jeito de receber: toda semana, a cada 2 semanas, todo mês (1 ou 2 dias) ou no dia de cada rota.
- **Pagar**: o app soma as rotas feitas e ainda não pagas, mais o que o motorista pagou do bolso (reembolso), com bônus e vale/desconto. Gera um recibo para copiar ou mandar.
- **Custos**: fixos (aluguel, seguro, parcela...) que se repetem todo mês, e variáveis (combustível, manutenção, pedágio...).
- **Início**: pagamentos atrasados e do dia, rotas de hoje o resultado do mês (recebido − motoristas − custos) e o resumo de cada motorista no mês (rotas, km, quanto ganhou, quanto foi pago e o que falta pagar). Também mostra o custo por km (e o combustível por km) e baixa o **relatório do mês** para imprimir ou salvar em PDF. O recibo de pagamento vai direto pelo WhatsApp do motorista.
- **Lembrete de pagamento**: gera um evento que se repete na Agenda Samsung (arquivo .ics) ou no Google Agenda, com alarme na hora escolhida e um dia antes. Funciona com o app fechado.

## Privacidade

Os dados ficam **só no aparelho** (armazenamento do navegador). Nada vai para a internet nem para este repositório, que guarda apenas o código. Celular e tablet guardam cada um os seus. Para passar de um para o outro, use *Ajustes › Cópia de segurança*.

## Instalar

Abra o site no Chrome ou no Samsung Internet e escolha *Instalar app* / *Adicionar à tela inicial*.

## Para quem mexe no código

HTML, CSS e JavaScript puros, sem build. `js/calc.js` (contas) e `js/agenda.js` (lembretes) são funções puras com testes: `node --test testes/`. Use só dados inventados, porque o repositório é público. Ao criar um arquivo, inclua-o em `sw.js` e suba o número do `CACHE`.
