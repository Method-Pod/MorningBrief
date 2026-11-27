import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeSupabase } from "./apoio/fakeSupabase.mjs";
import {
  lancarProximoMesDasFixas,
  reporRecorrentesPerdidas,
  datasPendentes,
  ocorrenciasDeEvento,
  fimDaJanelaDeEventos,
  estenderEventosRecorrentes,
  diaDaSerie,
} from "../src/lib/manutencao.ts";

const conta = (x) => ({
  id: "b" + Math.random(),
  user_id: "u1",
  description: "Aluguel",
  amount: 2000,
  due_date: "2026-09-10",
  category: "moradia",
  status: "pending",
  paid_at: null,
  recurring: true,
  notes: "",
  installment_no: null,
  installment_total: null,
  paid_amount: null,
  cartao_id: null,
  valor_variavel: false,
  fecha_dia: null,
  ...x,
});

/* --------------------------- contas fixas --------------------------- */

test("lanca o mes seguinte de cada conta fixa, uma vez", async () => {
  const sb = fakeSupabase({ bills: [conta({})] });
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" }),
    1
  );

  const nova = sb.banco.tabelas.bills.find((b) => b.due_date === "2026-10-10");
  assert.ok(nova, "criou outubro");
  assert.equal(Number(nova.amount), 2000, "copia o valor da fixa comum");
  assert.equal(nova.status, "pending");

  /* Rodar de novo nao duplica. */
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" }),
    0
  );
  assert.equal(sb.banco.tabelas.bills.length, 2);
});

test("fatura de cartao nasce zerada, e nao com o valor do mes passado", async () => {
  const sb = fakeSupabase({
    bills: [
      conta({
        description: "Fatura Nubank",
        amount: 1837.42,
        valor_variavel: true,
        fecha_dia: 1,
        cartao_id: "c1",
        due_date: "2026-09-10",
      }),
    ],
  });
  await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" });

  const nova = sb.banco.tabelas.bills.find((b) => b.due_date === "2026-10-10");
  assert.equal(Number(nova.amount), 0, "o valor de setembro nao vai para outubro");
  assert.equal(nova.valor_variavel, true, "segue marcada como a informar");
  assert.equal(nova.fecha_dia, 1, "o dia de fechamento segue a serie");
  assert.equal(nova.cartao_id, "c1", "continua ligada ao cartao");
});

test("a serie encolhe o dia quando o mes seguinte e curto", async () => {
  const sb = fakeSupabase({ bills: [conta({ due_date: "2026-01-31" })] });
  await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-02-01" });
  assert.ok(sb.banco.tabelas.bills.some((b) => b.due_date === "2026-02-28"));
});

test("nao mexe em conta de outro usuario", async () => {
  const sb = fakeSupabase({
    bills: [
      conta({ user_id: "u1" }),
      conta({ user_id: "u2", description: "Internet" }),
    ],
  });
  await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" });
  assert.equal(sb.banco.tabelas.bills.filter((b) => b.user_id === "u2").length, 1);
});

test("duas pessoas com conta de mesmo nome nao se atrapalham", async () => {
  /* A serie e identificada pela descricao. Numa passada sem filtro de
     usuario, o "Aluguel" de um suprimiria o do outro. */
  const sb = fakeSupabase({
    bills: [
      conta({ user_id: "u1", description: "Aluguel", due_date: "2026-09-10" }),
      conta({ user_id: "u2", description: "Aluguel", due_date: "2026-09-05" }),
    ],
  });
  await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" });
  await lancarProximoMesDasFixas(sb, { userId: "u2", hoje: "2026-10-01" });

  assert.ok(
    sb.banco.tabelas.bills.some(
      (b) => b.user_id === "u1" && b.due_date === "2026-10-10"
    )
  );
  assert.ok(
    sb.banco.tabelas.bills.some(
      (b) => b.user_id === "u2" && b.due_date === "2026-10-05"
    )
  );
});

test("erro de leitura devolve null, e nao 0", async () => {
  const sb = fakeSupabase({ bills: [conta({})] });
  sb.banco.errosPorTabela["select:bills"] = { code: "42P01", message: "no table" };
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" }),
    null
  );
});

/* ------------------------ demandas recorrentes ------------------------ */

const regra = (x) => ({
  id: "r1",
  user_id: "u1",
  title: "Postar",
  description: "",
  client: "",
  priority: "medium",
  frequency: "daily",
  weekday: 1,
  weekdays: null,
  day_of_month: 1,
  active: true,
  last_run_on: null,
  checklist: null,
  links: null,
  ...x,
});

