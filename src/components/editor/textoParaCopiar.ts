import type { Fragment, Node as PMNode, Slice } from "@tiptap/pm/model";

/**
 * O texto que vai para a área de transferência quando se copia da nota.
 *
 * O padrão do editor separa cada bloco por UMA LINHA EM BRANCO ("\n\n"). Só
 * que aqui cada linha digitada é um parágrafo -- é assim que ele escreve as
 * mensagens que depois cola no WhatsApp --, então a cópia saía com uma linha
 * vazia entre todas as linhas, e as linhas em branco de verdade viravam três.
 * Pedido dele: a cópia sai como foi escrita.
 *
 * Regra: um bloco de texto por linha. Parágrafo vazio vira linha vazia (é a
 * separação que ele mesmo pôs). Quebra de linha dentro do parágrafo
 * (Shift+Enter) continua "\n". Item de lista ganha o marcador em texto ("- ",
 * "1. ", "[ ] "), com dois espaços por nível, porque sem ele a lista colada
 * vira linhas soltas.
 *
 * Só o texto puro muda. O HTML da cópia continua o do editor, que é o que
 * permite colar de uma nota em outra sem perder negrito, lista e cor.
 */
export function textoParaCopiar(slice: Slice): string {
  /* Seleção dentro de um parágrafo só: o recorte vem sem o bloco em volta,
     só com o texto. */
  if (slice.content.firstChild?.isInline) return textoInline(slice.content);
  const linhas: string[] = [];
  andar(slice.content, [], linhas);
  /* Sem linha vazia sobrando no fim: o editor mantém um parágrafo vazio
     depois de uma lista, e "selecionar tudo" o levava junto. */
  return linhas.join("\n").replace(/\n+$/, "");
}

type Ancestral = { no: PMNode; indice: number };

function andar(conteudo: Fragment, acima: Ancestral[], linhas: string[]) {
  conteudo.forEach((no, _offset, indice) => {
    if (no.isTextblock) {
      linhas.push(prefixo(acima, indice) + textoDoBloco(no));
      return;
    }
    if (no.isLeaf) {
      /* Bloco sem texto (linha horizontal, imagem): uma linha vazia no lugar,
         para não grudar o que vem antes no que vem depois. */
      if (no.isBlock) linhas.push("");
      return;
    }
    andar(no.content, [...acima, { no, indice }], linhas);
  });
}

const textoDoBloco = (bloco: PMNode) => textoInline(bloco.content);

/** O texto de um parágrafo ou título, com a quebra de linha como "\n". */
function textoInline(conteudo: Fragment): string {
  let texto = "";
  conteudo.forEach((filho) => {
    if (filho.isText) texto += filho.text ?? "";
    else if (filho.type.name === "hardBreak") texto += "\n";
    else texto += filho.textContent;
  });
  return texto;
}

/**
 * O marcador da lista, só na primeira linha do item: um item com dois
 * parágrafos não repete o "- " no segundo.
 */
function prefixo(acima: Ancestral[], indiceNoPai: number): string {
  const pai = acima[acima.length - 1];
  if (!pai || !ehItem(pai.no) || indiceNoPai !== 0) {
    /* Parágrafo de continuação dentro de item: alinha com o texto do item. */
    return pai && ehItem(pai.no) ? recuo(acima) + "  " : "";
  }
  const lista = acima[acima.length - 2]?.no;
  const nivel = recuo(acima.slice(0, -1));
  if (pai.no.type.name === "taskItem") return `${nivel}[${pai.no.attrs.checked ? "x" : " "}] `;
  if (lista?.type.name === "orderedList") {
    const inicio = Number(lista.attrs.start ?? 1) || 1;
    return `${nivel}${inicio + pai.indice}. `;
  }
  return `${nivel}- `;
}

/** Dois espaços por lista acima da que contém o item. */
function recuo(acima: Ancestral[]): string {
  const listas = acima.filter((a) => ehLista(a.no)).length;
  return "  ".repeat(Math.max(0, listas - 1));
}

const ehItem = (no: PMNode) => no.type.name === "listItem" || no.type.name === "taskItem";
const ehLista = (no: PMNode) =>
  no.type.name === "bulletList" || no.type.name === "orderedList" || no.type.name === "taskList";
