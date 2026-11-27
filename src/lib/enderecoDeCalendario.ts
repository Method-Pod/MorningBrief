/**
 * O endereço de um calendário de fora (Calendário do iPhone -> Morning Brief).
 *
 * Quem lê o endereço é o servidor do app, e não o navegador: o iCloud não
 * libera a leitura direta de outra página. Um servidor que busca qualquer
 * endereço que alguém digitar vira ponte para a rede interna de quem o
 * hospeda, então só passam os servidores de calendário conhecidos, por https.
 *
 * Mora fora de lib/lerCalendario para a tela poder conferir o endereço antes
 * de salvar sem carregar o leitor de .ics inteiro no navegador.
 */

const SERVIDORES = [
  /* "Calendário Público" do iCloud: p01-caldav.icloud.com, p52-calendars... */
  /(^|\.)icloud\.com$/,
  /* Endereço secreto em formato iCal do Google Agenda. */
  /^calendar\.google\.com$/,
  /^outlook\.office365\.com$/,
  /^outlook\.live\.com$/,
];

export const AVISO_DE_ENDERECO =
  "Cole o link do Calendário Público do iCloud (começa com webcal:// e tem icloud.com).";

/** O endereço pronto para buscar (https), ou nulo se não for um calendário aceito. */
export function normalizarEndereco(cru: string): string | null {
  const limpo = cru.trim().replace(/^webcals?:\/\//i, "https://");
  let url: URL;
  try {
    url = new URL(limpo);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (!SERVIDORES.some((r) => r.test(url.hostname.toLowerCase()))) return null;
  return url.toString();
}