test("datasPendentes cobre a janela de sete dias", () => {
  const d = datasPendentes(regra({ last_run_on: null }), "2026-09-14");
  assert.deepEqual(d, [
    "2026-09-07",
    "2026-09-08",
    "2026-09-09",
    "2026-09-10",
    "2026-09-11",
    "2026-09-12",
    "2026-09-13",
    "2026-09-14",
  ]);
});

test("datasPendentes retoma do ultimo disparo, sem repetir", () => {
  const d = datasPendentes(regra({ last_run_on: "2026-09-12" }), "2026-09-14");
  assert.deepEqual(d, ["2026-09-13", "2026-09-14"]);
});

test("datasPendentes nao volta mais que a janela mesmo apos meses parado", () => {
  const d = datasPendentes(regra({ last_run_on: "2026-01-01" }), "2026-09-14");
  assert.equal(d.length, 8, "oito dias, nao oito meses");
});

test("quinzenal nao dispara duas vezes dentro da propria janela", () => {
  const d = datasPendentes(
    regra({ frequency: "biweekly", weekday: 1, last_run_on: null }),
    "2026-09-21"
  );
  assert.equal(d.length, 1);
});

test("repor cria as demandas e marca a regra", async () => {
  const sb = fakeSupabase({
    recurring_tasks: [regra({ last_run_on: "2026-09-12" })],
    tasks: [],
  });
  const n = await reporRecorrentesPerdidas(sb, {
    userId: "u1",
    hoje: "2026-09-14",
  });
  assert.equal(n, 2);
  assert.equal(sb.banco.tabelas.tasks.length, 2);
  assert.equal(sb.banco.tabelas.recurring_tasks[0].last_run_on, "2026-09-14");

  /* Segunda passada nao cria nada. */
  assert.equal(
    await reporRecorrentesPerdidas(sb, { userId: "u1", hoje: "2026-09-14" }),
    0
  );
  assert.equal(sb.banco.tabelas.tasks.length, 2);
});

test("o checklist do modelo vai junto em cada ocorrencia", async () => {
  const sb = fakeSupabase({
    recurring_tasks: [
      regra({ last_run_on: "2026-09-13", checklist: ["corte 1", "corte 2"] }),
    ],
    tasks: [],
    task_items: [],
  });
  await reporRecorrentesPerdidas(sb, { userId: "u1", hoje: "2026-09-14" });
  assert.equal(sb.banco.tabelas.task_items.length, 2);
  assert.deepEqual(
    sb.banco.tabelas.task_items.map((i) => i.title),
    ["corte 1", "corte 2"]
  );
});

test("insert que falha devolve a reivindicacao da regra", async () => {
  const sb = fakeSupabase({
    recurring_tasks: [regra({ last_run_on: "2026-09-13" })],
    tasks: [],
  });
  sb.banco.errosPorTabela["insert:tasks"] = { code: "42703", message: "no column" };
  assert.equal(
    await reporRecorrentesPerdidas(sb, { userId: "u1", hoje: "2026-09-14" }),
    null,
    "falha devolve null, e nao 0 — senao o dia e marcado como feito"
  );
  assert.equal(
    sb.banco.tabelas.recurring_tasks[0].last_run_on,
    "2026-09-13",
    "last_run_on volta ao que era, para a proxima passada tentar de novo"
  );
});

/* ------------------------- eventos recorrentes ------------------------- */

test("ocorrenciasDeEvento preserva a duracao e nao repete a partida", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2026-09-14T13:00:00.000Z",
    fim: "2026-09-14T14:00:00.000Z",
    recorrencia: "weekly",
    limite: new Date("2026-10-05T23:59:59Z"),
  });
  assert.equal(o.length, 3);
  assert.equal(o[0].start_at, "2026-09-21T13:00:00.000Z");
  o.forEach((x) => {
    assert.equal(new Date(x.end_at) - new Date(x.start_at), 3_600_000);
  });
});

test("evento sem fim continua sem fim nas repeticoes", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2026-09-14T13:00:00.000Z",
    fim: null,
    recorrencia: "weekly",
    limite: new Date("2026-09-30T00:00:00Z"),
  });
  assert.ok(o.length > 0);
  assert.equal(o[0].end_at, null);
});

