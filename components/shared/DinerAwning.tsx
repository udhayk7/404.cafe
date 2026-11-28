import { cn } from "@/lib/utils";

interface DinerAwningProps {
  className?: string;
  height?: number;
}

export function DinerAwning({ className, height = 32 }: DinerAwningProps) {
  return (
    <div className={cn("relative w-full overflow-hidden select-none z-20", className)}>
      <svg
        className="w-full h-8 md:h-10 block"
        preserveAspectRatio="none"
        viewBox="0 0 400 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Repeating Red and Cream Awning Stripes */}
          <pattern
            id="awningStripes"
            width="40"
            height="26"
            patternUnits="userSpaceOnUse"
          >
            {/* Cream Stripe */}
            <rect x="0" y="0" width="20" height="26" fill="#FDF6EB" />
            {/* Red / Burgundy Stripe with subtle vertical depth */}
            <rect x="20" y="0" width="20" height="26" fill="#8B1E1E" />
            <rect x="36" y="0" width="4" height="26" fill="#751515" opacity="0.3" />
          </pattern>

          {/* Scallop drops pattern */}
          <pattern
            id="awningScallops"
            width="40"
            height="10"
            patternUnits="userSpaceOnUse"
            patternTransform="translate(0, 22)"
          >
            {/* Cream Scallop */}
            <path
              d="M0 0 Q10 10 20 0 Z"
              fill="#FDF6EB"
              stroke="#751515"
              strokeWidth="0.8"
            />
            {/* Red Scallop */}
            <path
              d="M20 0 Q30 10 40 0 Z"
              fill="#8B1E1E"
              stroke="#5E1010"
              strokeWidth="0.8"
            />
          </pattern>

          {/* Drop shadow */}
          <filter id="awningShadow" x="0" y="0" width="400" height="36" filterUnits="userSpaceOnUse">
            <feDropShadow dx="0" dy="2" stdDeviation="1.5" floodColor="#2A1010" floodOpacity="0.25" />
          </filter>
        </defs>

        {/* Main Upper Awning Body */}
        <rect width="400" height="24" fill="url(#awningStripes)" />

        {/* Scallop Fringe at Bottom */}
        <g filter="url(#awningShadow)">
          <rect y="22" width="400" height="10" fill="url(#awningScallops)" />
        </g>
      </svg>
    </div>
  );
}

