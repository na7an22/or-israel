import type { ReactNode } from "react";

export interface OrIsraelLogoProps {
  /**
   * "dark"     -> Midnight navy ink for light ivory/white backgrounds
   * "light"    -> Warm ivory & champagne for deep midnight navy backgrounds
   * "monogram" -> Emblem only (inherits dark/light via `tone` or defaults to dark)
   */
  variant?: "dark" | "light" | "monogram";
  /**
   * Used when variant="monogram" to choose between dark-on-light or light-on-dark styling.
   */
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * SWAP POINT FOR OFFICIAL OR ISRAEL LOGO:
 * Once Nathan provides the official logo asset (e.g. `public/images/or-israel-logo.svg`
 * or `.png`), place it in `public/` and replace the SVG emblem inside `LogoMark`
 * below with `<Image src="/images/or-israel-logo.svg" ... />` (or `<img>`).
 * Every surface (Navbar, Footer, /mi-cuenta, /admin) uses this component.
 */
const SIZE_STYLES = {
  sm: {
    mark: "h-8 w-8",
    svg: "h-8 w-8",
    title: "text-[15px]",
    subtitle: "text-[10px]",
    gap: "gap-2.5",
  },
  md: {
    mark: "h-10 w-10",
    svg: "h-10 w-10",
    title: "text-[17px]",
    subtitle: "text-[11px]",
    gap: "gap-3",
  },
  lg: {
    mark: "h-12 w-12",
    svg: "h-12 w-12",
    title: "text-[21px]",
    subtitle: "text-xs",
    gap: "gap-3.5",
  },
} as const;

function LogoMark({
  isLight,
  sizeClass,
}: {
  isLight: boolean;
  sizeClass: string;
}): ReactNode {
  const outerStroke = isLight ? "#D8B76A" : "#C49B45";
  const ringBg = isLight ? "rgba(255, 255, 255, 0.04)" : "#09172A";
  const monogramFill = isLight ? "#FAF8F3" : "#F7F1E1";
  const rayColor = isLight ? "#E6CA82" : "#D8B76A";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-out group-hover:scale-[1.03] ${sizeClass}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full"
      >
        <circle
          cx="22"
          cy="22"
          r="20.5"
          fill={ringBg}
          stroke={outerStroke}
          strokeOpacity={isLight ? 0.55 : 0.45}
          strokeWidth="1"
        />
        <circle
          cx="22"
          cy="22"
          r="17.25"
          stroke={outerStroke}
          strokeOpacity={isLight ? 0.22 : 0.25}
          strokeWidth="0.75"
        />
        {/* Minimalist rising light rays ("Or" = Light) */}
        <path
          d="M22 8.2V11.2M17.3 9.5L18.6 12.1M26.7 9.5L25.4 12.1"
          stroke={rayColor}
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        {/* Refined OI monogram */}
        <text
          x="22"
          y="27.5"
          textAnchor="middle"
          fill={monogramFill}
          fontFamily="var(--font-serif), Georgia, serif"
          fontSize="14.5"
          fontWeight="500"
          letterSpacing="0.06em"
        >
          OI
        </text>
        {/* Hairline champagne foundation rule */}
        <line
          x1="15.5"
          y1="32.2"
          x2="28.5"
          y2="32.2"
          stroke={rayColor}
          strokeOpacity="0.75"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function OrIsraelLogo({
  variant = "dark",
  tone,
  size = "md",
  showSubtitle = false,
  subtitle = "Tecamachalco · Club de Socios",
  className = "",
}: OrIsraelLogoProps) {
  const styles = SIZE_STYLES[size];
  const isLight =
    variant === "light" || (variant === "monogram" && tone === "light");

  if (variant === "monogram") {
    return (
      <span
        className={`inline-flex items-center ${className}`}
        aria-label="Or Israel México"
      >
        <LogoMark isLight={isLight} sizeClass={styles.mark} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${styles.gap} ${className}`}>
      <LogoMark isLight={isLight} sizeClass={styles.mark} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-serif-editorial font-medium tracking-[-0.015em] ${styles.title} ${
            isLight ? "text-[#FAF8F3]" : "text-[#09172A]"
          }`}
        >
          Or Israel{" "}
          <span
            className={
              isLight
                ? "font-normal italic text-[#D8B76A]"
                : "font-normal italic text-[#9A7426]"
            }
          >
            México
          </span>
        </span>
        {showSubtitle && (
          <span
            className={`mt-1 font-sans uppercase tracking-[0.14em] ${styles.subtitle} ${
              isLight ? "text-slate-400" : "text-[#647080]"
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
