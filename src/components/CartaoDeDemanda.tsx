"use client";

import * as React from "react";
import {
  ArrowRight,
  Pencil,
  Repeat2,
  Trash2,
  Archive,
} from "@/components/icones";

import { Badge, cx } from "@/components/ui";
import { MenuSuspenso } from "@/components/MenuSuspenso";
import { ChipsDeLink } from "@/components/Links";
import { ListaDeItens, ProgressoChecklist } from "@/components/Checklist";
import { dateBR, daysUntil, horaCurta, todayISO } from "@/lib/format";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  type Priority,
  type Task,
  type TaskItem,
  type TaskStatus,
} from "@/lib/types";

/**
 * O cartão de uma demanda no quadro.
 *
 * Mora em arquivo próprio desde que virou a peça que mais muda de desenho:
 * dentro de uma página de mil e novecentas linhas, não dava para abri-lo numa
 * bancada e olhar. Agora dá — e olhar é a única forma de conferir desenho.
 */

/** As colunas, na ordem em que a demanda anda. */
export const COLUNAS_DO_QUADRO: TaskStatus[] = ["todo", "doing", "review", "done"];

/**
 * A escala de prioridade, do mais quieto ao mais alto.
 *
 * Quatro degraus que sobem: contorno, cinza cheio, ambar, vermelho. Antes
 * eram quatro cores sem ordem entre si -- e a do meio era o roxo do app, o
 * mesmo que diz "isto esta selecionado". Como media e o padrao, a maioria
 * dos cartoes vinha com a cor mais forte da fila no rodape.
 */
export const TONE: Record<Priority, "baixa" | "media" | "alta" | "urgente"> = {
  low: "baixa",
  medium: "media",
  high: "alta",
  urgent: "urgente",
};

/**
 * O tom do selo de prioridade de UMA demanda.
 *
 * Função, e não o mapa direto, porque há uma regra além da escala: concluída
 * não tem urgência, e a prioridade dela vira cinza. Essa regra vivia só no
 * cartão do quadro, e a mesma demanda concluída aparecia cinza no quadro e
 * vermelha na lista. Com um lugar só, as três visões não têm como discordar.
 */
export const tomDaPrioridade = (t: Pick<Task, "status" | "priority">) =>
  /* Urgente fica vermelho mesmo concluída, a pedido dele ("pode deixar
     vermelho como era"): é o único degrau que continua dizendo algo depois
     de feito -- que aquilo foi urgente. Os outros esfriam para cinza. */
  t.status === "done" && t.priority !== "urgent"
    ? ("neutral" as const)
    : TONE[t.priority];


/**
 * A voz dos fatos do rodapé: mesmo tamanho, mesma tinta, mesma caixa.
 *
 * Uma constante e não três classes soltas porque o defeito que ela conserta
 * era justamente a divergência — cliente em 10px, link em 10px colorido, data
 * em 10px com outra cor. Com um valor só, não há como voltar a divergir sem
 * perceber.
 */
/* Altura de linha 1,5 e sem recuo vertical: da a mesma altura de antes
   (15px) sem cortar letra. Com `leading-none` o "p" e o "g" dos nomes de
   projeto saiam cortados; ver `truncate-livre` no globals.css. */
export const FATO =
  "inline-flex items-center gap-1 rounded-md px-1 text-[11px] leading-[1.5]";

