"use client";

import * as React from "react";
import { RotateCcw } from "@/components/icones";
import { brl, dataCurta, valorDigitado } from "@/lib/format";
import { mesesAdiante } from "./ContasExtras";
import { Input, cx } from "./ui";
import { SeletorDeData } from "./SeletorDeData";
import { useBordasRolagem } from "./bordasRolagem";

export type Parcela = { due_date: string; amount: number };

/**
 * Rótulo, vencimento e valor. Mesma grade no cabeçalho e em cada linha.
 *
 * Em telas estreitas são duas colunas, com rótulo e data juntos na primeira:
 * em 375px a lista tem 258px, e três colunas deixavam o campo de data com 90px
 * — estreito demais para caber dd/mm/aaaa e o ícone do calendário. Agrupados,
 * a data fica com ~120px.
 *
 * O agrupamento é desfeito em `sm` por `sm:contents` no invólucro, que devolve
 * rótulo e data à grade como itens diretos.
 */
const COLUNAS =
  "grid grid-cols-[minmax(0,1fr)_98px] items-center gap-2 sm:grid-cols-[38px_minmax(0,1fr)_118px]";
const PAR_ROTULO_DATA = "flex min-w-0 items-center gap-1.5 sm:contents";

/** Teto de parcelas: cada uma vira uma linha no banco. */
export const MAX_PARCELAS = 120;

/**
 * Divide um total em `n` parcelas de centavos fechados.
 *
 * A sobra da divisão vai para a primeira parcela, e não é espalhada: assim as
 * seguintes ficam todas com o mesmo valor, que é o que se confere na lista mês
 * a mês. R$ 1.000 em 3 vira 333,34 + 333,33 + 333,33.
 */
export const repartir = (total: number, n: number): number[] => {
  const centavos = Math.round(total * 100);
  const base = Math.floor(centavos / n);
  const sobra = centavos - base * n;
  return Array.from({ length: n }, (_, i) => (base + (i === 0 ? sobra : 0)) / 100);
};

/**
 * As parcelas de `de` até `total`, uma por mês a partir de `primeiroVencimento`.
 *
 * As datas saem de mesesAdiante a partir da primeira, e não de somar um mês
 * repetidamente: encadear perde o dia ao passar por um mês curto, e uma parcela
 * dia 31 ficaria presa no dia 28 depois de fevereiro.
 */
export function parcelasIguais({
  primeiroVencimento,
  valor,
  valorTotal,
  de,
  total,
}: {
  primeiroVencimento: string;
  valor: number;
  /** true: `valor` é o total a dividir. false: é o valor de cada parcela. */
  valorTotal: boolean;
  de: number;
  total: number;
}): Parcela[] {
  /*
   * A divisão usa o total de parcelas, não quantas serão criadas: "1000 em 10x"
   * é R$ 100 por mês mesmo se as duas primeiras foram pagas fora do app e só 8
   * entrarem aqui.
   */
  const fatias = valorTotal ? repartir(valor, total) : null;
  return Array.from({ length: total - de + 1 }, (_, i) => ({
    due_date: mesesAdiante(primeiroVencimento, i),
    amount: fatias ? fatias[de - 1 + i] : valor,
  }));
}

const paraCampo = (n: number) => n.toFixed(2).replace(".", ",");
const paraNumero = (s: string) =>
  valorDigitado(s);

/**
 * Lista de parcelas com data e valor editáveis, uma linha por parcela.
 *
 * O modo "iguais" cobre o caso comum e este cobre o resto: entrada maior,
 * parcela que caiu num feriado, reajuste no meio do parcelamento. Vem
 * preenchida com o cálculo automático, então ajustar uma não obriga a digitar
 * as outras.
 */