test("recorrencia none nao gera nada", () => {
  assert.deepEqual(
    ocorrenciasDeEvento({
      inicio: "2026-09-14T13:00:00.000Z",
      fim: null,
      recorrencia: "none",
      limite: new Date("2027-01-01"),
    }),
    []
  );
});

test("mensal soma sempre a partir da partida, nao encadeando", () => {
  /* Encadear perderia o dia 31 depois de passar por fevereiro. */
  const o = ocorrenciasDeEvento({
    inicio: "2026-01-31T12:00:00.000Z",
    fim: null,
    recorrencia: "monthly",
    limite: new Date("2026-04-30T23:59:59Z"),
  });
  const dias = o.map((x) => new Date(x.start_at).getDate());
  assert.deepEqual(dias.slice(0, 3), [28, 31, 30], "fev 28, mar 31, abr 30");
});

test("fimDaJanelaDeEventos fecha no ultimo dia do mes seguinte", () => {
  const f = fimDaJanelaDeEventos("2026-09-14");
  assert.equal(f.getMonth(), 9, "outubro");
  assert.equal(f.getDate(), 31);
  /* Virada de ano. */
  const g = fimDaJanelaDeEventos("2026-12-05");
  assert.equal(g.getFullYear(), 2027);
  assert.equal(g.getMonth(), 0);
  assert.equal(g.getDate(), 31);
});

test("estender parte da ultima ocorrencia da serie", async () => {
  const evento = (x) => ({
    id: "e" + Math.random(),
    user_id: "u1",
    title: "Reuniao",
    description: "",
    all_day: false,
    color: "blue",
    location: "",
    recurrence: "weekly",
    series_id: "s1",
    start_at: "2026-09-14T13:00:00.000Z",
    end_at: "2026-09-14T14:00:00.000Z",
    ...x,
  });
  const sb = fakeSupabase({
    events: [
      evento({}),
      evento({
        start_at: "2026-09-21T13:00:00.000Z",
        end_at: "2026-09-21T14:00:00.000Z",
      }),
    ],
  });

  const n = await estenderEventosRecorrentes(sb, {
    userId: "u1",
    hoje: "2026-09-14",
  });
  assert.ok(n > 0);
  /* Nada e criado antes da ultima ocorrencia que ja existia. */
  assert.ok(
    sb.banco.tabelas.events.every((e) => e.start_at >= "2026-09-14T13:00:00.000Z")
  );
  assert.ok(
    sb.banco.tabelas.events.some((e) => e.start_at > "2026-09-21T13:00:00.000Z")
  );
});

/* ------------------- contas fixas: defeitos da auditoria ------------------- */

test("dia 31 volta a ser 31 depois de passar por fevereiro", async () => {
  /* A ultima caiu em 28/02 porque fevereiro e curto. Marco tem que voltar
     para 31, e nao herdar o 28 para sempre. */
  const sb = fakeSupabase({
    bills: [
      conta({ due_date: "2026-01-31", status: "paid" }),
      conta({ due_date: "2026-02-28" }),
    ],
  });
  await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-03-01" });
  assert.ok(sb.banco.tabelas.bills.some((b) => b.due_date === "2026-03-31"));
  assert.ok(!sb.banco.tabelas.bills.some((b) => b.due_date === "2026-03-28"));
});

test("diaDaSerie so corrige quando a ultima caiu no fim do mes", () => {
  assert.equal(diaDaSerie(["2026-01-31", "2026-02-28"], "2026-02-28"), 31);
  assert.equal(diaDaSerie(["2026-03-31", "2026-04-30"], "2026-04-30"), 31);
  /* Mudou de dia de proposito, no meio do mes: vale o dia novo. */
  assert.equal(diaDaSerie(["2026-01-31", "2026-02-15"], "2026-02-15"), 15);
});

test("desmarcar fixa na conta mais recente encerra a serie", async () => {
  /* Antes: a de setembro, paga e ainda fixa, virava a ultima e outubro
     era lancado de novo. */
  const sb = fakeSupabase({
    bills: [
      conta({ due_date: "2026-09-10", status: "paid" }),
      conta({ due_date: "2026-10-10", recurring: false }),
    ],
  });
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-11-01" }),
    0
  );
  assert.equal(sb.banco.tabelas.bills.length, 2);
});

