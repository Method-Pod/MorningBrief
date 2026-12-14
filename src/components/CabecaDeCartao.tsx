import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "@/components/icones";

/**
 * O cabeçalho de um cartão: ícone num círculo, título e a seta para a tela.
 *
 * O desenho do estilo clean (Matheus Mongarde, ZapFlow OS) que ele escolheu
 * para o app: o círculo neutro diz de que é o cartão antes de ler o título, e
 * a seta ↗ no canto é a mesma porta em todo cartão. Em componente próprio
 * para o Início, o Financeiro e as outras telas usarem a MESMA peça -- eram
 * três cabeçalhos parecidos (Head, Cabeca e os escritos à mão).
 *
 * `rotuloLink` vira o balão e o nome para o leitor de tela ("ver todas",
 * "gerenciar"): a seta sozinha não diz para onde vai.
 */
export function CabecaDeCartao({
  icone,
  titulo,
  sub,
  href,
  rotuloLink,
  explicacao,
  children,
}: {
  icone?: React.ReactNode;
  titulo: React.ReactNode;
  sub?: React.ReactNode;
  href?: string;
  rotuloLink?: string;
  /** O botão de "como calculamos", ao lado do título. */
  explicacao?: React.ReactNode;
  /** Ações próprias do cartão, antes da seta. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-5 pt-5">
      {icone && (
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-800 text-fg-dim [&>svg]:h-4 [&>svg]:w-4"
        >
          {icone}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold text-fg">
          <span className="min-w-0 truncate">{titulo}</span>
          {explicacao}
        </span>
        {sub && <span className="mt-0.5 line-clamp-2 block text-[12px] leading-snug text-fg-mute">{sub}</span>}
      </div>
      {children}
      {href && (
        /* `prefetch={false}`: são vários cabeçalhos visíveis ao abrir, e cada
           um adiantaria a sua tela sozinho. */
        <Link
          href={href}
          prefetch={false}
          aria-label={rotuloLink ?? "Abrir"}
          title={rotuloLink}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-fg-mute transition-[background-color,color,transform] duration-200 hover:-translate-y-px hover:bg-fg/[0.08] hover:text-fg"
        >
          <ArrowUpRight size={16} />
        </Link>
      )}
    </div>
  );
}

/** O círculo do ícone, para quem monta o cabeçalho à mão (cartões de item). */
export const CHIP_ICONE =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-800 text-fg-dim [&>svg]:h-4 [&>svg]:w-4";

/**
 * O título de uma seção FORA de cartão: "Onde buscar", "Biblioteca".
 *
 * Era um rótulo de 10px em caixa alta e cinza; no estilo clean a seção tem
 * título de verdade, do mesmo tamanho do título de cartão, e a contagem numa
 * pílula ao lado.
 */
export function TituloDeSecao({
  children,
  contagem,
  className,
  acao,
}: {
  children: React.ReactNode;
  contagem?: React.ReactNode;
  className?: string;
  /** Algo à direita da linha: um botão, um seletor. */
  acao?: React.ReactNode;
}) {
  return (
    <div className={["flex min-w-0 items-center gap-2", className].filter(Boolean).join(" ")}>
      <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold text-fg">
        <span className="min-w-0 truncate">{children}</span>
        {contagem !== undefined && contagem !== null && (
          <span className="rounded-full bg-ink-800 px-2 py-0.5 text-[11.5px] font-semibold text-fg-mute tnum">
            {contagem}
          </span>
        )}
      </h2>
      {acao && <div className="ml-auto flex items-center gap-2">{acao}</div>}
    </div>
  );
}
