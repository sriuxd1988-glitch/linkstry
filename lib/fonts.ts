import { DM_Sans, IBM_Plex_Sans, Inter, Inter_Tight, JetBrains_Mono, Lora, Montserrat, Nunito, Open_Sans, Plus_Jakarta_Sans, Poppins, Roboto, Space_Grotesk } from 'next/font/google';
import type { FontKey } from '@/lib/site-config';

export { fontVar } from '@/lib/site-config';

/**
 * The fonts the Design system page offers. next/font hosts them on this site; a browser only downloads the ones
 * the page actually uses, so offering many costs nothing.
 */

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-inter-tight' });
/** Code and numbers in tools (font-mono), not offered as a page font */
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-jetbrains-mono', preload: false });
const roboto = Roboto({ subsets: ['latin'], weight: ['400', '500', '700'], variable: '--font-roboto', preload: false });
const openSans = Open_Sans({ subsets: ['latin'], variable: '--font-open-sans', preload: false });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-poppins', preload: false });
const montserrat = Montserrat({ subsets: ['latin'], variable: '--font-montserrat', preload: false });
const nunito = Nunito({ subsets: ['latin'], variable: '--font-nunito', preload: false });
const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', preload: false });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-plus-jakarta', preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-space-grotesk', preload: false });
const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-ibm-plex', preload: false });
const lora = Lora({ subsets: ['latin'], variable: '--font-lora', preload: false });

const ALL = { inter, 'inter-tight': interTight, roboto, 'open-sans': openSans, poppins, montserrat, nunito, 'dm-sans': dmSans, 'plus-jakarta': jakarta, 'space-grotesk': spaceGrotesk, 'ibm-plex': plex, lora } satisfies Record<FontKey, { variable: string }>;

/** Class names that define every font's CSS variable, for the <html> element */
export const fontVariables = [...Object.values(ALL), jetbrainsMono].map((f) => f.variable).join(' ');
