import { test } from "node:test";
import assert from "node:assert/strict";

import { planoDoChecklist } from "../src/lib/planoDoChecklist.ts";

const gravados = [
  { id: "a", title: "Agenda - Terça", done: true, position: 0 },
  { id: "b", title: "Agenda - Quarta", done: false, position: 1 },
  { id: "c", title: "Spotify", done: false, position: 2 },
];

/* O que o banco fica tendo depois de aplicar o plano, na ordem de leitura. */
function aplicar(atuais, plano) {
  const linhas = atuais
    .filter((l) => !plano.apagar.includes(l.id))
    .map((l) => {
      const m = plano.mudar.find((x) => x.id === l.id);
      return m ? { ...l, ...m } : l;
    });
  plano.criar.forEach((c, i) => linhas.push({ id: `novo${i}`, ...c }));
  return linhas
    .sort((x, y) => x.position - y.position)
    .map((l) => `${l.done ? "[x]" : "[ ]"} ${l.title}`);
}

test("sem mudanca nao grava nada", () => {
  const plano = planoDoChecklist(gravados, gravados);
  assert.deepEqual(plano, { mudar: [], criar: [], apagar: [] });
});

test("arrastar o ultimo para o topo: a ordem nova e a gravada, e o feito vai junto", () => {
  const naTela = [gravados[2], gravados[0], gravados[1]];
  const plano = planoDoChecklist(gravados, naTela);
  assert.equal(plano.criar.length, 0);
  assert.equal(plano.apagar.length, 0);
  assert.deepEqual(aplicar(gravados, plano), [
    "[ ] Spotify",
    "[x] Agenda - Terça",
    "[ ] Agenda - Quarta",
  ]);
});

test("trocar dois vizinhos de lugar", () => {
  const naTela = [gravados[1], gravados[0], gravados[2]];
  assert.deepEqual(aplicar(gravados, planoDoChecklist(gravados, naTela)), [
    "[ ] Agenda - Quarta",
    "[x] Agenda - Terça",
    "[ ] Spotify",
  ]);
});

test("posicoes repetidas no banco viram 0, 1, 2 na ordem da tela", () => {
  const repetidos = gravados.map((g) => ({ ...g, position: 0 }));
  const plano = planoDoChecklist(repetidos, repetidos);
  assert.deepEqual(
    plano.mudar.map((m) => [m.id, m.position]),
    [
      ["b", 1],
      ["c", 2],
    ]
  );
});

test("reordenar e adicionar no mesmo salvar", () => {
  const naTela = [
    gravados[2],
    gravados[0],
    gravados[1],
    { title: "Novo item", done: false },
  ];
  assert.deepEqual(aplicar(gravados, planoDoChecklist(gravados, naTela)), [
    "[ ] Spotify",
    "[x] Agenda - Terça",
    "[ ] Agenda - Quarta",
    "[ ] Novo item",
  ]);
});

test("reordenar e apagar no mesmo salvar; item em branco nao entra", () => {
  const naTela = [gravados[2], { title: "   ", done: false }, gravados[0]];
  const plano = planoDoChecklist(gravados, naTela);
  assert.deepEqual(plano.apagar, ["c"]);
  assert.deepEqual(aplicar(gravados, plano), [
    "[ ] Spotify",
    "[x] Agenda - Terça",
  ]);
});
