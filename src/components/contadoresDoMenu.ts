"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { todayISO } from "@/lib/format";

/**
 * Os números do menu do topo: o que pede atenção em cada seção.
 *
 * Ideia do estilo clean (contadores no menu lateral de lá), no menu de cima
 * daqui. De qualquer tela dá para ver se há algo esperando sem abrir nada:
 *
 * - Demandas: as de hoje mais as atrasadas -- o mesmo recorte do card Hoje do
 *   Início --, em vermelho quando alguma está atrasada;
 * - Financeiro: só as contas vencidas, sempre em vermelho. Conta a vencer não
 *   é problema e não ganha número: um contador que nunca zera vira enfeite.
 *
 * Só contagens (`head: true`): nenhuma linha viaja, e são três consultas
 * pequenas. Recontam ao trocar de tela e ao voltar para a aba -- é quando o
 * número pode ter mudado (marcou uma demanda, pagou uma conta).
 */
export type ContadoresDoMenu = {
  demandas: number;
  demandasAtrasadas: number;
  contasVencidas: number;
};

const ZERO: ContadoresDoMenu = { demandas: 0, demandasAtrasadas: 0, contasVencidas: 0 };

export function useContadoresDoMenu(path: string): ContadoresDoMenu {
  const supabase = React.useMemo(() => createClient(), []);
  const [c, setC] = React.useState<ContadoresDoMenu>(ZERO);

  const contar = React.useCallback(async () => {
    const hoje = todayISO();
    const tarefas = (arquivadas: boolean) => {
      let q = supabase.from("tasks").select("id", { count: "exact", head: true }).neq("status", "done");
      if (!arquivadas) q = q.is("arquivada_em", null);
      return q;
    };
    let [dem, atr, venc] = await Promise.all([
      tarefas(false).lte("due_date", hoje),
      tarefas(false).lt("due_date", hoje),
      supabase.from("bills").select("id", { count: "exact", head: true }).eq("status", "pending").lt("due_date", hoje),
    ]);
    /* Base sem a coluna de arquivar (SQL não rodado): conta sem esse filtro,
       como o resto do app faz. */
    if (dem.error && /arquivada_em/.test(dem.error.message))
      [dem, atr] = await Promise.all([tarefas(true).lte("due_date", hoje), tarefas(true).lt("due_date", hoje)]);
    /* Falha de rede não zera o que já se sabia: um "0" falso diria que está
       tudo em dia. */
    if (dem.error || atr.error || venc.error) return;
    setC({ demandas: dem.count ?? 0, demandasAtrasadas: atr.count ?? 0, contasVencidas: venc.count ?? 0 });
  }, [supabase]);

  React.useEffect(() => {
    contar();
  }, [contar, path]);

  React.useEffect(() => {
    const voltou = () => document.visibilityState === "visible" && contar();
    document.addEventListener("visibilitychange", voltou);
    window.addEventListener("mb:contadores", contar);
    return () => {
      document.removeEventListener("visibilitychange", voltou);
      window.removeEventListener("mb:contadores", contar);
    };
  }, [contar]);

  return c;
}
