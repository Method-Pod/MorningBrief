import { test } from "node:test";
import assert from "node:assert/strict";
import { getSchema } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Node } from "@tiptap/pm/model";
import { textoParaCopiar } from "../src/components/editor/textoParaCopiar.ts";

const schema = getSchema([StarterKit, TaskList, TaskItem.configure({ nested: true })]);
const p = (t) => (t ? { type: "paragraph", content: [{ type: "text", text: t }] } : { type: "paragraph" });
const doc = (...content) => Node.fromJSON(schema, { type: "doc", content });
const tudo = (d) => d.slice(0, d.content.size);

test("cada paragrafo vira uma linha, sem linha em branco entre eles", () => {
  const d = doc(p("Fala galera, bom dia!"), p("Caua recebe: R$ 20,70"), p("Arthur recebe: R$ 106,25"));
  assert.equal(textoParaCopiar(tudo(d)), "Fala galera, bom dia!\nCaua recebe: R$ 20,70\nArthur recebe: R$ 106,25");
});

test("a linha em branco que a pessoa pos continua uma so", () => {
  const d = doc(p("Arthur recebe: R$ 106,25"), p(""), p("Os demais pagam:"));
  assert.equal(textoParaCopiar(tudo(d)), "Arthur recebe: R$ 106,25\n\nOs demais pagam:");
});

test("Shift+Enter dentro do paragrafo vira quebra simples", () => {
  const d = doc({
    type: "paragraph",
    content: [{ type: "text", text: "Total: R$ 111,00" }, { type: "hardBreak" }, { type: "text", text: "(no privado)" }],
  });
  assert.equal(textoParaCopiar(tudo(d)), "Total: R$ 111,00\n(no privado)");
});

test("selecao dentro de um paragrafo copia so o trecho", () => {
  const d = doc(p("Pizzas: R$ 74,00 (Caua)"));
  /* posicao 1 = inicio do texto do primeiro paragrafo */
  assert.equal(textoParaCopiar(d.slice(1, 7)), "Pizzas");
});

test("listas ganham marcador em texto e recuo por nivel", () => {
  const d = doc(
    p("Compras:"),
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [p("pao")] },
        {
          type: "listItem",
          content: [p("frutas"), { type: "bulletList", content: [{ type: "listItem", content: [p("banana")] }] }],
        },
      ],
    },
    { type: "orderedList", attrs: { start: 1 }, content: [{ type: "listItem", content: [p("um")] }, { type: "listItem", content: [p("dois")] }] },
    {
      type: "taskList",
      content: [
        { type: "taskItem", attrs: { checked: true }, content: [p("feito")] },
        { type: "taskItem", attrs: { checked: false }, content: [p("falta")] },
      ],
    }
  );
  assert.equal(
    textoParaCopiar(tudo(d)),
    ["Compras:", "- pao", "- frutas", "  - banana", "1. um", "2. dois", "[x] feito", "[ ] falta"].join("\n")
  );
});

test("titulo e paragrafo seguem a mesma regra de uma linha", () => {
  const d = doc({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "POKER" }] }, p("Caua recebe"));
  assert.equal(textoParaCopiar(tudo(d)), "POKER\nCaua recebe");
});

test("paragrafo vazio no fim nao vira linha sobrando", () => {
  const d = doc(p("ultima linha"), p(""), p(""));
  assert.equal(textoParaCopiar(tudo(d)), "ultima linha");
});
