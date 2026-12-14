import type { Bill, CalendarEvent, Task } from "./types";
import { estaArquivada } from "./types";
import { FUSO } from "./viradaDoDia";
import { diaNaParede } from "./relogioSP";

/**
 * O topo do Início: o quadro "Agora" e a frase que resume o dia.
 *
 * Ideia do estilo clean (Matheus Mongarde, ZapFlow OS) que ele escolheu: em
 * vez de abrir o app e ler cinco cartões para descobrir o que é mais urgente,
 * o Início já diz, numa lista curta e numa frase. Mora aqui, e não na página,
 * para a ordem de urgência ser conferível em teste -- é a decisão que importa,
 * e o desenho em volta pode mudar.
 */

export type ItemAgora = {
  chave: string;
  tipo: "conta" | "demanda" | "evento";
  titulo: string;
  sub: string;
  tag: string;
  /** Quente = atrasado ou para agora: a etiqueta vai cheia. */
  quente: boolean;
  /** Alerta = já passou do prazo (vencida, atrasada): a etiqueta vai no
      vermelho do app, e não no roxo -- o roxo diz "agora", o vermelho diz
      "errado". */
  alerta: boolean;
  href: string;
};

type Entrada = {
  tarefas: Task[];
  contas: Bill[];
  eventos: CalendarEvent[];
  /** Hoje, AAAA-MM-DD (São Paulo). */
  hoje: string;
  agora: Date;
};

const DIA = 86_400_000;
const emDias = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d) / DIA;
};
const diasAte = (data: string, hoje: string) => emDias(data) - emDias(hoje);

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const hora = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso)
  );

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** A demanda que ainda pede trabalho: aberta e não arquivada. */
const aberta = (t: Task) => t.status !== "done" && !estaArquivada(t);

function separar({ tarefas, contas, eventos, hoje, agora }: Entrada) {
  const abertas = tarefas.filter(aberta);
  const pendentes = contas.filter((b) => b.status === "pending");
  return {
    atrasadas: abertas
      .filter((t) => t.due_date && diasAte(t.due_date, hoje) < 0)
      .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? "")),
    paraHoje: abertas
      .filter((t) => t.due_date?.slice(0, 10) === hoje)
      .sort(
        (a, b) =>
          (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
          PRIORIDADE[a.priority] - PRIORIDADE[b.priority]
      ),
    vencidas: pendentes
      .filter((b) => diasAte(b.due_date, hoje) < 0)
      .sort((a, b) => a.due_date.localeCompare(b.due_date)),
    vencemHoje: pendentes.filter((b) => b.due_date.slice(0, 10) === hoje),
    /* Só os que ainda não passaram: o das 9h não pede nada às 15h. Dia
       inteiro conta o dia todo. */
    eventosHoje: eventos
      .filter((e) => diaNaParede(new Date(e.start_at)) === hoje)
      .filter((e) => e.all_day || new Date(e.end_at ?? e.start_at).getTime() >= agora.getTime())
      .sort((a, b) => a.start_at.localeCompare(b.start_at)),
  };
}

const PRIORIDADE: Record<Task["priority"], number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/**
 * O que pede atenção primeiro, no máximo quatro.
 *
 * A ordem é a do prejuízo: conta vencida (custa juros), demanda atrasada
 * (alguém já está esperando), conta que vence hoje, o próximo compromisso se
 * for nas próximas duas horas, as demandas de hoje e, por último, o resto da
 * agenda do dia. Várias do mesmo tipo viram UMA linha com a contagem: quatro
 * contas vencidas ocupando o quadro inteiro esconderiam a reunião das 14h.
 */
