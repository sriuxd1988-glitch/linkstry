declare module 'javascript-obfuscator/dist/index.browser.js' {
  const obfuscator: {
    obfuscate(code: string, options?: object): { getObfuscatedCode(): string };
  };
  export default obfuscator;
}

declare module 'turndown-plugin-gfm' {
  import type TurndownService from 'turndown';
  export const gfm: TurndownService.Plugin;
  export const tables: TurndownService.Plugin;
  export const strikethrough: TurndownService.Plugin;
  export const taskListItems: TurndownService.Plugin;
}