export function EditorParcelas({
  parcelas,
  de,
  onChange,
  onRecalcular,
  rotulos,
  total: totalDado,
}: {
  parcelas: Parcela[];
  /** número da primeira parcela da lista, para rotular 3/10 corretamente */
  de: number;
  onChange: (p: Parcela[]) => void;
  onRecalcular: () => void;
  /** rótulo de cada linha, no lugar de "3/10": o mês, numa conta fixa */
  rotulos?: string[];
  /** total do parcelamento, quando as pagas ficam fora da lista */
  total?: number;
}) {
  /* Esmaecido nas pontas da lista que rola, para o corte não mentir fim. */
  const bordas = useBordasRolagem<HTMLUListElement>();

  const total = totalDado ?? de + parcelas.length - 1;
  const soma = parcelas.reduce((t, p) => t + (Number(p.amount) || 0), 0);

  /*
   * Rascunho por linha, porque guardar só o número faria "1," virar "1" no meio
   * da digitação e o campo perderia a vírgula a cada tecla.
   *
   * O rascunho é limpo quando a lista muda de fora — é o "recalcular iguais".
   * Sem isso o campo seguia exibindo o valor digitado enquanto o dado por baixo
   * já era outro: a soma dizia R$ 10.000 e a linha mostrava 2.500.
   */
  const [rascunhos, setRascunhos] = React.useState<Record<number, string>>({});
  const meuUltimoEnvio = React.useRef<Parcela[] | null>(null);

  React.useEffect(() => {
    if (parcelas !== meuUltimoEnvio.current) setRascunhos({});
  }, [parcelas]);

  const mudar = (i: number, campo: keyof Parcela, valor: string) => {
    const copia = parcelas.map((p, j) =>
      j === i
        ? {
            ...p,
            [campo]: campo === "amount" ? (paraNumero(valor) || 0) : valor,
          }
        : p
    );
    if (campo === "amount") setRascunhos((r) => ({ ...r, [i]: valor }));
    /* Marca a lista que sai daqui, para o efeito acima não confundir a própria
       digitação com uma troca vinda de fora e apagar o rascunho a cada tecla. */
    meuUltimoEnvio.current = copia;
    onChange(copia);
  };

  return (
    <div className="mt-3.5 border-t border-line-soft pt-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-wider text-fg-mute">
          {parcelas.length} {parcelas.length === 1 ? "parcela" : "parcelas"}
        </span>
        <button
          type="button"
          onClick={onRecalcular}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-400 transition-opacity hover:opacity-70"
        >
          <RotateCcw size={11} />
          recalcular iguais
        </button>
      </div>

      {/*
        Grade, e cada campo dentro da sua célula.
        
        Era flex com largura na própria classe do Input, e não funcionava: o
        componente aplica w-full, que venceu w-[92px] na ordem do CSS gerado. O
        campo de valor esticava para 425px e vazava para fora da lista, e o de
        data era esmagado a 30px — ficavam as duas colunas invisíveis, com barra
        de rolagem lateral. Numa célula de grade o w-full é exatamente o que se
        quer, e não há classe concorrente.
      */}
      <div className={cx(COLUNAS, "-mx-2 sm:mx-0")}>
        <div className={PAR_ROTULO_DATA}>
          <span className="hidden sm:block" />
          <span className="text-[10px] font-medium uppercase tracking-wider text-fg-mute">
            Vence em
          </span>
        </div>
        <span className="text-right text-[10px] font-medium uppercase tracking-wider text-fg-mute">
          Valor da parcela
        </span>
      </div>

      <ul {...bordas} className="-mx-2 flex max-h-[38vh] flex-col overflow-y-auto pr-0.5 sm:mx-0">
        {parcelas.map((p, i) => (
          <li
            key={i}
            className={cx(COLUNAS, "border-b border-line-soft py-1.5 last:border-0")}
          >
            <div className={PAR_ROTULO_DATA}>
              <span className="w-[26px] shrink-0 text-[11px] font-bold text-fg-mute tnum sm:w-auto">
                {rotulos?.[i] ?? `${de + i}/${total}`}
              </span>
              {/*
                Ícone de calendário no campo de data e "R$" no de valor.
                
                O cabeçalho das colunas sozinho não bastava: com dez linhas na
                lista, quem está na sexta não tem o cabeçalho no campo de visão
                e os dois campos ficam indistinguíveis. Assim cada um se
                identifica na própria linha.
              */}
              {/*
                O ícone de calendário e o recuo do texto agora moram no
                SeletorDeData, no modo compacto: no computador o ícone vira o
                botão que abre o calendário do app; no celular continua o
                enfeite de antes, só de 640px para cima, e o campo abre a roda
                do sistema.
              */}
              <div className="min-w-0 flex-1 sm:flex-none">
                <SeletorDeData
                  compacto
                  value={p.due_date}
                  onChange={(v) => mudar(i, "due_date", v)}
                  aria-label={
                    rotulos?.[i]
                      ? `Vencimento de ${rotulos[i]}`
                      : `Vencimento da parcela ${de + i} de ${total}`
                  }
                  className="h-9 text-[12px]"
                />
              </div>
            </div>
            <div className="relative min-w-0">
              <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-fg-mute">
                R$
              </span>
              <Input
                inputMode="decimal"
                value={rascunhos[i] ?? paraCampo(Number(p.amount) || 0)}
                onChange={(e) => mudar(i, "amount", e.target.value)}
                aria-label={
                  rotulos?.[i]
                    ? `Valor de ${rotulos[i]}`
                    : `Valor da parcela ${de + i} de ${total}`
                }
                className="h-9 !pl-[26px] !pr-2 text-right text-[12px] tnum"
              />
            </div>
          </li>
        ))}
      </ul>

      <p
        className={cx(
          "mt-2.5 rounded-[12px] px-3 py-2 text-[11.5px]",
          soma > 0 ? "bg-brand-500/10 text-fg-dim" : "bg-warn/12 text-warn"
        )}
      >
        Soma <span className="font-bold text-fg tnum">{brl(soma)}</span> · de{" "}
        <span className="font-semibold">{dataCurta(parcelas[0].due_date)}</span> a{" "}
        <span className="font-semibold">
          {dataCurta(parcelas[parcelas.length - 1].due_date)}
        </span>
      </p>
    </div>
  );
}
