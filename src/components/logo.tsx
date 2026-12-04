/**
 * Logo Worms : un ver tracé d'un seul trait qui dessine un « W », la tête levée, deux antennes.
 * Le trait hérite de la couleur du texte ; seul le point de tête porte la couleur de marque (--brand).
 */
export const WORM_PATH = "M7 14.5C8.2 26 11 33.5 15.2 33.5C20.4 33.5 20.2 19.5 24 19.5C27.8 19.5 27.6 33.5 32.8 33.5C36.6 33.5 38.6 28.4 39.9 21.6";

/** Les deux antennes levées depuis la tête, et leurs extrémités. */
export const ANTENNA_PATH = "M39.2 11C37.8 7.4 35.4 5.2 32.2 4.4M43 11C44 7.6 45.2 5.4 47 3.8";

/** Le symbole : le ver à deux antennes, tête de la couleur de marque. */
export function WormMark({ size = 28, className = "", mono = false }: { size?: number; className?: string; mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" overflow="visible" className={className} role="img" aria-label="Worms">
      <path d={WORM_PATH} stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={ANTENNA_PATH} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="31.6" cy="4.3" r="2.2" fill="currentColor" />
      <circle cx="47.2" cy="3.6" r="2.2" fill="currentColor" />
      <circle cx="41" cy="14" r="3.9" fill={mono ? "currentColor" : "var(--brand, #3a3a37)"} />
    </svg>
  );
}

/**
 * Mot-symbole : « worms » en chasse fixe, la tête du ver devenue un point de la couleur de marque.
 * Sans pictogramme ; le ver dessiné reste l'icône (favicon, accueil).
 */
export function Wordmark({ size = 28, className = "" }: { size?: number; className?: string }) {
  const fs = Math.round(size * 0.66);
  const dot = Math.max(4, Math.round(fs * 0.36));
  return (
    <span className={`inline-flex items-start text-ink ${className}`} role="img" aria-label="Worms">
      <span aria-hidden className="font-mono font-medium" style={{ fontSize: fs, letterSpacing: "-0.04em", lineHeight: 1 }}>worms</span>
      <span aria-hidden className="bg-brand" style={{ width: dot, height: dot, borderRadius: Math.max(1, Math.round(dot / 3)), marginLeft: Math.round(dot * 0.2), marginTop: -Math.round(dot * 0.15) }} />
    </span>
  );
}

/**
 * Le symbole à taille fixe : le ver à antennes, seul, centré dans un emplacement carré pour
 * s'aligner avec le texte voisin.
 */
export function AgentMark({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-ink ${className}`} style={{ width: size, height: size }} aria-hidden>
      <svg width={Math.round(size * 0.86)} height={Math.round(size * 0.86)} viewBox="0 0 48 48" fill="none" overflow="visible">
        <path d={WORM_PATH} stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
        <path d={ANTENNA_PATH} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="31.6" cy="4.3" r="2.2" fill="currentColor" />
        <circle cx="47.2" cy="3.6" r="2.2" fill="currentColor" />
        <circle cx="41" cy="14" r="3.9" fill="var(--brand, #3a3a37)" />
      </svg>
    </span>
  );
}

/** Le même ver à antennes, à la taille d'une icône de navigation : trait de la couleur du texte, tête de la marque. */
export function AgentGlyph({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 50 50" fill="none" overflow="visible" className={className} aria-hidden>
      <path d={WORM_PATH} stroke="currentColor" strokeWidth="5.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d={ANTENNA_PATH} stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="41" cy="14" r="4.6" fill="var(--brand, #3a3a37)" />
    </svg>
  );
}
