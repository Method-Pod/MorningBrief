import ICAL from "ical.js";
import { daParede, diaNaParede } from "./relogioSP";

/**
 * Lê um calendário .ics de fora (o "Calendário Público" do iCloud) e devolve
 * os eventos de um intervalo, com as repetições já abertas.
 *
 * As repetições são o motivo de usar o ical.js em vez de ler o arquivo na
 * mão: o iCloud manda "toda terça desde 2019, menos estas datas, e esta aqui
 * mudou de hora" (RRULE, EXDATE, RECURRENCE-ID), em fuso próprio (VTIMEZONE).
 * Errar qualquer um desses mostra reunião que não existe ou some com a que
 * existe.
 */

export type EventoExterno = {
  id: string;
  calendarioId: string;
  calendario: string;
  titulo: string;
  local: string;
  inicio: string;
  fim: string | null;
  diaInteiro: boolean;
  /** Os dias (AAAA-MM-DD, São Paulo) em que o evento aparece; o de vários dias aparece em todos. */
  dias: string[];
};

type Calendario = { id: string; nome: string };

const DIA = 86_400_000;
/** Teto de dias de um evento só na grade: férias de três meses não pintam o ano. */
const MAX_DIAS = 31;
/** Teto de voltas por repetição: "todo dia desde 2015" ainda cabe; laço infinito não. */
const MAX_VOLTAS = 5000;

/**
 * O instante de um horário do .ics.
 *
 * Horário sem fuso ("flutuante") ou com um fuso que o arquivo não descreveu é
 * lido como hora de São Paulo -- no servidor, o padrão do ical.js seria UTC, e
 * a reunião das 9h apareceria às 6h.
 */
function instante(t: ICAL.Time): Date {
  if (t.isDate) return daParede(t.year, t.month, t.day);
  const fuso = t.zone?.tzid;
  if (!fuso || fuso === "floating") return daParede(t.year, t.month, t.day, t.hour, t.minute, t.second);
  return t.toJSDate();
}

function diasEntre(inicio: Date, fim: Date, diaInteiro: boolean): string[] {
  const dias: string[] = [];
  /* No dia inteiro o fim é exclusivo (o dia seguinte); no com hora, o fim
     exato à meia-noite também não conta o dia novo. */
  const ultimo = new Date(Math.max(inicio.getTime(), fim.getTime() - 1));
  const ate = diaNaParede(ultimo);
  for (let t = inicio.getTime(); dias.length < MAX_DIAS; t += DIA) {
    const dia = diaNaParede(new Date(t));
    if (dia > ate) break;
    if (dias[dias.length - 1] !== dia) dias.push(dia);
  }
  if (!diaInteiro && !dias.length) dias.push(diaNaParede(inicio));
  return dias;
}

const cancelado = (c: ICAL.Component) =>
  String(c.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";

export function lerIcs(texto: string, calendario: Calendario, de: Date, ate: Date): EventoExterno[] {
  const raiz = new ICAL.Component(ICAL.parse(texto));
  for (const fuso of raiz.getAllSubcomponents("vtimezone")) ICAL.TimezoneService.register(fuso);

  /* As exceções (RECURRENCE-ID) se juntam ao evento de origem, pelo UID. */
  const mestres = new Map<string, ICAL.Event>();
  const avulsos: ICAL.Event[] = [];
  const excecoes: ICAL.Component[] = [];
  for (const c of raiz.getAllSubcomponents("vevent")) {
    if (c.hasProperty("recurrence-id")) excecoes.push(c);
    else {
      const ev = new ICAL.Event(c);
      if (ev.uid) mestres.set(ev.uid, ev);
      else avulsos.push(ev);
    }
  }
  for (const c of excecoes) {
    const uid = String(c.getFirstPropertyValue("uid") ?? "");
    const mestre = mestres.get(uid);
    if (mestre) mestre.relateException(c);
    else avulsos.push(new ICAL.Event(c));
  }

  const saida: EventoExterno[] = [];
  const guardar = (item: ICAL.Event, ini: ICAL.Time, fimT: ICAL.Time | null, chave: string) => {
    if (cancelado(item.component)) return;
    const inicio = instante(ini);
    const diaInteiro = ini.isDate;
    let fim = fimT ? instante(fimT) : null;
    if (diaInteiro && (!fim || fim <= inicio)) fim = new Date(inicio.getTime() + DIA);
    const fimEfetivo = fim && fim > inicio ? fim : new Date(inicio.getTime() + 1);
    if (inicio >= ate || fimEfetivo <= de) return;
    saida.push({
      id: `${calendario.id}:${chave}:${inicio.toISOString()}`,
      calendarioId: calendario.id,
      calendario: calendario.nome,
      titulo: item.summary || "(sem título)",
      local: item.location || "",
      inicio: inicio.toISOString(),
      fim: fim ? fim.toISOString() : null,
      diaInteiro,
      dias: diasEntre(inicio, fimEfetivo, diaInteiro),
    });
  };

  for (const ev of [...mestres.values(), ...avulsos]) {
    if (!ev.startDate) continue;
    if (!ev.isRecurring()) {
      guardar(ev, ev.startDate, ev.endDate ?? null, ev.uid || "sem-uid");
      continue;
    }
    const it = ev.iterator();
    for (let n = 0; n < MAX_VOLTAS; n++) {
      const proxima = it.next();
      if (!proxima) break;
      if (instante(proxima) >= ate) break;
      const d = ev.getOccurrenceDetails(proxima);
      guardar(d.item, d.startDate, d.endDate ?? null, ev.uid);
    }
  }

  return saida.sort((a, b) => a.inicio.localeCompare(b.inicio));
}
