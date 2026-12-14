import * as React from "react";

import { cx } from "./ui";

/**
 * Um número do topo da tela, num cartão.
 *
 * O cartão de número do estilo clean (Matheus Mongarde, ZapFlow OS), que ele
 * pediu para o app: ícone num círculo e o rótulo em cima, o número grande e
 * leve embaixo e, quando há, o selo de alerta ao lado. Era um círculo de vidro
 * solto ao lado do título; virar cartão dá a cada número o seu lugar.
 */
export function Kpi({
  icone,
  valor,
  rotulo,
  selo,
  tom,
}: {
  icone: React.ReactNode;
  valor: React.ReactNode;
  rotulo: string;
  selo?: React.ReactNode;
  /** "neg" pinta o número e o círculo de vermelho: atrasada, vencida. */
  tom?: "neg";
}) {
  return (
    <div className="card flex min-w-0 flex-col gap-2.5 px-4 py-3.5">
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={cx(
            "grid h-7 w-7 shrink-0 place-items-center rounded-full [&>svg]:h-3.5 [&>svg]:w-3.5",
            tom === "neg" ? "bg-neg/12 text-neg" : "bg-ink-800 text-fg-dim"
          )}
        >
          {icone}
        </span>
        <span className="line-clamp-2 block text-[12.5px] font-medium leading-tight text-fg-mute first-letter:uppercase">
          {rotulo}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <b className={cx("numero text-[24px]", tom === "neg" && "text-neg")}>{valor}</b>
        {selo}
      </span>
    </div>
  );
}

/**
 * O título da tela e os números dela.
 *
 * `contents`: os filhos daqui viram filhos de quem chama, que nas telas é a
 * fileira com o título à esquerda e os botões à direita. Assim o título fica
 * na frente (`order-first`), os botões continuam ao lado dele e a fileira de
 * cartões desce para uma linha inteira só dela (`order-last`, largura toda),
 * como no estilo clean -- sem precisar reescrever o cabeçalho de cada tela.
 * Numa tela que não põe nada ao lado, os dois só empilham.
 */
export function TituloComNumeros({
  titulo,
  children,
  className,
}: {
  titulo: React.ReactNode;
  /** Os `<Kpi>`. */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("contents", className)}>
      <h1 className="titulo-pagina order-first min-w-0">{titulo}</h1>
      {children && (
        <div className="order-last grid w-full grid-cols-2 gap-3 [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1 sm:grid-cols-[repeat(auto-fill,minmax(190px,240px))]">
          {children}
        </div>
      )}
    </div>
  );
}
