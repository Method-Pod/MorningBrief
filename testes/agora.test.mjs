import { test } from "node:test";
import assert from "node:assert/strict";

import { itensDoAgora, resumoDoDia } from "../src/lib/agora.ts";

const HOJE = "2026-12-14";
const AGORA = new Date("2026-12-14T12:00:00.000Z"); // 9h em São Paulo

let n = 0;
const tarefa = (x) => ({ id: "t" + ++n, title: "Demanda " + n, client: "", status: "todo", priority: "medium", due_date: null, due_time: null, ...x });
const conta = (x) => ({ id: "b" + ++n, description: "Conta " + n, amount: 100, status: "pending", due_date: HOJE, ...x });
const evento = (x) => ({ id: "e" + ++n, title: "Evento " + n, location: "", all_day: false, start_at: "2026-12-14T17:00:00.000Z", end_at: null, ...x });
const entrada = (x) => ({ tarefas: [], contas: [], eventos: [], hoje: HOJE, agora: AGORA, ...x });

test("dia vazio: nada no quadro e uma frase que diz isso", () => {
  assert.deepEqual(itensDoAgora(entrada({})), []);
  assert.equal(resumoDoDia(entrada({})), "Nada vence hoje. Um bom dia para adiantar o que vem.");
});

test("a ordem é a do prejuízo: vencida, atrasada, vence hoje, reunião em breve, hoje", () => {
  const itens = itensDoAgora(
    entrada({
      tarefas: [tarefa({ due_date: HOJE, title: "Thumb" }), tarefa({ due_date: "2026-12-12", title: "Pauta" })],
      contas: [conta({ description: "Celular", due_date: "2026-12-10" }), conta({ description: "Fatura", due_date: HOJE })],
      eventos: [evento({ title: "Reunião", start_at: "2026-12-14T13:00:00.000Z" })],
    })
  );
  assert.deepEqual(
    itens.map((i) => i.titulo),
    ["Celular", "Pauta", "Fatura", "Reunião"],
    "quatro no máximo: a demanda de hoje fica para a frase"
  );
  assert.equal(itens[0].tag, "vencida");
  assert.match(itens[0].sub, /venceu há 4 dias/);
  assert.equal(itens[1].tag, "atrasada 2d");
  assert.equal(itens[3].tag, "10:00");
  assert.ok(itens.slice(0, 4).every((i) => i.quente));
});

test("várias do mesmo tipo viram uma linha com a contagem", () => {
  const itens = itensDoAgora(
    entrada({
      contas: [conta({ due_date: "2026-12-01", amount: 50 }), conta({ due_date: "2026-12-05", amount: 70 })],
      tarefas: [tarefa({ due_date: "2026-12-11" }), tarefa({ due_date: "2026-12-09" }), tarefa({ due_date: "2026-12-13" })],
    })
  );
  assert.equal(itens[0].titulo, "2 contas vencidas");
  assert.match(itens[0].sub, /R\$\s?120,00 no total/);
  assert.equal(itens[1].titulo, "3 demandas atrasadas");
  assert.equal(itens[1].sub, "a mais antiga há 5 dias");
});

test("concluída, arquivada, paga e evento que já passou não pedem nada", () => {
  const itens = itensDoAgora(
    entrada({
      tarefas: [
        tarefa({ due_date: "2026-12-10", status: "done" }),
        tarefa({ due_date: "2026-12-10", arquivada_em: "2026-12-11T10:00:00Z" }),
      ],
      contas: [conta({ due_date: "2026-12-10", status: "paid" })],
      eventos: [evento({ start_at: "2026-12-14T10:00:00.000Z", end_at: "2026-12-14T11:00:00.000Z" })],
    })
  );
  assert.deepEqual(itens, []);
});

test("reunião daqui a 5 horas entra no fim, sem etiqueta quente", () => {
  const itens = itensDoAgora(entrada({ eventos: [evento({ start_at: "2026-12-14T17:00:00.000Z" })] }));
  assert.equal(itens.length, 1);
  assert.equal(itens[0].quente, false);
  assert.equal(itens[0].tag, "14:00");
});

test("a frase junta tudo com vírgula e 'e', e dá o nome da conta quando é uma só", () => {
  const f = resumoDoDia(
    entrada({
      tarefas: [tarefa({ due_date: HOJE }), tarefa({ due_date: HOJE }), tarefa({ due_date: "2026-12-12" })],
      contas: [conta({ description: "Fatura Nubank", due_date: HOJE })],
      eventos: [evento({})],
    })
  );
  assert.equal(f, "2 demandas para hoje, 1 atrasada, Fatura Nubank vence hoje e 1 compromisso na agenda.");
});

test("sem demanda de hoje, a atrasada diz que é demanda", () => {
  assert.equal(
    resumoDoDia(entrada({ tarefas: [tarefa({ due_date: "2026-12-12" }), tarefa({ due_date: "2026-12-13" })] })),
    "2 demandas atrasadas."
  );
});
