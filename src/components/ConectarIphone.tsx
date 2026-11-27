"use client";

import * as React from "react";
import { CalendarDays, Check, ClipboardCopy, Link2, Plus, RefreshCw, ShieldOff, Trash2 } from "@/components/icones";
import { createClient } from "@/lib/supabase/client";
import { dateTimeBR } from "@/lib/format";
import { naoExiste } from "@/lib/saudeDoBanco";
import { AVISO_DE_ENDERECO, normalizarEndereco } from "@/lib/enderecoDeCalendario";
import { Button, Field, Input, Modal, useConfirm } from "./ui";

/*
 * Calendário > iPhone: as duas ligações com o Calendário do iPhone.
 *
 * 1. Morning Brief -> iPhone: um link que o iPhone assina (rota /api/ical).
 *    Mostrado uma vez, como as chaves do Claude; o banco guarda só o hash.
 * 2. iPhone -> Morning Brief: o link do "Calendário Público" do iCloud, que o
 *    servidor lê e o calendário do app mostra, só para ver
 *    (rota /api/calendarios-externos).
 *
 * Os dois são só leitura do outro lado: o iPhone não edita o app, e o app
 * não edita o iPhone. Cada um continua sendo o lugar de criar o que é seu.
 */

type Link = { prefixo: string; criado_em: string; lido_em: string | null };
type Externo = { id: string; nome: string; url: string };

const hostDe = (url: string) => {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
};

