/**
 * Converts the editor's HTML (headings, paragraphs, bold, italic, strike, links, lists, quotes, code)
 * to Markdown. Works on any DOM-like tree, so it can be tested without a browser.
 */

export interface MdNode {
  nodeType: number;
  nodeName: string;
  textContent: string | null;
  childNodes: ArrayLike<MdNode>;
  getAttribute?: (name: string) => string | null;
}

const TEXT = 3;
const ELEMENT = 1;

const escapeMd = (s: string) => s.replace(/([\\`*_[\]#])/g, '\\$1');

function inline(node: MdNode): string {
  if (node.nodeType === TEXT) return escapeMd((node.textContent ?? '').replace(/\s+/g, ' '));
  if (node.nodeType !== ELEMENT) return '';
  const tag = node.nodeName.toLowerCase();
  const inner = Array.from(node.childNodes).map(inline).join('');
  // Markers must hug the text: "** bold**" is not bold in Markdown
  const wrap = (mark: string) => {
    const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/)!;
    return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : inner;
  };
  switch (tag) {
    case 'b':
    case 'strong':
      return wrap('**');
    case 'i':
    case 'em':
      return wrap('*');
    case 's':
    case 'strike':
    case 'del':
      return wrap('~~');
    case 'code':
      return `\`${node.textContent ?? ''}\``;
    case 'a': {
      const href = node.getAttribute?.('href');
      return href ? `[${inner}](${href})` : inner;
    }
    case 'br':
      return '  \n';
    default:
      return inner;
  }
}

function block(node: MdNode, depth = 0): string {
  if (node.nodeType === TEXT) return (node.textContent ?? '').trim() ? escapeMd((node.textContent ?? '').trim()) + '\n\n' : '';
  if (node.nodeType !== ELEMENT) return '';
  const tag = node.nodeName.toLowerCase();
  const children = Array.from(node.childNodes);
  const text = () => children.map(inline).join('').trim();
  if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${text()}\n\n`;
  if (tag === 'p' || tag === 'div') {
    // A div that only wraps other blocks (as browsers create while editing) is unwrapped
    if (children.some((c) => c.nodeType === ELEMENT && /^(p|div|h[1-6]|ul|ol|blockquote|pre)$/i.test(c.nodeName))) return children.map((c) => block(c, depth)).join('');
    const t = text();
    return t ? `${t}\n\n` : '';
  }
  if (tag === 'blockquote') {
    const inner = children.map((c) => block(c, depth)).join('').trim() || text();
    return `${inner.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n')}\n\n`;
  }
  if (tag === 'pre') return `\`\`\`\n${node.textContent ?? ''}\n\`\`\`\n\n`;
  if (tag === 'hr') return '---\n\n';
  if (tag === 'ul' || tag === 'ol') {
    let n = 0;
    const items = children
      .filter((c) => c.nodeType === ELEMENT && c.nodeName.toLowerCase() === 'li')
      .map((li) => {
        n++;
        const nested = Array.from(li.childNodes).filter((c) => c.nodeType === ELEMENT && /^(ul|ol)$/i.test(c.nodeName));
        const own = Array.from(li.childNodes)
          .filter((c) => !nested.includes(c))
          .map(inline)
          .join('')
          .trim();
        const marker = tag === 'ol' ? `${n}.` : '-';
        return `${'  '.repeat(depth)}${marker} ${own}\n${nested.map((l) => block(l, depth + 1)).join('')}`;
      })
      .join('');
    return depth ? items : `${items}\n`;
  }
  const t = children.map(inline).join('').trim();
  return t ? `${t}\n\n` : '';
}

export function htmlToMarkdown(root: MdNode): string {
  return Array.from(root.childNodes)
    .map((n) => block(n))
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
