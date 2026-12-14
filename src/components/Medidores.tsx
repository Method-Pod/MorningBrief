"use client";

import * as React from "react";
import { cx } from "./ui";

/*
 * Os medidores do estilo clean (Matheus Mongarde, ZapFlow OS, MIT), no roxo
 * do app.
 *
 * Desenho de lá, código daqui: a pílula com o progresso contornando o trilho,
 * o anel pequeno, os blocos da semana e a barra de nível. A cor é sempre o
 * accent do tema (`--a`), exceto quando o próprio medidor é um alerta -- aí é
 * o vermelho do app, que é o que diz "isto está errado".
 *
 * Todos aceitam `pct` fora de 0..100 e cortam: um mês pago acima do total (uma
 * conta lançada a mais) não pode desenhar um arco maior que o trilho.
 */

const corta = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0);

/**
 * O degradê do arco: o accent saindo do tom cheio para um claro dele mesmo.
 * Cada medidor tem o seu `id` -- dois na mesma tela com o mesmo id fariam o
 * segundo herdar o degradê do primeiro.
 */
function Degrade({ id, cor = "var(--a)" }: { id: string; cor?: string }) {
  return (
    <defs>
      <linearGradient id={id}>
        <stop offset="0%" stopColor={cor} />
        <stop offset="100%" stopColor={`color-mix(in srgb, ${cor} 32%, var(--sup-alta))`} />
      </linearGradient>
    </defs>
  );
}

/**
 * A pílula: um trilho de cantos redondos e o progresso correndo por ele, com
 * o número no meio. Lê "quanto do todo já foi" de longe, sem eixo.
 */
export function MedidorPilula({
  pct,
  rotulo,
  centro,
  className,
}: {
  pct: number;
  rotulo: string;
  centro: React.ReactNode;
  className?: string;
}) {
  const id = "pil" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <div className={cx("relative", className)} role="img" aria-label={`${rotulo}: ${Math.round(corta(pct))}%`}>
      <svg viewBox="0 0 260 96" className="block h-auto w-full" aria-hidden>
        <Degrade id={id} />
        <rect x="7" y="7" width="246" height="82" rx="41" pathLength={100} fill="none" stroke="var(--a-line)" strokeWidth="12" />
        <rect
          x="7"
          y="7"
          width="246"
          height="82"
          rx="41"
          pathLength={100}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${corta(pct)} 100`}
          className="medidor-arco"
        />
      </svg>
      <span className="absolute inset-0 grid place-content-center justify-items-center gap-0.5 text-center">
        <small className="text-[11.5px] font-medium text-fg-mute">{rotulo}</small>
        <strong className="numero text-[22px] text-fg">{centro}</strong>
      </span>
    </div>
  );
}

/** O anel pequeno com a porcentagem dentro, ao lado de um número grande. */
export function AnelPequeno({ pct, tamanho = 56 }: { pct: number; tamanho?: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 56 56" className="-rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" stroke="var(--a-line)" strokeWidth="5.5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="var(--a)"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={c.toFixed(1)}
          strokeDashoffset={(c * (1 - corta(pct) / 100)).toFixed(1)}
          className="anel-desenha"
          style={{ "--anel-c": c.toFixed(1) } as React.CSSProperties}
        />
      </svg>
      <span className="absolute text-[11.5px] font-bold text-fg tnum">{Math.round(corta(pct))}%</span>
    </span>
  );
}

/**
 * Um bloco por dia, cheio nos dias que têm o que contar. Os sete próximos
 * dias de vencimento, por exemplo: dá para ver de relance se a semana pesa no
 * começo ou no fim.
 */
export function BlocosDosDias({
  dias,
}: {
  dias: { rotulo: string; cheio: boolean; titulo: string }[];
}) {
  return (
    <div className="flex items-end gap-1.5">
      {dias.map((d, i) => (
        <span key={i} title={d.titulo} className="flex min-w-0 flex-1 flex-col items-center gap-1">
          <span
            className={cx(
              "block h-9 w-full rounded-[9px] transition-colors",
              d.cheio ? "bg-brand-500 bg-[image:var(--a-degrade)]" : "bg-ink-800"
            )}
          />
          <span className="text-[10px] font-medium text-fg-mute">{d.rotulo}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * A barra de nível com a escala embaixo (0 · meio · total). `alerta` pinta de
 * vermelho: é a barra do que está vencido.
 */
export function BarraDeNivel({
  pct,
  escala,
  alerta = false,
}: {
  pct: number;
  escala: [string, string, string];
  alerta?: boolean;
}) {
  return (
    <div>
      <div className="h-3.5 overflow-hidden rounded-full bg-ink-800">
        <div
          className="cresce h-full rounded-full"
          style={{
            width: `${pct > 0 ? Math.max(4, corta(pct)) : 0}%`,
            background: alerta
              ? "linear-gradient(90deg, var(--cor-neg), color-mix(in srgb, var(--cor-neg) 45%, var(--sup-alta)))"
              : "var(--a-degrade)",
          }}
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[10.5px] font-medium text-fg-mute tnum">
        {escala.map((e, i) => (
          <span key={i}>{e}</span>
        ))}
      </div>
    </div>
  );
}
