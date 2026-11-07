/**
 * No-flash theme bootstrap. Runs before first paint: applies the saved theme (next-themes' "theme"
 * localStorage key) or the site default to <html data-theme>.
 *
 * It's our own constant string so its CSP hash is identical in dev and production builds — next-themes' built-in
 * script is minified differently per build, which made the strict CSP block it in production.
 * If you use a strict CSP, hash this exact string.
 */
export type DefaultTheme = "system" | "light" | "dark";

export function themeInitScript(defaultTheme: DefaultTheme) {
  return `(function(){try{var d=document.documentElement,t=localStorage.getItem("theme")||${JSON.stringify(defaultTheme)};if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";if(t!=="light"&&t!=="dark")t="light";d.setAttribute("data-theme",t);d.style.colorScheme=t}catch(e){}})()`;
}

export const THEME_VARIANTS: DefaultTheme[] = ["system", "light", "dark"];
