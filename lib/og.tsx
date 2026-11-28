import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };
/** Site name and brand colour from the Branding and Design system settings */
export interface OgBrand {
  name: string;
  color: string;
}
const DEFAULT_BRAND: OgBrand = { name: 'Linkstry', color: '#864FFE' };

/** The check-in-a-circle logo, as used in the site header */
function Logo({ size, color }: { size: number; color: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.8 10A10 10 0 1 1 17 3.34" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

/** A 1200x630 social share card: brand, an eyebrow label, a title and a short description */
export function renderOgImage({ eyebrow, title, description, brand = DEFAULT_BRAND }: { eyebrow?: string; title: string; description?: string; brand?: OgBrand }) {
  const PRIMARY = brand.color;
  const titleSize = title.length > 40 ? 64 : 80;
  const desc = description && description.length > 150 ? `${description.slice(0, 147).trimEnd()}…` : description;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: 'linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 55%)',
          color: '#0F172A',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Logo size={52} color={PRIMARY} />
          <span style={{ fontSize: 40, fontWeight: 700, color: PRIMARY }}>{brand.name}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {eyebrow && (
            <span style={{ display: 'flex', fontSize: 26, fontWeight: 600, letterSpacing: 2, textTransform: 'uppercase', color: PRIMARY }}>{eyebrow}</span>
          )}
          <span style={{ display: 'flex', fontSize: titleSize, fontWeight: 800, lineHeight: 1.1, maxWidth: 1050 }}>{title}</span>
          {desc && <span style={{ display: 'flex', fontSize: 32, lineHeight: 1.35, color: '#475569', maxWidth: 1000 }}>{desc}</span>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 26, color: '#64748B' }}>
          <span>Free · No sign-up · Private by design</span>
          <span style={{ display: 'flex', height: 10, width: 220, borderRadius: 5, background: PRIMARY }} />
        </div>
      </div>
    ),
    OG_SIZE
  );
}
