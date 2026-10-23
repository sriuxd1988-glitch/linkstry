import type { CatalogCategory } from './types';
import { encodingCatalog } from './encoding';
import { developerCatalog } from './developer';
import { codeCatalog } from './code';
import { securityCatalog } from './security';
import { unitsCatalog } from './units';
import { imageCatalog } from './image';
import { seoCatalog } from './seo';
import { funCatalog } from './fun';
import { urlCatalog, developerServerTools, currencyTool } from './network';
import { networkCatalog } from './network-dns';
import { calculatorsCatalog, MOVED_CALCULATORS } from './calculators';
import { moreUnitTools } from './units-more';
import { domainCheckTools, seoCheckTools } from './batch3-tools';
import { pdfCatalog } from './pdf';
import { upgradeCalculator } from './calculator-upgrades';
import { c2Calculators } from './calculators-c2';
import { c3Calculators } from './calculators-c3';
import { c4Calculators } from './calculators-c4';
import { c5Calculators } from './calculators-c5';
import { c6Calculators } from './calculators-c6';
import { c7Calculators } from './calculators-c7';
import { n2Calculators } from './calculators-n2';
import { n3Calculators } from './calculators-n3';
import { n4Calculators } from './calculators-n4';
import { n5Calculators } from './calculators-n5';
import { batch4ImageTools } from './batch4-image';
import { batch4FunTools, batch4TextTools } from './batch4-text';
import { batch5SeoTools, isItDownTool, speechToTextTool, speedTestTool, urlShortenerTool, onlineNotepadTool } from './batch5-tools';
import { base64ImageTool, codeTools, developerTools, disclaimerTool, funTools, imageTools, seoTools, textTools } from './batch2-tools';

export const catalog: CatalogCategory[] = [
  { ...encodingCatalog, tools: [...encodingCatalog.tools, ...batch4TextTools, speechToTextTool, onlineNotepadTool] },
  { ...developerCatalog, tools: [...developerCatalog.tools, ...developerServerTools, ...developerTools, ...textTools] },
  { ...codeCatalog, tools: [...codeCatalog.tools, ...codeTools] },
  securityCatalog,
  { ...unitsCatalog, tools: [...unitsCatalog.tools, ...moreUnitTools] },
  { ...imageCatalog, tools: [...imageCatalog.tools, ...imageTools, base64ImageTool, ...batch4ImageTools] },
  { ...seoCatalog, tools: [...seoCatalog.tools, disclaimerTool, ...seoTools, ...seoCheckTools, ...batch5SeoTools] },
  { ...funCatalog, tools: [...funCatalog.tools.filter((t) => !MOVED_CALCULATORS.includes(t.slug)), currencyTool, ...funTools, ...batch4FunTools] },
  { ...networkCatalog, tools: [...networkCatalog.tools, speedTestTool] },
  { ...urlCatalog, tools: [...urlCatalog.tools, ...domainCheckTools, isItDownTool, urlShortenerTool] },
  pdfCatalog,
  // Existing calculators first, then the newer ones
  { ...calculatorsCatalog, tools: [...MOVED_CALCULATORS.map((slug) => funCatalog.tools.find((t) => t.slug === slug)!), ...calculatorsCatalog.tools].map(upgradeCalculator).concat(c2Calculators, c3Calculators, c4Calculators, c5Calculators, c6Calculators, c7Calculators, n2Calculators, n3Calculators, n4Calculators, n5Calculators) },
];
