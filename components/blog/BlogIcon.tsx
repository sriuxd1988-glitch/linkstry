import { ArrowLeftRight, Braces, Calculator, Code2, FileText, Files, Image as ImageIcon, Network, SearchCheck, ShieldCheck, Sparkles, Terminal, type LucideProps } from 'lucide-react';
import type { BlogIcon as BlogIconName } from '@/lib/blog/articles';

const ICONS: Record<BlogIconName, React.ComponentType<LucideProps>> = {
  network: Network,
  'code-2': Code2,
  image: ImageIcon,
  braces: Braces,
  terminal: Terminal,
  'search-check': SearchCheck,
  'file-text': FileText,
  'shield-check': ShieldCheck,
  'arrow-left-right': ArrowLeftRight,
  calculator: Calculator,
  sparkles: Sparkles,
  files: Files,
};

export function BlogIcon({ name, ...props }: { name: BlogIconName } & LucideProps) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon {...props} />;
}
