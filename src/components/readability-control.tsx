import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
const SAMPLE_SIZES = [
  "text-[17px]",
  "text-[21.25px]",
  "text-[25.5px]",
  "text-[29.75px]",
  "text-[34px]",
  "text-[38.25px]",
  "text-[42.5px]",
  "text-[46.75px]",
  "text-[51px]",
  "text-[55.25px]",
  "text-[59.5px]",
  "text-[63.75px]",
  "text-[68px]",
];
export function ReadabilityControl({
  value,
  onChange,
  corrected,
}: {
  value: number;
  onChange: (v: number) => void;
  corrected: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="readability" className="text-base">
          Preferred text size {corrected ? "with correction" : "without correction"}
        </Label>
        <output htmlFor="readability" className="shrink-0 font-bold text-primary">
          {value}×
        </output>
      </div>
      <input
        id="readability"
        type="range"
        min="1"
        max="4"
        step="0.25"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-8 w-full cursor-pointer accent-primary"
        aria-label="Preferred text size"
      />
      <div className="flex justify-between text-sm text-muted-foreground">
        <span>Standard</span>
        <span>4× larger</span>
      </div>
      <div
        className="flex min-h-64 items-center border-y border-border bg-accent/40 px-4 py-6"
        aria-label="Sample text"
      >
        <p
          className={cn(
            "break-words leading-tight",
            SAMPLE_SIZES[Math.round((value - 1) * 4)] ?? SAMPLE_SIZES[0],
          )}
        >
          Reading feels comfortable.
        </p>
      </div>
      <p className="text-sm text-muted-foreground">
        A personal preference, not an eye test. If you are using another device, check the suggested
        settings on that screen before relying on them.
      </p>
    </div>
  );
}
