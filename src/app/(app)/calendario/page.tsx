"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  ListChecks,
  MapPin,
  Pencil,
  Plus,
  Repeat2,
  Trash2,
  Wallet,
} from "@/components/icones";
import { createClient } from "@/lib/supabase/client";
import { temCache, useEstadoCacheado } from "@/lib/cachePagina";
import { currentUserId, SESSION_EXPIRED } from "@/lib/session";
import { limparEventosPassados } from "@/lib/limpeza";
import { NADA_GRAVADO } from "@/lib/erros";
import {
  estenderEventosRecorrentes,
  fimDaJanelaDeEventos,
  ocorrenciasDeEvento,
} from "@/lib/manutencao";
import {
  COR_PADRAO,
  EVENT_RECURRENCE_LABEL,
  PRIORITY_LABEL,
  estaArquivada,
  type Bill,
  type CalendarEvent,
  type EventRecurrence,
  type Task,
} from "@/lib/types";
import { brl, localDay, localTime, todayISO } from "@/lib/format";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  useConfirm,
  useNotice,
  cx,
  EsqueletoPagina,
} from "@/components/ui";
import { Kpi, TituloComNumeros } from "@/components/CabecalhoPagina";
import { CabecaDeCartao } from "@/components/CabecaDeCartao";
import { tomDaPrioridade } from "@/components/CartaoDeDemanda";
import { Contador } from "@/components/Contador";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { SeletorDeData } from "@/components/SeletorDeData";
import { ConectarIphone } from "@/components/ConectarIphone";
import type { EventoExterno } from "@/lib/lerCalendario";

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const DOW = ["D", "S", "T", "Q", "Q", "S", "S"];
const DOW_FULL = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/*
 * Todo evento usa a cor de destaque do app — não há mais escolha de cor.
 *
 * O seletor existia e não pagava o espaço que ocupava: escolher entre cinco
 * cores a cada evento é um passo a mais num formulário que já tem sete
 * campos, e a cor não queria dizer nada — não era categoria nem prioridade,
 * era enfeite por evento. O calendário fica mais legível com uma cor só, e
 * ela acompanha o que foi escolhido na página de Conta.
 *
 * A coluna `color` continua no banco e os eventos antigos continuam com o
 * valor que tinham: a tela só deixou de ler. Nada foi apagado, e voltar a
 * oferecer a escolha um dia é devolver este trecho, não migrar dado.
 */
const COR_DO_EVENTO = "bg-brand-500";

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

const blank = (date: string) => ({
  title: "",
  description: "",
  date,
  time: "09:00",
  end_time: "",
  all_day: false,
  color: COR_PADRAO,
  location: "",
  recurrence: "none" as EventRecurrence,
});

