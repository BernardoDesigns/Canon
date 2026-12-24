/**
 * The page to go to after signing in: a path on this site, whatever address was asked for, and never one of these pages
 * or an API route. Canon's first page when there is none.
 */
export function returnPath(asked: string | undefined): string {
  if (!asked || !URL.canParse(asked, "http://canon")) return "/";
  const { protocol, pathname, search, hash } = new URL(asked, "http://canon");
  // Anything but a web address can carry another site in its path.
  if (!/^https?:$/.test(protocol)) return "/";
  // Two slashes in front would name another site.
  const path = pathname.replace(/^\/+/, "/");
  return /^\/(sign-in|sign-out|api)(\/|$)/.test(path) ? "/" : path + search + hash;
}

export const signInHref = (to: string) => `/sign-in?callbackUrl=${encodeURIComponent(to)}`;
