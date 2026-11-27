import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { gerarSegredoDaAgenda } from "@/lib/agendaIcs";

/*
 * Gera o link da agenda para o iPhone (Calendário > iPhone).
 *
 * Pelo servidor, como as chaves do Claude: a tabela não tem política de
 * inserção, e o dono do link é o id que vem da sessão conferida com getUser.
 * Um link por pessoa -- gerar outro troca a linha, e o anterior para de
 * funcionar na hora (é o "perdi o link" e o "alguém viu o link").
 *
 * A resposta traz o link inteiro uma única vez; depois só existe o hash.
 */
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ erro: "Sessão expirada. Entre de novo." }, { status: 401 });

  let servico;
  try {
    servico = createServiceClient();
  } catch {
    return NextResponse.json({ erro: "Indisponível neste servidor." }, { status: 503 });
  }

  const { segredo, prefixo, hash } = await gerarSegredoDaAgenda();
  const { error } = await servico
    .from("agenda_links")
    .upsert(
      { user_id: data.user.id, prefixo, hash, criado_em: new Date().toISOString(), lido_em: null },
      { onConflict: "user_id" }
    );
  if (error)
    return NextResponse.json(
      {
        erro: /agenda_links/.test(error.message)
          ? "Falta rodar supabase/CALENDARIO-IPHONE.sql no Supabase."
          : "Não deu para gerar o link.",
      },
      { status: 500 }
    );

  const endereco = `${new URL(req.url).host}/api/ical/${segredo}.ics`;
  return NextResponse.json({ https: `https://${endereco}`, webcal: `webcal://${endereco}`, prefixo });
}