export default function CalendarioPage() {
  const supabase = React.useMemo(() => createClient(), []);
  const today = todayISO();

  /*
   * `?dia=AAAA-MM-DD` abre o calendario naquele dia.
   *
   * Quem chega pela busca global procurou um evento pelo nome e clicou nele.
   * Sem este parametro, a tela abria no mes corrente e o evento achado ficava
   * em outro mes — o resultado da busca levava para perto, nao para o lugar.
   *
   * Vale so na abertura: depois disso quem manda no mes sao as setas, e
   * reagir ao parametro para sempre prenderia a navegacao.
   */
  const paramDaUrl = useSearchParams();
  const diaPedido = paramDaUrl.get("dia");
  const inicial = /^\d{4}-\d{2}-\d{2}$/.test(diaPedido ?? "")
    ? (diaPedido as string)
    : today;

  const [cursor, setCursor] = React.useState(() => {
    const d = new Date(inicial + "T00:00:00");
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [events, setEvents] = useEstadoCacheado<CalendarEvent[]>("events", []);
  const [bills, setBills] = useEstadoCacheado<Bill[]>("bills", []);
  const [tasks, setTasks] = useEstadoCacheado<Task[]>("tasks", []);
  /* Já visitou nesta sessão? Abre com conteúdo e atualiza atrás. */
  const [loading, setLoading] = React.useState(
    () => !temCache("events", "bills", "tasks")
  );
  const [selected, setSelected] = React.useState(inicial);
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CalendarEvent | null>(null);
  const [form, setForm] = React.useState(blank(today));
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  /* Calendário > iPhone, e os eventos dos calendários do iCloud (só ver). */
  const [iphone, setIphone] = React.useState(false);
  const [externos, setExternos] = React.useState<EventoExterno[]>([]);
  const [errosExternos, setErrosExternos] = React.useState<{ nome: string; erro: string }[]>([]);
  const [resumoExternos, setResumoExternos] = React.useState<
    { id: string; nome: string; total: number; noIntervalo: number }[]
  >([]);
  const [versaoExternos, setVersaoExternos] = React.useState(0);
  const confirm = useConfirm();
  const notice = useNotice();

  const load = React.useCallback(async () => {
    const [e, b, t] = await Promise.all([
      supabase.from("events").select("*").order("start_at"),
      supabase.from("bills").select("*"),
      supabase.from("tasks").select("*"),
    ]);
    /* A ocorrência excluída sozinha continua no banco, marcada — ver
       `cancelado` em lib/types. Daqui para a tela ela não existe. */
    setEvents(((e.data as CalendarEvent[]) ?? []).filter((x) => !x.cancelado));
    setBills((b.data as Bill[]) ?? []);
    setTasks((t.data as Task[]) ?? []);
    setLoading(false);
  }, [supabase]);

  React.useEffect(() => {
    (async () => {
      await load();
      /* Eventos de meses fechados saem, mas depois de pintar: a tela do mês
         atual já está completa sem isso. */
      const apagados = await limparEventosPassados(supabase);
      /*
       * Empurra a janela das repetições depois de pintar.
       *
       * Depois, e não antes: a extensão custa uma ida de rede e o calendário
       * do mês atual já está completo sem ela. Se criou algo, recarrega.
       */
      const criadas = await estenderEventosRecorrentes(supabase);
      if ((criadas ?? 0) > 0 || (apagados ?? 0) > 0) load();
    })();
  }, [load, supabase]);

  /* ------------------------------ índice por dia ------------------------------ */

  const index = React.useMemo(() => {
    const map = new Map<
      string,
      { events: CalendarEvent[]; bills: Bill[]; tasks: Task[]; externos: EventoExterno[] }
    >();
    const put = (iso: string) => {
      if (!map.has(iso)) map.set(iso, { events: [], bills: [], tasks: [], externos: [] });
      return map.get(iso)!;
    };
    events.forEach((e) => put(localDay(e.start_at)).events.push(e));
    externos.forEach((e) => e.dias.forEach((d) => put(d).externos.push(e)));
    bills.forEach((b) => put(b.due_date.slice(0, 10)).bills.push(b));
    tasks.forEach((t) => {
      /* Arquivada não tem prazo correndo: fica fora da grade. */
      if (t.due_date && !estaArquivada(t)) put(t.due_date.slice(0, 10)).tasks.push(t);
    });
    return map;
  }, [events, bills, tasks, externos]);

  const grid = React.useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const lead = first.getDay();
    const total = new Date(cursor.y, cursor.m + 1, 0).getDate();
    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    const prevTotal = new Date(cursor.y, cursor.m, 0).getDate();
    for (let i = lead - 1; i >= 0; i--) {
      const d = prevTotal - i;
      const pm = cursor.m === 0 ? 11 : cursor.m - 1;
      const py = cursor.m === 0 ? cursor.y - 1 : cursor.y;
      cells.push({ iso: isoOf(py, pm, d), day: d, inMonth: false });
    }
    for (let d = 1; d <= total; d++) {
      cells.push({ iso: isoOf(cursor.y, cursor.m, d), day: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const d = cells.length - lead - total + 1;
      const nm = cursor.m === 11 ? 0 : cursor.m + 1;
      const ny = cursor.m === 11 ? cursor.y + 1 : cursor.y;
      cells.push({ iso: isoOf(ny, nm, d), day: d, inMonth: false });
    }
    return cells;
  }, [cursor]);

  /*
   * Os eventos dos calendários do iPhone para as semanas na tela.
   *
   * Depois de pintar e por fora do cache da página: vêm de outro servidor,
   * passando pelo nosso, e podem demorar. A grade aparece com o que é daqui
   * e os do iPhone chegam em seguida. Trocar de mês cancela a busca anterior.
   */
  const deExternos = grid[0]?.iso;
  const ateExternos = grid[grid.length - 1]?.iso;
  React.useEffect(() => {
    if (!deExternos || !ateExternos) return;
    const ctrl = new AbortController();
    fetch(`/api/calendarios-externos?de=${deExternos}&ate=${ateExternos}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { eventos: [], erros: [] }))
      .then(
        (j: {
          eventos?: EventoExterno[];
          erros?: { nome: string; erro: string }[];
          resumo?: { id: string; nome: string; total: number; noIntervalo: number }[];
        }) => {
          setExternos(j.eventos ?? []);
          setErrosExternos(j.erros ?? []);
          setResumoExternos(j.resumo ?? []);
        }
      )
      .catch(() => {
        /* cancelada pela troca de mês, ou sem rede: a grade fica com o que é daqui */
      });
    return () => ctrl.abort();
  }, [deExternos, ateExternos, versaoExternos]);

  const monthStats = React.useMemo(() => {
    const prefix = `${cursor.y}-${pad(cursor.m + 1)}`;
    return {
      events: events.filter((e) => localDay(e.start_at).startsWith(prefix)).length,
      bills: bills.filter((b) => b.due_date.startsWith(prefix)),
      tasks: tasks.filter((t) => !estaArquivada(t) && t.due_date?.startsWith(prefix)).length,
    };
  }, [cursor, events, bills, tasks]);

  /* ------------------------------ ações ------------------------------ */

  const startNew = (date: string) => {
    setEditing(null);
    setForm(blank(date));
    setErr("");
    setOpen(true);
  };

  const startEdit = (e: CalendarEvent) => {
    const start = new Date(e.start_at);
    setEditing(e);
    setForm({
      title: e.title,
      description: e.description,
      date: localDay(e.start_at),
      time: `${pad(start.getHours())}:${pad(start.getMinutes())}`,
      end_time: e.end_at
        ? `${pad(new Date(e.end_at).getHours())}:${pad(new Date(e.end_at).getMinutes())}`
        : "",
      all_day: e.all_day,
      color: e.color,
      location: e.location,
      recurrence: e.recurrence ?? "none",
    });
    setErr("");
    setOpen(true);
  };

  /*
   * Salva SEMPRE uma ocorrência só.
   *
   * Havia um `escopo` aqui, com "serie" levando a mudança para as irmãs. Ele
   * saiu junto com o botão "Salvar em todas": mudar a repetição inteira
   * passou a morar em Calendário > Recorrentes, com a conta em
   * `lib/serieDeEventos`. Duas telas escrevendo a mesma série por caminhos
   * diferentes é como elas começam a discordar.
   */
  const save = async (ev: React.FormEvent | null) => {
    ev?.preventDefault();
    setErr("");
    if (!form.title.trim()) return setErr("Informe o título do evento.");
    setBusy(true);

    const startAt = new Date(
      `${form.date}T${form.all_day ? "00:00" : form.time || "00:00"}:00`
    );
    const endAt =
      !form.all_day && form.end_time
        ? new Date(`${form.date}T${form.end_time}:00`)
        : null;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      start_at: startAt.toISOString(),
      end_at: endAt ? endAt.toISOString() : null,
      all_day: form.all_day,
      color: form.color,
      location: form.location.trim(),
    };

    /* Tipado porque a falha pode vir do Supabase ou de uma gravação que não
       alcançou linha nenhuma, e as duas terminam na mesma caixa de aviso. */
    let error: { message: string } | null | undefined;
    if (editing) {
      /*
       * `select("id")` para saber se gravou de verdade.
       *
       * Sem ele, um update que não atinge linha nenhuma volta 204 sem erro: o
       * modal fecha, o mês recarrega, e o evento continua com a hora antiga
       * sem nenhuma pista. Pior aqui do que em outras telas, porque em "todas"
       * o resto da série seria alterado como se a primeira tivesse ido.
       */
      const { data: salvo, error: falha } = await supabase
        .from("events")
        .update(payload)
        .eq("id", editing.id)
        .select("id");
      error = falha;
      if (!falha && !salvo?.length) {
        setBusy(false);
        return setErr(NADA_GRAVADO);
      }

    } else {
      const uid = await currentUserId(supabase);
      if (!uid) {
        setBusy(false);
        setErr(SESSION_EXPIRED);
        return;
      }
      /*
       * Evento que repete nasce com a janela já preenchida.
       *
       * A janela é o mês atual e o seguinte, e não um ano: cada ocorrência é
       * uma linha, e uma repetição semanal por doze meses são mais de cinquenta
       * linhas que ninguém vai olhar hoje. A manutenção diária empurra a janela
       * adiante, então o calendário nunca fica vazio à frente.
       *
       * O series_id sai do navegador porque as ocorrências são inseridas de uma
       * vez: sem um id decidido antes, cada linha viria com um id diferente e
       * não haveria série.
       */
      const repete = form.recurrence !== "none";
      const serie = repete ? crypto.randomUUID() : null;
      const extras = repete
        ? ocorrenciasDeEvento({
            inicio: payload.start_at,
            fim: payload.end_at,
            recorrencia: form.recurrence,
            limite: fimDaJanelaDeEventos(today),
          })
        : [];

      /*
       * As colunas de repetição só entram quando há repetição.
       *
       * Elas vêm de EVENTOS-RECORRENTES.sql. Mandá-las sempre faria o evento
       * simples falhar com "could not find the column" num banco onde a
       * migração ainda não rodou — quebrando o que já funcionava para entregar
       * o que é novo.
       */
      const colunasDeRepeticao = repete
        ? { recurrence: form.recurrence, series_id: serie }
        : {};

      ({ error } = await supabase.from("events").insert([
        { ...payload, ...colunasDeRepeticao, user_id: uid },
        ...extras.map((o) => ({
          ...payload,
          ...o,
          ...colunasDeRepeticao,
          user_id: uid,
        })),
      ]));

      if (!error && extras.length)
        notice.show(
          `${extras.length + 1} ocorrências criadas, até o fim do mês que vem.`,
          "ok"
        );
    }
    setBusy(false);
    if (error) {
      /* 42703/PGRST204: a migração de recorrência ainda não rodou. */
      if (/recurrence|series_id/.test(error.message))
        return setErr(
          "Evento recorrente precisa de supabase/EVENTOS-RECORRENTES.sql no banco. Rode o arquivo ou deixe em \"Não repete\"."
        );
      return setErr(error.message);
    }
    setOpen(false);
    setSelected(form.date);
    load();
  };

  const remove = (e: CalendarEvent) =>
    confirm.ask(
      e.series_id
        ? `Excluir só esta ocorrência de "${e.title}"? As outras repetições ficam.`
        : `Excluir "${e.title}"?`,
      async () => {
        /*
         * Ocorrência de repetição é marcada, não apagada: apagada, se fosse a
         * última da série, a manutenção das 6h a recriava no dia seguinte.
         * Sem a coluna no banco (SQL não rodado), volta ao jeito antigo.
         */
        if (e.series_id) {
          const { error: semColuna } = await supabase
            .from("events")
            .update({ cancelado: true })
            .eq("id", e.id);
          if (!semColuna) return load();
          if (!/cancelado|PGRST204|42703/.test(semColuna.message + (semColuna.code ?? "")))
            return notice.check(semColuna, "excluir o evento");
        }
        const { error } = await supabase.from("events").delete().eq("id", e.id);
        if (!notice.check(error, "excluir o evento")) load();
      }
    );

  const shift = (n: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const goToday = () => {
    const d = new Date(today + "T00:00:00");
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelected(today);
  };

  const day = index.get(selected) ?? { events: [], bills: [], tasks: [], externos: [] };

  if (loading) return <EsqueletoPagina blocos={2} />;

  return (
    <div className="space-y-5 rise">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloComNumeros titulo="Calendário">
          <Kpi
            icone={<CalendarDays size={17} />}
            valor={<Contador valor={monthStats.events} />}
            rotulo={`${monthStats.events === 1 ? "evento" : "eventos"} no mês`}
          />
          <Kpi
            icone={<Wallet size={17} />}
            valor={<Contador valor={monthStats.bills.length} />}
            rotulo={monthStats.bills.length === 1 ? "vencimento" : "vencimentos"}
          />
          <Kpi
            icone={<ListChecks size={17} />}
            valor={<Contador valor={monthStats.tasks} />}
            rotulo={monthStats.tasks === 1 ? "prazo" : "prazos"}
          />
        </TituloComNumeros>
        <div className="flex items-center gap-2">
          {/* O calendário mostra ocorrências; para ver o que SE REPETE é
              preciso sair da grade. Daí o atalho morar no cabeçalho, ao lado
              de criar — as duas são ações da agenda inteira, não do dia. */}
          <Link href="/calendario/recorrentes">
            <Button>
              <Repeat2 size={15} />
              Recorrentes
            </Button>
          </Link>
          <Button onClick={() => setIphone(true)}>
            <Link2 size={15} />
            iPhone
          </Button>
          <Button variant="primary" onClick={() => startNew(selected)}>
            <Plus size={15} />
            {/* "Novo" no celular: com os três botões, "Novo evento" quebrava
                em duas linhas. */}
            <span className="whitespace-nowrap">
              Novo<span className="hidden sm:inline"> evento</span>
            </span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_340px]">
        {/* ------------------------------ grade ------------------------------ */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => shift(-1)}
                aria-label="Mês anterior"
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--vidro-borda)] text-fg-dim transition-colors hover:bg-fg/[0.08] hover:text-fg"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                onClick={() => shift(1)}
                aria-label="Próximo mês"
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--vidro-borda)] text-fg-dim transition-colors hover:bg-fg/[0.08] hover:text-fg"
              >
                <ChevronRight size={15} />
              </button>
              <h2 className="ml-1.5 text-[22px] font-normal leading-none tracking-[-0.03em]">
                {MONTHS[cursor.m]}{" "}
                <span className="text-fg-mute">{cursor.y}</span>
              </h2>
            </div>
            <Button size="sm" onClick={goToday}>
              Hoje
            </Button>
          </div>

          {/* Os dias como blocos de vidro separados, como a agenda da
              referência: a folga entre eles é o que desenha a grade. */}
          <div className="grid grid-cols-7 gap-1.5 px-2 sm:px-3">
            {DOW.map((d, i) => (
              <div
                key={i}
                className="py-2 text-left text-[12px] font-medium text-fg-mute sm:px-2"
              >
                <span className="hidden sm:inline">{DOW_FULL[i]}</span>
                <span className="sm:hidden">{d}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 px-2 pb-3 sm:px-3">
            {grid.map((cell) => {
              const data = index.get(cell.iso);
              const isToday = cell.iso === today;
              const isSel = cell.iso === selected;
              const pendingBills = (data?.bills ?? []).filter(
                (b) => b.status === "pending"
              );
              const openTasks = (data?.tasks ?? []).filter(
                (t) => t.status !== "done"
              );
              const evs = data?.events ?? [];
              const doIphone = data?.externos ?? [];
              const total = evs.length + doIphone.length;
              /* Os daqui primeiro: são os que dá para abrir e editar. */
              const visiveisDoIphone = doIphone.slice(0, Math.max(0, 2 - evs.length));

              return (
                <button
                  key={cell.iso}
                  onClick={() => setSelected(cell.iso)}
                  onDoubleClick={() => startNew(cell.iso)}
                  className={cx(
                    "relative flex min-h-[62px] flex-col items-start gap-1 rounded-[14px] border p-1.5 text-left transition-[background-color,border-color,transform] duration-200 hover:-translate-y-px sm:min-h-[92px] sm:rounded-[18px] sm:p-2",
                    !cell.inMonth && "opacity-35",
                    isToday
                      ? "border-brand-500/60 bg-brand-500/12"
                      : "border-transparent bg-ink-800 hover:bg-fg/[0.08]",
                    isSel && "ring-2 ring-inset ring-brand-500"
                  )}
                >
                  <span
                    className={cx(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11.5px] font-medium tnum",
                      isToday
                        ? "bg-brand-500 text-on-brand"
                        : isSel
                          ? "text-brand-400"
                          : "text-fg-dim"
                    )}
                  >
                    {cell.day}
                  </span>

                  <div className="w-full space-y-0.5 overflow-hidden">
                    {evs.slice(0, 2).map((e) => (
                      <div
                        key={e.id}
                        className="flex w-fit items-center gap-1 truncate rounded-full bg-[var(--vidro)] p-1 text-[11px] font-medium text-fg-dim sm:w-auto sm:px-1.5 sm:py-0.5"
                      >
                        <span
                          className={cx(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            COR_DO_EVENTO
                          )}
                        />
                        {/* No celular a célula tem ~45px: o nome virava uma letra
                            ("M"). Lá fica só a bolinha; o nome está no painel do dia. */}
                        <span className="hidden truncate sm:inline">{e.title}</span>
                      </div>
                    ))}
                    {visiveisDoIphone.map((e) => (
                      <div
                        key={e.id}
                        className="flex w-fit items-center gap-1 truncate rounded-full border border-line-soft p-1 text-[11px] font-medium text-fg-mute sm:w-auto sm:px-1.5 sm:py-0.5"
                      >
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-brand-400" />
                        <span className="hidden truncate sm:inline">{e.titulo}</span>
                      </div>
                    ))}
                    {total > 2 && (
                      <p className="px-1 text-[11px] text-fg-mute">
                        +{total - 2} evento{total - 2 > 1 ? "s" : ""}
                      </p>
                    )}
                  </div>

                  {(pendingBills.length > 0 || openTasks.length > 0) && (
                    <div className="mt-auto flex items-center gap-1.5 pt-0.5">
                      {pendingBills.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-warn">
                          <Wallet size={10} />
                          {pendingBills.length}
                        </span>
                      )}
                      {openTasks.length > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-brand-400">
                          <ListChecks size={10} />
                          {openTasks.length}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-line-soft px-4 py-3 text-[11.5px] text-fg-mute">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-brand-500" /> evento
            </span>
            {externos.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full border border-brand-400" /> do iPhone
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <Wallet size={12} className="text-warn" /> conta a vencer
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ListChecks size={12} className="text-brand-400" /> prazo de demanda
            </span>
            <span className="ml-auto hidden sm:inline">
              duplo clique num dia cria evento
            </span>
          </div>
          {resumoExternos.some((r) => r.total === 0) && (
            <p className="border-t border-line-soft px-4 py-2.5 text-[12px] text-warn">
              O iCloud mandou{" "}
              {resumoExternos
                .filter((r) => r.total === 0)
                .map((r) => `"${r.nome}"`)
                .join(", ")}{" "}
              sem nenhum evento. Confira se é o calendário onde ficam os seus eventos; se acabou de ligar o
              Calendário Público, espere alguns minutos.
            </p>
          )}
          {errosExternos.length > 0 && (
            <p className="border-t border-line-soft px-4 py-2.5 text-[12px] text-warn">
              Não carregou do iPhone:{" "}
              {errosExternos.map((e) => `${e.nome} (${e.erro})`).join(", ")}.{" "}
              <button
                type="button"
                onClick={() => setIphone(true)}
                className="font-semibold underline underline-offset-2"
              >
                ver o link
              </button>
            </p>
          )}
        </Card>

        {/* ------------------------------ painel do dia ------------------------------ */}
        <Card className="flex flex-col">
          <CabecaDeCartao
            icone={<CalendarDays size={16} />}
            titulo={new Date(selected + "T12:00:00").toLocaleDateString("pt-BR", {
              day: "numeric",
              month: "long",
            })}
            sub={
              (selected === today ? "Hoje · " : "") +
              new Date(selected + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long" })
            }
          >
            <Button size="sm" variant="subtle" onClick={() => startNew(selected)}>
              <Plus size={13} />
              Evento
            </Button>
          </CabecaDeCartao>

          <div className="flex-1 space-y-5 px-5 pb-5 pt-4">
            {/* eventos */}
            <section>
              <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-fg-dim">
                <CalendarDays size={13} className="text-fg-mute" />
                Eventos
              </p>
              {day.events.length === 0 && day.externos.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line py-5 text-center text-[12px] text-fg-mute">
                  Nenhum evento
                </p>
              ) : (
                <div className="space-y-2">
                  {day.events.map((e) => (
                    <div
                      key={e.id}
                      className="group rounded-2xl bg-ink-800 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2">
                          <span
                            className={cx(
                              "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                              COR_DO_EVENTO
                            )}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[13.5px] font-semibold">
                              {e.title}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-fg-mute tnum">
                              {e.all_day ? (
                                "Dia inteiro"
                              ) : (
                                <span className="inline-flex items-center gap-1">
                                  <Clock size={11} />
                                  {localTime(e.start_at)}
                                  {e.end_at &&
                                    ` – ${localTime(e.end_at)}`}
                                </span>
                              )}
                              {e.location && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin size={11} />
                                  {e.location}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="-mr-1 shrink-0 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                          <MenuSuspenso
                            rotulo={`Ações de ${e.title}`}
                            itens={[
                              { rotulo: "Editar", icone: <Pencil size={14} />, aoEscolher: () => startEdit(e) },
                              {
                                rotulo: "Excluir",
                                icone: <Trash2 size={14} />,
                                aoEscolher: () => remove(e),
                                perigo: true,
                              },
                            ]}
                          />
                        </div>
                      </div>
                      {e.description && (
                        <p className="mt-2 whitespace-pre-wrap text-[12px] leading-relaxed text-fg-mute">
                          {e.description}
                        </p>
                      )}
                    </div>
                  ))}
                  {day.externos.map((e) => (
                    <div
                      key={e.id}
                      className="rounded-2xl border border-dashed border-line p-3"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-brand-400" />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-semibold">{e.titulo}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-fg-mute tnum">
                            {e.diaInteiro ? (
                              "Dia inteiro"
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={11} />
                                {localTime(e.inicio)}
                                {e.fim && ` – ${localTime(e.fim)}`}
                              </span>
                            )}
                            {e.local && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={11} />
                                {e.local}
                              </span>
                            )}
                            <span>· {e.calendario}</span>
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* contas */}
            {day.bills.length > 0 && (
              <section>
                <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-fg-dim">
                <Wallet size={13} className="text-fg-mute" />
                Vencimentos
              </p>
                <div className="space-y-1.5">
                  {day.bills.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-ink-800 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p
                          className={cx(
                            "truncate text-[13px] font-semibold",
                            b.status === "paid" && "text-fg-mute line-through"
                          )}
                        >
                          {b.description}
                        </p>
                        <p className="text-[11.5px] text-fg-mute">{b.category}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="text-[13px] font-semibold tnum">
                          {brl(Number(b.amount))}
                        </p>
                        <Badge tone={b.status === "paid" ? "pos" : "warn"} ponto>
                          {b.status === "paid" ? "paga" : "aberta"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* demandas */}
            {day.tasks.length > 0 && (
              <section>
                <p className="mb-2 flex items-center gap-1.5 text-[12.5px] font-semibold text-fg-dim">
                <ListChecks size={13} className="text-fg-mute" />
                Prazos de demanda
              </p>
                <div className="space-y-1.5">
                  {day.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-ink-800 px-3 py-2.5"
                    >
                      <p
                        className={cx(
                          "min-w-0 truncate text-[13px] font-semibold",
                          t.status === "done" && "text-fg-mute line-through"
                        )}
                      >
                        {t.title}
                      </p>
                      {/* Concluída é estado (com bolinha); a prioridade usa a
                          mesma escala de cor do cartão de demanda. */}
                      {t.status === "done" ? (
                        <Badge tone="pos" ponto>concluída</Badge>
                      ) : (
                        <Badge tone={tomDaPrioridade(t)}>{PRIORITY_LABEL[t.priority]}</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {day.events.length === 0 &&
              day.externos.length === 0 &&
              day.bills.length === 0 &&
              day.tasks.length === 0 && (
                <Empty
                  icon={<CalendarDays size={18} />}
                  title="Dia livre"
                  sub="Nenhum evento, vencimento ou prazo nesta data."
                />
              )}
          </div>
        </Card>
      </div>

      {/* ------------------------------ modal ------------------------------ */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Editar evento" : "Novo evento"}
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            {/*
              Um botão só, e ele salva SEMPRE uma ocorrência.
              
              Eram dois — "só esta" e "em todas" —, e o "em todas" saiu daqui:
              mudar a repetição inteira passou a morar em Calendário >
              Recorrentes, onde a unidade da tela já é a série. Com as duas
              saídas no mesmo rodapé, a diferença entre elas dependia de ler o
              aviso acima, e o botão mais à mão era justamente o que alterava
              nove linhas de uma vez.
            */}
            <Button variant="primary" onClick={() => save(null)} disabled={busy}>
              {busy ? "Salvando..." : "Salvar"}
            </Button>
          </>
        }
      >
        <form onSubmit={save} className="space-y-4">
          <Field label="Título">
            <Input
              autoFocus
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Reunião de alinhamento"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Data" className="sm:col-span-1">
              <SeletorDeData
                value={form.date}
                onChange={(date) => setForm({ ...form, date })}
              />
            </Field>
            <Field label="Início">
              <Input
                type="time"
                disabled={form.all_day}
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </Field>
            <Field label="Fim">
              <Input
                type="time"
                disabled={form.all_day}
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
              />
            </Field>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-[14px] bg-ink-800 px-3.5 py-3">
            <input
              type="checkbox"
              checked={form.all_day}
              onChange={(e) => setForm({ ...form, all_day: e.target.checked })}
              className="h-4 w-4 accent-brand-500"
            />
            <span className="text-sm text-fg-dim">Dia inteiro</span>
          </label>

          {/*
            Repetição só na criação.
            
            Editar mexe numa ocorrência, não na regra: oferecer "toda semana"
            aqui sugeriria que a mudança vale para as outras, e não vale. Para
            trocar a regra, exclua a repetição e crie de novo.
          */}
          {!editing ? (
            <Field
              label="Repete"
              hint={
                form.recurrence === "none"
                  ? undefined
                  : form.recurrence === "yearly"
                    ? "Cada ano entra no calendário sozinho quando faltar até dois meses."
                    : "Preenche o mês atual e o próximo. A cada dia a janela avança sozinha."
              }
            >
              <Select
                value={form.recurrence}
                onChange={(e) =>
                  setForm({
                    ...form,
                    recurrence: e.target.value as EventRecurrence,
                  })
                }
              >
                {(
                  Object.keys(EVENT_RECURRENCE_LABEL) as EventRecurrence[]
                ).map((r) => (
                  <option key={r} value={r}>
                    {EVENT_RECURRENCE_LABEL[r]}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            editing.series_id && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] bg-ink-800 px-3.5 py-3">
                <span className="text-[12px] text-fg-dim">
                  Ocorrência de uma repetição{" "}
                  <span className="font-semibold text-fg">
                    {EVENT_RECURRENCE_LABEL[editing.recurrence] ?? ""}
                  </span>
                  . O que você mudar aqui vale <b className="text-fg">só para
                  este dia</b>.
                </span>
                {/* Mudar ou encerrar a repetição inteira mora numa tela só, e
                    não é esta: aqui a unidade é a ocorrência. */}
                <Link
                  href="/calendario/recorrentes"
                  className="text-[11.5px] font-semibold text-brand-400 underline decoration-brand-400/30 underline-offset-2 transition-colors hover:decoration-brand-400"
                >
                  mudar a repetição
                </Link>
              </div>
            )
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Local">
              <Input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Sala 2, Google Meet..."
              />
            </Field>
          </div>

          <Field label="Descrição">
            <Textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Pauta, links, participantes..."
            />
          </Field>

          {err && (
            <p className="rounded-xl border border-neg/30 bg-neg/10 p-3 text-xs text-neg">
              {err}
            </p>
          )}
        </form>
      </Modal>

      <ConectarIphone
        open={iphone}
        onClose={() => setIphone(false)}
        aoMudar={() => setVersaoExternos((v) => v + 1)}
        resumo={resumoExternos}
      />
      {confirm.node}
      {notice.node}
    </div>
  );
}
