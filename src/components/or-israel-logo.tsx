import Image from "next/image";

export interface OrIsraelLogoProps {
  /**
   * Kept for call-site compatibility. The official gold mark is used on
   * both light and dark surfaces.
   */
  variant?: "dark" | "light" | "monogram";
  tone?: "dark" | "light";
  size?: "sm" | "md" | "lg";
  className?: string;
  priority?: boolean;
}

const SIZE_CLASS = {
  sm: "h-9 w-auto sm:h-10",
  md: "h-11 w-auto sm:h-[50px]",
  lg: "h-[52px] w-auto sm:h-14",
} as const;

const LOGO_WIDTH = 893;
const LOGO_HEIGHT = 456;

export function OrIsraelLogo({
  size = "md",
  className = "",
  priority = false,
}: OrIsraelLogoProps) {
  return (
    <Image
      src="/or-israel-logo.png"
      alt="Or Israel México"
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      priority={priority}
      sizes="(max-width: 640px) 96px, 120px"
      className={`object-contain ${SIZE_CLASS[size]} ${className}`.trim()}
    />
  );
}
