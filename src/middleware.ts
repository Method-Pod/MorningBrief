import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  /*
   * robots.txt, sitemap.xml e afins ficavam presos aqui: o matcher só abria
   * exceção para _next e imagens, então o crawler pedia /robots.txt e levava
   * 307 para /login. Sem robots.txt legível não há como instruir o buscador
   * a não indexar as telas internas.
   *
   * /api/cron também sai daqui, e por outro motivo: quem chama é o agendador do
   * Vercel, não um navegador com sessão. Preso no matcher, ele levava 307 para
   * /login e a manutenção diária nunca rodava. A rota tem a própria trava, pelo
   * cabeçalho Authorization com o CRON_SECRET — é a checagem certa para quem
   * chama de máquina, e ela recusa qualquer chamada sem o segredo.
   *
   * /api/mcp pelo mesmo motivo: quem chama é o Claude Code, sem cookie. A
   * trava é a chave pessoal (Conta > Claude), conferida pelo hash na rota.
   *
   * /api/ical também: quem chama é o Calendário do iPhone assinando a agenda,
   * sem cookie. A trava é o segredo no caminho (Calendário > iPhone),
   * conferido pelo hash na rota.
   *
   * sw.js e offline.html saem por um terceiro motivo. Quem pede o sw.js é o
   * navegador registrando o service worker, sem sessão nenhuma; preso aqui ele
   * levaria 307 para /login, e um 307 no lugar de JavaScript faz o registro
   * falhar — sem service worker o Chrome não oferece "Instalar". A offline.html
   * é pior: ela existe justamente para quando não há rede para validar sessão.
   * A extensão .js e .html não estava na lista de arquivos liberados abaixo.
   */
  matcher: [
    "/((?!api/cron|api/mcp|api/ical|_next/static|_next/image|favicon\.ico|robots\.txt|sitemap\.xml|manifest\.webmanifest|sw\.js|offline\.html|apple-icon\.png|icon\.png|og\.png|\.well-known|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
};
