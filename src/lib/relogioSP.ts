import { FUSO } from "./viradaDoDia";

/**
 * Datas e horas como o relógio de São Paulo as mostra, rode o código onde rodar.
 *
 * As repetições do calendário eram calculadas com `getDate`/`setMonth`, que
 * leem o fuso de quem executa. No navegador dele isso é São Paulo; no cron da
 * Vercel é UTC. Um evento às 22h do dia 31 é 01h do dia 1º em UTC, e o mensal
 * calculado pelo servidor ia parar no fim do mês anterior -- o mesmo evento
 * caía em dias diferentes conforme quem estendeu a janela primeiro.
 *
 * Aqui a conta é feita na "parede" (a data e a hora que o relógio de São
 * Paulo marca) e só no fim volta a ser um instante. Usa Intl, então não
 * depende do fuso do sistema nem de tabela de horário de verão escrita à mão.
 */

const pad = (n: number) => String(n).padStart(2, "0");

const formatador = new Intl.DateTimeFormat("en-US", {
  timeZone: FUSO,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

export type Parede = {
  ano: number;
  /** 1 a 12 */
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
  ms: number;
};

/** O que o relógio de São Paulo marca neste instante. */
export function naParede(instante: Date): Parede {
  const p: Record<string, string> = {};
  for (const parte of formatador.formatToParts(instante)) p[parte.type] = parte.value;
  return {
    ano: Number(p.year),
    mes: Number(p.month),
    dia: Number(p.day),
    hora: Number(p.hour) % 24,
    minuto: Number(p.minute),
    segundo: Number(p.second),
    ms: instante.getUTCMilliseconds(),
  };
}

/**
 * O instante em que o relógio de São Paulo marca esta data e hora.
 *
 * Aceita dia ou mês fora da faixa (dia 35, mês 13) e normaliza como o
 * `Date.UTC` faz -- é o que deixa somar 14 dias sem pensar na virada do mês.
 */
export function daParede(
  ano: number,
  mes: number,
  dia: number,
  hora = 0,
  minuto = 0,
  segundo = 0,
  ms = 0
): Date {
  const comoUtc = Date.UTC(ano, mes - 1, dia, hora, minuto, segundo, ms);
  const p = naParede(new Date(comoUtc));
  const paredeComoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo, ms);
  return new Date(comoUtc - (paredeComoUtc - comoUtc));
}

/** A data (AAAA-MM-DD) que o relógio de São Paulo marca neste instante. */
export function diaNaParede(instante: Date): string {
  const p = naParede(instante);
  return `${p.ano}-${pad(p.mes)}-${pad(p.dia)}`;
}

/** Quantos dias tem o mês (1 a 12) daquele ano. */
export const diasNoMes = (ano: number, mes: number) => new Date(Date.UTC(ano, mes, 0)).getUTCDate();
