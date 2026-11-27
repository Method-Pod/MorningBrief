import { test } from "node:test";
import assert from "node:assert/strict";

import { itensDaAgenda, montarIcs, segredoDoCaminho, gerarSegredoDaAgenda } from "../src/lib/agendaIcs.ts";

const ev = (x) => ({
  id: "e1",
  user_id: "u1",
  title: "Reunião",
  description: "",
  start_at: "2026-11-27T13:00:00.000Z",
  end_at: "2026-11-27T14:00:00.000Z",
  all_day: false,
  color: "",
  location: "",
  created_at: "",
  recurrence: "none",
  series_id: null,
  ...x,
});
const AGORA = new Date("2026-11-27T12:00:00.000Z");

test("o segredo tem prefixo, tamanho fixo e sai do caminho com ou sem .ics", async () => {
  const { segredo, prefixo, hash } = await gerarSegredoDaAgenda();
  assert.match(segredo, /^mbc_[A-Za-z0-9_-]{43}$/);
  assert.equal(prefixo, segredo.slice(0, 10));
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.equal(segredoDoCaminho(segredo + ".ics"), segredo);
  assert.equal(segredoDoCaminho(segredo), segredo);
  assert.equal(segredoDoCaminho("mb_" + segredo.slice(4)), null, "chave do Claude nao abre a agenda");
  assert.equal(segredoDoCaminho("../etc"), null);
});

test("evento simples vira um item; excluido sozinho fica de fora", () => {
  const itens = itensDaAgenda([ev({}), ev({ id: "e2", cancelado: true })], AGORA);
  assert.equal(itens.length, 1);
  assert.equal(itens[0].uid, "e1@morningbrief");
});

test("repeticao ganha o ano seguinte com o mesmo id que tera no banco", () => {
  const serie = "s1";
  const linhas = [
    ev({ id: "a", series_id: serie, recurrence: "monthly", start_at: "2026-11-30T13:00:00.000Z", end_at: null }),
    ev({ id: "b", series_id: serie, recurrence: "monthly", start_at: "2026-12-30T13:00:00.000Z", end_at: null }),
  ];
  const itens = itensDaAgenda(linhas, AGORA);
  assert.equal(itens.length, 12, "2 do banco + 10 projetadas ate nov/27");
  assert.equal(itens[0].uid, "s1-20261130T130000Z@morningbrief");
  assert.equal(itens[2].inicio, "2027-01-30T13:00:00.000Z");
  assert.equal(itens[3].inicio, "2027-02-28T13:00:00.000Z", "fevereiro encolhe");
  assert.equal(itens[4].inicio, "2027-03-30T13:00:00.000Z", "e volta ao 30");
  assert.equal(new Set(itens.map((i) => i.uid)).size, itens.length, "nenhum id repetido");
});

test("anual aparece no iPhone um ano antes de entrar no app", () => {
  const itens = itensDaAgenda(
    [ev({ series_id: "niver", recurrence: "yearly", all_day: true, start_at: "2026-03-10T03:00:00.000Z", end_at: null })],
    AGORA
  );
  assert.deepEqual(itens.map((i) => i.inicio), ["2026-03-10T03:00:00.000Z", "2027-03-10T03:00:00.000Z"]);
});

test("o .ics: dia inteiro em data de Sao Paulo, hora em UTC, texto escapado e linha dobrada", () => {
  const ics = montarIcs(
    itensDaAgenda(
      [
        ev({ title: "Café, pão; e\\ leite", description: "linha 1\nlinha 2", location: "Sala 2" }),
        ev({ id: "e3", all_day: true, start_at: "2026-11-28T03:00:00.000Z", end_at: null, title: "Feriado" }),
        ev({ id: "e4", title: "Á".repeat(60) }),
      ],
      AGORA
    ),
    AGORA
  );
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.match(ics, /SUMMARY:Café\\, pão\\; e\\\\ leite\r\n/);
  assert.match(ics, /DESCRIPTION:linha 1\\nlinha 2\r\n/);
  assert.match(ics, /DTSTART:20261127T130000Z\r\nDTEND:20261127T140000Z/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261128\r\nDTEND;VALUE=DATE:20261129/);
  const enc = new TextEncoder();
  for (const linha of ics.split("\r\n")) assert.ok(enc.encode(linha).length <= 75, linha);
  /* Desdobrar devolve o titulo inteiro, sem caractere partido. */
  const desdobrado = ics.replace(/\r\n /g, "");
  assert.ok(desdobrado.includes("SUMMARY:" + "Á".repeat(60) + "\r\n"));
});
