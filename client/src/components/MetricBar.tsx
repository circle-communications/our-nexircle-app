import { useState, useEffect } from "react";

interface MetricBarProps {
  value: number;
  max: number;
  label: string;
  sublabel?: string;
  color?: string;
  showValue?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  height?: number;
  animationDelay?: number;
}

export default function MetricBar({
  value,
  max,
  label,
  sublabel,
  color = "bg-primary",
  showValue = true,
  valuePrefix = "",
  valueSuffix = "",
  height = 8,
  animationDelay = 0,
}: MetricBarProps) {
  const [width, setWidth] = useState(0);
  const percentage = max > 0 ? (value / max) * 100 : 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      setWidth(percentage);
    }, animationDelay);
    return () => clearTimeout(timer);
  }, [percentage, animationDelay]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{label}</p>
          {sublabel && (
            <p className="text-xs text-muted-foreground">{sublabel}</p>
          )}
        </div>
        {showValue && (
          <p className="text-sm font-semibold tabular-nums">
            {valuePrefix}{value.toLocaleString()}{valueSuffix}
          </p>
        )}
      </div>
      <div 
        className="w-full bg-muted rounded-full overflow-hidden"
        style={{ height: `${height}px` }}
      >
        <div
          className={`h-full ${color} rounded-full transition-all duration-1000 ease-out`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}