export function itensDoAgora(entrada: Entrada): ItemAgora[] {
  const { hoje, agora } = entrada;
  const s = separar(entrada);
  const itens: ItemAgora[] = [];

  if (s.vencidas.length === 1) {
    const b = s.vencidas[0];
    const d = -diasAte(b.due_date, hoje);
    itens.push({
      chave: `conta-${b.id}`,
      tipo: "conta",
      titulo: b.description,
      sub: `${brl(Number(b.amount))} · venceu há ${plural(d, "dia", "dias")}`,
      tag: "vencida",
      quente: true,
      alerta: true,
      href: "/contas?filtro=atrasadas",
    });
  } else if (s.vencidas.length > 1) {
    const soma = s.vencidas.reduce((t, b) => t + Number(b.amount), 0);
    itens.push({
      chave: "contas-vencidas",
      tipo: "conta",
      titulo: plural(s.vencidas.length, "conta vencida", "contas vencidas"),
      sub: `${brl(soma)} no total`,
      tag: "vencidas",
      quente: true,
      alerta: true,
      href: "/contas?filtro=atrasadas",
    });
  }

  if (s.atrasadas.length === 1) {
    const t = s.atrasadas[0];
    const d = -diasAte(t.due_date!, hoje);
    itens.push({
      chave: `demanda-${t.id}`,
      tipo: "demanda",
      titulo: t.title,
      sub: t.client || "demanda",
      tag: `atrasada ${d}d`,
      quente: true,
      alerta: true,
      href: "/demandas",
    });
  } else if (s.atrasadas.length > 1) {
    const d = -diasAte(s.atrasadas[0].due_date!, hoje);
    itens.push({
      chave: "demandas-atrasadas",
      tipo: "demanda",
      titulo: plural(s.atrasadas.length, "demanda atrasada", "demandas atrasadas"),
      sub: `a mais antiga há ${plural(d, "dia", "dias")}`,
      tag: "atrasadas",
      quente: true,
      alerta: true,
      href: "/demandas",
    });
  }

  if (s.vencemHoje.length === 1) {
    const b = s.vencemHoje[0];
    itens.push({
      chave: `conta-${b.id}`,
      tipo: "conta",
      titulo: b.description,
      sub: brl(Number(b.amount)),
      tag: "vence hoje",
      quente: true,
      alerta: false,
      href: "/contas?filtro=hoje",
    });
  } else if (s.vencemHoje.length > 1) {
    const soma = s.vencemHoje.reduce((t, b) => t + Number(b.amount), 0);
    itens.push({
      chave: "contas-hoje",
      tipo: "conta",
      titulo: plural(s.vencemHoje.length, "conta vence hoje", "contas vencem hoje"),
      sub: `${brl(soma)} no total`,
      tag: "hoje",
      quente: true,
      alerta: false,
      href: "/contas?filtro=hoje",
    });
  }

  const evento = (e: CalendarEvent, quente: boolean): ItemAgora => ({
    chave: `evento-${e.id}`,
    tipo: "evento",
    titulo: e.title,
    sub: e.location || "agenda",
    tag: e.all_day ? "dia inteiro" : hora(e.start_at),
    quente,
    alerta: false,
    href: `/calendario?dia=${hoje}`,
  });
  const emBreve = s.eventosHoje.filter(
    (e) => !e.all_day && new Date(e.start_at).getTime() - agora.getTime() <= 2 * 3_600_000
  );
  emBreve.slice(0, 1).forEach((e) => itens.push(evento(e, true)));

  if (s.paraHoje.length === 1) {
    const t = s.paraHoje[0];
    itens.push({
      chave: `demanda-${t.id}`,
      tipo: "demanda",
      titulo: t.title,
      sub: t.client || "demanda",
      tag: t.due_time ? t.due_time.slice(0, 5) : "hoje",
      quente: false,
      alerta: false,
      href: "/demandas",
    });
  } else if (s.paraHoje.length > 1) {
    itens.push({
      chave: "demandas-hoje",
      tipo: "demanda",
      titulo: plural(s.paraHoje.length, "demanda para hoje", "demandas para hoje"),
      sub: s.paraHoje
        .slice(0, 2)
        .map((t) => t.title)
        .join(" · "),
      tag: "hoje",
      quente: false,
      alerta: false,
      href: "/demandas",
    });
  }

  s.eventosHoje
    .filter((e) => !emBreve.slice(0, 1).includes(e))
    .forEach((e) => itens.push(evento(e, false)));

  return itens.slice(0, 4);
}

/** "a, b e c" */
const juntar = (partes: string[]) =>
  partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;

/**
 * A frase embaixo da saudação: o dia numa linha.
 *
 * "3 demandas para hoje, 2 atrasadas e Fatura Nubank vence hoje." O número
 * vem primeiro, como nos números do estilo; o nome da conta aparece quando é
 * uma só, porque "1 conta vence hoje" obriga a abrir o Financeiro para saber
 * qual.
 */
export function resumoDoDia(entrada: Entrada): string {
  const s = separar(entrada);
  const partes: string[] = [];

  if (s.paraHoje.length) partes.push(plural(s.paraHoje.length, "demanda para hoje", "demandas para hoje"));
  if (s.atrasadas.length)
    partes.push(
      s.paraHoje.length
        ? plural(s.atrasadas.length, "atrasada", "atrasadas")
        : plural(s.atrasadas.length, "demanda atrasada", "demandas atrasadas")
    );
  if (s.vencidas.length) partes.push(plural(s.vencidas.length, "conta vencida", "contas vencidas"));
  if (s.vencemHoje.length === 1) partes.push(`${s.vencemHoje[0].description} vence hoje`);
  else if (s.vencemHoje.length > 1) partes.push(`${s.vencemHoje.length} contas vencem hoje`);
  if (s.eventosHoje.length)
    partes.push(plural(s.eventosHoje.length, "compromisso na agenda", "compromissos na agenda"));

  if (!partes.length) return "Nada vence hoje. Um bom dia para adiantar o que vem.";
  const frase = juntar(partes);
  return frase.charAt(0).toUpperCase() + frase.slice(1) + ".";
}
