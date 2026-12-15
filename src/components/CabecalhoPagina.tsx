import * as React from "react";

import { cx } from "./ui";

/**
 * Um número do topo da tela, numa pílula: "(ícone) 68 links".
 *
 * Foi cartão (ícone e rótulo em cima, número embaixo), e numa tela larga
 * cada um virava uma caixa enorme com um número perdido no canto. Ele
 * escolheu a pílula: o número é detalhe da tela, não o assunto dela.
 *
 * O número vem antes do rótulo ("8 abertas"). Quando o valor é uma palavra
 * ("Confirmado", "ago. de 2026"), `rotuloAntes` inverte: "E-mail Confirmado".
 */
export function Kpi({
  icone,
  valor,
  rotulo,
  selo,
  tom,
  rotuloAntes = false,
}: {
  icone: React.ReactNode;
  valor: React.ReactNode;
  rotulo: string;
  selo?: React.ReactNode;
  /** "neg" pinta o número e o círculo de vermelho: atrasada, vencida. */
  tom?: "neg";
  rotuloAntes?: boolean;
}) {
  return (
    <div className="inline-flex min-w-0 max-w-full items-center gap-2.5 rounded-full border border-[var(--vidro-borda)] bg-[var(--vidro)] py-1.5 pl-1.5 pr-4 shadow-[var(--vidro-sombra)]">
      <span
        aria-hidden
        className={cx(
          "grid h-7 w-7 shrink-0 place-items-center rounded-full [&>svg]:h-3.5 [&>svg]:w-3.5",
          tom === "neg" ? "bg-neg/12 text-neg" : "bg-ink-800 text-fg-dim"
        )}
      >
        {icone}
      </span>
      {rotuloAntes && (
        <span className="shrink-0 text-[13px] text-fg-mute first-letter:uppercase">{rotulo}</span>
      )}
      <b
        className={cx(
          "numero min-w-0 truncate",
          rotuloAntes ? "text-[15px] font-medium" : "text-[20px]",
          tom === "neg" && "text-neg"
        )}
      >
        {valor}
      </b>
      {!rotuloAntes && <span className="shrink-0 text-[13px] text-fg-mute">{rotulo}</span>}
      {selo}
    </div>
  );
}

/**
 * O título da tela e os números dela.
 *
 * `contents`: os filhos daqui viram filhos de quem chama, que nas telas é a
 * fileira com o título à esquerda e os botões à direita. Assim o título fica
 * na frente (`order-first`), os botões continuam ao lado dele e a fileira de
 * pílulas desce para uma linha inteira só dela (`order-last`, largura toda),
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
        <div className="order-last flex w-full flex-wrap items-center gap-2">
          {children}
        </div>
      )}
    </div>
  );
}
