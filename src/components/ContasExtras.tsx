"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "@/components/icones";
import type { Bill } from "@/lib/types";
import { brl, dataCurta, daysUntil, todayISO } from "@/lib/format";
import { cx } from "./ui";

const DOW = ["D", "S", "T", "Q", "Q", "S", "S"];
const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const pad = (n: number) => String(n).padStart(2, "0");

/* ==================== calendário de pagamentos ==================== */

export function CalendarioPagamentos({
  contas,
  dia,
  onDia,
  mes,
  onMes,
}: {
  contas: Bill[];
  dia: string | null;
  onDia: (iso: string | null) => void;
  /** "AAAA-MM" — o mês é da página, não deste componente. */
  mes: string;
  onMes: (mes: string) => void;
}) {
  const hoje = todayISO();
  /*
   * O mês vem de fora porque a lista de contas usa o mesmo.
   *
   * Enquanto era estado interno, virar o mês aqui não mexia na lista, e as duas
   * partes da mesma tela mostravam meses diferentes ao mesmo tempo.
   */
  const cursor = {
    y: Number(mes.slice(0, 4)),
    m: Number(mes.slice(5, 7)) - 1,
  };

  /** Por dia: total, e se há alguma vencida ou pendente. */
  const porDia = React.useMemo(() => {
    const mapa = new Map<
      string,
      { total: number; vencida: boolean; pendente: boolean; paga: boolean }
    >();
    contas.forEach((b) => {
      const k = b.due_date.slice(0, 10);
      const atual =
        mapa.get(k) ?? { total: 0, vencida: false, pendente: false, paga: false };
      atual.total += b.amount;
      if (b.status === "paid") atual.paga = true;
      else if (daysUntil(b.due_date) < 0) atual.vencida = true;
      else atual.pendente = true;
      mapa.set(k, atual);
    });
    return mapa;
  }, [contas]);

  const celulas = React.useMemo(() => {
    const { y, m } = cursor;
    const lead = new Date(y, m, 1).getDay();
    const total = new Date(y, m + 1, 0).getDate();
    const anterior = new Date(y, m, 0).getDate();
    const out: { iso: string; d: number; fora: boolean }[] = [];
    for (let i = lead - 1; i >= 0; i--) {
      const d = anterior - i;
      const pm = m === 0 ? 11 : m - 1;
      const py = m === 0 ? y - 1 : y;
      out.push({ iso: `${py}-${pad(pm + 1)}-${pad(d)}`, d, fora: true });
    }
    for (let d = 1; d <= total; d++)
      out.push({ iso: `${y}-${pad(m + 1)}-${pad(d)}`, d, fora: false });
    while (out.length % 7) {
      const d = out.length - lead - total + 1;
      const nm = m === 11 ? 0 : m + 1;
      const ny = m === 11 ? y + 1 : y;
      out.push({ iso: `${ny}-${pad(nm + 1)}-${pad(d)}`, d, fora: true });
    }
    return out;
  }, [cursor]);

  const prefixo = `${cursor.y}-${pad(cursor.m + 1)}`;
  const totalMes = contas
    .filter((b) => b.due_date.startsWith(prefixo))
    .reduce((s, b) => s + b.amount, 0);

  const mover = (n: number) => {
    const d = new Date(cursor.y, cursor.m + n, 1);
    onMes(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => mover(-1)}
            aria-label="Mês anterior"
            className="grid h-8 w-8 place-items-center rounded-full bg-ink-800 text-fg-dim transition-colors hover:bg-fg/[0.1] hover:text-fg"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            onClick={() => mover(1)}
            aria-label="Próximo mês"
            className="grid h-8 w-8 place-items-center rounded-full bg-ink-800 text-fg-dim transition-colors hover:bg-fg/[0.1] hover:text-fg"
          >
            <ChevronRight size={15} />
          </button>
          <span className="ml-1.5 text-[14px] font-semibold">
            {MESES[cursor.m]}{" "}
            <span className="font-normal text-fg-mute">{cursor.y}</span>
          </span>
        </div>
        <span className="numero text-[18px]">{brl(totalMes)}</span>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {DOW.map((d, i) => (
          <span
            key={i}
            className="pb-1 text-center text-[11px] font-medium text-fg-mute"
          >
            {d}
          </span>
        ))}
        {celulas.map((c) => {
          const info = porDia.get(c.iso);
          const ehHoje = c.iso === hoje;
          const escolhido = dia === c.iso;
          return (
            <button
              key={c.iso}
              onClick={() => onDia(escolhido ? null : c.iso)}
              disabled={!info}
              title={info ? `${dataCurta(c.iso)} · ${brl(info.total)}` : undefined}
              className={cx(
                "relative grid aspect-square place-items-center rounded-full text-[12px] font-medium transition-colors tnum",
                c.fora && "opacity-35",
                escolhido
                  ? "bg-brand-500 text-on-brand"
                  : ehHoje
                    ? "bg-brand-500/12 font-semibold text-brand-400"
                    : info
                      ? "text-fg hover:bg-ink-800"
                      : "text-fg-mute",
                !info && "cursor-default"
              )}
            >
              {c.d}
              {info && (
                <span className="absolute bottom-1 flex gap-0.5">
                  {info.vencida && (
                    <i
                      className={cx(
                        "h-1 w-1 rounded-full",
                        escolhido ? "bg-on-brand" : "bg-neg"
                      )}
                    />
                  )}
                  {info.pendente && (
                    <i
                      className={cx(
                        "h-1 w-1 rounded-full",
                        escolhido ? "bg-on-brand" : "bg-warn"
                      )}
                    />
                  )}
                  {info.paga && (
                    <i
                      className={cx(
                        "h-1 w-1 rounded-full",
                        escolhido ? "bg-on-brand" : "bg-pos"
                      )}
                    />
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line-soft pt-3 text-[11.5px] text-fg-mute">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-1.5 w-1.5 rounded-full bg-neg" /> vencida
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-1.5 w-1.5 rounded-full bg-warn" /> a vencer
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-1.5 w-1.5 rounded-full bg-pos" /> paga
        </span>
        {dia && (
          <button
            onClick={() => onDia(null)}
            className="ml-auto font-semibold text-brand-400 hover:underline"
          >
            limpar dia
          </button>
        )}
      </div>
    </div>
  );
}

/* ==================== datas ==================== */

/**
 * A mesma data, `n` meses adiante, encolhida quando o mês de destino é curto.
 *
 * Conta sempre a partir da data original, e não somando um mês por vez: o
 * encadeamento perde o dia no caminho. Uma parcela dia 31 viraria 28 em
 * fevereiro e daí em diante ficaria no dia 28 para sempre, quando o certo é
 * voltar ao 31 em março.
 */
export const mesesAdiante = (iso: string, n: number) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const alvo = m - 1 + n; // 0-based para atravessar a virada de ano
  const ano = y + Math.floor(alvo / 12);
  const mes = (alvo % 12) + 1;
  const ultimo = new Date(ano, mes, 0).getDate();
  return `${ano}-${pad(mes)}-${pad(Math.min(d, ultimo))}`;
};
