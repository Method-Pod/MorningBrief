import * as React from "react";

import { cx } from "./ui";

/**
 * A faixa de números do topo das telas de Crescimento.
 *
 * Mesmo desenho do `Kpi` (CabecalhoPagina): cartão sólido, ícone num círculo
 * e rótulo em cima, o número grande e leve embaixo. Antes era um cartão só
 * com rótulo e número em negrito, e Hábitos, Aulas e Leitura ficavam com
 * cara de outro app ao lado de Demandas e Calendário.
 *
 * O NÚMERO vai em tinta de texto. Cor só quando ela diz alguma coisa — meta
 * batida em verde —, e nunca para enfeitar.
 */

export type ItemResumo = {
  rotulo: string;
  valor: React.ReactNode;
  /** O ícone do círculo, como nos cartões de número das outras telas. */
  icone?: React.ReactNode;
  /** Uma linha pequena embaixo do número: "de 5 ativos", "mudar a meta". */
  detalhe?: React.ReactNode;
  tom?: "pos";
};

export function FaixaResumo({
  itens,
  className,
}: {
  itens: ItemResumo[];
  className?: string;
}) {
  return (
    <div
      className={cx(
        "grid grid-cols-2 gap-3 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1 sm:grid-cols-[repeat(auto-fill,minmax(190px,240px))]",
        className
      )}
    >
      {itens.map((it) => (
        <div key={it.rotulo} className="card flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
          <span className="flex min-w-0 items-center gap-2.5">
            {it.icone && (
              <span
                aria-hidden
                className={cx(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full [&>svg]:h-3.5 [&>svg]:w-3.5",
                  it.tom === "pos" ? "bg-pos/12 text-pos" : "bg-ink-800 text-fg-dim"
                )}
              >
                {it.icone}
              </span>
            )}
            <span className="line-clamp-2 block text-[12.5px] font-medium leading-tight text-fg-mute first-letter:uppercase">
              {it.rotulo}
            </span>
          </span>
          <span className="min-w-0">
            <b className={cx("numero block text-[24px]", it.tom === "pos" ? "text-pos" : "text-fg")}>
              {it.valor}
            </b>
            {it.detalhe && (
              <span className="mt-1.5 block text-[12px] text-fg-mute">{it.detalhe}</span>
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
