import { createServiceClient } from "@/lib/supabase/service";
import { hashDaChave } from "@/lib/chavesDoClaude";
import { itensDaAgenda, montarIcs, segredoDoCaminho } from "@/lib/agendaIcs";
import type { CalendarEvent } from "@/lib/types";

/*
 * A agenda que o Calendário do iPhone assina: /api/ical/<segredo>.ics
 *
 * Fora do middleware (ver o matcher): quem chama é o iPhone, sem cookie. A
 * trava é o segredo no caminho, conferido pelo hash em agenda_links. Com o
 * hash certo, o dono da agenda é o user_id DAQUELA linha, e é com ele que a
 * consulta filtra -- o cliente de serviço passa por cima do RLS.
 *
 * Link errado ou desligado responde 404, igual, para não dizer a quem tenta
 * adivinhar se chegou perto.
 */
export const dynamic = "force-dynamic";

const nada = () => new Response("Agenda não encontrada.", { status: 404 });

export async function GET(_req: Request, { params }: { params: Promise<{ segredo: string }> }) {
  const segredo = segredoDoCaminho((await params).segredo);
  if (!segredo) return nada();

  let servico;
  try {
    servico = createServiceClient();
  } catch {
    return new Response("Indisponível neste servidor.", { status: 503 });
  }

  const { data: link } = await servico
    .from("agenda_links")
    .select("user_id")
    .eq("hash", await hashDaChave(segredo))
    .maybeSingle();
  if (!link) return nada();

  const { data, error } = await servico
    .from("events")
    .select("*")
    .eq("user_id", link.user_id)
    .order("start_at");
  /* Falha de leitura não pode virar agenda vazia: o iPhone apagaria tudo o
     que mostra. Com 503 ele mantém a última versão e tenta de novo. */
  if (error) return new Response("Não deu para ler a agenda agora.", { status: 503 });

  const agora = new Date();
  await servico.from("agenda_links").update({ lido_em: agora.toISOString() }).eq("user_id", link.user_id);

  return new Response(montarIcs(itensDaAgenda((data as CalendarEvent[]) ?? [], agora), agora), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="morning-brief.ics"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
