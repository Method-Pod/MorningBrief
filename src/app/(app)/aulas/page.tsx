"use client";

import * as React from "react";
import { CabecalhoCrescimento } from "@/components/AbasCrescimento";
import { FaixaResumo } from "@/components/FaixaResumo";
import { TituloDeSecao } from "@/components/CabecaDeCartao";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FolderOpen,
  GraduationCap,
  Layers,
  ListVideo,
  Loader2,
  Minus,
  Pencil,
  Plus,
  RotateCw,
  Send,
  Tag,
  Target,
  Trash2,
  Tv,
  Youtube,
} from "@/components/icones";
import { montarListaDeAulas, type ItemDaLista } from "@/lib/pastasDeAulas";
import { createClient } from "@/lib/supabase/client";
import { currentUserId, SESSION_EXPIRED } from "@/lib/session";
import {
  FONTE_AULA_LABEL,
  type Channel,
  type PastaDePlaylist,
  type Course,
  type FonteAula,
  type Lesson,
  type Subject,
} from "@/lib/types";
import { dataCurta, localDay, semanaDe, todayISO } from "@/lib/format";
import { DIAS_RETENCAO_AULAS } from "@/lib/limpeza";
import {
  dadosDoLink,
  duracaoDaAula,
  duracaoExata,
  fonteDoLink,
  idDaPlaylist,
  idDoVideo,
  normalizarUrl,
  pctAssistido,
  segundosDoTexto,
  textoDaDuracao,
  type AulaDaPlaylist,
} from "@/lib/aulas";
import { temCache, useEstadoCacheado } from "@/lib/cachePagina";
import { NADA_GRAVADO, nenhumaLinha, recadoDeErro } from "@/lib/erros";
import { Carrossel } from "@/components/Carrossel";
import { useBordasRolagem } from "@/components/bordasRolagem";
import { cortar, pedir } from "@/lib/teto";
import { MostrarMais } from "@/components/MostrarMais";
import {
  CampoAssunto,
  Etiqueta,
  GerenciarAssuntos,
} from "@/components/Assuntos";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  Segmented,
  cx,
  useConfirm,
  useNotice,
  EsqueletoLista,
} from "@/components/ui";

/** "Todas" é filtro de tela; as outras duas são o estado da aula. */
type Aba = "fila" | "feitas" | "todas";

const ABAS: { valor: Aba; rotulo: string }[] = [
  { valor: "fila", rotulo: "Para assistir" },
  { valor: "feitas", rotulo: "Assistidas" },
  { valor: "todas", rotulo: "Todas" },
];

const SEM_ASSUNTO = "::sem-assunto::";

const ICONE: Record<FonteAula, typeof Youtube> = {
  youtube: Youtube,
  telegram: Send,
  outro: ExternalLink,
};

/**
 * A miniatura da aula, ou um lugar onde ela deveria estar.
 *
 * O espaço é sempre reservado, com o ícone da fonte quando não há imagem. Sem
 * isto, aula sem miniatura — toda do Telegram, e as adicionadas à mão — virava
 * uma linha vazia com o título encostado na borda e nada ancorando o olho.
 *
 * 16:9 porque é a proporção de vídeo: um quadrado cortaria a imagem do YouTube.
 */
function MiniaturaAula({
  url,
  fonte,
  feita,
  className,
}: {
  url: string | null;
  fonte: FonteAula;
  feita: boolean;
  /* O tamanho e a posição vêm de fora: no telefone a capa é a faixa de cima
     do cartão, no desktop é a miniatura ao lado do texto. */
  className?: string;
}) {
  const Icone = ICONE[fonte];
  return (
    <span
      className={cx(
        "relative block shrink-0 overflow-hidden bg-ink-800",
        /* Aula vista fica apagada, como o título riscado: a linha inteira
           precisa dizer "já foi", não só o texto. */
        feita && "opacity-55",
        className
      )}
    >
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="grid h-full w-full place-items-center text-brand-400/45">
          <Icone size={22} />
        </span>
      )}
    </span>
  );
}

const aulaVazia = () => ({
  url: "",
  title: "",
  canal: "",
  subject_id: "",
  duracao: "",
  thumb_url: "",
});

/**
 * Recado de erro do canal.
 *
 * Dois casos merecem texto próprio: a tabela que ainda não existe (é um
 * arquivo para rodar, não um defeito) e o canal repetido, que o índice único
 * recusa e que sem tradução chegaria como "duplicate key value".
 */
const recadoDoCanal = (e: { code?: string; message: string }) => {
  if (
    e.code === "PGRST205" ||
    /find the table|does not exist/i.test(e.message)
  )
    return "Os canais precisam de supabase/CANAIS.sql no banco. Rode o arquivo e recarregue.";
  if (e.code === "23505" || /duplicate|unique/i.test(e.message))
    return "Esse canal já está salvo.";
  return recadoDeErro(e)?.texto ?? e.message;
};

const canalVazio = () => ({
  url: "",
  name: "",
  avatar_url: "",
  subject_id: "",
  notes: "",
});

const cursoVazio = () => ({
  title: "",
  plataforma: "",
  url: "",
  subject_id: "",
  total_aulas: "",
  aulas_feitas: "",
});

