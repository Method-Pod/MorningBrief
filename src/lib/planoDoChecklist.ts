/**
 * O que gravar para o checklist de uma demanda ficar igual ao da tela.
 *
 * Casa por posição em vez de apagar tudo e reinserir: recriar zeraria o `done`
 * de itens já concluídos, e editar o título do item 3 apagaria o progresso dos
 * outros quatro. A linha 0 do banco recebe o que está na linha 0 da tela, e
 * assim por diante; o que sobra na tela vira linha nova, o que sobra no banco
 * sai.
 *
 * Arrastar para reordenar cai no mesmo caminho: trocar dois itens de lugar é
 * trocar o conteúdo das duas linhas, com o `done` indo junto com o título.
 *
 * A posição também é regravada quando não bate com a linha. Se duas linhas
 * tiverem a mesma `position` por qualquer motivo, a ordem delas no banco é
 * sorte, e a ordem arrastada podia voltar trocada na próxima leitura. Gravar
 * 0, 1, 2... deixa a ordem da tela como a única possível.
 *
 * Função pura, separada da página, para dar para testar sem banco.
 */

type Gravado = { id: string; title: string; done: boolean; position: number };
type NaTela = { title: string; done: boolean };

export type PlanoDoChecklist = {
  mudar: { id: string; title: string; done: boolean; position: number }[];
  criar: { title: string; done: boolean; position: number }[];
  apagar: string[];
};

/** `atuais` na ordem em que foram lidos (por `position`). */
export function planoDoChecklist(
  atuais: Gravado[],
  naTela: NaTela[]
): PlanoDoChecklist {
  const limpos = naTela
    .map((t) => ({ title: t.title.trim(), done: t.done }))
    .filter((t) => t.title);

  const mudar = limpos
    .slice(0, atuais.length)
    .map((item, i) => ({ id: atuais[i].id, ...item, position: i }))
    .filter(
      (x, i) =>
        atuais[i].title !== x.title ||
        atuais[i].done !== x.done ||
        atuais[i].position !== i
    );

  const criar = limpos
    .slice(atuais.length)
    .map((item, i) => ({ ...item, position: atuais.length + i }));

  const apagar = atuais.slice(limpos.length).map((i) => i.id);

  return { mudar, criar, apagar };
}