function Secao({ icone, titulo, sub, children }: {
  icone: React.ReactNode;
  titulo: string;
  sub: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3.5">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-500/12 text-brand-400">
          {icone}
        </span>
        <div>
          <h3 className="text-[14.5px] font-semibold text-fg">{titulo}</h3>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-fg-mute">{sub}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const Aviso = ({ tom = "neg", children }: { tom?: "neg" | "warn"; children: React.ReactNode }) => (
  <p
    className={
      tom === "neg"
        ? "rounded-[14px] bg-neg/12 px-3.5 py-3 text-xs font-medium text-neg"
        : "rounded-[14px] bg-warn/12 px-3.5 py-3 text-xs font-medium text-warn"
    }
  >
    {children}
  </p>
);

export function ConectarIphone({
  open,
  onClose,
  aoMudar,
  resumo = [],
}: {
  open: boolean;
  onClose: () => void;
  /** Os calendários de fora mudaram: o calendário recarrega os eventos deles. */
  aoMudar: () => void;
  /** Quantos eventos cada calendário de fora mandou (da última leitura do Calendário). */
  resumo?: { id: string; total: number }[];
}) {
  const supabase = React.useMemo(() => createClient(), []);
  const confirm = useConfirm();
  const [semTabela, setSemTabela] = React.useState(false);
  const [erro, setErro] = React.useState("");

  /* ---------------- 1. Morning Brief -> iPhone ---------------- */
  const [link, setLink] = React.useState<Link | null | undefined>(undefined);
  const [novo, setNovo] = React.useState<{ https: string; webcal: string } | null>(null);
  const [gerando, setGerando] = React.useState(false);
  const [copiado, setCopiado] = React.useState(false);

  /* ---------------- 2. iPhone -> Morning Brief ---------------- */
  const [externos, setExternos] = React.useState<Externo[]>([]);
  const [nome, setNome] = React.useState("iPhone");
  const [endereco, setEndereco] = React.useState("");
  const [salvando, setSalvando] = React.useState(false);

  const carregar = React.useCallback(async () => {
    const [l, e] = await Promise.all([
      supabase.from("agenda_links").select("prefixo, criado_em, lido_em").maybeSingle(),
      supabase.from("calendarios_externos").select("id, nome, url").order("criado_em"),
    ]);
    if ((l.error && naoExiste(l.error)) || (e.error && naoExiste(e.error))) {
      setSemTabela(true);
      setLink(null);
      return;
    }
    if (l.error || e.error) setErro((l.error ?? e.error)!.message);
    setLink((l.data as Link | null) ?? null);
    setExternos((e.data as Externo[]) ?? []);
  }, [supabase]);

  React.useEffect(() => {
    if (!open) return;
    setErro("");
    carregar();
  }, [open, carregar]);

  const gerar = async () => {
    setGerando(true);
    setErro("");
    setCopiado(false);
    try {
      const r = await fetch("/api/agenda-link", { method: "POST" });
      const j = (await r.json()) as { https?: string; webcal?: string; erro?: string };
      if (!r.ok || !j.https || !j.webcal) throw new Error(j.erro ?? `erro ${r.status}`);
      setNovo({ https: j.https, webcal: j.webcal });
      await carregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setGerando(false);
    }
  };

  const pedirNovo = () =>
    confirm.ask(
      "Gerar um link novo? O atual para de funcionar na hora, e o iPhone que assinou ele precisa assinar o novo.",
      gerar,
      { titulo: "Link novo", rotulo: "Gerar" }
    );

  const desligar = () =>
    confirm.ask(
      "Desligar o link? O iPhone para de receber a agenda do Morning Brief (o calendário assinado fica vazio).",
      async () => {
        const { error } = await supabase.from("agenda_links").delete().not("user_id", "is", null);
        if (error) setErro(error.message);
        setNovo(null);
        carregar();
      },
      { titulo: "Desligar link", rotulo: "Desligar" }
    );

  const copiar = async () => {
    if (!novo) return;
    try {
      await navigator.clipboard.writeText(novo.https);
      setCopiado(true);
    } catch {
      setErro("O navegador não deixou copiar. Selecione o link e copie à mão.");
    }
  };

  const adicionar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setErro("");
    const url = normalizarEndereco(endereco);
    if (!url) return setErro(AVISO_DE_ENDERECO);
    if (!nome.trim()) return setErro("Dê um nome ao calendário (aparece em cada evento dele).");
    setSalvando(true);
    const { error } = await supabase
      .from("calendarios_externos")
      .insert({ nome: nome.trim().slice(0, 60), url });
    setSalvando(false);
    if (error) return setErro(error.message);
    setEndereco("");
    await carregar();
    aoMudar();
  };

  const remover = (c: Externo) =>
    confirm.ask(
      `Tirar "${c.nome}" do calendário? Os eventos dele somem daqui (no iPhone nada muda).`,
      async () => {
        const { error } = await supabase.from("calendarios_externos").delete().eq("id", c.id);
        if (error) setErro(error.message);
        await carregar();
        aoMudar();
      },
      { titulo: "Tirar calendário", rotulo: "Tirar" }
    );

  return (
    <Modal open={open} onClose={onClose} title="iPhone" sub="Ligar o Calendário do iPhone ao Morning Brief.">
      <div className="flex flex-col gap-7">
        {semTabela && (
          <Aviso tom="warn">
            Falta rodar <b>supabase/CALENDARIO-IPHONE.sql</b> no Supabase.
          </Aviso>
        )}
        {erro && <Aviso>{erro}</Aviso>}

        <Secao
          icone={<CalendarDays size={16} />}
          titulo="Ver o Morning Brief no iPhone"
          sub="Os eventos do calendário daqui aparecem no app Calendário do iPhone, com as repetições do ano que vem. O iPhone busca as mudanças sozinho, de tempos em tempos. Criar e editar continua aqui."
        >
          {novo ? (
            <div className="rounded-[20px] border border-brand-500/40 bg-brand-500/10 p-4">
              <p className="text-[13px] font-semibold text-fg">Link criado. Ele aparece só agora.</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-fg-mute">
                Com esta tela aberta no iPhone, toque no botão. No computador, copie o link e, no iPhone, vá em
                Ajustes › Calendário › Contas › Adicionar Conta › Outra › Adicionar Calendário Assinado (no
                iOS 18, Calendário fica em Ajustes › Apps).
              </p>
              <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-all rounded-[14px] border border-line bg-ink-900 p-3 text-[11.5px] leading-relaxed text-fg">
                {novo.https}
              </pre>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <a
                  href={novo.webcal}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-500 px-4 text-[13px] font-semibold text-on-brand transition-colors hover:bg-brand-600"
                >
                  <CalendarDays size={15} /> Adicionar ao Calendário
                </a>
                <Button onClick={copiar}>
                  {copiado ? <Check size={15} /> : <ClipboardCopy size={15} />}
                  {copiado ? "Copiado" : "Copiar link"}
                </Button>
                <Button onClick={() => setNovo(null)}>Já adicionei</Button>
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-fg-mute">
                Quem tiver este link vê a sua agenda. Não mande em conversa nenhuma; se vazar, gere outro.
              </p>
            </div>
          ) : link ? (
            <div className="flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-ink-800 px-4 py-3">
              <Link2 size={15} className="text-brand-400" />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[13px] tnum">Ligado · {link.prefixo}…</b>
                {/* Quebra em vez de cortar: no celular o "leu em" é justamente o
                    pedaço que sumia, e é ele que diz se a assinatura funcionou. */}
                <span className="block text-[11.5px] leading-snug text-fg-mute">
                  desde {dateTimeBR(link.criado_em)} ·{" "}
                  {link.lido_em ? `o iPhone leu em ${dateTimeBR(link.lido_em)}` : "o iPhone ainda não leu"}
                </span>
              </span>
              <span className="flex gap-1.5">
                <button
                  type="button"
                  onClick={pedirNovo}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-fg-dim transition-colors hover:bg-fg/[0.08]"
                >
                  <RefreshCw size={14} /> Link novo
                </button>
                <button
                  type="button"
                  onClick={desligar}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-neg transition-colors hover:bg-neg/12"
                >
                  <ShieldOff size={14} /> Desligar
                </button>
              </span>
            </div>
          ) : (
            link === null &&
            !semTabela && (
              <div>
                <Button variant="primary" onClick={gerar} disabled={gerando}>
                  <Link2 size={15} />
                  {gerando ? "Gerando..." : "Gerar link do iPhone"}
                </Button>
              </div>
            )
          )}
        </Secao>

        <div className="h-px bg-line-soft" />

        <Secao
          icone={<RefreshCw size={16} />}
          titulo="Ver um calendário do iPhone aqui"
          sub="Os eventos de um calendário do iCloud aparecem no calendário daqui, só para ver. Criar e editar esses continua no iPhone; as mudanças chegam em alguns minutos."
        >
          {externos.length > 0 && (
            <ul className="flex flex-col overflow-hidden rounded-[16px] border border-line">
              {externos.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center gap-3 border-b border-line-soft bg-ink-800 px-4 py-3 last:border-0"
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-brand-400" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[13px]">{c.nome}</b>
                    <span className="block truncate text-[11.5px] text-fg-mute">
                      {hostDe(c.url)}
                      {(() => {
                        const r = resumo.find((x) => x.id === c.id);
                        if (!r) return null;
                        return r.total === 0
                          ? " · o iCloud mandou vazio"
                          : ` · ${r.total} evento${r.total > 1 ? "s" : ""} no calendário`;
                      })()}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remover(c)}
                    aria-label={`Tirar ${c.nome}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-fg-mute transition-colors hover:bg-neg/12 hover:text-neg"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!semTabela && (
            <form onSubmit={adicionar} className="flex flex-col gap-3.5 rounded-[18px] bg-ink-800 p-4">
              {/* "Assinados" foi onde ele procurou: lá fica o próprio Morning
                  Brief assinado, e calendário assinado não tem a opção. Dizer
                  o grupo certo antes do passo evita a volta. */}
              <ol className="list-decimal space-y-1 pl-4 text-[12.5px] leading-relaxed text-fg-dim">
                <li>No iPhone, abra o app Calendário e toque em Calendários, embaixo.</li>
                <li>
                  No grupo <b className="text-fg">iCloud</b>, toque no ⓘ ao lado do calendário e ligue Calendário
                  Público.
                </li>
                <li>Toque em Compartilhar Link…, depois em Copiar, e cole aqui.</li>
              </ol>
              <p className="rounded-[12px] bg-fg/[0.05] px-3 py-2.5 text-[11.5px] leading-relaxed text-fg-mute">
                Os de <b className="text-fg-dim">Assinados</b> (como o próprio Morning Brief) e os de{" "}
                <b className="text-fg-dim">No Meu iPhone</b> não têm essa opção. Não aparece o grupo iCloud? Em Ajustes ›
                seu nome › iCloud, ligue Calendários (às vezes fica em Mostrar Tudo) e crie os eventos do iPhone nele.
              </p>
              <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                <Field label="Nome">
                  <Input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={60} />
                </Field>
                <Field label="Link do calendário">
                  <Input
                    value={endereco}
                    onChange={(e) => setEndereco(e.target.value)}
                    placeholder="webcal://p00-caldav.icloud.com/published/..."
                    inputMode="url"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </Field>
              </div>
              <div>
                <Button type="submit" variant="primary" disabled={salvando || !endereco.trim()}>
                  <Plus size={15} />
                  {salvando ? "Adicionando..." : "Adicionar calendário"}
                </Button>
              </div>
              <p className="text-[11.5px] leading-relaxed text-fg-mute">
                O link do Google Agenda (endereço secreto no formato iCal) também funciona.
              </p>
            </form>
          )}
        </Secao>
      </div>
      {confirm.node}
    </Modal>
  );
}
