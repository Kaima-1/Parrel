import { STAR_D } from "@/components/ui/icons";

interface StarsProps {
  value: number;
  size?: number;
  className?: string;
}

/** Read only star rating that supports halves and decimals (4.3 fills 4 stars and 30 percent of the fifth). */
export default function Stars({ value, size = 16, className = "" }: StarsProps) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <svg width={size} height={size} viewBox="0 0 24 24" className="absolute inset-0 text-gray-300 dark:text-gray-600" fill="currentColor"><path d={STAR_D} /></svg>
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <svg width={size} height={size} viewBox="0 0 24 24" className="text-amber-400" fill="currentColor"><path d={STAR_D} /></svg>
            </span>
          </span>
        );
      })}
    </span>
  );
}
