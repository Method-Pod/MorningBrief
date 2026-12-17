"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  Pin,
  PinOff,
  Plus,
  Search,
  Pencil,
  StickyNote,
  Tag,
  Trash2,
  Clock,
} from "@/components/icones";
import { createClient } from "@/lib/supabase/client";
import { temCache, useEstadoCacheado } from "@/lib/cachePagina";
import { currentUserId, SESSION_EXPIRED } from "@/lib/session";
import { NADA_GRAVADO, nenhumaLinha } from "@/lib/erros";
import {
  NOTE_COLORS,
  COR_PADRAO,
  type Note,
  type NoteCategory,
  type NoteInCategory,
} from "@/lib/types";
import { dateTimeBR } from "@/lib/format";
import { textoDaNota } from "@/lib/notas";
import { GerenciarEtiquetas } from "@/components/GerenciarEtiquetas";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { cortar, pedir } from "@/lib/teto";
import { MostrarMais } from "@/components/MostrarMais";
import {
  Badge,
  Button,
  Card,
  Empty,
  Field,
  Input,
  Modal,
  useConfirm,
  useNotice,
  cx,
  EsqueletoPagina,
} from "@/components/ui";
import { Kpi, TituloComNumeros } from "@/components/CabecalhoPagina";
import { Contador } from "@/components/Contador";

/**
 * A lista de anotações: nomes, e nada mais.
 *
 * Era uma grade de cartões coloridos com o texto dentro, e o texto era editado
 * num modal. Com o editor de blocos, o texto tem título, lista, caixa de
 * destaque e mais de uma página de conteúdo — não cabe num cartão de prévia, e
 * um modal aperta demais para escrever. Então a lista virou índice, como no
 * Notion, e cada nota abre na sua própria página.
 *
 * A cor continua no banco e continua aparecendo, mas encolhida ao ícone: é o
 * que deixa reconhecer a nota de longe sem transformar a lista numa parede de
 * quadrados.
 */

/** A bolinha de cada cor, no seletor da edição rápida. */
const BOLINHA: Record<string, string> = {
  blue: "bg-brand-500",
  violet: "bg-violeta",
  emerald: "bg-pos",
  amber: "bg-warn",
  rose: "bg-neg",
  slate: "bg-ink-600",
};

const COR_DO_ICONE: Record<string, string> = {
  blue: "text-brand-400 bg-brand-500/10",
  violet: "text-violeta bg-violeta/10",
  emerald: "text-pos bg-pos/10",
  amber: "text-warn bg-warn/10",
  rose: "text-neg bg-neg/10",
  slate: "text-fg-mute bg-ink-800",
};