test("conta parcelada marcada como fixa para na ultima parcela", async () => {
  const sb = fakeSupabase({
    bills: [
      conta({
        description: "Perfumes",
        due_date: "2026-09-10",
        installment_no: 5,
        installment_total: 5,
      }),
    ],
  });
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" }),
    0
  );
});

test("lancamento avulso de mesmo nome no mes alvo impede a duplicata", async () => {
  const sb = fakeSupabase({
    bills: [
      conta({ due_date: "2026-09-10" }),
      conta({ due_date: "2026-10-12", recurring: false }),
    ],
  });
  assert.equal(
    await lancarProximoMesDasFixas(sb, { userId: "u1", hoje: "2026-10-01" }),
    0
  );
});

test("mensal parte do dia da serie quando a ultima foi encolhida", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2026-02-28T12:00:00.000Z",
    fim: null,
    recorrencia: "monthly",
    limite: new Date("2026-03-31T23:59:59Z"),
    diaDoMes: 31,
  });
  assert.equal(new Date(o[0].start_at).getDate(), 31);
});

test("recorrente gera a demanda com o cliente e o projeto do cadastro", async () => {
  const sb = fakeSupabase({
    recurring_tasks: [
      regra({ cliente_id: "c1", projeto_id: "p1", last_run_on: "2026-09-13" }),
    ],
    tasks: [],
  });
  await reporRecorrentesPerdidas(sb, { userId: "u1", hoje: "2026-09-14" });
  const t = sb.banco.tabelas.tasks[0];
  assert.equal(t.cliente_id, "c1");
  assert.equal(t.projeto_id, "p1");
});

test("anual repete no mesmo dia, de doze em doze meses", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2026-03-10T15:00:00.000Z",
    fim: "2026-03-10T16:00:00.000Z",
    recorrencia: "yearly",
    limite: new Date("2028-12-31T23:59:59Z"),
  });
  assert.deepEqual(
    o.map((x) => x.start_at),
    ["2027-03-10T15:00:00.000Z", "2028-03-10T15:00:00.000Z"]
  );
  assert.equal(o[0].end_at, "2027-03-10T16:00:00.000Z", "a duracao vai junto");
});

test("anual de 29 de fevereiro cai no 28 quando o ano nao e bissexto", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2028-02-29T15:00:00.000Z",
    fim: null,
    recorrencia: "yearly",
    limite: new Date("2032-03-31T23:59:59Z"),
  });
  const dias = o.map((x) => {
    const d = new Date(x.start_at);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  });
  assert.deepEqual(dias, ["2029-2-28", "2030-2-28", "2031-2-28", "2032-2-29"]);
});

test("anual fora da janela ainda nao gera nada", () => {
  /* A janela vai ate o fim do mes seguinte: o ano que vem so entra perto. */
  const o = ocorrenciasDeEvento({
    inicio: "2026-11-20T15:00:00.000Z",
    fim: null,
    recorrencia: "yearly",
    limite: fimDaJanelaDeEventos("2026-11-27"),
  });
  assert.deepEqual(o, []);
});

test("mensal das 22h no fim do mes cai no mesmo dia rodando em UTC ou em Sao Paulo", () => {
  /* 30/jan 22h em Sao Paulo e 31/jan 01h em UTC. O cron da Vercel roda em
     UTC e calculava abril no dia 30 de UTC -- 29/abr 22h em Sao Paulo. */
  const o = ocorrenciasDeEvento({
    inicio: "2026-01-31T01:00:00.000Z",
    fim: "2026-01-31T02:00:00.000Z",
    recorrencia: "monthly",
    limite: new Date("2026-05-15T00:00:00Z"),
  });
  assert.deepEqual(
    o.map((x) => x.start_at),
    [
      "2026-03-01T01:00:00.000Z", // 28/fev 22h
      "2026-03-31T01:00:00.000Z", // 30/mar 22h
      "2026-05-01T01:00:00.000Z", // 30/abr 22h
    ]
  );
  assert.equal(o[2].end_at, "2026-05-01T02:00:00.000Z");
});

test("semanal das 23h continua no mesmo dia da semana em Sao Paulo", () => {
  const o = ocorrenciasDeEvento({
    inicio: "2026-11-27T02:00:00.000Z", // qui 26/nov 23h
    fim: null,
    recorrencia: "weekly",
    limite: new Date("2026-12-11T00:00:00Z"),
  });
  assert.deepEqual(o.map((x) => x.start_at), ["2026-12-04T02:00:00.000Z"]);
});
