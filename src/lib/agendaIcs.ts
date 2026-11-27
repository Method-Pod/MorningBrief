import type { CalendarEvent } from "./types";
import { diaDaSerie, ocorrenciasDeEvento } from "./manutencao";
import { diaNaParede } from "./relogioSP";
import { hashDaChave } from "./chavesDoClaude";

/**
 * O link que o Calendário do iPhone assina: Morning Brief -> iPhone.
 *
 * O iPhone lê um arquivo .ics de tempos em tempos e mostra o que vier nele.
 * Não manda cookie nem cabeçalho, então quem diz de quem é a agenda é o
 * próprio link: um segredo de 32 bytes no caminho. O banco guarda só o hash
 * (tabela agenda_links), como nas chaves do Claude.
 */

export const PREFIXO_DO_LINK = "mbc_";

const base64url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** Um link novo: o segredo (mostrado uma vez), o começo dele e o hash. */
export async function gerarSegredoDaAgenda() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const segredo = PREFIXO_DO_LINK + base64url(bytes);
  return { segredo, prefixo: segredo.slice(0, 10), hash: await hashDaChave(segredo) };
}

/** O segredo que veio no fim do caminho (`/api/ical/<segredo>.ics`); nulo se não for um. */
export function segredoDoCaminho(trecho: string): string | null {
  const s = decodeURIComponent(trecho).replace(/\.ics$/i, "");
  return /^mbc_[A-Za-z0-9_-]{40,60}$/.test(s) ? s : null;
}

/* ------------------------------ o que vai no arquivo ------------------------------ */

export type ItemDaAgenda = {
  uid: string;
  titulo: string;
  descricao: string;
  local: string;
  inicio: string;
  fim: string | null;
  diaInteiro: boolean;
};

const DIA = 86_400_000;
const compacto = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * Os eventos que o iPhone deve mostrar.
 *
 * Cada linha do banco vira um evento, como o app mostra -- inclusive a
 * ocorrência editada sozinha. As excluídas sozinhas (`cancelado`) ficam de
 * fora.
 *
 * As repetições ganham também o ano seguinte, calculado aqui e não gravado.
 * No app a janela é o mês atual e o seguinte (cada ocorrência é uma linha);
 * no iPhone a pessoa espera ver o aniversário do ano que vem. O identificador
 * da ocorrência projetada é a série + a hora de início, o mesmo que ela terá
 * quando virar linha no banco -- o iPhone não vê duas.
 */
export function itensDaAgenda(
  eventos: CalendarEvent[],
  agora: Date,
  diasAdiante = 366
): ItemDaAgenda[] {
  const uidDe = (e: { id: string; series_id: string | null }, inicio: string) =>
    e.series_id ? `${e.series_id}-${compacto(inicio)}@morningbrief` : `${e.id}@morningbrief`;
  const item = (e: CalendarEvent, inicio = e.start_at, fim = e.end_at): ItemDaAgenda => ({
    uid: uidDe(e, inicio),
    titulo: e.title,
    descricao: e.description ?? "",
    local: e.location ?? "",
    inicio,
    fim,
    diaInteiro: e.all_day,
  });

  const saida = eventos.filter((e) => !e.cancelado).map((e) => item(e));

  /* Por série, a última linha (excluída sozinha também conta: é dela que a
     manutenção estende) e as datas de todas, para o dia 31 não se perder. */
  const ultima = new Map<string, CalendarEvent>();
  const datas = new Map<string, string[]>();
  for (const e of eventos) {
    if (!e.series_id || !e.recurrence || e.recurrence === "none") continue;
    const atual = ultima.get(e.series_id);
    if (!atual || e.start_at > atual.start_at) ultima.set(e.series_id, e);
    datas.set(e.series_id, [...(datas.get(e.series_id) ?? []), diaNaParede(new Date(e.start_at))]);
  }

  const limite = new Date(agora.getTime() + diasAdiante * DIA);
  /* Projeção que já passou não entra: se a manutenção ficou dias sem rodar,
     o app não tem essas linhas, e o iPhone não deve mostrar o que o app não
     mostra. */
  const desde = new Date(agora.getTime() - 31 * DIA).toISOString();
  for (const [serie, e] of ultima) {
    const mensal = e.recurrence === "monthly" || e.recurrence === "yearly";
    for (const o of ocorrenciasDeEvento({
      inicio: e.start_at,
      fim: e.end_at,
      recorrencia: e.recurrence,
      limite,
      diaDoMes: mensal ? diaDaSerie(datas.get(serie) ?? [], diaNaParede(new Date(e.start_at))) : undefined,
    }))
      if (o.start_at >= desde) saida.push(item(e, o.start_at, o.end_at));
  }

  return saida.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/* ------------------------------ o arquivo .ics ------------------------------ */

/** Texto de propriedade: \ ; , e quebra de linha escapados (RFC 5545, 3.3.11). */
const texto = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/**
 * Dobra a linha em 75 bytes (RFC 5545, 3.1).
 *
 * Bytes, e não caracteres: um título com acento passa do limite antes, e o
 * corte no meio de um caractere de dois bytes estragaria a letra.
 */
function dobrar(linha: string): string {
  const cod = new TextEncoder();
  const partes: string[] = [];
  let atual = "";
  let bytes = 0;
  for (const ch of linha) {
    const n = cod.encode(ch).length;
    const teto = partes.length ? 74 : 75; /* a continuação começa com um espaço */
    if (bytes + n > teto) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += ch;
    bytes += n;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

const utc = (iso: string) => compacto(new Date(iso).toISOString());
const data = (dia: string) => dia.replace(/-/g, "");
const diaSeguinte = (dia: string) => {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
};

export function montarIcs(itens: ItemDaAgenda[], agora: Date, nome = "Morning Brief"): string {
  const carimbo = utc(agora.toISOString());
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Morning Brief//Agenda//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${texto(nome)}`,
    "X-WR-TIMEZONE:America/Sao_Paulo",
    "X-APPLE-CALENDAR-COLOR:#7E28E7",
    "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
    "X-PUBLISHED-TTL:PT15M",
  ];

  for (const i of itens) {
    linhas.push("BEGIN:VEVENT", `UID:${i.uid}`, `DTSTAMP:${carimbo}`);
    if (i.diaInteiro) {
      /* Dia inteiro é uma data, sem hora nem fuso: a de São Paulo. */
      const dia = diaNaParede(new Date(i.inicio));
      linhas.push(`DTSTART;VALUE=DATE:${data(dia)}`, `DTEND;VALUE=DATE:${data(diaSeguinte(dia))}`);
    } else {
      linhas.push(`DTSTART:${utc(i.inicio)}`);
      if (i.fim && i.fim > i.inicio) linhas.push(`DTEND:${utc(i.fim)}`);
    }
    linhas.push(`SUMMARY:${texto(i.titulo)}`);
    if (i.descricao.trim()) linhas.push(`DESCRIPTION:${texto(i.descricao)}`);
    if (i.local.trim()) linhas.push(`LOCATION:${texto(i.local)}`);
    linhas.push("END:VEVENT");
  }

  linhas.push("END:VCALENDAR");
  return linhas.map(dobrar).join("\r\n") + "\r\n";
}