export function CartaoDeDemanda({
  t,
  itens,
  onAlternarItem,
  marcando,
  onPointerDown,
  onEdit,
  onDelete,
  onArchive,
  onAdvance,
  onClient,
  indice,
}: {
  t: Task;
  itens: TaskItem[];
  onAlternarItem: (i: TaskItem) => void;
  marcando: string | null;
  onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Guarda a demanda na visão Arquivadas. */
  onArchive: () => void;
  onAdvance: () => void;
  onClient: (c: string) => void;
  /** Posição na coluna, para a entrada em cascata. */
  indice: number;
}) {
  const feitos = itens.filter((i) => i.done).length;
  const late = t.status !== "done" && t.due_date && daysUntil(t.due_date) < 0;
  const isToday = t.due_date?.slice(0, 10) === todayISO();
  /*
   * O prazo como pílula, como no cartão do estilo clean: a cor diz a situação
   * antes de ler a data. Atrasada no vermelho (com quantos dias), hoje no
   * âmbar, concluída no verde (com quando foi feita), o resto neutro.
   */
  const hora = horaCurta(t.due_time);
  const prazo: { tom: "neg" | "warn" | "pos" | "neutral"; texto: string } | null =
    t.status === "done"
      ? { tom: "pos", texto: quandoFeita(t.completed_at) }
      : !t.due_date
        ? null
        : late
          ? { tom: "neg", texto: `atrasada ${-daysUntil(t.due_date)}d` }
          : isToday
            ? { tom: "warn", texto: hora ? `hoje · ${hora}` : "hoje" }
            : { tom: "neutral", texto: hora ? `${diaCurto(t.due_date)} · ${hora}` : diaCurto(t.due_date) };
  /* A coluna seguinte, para o menu dizer PARA ONDE vai em vez de "avançar".
     Na última não há para onde, e o item some. */
  const proxima = COLUNAS_DO_QUADRO[COLUNAS_DO_QUADRO.indexOf(t.status) + 1] ?? null;

  return (
    <div
      onPointerDown={onPointerDown}
      /* `--i` alimenta o atraso da cascata; `levanta` troca o realce de borda
         por um deslocamento de 2px, que o compositor resolve e que não empurra
         o conteúdo como mudar espessura de borda fazia. */
      style={{ "--i": indice } as React.CSSProperties}
      /* O cartão limpo do estilo clean: superfície quase sólida e só um
         toque da cor da coluna (`--tom`), para a etapa continuar legível sem
         o cartão inteiro tingido. Fora do quadro, sem `--tom`, é vidro puro. */
      className="group entra levanta cursor-grab rounded-[18px] border border-[var(--vidro-borda)] bg-[color-mix(in_srgb,var(--tom,transparent)_7%,var(--vidro-forte))] p-4 shadow-[inset_0_1px_0_var(--vidro-brilho),0_8px_22px_-16px_rgb(46_22_92/0.35)] active:cursor-grabbing"
    >
      <div className="flex items-start justify-between gap-1.5">
        <p
          className={cx(
            "min-w-0 flex-1 text-[14px] font-semibold leading-snug text-fg",
            t.status === "done" && "text-fg-mute line-through"
          )}
        >
          {t.title}
        </p>
        {/*
          Um ponto de entrada, e não três ícones: avançar, editar, arquivar e
          excluir no mesmo menu. `onPointerDown` parado aqui: o cartão inteiro é
          a alça do arrasto, e sem isto abrir o menu arrastava a demanda junto.
        */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="-mr-1 -mt-0.5 shrink-0 transition-opacity lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100"
        >
          <MenuSuspenso
            rotulo={`Ações de ${t.title}`}
            itens={[
              ...(proxima
                ? [
                    {
                      rotulo: `Mover para ${STATUS_LABEL[proxima]}`,
                      icone: <ArrowRight size={14} />,
                      aoEscolher: onAdvance,
                    },
                  ]
                : []),
              {
                rotulo: "Editar",
                icone: <Pencil size={14} />,
                aoEscolher: onEdit,
              },
              {
                rotulo: "Arquivar",
                icone: <Archive size={14} />,
                aoEscolher: onArchive,
              },
              {
                rotulo: "Excluir",
                icone: <Trash2 size={14} />,
                aoEscolher: onDelete,
                perigo: true,
              },
            ]}
          />
        </div>
      </div>

      {/* De quem é, logo abaixo do título e com a bolinha, como no estilo
          clean. Continua sendo o filtro: tocar mostra só aquele cliente. */}
      {t.client && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => onClient(t.client)}
          title={`Ver só ${t.client}`}
          className="mt-1 flex max-w-full items-center gap-1.5 rounded-md text-[12px] text-fg-mute transition-colors hover:text-brand-400"
        >
          <i aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-[var(--tom,var(--a))]" />
          <span className="truncate-livre">{t.client}</span>
        </button>
      )}

      {t.description && (
        <p className="mt-1.5 line-clamp-2 text-[11.5px] leading-relaxed text-fg-mute">
          {t.description}
        </p>
      )}

      {/*
        Checklist no próprio cartão, com o progresso acima. Marcar é um
        clique, sem abrir modal e sem salvar: o ciclo real é fazer um corte e
        riscar.
      */}
      {itens.length > 0 && (
        <div className="mt-2.5">
          <ProgressoChecklist feitos={feitos} total={itens.length} />
          <ListaDeItens
            itens={itens}
            onAlternar={onAlternarItem}
            ocupado={marcando}
          />
        </div>
      )}

      {/*
        O rodapé: o prazo e a prioridade em pílulas, e a procedência em voz
        baixa. O prazo é a pílula com bolinha (situação); a prioridade fica
        sem bolinha (juízo), para as duas não se confundirem.
      */}
      {(prazo || t.origin_id || t.priority) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line-soft pt-2.5">
          {prazo && (
            <Badge tone={prazo.tom} ponto className="tnum">
              {prazo.texto}
            </Badge>
          )}
          <Badge tone={tomDaPrioridade(t)}>{PRIORITY_LABEL[t.priority]}</Badge>
          {t.origin_id && (
            <span
              title="Gerada por uma recorrência"
              className="ml-auto text-[var(--recorrente-txt)]"
            >
              <Repeat2 size={12} />
            </span>
          )}
        </div>
      )}

      {/* Os links numa linha própria, lado a lado; cada um encolhe o nome com
          reticências quando falta largura, e o endereço inteiro está no
          `title`. */}
      {(t.links?.filter(Boolean).length ?? 0) > 0 && (
        <div className="mt-2 flex min-w-0 items-center gap-1.5">
          <ChipsDeLink links={t.links} max={2} tamanho="md" tom="mudo" />
        </div>
      )}
    </div>
  );
}

/** "feita hoje", "feita ontem" ou "feita 12/12". */
/* "amanhã", "18/12" ou "03/01/2027": o ano só aparece quando não é este.
   Antes saía "15/12/2026" sem horário e "15/12 · 14:00" com horário. */
function diaCurto(iso: string): string {
  if (daysUntil(iso) === 1) return "amanhã";
  return iso.slice(0, 4) === todayISO().slice(0, 4) ? dateBR(iso).slice(0, 5) : dateBR(iso);
}

function quandoFeita(em: string | null): string {
  if (!em) return "feita";
  const dia = new Date(em).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const d = daysUntil(dia);
  return d === 0 ? "feita hoje" : d === -1 ? "feita ontem" : `feita ${dateBR(dia).slice(0, 5)}`;
}
