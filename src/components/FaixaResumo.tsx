import * as React from "react";

import { cx } from "./ui";

/**
 * A faixa de números do topo das telas de Crescimento.
 *
 * Mesmo desenho do `Kpi` (CabecalhoPagina): uma pílula com ícone no círculo,
 * o número e o rótulo. Antes era um cartão só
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
    /* Pílulas, como os números das outras telas (`Kpi`): ícone, o número, o
       rótulo e, mais apagado, o detalhe -- que em Aulas e Leitura carrega o
       "mudar" da meta, então ele continua aqui dentro. */
    <div className={cx("flex flex-wrap items-center gap-2", className)}>
      {itens.map((it) => (
        <div
          key={it.rotulo}
          className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-full border border-[var(--vidro-borda)] bg-[var(--vidro)] py-1.5 pl-1.5 pr-4 shadow-[var(--vidro-sombra)]"
        >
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
          <b className={cx("numero shrink-0 text-[20px]", it.tom === "pos" ? "text-pos" : "text-fg")}>
            {it.valor}
          </b>
          <span className="shrink-0 text-[13px] text-fg-mute">
            {it.rotulo.charAt(0).toLocaleLowerCase("pt-BR") + it.rotulo.slice(1)}
          </span>
          {it.detalhe && (
            <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-fg-mute/80">
              <span aria-hidden className="opacity-50">·</span>
              {it.detalhe}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
