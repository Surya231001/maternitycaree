import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

/** The two numbers from a blood pressure machine, named the way the screen shows them. */
export function PressureFields({
  systolic,
  diastolic,
  onSystolic,
  onDiastolic,
}: {
  systolic: string;
  diastolic: string;
  onSystolic: (value: string) => void;
  onDiastolic: (value: string) => void;
}) {
  return (
    <div>
      <div className="grid max-w-md grid-cols-2 gap-3">
        {(
          [
            ["bp-top", "Top number", systolic, onSystolic],
            ["bp-bottom", "Bottom number", diastolic, onDiastolic],
          ] as const
        ).map(([id, label, value, set]) => (
          <div key={id} className="grid gap-2">
            <Label htmlFor={id} className="text-base">
              {label}
            </Label>
            <Input
              id={id}
              inputMode="numeric"
              maxLength={3}
              className="min-h-14 bg-card text-xl"
              value={value}
              onChange={(e) => set(e.target.value.replace(/\D/g, ""))}
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-muted-foreground">
        Sit with your feet flat and rest for 5 minutes before you measure.
      </p>
    </div>
  );
}
