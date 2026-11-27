import { test } from "node:test";
import assert from "node:assert/strict";

import { lerIcs } from "../src/lib/lerCalendario.ts";
import { normalizarEndereco } from "../src/lib/enderecoDeCalendario.ts";

/* No formato que o iCloud publica: fuso descrito no proprio arquivo. */
const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Apple Inc.//iCloud//EN",
  "BEGIN:VTIMEZONE",
  "TZID:America/Sao_Paulo",
  "BEGIN:STANDARD",
  "DTSTART:19700101T000000",
  "TZOFFSETFROM:-0300",
  "TZOFFSETTO:-0300",
  "END:STANDARD",
  "END:VTIMEZONE",
  /* Toda terca as 9h, menos 8/dez; a de 15/dez mudou para as 11h. */
  "BEGIN:VEVENT",
  "UID:semanal-1",
  "DTSTART;TZID=America/Sao_Paulo:20261201T090000",
  "DTEND;TZID=America/Sao_Paulo:20261201T100000",
  "RRULE:FREQ=WEEKLY;BYDAY=TU",
  "EXDATE;TZID=America/Sao_Paulo:20261208T090000",
  "SUMMARY:Daily do time",
  "LOCATION:Meet",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:semanal-1",
  "RECURRENCE-ID;TZID=America/Sao_Paulo:20261215T090000",
  "DTSTART;TZID=America/Sao_Paulo:20261215T110000",
  "DTEND;TZID=America/Sao_Paulo:20261215T120000",
  "SUMMARY:Daily do time (remarcada)",
  "END:VEVENT",
  /* Ferias de dia inteiro, tres dias (o fim e exclusivo). */
  "BEGIN:VEVENT",
  "UID:ferias",
  "DTSTART;VALUE=DATE:20261224",
  "DTEND;VALUE=DATE:20261227",
  "SUMMARY:Natal",
  "END:VEVENT",
  /* Cancelado nao aparece. */
  "BEGIN:VEVENT",
  "UID:cancelado",
  "DTSTART:20261210T150000Z",
  "STATUS:CANCELLED",
  "SUMMARY:Nao vai acontecer",
  "END:VEVENT",
  /* Em UTC, as 23h30 de Sao Paulo: ainda e o dia 10 aqui. */
  "BEGIN:VEVENT",
  "UID:tarde",
  "DTSTART:20261211T023000Z",
  "DTEND:20261211T025900Z",
  "SUMMARY:Show",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const CAL = { id: "c1", nome: "iPhone" };
const DEZ = [new Date("2026-12-01T03:00:00Z"), new Date("2027-01-01T03:00:00Z")];

test("a repeticao abre no intervalo, sem a data excluida e com a remarcada", () => {
  const daily = lerIcs(ICS, CAL, ...DEZ).filter((e) => e.titulo.startsWith("Daily"));
  assert.deepEqual(
    daily.map((e) => [e.dias[0], e.inicio]),
    [
      ["2026-12-01", "2026-12-01T12:00:00.000Z"],
      ["2026-12-15", "2026-12-15T14:00:00.000Z"],
      ["2026-12-22", "2026-12-22T12:00:00.000Z"],
      ["2026-12-29", "2026-12-29T12:00:00.000Z"],
    ]
  );
  assert.equal(daily[1].titulo, "Daily do time (remarcada)");
  assert.equal(daily[0].local, "Meet");
});

test("dia inteiro de varios dias aparece em cada dia; cancelado some", () => {
  const todos = lerIcs(ICS, CAL, ...DEZ);
  const natal = todos.find((e) => e.titulo === "Natal");
  assert.ok(natal.diaInteiro);
  assert.deepEqual(natal.dias, ["2026-12-24", "2026-12-25", "2026-12-26"]);
  assert.equal(todos.some((e) => e.titulo === "Nao vai acontecer"), false);
});

test("evento da noite cai no dia de Sao Paulo, nao no de UTC", () => {
  const show = lerIcs(ICS, CAL, ...DEZ).find((e) => e.titulo === "Show");
  assert.deepEqual(show.dias, ["2026-12-10"]);
});

test("fora do intervalo nao vem nada", () => {
  const nov = lerIcs(ICS, CAL, new Date("2026-11-01T03:00:00Z"), new Date("2026-12-01T03:00:00Z"));
  assert.deepEqual(nov, []);
});

test("so aceita servidor de calendario conhecido, por https", () => {
  assert.equal(
    normalizarEndereco(" webcal://p52-caldav.icloud.com/published/2/MTIzNDU2 "),
    "https://p52-caldav.icloud.com/published/2/MTIzNDU2"
  );
  assert.ok(normalizarEndereco("https://calendar.google.com/calendar/ical/x%40gmail.com/private-abc/basic.ics"));
  assert.equal(normalizarEndereco("http://p52-caldav.icloud.com/x"), null, "sem https");
  assert.equal(normalizarEndereco("https://icloud.com.evil.example/x"), null);
  assert.equal(normalizarEndereco("https://169.254.169.254/latest"), null);
  assert.equal(normalizarEndereco("https://user:senha@p1-caldav.icloud.com/x"), null);
  assert.equal(normalizarEndereco("https://p1-caldav.icloud.com:8443/x"), null);
  assert.equal(normalizarEndereco("nada"), null);
});