export default function AnotacoesPage() {
  const supabase = React.useMemo(() => createClient(), []);
  const router = useRouter();

  const [rows, setRows] = useEstadoCacheado<NotaDaLista[]>("notes", []);
  const [cats, setCats] = useEstadoCacheado<NoteCategory[]>(
    "note_categories",
    []
  );
  const [ligacoes, setLigacoes] = useEstadoCacheado<NoteInCategory[]>(
    "note_in_category",
    []
  );
  /* Já visitou nesta sessão? Abre com conteúdo e atualiza atrás. */
  const [loading, setLoading] = React.useState(() => !temCache("notes"));
  /* Teto de linhas; ver lib/teto. */
  const [paginas, setPaginas] = useEstadoCacheado<number>("notes:paginas", 1);
  const [temMais, setTemMais] = React.useState(false);
  const [buscandoMais, setBuscandoMais] = React.useState(false);
  /*
   * `useSearchParams`, e não `window.location.search`.
   *
   * Lendo direto do `window`, a semeadura funcionava ao abrir a URL colada na
   * barra e falhava vinda da busca global — na navegação do lado do cliente o
   * `useState` roda antes de o endereço ser atualizado, então o parâmetro
   * ainda não estava lá. O hook entrega os parâmetros da rota que está
   * entrando, que é o que se quer nos dois casos.
   */
  const paramDaUrl = useSearchParams();

  /*
   * Semeado pela busca global: `?q=` na URL entra como filtro inicial.
   *
   * Sem isto a busca global levava a pessoa até a tela certa e a largava na
   * lista inteira, para procurar de novo o que ela acabou de digitar.
   * `useState` com valor inicial, e não um efeito depois da montagem, para a
   * tela já abrir filtrada em vez de mostrar tudo e encolher no quadro
   * seguinte.
   */
  const [q, setQ] = React.useState(() => paramDaUrl.get("q") ?? "");
  const [criando, setCriando] = React.useState(false);
  const [filtro, setFiltro] = React.useState<"all" | "sem" | string>("all");
  const [gerindo, setGerindo] = React.useState(false);

  /*
   * Edição rápida: o que se muda sem abrir a nota.
   *
   * Nome, cor e categoria são decisões de organização, e vêm à cabeça olhando
   * a lista — "essa é de estudo", "essa devia ser verde". Ter que abrir a nota,
   * mexer no cabeçalho dela e voltar transformava três segundos em três
   * navegações. Por isso saíram da página da nota e vieram para cá.
   */
  const [editando, setEditando] = React.useState<NotaDaLista | null>(null);
  const [rascunho, setRascunho] = React.useState({ title: "", color: COR_PADRAO });
  const [minhas, setMinhas] = React.useState<string[]>([]);
  const [salvando, setSalvando] = React.useState(false);
  const [erroEdicao, setErroEdicao] = React.useState("");

  const confirm = useConfirm();
  const notice = useNotice();

  const load = React.useCallback(async () => {
    const [n, c, l] = await Promise.all([
      /*
       * Tudo menos o corpo da anotação.
       *
       * O índice não mostra texto nenhum — só título, data e categorias —,
       * mas baixava o HTML inteiro de todas as anotações a cada abertura,
       * só para a busca ter o que procurar. Medido nesta base: 47 kB de
       * resposta, dos quais 43 eram corpo que a tela não desenha. O corpo
       * agora vem separado, e só quando a busca é usada de verdade; ver
       * `carregarIndice` mais abaixo.
       */
      supabase
        .from("notes")
        .select("id,user_id,title,color,pinned,created_at,updated_at")
        .order("pinned", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(pedir(paginas)),
      /* As categorias toleram falha: sem CATEGORIAS-DE-NOTA.sql a faixa de
         filtro não aparece e o resto da tela continua funcionando. */
      supabase.from("note_categories").select("*").order("name"),
      supabase.from("note_in_category").select("*"),
    ]);
    if (!n.error) {
      const { lista, temMais: ha } = cortar(n.data as NotaDaLista[], paginas);
      setRows(lista);
      setTemMais(ha);
    }
    setCats((c.data as NoteCategory[]) ?? []);
    setLigacoes((l.data as NoteInCategory[]) ?? []);
    setLoading(false);
    setBuscandoMais(false);
  }, [supabase, setRows, setCats, setLigacoes, paginas]);

  React.useEffect(() => {
    load();
  }, [load]);

  /**
   * Cria a nota vazia e vai direto para ela.
   *
   * Sem modal pedindo o título antes: no Notion a página nasce em branco e o
   * título é a primeira coisa que se digita nela. Pedir o nome de algo que
   * ainda não existe é um passo a mais para escrever a mesma palavra.
   */
  const nova = async () => {
    if (criando) return;
    setCriando(true);
    const uid = await currentUserId(supabase);
    if (!uid) {
      setCriando(false);
      return notice.show(SESSION_EXPIRED);
    }
    const { data, error } = await supabase
      .from("notes")
      .insert({ user_id: uid, title: "", content: "", color: COR_PADRAO })
      .select("id")
      .maybeSingle();
    setCriando(false);
    if (notice.check(error, "criar a anotação")) return;
    if (!data) return notice.show(NADA_GRAVADO);
    router.push(`/anotacoes/${data.id}`);
  };

  const fixar = async (n: NotaDaLista) => {
    setRows((r) =>
      r.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x))
    );
    const { data: gravadas, error } = await supabase
      .from("notes")
      .update({ pinned: !n.pinned })
      .eq("id", n.id)
      .select("id");
    /* Recarrega só quando falhou, para desfazer — e também porque fixar muda a
       ordem, que a troca local não reordena. */
    if (notice.check(error ?? nenhumaLinha(gravadas), n.pinned ? "desafixar a nota" : "fixar a nota"))
      load();
    else setRows((r) => ordenar(r));
  };

  const remover = (n: NotaDaLista) =>
    confirm.ask(`Excluir "${n.title || "esta anotação"}"?`, async () => {
      const { data: saiu, error } = await supabase
        .from("notes")
        .delete()
        .eq("id", n.id)
        .select("id");
      if (notice.check(error, "excluir a anotação")) return;
      if (!saiu?.length) return notice.show(NADA_GRAVADO);
      setRows((r) => r.filter((x) => x.id !== n.id));
    });

  const abrirEdicao = (n: NotaDaLista) => {
    setEditando(n);
    setRascunho({ title: n.title, color: n.color });
    setMinhas(daNota.get(n.id) ?? []);
    setErroEdicao("");
  };

  const fecharEdicao = () => {
    setEditando(null);
    setErroEdicao("");
  };

  const alternarCategoria = (cid: string) =>
    setMinhas((v) =>
      v.includes(cid) ? v.filter((x) => x !== cid) : [...v, cid]
    );

  /**
   * Grava nome, cor e categorias de uma vez.
   *
   * As ligações são apagadas e reinseridas em vez de comparadas uma a uma: são
   * poucas por nota, e um `delete` seguido de `insert` não tem como deixar uma
   * sobra que a comparação erraria.
   *
   * `updated_at` só muda se o nome ou a cor mudaram. Trocar apenas a categoria
   * não é editar a nota, e mexer na data faria a lista reordenar como se o
   * texto tivesse sido escrito de novo.
   */
  const salvarEdicao = async () => {
    if (!editando) return;
    const title = rascunho.title.trim();
    setSalvando(true);
    setErroEdicao("");

    const uid = await currentUserId(supabase);
    if (!uid) {
      setSalvando(false);
      return setErroEdicao(SESSION_EXPIRED);
    }

    const mudouNota =
      title !== editando.title || rascunho.color !== editando.color;

    if (mudouNota) {
      const { data, error } = await supabase
        .from("notes")
        .update({
          title,
          color: rascunho.color,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editando.id)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        setSalvando(false);
        return setErroEdicao(error ? error.message : NADA_GRAVADO);
      }
    }

    const antes = daNota.get(editando.id) ?? [];
    const mudouCat =
      antes.length !== minhas.length || antes.some((c) => !minhas.includes(c));

    if (mudouCat) {
      /* O erro de apagar as ligações antigas também conta: ignorado, a
         inserção seguinte somava as novas às velhas, ou batia nelas. */
      const { error: erroApagar } = await supabase
        .from("note_in_category")
        .delete()
        .eq("note_id", editando.id);
      if (erroApagar) {
        setSalvando(false);
        return setErroEdicao(`A nota foi salva, mas as categorias não: ${erroApagar.message}`);
      }
      if (minhas.length) {
        const { error } = await supabase.from("note_in_category").insert(
          minhas.map((category_id) => ({
            note_id: editando.id,
            category_id,
            user_id: uid,
          }))
        );
        if (error) {
          setSalvando(false);
          return setErroEdicao(
            `A nota foi salva, mas as categorias não: ${error.message}`
          );
        }
      }
    }

    setSalvando(false);
    /* Releitura completa: mudou a linha e as ligações, e refazer as duas à mão
       daria mais chance de divergir do banco do que a ida de rede economiza. */
    await load();
    fecharEdicao();
  };

  /** Categorias de cada nota, por id, para a lista não varrer as ligações. */
  const daNota = React.useMemo(() => {
    const m = new Map<string, string[]>();
    ligacoes.forEach((x) => {
      const atual = m.get(x.note_id);
      if (atual) atual.push(x.category_id);
      else m.set(x.note_id, [x.category_id]);
    });
    return m;
  }, [ligacoes]);

  const nomeDaCat = React.useMemo(() => {
    const m = new Map<string, string>();
    cats.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [cats]);

  const usos = React.useMemo(() => {
    const m: Record<string, number> = {};
    ligacoes.forEach((x) => {
      m[x.category_id] = (m[x.category_id] ?? 0) + 1;
    });
    return m;
  }, [ligacoes]);

  const semCategoria = React.useMemo(
    () => rows.filter((n) => !(daNota.get(n.id) ?? []).length).length,
    [rows, daNota]
  );

  /*
   * O corpo das anotações, buscado só quando alguém usa a busca.
   *
   * O índice da tela não desenha texto nenhum, então carregar o corpo de
   * todas as anotações na abertura era pagar adiantado por uma busca que a
   * maioria das visitas não faz — e a conta cresce a cada anotação escrita.
   * Agora ele vem numa segunda consulta, disparada quando a caixa de busca
   * recebe o cursor: até a segunda letra estar digitada, já chegou.
   *
   * Enquanto não chega, a busca por TÍTULO já funciona, porque o título vem
   * na primeira consulta. É por isso que o campo não trava nem fica vazio.
   */
  const [corpos, setCorpos] = React.useState<Map<string, string> | null>(null);
  const [buscandoCorpos, setBuscandoCorpos] = React.useState(false);

  /* A lista mudou desde o índice que está em mãos? Editar uma anotação muda
     o `updated_at` dela, então isto pega o corpo que ficou velho. */
  const assinatura = React.useMemo(
    () => rows.map((n) => `${n.id}:${n.updated_at}`).join("|"),
    [rows]
  );
  const assinaturaDosCorpos = React.useRef("");

  const carregarCorpos = React.useCallback(async () => {
    if (buscandoCorpos || assinaturaDosCorpos.current === assinatura) return;
    setBuscandoCorpos(true);
    /* A mesma janela do índice: sem ordem e sem teto, a busca baixaria o
       corpo de anotações que a lista nem mostra — e cortaria um pedaço
       qualquer do acervo, não o mesmo pedaço. */
    const { data, error } = await supabase
      .from("notes")
      .select("id,content")
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(pedir(paginas));
    setBuscandoCorpos(false);
    if (error) return;

    const m = new Map<string, string>();
    for (const n of (data as { id: string; content: string }[]) ?? [])
      m.set(n.id, textoDaNota(n.content).toLowerCase());
    assinaturaDosCorpos.current = assinatura;
    setCorpos(m);
  }, [supabase, assinatura, buscandoCorpos, paginas]);

  /**
   * O texto de cada anotação, sem marcação e em minúsculas, pronto para a
   * busca.
   *
   * Isto já esteve dentro do filtro, o que significava tirar o HTML de
   * **todas** as anotações a cada tecla digitada — dez passadas de expressão
   * regular por anotação, por tecla. Medido numa anotação de 9,5 kB: 1,5 ms
   * para 20 anotações e 4,3 ms para 60, num computador. No telefone é
   * bastante mais, e some no meio da digitação.
   *
   * Agora acontece uma vez por índice carregado, e digitar na busca não o
   * toca.
   */
  const textoBuscavel = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const n of rows)
      m.set(n.id, `${n.title} ${corpos?.get(n.id) ?? ""}`.toLowerCase());
    return m;
  }, [rows, corpos]);

  /** A busca ainda não alcança o texto das anotações? */
  const soNoTitulo = !!q.trim() && !corpos;

  /* Categoria e busca se somam: filtrar por "Estudo" e depois procurar uma
     palavra procura dentro do que a categoria deixou. */
  const vista = React.useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((n) => {
      const minhas = daNota.get(n.id) ?? [];
      if (filtro === "sem" && minhas.length) return false;
      if (filtro !== "all" && filtro !== "sem" && !minhas.includes(filtro))
        return false;
      if (!term) return true;
      return (textoBuscavel.get(n.id) ?? "").includes(term);
    });
  }, [rows, q, filtro, daNota, textoBuscavel]);

  const fixadas = vista.filter((n) => n.pinned).length;

  if (loading) return <EsqueletoPagina blocos={3} />;

  const pilula = (ativa: boolean) =>
    cx(
      "h-8 shrink-0 rounded-full px-3 text-[11.5px] font-medium transition-colors",
      ativa
        ? "bg-brand-500 text-on-brand"
        : "bg-ink-800 text-fg-mute hover:text-fg-dim"
    );

  /*
   * A nota como cartão de grade, no desenho dos cartões de projeto da
   * referência: em cima o ícone na cor da nota e as categorias, no meio o
   * título em destaque, embaixo quando mudou e se está fixada. Era uma linha
   * comprida por nota, que enchia a tela de faixas iguais.
   */
  const linha = (n: NotaDaLista) => (
    <li
      key={n.id}
      className="card group relative flex min-h-[156px] flex-col p-4 transition-[transform,background-color] duration-200 hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cx(
            "grid h-9 w-9 shrink-0 place-items-center rounded-full",
            COR_DO_ICONE[n.color] ?? COR_DO_ICONE.blue
          )}
        >
          <FileText size={15} />
        </span>
        <div className="flex min-w-0 flex-1 flex-wrap justify-end gap-1">
          {/* Fixada é estado: pílula com a bolinha, como as situações das
              outras telas. Categoria é rótulo: pílula roxa sem bolinha. */}
          {n.pinned && (
            <Badge ponto>fixada</Badge>
          )}
          {(daNota.get(n.id) ?? []).slice(0, 2).map((cid) => (
            <Badge key={cid} tone="brand" className="max-w-[140px]">
              <span className="min-w-0 truncate">{nomeDaCat.get(cid)}</span>
            </Badge>
          ))}
          {(daNota.get(n.id) ?? []).length > 2 && (
            <Badge className="tnum">
              +{(daNota.get(n.id) ?? []).length - 2}
            </Badge>
          )}
        </div>
      </div>

      {/* O cartão inteiro abre a nota: o link cobre tudo por baixo do menu. */}
      <Link
        href={`/anotacoes/${n.id}`}
        className="mt-3 block min-w-0 flex-1 after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
      >
        <span className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.01em]">
          {n.title || "Sem título"}
        </span>
      </Link>

      <div className="relative mt-3 flex items-center justify-between gap-2 border-t border-line-soft pt-3">
        <span className="flex min-w-0 items-center gap-1.5 text-[11.5px] text-fg-mute">
          <Clock size={12} className="shrink-0" />
          <span className="truncate">{dateTimeBR(n.updated_at)}</span>
        </span>
      <MenuSuspenso
        rotulo={`Ações de ${n.title || "anotação"}`}
        itens={[
          {
            rotulo: "Editar",
            icone: <Pencil size={14} />,
            aoEscolher: () => abrirEdicao(n),
          },
          {
            rotulo: n.pinned ? "Desafixar" : "Fixar no topo",
            icone: n.pinned ? <PinOff size={14} /> : <Pin size={14} />,
            aoEscolher: () => fixar(n),
          },
          {
            rotulo: "Excluir",
            icone: <Trash2 size={14} />,
            aoEscolher: () => remover(n),
            perigo: true,
          },
        ]}
      />
      </div>
    </li>
  );

  return (
    <div className="space-y-5 rise">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TituloComNumeros titulo="Anotações">
          <Kpi
            icone={<StickyNote size={17} />}
            valor={<Contador valor={rows.length} />}
            rotulo={rows.length === 1 ? "nota" : "notas"}
          />
          <Kpi
            icone={<Pin size={17} />}
            valor={<Contador valor={fixadas} />}
            rotulo={fixadas === 1 ? "fixada" : "fixadas"}
          />
        </TituloComNumeros>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <Button
            onClick={() => setGerindo(true)}
            className="shrink-0"
            title="Gerenciar categorias"
          >
            <Tag size={15} />
            <span className="hidden sm:inline">Categorias</span>
          </Button>
          <Button
            variant="primary"
            onClick={nova}
            disabled={criando}
            className="min-w-0 flex-1 sm:flex-none"
          >
            <Plus size={15} className="shrink-0" />
            <span className="truncate">{criando ? "Criando..." : "Nova"}</span>
          </Button>
        </div>
      </div>

      {/*
        A faixa de filtro só aparece quando há categoria para filtrar. Uma
        faixa com um botão "Todas" sozinho seria enfeite ocupando linha.
      */}
      {cats.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setFiltro("all")}
            className={pilula(filtro === "all")}
          >
            Todas
            <span className="ml-1.5 opacity-60 tnum">{rows.length}</span>
          </button>
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setFiltro(c.id)}
              className={pilula(filtro === c.id)}
            >
              {c.name}
              <span className="ml-1.5 opacity-60 tnum">{usos[c.id] ?? 0}</span>
            </button>
          ))}
          {/* "Sem categoria" só quando existe alguma assim: é o filtro que
              serve para achar o que ficou de fora e arrumar. */}
          {semCategoria > 0 && (
            <button
              type="button"
              onClick={() => setFiltro("sem")}
              className={pilula(filtro === "sem")}
            >
              Sem categoria
              <span className="ml-1.5 opacity-60 tnum">{semCategoria}</span>
            </button>
          )}
        </div>
      )}

      {rows.length > 4 && (
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-mute"
          />
          <Input
            value={q}
            onFocus={carregarCorpos}
            onChange={(e) => {
              setQ(e.target.value);
              /* Também no digitar: colar com o teclado ou chegar ao campo por
                 Tab pode pular o foco que a gente esperava. */
              carregarCorpos();
            }}
            placeholder="Buscar no título e no texto..."
            className="pl-9"
          />
        </div>
      )}

      {vista.length === 0 ? (
        <Card>
          <Empty
            icon={<StickyNote size={18} />}
            title={
              q
                ? soNoTitulo
                  ? "Procurando no texto..."
                  : "Nada encontrado"
                : filtro !== "all"
                  ? "Nada nesta categoria"
                  : "Nenhuma anotação"
            }
            sub={
              q
                ? soNoTitulo
                  ? "Nenhum título com esse termo. O texto das anotações está chegando."
                  : "Nenhum título ou texto com esse termo."
                : filtro !== "all"
                  ? "Abra uma nota para pôr uma categoria nela."
                  : "Cada nota abre numa página. Dentro dela, digite / para inserir título, lista, tarefa ou caixa de destaque."
            }
            action={
              !q && filtro === "all" && (
                <Button variant="primary" size="sm" onClick={nova}>
                  <Plus size={14} />
                  Nova anotação
                </Button>
              )
            }
          />
        </Card>
      ) : (
        /* Cada nota no seu próprio cartão, com um respiro entre elas. Numa
           moldura só, separadas por um fio, elas se liam como uma tabela
           contínua — pedido dele: separar. */
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{vista.map(linha)}</ul>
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

      {/* ------------------------- edição rápida ------------------------- */}
      <Modal
        open={!!editando}
        onClose={fecharEdicao}
        title="Editar anotação"
        sub="Nome, cor e categorias. O texto se edita abrindo a nota."
        footer={
          <>
            <Button onClick={fecharEdicao}>Cancelar</Button>
            <Button variant="primary" onClick={salvarEdicao} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {erroEdicao && (
            <p className="rounded-[14px] bg-neg/10 px-3.5 py-3 text-xs text-neg">
              {erroEdicao}
            </p>
          )}

          <Field label="Nome">
            <Input
              autoFocus
              value={rascunho.title}
              onChange={(e) =>
                setRascunho({ ...rascunho, title: e.target.value })
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  salvarEdicao();
                }
              }}
              placeholder="Sem título"
            />
          </Field>

          {/* A cor é o que deixa reconhecer a nota de longe no índice, então
              aparece como as próprias bolinhas e não como uma lista de nomes. */}
          <Field label="Cor" hint="Aparece no ícone, na lista.">
            <div className="flex items-center gap-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRascunho({ ...rascunho, color: c })}
                  aria-label={`Cor ${c}`}
                  aria-pressed={rascunho.color === c}
                  className={cx(
                    "h-7 w-7 rounded-full transition-transform",
                    BOLINHA[c],
                    rascunho.color === c
                      ? "ring-2 ring-fg/25 ring-offset-2 ring-offset-white"
                      : "opacity-45 hover:opacity-90"
                  )}
                />
              ))}
            </div>
          </Field>

          <Field
            label="Categorias"
            hint="Pode marcar mais de uma. Crie novas no botão Categorias."
          >
            {cats.length === 0 ? (
              <p className="text-[11.5px] text-fg-mute">
                Nenhuma categoria ainda — feche e crie em <b>Categorias</b>.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {cats.map((c) => {
                  const marcada = minhas.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => alternarCategoria(c.id)}
                      aria-pressed={marcada}
                      className={cx(
                        "h-8 rounded-full border px-3 text-[11.5px] font-medium transition-colors",
                        marcada
                          ? "border-brand-500 bg-brand-500/12 text-brand-400"
                          : "border-line bg-ink-900 text-fg-mute hover:border-brand-400"
                      )}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>
            )}
          </Field>
        </div>
      </Modal>

      <GerenciarEtiquetas
        aberto={gerindo}
        onFechar={() => setGerindo(false)}
        supabase={supabase}
        tabela="note_categories"
        itens={cats}
        onMudou={load}
        usos={usos}
        icone={<Tag size={13} />}
        titulo="Categorias de anotação"
        sub="Renomear aqui muda em todas as notas de uma vez."
        rotuloNovo="Nova categoria"
        exemplo="Estudo, Prompt, Roteiro, Bíblia..."
        arquivoSql="CATEGORIAS-DE-NOTA.sql"
        contagem={(n) => `${n} nota${n === 1 ? "" : "s"}`}
        sugestoes={["Estudo", "Prompt", "Roteiro"]}
      />

      {confirm.node}
      {notice.node}
    </div>
  );
}

/** Fixadas em cima, e dentro de cada grupo a mais mexida primeiro. */
/**
 * A anotação como o índice a conhece: tudo menos o corpo.
 *
 * O corpo é o que pesa — 43 dos 47 kB medidos nesta base — e esta tela não
 * desenha uma linha dele. Tirá-lo do tipo é o que garante que ninguém volte
 * a usá-lo aqui sem perceber: o TypeScript recusa.
 */
type NotaDaLista = Omit<Note, "content">;

const ordenar = (r: NotaDaLista[]) =>
  [...r].sort((a, b) =>
    a.pinned === b.pinned
      ? b.updated_at.localeCompare(a.updated_at)
      : a.pinned
        ? -1
        : 1
  );
