"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Layers,
  PartyPopper,
  Pencil,
  Repeat2,
  HandCoins,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  Wallet,
} from "@/components/icones";
import { createClient } from "@/lib/supabase/client";
import { temCache, useEstadoCacheado } from "@/lib/cachePagina";
import {
  limparPagasDeMesesAnteriores,
  MESES_RETENCAO_PAGAS,
} from "@/lib/limpeza";
import { sugerirCategoria } from "@/lib/categoriaSugerida";
import { currentUserId, SESSION_EXPIRED } from "@/lib/session";
import { NADA_GRAVADO, nenhumaLinha } from "@/lib/erros";
import {
  ehAbatida,
  jaFechou,
  restanteDe,
  semValorAinda,
  type Bill,
  type BillStatus,
  type Cartao,
} from "@/lib/types";
import {
  GerenciarCategorias,
  useCategorias,
} from "@/components/Categorias";
import { AbaterModal, ProgressoAbatida } from "@/components/ContasLote";
import { QuadroCartoes } from "@/components/QuadroCartoes";
import { ResumoDaConta } from "@/components/ResumoDaConta";
import { evolucaoDosGastos } from "@/lib/evolucao";
import {
  brl,
  dataCurta,
  daysUntil,
  rotuloMes,
  todayISO,
  valorDigitado,
} from "@/lib/format";
import {
  EditorParcelas,
  MAX_PARCELAS,
  parcelasIguais,
  repartir,
  type Parcela,
} from "@/components/Parcelamento";
import {
  CalendarioPagamentos,
  mesesAdiante,
} from "@/components/ContasExtras";
import {
  EvolucaoMensal,
  PagoPendenteCategoria,
  ParticipacaoCategoria,
  type PontoMes,
} from "@/components/charts";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
  cx,
  useConfirm,
  useNotice,
  EsqueletoPagina,
  ErroDeCarga,
  Segmented,
} from "@/components/ui";
import { TituloComNumeros } from "@/components/CabecalhoPagina";
import { CabecaDeCartao } from "@/components/CabecaDeCartao";
import { AnelPequeno, BarraDeNivel, BlocosDosDias } from "@/components/Medidores";
import { Contador } from "@/components/Contador";
import { SeletorDeData } from "@/components/SeletorDeData";
import {
  editarGrade,
  oQueFaltaParaAjustar,
  recomporParcelas,
  type Ajuste,
} from "@/lib/ajusteDeParcelas";

/* ------------------------------ filtros e ordem ------------------------------ */

type Filtro = "todas" | "hoje" | "semana" | "atrasadas" | "pendentes" | "pagas";
type Ordem = "vencimento" | "maior" | "menor" | "nome" | "recente";

const FILTROS: { v: Filtro; label: string }[] = [
  { v: "todas", label: "Todas" },
  { v: "hoje", label: "Hoje" },
  { v: "semana", label: "Semana" },
  { v: "atrasadas", label: "Atrasadas" },
  { v: "pendentes", label: "Pendentes" },
  { v: "pagas", label: "Pagas" },
];

/** Categoria de uma conta nova enquanto nada foi sugerido nem escolhido. */
const CATEGORIA_PADRAO = "Outros";

const ORDENS: { v: Ordem; label: string }[] = [
  { v: "vencimento", label: "Próximo vencimento" },
  { v: "maior", label: "Maior valor" },
  { v: "menor", label: "Menor valor" },
  { v: "nome", label: "Nome (A-Z)" },
  { v: "recente", label: "Mais recente" },
];

const vazio = () => ({
  description: "",
  amount: "",
  due_date: todayISO(),
  category: CATEGORIA_PADRAO,
  status: "pending" as BillStatus,
  recurring: false,
  notes: "",
  parcelado: false,
  installment_no: 1,
  installment_total: 2,
  /** false: o valor digitado é de cada parcela. true: é o total a dividir. */
  valorTotal: false,
  /** true quando a pessoa mexeu na categoria: o palpite para de mandar. */
  categoriaEscolhida: false,
  /** "iguais": mesma data e valor todo mês. "variaveis": cada parcela por si. */
  modoParcelas: "iguais" as "iguais" | "variaveis",
  parcelas: [] as Parcela[],
  /* Campos da grade ajustados a mao ("2:valor", "0:data"); ver `recomporParcelas`. */
  parcelasEditadas: [] as Ajuste[],
  // conta paga aos poucos, sem data marcada
  abatida: false,
  paid_amount: "0",
  /*
   * Fatura de cartão e afins: o valor é para ser perguntado todo mês, não
   * copiado do mês passado. Ver supabase/CARTOES.sql.
   */
  valorVariavel: false,
  cartaoId: "",
  fechaDia: "",
});

type TipoDaConta = "unica" | "fixa" | "parcelada" | "abatida";

const NOME_DO_TIPO: Record<TipoDaConta, string> = {
  unica: "Única",
  fixa: "Fixa",
  parcelada: "Parcelada",
  abatida: "Abatida",
};

/**
 * O tipo que o formulario mostra, lido das marcas que o banco guarda.
 *
 * Mesma ordem de prioridade de `tipoDe` em Gerenciar contas: parcelada vence
 * abatida, que vence fixa. So importa para conta antiga com duas marcas ao
 * mesmo tempo -- nos dados dele nao ha nenhuma.
 */
const tipoDaConta = (f: {
  parcelado: boolean;
  abatida: boolean;
  recurring: boolean;
}): TipoDaConta =>
  f.parcelado ? "parcelada" : f.abatida ? "abatida" : f.recurring ? "fixa" : "unica";

/** Uma linha, no lugar dos quatro textos de tamanhos diferentes. */
const DICA_DO_TIPO: Record<TipoDaConta, string> = {
  unica: "Uma vez só, no vencimento escolhido.",
  fixa: "Lançada sozinha todo dia 1º do mês.",
  parcelada: "Tem fim: mostra 2/4 na lista e não se repete depois da última.",
  abatida:
    "Paga aos poucos, sem data marcada. Fica como dívida do mês atual até o abatimento cobrir o total.",
};

