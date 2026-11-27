import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizarEndereco } from "@/lib/enderecoDeCalendario";
import { lerIcs, type EventoExterno } from "@/lib/lerCalendario";
import { daParede } from "@/lib/relogioSP";

/*
 * Os eventos dos calendários de fora (Calendário do iPhone -> Morning Brief),
 * de um intervalo: /api/calendarios-externos?de=AAAA-MM-DD&ate=AAAA-MM-DD
 *
 * Pelo servidor porque o iCloud não deixa outra página ler o calendário
 * direto do navegador. Quais calendários e de quem: a lista vem do banco com
 * a sessão da pessoa (RLS), nunca de um endereço mandado na requisição -- e o
 * endereço só é buscado se for de um servidor de calendário conhecido.
 *
 * Um calendário que falha não derruba os outros: volta em `erros`, com o
 * nome, e a tela avisa qual não carregou.
 */
export const dynamic = "force-dynamic";

const DIA_ISO = /^\d{4}-\d{2}-\d{2}$/;
/** Arquivo maior que isso não é um calendário pessoal. */
const MAX_BYTES = 5 * 1024 * 1024;

async function baixar(url: string): Promise<string> {
  const resp = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    redirect: "follow",
    headers: { Accept: "text/calendar, */*;q=0.5" },
    /* O iCloud já publica com atraso de minutos; buscar a cada abertura da
       tela só gastaria. Dois minutos de cache no servidor, por endereço --
       curto, porque logo depois de ligar o Calendário Público o iCloud pode
       mandar o arquivo ainda vazio, e esse vazio não pode ficar preso aqui. */
    next: { revalidate: 120 },
  });
  if (!resp.ok) throw new Error(resp.status === 404 ? "o link não existe mais" : `o servidor respondeu ${resp.status}`);
  /* Depois de redirecionar, o destino também tem de ser um servidor aceito. */
  if (resp.url && !normalizarEndereco(resp.url)) throw new Error("o link redirecionou para fora");
  const texto = await resp.text();
  if (texto.length > MAX_BYTES) throw new Error("o calendário é grande demais");
  if (!texto.includes("BEGIN:VCALENDAR")) throw new Error("o link não é de um calendário");
  return texto;
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const de = params.get("de") ?? "";
  const ate = params.get("ate") ?? "";
  if (!DIA_ISO.test(de) || !DIA_ISO.test(ate) || de > ate)
    return NextResponse.json({ erro: "Intervalo inválido." }, { status: 400 });

  const supabase = await createClient();
  const { data: sessao } = await supabase.auth.getUser();
  if (!sessao.user) return NextResponse.json({ erro: "Sessão expirada." }, { status: 401 });

  const { data: calendarios, error } = await supabase
    .from("calendarios_externos")
    .select("id, nome, url")
    .eq("user_id", sessao.user.id)
    .order("criado_em");
  /* Sem a tabela (SQL não rodado) não há calendário de fora: lista vazia, e a
     tela do calendário segue normal. */
  if (error) return NextResponse.json({ eventos: [], erros: [], resumo: [] });

  const [ay, am, ad] = de.split("-").map(Number);
  const [by, bm, bd] = ate.split("-").map(Number);
  const inicio = daParede(ay, am, ad);
  const fim = daParede(by, bm, bd + 1);

  const eventos: EventoExterno[] = [];
  const erros: { id: string; nome: string; erro: string }[] = [];
  /* Quantos eventos o arquivo inteiro tem, e quantos caíram no intervalo.
     É o que separa "o iCloud mandou vazio" (calendário errado, ou ainda
     publicando) de "tem eventos, só não neste mês" -- sem isso, os dois
     aparecem igual: nada na grade. */
  const resumo: { id: string; nome: string; total: number; noIntervalo: number }[] = [];
  await Promise.all(
    (calendarios ?? []).map(async (c) => {
      const url = normalizarEndereco(c.url);
      if (!url) return erros.push({ id: c.id, nome: c.nome, erro: "link não aceito" });
      try {
        const texto = await baixar(url);
        const lidos = lerIcs(texto, { id: c.id, nome: c.nome }, inicio, fim);
        eventos.push(...lidos);
        resumo.push({
          id: c.id,
          nome: c.nome,
          total: texto.match(/^BEGIN:VEVENT/gm)?.length ?? 0,
          noIntervalo: lidos.length,
        });
      } catch (e) {
        const msg = e instanceof Error && e.name !== "TimeoutError" ? e.message : "demorou demais para responder";
        erros.push({ id: c.id, nome: c.nome, erro: msg });
      }
    })
  );

  eventos.sort((a, b) => a.inicio.localeCompare(b.inicio));
  return NextResponse.json({ eventos, erros, resumo }, { headers: { "Cache-Control": "private, no-store" } });
}