export default function AulasPage() {
  /* Esmaecido nas pontas da lista que rola, para o corte não mentir fim. */
  const bordas = useBordasRolagem<HTMLUListElement>();

  const supabase = React.useMemo(() => createClient(), []);
  const [rows, setRows] = useEstadoCacheado<Lesson[]>("lessons", []);
  const [cursos, setCursos] = useEstadoCacheado<Course[]>("courses", []);
  /* Playlists importadas, cada uma uma pasta na lista. Ver
     PASTAS-DE-PLAYLIST.sql e lib/pastasDeAulas. */
  const [pastas, setPastas] = useEstadoCacheado<PastaDePlaylist[]>("playlists", []);
  /* Quais pastas estão abertas. Começam fechadas: a pasta existe para a
     lista ficar curta, e abrir todas de início desfaria isso. */
  const [abertas, setAbertas] = React.useState<Set<string>>(() => new Set());
  const [assuntos, setAssuntos] = useEstadoCacheado<Subject[]>("subjects", []);
  const [loading, setLoading] = React.useState(
    () => !temCache("lessons", "courses", "subjects")
  );
  /* O que impediu a leitura, já traduzido, e se recarregar resolve. */
  const [falta, setFalta] = React.useState<{
    texto: string;
    recarregar?: boolean;
  } | null>(null);
  /* Teto de linhas; ver lib/teto. */
  const [paginas, setPaginas] = useEstadoCacheado<number>("lessons:paginas", 1);
  const [temMais, setTemMais] = React.useState(false);
  const [buscandoMais, setBuscandoMais] = React.useState(false);
  const [aba, setAba] = React.useState<Aba>("fila");
  const [filtro, setFiltro] = React.useState<"all" | string>("all");
  const [marcando, setMarcando] = React.useState<string | null>(null);
  const [minutoEmEdicao, setMinutoEmEdicao] = React.useState<
    Record<string, string>
  >({});

  /* modais */
  const [addAula, setAddAula] = React.useState(false);
  const [form, setForm] = React.useState(aulaVazia());
  /* A aula aberta para edição; nulo é cadastro novo. O modal é o mesmo. */
  const [editandoAula, setEditandoAula] = React.useState<Lesson | null>(null);
  const [buscando, setBuscando] = React.useState(false);
  const [salvando, setSalvando] = React.useState(false);
  const [erro, setErro] = React.useState("");

  const [addCurso, setAddCurso] = React.useState(false);
  const [editando, setEditando] = React.useState<Course | null>(null);
  const [formCurso, setFormCurso] = React.useState(cursoVazio());
  const [erroCurso, setErroCurso] = React.useState("");

  /* canais para estudar */
  const [canais, setCanais] = useEstadoCacheado<Channel[]>("channels", []);
  /* Verdadeiro quando a tabela ainda não existe no banco: a seção some e o
     recado aparece só quando se tenta usar, em vez de virar um erro na
     entrada da página. */
  const [semTabelaCanais, setSemTabelaCanais] = React.useState(false);
  const [addCanal, setAddCanal] = React.useState(false);
  const [editandoCanal, setEditandoCanal] = React.useState<Channel | null>(null);
  const [formCanal, setFormCanal] = React.useState(canalVazio());
  const [buscandoCanal, setBuscandoCanal] = React.useState(false);
  const [salvandoCanal, setSalvandoCanal] = React.useState(false);
  const [erroCanal, setErroCanal] = React.useState("");

  const [gerindo, setGerindo] = React.useState(false);

  /* meta semanal */
  const [meta, setMeta] = useEstadoCacheado<number | null>("meta_aulas", null);
  const [metaEmEdicao, setMetaEmEdicao] = React.useState("");
  const [editandoMeta, setEditandoMeta] = React.useState(false);

  /* importar playlist */
  const [importando, setImportando] = React.useState(false);
  const [linkPlaylist, setLinkPlaylist] = React.useState("");
  const [achados, setAchados] = React.useState<AulaDaPlaylist[] | null>(null);
  /* O nome e a capa da playlist, que viram o nome e a capa da pasta. */
  const [infoPlaylist, setInfoPlaylist] = React.useState<{
    title: string | null;
    canal: string | null;
    thumb_url: string | null;
  } | null>(null);
  const [assuntoImport, setAssuntoImport] = React.useState("");
  const [buscandoPlaylist, setBuscandoPlaylist] = React.useState(false);
  const [erroImport, setErroImport] = React.useState("");

  const confirm = useConfirm();
  const notice = useNotice();

  const load = React.useCallback(async () => {
    const [l, c, a, m, ca, pl] = await Promise.all([
      supabase
        .from("lessons")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(pedir(paginas)),
      supabase.from("courses").select("*").order("created_at", { ascending: false }),
      supabase.from("subjects").select("*").order("name"),
      /* A meta tolera falha: sem AULAS-EXTRAS.sql a tira não aparece e o resto
         da aba continua funcionando. */
      supabase.from("lesson_goals").select("per_week").maybeSingle(),
      /* Canais também toleram: sem CANAIS.sql a seção não aparece, e o resto
         da aba não sabe que ela existe. */
      supabase.from("channels").select("*").order("name"),
      /* Pastas também toleram: sem PASTAS-DE-PLAYLIST.sql não há pasta, e as
         aulas aparecem soltas como sempre apareceram. */
      supabase.from("playlists").select("*").order("created_at", { ascending: false }),
    ]);

    /* Tabela que falta é recado que fica na tela, não aviso que passa. */
    const problema = l.error ?? c.error ?? a.error;
    if (problema) {
      setFalta(
        /lessons/.test(problema.message)
          ? {
              texto:
                "As aulas precisam de supabase/AULAS.sql no banco. Rode o arquivo e recarregue.",
            }
          : /courses|subjects/.test(problema.message)
            ? {
                texto:
                  "Cursos e etiquetas precisam de supabase/CURSOS-E-ASSUNTOS.sql no banco. Rode o arquivo e recarregue.",
              }
            : (recadoDeErro(problema) ?? { texto: problema.message })
      );
      setLoading(false);
      setBuscandoMais(false);
      return;
    }
    setFalta(null);
    const { lista: aulas, temMais: ha } = cortar(l.data as Lesson[], paginas);
    setRows(aulas);
    setTemMais(ha);
    setCursos((c.data as Course[]) ?? []);
    setAssuntos((a.data as Subject[]) ?? []);
    setMeta((m.data as { per_week: number } | null)?.per_week ?? null);
    /* PGRST205 é tabela inexistente. Qualquer outra falha aqui também deixa a
       lista vazia, e o recado do modal explica o que rodar. */
    setSemTabelaCanais(!!ca.error);
    setCanais((ca.data as Channel[]) ?? []);
    setPastas(pl.error ? [] : ((pl.data as PastaDePlaylist[]) ?? []));
    setLoading(false);
    setBuscandoMais(false);
  }, [supabase, setRows, setCursos, setAssuntos, setMeta, setCanais, setPastas, paginas]);

  React.useEffect(() => {
    load();
  }, [load]);

  const patch = React.useCallback(
    (id: string, mudanca: Partial<Lesson>) =>
      setRows((v) => v.map((l) => (l.id === id ? { ...l, ...mudanca } : l))),
    [setRows]
  );

  /** Nome da etiqueta por id, para a tela não procurar em lista a cada linha. */
  const nomeDoAssunto = React.useMemo(() => {
    const m = new Map<string, string>();
    assuntos.forEach((a) => m.set(a.id, a.name));
    return m;
  }, [assuntos]);

  /* ------------------------------ aulas ------------------------------ */

  /**
   * Ao colar o link, tenta preencher sozinho.
   *
   * Só o YouTube responde: ele tem oEmbed público, sem chave, e o navegador
   * chama direto. Telegram não tem equivalente — canal privado não expõe
   * metadado — então lá o título fica para você digitar.
   */
  /*
   * `ultimoLink` guarda qual link está valendo.
   *
   * O oEmbed é rede: colar um link, ver o erro e colar o certo dispara duas
   * consultas, e a primeira pode voltar depois da segunda — preenchendo o
   * formulário com o título do vídeo errado. Pior ainda depois de fechar o
   * modal: a resposta atrasada caía num formulário já limpo. Comparar com o
   * link atual descarta o que chegou fora de hora.
   */
  const ultimoLink = React.useRef("");

  const lerLink = async (url: string) => {
    const limpo = normalizarUrl(url);
    if (!limpo) return;
    /* Na edição, o campo de link já chega preenchido e perde o foco ao
       primeiro clique: sem isto, abrir para corrigir o nome consultaria o
       YouTube de novo e trocaria a capa. Só busca se o link mudou. */
    if (editandoAula && limpo === normalizarUrl(editandoAula.url ?? "")) return;
    ultimoLink.current = limpo;
    setBuscando(true);

    /*
     * As duas leituras ao mesmo tempo, porque saem de lugares diferentes.
     *
     * Título, canal e capa vêm do oEmbed, que o navegador chama direto. A
     * duração não está lá — ela sai da rota própria, que lê a página do vídeo
     * (ou a Data API, se houver chave). Em série, o formulário esperaria a soma
     * das duas; em paralelo, espera a mais lenta.
     */
    const [d, dur] = await Promise.all([
      dadosDoLink(limpo),
      duracaoDoLink(limpo),
    ]);
    if (ultimoLink.current !== limpo) return;
    setBuscando(false);
    setForm((f) => ({
      ...f,
      /* Não sobrescreve o que você já digitou: se o título está preenchido, foi
         escolha sua, e a API não tem por que vencer. */
      title: f.title.trim() || d.title || "",
      canal: f.canal.trim() || d.canal || "",
      thumb_url: d.thumb_url ?? f.thumb_url,
      duracao: f.duracao.trim() || textoDaDuracao(dur),
    }));
  };

  /**
   * A duração pela rota do servidor.
   *
   * Silenciosa de propósito: quando não vem — vídeo privado, link de Telegram,
   * formato da página mudado — o campo fica vazio e é digitado, como antes.
   * Recusar o cadastro porque a duração não foi encontrada transformaria uma
   * comodidade em obstáculo.
   */
  const duracaoDoLink = async (url: string): Promise<number | null> => {
    if (!idDoVideo(url)) return null;
    try {
      const r = await fetch(`/api/duracao?url=${encodeURIComponent(url)}`);
      if (!r.ok) return null;
      const d = await r.json();
      return typeof d?.segundos === "number" ? d.segundos : null;
    } catch {
      return null;
    }
  };

  /** Abre a aula no mesmo formulário do cadastro, com o que ela já tem. */
  const editarAula = (l: Lesson) => {
    setEditandoAula(l);
    setForm({
      url: l.url ?? "",
      title: l.title,
      canal: l.canal ?? "",
      subject_id: l.subject_id ?? "",
      duracao: textoDaDuracao(duracaoDaAula(l)),
      thumb_url: l.thumb_url ?? "",
    });
    setErro("");
    setAddAula(true);
  };

  const fecharAula = () => {
    setAddAula(false);
    setEditandoAula(null);
    setForm(aulaVazia());
    setErro("");
    /* Invalida a consulta em voo: sem isso, o oEmbed que ainda estava vindo
       preencheria o formulário limpo do próximo cadastro. */
    ultimoLink.current = "";
    setBuscando(false);
  };

  const salvarAula = async () => {
    const title = form.title.trim();
    if (!title) return setErro("Dê um nome à aula.");

    const cru = form.duracao.trim();
    const duracao_seg = cru ? segundosDoTexto(cru) : null;
    if (cru && !duracao_seg)
      return setErro(
        "Não entendi a duração. Escreva como 1:23:45, 1h23m45s ou 83min."
      );

    setErro("");
    setSalvando(true);
    const uid = await currentUserId(supabase);
    if (!uid) {
      setSalvando(false);
      return notice.show(SESSION_EXPIRED);
    }

    const ou = (v: string) => v.trim() || null;
    const campos = {
      title,
      url: form.url.trim() ? normalizarUrl(form.url) : null,
      fonte: form.url.trim() ? fonteDoLink(form.url) : "outro",
      canal: ou(form.canal),
      thumb_url: ou(form.thumb_url),
      subject_id: form.subject_id || null,
      duracao_seg,
    } as const;
    /* Editar mexe só no que o formulário mostra: assistida, minuto e pasta
       ficam como estão. */
    const { data, error } = editandoAula
      ? await supabase
          .from("lessons")
          .update(campos)
          .eq("id", editandoAula.id)
          .select("*")
          .maybeSingle()
      : await supabase
          .from("lessons")
          .insert({ ...campos, user_id: uid, feita: false })
          .select("*")
          .single();
    setSalvando(false);

    if (error) {
      if (/subject_id/.test(error.message))
        return setErro(
          "Etiquetas precisam de supabase/CURSOS-E-ASSUNTOS.sql no banco. Rode o arquivo."
        );
      /* PGRST204 nesta coluna é a migração da duração exata ainda pendente —
         um arquivo para rodar, não um defeito. */
      if (/duracao_seg/.test(error.message))
        return setErro(
          "A duração em segundos precisa de supabase/DURACAO-EXATA.sql no banco. Rode o arquivo e recarregue."
        );
      return setErro(error.message);
    }
    if (editandoAula) {
      /* Zero linhas sem erro: a aula saiu do banco enquanto o modal estava
         aberto. Dizer, em vez de fechar como se tivesse gravado. */
      if (!data) return setErro(NADA_GRAVADO);
      patch(editandoAula.id, data as Lesson);
    } else {
      if (data) setRows((v) => [data as Lesson, ...v]);
      setAba("fila");
    }
    fecharAula();
  };

  /** Marca ou desmarca. Desmarcar limpa a data, senão a limpeza contaria dela. */
  const alternar = async (l: Lesson) => {
    const feita = !l.feita;
    const mudanca = { feita, feita_em: feita ? new Date().toISOString() : null };
    setMarcando(l.id);
    /* Otimista: marcar aula é o gesto do dia, e esperar a ida de rede a cada
       clique tornaria a lista mais lenta que o hábito que ela acompanha. */
    patch(l.id, mudanca);
    const { data: gravadas, error } = await supabase.from("lessons").update(mudanca).eq("id", l.id).select("id");
    setMarcando(null);
    if (notice.check(error ?? nenhumaLinha(gravadas), "marcar a aula")) load();
  };

  const gravarMinuto = async (l: Lesson) => {
    const cru = (minutoEmEdicao[l.id] ?? "").trim();
    const n = Number(cru);
    if (!cru || !Number.isFinite(n) || n < 0) return;
    /* O marcador é em minutos e a duração em segundos: o teto é a duração
       arredondada para cima, senão o último minuto de uma aula de 3m34s
       (o minuto 4) seria recusado. */
    const total = duracaoDaAula(l);
    const teto = total ? Math.ceil(total / 60) : null;
    if (teto && n > teto)
      return notice.show(`A aula tem ${duracaoExata(total)}.`, "info");

    const { data: gravadas, error } = await supabase
      .from("lessons")
      .update({ em_minuto: Math.round(n) })
      .eq("id", l.id)
      .select("id");
    setMinutoEmEdicao((r) => ({ ...r, [l.id]: "" }));
    if (!notice.check(error ?? nenhumaLinha(gravadas), "gravar o minuto"))
      patch(l.id, { em_minuto: Math.round(n) });
  };

  /**
   * Tirar a pasta tira as aulas dela (cascade no banco).
   *
   * Deixá-las soltas faria a playlist reaparecer espalhada na lista, que é
   * justamente o que a pasta veio resolver. A confirmação diz quantas vão.
   */
  const removerPasta = (p: PastaDePlaylist, n: number) =>
    confirm.ask(
      `Remover a playlist "${p.title}" e as ${n} aula${n === 1 ? "" : "s"} dela?`,
      async () => {
        const { data: saiu, error } = await supabase
          .from("playlists")
          .delete()
          .eq("id", p.id)
          .select("id");
        if (notice.check(error, "remover a playlist")) return;
        if (!saiu?.length) return notice.show(NADA_GRAVADO);
        setPastas((v) => v.filter((x) => x.id !== p.id));
        setRows((v) => v.filter((l) => l.playlist_id !== p.id));
      },
      { titulo: "Remover playlist", rotulo: "Remover" }
    );

  const alternarPasta = (id: string) =>
    setAbertas((v) => {
      const n = new Set(v);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const removerAula = (l: Lesson) =>
    confirm.ask(
      `Remover "${l.title}"?`,
      async () => {
        const { error } = await supabase.from("lessons").delete().eq("id", l.id);
        if (notice.check(error, "remover a aula")) return;
        setRows((v) => v.filter((x) => x.id !== l.id));
      },
      { titulo: "Remover aula", rotulo: "Remover" }
    );

  /* ------------------------------ canais ------------------------------ */

  const abrirCanal = (c?: Channel) => {
    setEditandoCanal(c ?? null);
    setFormCanal(
      c
        ? {
            url: c.url,
            name: c.name,
            avatar_url: c.avatar_url ?? "",
            subject_id: c.subject_id ?? "",
            notes: c.notes ?? "",
          }
        : canalVazio()
    );
    setErroCanal("");
    setAddCanal(true);
  };

  const fecharCanal = () => {
    setAddCanal(false);
    setEditandoCanal(null);
    setFormCanal(canalVazio());
    setErroCanal("");
    ultimoCanal.current = "";
    setBuscandoCanal(false);
  };

  /*
   * Nome e foto pelo link, como na aula.
   *
   * Aceita o endereço do canal ou o link de um vídeo dele — guardar um canal
   * normalmente acontece estando num vídeo, e obrigar a voltar ao canal para
   * copiar o endereço "certo" seria trabalho que o servidor faz sozinho.
   */
  const ultimoCanal = React.useRef("");

  const lerLinkCanal = async (url: string) => {
    const limpo = normalizarUrl(url);
    if (!limpo) return;
    ultimoCanal.current = limpo;
    setBuscandoCanal(true);
    try {
      const r = await fetch(`/api/canal?url=${encodeURIComponent(limpo)}`);
      const d = await r.json();
      /* Resposta atrasada de um link já trocado não escreve na tela. */
      if (ultimoCanal.current !== limpo) return;
      setBuscandoCanal(false);
      if (d?.erro) return setErroCanal(d.recado ?? "Não reconheci esse link.");
      setErroCanal("");
      setFormCanal((f) => ({
        ...f,
        /* O endereço colado é trocado pelo canônico: o mesmo canal colado como
           /@nome e como /channel/UC... viraria duas linhas. */
        url: typeof d?.url === "string" ? d.url : f.url,
        name: f.name.trim() || d?.nome || "",
        avatar_url: d?.avatar_url ?? f.avatar_url,
      }));
    } catch {
      if (ultimoCanal.current === limpo) {
        setBuscandoCanal(false);
        setErroCanal("Não consegui ler o canal agora. Preencha o nome à mão.");
      }
    }
  };

  const salvarCanal = async () => {
    const name = formCanal.name.trim();
    const url = normalizarUrl(formCanal.url);
    if (!name) return setErroCanal("Dê um nome ao canal.");
    if (!url) return setErroCanal("Cole o endereço do canal.");

    setSalvandoCanal(true);
    setErroCanal("");
    const dados = {
      name,
      url,
      avatar_url: formCanal.avatar_url.trim() || null,
      subject_id: formCanal.subject_id || null,
      notes: formCanal.notes.trim() || null,
    };

    if (editandoCanal) {
      const { data, error } = await supabase
        .from("channels")
        .update(dados)
        .eq("id", editandoCanal.id)
        .select("*")
        .maybeSingle();
      setSalvandoCanal(false);
      if (error) return setErroCanal(recadoDoCanal(error));
      /* Linha nenhuma de volta é o 204 silencioso: nada gravou. */
      if (!data) return setErroCanal(NADA_GRAVADO);
      setCanais((v) =>
        v
          .map((c) => (c.id === editandoCanal.id ? (data as Channel) : c))
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      );
      return fecharCanal();
    }

    const uid = await currentUserId(supabase);
    if (!uid) {
      setSalvandoCanal(false);
      return setErroCanal(SESSION_EXPIRED);
    }
    const { data, error } = await supabase
      .from("channels")
      .insert({ ...dados, user_id: uid })
      .select("*")
      .maybeSingle();
    setSalvandoCanal(false);
    if (error) return setErroCanal(recadoDoCanal(error));
    if (data)
      setCanais((v) =>
        [...v, data as Channel].sort((a, b) =>
          a.name.localeCompare(b.name, "pt-BR")
        )
      );
    fecharCanal();
  };

  const removerCanal = (c: Channel) =>
    confirm.ask(
      `Remover "${c.name}" dos canais? As aulas que você já cadastrou dele continuam na lista.`,
      async () => {
        const { data: saiu, error } = await supabase
          .from("channels")
          .delete()
          .eq("id", c.id)
          .select("id");
        if (notice.check(error, "remover o canal")) return;
        if (!saiu?.length) return notice.show(NADA_GRAVADO);
        setCanais((v) => v.filter((x) => x.id !== c.id));
      },
      { titulo: "Remover canal", rotulo: "Remover" }
    );

  /**
   * Abre o cadastro de aula já com o canal preenchido.
   *
   * É o motivo de o canal estar salvo: chegou a hora de estudar, o nome do
   * canal não precisa ser digitado de novo.
   */
  const aulaDoCanal = (c: Channel) => {
    setForm({ ...aulaVazia(), canal: c.name, subject_id: c.subject_id ?? "" });
    setErro("");
    setAddAula(true);
  };

  /* ------------------------------ cursos ------------------------------ */

  const abrirCurso = (c?: Course) => {
    setEditando(c ?? null);
    setFormCurso(
      c
        ? {
            title: c.title,
            plataforma: c.plataforma ?? "",
            url: c.url ?? "",
            subject_id: c.subject_id ?? "",
            total_aulas: String(c.total_aulas),
            aulas_feitas: String(c.aulas_feitas),
          }
        : cursoVazio()
    );
    setErroCurso("");
    setAddCurso(true);
  };

  const salvarCurso = async () => {
    const title = formCurso.title.trim();
    if (!title) return setErroCurso("Dê um nome ao curso.");

    const total = Number(formCurso.total_aulas.trim());
    if (!Number.isFinite(total) || total <= 0)
      return setErroCurso("Quantas aulas o curso tem? Precisa ser um número maior que zero.");

    const feitasCru = formCurso.aulas_feitas.trim();
    const feitas = feitasCru ? Number(feitasCru) : 0;
    if (!Number.isFinite(feitas) || feitas < 0)
      return setErroCurso("Aulas concluídas não pode ser negativo.");
    /* O banco recusaria pelo check, mas o erro chegaria em inglês e sem dizer
       o que fazer. Aqui a mensagem já traz os dois números. */
    if (feitas > total)
      return setErroCurso(
        `Você marcou ${feitas} concluídas num curso de ${total} aulas.`
      );

    setErroCurso("");
    setSalvando(true);
    const ou = (v: string) => v.trim() || null;
    const dados = {
      title,
      plataforma: ou(formCurso.plataforma),
      url: formCurso.url.trim() ? normalizarUrl(formCurso.url) : null,
      subject_id: formCurso.subject_id || null,
      total_aulas: Math.round(total),
      aulas_feitas: Math.round(feitas),
    };

    if (editando) {
      const { data, error } = await supabase
        .from("courses")
        .update(dados)
        .eq("id", editando.id)
        .select("*")
        .single();
      setSalvando(false);
      if (error) return setErroCurso(error.message);
      if (data)
        setCursos((v) =>
          v.map((c) => (c.id === editando.id ? (data as Course) : c))
        );
    } else {
      const uid = await currentUserId(supabase);
      if (!uid) {
        setSalvando(false);
        return notice.show(SESSION_EXPIRED);
      }
      const { data, error } = await supabase
        .from("courses")
        .insert({ ...dados, user_id: uid })
        .select("*")
        .single();
      setSalvando(false);
      if (error) {
        if (/courses/.test(error.message))
          return setErroCurso(
            "Cursos precisam de supabase/CURSOS-E-ASSUNTOS.sql no banco. Rode o arquivo."
          );
        return setErroCurso(error.message);
      }
      if (data) setCursos((v) => [data as Course, ...v]);
    }
    setAddCurso(false);
    setEditando(null);
  };

  /**
   * Uma aula a mais ou a menos no curso.
   *
   * O passo é o gesto diário — terminou uma aula, aperta o mais. Trava nos
   * limites em vez de deixar o banco recusar: o check do banco devolveria um
   * erro por um clique que só precisava não acontecer.
   */
  const passo = async (c: Course, delta: number) => {
    const feitas = Math.min(c.total_aulas, Math.max(0, c.aulas_feitas + delta));
    if (feitas === c.aulas_feitas) return;
    setCursos((v) =>
      v.map((x) => (x.id === c.id ? { ...x, aulas_feitas: feitas } : x))
    );
    const { data: gravadas, error } = await supabase
      .from("courses")
      .update({ aulas_feitas: feitas })
      .eq("id", c.id)
      .select("id");
    if (notice.check(error ?? nenhumaLinha(gravadas), "atualizar o curso")) load();
  };

  /* ------------------------------ meta ------------------------------ */

  const salvarMeta = async () => {
    const n = Number(metaEmEdicao.trim());
    if (!Number.isFinite(n) || n < 1 || n > 99)
      return notice.show("A meta precisa ser um número de 1 a 99.");
    const uid = await currentUserId(supabase);
    if (!uid) return notice.show(SESSION_EXPIRED);

    /* upsert na chave do usuário: trocar a meta é sobrescrever, não criar uma
       segunda linha. */
    const { error } = await supabase
      .from("lesson_goals")
      .upsert({ user_id: uid, per_week: Math.round(n) }, { onConflict: "user_id" });
    if (error && /lesson_goals/.test(error.message))
      return notice.show(
        "A meta precisa de supabase/AULAS-EXTRAS.sql no banco. Rode o arquivo."
      );
    if (!notice.check(error, "salvar a meta")) {
      setMeta(Math.round(n));
      setEditandoMeta(false);
      setMetaEmEdicao("");
    }
  };

  /* --------------------------- playlist --------------------------- */

  const buscarPlaylist = async () => {
    const id = idDaPlaylist(linkPlaylist);
    if (!id)
      return setErroImport(
        "Não achei a playlist nesse link. Cole o endereço da playlist, ou de um vídeo tocando dentro dela. Listas privadas como “Assistir mais tarde” não podem ser lidas."
      );
    setErroImport("");
    setAchados(null);
    setInfoPlaylist(null);
    setBuscandoPlaylist(true);
    try {
      const r = await fetch(`/api/playlist?id=${encodeURIComponent(id)}`);
      const d = await r.json();
      if (!r.ok) {
        setErroImport(d?.recado ?? "Não consegui ler a playlist.");
        return;
      }
      setAchados(d.itens ?? []);
      setInfoPlaylist(d.playlist ?? null);
      if (!d.itens?.length)
        setErroImport("A playlist respondeu, mas sem nenhum vídeo utilizável.");
    } catch {
      setErroImport("Não consegui ler a playlist agora.");
    } finally {
      setBuscandoPlaylist(false);
    }
  };

  /**
   * Grava a playlist inteira numa inserção só.
   *
   * Uma chamada com o lote, e não uma por aula: são dezenas de linhas, e
   * dezenas de idas ao banco deixariam a importação lenta e parcialmente
   * aplicada se alguma falhasse no meio.
   */
  const importar = async () => {
    if (!achados?.length) return;
    setSalvando(true);
    const uid = await currentUserId(supabase);
    if (!uid) {
      setSalvando(false);
      return notice.show(SESSION_EXPIRED);
    }

    /*
     * Primeiro a PASTA. `upsert` pelo id da playlist no YouTube: importar a
     * mesma playlist de novo reaproveita a pasta (e atualiza nome e capa) em
     * vez de criar uma segunda.
     */
    const ytId = idDaPlaylist(linkPlaylist) ?? "";
    const canalDaPlaylist = infoPlaylist?.canal ?? achados[0]?.canal ?? null;
    const { data: pasta, error: erroPasta } = await supabase
      .from("playlists")
      .upsert(
        {
          user_id: uid,
          youtube_id: ytId,
          title:
            infoPlaylist?.title ??
            (canalDaPlaylist ? `Playlist de ${canalDaPlaylist}` : "Playlist"),
          canal: canalDaPlaylist,
          thumb_url: infoPlaylist?.thumb_url ?? achados[0]?.thumb_url ?? null,
          url: `https://www.youtube.com/playlist?list=${ytId}`,
          subject_id: assuntoImport || null,
        },
        { onConflict: "user_id,youtube_id" }
      )
      .select("*")
      .single();

    if (erroPasta || !pasta) {
      setSalvando(false);
      /* Sem a tabela, NAO importa solto: soltar os videos na lista e
         exatamente o que ele pediu para parar de acontecer. */
      if (erroPasta && /playlists|playlist_id|schema cache|does not exist/i.test(erroPasta.message))
        return setErroImport(
          "As pastas de playlist precisam de supabase/PASTAS-DE-PLAYLIST.sql no banco. Rode o arquivo e importe de novo."
        );
      notice.check(erroPasta, "criar a pasta da playlist");
      return;
    }
    const idPasta = (pasta as PastaDePlaylist).id;

    /*
     * Depois as aulas, cada uma com a posicao dela na playlist.
     *
     * O que ja esta na lista nao entra de novo. Se estava SOLTA, entra na
     * pasta (sem perder o que ja foi marcado). Se ja e desta pasta, fica como
     * esta -- reimportar uma playlist que ganhou videos traz so os novos.
     */
    const porUrl = new Map(rows.filter((l) => l.url).map((l) => [l.url as string, l]));
    const novas: { a: AulaDaPlaylist; i: number }[] = [];
    const anexar: { id: string; i: number }[] = [];
    achados.forEach((a, i) => {
      const ja = porUrl.get(a.url);
      if (!ja) novas.push({ a, i });
      else if (!ja.playlist_id) anexar.push({ id: ja.id, i });
    });

    let inseridas: Lesson[] = [];
    if (novas.length) {
      const { data, error } = await supabase
        .from("lessons")
        .insert(
          novas.map(({ a, i }) => ({
            user_id: uid,
            title: a.title,
            url: a.url,
            fonte: "youtube" as const,
            canal: a.canal,
            thumb_url: a.thumb_url,
            subject_id: assuntoImport || null,
            duracao_seg: a.duracao_seg,
            feita: false,
            playlist_id: idPasta,
            posicao: i,
          }))
        )
        .select("*");
      if (error && /duracao_seg/.test(error.message)) {
        setSalvando(false);
        setErroImport(
          "A duração em segundos precisa de supabase/DURACAO-EXATA.sql no banco. Rode o arquivo e recarregue."
        );
        return;
      }
      if (notice.check(error, "importar a playlist")) {
        setSalvando(false);
        return;
      }
      inseridas = (data as Lesson[]) ?? [];
    }

    const anexadas = await Promise.all(
      anexar.map(({ id, i }) =>
        supabase
          .from("lessons")
          .update({ playlist_id: idPasta, posicao: i })
          .eq("id", id)
          .select("id")
      )
    );
    const okAnexo = new Map(
      anexar
        .filter((_, k) => !anexadas[k].error && anexadas[k].data?.length)
        .map((x) => [x.id, x.i])
    );
    setSalvando(false);

    setPastas((v) => [pasta as PastaDePlaylist, ...v.filter((x) => x.id !== idPasta)]);
    setRows((v) => [
      ...inseridas,
      ...v.map((l) =>
        okAnexo.has(l.id) ? { ...l, playlist_id: idPasta, posicao: okAnexo.get(l.id)! } : l
      ),
    ]);

    const nome = (pasta as PastaDePlaylist).title;
    const total = inseridas.length + okAnexo.size;
    notice.show(
      total
        ? `Pasta “${nome}” com ${total} aula${total === 1 ? "" : "s"}${
            okAnexo.size ? ` · ${okAnexo.size} que já estava${okAnexo.size === 1 ? "" : "m"} solta${okAnexo.size === 1 ? "" : "s"} entr${okAnexo.size === 1 ? "ou" : "aram"} nela` : ""
          }.`
        : `A pasta “${nome}” já tinha todas as aulas dessa playlist.`,
      "ok"
    );
    setImportando(false);
    setLinkPlaylist("");
    setAchados(null);
    setInfoPlaylist(null);
    setAssuntoImport("");
    setAba("fila");
  };

  const removerCurso = (c: Course) =>
    confirm.ask(
      `Remover o curso "${c.title}"?`,
      async () => {
        const { error } = await supabase.from("courses").delete().eq("id", c.id);
        if (notice.check(error, "remover o curso")) return;
        setCursos((v) => v.filter((x) => x.id !== c.id));
      },
      { titulo: "Remover curso", rotulo: "Remover" }
    );

  /* ------------------------------ derivados ------------------------------ */

  const contagem = (a: Aba) =>
    a === "todas"
      ? rows.length
      : rows.filter((l) => (a === "feitas" ? l.feita : !l.feita)).length;

  /** Quantas aulas e cursos usam cada etiqueta — o gerenciador avisa antes de apagar. */
  const usosDoAssunto = React.useMemo(() => {
    const c: Record<string, number> = {};
    [...rows, ...cursos].forEach((x) => {
      if (x.subject_id) c[x.subject_id] = (c[x.subject_id] ?? 0) + 1;
    });
    return c;
  }, [rows, cursos]);

  /** Etiquetas que aparecem como filtro: as em uso, mais "sem assunto" se houver. */
  const filtros = React.useMemo(() => {
    const usadas = assuntos.filter((a) => usosDoAssunto[a.id]);
    const temSem = rows.some((l) => !l.subject_id);
    return [
      ...usadas.map((a) => ({ chave: a.id, nome: a.name })),
      ...(temSem ? [{ chave: SEM_ASSUNTO, nome: "Sem assunto" }] : []),
    ];
  }, [assuntos, usosDoAssunto, rows]);

  /* Pastas de playlist e aulas soltas, com as regras de aba e assunto em
     lib/pastasDeAulas. */
  const itens = React.useMemo(
    () => montarListaDeAulas(rows, pastas, aba, filtro, SEM_ASSUNTO),
    [rows, pastas, aba, filtro]
  );

  /**
   * Aulas assistidas na semana corrente, de segunda a domingo.
   *
   * Usa a mesma semana fixa dos hábitos, e não "últimos 7 dias": com janela
   * móvel a meta nunca fecha — sempre há uma aula saindo pela borda de trás, e
   * o número balança sem você ter feito nada.
   */
  const naSemana = React.useMemo(() => {
    const dias = new Set(semanaDe(todayISO()));
    /*
     * `localDay` e nao `slice(0, 10)`.
     *
     * `feita_em` e timestamptz, e o banco devolve em UTC. Uma aula marcada
     * as 21h30 de domingo em Sao Paulo fica gravada como 00h30 de segunda em
     * UTC: cortando a string, ela caia na semana seguinte e a meta da semana
     * perdia a aula — na noite de domingo, que e quando mais se corre atras
     * dela. Ver `localDay` em lib/format.
     */
    return rows.filter(
      (l) => l.feita && l.feita_em && dias.has(localDay(l.feita_em))
    ).length;
  }, [rows]);

  const emAndamento = cursos.filter((c) => c.aulas_feitas < c.total_aulas);
  const concluidos = cursos.length - emAndamento.length;

  const pilula = (ativa: boolean) =>
    cx(
      "h-8 shrink-0 rounded-full px-3 text-[11.5px] font-medium transition-colors",
      ativa
        ? "bg-brand-500 text-on-brand"
        : "bg-ink-800 text-fg-mute hover:text-fg-dim"
    );

  /*
   * Uma aula da lista. Funcao, e nao o corpo do `map`, porque a MESMA
   * linha aparece solta e dentro da pasta de playlist: marcar assistida,
   * "parei aqui" e tirar continuam sendo um codigo so.
   */
  /* `solta`: a aula fora de pasta vira um bloco de vidro próprio; dentro
     da pasta ela fica como linha, agrupada pela pasta. */
  const linhaDaAula = (l: Lesson, i: number, solta = false) => {
    const Icone = ICONE[l.fonte];
    const pct = pctAssistido(l);
    return (
      /*
        No telefone a capa sobe para o topo; no desktop nada muda.
                    
        Feito com `flex-wrap` e `order`, e não com duas árvores de
        JSX: duplicar a linha para "versão telefone" e "versão
        desktop" dobraria cada conserto futuro, e o React montaria
        as duas para esconder uma. Aqui a capa é `w-full` e quebra
        a linha sozinha; a caixa de marcar e o texto dividem a
        segunda. No `sm` o `nowrap` desfaz tudo.
      */
      <li
        key={l.id}
        className={cx(
          "group flex flex-wrap items-start gap-3 px-4 py-4 transition-colors sm:flex-nowrap sm:gap-3.5 sm:px-5",
          solta ? "card hover:bg-fg/[0.03]" : "entra hover:bg-ink-800/40"
        )}
        style={{ "--i": i } as React.CSSProperties}
      >
        <button
          type="button"
          onClick={() => alternar(l)}
          disabled={marcando === l.id}
          aria-label={`${l.feita ? "Desmarcar" : "Marcar"} ${l.title}`}
          aria-pressed={l.feita}
          className={cx(
            "order-2 mt-[3px] grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[7px] border-[1.5px] transition-[background-color,border-color] duration-[180ms] disabled:opacity-50 sm:order-none",
            l.feita
              ? "border-pos bg-pos text-sobre-cor"
              : "border-line bg-ink-900 hover:border-brand-400"
          )}
        >
          <Check
            size={13}
            strokeWidth={3.5}
            className={cx(
              "transition-[transform,opacity] duration-[180ms] ease-[cubic-bezier(0.34,1.4,0.64,1)]",
              l.feita ? "scale-100 opacity-100" : "scale-50 opacity-0"
            )}
          />
        </button>

        <MiniaturaAula
          url={l.thumb_url}
          fonte={l.fonte}
          feita={l.feita}
          /* 3:2 e largura cheia no telefone; a miniatura 16:9 de
             sempre a partir do `sm`. */
          className="order-1 aspect-[3/2] w-full rounded-xl sm:order-none sm:aspect-video sm:w-[104px] sm:rounded-[10px]"
        />

        <div className="order-3 min-w-0 flex-1 py-0.5 sm:order-none">
          <p
            className={cx(
              "text-[13.5px] font-semibold leading-snug",
              l.feita ? "text-fg-mute line-through" : "text-fg"
            )}
          >
            {l.title}
          </p>

          {/*
            Uma linha de metadados com pesos diferentes, não quatro
            textos cinzas iguais.

            Antes o canal, a duração e o "abrir" tinham o mesmo
            tamanho e a mesma cor: o olho não achava onde começar.
            Agora o canal é o texto, a duração é uma pastilha com
            número, e "abrir" é um botão pequeno.
          */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11.5px] text-fg-dim">
              <Icone size={12} className="shrink-0 text-fg-mute" />
              <span className="truncate">
                {l.canal || FONTE_AULA_LABEL[l.fonte]}
              </span>
            </span>

            {duracaoExata(duracaoDaAula(l)) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ink-800 px-2 py-0.5 text-[11px] font-semibold text-fg-mute tnum">
                <Clock size={9} />
                {duracaoExata(duracaoDaAula(l))}
              </span>
            )}

            <Etiqueta nome={nomeDoAssunto.get(l.subject_id ?? "")} />

            {l.feita && l.feita_em && (
              <span className="inline-flex items-center gap-1 rounded-full bg-pos/12 px-2 py-0.5 text-[11px] font-semibold text-pos">
                <Check size={9} strokeWidth={3} />
                visto {dataCurta(localDay(l.feita_em))}
              </span>
            )}

            {l.url && (
              <a
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-6 items-center gap-1 rounded-full border border-line bg-ink-900 px-2.5 text-[11px] font-semibold text-brand-400 transition-colors hover:border-brand-400 hover:bg-brand-500/8"
              >
                <ExternalLink size={10} />
                abrir
              </a>
            )}
          </div>

          {/*
            O "parei aqui" aparecia em TODA aula da fila, inclusive
            nas nunca começadas -- um campo vazio e um botão
            apagado por linha, quinze vezes. Na aula começada ele
            continua sempre à vista, porque ali há progresso para
            mostrar. Na nunca começada, no computador, aparece ao
            passar o mouse ou chegar pelo teclado, como as ações da
            linha. No celular nada muda: lá não existe passar o
            mouse.
          */}
          {!l.feita && duracaoDaAula(l) && (
            <div
              className={cx(
                "mt-2 flex flex-wrap items-center gap-2",
                pct === null &&
                  "lg:hidden lg:group-hover:flex lg:group-focus-within:flex"
              )}
            >
              {pct !== null && (
                <>
                  <span className="h-1 min-w-[48px] flex-1 overflow-hidden rounded-full bg-ink-800">
                    <span
                      className="block h-full w-full origin-left rounded-full bg-brand-500 transition-transform duration-300"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </span>
                  <span className="text-[11px] font-semibold text-fg-mute tnum">
                    {l.em_minuto}min de{" "}
                    {duracaoExata(duracaoDaAula(l))}
                  </span>
                </>
              )}
              <span className="flex items-center gap-1.5">
                <span className="w-[62px]">
                  <Input
                    type="number"
                    min={0}
                    max={Math.ceil(duracaoDaAula(l)! / 60)}
                    value={minutoEmEdicao[l.id] ?? ""}
                    onChange={(e) =>
                      setMinutoEmEdicao((r) => ({
                        ...r,
                        [l.id]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        gravarMinuto(l);
                      }
                    }}
                    placeholder="min"
                    aria-label={`Minuto atual de ${l.title}`}
                    className="h-7 text-center text-[11px]"
                  />
                </span>
                <Button
                  size="sm"
                  onClick={() => gravarMinuto(l)}
                  disabled={!(minutoEmEdicao[l.id] ?? "").trim()}
                >
                  Parei aqui
                </Button>
              </span>
            </div>
          )}
        </div>

        {/* Os três pontos de cursos, canais e pastas, no lugar da lixeira
            sozinha: a aula só tinha como sair, não como ser corrigida. */}
        <div className="order-4 shrink-0 transition-opacity sm:order-none lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
          <MenuSuspenso
            rotulo={`Ações de ${l.title}`}
            itens={[
              {
                rotulo: "Editar",
                icone: <Pencil size={14} />,
                aoEscolher: () => editarAula(l),
              },
              {
                rotulo: "Remover",
                icone: <Trash2 size={14} />,
                aoEscolher: () => removerAula(l),
                perigo: true,
              },
            ]}
          />
        </div>
      </li>
    );
  };

  /*
   * A pasta de uma playlist: uma linha que abre ali mesmo.
   *
   * A capa vem com duas lâminas atrás, para ler como "várias" antes de ler o
   * texto, e o número de aulas no canto, como o YouTube faz nas playlists.
   * O progresso conta TODAS as aulas da pasta -- as assistidas ficam nela.
   */
  const linhaDaPasta = (
    it: Extract<ItemDaLista<Lesson, PastaDePlaylist>, { tipo: "pasta" }>,
    i: number
  ) => {
    const p = it.pasta;
    const aberta = abertas.has(p.id);
    const total = it.aulas.length;
    const duracao = it.aulas.reduce((s, a) => s + (duracaoDaAula(a) ?? 0), 0);
    const capa = p.thumb_url ?? it.aulas[0]?.thumb_url ?? null;
    const completa = it.feitas === total;
    return (
      <li
        key={`pasta-${p.id}`}
        className="card overflow-hidden"
        style={{ "--i": i } as React.CSSProperties}
      >
        <div className="group flex items-center gap-2 px-4 py-3.5 transition-colors hover:bg-ink-800/40">
          <button
            type="button"
            onClick={() => alternarPasta(p.id)}
            aria-expanded={aberta}
            aria-label={`${aberta ? "Fechar" : "Abrir"} a playlist ${p.title}`}
            className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
          >
            <span className="relative mt-1.5 h-[54px] w-24 shrink-0">
              <span className="absolute inset-x-2.5 -top-1.5 h-full rounded-[10px] border border-line bg-ink-800" />
              <span className="absolute inset-x-1 -top-[3px] h-full rounded-[10px] border border-line bg-ink-850" />
              {capa ? (
                <img
                  src={capa}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="relative h-full w-full rounded-[10px] object-cover"
                />
              ) : (
                <span className="relative grid h-full w-full place-items-center rounded-[10px] bg-ink-800 text-fg-mute">
                  <ListVideo size={18} />
                </span>
              )}
              <span className="absolute bottom-1 right-1 inline-flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white tnum">
                <ListVideo size={10} />
                {total}
              </span>
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-brand-400">
                <FolderOpen size={12} />
                Playlist
              </span>
              <span className="truncate-livre mt-0.5 block text-[13.5px] font-semibold text-fg">
                {p.title}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-fg-mute">
                {p.canal && <span className="truncate-livre max-w-full">{p.canal}</span>}
                <span className="tnum">
                  {total} aula{total === 1 ? "" : "s"}
                </span>
                {duracao > 0 && <span className="tnum">{duracaoExata(duracao)}</span>}
              </span>
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1 w-28 overflow-hidden rounded-full bg-ink-800">
                  <span
                    className={cx(
                      "block h-full rounded-full",
                      completa ? "bg-pos" : "bg-brand-500"
                    )}
                    style={{ width: `${total ? (it.feitas / total) * 100 : 0}%` }}
                  />
                </span>
                <span
                  className={cx(
                    "text-[11px] font-semibold tnum",
                    completa ? "text-pos" : "text-fg-mute"
                  )}
                >
                  {it.feitas} de {total} assistida{total === 1 ? "" : "s"}
                </span>
              </span>
            </span>

            <ChevronDown
              size={17}
              className={cx(
                "shrink-0 text-fg-mute transition-transform duration-200",
                aberta && "rotate-180"
              )}
            />
          </button>

          <div className="shrink-0 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
            <MenuSuspenso
              rotulo={`Ações de ${p.title}`}
              itens={[
                {
                  rotulo: "Abrir no YouTube",
                  icone: <ExternalLink size={14} />,
                  aoEscolher: () =>
                    window.open(
                      p.url ?? `https://www.youtube.com/playlist?list=${p.youtube_id}`,
                      "_blank",
                      "noopener,noreferrer"
                    ),
                },
                {
                  rotulo: "Remover",
                  icone: <Trash2 size={14} />,
                  aoEscolher: () => removerPasta(p, total),
                  perigo: true,
                },
              ]}
            />
          </div>
        </div>

        {/* As aulas, com o fio roxo marcando que são da pasta. Na ordem da
            playlist, e todas elas -- inclusive as assistidas. */}
        {aberta && (
          <ul className="mb-2 ml-5 divide-y divide-line-soft border-l-2 border-brand-500/30 sm:ml-[3.25rem]">
            {it.aulas.map((a, j) => linhaDaAula(a, j))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-5 rise">
      <CabecalhoCrescimento
        acoes={
          <>
            {/*
              Uma ação em destaque, e as outras quatro recolhidas — mesmo padrão de
              Contas a pagar.

              Eram cinco botões na linha, e o aperto já era admitido no código: os
              rótulos sumiam no telefone para "Curso" e "Aula" não aparecerem
              cortados como "C…" e "A…". O contorno resolvia o corte e deixava
              quatro ícones sem nome lado a lado, que é outro problema.

              Com o menu, os rótulos voltam inteiros nos dois tamanhos de tela, e
              "Aula" — que se aperta várias vezes por semana, enquanto Etiquetas
              talvez uma vez por mês — para de disputar espaço com o resto.
            */}
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <MenuSuspenso
                rotulo="Gerenciar aulas"
                rotuloVisivel="Gerenciar"
                className="shrink-0"
                itens={[
                  {
                    rotulo: "Etiquetas",
                    icone: <Tag size={15} />,
                    aoEscolher: () => setGerindo(true),
                  },
                  {
                    rotulo: "Playlist",
                    icone: <ListVideo size={15} />,
                    aoEscolher: () => setImportando(true),
                  },
                  {
                    rotulo: "Canal",
                    icone: <Tv size={15} />,
                    aoEscolher: () => abrirCanal(),
                  },
                  {
                    rotulo: "Curso",
                    icone: <Layers size={15} />,
                    aoEscolher: () => abrirCurso(),
                  },
                ]}
              />
              <Button
                variant="primary"
                onClick={() => setAddAula(true)}
                className="min-w-0 flex-1 sm:flex-none"
              >
                <Plus size={15} className="shrink-0" />
                <span className="truncate">Aula</span>
              </Button>
            </div>
          </>
        }
      />

      {/*
        Os numeros da tela numa faixa so, no desenho do Inicio.

        Antes eram dois lugares: a frase cinza embaixo do titulo ("15 para
        assistir · 0 assistidas") e, mais embaixo, uma tira fina com a meta
        e o aviso de que as assistidas saem em sete dias. Agora a meta e a
        celula dela -- com o MESMO editor de antes no lugar do detalhe -- e
        o aviso virou o detalhe de Assistidas, que e onde ele faz sentido.
      */}
      <FaixaResumo
        itens={[
          {
            rotulo: "Para assistir",
            icone: <ListVideo />,
            valor: contagem("fila"),
            detalhe: contagem("fila") === 1 ? "aula na fila" : "aulas na fila",
          },
          {
            rotulo: "Assistidas",
            icone: <CheckCircle2 />,
            valor: contagem("feitas"),
            detalhe: `saem em ${DIAS_RETENCAO_AULAS} dias`,
          },
          {
            rotulo: "Esta semana",
            icone: <CalendarDays />,
            valor: meta ? `${naSemana}/${meta}` : naSemana,
            tom: meta && naSemana >= meta ? "pos" : undefined,
            detalhe: (
              <span className="flex items-center gap-1.5">
                <span>{meta ? "da meta" : naSemana === 1 ? "assistida" : "assistidas"}</span>
                <span className="opacity-40">·</span>
            {editandoMeta ? (
              <span className="flex items-center gap-1">
                <span className="w-[58px]">
                  <Input
                    autoFocus
                    type="number"
                    min={1}
                    max={99}
                    value={metaEmEdicao}
                    onChange={(e) => setMetaEmEdicao(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        salvarMeta();
                      }
                      if (e.key === "Escape") setEditandoMeta(false);
                    }}
                    placeholder="3"
                    aria-label="Aulas por semana"
                    className="h-7 text-center text-[11.5px]"
                  />
                </span>
                <button
                  type="button"
                  onClick={salvarMeta}
                  className="font-semibold text-brand-400 hover:underline"
                >
                  ok
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMetaEmEdicao(meta ? String(meta) : "");
                  setEditandoMeta(true);
                }}
                className="text-fg-mute underline decoration-line underline-offset-2 transition-colors hover:text-brand-400"
              >
                {meta ? "mudar" : "definir meta"}
              </button>
            )}
              </span>
            ),
          },
          ...(cursos.length > 0
            ? [
                {
                  rotulo: "Cursos",
                  icone: <GraduationCap />,
                  valor: emAndamento.length,
                  detalhe: "em andamento",
                },
              ]
            : []),
        ]}
      />

      {/*
        Aviso com saída.
        
        Antes era só o texto, e um erro passageiro — sessão que caiu, relógio
        fora de hora — virava uma caixa parada da qual não se saía sem
        recarregar a mão. O botão faz o que a caixa está pedindo.
      */}
      {falta && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-warn/40 bg-warn/10 px-5 py-4">
          <p className="min-w-0 flex-1 text-[12.5px] text-fg-dim">
            {falta.texto}
          </p>
          <Button
            size="sm"
            onClick={() => {
              setFalta(null);
              setLoading(true);
              load();
            }}
          >
            <RotateCw size={13} />
            Tentar de novo
          </Button>
        </Card>
      )}

      {/* ------------------------------ cursos ------------------------------ */}
      {/*
        Curso é recipiente, não item de lista: fica numa faixa própria acima,
        como o "continuar lendo" da estante. A aula solta embaixo é o que se
        consome no dia; o curso é o que se acompanha ao longo de semanas.
      */}
      {cursos.length > 0 && (
        <div className="space-y-2.5">
          <TituloDeSecao
            contagem={cursos.length}
            acao={
              concluidos > 0 ? (
                <span className="text-[12px] text-fg-mute">
                  {concluidos} concluído{concluidos === 1 ? "" : "s"}
                </span>
              ) : undefined
            }
          >
            Cursos
          </TituloDeSecao>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {cursos.map((c, i) => {
              const pct = Math.round((c.aulas_feitas / c.total_aulas) * 100);
              const pronto = c.aulas_feitas >= c.total_aulas;
              return (
                <Card
                  key={c.id}
                  className="entra group p-3.5"
                  style={{ "--i": i } as React.CSSProperties}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={cx(
                          "text-[13px] font-semibold leading-snug",
                          pronto && "text-fg-mute"
                        )}
                      >
                        {c.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        {c.plataforma && (
                          <span className="text-[11px] text-fg-mute">
                            {c.plataforma}
                          </span>
                        )}
                        <Etiqueta nome={nomeDoAssunto.get(c.subject_id ?? "")} />
                        {pronto && <Badge tone="pos">concluído</Badge>}
                        {c.url && (
                          <a
                            href={c.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-brand-400 hover:underline"
                          >
                            <ExternalLink size={10} />
                            abrir
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="-mr-1 shrink-0 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
                      <MenuSuspenso
                        rotulo={`Ações de ${c.title}`}
                        itens={[
                          {
                            rotulo: "Editar",
                            icone: <Pencil size={14} />,
                            aoEscolher: () => abrirCurso(c),
                          },
                          {
                            rotulo: "Remover",
                            icone: <Trash2 size={14} />,
                            aoEscolher: () => removerCurso(c),
                            perigo: true,
                          },
                        ]}
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2.5">
                    <span className="text-[11.5px] font-semibold text-brand-400 tnum">
                      {pct}%
                    </span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-800">
                      <span
                        className={cx(
                          "block h-full w-full origin-left rounded-full transition-transform duration-[300ms] ease-[cubic-bezier(0.22,0.61,0.36,1)]",
                          pronto ? "bg-pos" : "bg-brand-500"
                        )}
                        style={{ transform: `scaleX(${pct / 100})` }}
                      />
                    </span>
                    <span className="shrink-0 text-[11px] text-fg-mute tnum">
                      {c.aulas_feitas}/{c.total_aulas} aulas
                    </span>
                    {/* O passo é o gesto diário: terminou uma aula, aperta o
                        mais. Trava nos limites em vez de deixar o banco
                        recusar um clique que só precisava não acontecer. */}
                    <span className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => passo(c, -1)}
                        disabled={c.aulas_feitas === 0}
                        aria-label={`Uma aula a menos em ${c.title}`}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-ink-800 text-fg-dim transition-colors hover:bg-ink-750 disabled:opacity-35"
                      >
                        <Minus size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => passo(c, 1)}
                        disabled={pronto}
                        aria-label={`Uma aula a mais em ${c.title}`}
                        className="grid h-7 w-7 place-items-center rounded-lg bg-brand-500 text-on-brand transition-colors hover:bg-brand-600 disabled:opacity-35"
                      >
                        <Plus size={13} />
                      </button>
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ------------------------------ canais ------------------------------ */}
      {/*
        Canal é fonte, não item de fila.
        
        Não termina como um curso e não sai da tela como uma aula assistida —
        fica como o lugar onde procurar quando der vontade de estudar um
        assunto. Por isso mora numa faixa própria, discreta, e não na lista do
        dia: um canal no meio das aulas viraria uma linha que nunca se marca.
      */}
      {canais.length > 0 && (
        <div className="space-y-2.5">
          <TituloDeSecao contagem={canais.length}>Canais para estudar</TituloDeSecao>
          {/*
            Carrossel, e não grade.
            
            Em grade o cartão esticava até a largura da coluna — um avatar de
            36px e um nome curto ocupando um terço da tela, com o resto vazio.
            Aqui cada cartão tem a largura do seu conteúdo e eles ficam lado a
            lado; passando da tela, arrasta-se para o lado.
          */}
          <Carrossel>
            {canais.map((c, i) => (
              <Card
                key={c.id}
                className="entra group relative flex w-[188px] shrink-0 items-center gap-2 p-2"
                style={{ "--i": i } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.avatar_url ? (
                  <img
                    src={c.avatar_url}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-800 text-fg-mute">
                    <Tv size={14} />
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    /* `draggable={false}`: o arraste nativo de link roubaria o
                       gesto do carrossel e sairia o fantasma da URL. */
                    draggable={false}
                    className="block truncate text-[12px] font-semibold leading-tight hover:text-brand-400"
                    title={[c.name, c.url, c.notes].filter(Boolean).join(" · ")}
                  >
                    {c.name}
                  </a>
                  {/* Etiqueta se houver; senão a anotação, que é o outro jeito
                      de a linha dizer o que se estuda ali. As duas juntas não
                      cabem num cartão deste tamanho, e as duas estão no title. */}
                  {nomeDoAssunto.get(c.subject_id ?? "") ? (
                    <Etiqueta
                      nome={nomeDoAssunto.get(c.subject_id ?? "")}
                      className="mt-0.5"
                    />
                  ) : (
                    c.notes && (
                      <span className="mt-0.5 block truncate text-[11px] text-fg-mute">
                        {c.notes}
                      </span>
                    )
                  )}
                </div>

                {/*
                  As ações por cima, e não ao lado.
                  
                  Num cartão de 188px, três botões em coluna própria não
                  sobrariam largura para o nome. Aparecem sobre a direita do
                  cartão no hover, com o fundo esmaecendo o que está atrás para
                  os ícones não brigarem com o texto.
                */}
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-0.5 rounded-r-[1.375rem] pl-6 pr-1.5 opacity-0 transition-opacity [background:linear-gradient(to_right,transparent,var(--sup-cartao)_24px)] group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                  <MenuSuspenso
                    rotulo={`Ações de ${c.name}`}
                    itens={[
                      {
                        rotulo: "Cadastrar aula",
                        icone: <Plus size={14} />,
                        aoEscolher: () => aulaDoCanal(c),
                      },
                      {
                        rotulo: "Editar",
                        icone: <Pencil size={14} />,
                        aoEscolher: () => abrirCanal(c),
                      },
                      {
                        rotulo: "Remover",
                        icone: <Trash2 size={14} />,
                        aoEscolher: () => removerCanal(c),
                        perigo: true,
                      },
                    ]}
                  />
                </span>
              </Card>
            ))}
          </Carrossel>
        </div>
      )}

      {/* ------------------------------ aulas ------------------------------ */}
      <div className="space-y-3">

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="sem-barra -mx-1 max-w-full overflow-x-auto px-1 pb-0.5">
            <Segmented
              value={aba}
              onChange={setAba}
              options={ABAS.map((a) => ({
                value: a.valor,
                label: a.rotulo,
                count: contagem(a.valor),
              }))}
            />
          </div>

          {/* Filtro só com mais de uma etiqueta em uso: com uma só, seria um
              botão que não filtra nada. */}
          {filtros.length > 1 && (
            <div className="sem-barra -mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 pb-0.5">
              <button
                type="button"
                onClick={() => setFiltro("all")}
                className={pilula(filtro === "all")}
              >
                Todos
              </button>
              {filtros.map((f) => (
                <button
                  key={f.chave}
                  type="button"
                  onClick={() => setFiltro(f.chave)}
                  className={pilula(filtro === f.chave)}
                >
                  {f.nome}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? <div className="card p-4"><EsqueletoLista linhas={5} /></div> : itens.length === 0 ? (
          <Card>
            <Empty
              icon={<GraduationCap size={18} />}
              title={rows.length ? "Nada aqui" : "Nenhuma aula ainda"}
              sub="Cole o link do YouTube e o título, o canal e a capa vêm junto. Do Telegram, é só dar um nome."
              action={
                <Button variant="primary" size="sm" onClick={() => setAddAula(true)}>
                  <Plus size={14} />
                  Adicionar aula
                </Button>
              }
            />
          </Card>
        ) : (
          /* Cada aula e cada pasta num bloco de vidro próprio, com folga entre
             eles, como a lista do dia da agenda da referência. */
          <ul className="flex flex-col gap-2.5">
            {itens.map((it, i) =>
              it.tipo === "aula" ? linhaDaAula(it.aula, i, true) : linhaDaPasta(it, i)
            )}
          </ul>
        )}

        {temMais && (
          <MostrarMais
            visiveis={rows.length}
            carregando={buscandoMais}
            onMais={() => {
              setBuscandoMais(true);
              setPaginas((p) => p + 1);
            }}
          />
        )}
      </div>

      {/* ------------------------------ nova aula ------------------------------ */}
      <Modal
        open={addAula}
        onClose={fecharAula}
        title={editandoAula ? "Editar aula" : "Adicionar aula"}
        sub={
          editandoAula
            ? "Trocar o link busca de novo a capa e o que estiver vazio."
            : "Cole o link. Do YouTube vêm título, canal, capa e duração."
        }
        size="lg"
        footer={
          <>
            <Button onClick={fecharAula}>Cancelar</Button>
            <Button variant="primary" onClick={salvarAula} disabled={salvando}>
              {salvando ? "Salvando..." : editandoAula ? "Salvar" : "Adicionar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {erro && (
            <p className="rounded-[14px] bg-neg/10 px-3.5 py-3 text-xs text-neg">
              {erro}
            </p>
          )}

          <Field label="Link" hint="YouTube, Telegram, Drive — ou deixe vazio.">
            <div className="relative">
              <Input
                autoFocus
                type="url"
                inputMode="url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                /* No `blur` e no Enter, não a cada tecla: o link é colado de uma
                   vez, e buscar a cada caractere seria uma chamada por letra. */
                onBlur={(e) => lerLink(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    lerLink((e.target as HTMLInputElement).value);
                  }
                }}
                placeholder="youtube.com/watch?v=..."
              />
              {buscando && (
                <Loader2
                  size={14}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-fg-mute"
                />
              )}
            </div>
          </Field>

          {form.thumb_url && (
            <div className="flex items-center gap-3 rounded-[14px] bg-ink-800 p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={form.thumb_url}
                alt=""
                className="aspect-video w-[104px] shrink-0 rounded-lg object-cover"
              />
              <span className="text-[11.5px] text-fg-mute">
                Capa do vídeo, veio do link.
              </span>
            </div>
          )}

          <Field label="Nome da aula">
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Corte que retém nos 3 primeiros segundos"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_110px]">
            <Field label="Canal / autor">
              <Input
                value={form.canal}
                onChange={(e) => setForm({ ...form, canal: e.target.value })}
                placeholder="Opcional"
              />
            </Field>
            {/*
              Texto, e não `type="number"` em minutos.
              
              Como número, hora e segundo não tinham onde entrar: uma aula de
              1h23m45s exigia calcular 84 antes de cadastrar, e os 45 segundos
              iam embora. Agora vale "1:23:45", "1h23m45s", "83min" ou "83", e
              o segundo é gravado como está — e o link preenche sozinho, então
              na maioria das vezes não se digita nada aqui.
            */}
            <Field label="Duração" hint="1:23:45">
              <Input
                value={form.duracao}
                onChange={(e) => setForm({ ...form, duracao: e.target.value })}
                placeholder="1h23m45s"
              />
            </Field>
          </div>

          <Field label="Assunto" hint="Escolha uma etiqueta, ou crie no botão ao lado.">
            <CampoAssunto
              valor={form.subject_id}
              onValor={(v) => setForm({ ...form, subject_id: v })}
              assuntos={assuntos}
              onGerenciar={() => setGerindo(true)}
            />
          </Field>
        </div>
      </Modal>

      {/* ------------------------------ canal ------------------------------ */}
      <Modal
        open={addCanal}
        onClose={fecharCanal}
        title={editandoCanal ? "Editar canal" : "Salvar canal"}
        sub="Cole o endereço do canal — ou o link de um vídeo dele. O nome e a foto vêm sozinhos."
        footer={
          <>
            <Button onClick={fecharCanal}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={salvarCanal}
              disabled={salvandoCanal}
            >
              {salvandoCanal ? "Salvando..." : editandoCanal ? "Salvar" : "Salvar canal"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {semTabelaCanais && (
            <p className="rounded-[14px] bg-warn/10 px-3.5 py-3 text-xs text-fg-dim">
              Os canais precisam de <b>supabase/CANAIS.sql</b> no banco. Rode o
              arquivo no SQL Editor do Supabase e recarregue esta página.
            </p>
          )}
          {erroCanal && (
            <p className="rounded-[14px] bg-neg/10 px-3.5 py-3 text-xs text-neg">
              {erroCanal}
            </p>
          )}

          <Field label="Link do canal" hint="youtube.com/@nome — ou um vídeo dele">
            <div className="relative">
              <Input
                autoFocus
                type="url"
                inputMode="url"
                value={formCanal.url}
                onChange={(e) =>
                  setFormCanal({ ...formCanal, url: e.target.value })
                }
                /* No `blur` e no Enter, não a cada tecla: o link é colado de
                   uma vez, e buscar por caractere seria uma chamada por letra. */
                onBlur={(e) => lerLinkCanal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    lerLinkCanal((e.target as HTMLInputElement).value);
                  }
                }}
                placeholder="youtube.com/@canal"
              />
              {buscandoCanal && (
                <Loader2
                  size={14}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 animate-spin text-fg-mute"
                />
              )}
            </div>
          </Field>

          {(formCanal.avatar_url || formCanal.name) && (
            <div className="flex items-center gap-3 rounded-[14px] bg-ink-800 p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {formCanal.avatar_url ? (
                <img
                  src={formCanal.avatar_url}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink-750 text-fg-mute">
                  <Tv size={16} />
                </span>
              )}
              <span className="min-w-0 text-[11.5px] text-fg-mute">
                {formCanal.avatar_url
                  ? "Foto do canal, veio do link."
                  : "Sem foto — o canal entra assim mesmo."}
              </span>
            </div>
          )}

          <Field label="Nome do canal">
            <Input
              value={formCanal.name}
              onChange={(e) =>
                setFormCanal({ ...formCanal, name: e.target.value })
              }
              placeholder="Como você chama esse canal"
            />
          </Field>

          <Field label="Assunto" hint="Escolha uma etiqueta, ou crie no botão ao lado.">
            <CampoAssunto
              valor={formCanal.subject_id}
              onValor={(v) => setFormCanal({ ...formCanal, subject_id: v })}
              assuntos={assuntos}
              onGerenciar={() => setGerindo(true)}
            />
          </Field>

          {/* O motivo de o canal estar salvo. Sem isso, em três meses a faixa
              de fotos não diz mais o que ia ser estudado ali. */}
          <Field label="O que estudar aqui" hint="Opcional">
            <Input
              value={formCanal.notes}
              onChange={(e) =>
                setFormCanal({ ...formCanal, notes: e.target.value })
              }
              placeholder="Cortes verticais, retenção nos 3s"
            />
          </Field>
        </div>
      </Modal>

      {/* ------------------------------ curso ------------------------------ */}
      <Modal
        open={addCurso}
        onClose={() => {
          setAddCurso(false);
          setEditando(null);
        }}
        title={editando ? "Editar curso" : "Adicionar curso"}
        sub="Quantas aulas tem, e quantas você já fez."
        size="lg"
        footer={
          <>
            <Button
              onClick={() => {
                setAddCurso(false);
                setEditando(null);
              }}
            >
              Cancelar
            </Button>
            <Button variant="primary" onClick={salvarCurso} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {erroCurso && (
            <p className="rounded-[14px] bg-neg/10 px-3.5 py-3 text-xs text-neg">
              {erroCurso}
            </p>
          )}

          <Field label="Nome do curso">
            <Input
              autoFocus
              value={formCurso.title}
              onChange={(e) =>
                setFormCurso({ ...formCurso, title: e.target.value })
              }
              placeholder="Edição avançada no Premiere"
            />
          </Field>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Plataforma">
              <Input
                value={formCurso.plataforma}
                onChange={(e) =>
                  setFormCurso({ ...formCurso, plataforma: e.target.value })
                }
                placeholder="Udemy, Hotmart, YouTube..."
              />
            </Field>
            <Field label="Link">
              <Input
                type="url"
                inputMode="url"
                value={formCurso.url}
                onChange={(e) =>
                  setFormCurso({ ...formCurso, url: e.target.value })
                }
                placeholder="Opcional"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Total de aulas">
              <Input
                type="number"
                min={1}
                value={formCurso.total_aulas}
                onChange={(e) =>
                  setFormCurso({ ...formCurso, total_aulas: e.target.value })
                }
                placeholder="40"
              />
            </Field>
            <Field label="Aulas concluídas" hint="Deixe vazio para começar em zero.">
              <Input
                type="number"
                min={0}
                value={formCurso.aulas_feitas}
                onChange={(e) =>
                  setFormCurso({ ...formCurso, aulas_feitas: e.target.value })
                }
                placeholder="0"
              />
            </Field>
          </div>

          <Field label="Assunto">
            <CampoAssunto
              valor={formCurso.subject_id}
              onValor={(v) => setFormCurso({ ...formCurso, subject_id: v })}
              assuntos={assuntos}
              onGerenciar={() => setGerindo(true)}
            />
          </Field>
        </div>
      </Modal>

      {/* --------------------------- playlist --------------------------- */}
      <Modal
        open={importando}
        onClose={() => {
          setImportando(false);
          setAchados(null);
          setErroImport("");
        }}
        title="Importar playlist"
        sub="Cole o link da playlist do YouTube. As aulas entram com título, canal, capa e duração."
        size="lg"
        footer={
          <>
            <Button
              onClick={() => {
                setImportando(false);
                setAchados(null);
                setErroImport("");
              }}
            >
              Cancelar
            </Button>
            {achados && achados.length > 0 && (
              <Button variant="primary" onClick={importar} disabled={salvando}>
                {salvando
                  ? "Criando a pasta..."
                  : `Criar pasta com ${achados.length} aula${achados.length === 1 ? "" : "s"}`}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          {erroImport && (
            <p className="rounded-[14px] bg-warn/10 px-3.5 py-3 text-xs text-fg-dim">
              {erroImport}
            </p>
          )}

          <Field label="Link da playlist">
            <div className="flex gap-2">
              <Input
                autoFocus
                type="url"
                inputMode="url"
                value={linkPlaylist}
                onChange={(e) => {
                  setLinkPlaylist(e.target.value);
                  setErroImport("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    buscarPlaylist();
                  }
                }}
                placeholder="youtube.com/playlist?list=..."
                className="flex-1"
              />
              <Button
                onClick={buscarPlaylist}
                disabled={buscandoPlaylist || !linkPlaylist.trim()}
              >
                {buscandoPlaylist ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <ListVideo size={15} />
                )}
                Ler
              </Button>
            </div>
          </Field>

          {achados && achados.length > 0 && (
            <>
              <Field
                label="Assunto para todas"
                hint="Aplicado às aulas desta importação. Dá para mudar depois, uma por uma."
              >
                <CampoAssunto
                  valor={assuntoImport}
                  onValor={setAssuntoImport}
                  assuntos={assuntos}
                  onGerenciar={() => setGerindo(true)}
                />
              </Field>

              {/* Diz antes de gravar que isto vira UMA pasta, e com que nome:
                  antes a importação soltava os vídeos na lista sem avisar. */}
              <p className="flex items-center gap-2 rounded-[12px] bg-brand-500/10 px-3 py-2 text-[12px] text-fg-dim">
                <FolderOpen size={14} className="shrink-0 text-brand-400" />
                <span className="min-w-0">
                  Vira uma pasta na lista:{" "}
                  <b className="text-fg">
                    {infoPlaylist?.title ??
                      (achados[0]?.canal ? `Playlist de ${achados[0].canal}` : "Playlist")}
                  </b>
                </span>
              </p>

              <ul {...bordas} className="max-h-[38vh] divide-y divide-line-soft overflow-y-auto">
                {achados.map((a, i) => (
                  <li key={a.url} className="flex items-center gap-3 py-2">
                    <span className="w-5 shrink-0 text-right text-[11px] text-fg-mute tnum">
                      {i + 1}
                    </span>
                    {a.thumb_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.thumb_url}
                        alt=""
                        loading="lazy"
                        className="aspect-video w-[64px] shrink-0 rounded bg-ink-800 object-cover"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-medium">
                        {a.title}
                      </span>
                      <span className="block text-[11px] text-fg-mute">
                        {[a.canal, duracaoExata(a.duracao_seg)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Modal>

      <GerenciarAssuntos
        aberto={gerindo}
        onFechar={() => setGerindo(false)}
        supabase={supabase}
        assuntos={assuntos}
        usos={usosDoAssunto}
        onMudou={load}
      />

      {confirm.node}
      {notice.node}
    </div>
  );
}