export default function ContasPage() {
  const router = useRouter();
  const supabase = React.useMemo(() => createClient(), []);
  const [rows, setRows] = useEstadoCacheado<Bill[]>("bills", []);
  /* Já visitou nesta sessão? Abre com conteúdo e atualiza atrás. */
  const [loading, setLoading] = React.useState(
    () => !temCache("bills")
  );
  const [filtro, setFiltro] = React.useState<Filtro>("todas");  // semeado logo abaixo, ver `filtroDaUrl`
  const [ordem, setOrdem] = React.useState<Ordem>("vencimento");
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

  /*
   * `?filtro=` semeia a pastilha de situacao, pelo mesmo motivo do `?q=`.
   *
   * Os numeros do Resumo do mes, no Inicio, passaram a ser links: clicar em
   * "Vencido" tem que abrir esta tela ja em Atrasadas. Sem isto o clique
   * levava para a lista inteira e a pessoa refazia na mao o filtro que
   * acabou de pedir.
   *
   * Num efeito, e nao no `useState` de cima, porque `filtro` e declarado
   * antes de `paramDaUrl` existir. Roda uma vez, na montagem: depois disso
   * quem manda nas pastilhas e o clique, e reagir ao parametro para sempre
   * prenderia o filtro no valor da URL.
   */
  React.useEffect(() => {
    const pedido = paramDaUrl.get("filtro");
    if (pedido && FILTROS.some((f) => f.v === pedido))
      setFiltro(pedido as Filtro);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [dia, setDia] = React.useState<string | null>(null);
  /** "AAAA-MM" em foco. A lista, o resumo, os gráficos e o calendário seguem. */
  const [mes, setMes] = React.useState(() => todayISO().slice(0, 7));
  /* Pagas nasce fechado: é o grupo que só cresce e não pede ação. */
  const [fechados, setFechados] = React.useState<Set<string>>(
    () => new Set(["Pagas"])
  );

  const alternarGrupo = (titulo: string) =>
    setFechados((v) => {
      const n = new Set(v);
      if (n.has(titulo)) n.delete(titulo);
      else n.add(titulo);
      return n;
    });
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Bill | null>(null);
  const [form, setForm] = React.useState(vazio());
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  /* Clicou em "ajustar cada uma" sem o que a grade precisa? O aviso
     aparece colado no botao enquanto o motivo durar -- preencher o valor
     o apaga sozinho. Ver `oQueFaltaParaAjustar`. */
  const [pediuAjuste, setPediuAjuste] = React.useState(false);
  const confirm = useConfirm();
  const notice = useNotice();
  const categorias = useCategorias(supabase);
  const [gerindoCategorias, setGerindoCategorias] = React.useState(false);
  const [abatendo, setAbatendo] = React.useState<Bill | null>(null);
  const [emLote, setEmLote] = React.useState(false);
  const [erroCarga, setErroCarga] = React.useState("");
  /*
   * Os cartões cadastrados, para o seletor do formulário.
   *
   * Tolera falha de propósito: quem não rodou CARTOES.sql simplesmente não vê
   * o seletor, e o resto da tela continua funcionando — o mesmo trato que
   * leitura e referências recebem no painel.
   */
  const [cartoes, setCartoes] = useEstadoCacheado<Cartao[]>("cartoes", []);

  const load = React.useCallback(async () => {
    const [contas, cs] = await Promise.all([
      supabase.from("bills").select("*").order("due_date"),
      supabase.from("cartoes").select("*").order("nome"),
    ]);
    /* Falha não vira lista vazia: mantém o que já estava na tela e avisa.
       Antes uma queda de rede aparecia como "R$ 0,00 · nenhuma conta". */
    if (contas.error) {
      setErroCarga(contas.error.message);
      setLoading(false);
      return;
    }
    setErroCarga("");
    // numeric do Postgres chega como string no JSON
    setRows(
      ((contas.data as Bill[]) ?? []).map((b) => ({
        ...b,
        amount: Number(b.amount),
        paid_amount: b.paid_amount == null ? null : Number(b.paid_amount),
      }))
    );
    /* Sem erro na tela: tabela ausente aqui só quer dizer que o seletor de
       cartão não aparece. Ver o comentário do estado. */
    if (!cs.error) setCartoes((cs.data as Cartao[]) ?? []);
    setLoading(false);
    /* O menu do topo reconta o que espera aqui. Ver contadoresDoMenu. */
    window.dispatchEvent(new Event("mb:contadores"));
  }, [supabase, setCartoes]);

  React.useEffect(() => {
    (async () => {
      /*
       * A listagem vem primeiro; a limpeza corre atrás.
       *
       * Ela ficava em série, antes do load, para a tela não exibir por um
       * instante uma conta a caminho de ser apagada. Com a retenção em 12
       * meses isso deixou de existir: o que ela apaga tem mais de um ano e não
       * aparece no recorte de mês nenhum. O que sobrava era uma ida de rede
       * inteira na frente da lista, na página mais pesada do app.
       *
       * Só relê se algo saiu de fato — o que, com o cron diário, é raro.
       */
      await load();
      const apagadas = await limparPagasDeMesesAnteriores(supabase);
      if (apagadas && apagadas > 0) load();
    })();
  }, [load, supabase]);

  /* ------------------------------ ações ------------------------------ */

  const novo = () => {
    setEditing(null);
    setForm(vazio());
    setErr("");
    setPediuAjuste(false);
    setOpen(true);
  };

  /*
   * `?nova=1` abre o formulário de nova conta, e sai da URL.
   *
   * É como o botão "Nova conta" da barra de ícones chega aqui de qualquer
   * tela. Reage ao parâmetro, e não só à montagem, porque clicar no botão
   * estando nesta mesma tela não remonta a página. Tirar o parâmetro em
   * seguida impede que recarregar abra o formulário de novo.
   */
  const pediuNova = paramDaUrl.get("nova") === "1";
  React.useEffect(() => {
    if (!pediuNova) return;
    novo();
    router.replace("/contas", { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pediuNova]);

  /**
   * Abre a criação da fatura de um cartão, já preenchida.
   *
   * Cadastrar o cartão não cria a fatura — a fatura é uma conta, e é ela que
   * vence, é paga e entra no total. Quem acabou de cadastrar não tem como
   * saber disso, então o quadro de cartões traz a pessoa para cá em vez de
   * mandá-la procurar.
   *
   * O vencimento cai no `vence_dia` do cartão, dentro do mês que está na
   * tela. `Math.min` com o último dia do mês porque "vence dia 31" em
   * fevereiro não existe, e uma data inválida voltaria do banco como erro
   * cru no meio do formulário.
   */
  const criarFatura = (cartao: Cartao) => {
    /*
     * Mês da fatura: este, ou o próximo se o vencimento deste já passou.
     *
     * Quem cadastra o cartão no dia 14 tem a fatura de setembro fechada desde
     * o dia 1 e vencida desde o dia 8 — criá-la agora nasceria uma conta
     * atrasada, pedindo um valor de um mês que já foi pago por fora. A
     * primeira fatura útil é a do mês seguinte.
     *
     * Só vale quando se está olhando o mês corrente. Quem navegou até agosto
     * de propósito quer agosto, e mandá-lo para setembro seria desfazer a
     * escolha dele.
     */
    const olhandoEsteMes = mes === todayISO().slice(0, 7);
    let [ano, m] = mes.split("-").map(Number);
    if (olhandoEsteMes) {
      const ultimo = new Date(ano, m, 0).getDate();
      const venceEm = `${mes}-${String(Math.min(cartao.vence_dia, ultimo)).padStart(2, "0")}`;
      if (venceEm < todayISO()) {
        m += 1;
        if (m > 12) {
          m = 1;
          ano += 1;
        }
      }
    }
    const alvo = `${ano}-${String(m).padStart(2, "0")}`;
    const ultimoDia = new Date(ano, m, 0).getDate();
    const dia = String(Math.min(cartao.vence_dia, ultimoDia)).padStart(2, "0");

    /*
     * A tela vai junto para o mês da fatura.
     *
     * Sem isto, quem clicasse em setembro criaria a fatura de outubro e
     * continuaria vendo "sem fatura" no quadro — que mostra o mês da tela.
     * A conta estaria salva e correta, e a pessoa concluiria que o botão não
     * funcionou. Mover a tela é o que faz o resultado aparecer onde se olhou.
     */
    if (alvo !== mes) trocarMes(alvo);

    setEditing(null);
    setForm({
      ...vazio(),
      description: `Fatura | ${cartao.nome}`,
      due_date: `${alvo}-${dia}`,
      /* Fixa, senão ela não se repete sozinha no mês seguinte — e é
         justamente a repetição que faz a marca de valor variável servir. */
      recurring: true,
      valorVariavel: true,
      cartaoId: cartao.id,
      fechaDia: String(cartao.fecha_dia),
      categoriaEscolhida: true,
    });
    setErr("");
    setPediuAjuste(false);
    setOpen(true);
  };

  const editar = (b: Bill) => {
    setEditing(b);
    setForm({
      description: b.description,
      amount: String(b.amount),
      due_date: b.due_date.slice(0, 10),
      category: b.category,
      status: b.status,
      recurring: b.recurring,
      notes: b.notes,
      parcelado: b.installment_total != null,
      installment_no: b.installment_no ?? 1,
      installment_total: b.installment_total ?? 2,
      /* Ao editar, o valor na tela é sempre o da parcela: é o que está gravado.
         Editar mexe numa conta só, então o parcelamento em lote não se aplica. */
      valorTotal: false,
      /* A conta já tem categoria gravada; palpite não tem o que fazer aqui. */
      categoriaEscolhida: true,
      modoParcelas: "iguais" as const,
      parcelas: [],
      parcelasEditadas: [],
      abatida: ehAbatida(b),
      paid_amount: String(b.paid_amount ?? 0),
      valorVariavel: !!b.valor_variavel,
      cartaoId: b.cartao_id ?? "",
      fechaDia: b.fecha_dia == null ? "" : String(b.fecha_dia),
    });
    setErr("");
    setPediuAjuste(false);
    setOpen(true);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    const desc = form.description.trim();
    const valor = valorDigitado(form.amount);
    if (!desc) return setErr("Informe a descrição.");
    /*
     * Conta de valor variável pode nascer sem valor — é o ponto dela.
     * Para as outras, zero continua sendo erro de digitação: uma conta de
     * R$ 0,00 lançada por engano soma nada e esconde que alguém errou.
     */
    if (!form.valorVariavel && (!Number.isFinite(valor) || valor <= 0))
      return setErr("Informe um valor maior que zero.");
    if (form.valorVariavel && Number.isFinite(valor) && valor < 0)
      return setErr("O valor não pode ser negativo.");
    if (!form.due_date) return setErr("Informe a data de vencimento.");
    if (form.parcelado && form.installment_no > form.installment_total)
      return setErr("A parcela atual não pode ser maior que o total.");
    /* O total vira uma linha por mês, e um número digitado errado geraria
       centenas de lançamentos de uma vez. */
    if (form.parcelado && form.installment_total > MAX_PARCELAS)
      return setErr(`O total de parcelas vai até ${MAX_PARCELAS}.`);
    if (
      form.parcelado &&
      form.modoParcelas === "variaveis" &&
      form.parcelas.some((x) => !(Number(x.amount) > 0) || !x.due_date)
    )
      return setErr("Toda parcela precisa de data e valor maior que zero.");

    setBusy(true);
    const temAbatimento = form.abatida || editing?.paid_amount != null;
    /*
     * Valor variável sem número digitado entra como 0.
     *
     * Zero mais a marca `valor_variavel` é o par que a tela lê como "a
     * informar" — ver `semValorAinda` em lib/types. Zero sozinho continua
     * sendo zero real, de uma fatura sem compras.
     */
    const temCartao =
      form.valorVariavel ||
      editing?.valor_variavel ||
      editing?.cartao_id != null;
    /*
     * Cartão e "valor muda" só valem para conta FIXA.
     *
     * Eles moram dentro do tipo Fixa no formulário. Trocar o tipo os esconde,
     * mas não os apaga do estado -- de propósito, para quem troca e volta não
     * ter que redigitar. Sem esta trava, uma conta trocada para Única
     * gravaria um cartão que já não aparece em lugar nenhum da tela.
     */
    const ehFixa = form.recurring && !form.parcelado;
    const variavel = ehFixa && form.valorVariavel;
    const payload = {
      description: desc,
      amount: variavel && !Number.isFinite(valor) ? 0 : valor,
      due_date: form.due_date,
      /* Nunca em branco. Conta sem categoria some dos agrupamentos e da
         soma por categoria — e enquanto o seletor esteve quebrado, dava
         para gravar uma sem perceber. `Outros` e o padrao do formulario. */
      category: form.category || CATEGORIA_PADRAO,
      status: form.status,
      notes: form.notes.trim(),
      /* Parcela tem fim; fixa não. As duas marcas juntas faziam a conta seguir
         sendo lançada depois da última parcela. */
      recurring: form.recurring && !form.parcelado,
      /* Mesma razão do completed_at em demandas: reescrever aqui apagava
         quando a conta foi realmente paga. */
      paid_at:
        form.status === "paid"
          ? (editing?.paid_at ?? new Date().toISOString())
          : null,
      /*
       * As colunas de parcela vêm da migration-003. Só entram no payload
       * quando a conta é parcelada: assim, num banco onde a migração ainda
       * não rodou, contas simples continuam sendo criadas normalmente em vez
       * de todas falharem com "could not find the column".
       */
      /*
       * As três de CARTOES.sql seguem a mesma regra: só entram quando a conta
       * tem a ver com elas. Num banco onde o SQL ainda não rodou, conta comum
       * continua sendo criada em vez de todas falharem por coluna inexistente.
       */
      ...(temCartao
        ? {
            valor_variavel: variavel,
            cartao_id: ehFixa ? form.cartaoId || null : null,
            fecha_dia: ehFixa && form.fechaDia ? Number(form.fechaDia) : null,
          }
        : {}),
      /* paid_amount vem de ABATIDAS.sql. Só entra no payload quando a conta é
         abatida, para o banco sem a migração continuar aceitando conta comum. */
      ...(temAbatimento
        ? {
            paid_amount: form.abatida
              ? Math.min(
                  valor,
                  Math.max(
                    0,
                    valorDigitado(form.paid_amount) || 0
                  )
                )
              : null,
          }
        : {}),
      ...(form.parcelado || editing?.installment_total != null
        ? {
            installment_no: form.parcelado ? Number(form.installment_no) : null,
            installment_total: form.parcelado
              ? Number(form.installment_total)
              : null,
          }
        : {}),
    };

    let error;
    if (editing) {
      /*
       * `select("id")` para saber se gravou de verdade.
       *
       * Sem ele, um update que não atinge linha nenhuma volta 204 sem erro: o
       * formulário fecha, a lista recarrega e o valor antigo continua ali sem
       * explicação. Ver NADA_GRAVADO.
       */
      const { data: salvo, error: falha } = await supabase
        .from("bills")
        .update(payload)
        .eq("id", editing.id)
        .select("id");
      error = falha;
      if (!falha && !salvo?.length) {
        setBusy(false);
        return setErr(NADA_GRAVADO);
      }
      /*
       * A série acompanha o que se fez nesta conta.
       *
       * A série de uma conta fixa é a descrição dela. Mexer numa linha só
       * deixava as outras para trás, e a automação das 6h continuava a
       * partir delas:
       *
       * - desmarcar "fixa" aqui não parava nada, porque o mês anterior
       *   continuava fixo — a cobrança cancelada voltava no mês seguinte;
       * - renomear criava uma série nova e mantinha a antiga, e o mês
       *   seguinte saía duas vezes, uma com cada nome.
       */
      if (!falha && editing.recurring) {
        const mudancas = {
          ...(!payload.recurring ? { recurring: false } : {}),
          ...(desc !== editing.description ? { description: desc } : {}),
        };
        if (Object.keys(mudancas).length) {
          const { error: erroSerie } = await supabase
            .from("bills")
            .update(mudancas)
            .eq("description", editing.description)
            .eq("recurring", true);
          if (erroSerie)
            notice.show(
              `A conta foi salva, mas as outras da série não acompanharam: ${erroSerie.message}`
            );
        }
      }
    } else {
      const uid = await currentUserId(supabase);
      if (!uid) {
        setBusy(false);
        return setErr(SESSION_EXPIRED);
      }
      /*
       * Parcelada lança todas as parcelas de uma vez, uma por mês.
       *
       * Era o trabalho manual que sobrava: uma conta de 10 parcelas exigia
       * criar dez contas à mão, mês a mês.
       */
      /*
       * A lista de parcelas vem do editor quando o modo é variável, e do
       * cálculo automático quando é iguais. Nos dois casos é a mesma estrutura,
       * então a montagem das linhas não precisa saber de qual veio.
       */
      const lista: Parcela[] =
        form.modoParcelas === "variaveis" && form.parcelas.length
          ? form.parcelas
          : parcelasIguais({
              primeiroVencimento: form.due_date,
              valor,
              valorTotal: form.valorTotal,
              de: Number(form.installment_no),
              total: Number(form.installment_total),
            });

      const linhas = form.parcelado
        ? lista.map((parcela, i) => ({
            ...payload,
            user_id: uid,
            installment_no: Number(form.installment_no) + i,
            amount: parcela.amount,
            due_date: parcela.due_date,
            /*
             * Só a primeira parcela recebe a situação escolhida. As seguintes
             * entram em aberto: marcar como paga o que ainda não venceu seria
             * inventar pagamento.
             */
            ...(i === 0
              ? {}
              : {
                  status: "pending" as BillStatus,
                  paid_at: null,
                  ...(temAbatimento ? { paid_amount: 0 } : {}),
                }),
          }))
        : [{ ...payload, user_id: uid }];

      ({ error } = await supabase.from("bills").insert(linhas));
      if (!error && linhas.length > 1)
        notice.show(
          `${linhas.length} parcelas lançadas, de ${rotuloMes(
            linhas[0].due_date
          )} a ${rotuloMes(linhas[linhas.length - 1].due_date)}.`,
          "ok"
        );
    }
    setBusy(false);
    if (error) {
      /* A trava de CONTAS-SEM-DUPLICATA.sql: uma conta fixa por nome por mês. */
      if (error.code === "23505")
        return setErr(
          `Já existe uma conta fixa "${desc}" neste mês. Edite a que está lá em vez de lançar outra.`
        );
      // PGRST204: coluna inexistente — quase sempre a migração 003 pendente
      if (error.code === "PGRST204" && error.message.includes("installment"))
        return setErr(
          "Parcelamento precisa da migração 003 no banco. Rode supabase/migration-003.sql ou desmarque \"Parcelada\"."
        );
      if (error.code === "PGRST204" && error.message.includes("paid_amount"))
        return setErr(
          "Conta abatida precisa de supabase/ABATIDAS.sql no banco. Rode o arquivo ou desmarque \"Conta abatida\"."
        );
      return setErr(error.message);
    }
    setOpen(false);
    load();
  };

  const alternar = async (b: Bill) => {
    const proximo: BillStatus = b.status === "paid" ? "pending" : "paid";
    /*
     * Numa conta abatida, o abatimento acompanha o status.
     *
     * O botão só mexia em `status`, e isso deixava a conta se contradizendo:
     * reabrir uma abatida por inteiro voltava para "em aberto" com R$ 0,00
     * restando — e se o vencimento fosse de um mês anterior ela sumia do mês
     * atual, porque o recorte só puxa abatida com resto a pagar. Marcar como
     * paga tinha o espelho do problema: ficava "paga" mostrando abatimento
     * parcial. Quitar leva o abatido ao total; reabrir zera.
     *
     * O campo só entra quando a conta já é abatida — assim um banco sem
     * ABATIDAS.sql, que não tem a coluna, continua funcionando.
     */
    const abatimento = ehAbatida(b)
      ? { paid_amount: proximo === "paid" ? Number(b.amount) : 0 }
      : {};

    setRows((r) =>
      r.map((x) =>
        x.id === b.id ? { ...x, status: proximo, ...abatimento } : x
      )
    );
    const { data: gravadas, error } = await supabase
      .from("bills")
      .update({
        status: proximo,
        paid_at: proximo === "paid" ? new Date().toISOString() : null,
        ...abatimento,
      })
      .eq("id", b.id)
      .select("id");
    if (
      notice.check(
        error ?? nenhumaLinha(gravadas),
        proximo === "paid" ? "marcar como paga" : "reabrir a conta"
      )
    )
      load();
  };

  /**
   * Grava o valor de uma fatura lançada pelo quadro de cartões.
   *
   * `select("id")` porque `.update()` devolve 204 sem erro quando nenhuma
   * linha casa — sem isto, uma gravação que não aconteceu pareceria ter dado
   * certo, e o valor sumiria no próximo carregamento.
   */
  const lancarFatura = async (conta: Bill, valor: number) => {
    const { data, error } = await supabase
      .from("bills")
      .update({ amount: valor })
      .eq("id", conta.id)
      .select("id");
    if (error || !data?.length) return notice.show(NADA_GRAVADO);
    setRows((r) =>
      r.map((b) => (b.id === conta.id ? { ...b, amount: valor } : b))
    );
  };

  /*
   * Grava o novo total abatido e quita a conta quando cobre o valor.
   *
   * Sem virar `paid` ao cobrir, a conta ficaria como dívida do mês para sempre,
   * já que é justamente o resto em aberto que a mantém no recorte do mês.
   */
  const abater = async (novoTotalPago: number) => {
    if (!abatendo) return;
    setEmLote(true);
    const quitou = novoTotalPago >= Number(abatendo.amount) - 0.001;
    const { data: gravadas, error } = await supabase
      .from("bills")
      .update({
        paid_amount: novoTotalPago,
        status: quitou ? "paid" : "pending",
        paid_at: quitou ? new Date().toISOString() : null,
      })
      .eq("id", abatendo.id)
      .select("id");
    setEmLote(false);
    if (notice.check(error ?? nenhumaLinha(gravadas), "abater o pagamento")) return;
    setAbatendo(null);
    load();
  };

  const excluir = (b: Bill) =>
    confirm.ask(`Excluir "${b.description}"? Não pode ser desfeito.`, async () => {
      /* `select("id")` faz duas coisas: prova que apagou e dispensa a
         releitura da tabela inteira, porque o que sai da tela é conhecido. */
      const { data: saiu, error } = await supabase
        .from("bills")
        .delete()
        .eq("id", b.id)
        .select("id");
      if (notice.check(error, "excluir a conta")) return;
      if (!saiu?.length) return notice.show(NADA_GRAVADO);
      setRows((r) => r.filter((x) => x.id !== b.id));
    });

  /* ------------------------------ derivados ------------------------------ */

  const atrasada = (b: Bill) =>
    b.status === "pending" && daysUntil(b.due_date) < 0;

  /*
   * Trocar o mês limpa o dia escolhido no calendário.
   *
   * O dia manda por cima do recorte do mês, então mantê-lo deixaria a lista
   * presa num dia de setembro depois de voltar para agosto.
   */
  const trocarMes = (novo: string) => {
    setMes(novo);
    setDia(null);
  };

  const mesVizinho = (n: number) => {
    const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  const mesAtual = todayISO().slice(0, 7);
  const noMesAtual = mes === mesAtual;

  /*
   * Recorte do mês, para o resumo e os gráficos: só o que vence no mês.
   *
   * Conta abatida em aberto entra à força quando o mês em foco é o atual: ela
   * não tem data marcada e segue sendo dívida de hoje até o abatimento cobrir
   * o total.
   */
  const doMesEstrito = React.useCallback(
    (b: Bill) =>
      b.due_date.startsWith(mes) ||
      (noMesAtual && ehAbatida(b) && b.status === "pending" && restanteDe(b) > 0),
    [mes, noMesAtual]
  );

  /*
   * Recorte da lista: o mês em foco e, no mês atual, também o que venceu antes
   * e não foi pago.
   *
   * Sem essa segunda parte, uma conta vencida em julho desapareceria da tela em
   * agosto — o recorte por mês esconderia justamente a dívida que mais precisa
   * aparecer. Ela entra no grupo "Vencidas", com a data à mostra.
   */
  const naLista = React.useCallback(
    (b: Bill) => doMesEstrito(b) || (noMesAtual && atrasada(b)),
    [doMesEstrito, noMesAtual]
  );

  /*
   * Contadores dos chips no mesmo recorte da lista.
   *
   * Contados sobre `rows` inteiro, o chip dizia "Pendentes 18" e mostrava 6:
   * era o mesmo desencontro entre cabeçalho e lista que o recorte por mês veio
   * resolver.
   */
  const contagens = React.useMemo(() => {
    const noMes = rows.filter(naLista);
    const pend = noMes.filter((b) => b.status === "pending");
    return {
      todas: noMes.length,
      // pendentes, como "semana" e "atrasadas": misturar pagas fazia o
      // contador do chip discordar da lista que ele filtra
      hoje: pend.filter((b) => b.due_date.slice(0, 10) === todayISO()).length,
      semana: pend.filter((b) => {
        const d = daysUntil(b.due_date);
        return d >= 0 && d <= 7;
      }).length,
      atrasadas: pend.filter(atrasada).length,
      pendentes: pend.length,
      pagas: noMes.filter((b) => b.status === "paid").length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, naLista]);

  const filtradas = React.useMemo(() => {
    const termo = q.trim().toLowerCase();
    const hoje = todayISO();
    const passa = (b: Bill) => {
      // dia escolhido no calendário manda em cima dos chips
      if (dia) return b.due_date.slice(0, 10) === dia;
      switch (filtro) {
        case "hoje":
          return b.status === "pending" && b.due_date.slice(0, 10) === hoje;
        case "semana": {
          const d = daysUntil(b.due_date);
          return b.status === "pending" && d >= 0 && d <= 7;
        }
        case "atrasadas":
          return atrasada(b);
        case "pendentes":
          return b.status === "pending";
        case "pagas":
          return b.status === "paid";
        default:
          return true;
      }
    };
    const lista = rows
      /* Dia escolhido no calendário passa por cima do recorte do mês: o clique
         é explícito e pode cair na borda de outro mês. */
      .filter((b) => (dia ? true : naLista(b)))
      .filter(passa)
      .filter(
        (b) =>
          !termo ||
          b.description.toLowerCase().includes(termo) ||
          b.category.toLowerCase().includes(termo) ||
          b.notes.toLowerCase().includes(termo)
      );

    const ordenada = [...lista];
    ordenada.sort((a, b) => {
      switch (ordem) {
        case "maior":
          return b.amount - a.amount;
        case "menor":
          return a.amount - b.amount;
        case "nome":
          return a.description.localeCompare(b.description, "pt-BR");
        case "recente":
          return b.created_at.localeCompare(a.created_at);
        default:
          return a.due_date.localeCompare(b.due_date);
      }
    });
    return ordenada;
  }, [rows, filtro, ordem, q, dia, naLista]);

  /** Grupos por situação, na ordem em que pedem atenção. */
  const grupos = React.useMemo(() => {
    const g: { titulo: string; itens: Bill[]; tom: string }[] = [
      {
        titulo: "Vencidas",
        tom: "text-neg",
        itens: filtradas.filter(atrasada),
      },
      {
        titulo: "Pendentes",
        tom: "text-warn",
        itens: filtradas.filter((b) => b.status === "pending" && !atrasada(b)),
      },
      {
        titulo: "Pagas",
        tom: "text-pos",
        itens: filtradas.filter((b) => b.status === "paid"),
      },
    ];
    return g.filter((x) => x.itens.length > 0);
  }, [filtradas]);

  /*
   * O resumo e as categorias são do mês em foco, e não do filtro.
   *
   * Deixá-los seguir os chips fazia os quatro números mudarem a cada clique, e
   * o card Total perdia utilidade como referência. A soma do que está na tela
   * existe no pé da lista, que é onde ela pertence. Trocar o mês, por outro
   * lado, tem de mover tudo junto — é o recorte da tela inteira.
   *
   * Diferente de `naLista`: aqui não entra o vencido de meses anteriores, que
   * somado inflaria o total do mês com dívida que é de outro.
   */
  const doMes = React.useMemo(
    () => rows.filter(doMesEstrito),
    [rows, doMesEstrito]
  );

  const resumoMes = React.useMemo(() => {
    const pend = doMes.filter((b) => b.status === "pending");
    const pagas = doMes.filter((b) => b.status === "paid");
    const venc = pend.filter(atrasada);

    /*
     * Numa conta abatida, a parte já abatida é dinheiro pago e só o resto é
     * dívida. Somar o valor cheio em "Pendentes" mostraria como dívida algo
     * que já saiu do bolso.
     */
    const emAberto = (l: Bill[]) => l.reduce((s, b) => s + restanteDe(b), 0);
    const quitado = (l: Bill[]) =>
      l.reduce(
        (s, b) => s + (b.status === "paid" ? b.amount : Number(b.paid_amount ?? 0)),
        0
      );

    return {
      total: doMes.reduce((s, b) => s + b.amount, 0),
      qtdTotal: doMes.length,
      pagas: quitado(doMes),
      qtdPagas: pagas.length,
      pendentes: emAberto(pend),
      qtdPendentes: pend.length,
      vencidas: emAberto(venc),
      qtdVencidas: venc.length,
    };
  }, [doMes]);

  /*
   * Os próximos sete dias, a partir de hoje: um bloco por dia, cheio nos que
   * têm conta em aberto. Não segue o mês em foco -- "esta semana" é sempre a
   * de agora, mesmo olhando outro mês. Abatida fica de fora: não tem dia.
   */
  const semana = React.useMemo(() => {
    const [a, m, d] = todayISO().split("-").map(Number);
    const dias = Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(Date.UTC(a, m - 1, d + i));
      const iso = dt.toISOString().slice(0, 10);
      const contas = rows.filter(
        (b) => b.status === "pending" && !ehAbatida(b) && b.due_date.slice(0, 10) === iso
      );
      return {
        iso,
        contas,
        rotulo: dt.toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", ""),
      };
    });
    const todas = dias.flatMap((x) => x.contas);
    return { dias, qtd: todas.length, soma: todas.reduce((s, b) => s + restanteDe(b), 0) };
  }, [rows]);

  /* A seta de cada cartão do topo aplica o filtro e desce até a lista. */
  const listaRef = React.useRef<HTMLDivElement>(null);
  const irParaLista = (f: Filtro) => {
    setFiltro(f);
    listaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /** Soma do que está na tela, para o pé da lista. */
  const somaFiltro = React.useMemo(
    () => filtradas.reduce((s, b) => s + b.amount, 0),
    [filtradas]
  );

  /**
   * Quantas contas na tela ainda esperam um valor.
   *
   * Elas somam zero acima, o que está certo — inventar um número seria pior.
   * O que não pode é o total parecer fechado: este contador é o que diz, ao
   * lado da soma, que falta coisa.
   */
  const semValorNoFiltro = React.useMemo(
    () => filtradas.filter(semValorAinda).length,
    [filtradas]
  );

  /** Uso por categoria em TODAS as contas, não só no filtro: o aviso antes de
      excluir precisa contar tudo, senão diria "sem uso" para categoria em uso
      fora do recorte visível. */
  /**
   * Monta a lista do editor a partir dos campos de cima.
   *
   * Ao entrar no modo variável a lista vem preenchida com o cálculo automático,
   * então ajustar uma parcela não obriga a digitar as outras. `forcar` é o
   * "recalcular iguais": só ele sobrescreve valores já editados à mão.
   */
  const trocarModoParcelas = (
    modo: "iguais" | "variaveis",
    forcar = false
  ) => {
    if (modo === "iguais") {
      setPediuAjuste(false);
      return setForm({ ...form, modoParcelas: "iguais" });
    }

    /*
     * Faltando algo, o aviso vai para baixo do proprio botao, e nao para o
     * `err` do rodape: la ele ficava embaixo de Observacoes, fora da vista,
     * e o botao parecia nao funcionar.
     */
    if (oQueFaltaParaAjustar(form, MAX_PARCELAS)) {
      setPediuAjuste(true);
      return;
    }
    setPediuAjuste(false);
    const valor = valorDigitado(form.amount);
    const de = Number(form.installment_no);
    const total = Number(form.installment_total);

    setErr("");
    const base = parcelasIguais({
      primeiroVencimento: form.due_date,
      valor,
      valorTotal: form.valorTotal,
      de,
      total,
    });
    setForm({
      ...form,
      modoParcelas: "variaveis",
      /* Sem forçar, preserva o que foi ajustado À MÃO e recalcula o resto;
         "recalcular iguais" (forcar) zera também a lembrança das editadas. */
      parcelas:
        forcar || !form.parcelas.length
          ? base
          : recomporParcelas(base, form.parcelas, form.parcelasEditadas),
      parcelasEditadas: forcar ? [] : form.parcelasEditadas,
    });
  };

  /*
   * A grade segue a BASE: o valor, o primeiro vencimento, quantas parcelas e
   * se o valor é "de cada parcela" ou "o total a dividir".
   *
   * Antes ela só acompanhava a QUANTIDADE. Trocar para "o total a dividir"
   * com quatro parcelas de R$ 300 abertas deixava as quatro em R$ 300 e a
   * soma em R$ 1.200, quando os R$ 300 tinham virado o total -- e gravaria
   * isso. Agora toda linha que ninguém tocou é refeita a partir da base, e só
   * as ajustadas à mão ficam como estão.
   */
  React.useEffect(() => {
    if (form.modoParcelas !== "variaveis" || !form.parcelas.length) return;
    const alvo = Number(form.installment_total) - Number(form.installment_no) + 1;
    if (alvo < 1) return;

    const valor = valorDigitado(form.amount);
    if (!Number.isFinite(valor) || valor <= 0) return;
    const base = parcelasIguais({
      primeiroVencimento: form.due_date,
      valor,
      valorTotal: form.valorTotal,
      de: Number(form.installment_no),
      total: Number(form.installment_total),
    });
    setForm((f) => ({
      ...f,
      parcelas: recomporParcelas(base, f.parcelas, f.parcelasEditadas),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.installment_no,
    form.installment_total,
    form.modoParcelas,
    form.amount,
    form.due_date,
    form.valorTotal,
  ]);

  /**
   * Prévia do parcelamento, com os mesmos cálculos da gravação.
   *
   * Refaz repartir e mesesAdiante em vez de reaproveitar valores da gravação
   * porque a gravação só roda depois; o que importa é que use as mesmas
   * funções, para a prévia não prometer algo diferente do que será criado.
   */
  const previaParcelas = React.useMemo(() => {
    if (!form.parcelado) return null;
    const total = Number(form.installment_total);
    const de = Number(form.installment_no);
    const v = valorDigitado(form.amount);
    const quantas = total - de + 1;
    if (
      !Number.isFinite(total) ||
      !Number.isFinite(de) ||
      quantas < 1 ||
      total > 120 ||
      !Number.isFinite(v) ||
      v <= 0 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(form.due_date)
    )
      return null;

    const parcelas = form.valorTotal ? repartir(v, total) : null;
    const primeiro = parcelas ? parcelas[de - 1] : v;
    const ultimo = parcelas ? parcelas[total - 1] : v;
    const dia = Number(form.due_date.slice(8, 10));

    /*
     * Soma do que vai ser criado, sempre.
     *
     * Assim tanto faz por qual dos dois lados a pessoa digitou: quem informou o
     * valor da parcela confere o total aqui, e quem informou o total confere a
     * parcela. Some as parcelas de fato, em vez de multiplicar, porque a sobra
     * de centavos da divisão está na primeira.
     */
    const soma = parcelas
      ? parcelas.slice(de - 1).reduce((t, x) => t + x, 0)
      : v * quantas;

    return {
      quantas,
      rotuloValor:
        primeiro === ultimo ? brl(primeiro) : `${brl(primeiro)} + ${brl(ultimo)}`,
      soma,
      parcial: parcelas != null && de > 1,
      doMes: rotuloMes(form.due_date),
      aoMes: rotuloMes(mesesAdiante(form.due_date, quantas - 1)),
      dia,
      /* Só avisa do encolhimento quando ele pode acontecer de fato. */
      diaCurto: dia > 28,
    };
  }, [
    form.parcelado,
    form.installment_no,
    form.installment_total,
    form.amount,
    form.due_date,
    form.valorTotal,
  ]);

  const usoPorCategoria = React.useMemo(() => {
    const m: Record<string, number> = {};
    rows.forEach((b) => {
      m[b.category] = (m[b.category] ?? 0) + 1;
    });
    return m;
  }, [rows]);

  const porCategoria = React.useMemo(() => {
    const mapa = new Map<string, { pago: number; pendente: number }>();
    doMes.forEach((b) => {
      const c = mapa.get(b.category) ?? { pago: 0, pendente: 0 };
      if (b.status === "paid") c.pago += b.amount;
      else c.pendente += b.amount;
      mapa.set(b.category, c);
    });
    const lista = [...mapa.entries()].map(([categoria, v]) => ({
      categoria,
      ...v,
      total: v.pago + v.pendente,
    }));
    lista.sort((a, b) => b.total - a.total);
    return lista;
  }, [doMes]);

  /**
   * Doze pontos, sempre sobre todas as contas — é tendência, não filtro.
   *
   * Para trás vai só até onde a retenção guarda as pagas, e não um número fixo:
   * olhar mais longe que a retenção mostraria meses zerados porque o dado foi
   * apagado, não porque não houve gasto — o gráfico mentiria justamente na parte
   * mais antiga. Com a retenção em doze meses, os doze pontos são todos passado.
   *
   * Se a retenção diminuir algum dia, o espaço que sobra vai para a frente, onde
   * há dado real: parcelas e contas fixas já lançadas.
   */
  const evolucao = React.useMemo<PontoMes[]>(
    () =>
      evolucaoDosGastos(rows, todayISO(), MESES_RETENCAO_PAGAS - 1, 12 - MESES_RETENCAO_PAGAS),
    [rows]
  );

  /*
   * Dois rótulos do mesmo mês.
   *
   * `nomeMes` acompanha os títulos e traz o ano só quando não é o ano corrente:
   * "Resumo de agosto" lê melhor que "Resumo de agosto de 2026", mas em 2025 o
   * ano é a diferença entre dois agostos.
   *
   * `nomeMesAno` é do seletor, onde o ano aparece sempre: é ele que navega para
   * dezembro e cai no ano seguinte, e sem o ano o salto passaria batido.
   */
  const nomeMes = new Date(mes + "-01T00:00:00").toLocaleDateString("pt-BR", {
    month: "long",
    ...(Number(mes.slice(0, 4)) !== new Date().getFullYear()
      ? { year: "numeric" }
      : {}),
  });

  const nomeMesAno = new Date(mes + "-01T00:00:00").toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });

  const nadaPendente =
    !loading && rows.length > 0 && contagens.pendentes === 0;

  if (loading) return <EsqueletoPagina blocos={4} />;

  return (
    <div className="rise">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3.5">
        {/* Sem números no topo: os quatro cartões logo abaixo já dizem o que
            eles diziam (em aberto, vencidas), com mais contexto. */}
        <TituloComNumeros titulo="Financeiro" />
        {/*
          Uma ação do dia a dia, e o resto recolhido.

          Eram quatro botões do mesmo tamanho: "Nova conta", que se aperta
          várias vezes por semana, ao lado de "Categorias", que talvez uma vez
          por mês. Quatro alvos equivalentes obrigam a ler os quatro toda vez
          para achar o que se usa sempre — e no celular eles quebravam em duas
          fileiras, empurrando a primeira conta para fora da tela.

          As três de manutenção vão para um menu; a que importa fica sozinha e
          destacada.
        */}
        <div className="flex flex-wrap gap-2">
          <MenuSuspenso
            rotulo="Gerenciar contas"
            rotuloVisivel="Gerenciar"
            itens={[
              {
                rotulo: "Gerenciar contas",
                icone: <SlidersHorizontal size={15} />,
                aoEscolher: () => router.push("/contas/gerenciar"),
              },
              {
                rotulo: "Cartões",
                icone: <CreditCard size={15} />,
                aoEscolher: () => router.push("/contas/cartoes"),
              },
              {
                rotulo: "Categorias",
                icone: <Tag size={15} />,
                aoEscolher: () => setGerindoCategorias(true),
              },
            ]}
          />
          <Button variant="primary" onClick={novo}>
            <Wallet size={15} />
            Nova conta
          </Button>
        </div>
      </div>

      {nadaPendente && (
        <div className="mb-4 flex items-center gap-3 rounded-[18px] bg-pos/12 px-4 py-3.5">
          <PartyPopper size={18} className="shrink-0 text-pos" />
          <div>
            <p className="text-[13.5px] font-bold text-pos">Tudo em dia</p>
            <p className="text-[12px] text-fg-dim">
              Nenhuma conta pendente. Só as pagas na lista.
            </p>
          </div>
        </div>
      )}

      {erroCarga && (
        <ErroDeCarga detalhe={erroCarga} onTentar={load} className="mb-4" />
      )}

      {/*
        Os quatro números do mês em cartões, como os do estilo clean: cada um
        com o seu desenho (blocos da semana, anel do pago, barra do vencido)
        para a proporção se ler antes do valor. Ele pediu os cartões mesmo
        repetindo números da Situação do mês, que fica logo abaixo.
      */}
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoNumero
          titulo={`A pagar em ${nomeMes}`}
          sub={`${resumoMes.qtdTotal} conta${resumoMes.qtdTotal === 1 ? "" : "s"}`}
          rotuloAbrir="Ver as pendentes"
          onAbrir={() => irParaLista("pendentes")}
        >
          <p className="numero text-[30px]">
            <Contador valor={resumoMes.total} formatar={brl} />
          </p>
          <div className="mt-auto grid grid-cols-2 gap-2 border-t border-line-soft pt-3 text-[12px]">
            <span className="text-fg-mute">
              Em aberto <b className="block text-[15px] font-semibold text-fg tnum">{resumoMes.qtdPendentes}</b>
            </span>
            <span className="text-right text-fg-mute">
              Pagas <b className="block text-[15px] font-semibold text-fg tnum">{resumoMes.qtdPagas}</b>
            </span>
          </div>
        </CartaoNumero>

        <CartaoNumero
          titulo="Próximos 7 dias"
          sub={semana.qtd ? `${semana.qtd} conta${semana.qtd === 1 ? "" : "s"} em aberto` : "nada vence"}
          rotuloAbrir="Ver as da semana"
          onAbrir={() => irParaLista("semana")}
        >
          <p className="numero text-[30px]">
            <Contador valor={semana.soma} formatar={brl} />
          </p>
          <div className="mt-auto">
            <BlocosDosDias
              dias={semana.dias.map((x) => ({
                rotulo: x.rotulo,
                cheio: x.contas.length > 0,
                titulo: x.contas.length
                  ? `${dataCurta(x.iso)}: ${x.contas.map((b) => b.description).join(", ")}`
                  : `${dataCurta(x.iso)}: nada vence`,
              }))}
            />
          </div>
        </CartaoNumero>

        <CartaoNumero
          titulo="Já pago"
          sub={`${resumoMes.qtdPagas} de ${resumoMes.qtdTotal} conta${resumoMes.qtdTotal === 1 ? "" : "s"}`}
          rotuloAbrir="Ver as pagas"
          onAbrir={() => irParaLista("pagas")}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="numero text-[30px]">
              <Contador valor={resumoMes.pagas} formatar={brl} />
            </p>
            <AnelPequeno pct={resumoMes.total > 0 ? (resumoMes.pagas / resumoMes.total) * 100 : 0} />
          </div>
          <p className="mt-auto border-t border-line-soft pt-3 text-[12px] text-fg-mute">
            Falta pagar{" "}
            <b className="block text-[15px] font-semibold text-fg tnum">{brl(resumoMes.pendentes)}</b>
          </p>
        </CartaoNumero>

        <CartaoNumero
          titulo="Vencido"
          sub={
            resumoMes.qtdVencidas
              ? `${resumoMes.qtdVencidas} de ${resumoMes.qtdTotal} conta${resumoMes.qtdTotal === 1 ? "" : "s"}`
              : "nada vencido"
          }
          rotuloAbrir="Ver as vencidas"
          onAbrir={() => irParaLista("atrasadas")}
        >
          <p className={cx("numero text-[30px]", resumoMes.qtdVencidas > 0 && "text-neg")}>
            <Contador valor={resumoMes.vencidas} formatar={brl} />
          </p>
          <div className="mt-auto">
            <BarraDeNivel
              alerta
              pct={resumoMes.qtdTotal ? (resumoMes.qtdVencidas / resumoMes.qtdTotal) * 100 : 0}
              escala={["0", String(Math.round(resumoMes.qtdTotal / 2)), `${resumoMes.qtdTotal} contas`]}
            />
          </div>
        </CartaoNumero>
      </div>

      {/*
        O topo da tela Finance da referência: à esquerda, largo, o total do mês
        em número grande sobre a evolução dos gastos (o "Cash flow" de lá); à
        direita, a situação do mês em barras (o "Aging"). São os mesmos números
        do resumo de antes -- total, pagas, pendentes e vencidas --, agora com
        forma, para a proporção se ler antes do valor.
      */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-8">
          <CabecaDeCartao
            icone={<Wallet />}
            titulo="Evolução dos gastos"
            sub={
              12 - MESES_RETENCAO_PAGAS > 0
                ? `${MESES_RETENCAO_PAGAS} meses para trás e ${
                    12 - MESES_RETENCAO_PAGAS
                  } à frente, todas as contas`
                : "Últimos 12 meses, todas as contas"
            }
          />
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 pt-3">
            <span className="numero text-[38px]">
              <Contador valor={resumoMes.total} formatar={brl} />
            </span>
            <span className="text-[13px] font-medium text-fg-mute">
              em {nomeMes} ·{" "}
              <b className="text-fg-dim tnum">
                {resumoMes.total > 0
                  ? Math.round((resumoMes.pagas / resumoMes.total) * 100)
                  : 0}
                %
              </b>{" "}
              pago
            </span>
          </p>
          <div className="flex flex-1 flex-col px-2 pb-4 pt-2">
            <EvolucaoMensal dados={evolucao} preencher />
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <CabecaDeCartao
            icone={<CheckCircle2 />}
            titulo={`Situação de ${nomeMes}`}
            sub="O que já foi e o que falta do mês"
          />
          <div className="px-5 pb-5 pt-4">
            {(() => {
              const barras = [
                { rotulo: "Pagas", valor: resumoMes.pagas, qtd: resumoMes.qtdPagas, cor: "var(--cor-pos)" },
                { rotulo: "Pendentes", valor: resumoMes.pendentes, qtd: resumoMes.qtdPendentes, cor: "var(--cor-warn)" },
                { rotulo: "Vencidas", valor: resumoMes.vencidas, qtd: resumoMes.qtdVencidas, cor: "var(--cor-neg)" },
              ];
              const teto = Math.max(...barras.map((b) => b.valor), 1);
              return (
                <>
                  <div className="grid h-[150px] grid-cols-3 gap-3" aria-hidden>
                    {barras.map((b) => (
                      <div
                        key={b.rotulo}
                        className="flex h-full flex-col justify-end rounded-[16px] border border-line bg-ink-800 p-1.5"
                      >
                        <div
                          className="cresce-y rounded-[11px]"
                          style={{
                            height: `${b.valor > 0 ? Math.max(6, (b.valor / teto) * 100) : 0}%`,
                            background: b.cor,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-3 text-center text-[11.5px] font-medium text-fg-mute">
                    {barras.map((b) => (
                      <span key={b.rotulo}>{b.rotulo}</span>
                    ))}
                  </div>
                  <ul className="mt-4 flex flex-col">
                    {barras.map((b) => (
                      <li
                        key={b.rotulo}
                        className="flex items-center gap-2.5 border-b border-line-soft py-2.5 text-[13px] last:border-0"
                      >
                        <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: b.cor }} />
                        <span className="min-w-0 flex-1 font-semibold">{b.rotulo}</span>
                        <span className="text-[12px] text-fg-mute tnum">
                          {b.qtd} conta{b.qtd === 1 ? "" : "s"}
                        </span>
                        <span className="w-[92px] text-right font-semibold tnum">{brl(b.valor)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 flex items-center justify-between border-t border-line pt-3 text-[13px]">
                    <span className="font-semibold text-fg-mute">
                      Total · {resumoMes.qtdTotal} conta{resumoMes.qtdTotal === 1 ? "" : "s"}
                    </span>
                    <b className="tnum">{brl(resumoMes.total)}</b>
                  </p>
                </>
              );
            })()}
          </div>
        </Card>
      </div>

      {/* ------------------------------ lista ------------------------------ */}
      <Card ref={listaRef} className="mt-4 scroll-mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 px-[18px] pt-[18px]">
          {/*
            Seletor do mês em foco, antes dos chips: ele recorta tudo o que vem
            depois — chips, contadores, lista, resumo, gráficos e calendário.
            É o mesmo estado do calendário, então virar o mês num lugar move o
            outro.
          */}
          <div className="flex items-center gap-0.5 rounded-full bg-ink-800 p-0.5">
            <button
              onClick={() => trocarMes(mesVizinho(-1))}
              aria-label={`Ver ${rotuloMes(mesVizinho(-1) + "-01")}`}
              className="grid h-7 w-7 place-items-center rounded-full text-fg-mute transition-colors hover:bg-ink-900 hover:text-fg"
            >
              <ChevronLeft size={15} />
            </button>
            <span className="w-[132px] text-center text-[12.5px] font-bold first-letter:uppercase">
              {nomeMesAno}
            </span>
            <button
              onClick={() => trocarMes(mesVizinho(1))}
              aria-label={`Ver ${rotuloMes(mesVizinho(1) + "-01")}`}
              className="grid h-7 w-7 place-items-center rounded-full text-fg-mute transition-colors hover:bg-ink-900 hover:text-fg"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          {!noMesAtual && (
            <button
              onClick={() => trocarMes(mesAtual)}
              className="h-8 rounded-full bg-brand-500/12 px-3 text-[12px] font-bold text-brand-400 transition-colors hover:bg-brand-500/20"
            >
              voltar para {rotuloMes(mesAtual + "-01")}
            </button>
          )}

          {/*
            Filtro zerado fica visível, mas não clicável.

            "Hoje 0" e "Atrasadas 0" tinham o mesmo peso de "Pagas 7", e
            clicar levava a uma lista vazia — o filtro prometia um recorte e
            entregava nada. Um beco sem saída com aparência de caminho, e
            depois de topar com dois deles a pessoa passa a desconfiar de
            todos.

            Apagado em vez de escondido: sumir e voltar faria a fileira dançar
            a cada virada de mês, e "não há atrasadas" também é resposta — é
            justamente a que se quer ver. A contagem já estava ali; faltava
            usá-la para decidir se a opção está viva.

            O filtro em uso escapa da regra: se o mês virar e o recorte atual
            zerar, desabilitar o botão aceso deixaria a tela sem como sair
            dele.
          */}
          {/* No celular a fileira rola de lado em vez de quebrar em três
              linhas — eram ~120px de chips antes da primeira conta. */}
          {/* Num trilho só, como as abas do estilo clean: o escolhido cheio,
              os outros soltos dentro. */}
          <div className="sem-barra flex max-w-full gap-1 overflow-x-auto rounded-full border border-[var(--a-line)] bg-ink-800 p-1">
            {FILTROS.map((f) => {
              const vazio = contagens[f.v] === 0 && filtro !== f.v;
              return (
                <button
                  key={f.v}
                  onClick={() => setFiltro(f.v)}
                  disabled={vazio}
                  aria-label={vazio ? `${f.label}: nenhuma` : undefined}
                  className={cx(
                    "h-7 shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors",
                    filtro === f.v
                      ? "bg-brand-500 bg-[image:var(--a-degrade)] text-on-brand"
                      : vazio
                        ? "cursor-default text-fg-mute/45"
                        : "text-fg-mute hover:bg-fg/[0.06] hover:text-fg-dim"
                  )}
                >
                  {f.label}
                  <span className="ml-1.5 opacity-60 tnum">
                    {contagens[f.v]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-[18px] pb-3.5 pt-3">
          <div className="relative min-w-0 flex-1 sm:min-w-[180px]">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-mute"
            />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar conta..."
              aria-label="Buscar conta"
              className="pl-9"
            />
          </div>
          {/* A largura mora num invólucro: no próprio Select ela brigava com o
              `w-full` da base, e no celular o seletor ocupava a linha inteira,
              escondendo a busca embaixo dele. */}
          <div className="w-[44%] shrink-0 sm:w-[196px]">
            <Select
              value={ordem}
              onChange={(e) => setOrdem(e.target.value as Ordem)}
              aria-label="Ordenar por"
            >
              {ORDENS.map((o) => (
                <option key={o.v} value={o.v}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {filtradas.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-[14px] bg-ink-800 text-fg-mute">
              <Wallet size={19} />
            </div>
            <p className="text-[13.5px] font-semibold text-fg-dim">
              {rows.length ? "Nada neste filtro" : "Nenhuma conta cadastrada"}
            </p>
            <p className="mt-1 max-w-[330px] text-xs text-fg-mute">
              {rows.length
                ? "Troque o filtro ou limpe a busca."
                : "Lance suas contas para acompanhar vencimentos e totais."}
            </p>
            {!rows.length && (
              <Button variant="primary" size="sm" className="mt-4" onClick={novo}>
                Nova conta
              </Button>
            )}
          </div>
        ) : (
          <div className="border-t border-line-soft">
            <p className="px-[18px] pt-3 text-[11.5px] font-semibold text-fg-mute">
              {filtradas.length} conta{filtradas.length === 1 ? "" : "s"}
              {dia ? ` em ${dataCurta(dia)}` : ` em ${nomeMes}`}
            </p>
            {grupos.map((g) => {
              const aberto = !fechados.has(g.titulo);
              const soma = g.itens.reduce((t, b) => t + b.amount, 0);
              return (
                <section key={g.titulo}>
                  <h2>
                    <button
                      onClick={() => alternarGrupo(g.titulo)}
                      aria-expanded={aberto}
                      className="flex w-full items-center gap-2 px-[18px] pb-1.5 pt-4 text-left transition-colors hover:bg-ink-800/60"
                    >
                      <ChevronRight
                        size={13}
                        className={cx(
                          "shrink-0 text-fg-mute transition-transform",
                          aberto && "rotate-90"
                        )}
                      />
                      <span className={cx("text-[13px] font-semibold", g.tom)}>
                        {g.titulo}
                      </span>
                      <span className="rounded-full bg-ink-800 px-2 py-0.5 text-[11px] font-semibold text-fg-mute tnum">
                        {g.itens.length}
                      </span>
                      <span className="ml-auto text-[12px] font-semibold text-fg-mute tnum">
                        {brl(soma)}
                      </span>
                    </button>
                  </h2>
                  {aberto && (
                    <ul className="px-2.5 pb-1">
                      {g.itens.map((b) => (
                        <Linha
                          key={b.id}
                          b={b}
                          atrasada={atrasada(b)}
                          onAlternar={() => alternar(b)}
                          onAbater={() => setAbatendo(b)}
                          onEditar={() => editar(b)}
                          onExcluir={() => excluir(b)}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
            <div className="mt-1 flex items-baseline justify-between border-t border-line-soft px-[18px] py-3.5">
              <span className="text-[12px] text-fg-mute">
                Soma do filtro
                {/*
                  O aviso de incompleto anda junto com a soma, e não num canto
                  da tela: um total sem ressalva parece fechado, e quem planeja
                  em cima dele planeja errado.
                */}
                {semValorNoFiltro > 0 && (
                  <span className="ml-1.5 font-semibold text-warn">
                    +{semValorNoFiltro} sem valor
                  </span>
                )}
              </span>
              <span className="text-[16px] font-bold tracking-[-0.02em] tnum">
                {brl(somaFiltro)}
              </span>
            </div>
          </div>
        )}
      </Card>

      {/* -------------------- calendário, cartões e categorias -------------------- */}
      {/*
        Duas colunas: à esquerda, estreita, o calendário com os cartões
        embaixo; à direita, os dois gráficos por categoria.

        O calendário tem dias quadrados (`aspect-square`), então a altura dele
        acompanha a largura: na metade da tela cada dia virava um quadrado de
        120px e o cartão passava de 750px de altura — "muito grande", nas
        palavras dele. Preso em 340px ele volta ao tamanho de um calendário.
        As duas colunas terminam na mesma linha. Com cada uma na altura do
        próprio conteúdo sobrava um vão embaixo dos cartões — a coluna dos
        gráficos é mais alta, e quanto ela mede depende de quantas categorias
        o mês tem. Agora o último cartão de cada coluna completa a altura: no
        quadro de cartões o total desce para o rodapé e fica alinhado com o
        fim do gráfico ao lado; a sobra, que é de poucas dezenas de pixels,
        fica dentro do cartão em vez de virar buraco na página.
      */}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card className={cx(cartoes.length === 0 && "lg:flex-1")}>
            <Cabeca icone={<CalendarDays />} titulo="Calendário de pagamentos" sub="Escolha um dia para filtrar a lista" />
            <div className="px-[18px] pb-[18px] pt-3">
              <CalendarioPagamentos
                contas={rows}
                dia={dia}
                onDia={setDia}
                mes={mes}
                onMes={trocarMes}
              />
            </div>
          </Card>

          {/* Os cartões só aparecem quando existem: sem cartão cadastrado, uma
              moldura vazia só anunciaria um recurso que ninguém pediu. */}
          {cartoes.length > 0 && (
            <Card className="flex flex-col lg:flex-1">
              <Cabeca icone={<CreditCard />} titulo="Cartões" sub={`Fatura de ${rotuloMes(mes)}`} />
              <QuadroCartoes
                cartoes={cartoes}
                contas={doMes}
                onLancar={lancarFatura}
                onCriar={criarFatura}
              />
            </Card>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <Cabeca icone={<Tag />} titulo="Gastos por categoria" sub={`Vencimentos de ${nomeMes}`} />
            <div className="px-[18px] pb-[18px] pt-3">
              <ParticipacaoCategoria
                dados={porCategoria.map((c) => ({
                  categoria: c.categoria,
                  valor: c.total,
                }))}
                total={resumoMes.total}
              />
            </div>
          </Card>

          <Card className="lg:flex-1">
            <Cabeca
              icone={<Layers />}
              titulo="Pago vs pendente por categoria"
              sub={`Vencimentos de ${nomeMes}`}
            />
            <div className="px-[18px] pb-[18px] pt-3">
              <PagoPendenteCategoria dados={porCategoria} />
            </div>
          </Card>
        </div>
      </div>


      {/* ------------------------------ modal ------------------------------ */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Editar conta" : "Nova conta"}
        sub="Vencimento, valor e categoria."
        /* Painel à direita, como a referência abre um item, com o resumo da
           conta no topo. Pedido dele. */
        size="lg"
        topo={
          <ResumoDaConta
            descricao={form.description}
            valor={valorDigitado(form.amount)}
            vencimento={form.due_date}
            pago={form.status === "paid"}
            tipo={NOME_DO_TIPO[tipoDaConta(form)]}
            categoria={form.category}
            parcela={
              form.parcelado ? `${form.installment_no}/${form.installment_total}` : null
            }
          />
        }
        footer={
          <>
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button variant="primary" onClick={salvar} disabled={busy}>
              {busy ? "Salvando..." : "Salvar"}
            </Button>
          </>
        }
      >
        <form onSubmit={salvar} className="flex flex-col gap-3.5">
          <Field label="Descrição">
            <Input
              autoFocus
              value={form.description}
              onChange={(e) => {
                const description = e.target.value;
                /*
                 * O palpite acompanha a digitação e para no instante em que a
                 * pessoa mexe no select. Sem esse freio, terminar de digitar
                 * depois de escolher a categoria desfaria a escolha.
                 */
                if (form.categoriaEscolhida) {
                  setForm({ ...form, description });
                  return;
                }
                /*
                 * Sem correspondência, volta para o padrão em vez de manter o
                 * palpite anterior: digitar "Perfumes" e depois trocar por algo
                 * que não casa deixava "Cuidados Pessoais" no campo, sem a dica
                 * e sem ninguém ter escolhido — um palpite velho virava a
                 * categoria da conta nova.
                 */
                const palpite = sugerirCategoria(description, categorias.nomes);
                setForm({
                  ...form,
                  description,
                  category: palpite ?? CATEGORIA_PADRAO,
                });
              }}
              placeholder="Aluguel do escritório"
            />
          </Field>


          {/*
            O TIPO da conta, numa escolha so, logo depois do nome.

            Eram quatro caixas soltas no fim do formulario -- Conta fixa, O
            valor muda todo mes, Conta abatida, Parcelada -- cada uma com um
            texto de tamanho e peso diferentes, e travas escondidas entre
            elas (parcelada desligava a fixa). Nos dados dele as 17 contas
            caem em quatro formas, todas de um tipo so: 12 fixas, 3 fixas
            de cartao com valor variavel, 1 parcelada e 1 avulsa. Entao e
            um tipo, e nao quatro interruptores; "o valor muda todo mes"
            virou ajuste DE DENTRO da fixa, que e o unico lugar onde ele
            aparece.

            Vem antes do valor porque muda o que os campos significam: na
            abatida o vencimento vira data de referencia, na parcelada o
            valor pode ser o total a dividir.
          */}
          <div>
            <Segmented
              value={tipoDaConta(form)}
              onChange={(t) =>
                setForm({
                  ...form,
                  recurring: t === "fixa",
                  parcelado: t === "parcelada",
                  abatida: t === "abatida",
                })
              }
              options={[
                { value: "unica", label: "Única" },
                { value: "fixa", label: "Fixa" },
                { value: "parcelada", label: "Parcelada" },
                { value: "abatida", label: "Abatida" },
              ]}
            />
            <p
              className={cx(
                "mt-1.5 text-[11.5px]",
                editing?.recurring && !form.recurring ? "text-warn" : "text-fg-mute"
              )}
            >
              {editing?.recurring && !form.recurring
                ? "Deixar de ser fixa encerra a série: o próximo mês não é mais lançado."
                : DICA_DO_TIPO[tipoDaConta(form)]}
            </p>
          </div>

          <div className="flex flex-col gap-3.5 border-t border-line-soft pt-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field label="Valor (R$)">
                <Input
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="1500,00"
                />
              </Field>
              <Field
                label={form.abatida ? "Data de referência" : "Vencimento"}
                hint={
                  form.abatida
                    ? "Conta abatida não tem vencimento; serve só para ordenar."
                    : undefined
                }
              >
                <SeletorDeData
                  value={form.due_date}
                  onChange={(due_date) => setForm({ ...form, due_date })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <Field
                label="Categoria"
                hint={
                  !editing &&
                  !form.categoriaEscolhida &&
                  sugerirCategoria(form.description, categorias.nomes) ===
                    form.category
                    ? "sugerida pela descrição · troque se quiser"
                    : undefined
                }
              >
                <Select
                  value={form.category}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category: e.target.value,
                      categoriaEscolhida: true,
                    })
                  }
                >
                  {/* a categoria da conta em edição pode não estar mais na lista,
                      se foi excluída; incluí-la evita o select cair no primeiro
                      item e trocar a categoria sem a pessoa pedir.

                      O `form.category &&` é a trava contra a linha em branco:
                      conta sem categoria entrava aqui como uma opção vazia no
                      topo da lista — um item clicável que não diz nada. */}
                  {(!form.category || categorias.nomes.includes(form.category)
                    ? categorias.nomes
                    : [form.category, ...categorias.nomes]
                  ).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Status">
                <Select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as BillStatus })
                  }
                >
                  <option value="pending">Em aberto</option>
                  <option value="paid">Paga</option>
                </Select>
              </Field>
            </div>

            {/* O que cada tipo pede a mais, logo embaixo do valor e da data,
                que e a que se refere. */}
            {tipoDaConta(form) === "fixa" && (
              <div className="rounded-[14px] bg-ink-800 p-3.5">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={form.valorVariavel}
                    onChange={(e) =>
                      setForm({ ...form, valorVariavel: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-[var(--a)]"
                  />
                  <span className="text-sm text-fg-dim">
                    <span className="font-semibold text-fg">
                      O valor muda todo mês
                    </span>
                    <span className="mt-0.5 block text-[11.5px] text-fg-mute">
                      Fatura de cartão, luz, água. Todo mês a conta nasce vazia
                      esperando o valor, em vez de repetir o do mês passado.
                    </span>
                  </span>
                </label>

                {form.valorVariavel && (
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-line-soft pt-3 sm:grid-cols-2">
                    <Field label="Cartão (opcional)">
                      <Select
                        value={form.cartaoId}
                        onChange={(e) => {
                          const id = e.target.value;
                          const c = cartoes.find((x) => x.id === id);
                          /* Escolher o cartão preenche o dia do fechamento: é
                             dado que já existe na ficha dele, e redigitar seria
                             só chance de divergir. */
                          setForm({
                            ...form,
                            cartaoId: id,
                            fechaDia: c ? String(c.fecha_dia) : form.fechaDia,
                          });
                        }}
                      >
                        <option value="">Nenhum</option>
                        {cartoes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nome}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Fecha dia">
                      <Input
                        type="number"
                        min={1}
                        max={31}
                        value={form.fechaDia}
                        onChange={(e) =>
                          setForm({ ...form, fechaDia: e.target.value })
                        }
                        placeholder="1"
                      />
                    </Field>
                    <p className="text-[11.5px] leading-relaxed text-fg-mute sm:col-span-2">
                      {cartoes.length === 0 ? (
                        <>
                          Nenhum cartão cadastrado ainda —{" "}
                          <Link
                            href="/contas/cartoes"
                            className="font-semibold text-brand-400 hover:underline"
                          >
                            cadastre em Meus cartões
                          </Link>
                          . O dia do fechamento também pode ser digitado aqui.
                        </>
                      ) : (
                        "A partir do dia do fechamento, o Início cobra o valor. Em branco, cobra assim que a conta existe."
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}
            {tipoDaConta(form) === "abatida" && (
              <Field label="Já abatido (R$)" hint="Depois, use o botão Abater na lista para somar cada pagamento.">
                <Input
                  inputMode="decimal"
                  value={form.paid_amount}
                  onChange={(e) =>
                    setForm({ ...form, paid_amount: e.target.value })
                  }
                  placeholder="0,00"
                />
              </Field>
            )}
            {tipoDaConta(form) === "parcelada" && (
              <div className="rounded-[14px] bg-ink-800 p-3.5">
                {!editing && (
                  <div className="mb-3.5">
                    <span className="mb-1.5 block text-[12.5px] font-medium text-fg-dim">
                      O valor de R$ {form.amount || "0,00"} é
                    </span>
                    <div className="flex gap-1.5">
                      {[
                        { v: false, label: "de cada parcela" },
                        { v: true, label: "o total a dividir" },
                      ].map((op) => (
                        <button
                          key={String(op.v)}
                          type="button"
                          onClick={() => setForm({ ...form, valorTotal: op.v })}
                          className={cx(
                            "h-8 flex-1 rounded-full px-3 text-[12px] font-semibold transition-colors",
                            form.valorTotal === op.v
                              ? "bg-brand-500 text-on-brand"
                              : "bg-ink-750 text-fg-mute hover:text-fg-dim"
                          )}
                        >
                          {op.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <Field label="Parcela">
                  <Input
                    type="number"
                    min={1}
                    value={form.installment_no}
                    onChange={(e) =>
                      setForm({ ...form, installment_no: Number(e.target.value) })
                    }
                  />
                </Field>
                  <Field label="De">
                    <Input
                      type="number"
                      min={1}
                      value={form.installment_total}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          installment_total: Number(e.target.value),
                        })
                      }
                    />
                  </Field>
                </div>

                {!editing && (
                  <div className="mt-3.5">
                    <span className="mb-1.5 block text-[12.5px] font-medium text-fg-dim">
                      Datas e valores
                    </span>
                    <div className="flex gap-1.5">
                      {[
                        { v: "iguais" as const, label: "iguais todo mês" },
                        { v: "variaveis" as const, label: "ajustar cada uma" },
                      ].map((op) => (
                        <button
                          key={op.v}
                          type="button"
                          onClick={() => trocarModoParcelas(op.v)}
                          className={cx(
                            "h-8 flex-1 rounded-full px-3 text-[12px] font-semibold transition-colors",
                            form.modoParcelas === op.v
                              ? "bg-brand-500 text-on-brand"
                              : "bg-ink-750 text-fg-mute hover:text-fg-dim"
                          )}
                        >
                          {op.label}
                        </button>
                      ))}
                    </div>
                    {pediuAjuste && oQueFaltaParaAjustar(form, MAX_PARCELAS) && (
                      <p role="status" className="mt-1.5 text-[11.5px] font-medium text-warn">
                        {oQueFaltaParaAjustar(form, MAX_PARCELAS)}
                      </p>
                    )}
                  </div>
                )}

                {!editing &&
                  form.modoParcelas === "variaveis" &&
                  form.parcelas.length > 0 && (
                    <EditorParcelas
                      parcelas={form.parcelas}
                      de={Number(form.installment_no)}
                      onChange={(novas) => {
                        /* A data da 1ª parcela é o vencimento: muda os dois. */
                        const g = editarGrade(
                          form.parcelas,
                          novas,
                          form.parcelasEditadas,
                          form.due_date
                        );
                        setForm({
                          ...form,
                          parcelas: g.parcelas,
                          parcelasEditadas: g.editadas,
                          due_date: g.vencimento,
                        });
                      }}
                      onRecalcular={() => trocarModoParcelas("variaveis", true)}
                    />
                  )}

                {/* Prévia do que será criado: quantas linhas, com que valor e
                    em que meses. É a única forma de conferir antes de gravar
                    dez lançamentos de uma vez. */}
                {!editing && form.modoParcelas === "iguais" && previaParcelas && (
                  <p className="mt-3.5 rounded-[12px] bg-brand-500/10 px-3 py-2.5 text-[11.5px] leading-relaxed text-fg-dim">
                    Vão ser criados{" "}
                    <span className="font-bold text-fg tnum">
                      {previaParcelas.quantas}
                    </span>{" "}
                    {previaParcelas.quantas === 1 ? "lançamento" : "lançamentos"} de{" "}
                    <span className="font-bold text-fg tnum">
                      {previaParcelas.rotuloValor}
                    </span>
                    , de{" "}
                    <span className="font-bold text-fg">{previaParcelas.doMes}</span>{" "}
                    a <span className="font-bold text-fg">{previaParcelas.aoMes}</span>.
                    <span className="mt-1 block">
                      {previaParcelas.parcial ? "Somam" : "Soma"}{" "}
                      <span className="font-bold text-fg tnum">
                        {brl(previaParcelas.soma)}
                      </span>
                      {previaParcelas.diaCurto && (
                        <>
                          {" "}
                          · nos meses sem dia {previaParcelas.dia}, cai no último
                          dia
                        </>
                      )}
                      .
                    </span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-line-soft pt-4">
            <Field label="Observações">
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Boleto no e-mail, pagar via PIX..."
              />
            </Field>
          </div>

          {err && (
            <p className="rounded-[14px] bg-neg/12 px-3.5 py-3 text-xs font-medium text-neg">
              {err}
            </p>
          )}
        </form>
      </Modal>

      <GerenciarCategorias
        aberto={gerindoCategorias}
        onFechar={() => setGerindoCategorias(false)}
        supabase={supabase}
        estado={categorias}
        usoPorNome={usoPorCategoria}
        onMudou={load}
      />

      <AbaterModal
        conta={abatendo}
        onFechar={() => setAbatendo(null)}
        onAbater={abater}
        ocupado={emLote}
      />

      {confirm.node}
      {notice.node}
    </div>
  );
}

/* ------------------------------ peças ------------------------------ */

/** O cabeçalho de cartão da referência: título em letra normal e o subtítulo. */
/**
 * Um dos quatro cartões do topo: título, contexto pequeno, a seta que leva à
 * lista já filtrada e o número com o seu desenho embaixo.
 */
function CartaoNumero({
  titulo,
  sub,
  rotuloAbrir,
  onAbrir,
  children,
}: {
  titulo: string;
  sub: string;
  rotuloAbrir: string;
  onAbrir: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex min-h-[188px] flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold text-fg">{titulo}</p>
          <p className="mt-0.5 truncate text-[12px] text-fg-mute">{sub}</p>
        </div>
        <button
          type="button"
          onClick={onAbrir}
          aria-label={rotuloAbrir}
          title={rotuloAbrir}
          className="-mr-1.5 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-fg-mute transition-colors hover:bg-fg/[0.08] hover:text-fg"
        >
          <ArrowUpRight size={15} />
        </button>
      </div>
      {children}
    </Card>
  );
}

/* O mesmo cabeçalho dos outros cartões (ícone no círculo), para os cartões
   de baixo do Financeiro não ficarem com cara de outra tela. */
function Cabeca({ titulo, sub, icone }: { titulo: string; sub?: string; icone?: React.ReactNode }) {
  return <CabecaDeCartao icone={icone} titulo={titulo} sub={sub} />;
}


function Linha({
  b,
  atrasada,
  onAlternar,
  onAbater,
  onEditar,
  onExcluir,
}: {
  b: Bill;
  atrasada: boolean;
  onAlternar: () => void;
  onAbater: () => void;
  onEditar: () => void;
  onExcluir: () => void;
}) {
  const d = daysUntil(b.due_date);
  const paga = b.status === "paid";
  const abatida = ehAbatida(b);
  /*
   * A situação numa pílula, como a coluna "Situação" do estilo clean. No
   * computador ela ganha coluna própria, de largura fixa, para os valores
   * ficarem alinhados; no telefone continua no texto de baixo, onde cabe.
   */
  const situacao: { tom: "pos" | "neg" | "warn" | "neutral"; texto: string } | null = paga
    ? { tom: "pos", texto: "Paga" }
    : abatida
      ? null
      : atrasada
        ? { tom: "neg", texto: `${Math.abs(d)}d em atraso` }
        : d === 0
          ? { tom: "warn", texto: "Vence hoje" }
          : d > 0 && d <= 7
            ? { tom: "warn", texto: `Vence em ${d}d` }
            : { tom: "neutral", texto: "Em aberto" };

  return (
    <li className="group flex items-center gap-3 rounded-[14px] px-3 py-2.5 transition-colors hover:bg-ink-800">
      <button
        onClick={onAlternar}
        aria-label={paga ? "Marcar em aberto" : "Marcar como paga"}
        className={cx(
          "grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md border-[1.8px] transition-colors",
          paga
            ? "border-pos bg-pos text-sobre-cor"
            : "border-ink-600 text-transparent hover:border-brand-500"
        )}
      >
        <CheckCircle2 size={13} />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "truncate text-[13.5px] font-semibold",
            paga && "text-fg-mute line-through"
          )}
        >
          {b.description}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-fg-mute">
          <span className="tnum">
            {abatida ? "sem data" : dataCurta(b.due_date)}
          </span>
          <span className="opacity-40">·</span>
          <span>{b.category}</span>
          {b.installment_total != null && (
            <span className="rounded-full bg-brand-500/12 px-1.5 font-semibold text-brand-400 tnum">
              {b.installment_no}/{b.installment_total}
            </span>
          )}
          {abatida && (
            <span className="inline-flex items-center gap-1 rounded-full bg-warn/12 px-1.5 font-semibold text-warn">
              <HandCoins size={9} />
              abatida
            </span>
          )}
          {b.recurring && (
            <span className="inline-flex items-center gap-1 rounded-full bg-ink-750 px-1.5 font-semibold">
              <Repeat2 size={9} />
              recorrente
            </span>
          )}
          {!paga && atrasada && (
            <span className="inline-flex items-center gap-1 font-bold text-neg sm:hidden">
              <AlertCircle size={10} />
              {Math.abs(d)}d em atraso
            </span>
          )}
          {!paga && d === 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-warn sm:hidden">
              <Clock size={10} />
              vence hoje
            </span>
          )}
          {!paga && !abatida && d > 0 && d <= 7 && (
            <span className="font-bold text-warn sm:hidden">em {d}d</span>
          )}
        </div>
        {abatida && <ProgressoAbatida conta={b} />}
      </div>

      {/*
        "a informar" no lugar de R$ 0,00.

        São coisas diferentes e não podem ter a mesma cara: R$ 0,00 é uma
        fatura sem compras, e "a informar" é uma fatura que fechou e ninguém
        digitou ainda. Escrever zero nas duas faria o total do mês parecer
        completo quando não está. Ver `semValorAinda` em lib/types.
      */}
      <span className="hidden w-[118px] shrink-0 justify-center sm:flex">
        {situacao && (
          <Badge tone={situacao.tom} ponto>
            {situacao.texto}
          </Badge>
        )}
      </span>

      {semValorAinda(b) ? (
        <span className="shrink-0 rounded-full bg-warn/15 px-2.5 py-1 text-[11.5px] font-bold text-warn sm:min-w-[104px] sm:text-center">
          a informar
        </span>
      ) : (
        <span
          className={cx(
            "shrink-0 text-right text-[14.5px] font-bold tracking-[-0.02em] tnum sm:min-w-[104px]",
            atrasada && "text-neg",
            paga && "text-fg-mute"
          )}
        >
          {brl(b.amount)}
        </span>
      )}

      <div className="flex shrink-0 items-center gap-0.5 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100">
        {abatida && !paga && (
          <button
            onClick={onAbater}
            aria-label={`Abater pagamento de ${b.description}`}
            title="Abater pagamento"
            className="grid h-7 w-7 place-items-center rounded-lg text-warn transition-colors hover:bg-warn/15"
          >
            <HandCoins size={14} />
          </button>
        )}
        {/* Abater fica de fora do menu de proposito: tem cor propria e e a
            acao principal de conta abatida. O menu e para o que so se
            distinguia lendo o balaozinho -- editar e excluir. */}
        <MenuSuspenso
          rotulo={`Ações de ${b.description}`}
          itens={[
            { rotulo: "Editar", icone: <Pencil size={14} />, aoEscolher: onEditar },
            {
              rotulo: "Excluir",
              icone: <Trash2 size={14} />,
              aoEscolher: onExcluir,
              perigo: true,
            },
          ]}
        />
      </div>
    </li>
  );
}
