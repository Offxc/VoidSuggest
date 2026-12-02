/**
 * The folder the app is served from, such as "/suggestions" ("" at the root of a
 * domain). It comes from SITE_URL and is fixed when the app is built (see
 * next.config.ts). Next adds it to its own links and redirects; `withBase` is
 * for the places it does not: browser requests, plain links and pictures.
 */
export const BASE_PATH: string = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const withBase = (path: string): string => `${BASE_PATH}${path}`;
