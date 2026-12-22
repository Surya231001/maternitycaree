import { useEffect, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SAVE_ERROR } from "./space";

export type ActionField = {
  name: string;
  label: string;
  type: "text" | "textarea" | "date" | "time" | "select" | "number";
  required?: boolean;
  options?: { value: string; label: string }[];
  initial?: string;
  min?: string;
  /** Shown and checked only when this is true for the values so far. */
  when?: (values: Record<string, string>) => boolean;
};
export type ActionSpec = {
  title: string;
  description: string;
  /** Words to read out, always the same, in each language. */
  script?: { language: string; lines: string[] }[];
  submit: string;
  fields: ActionField[];
  /** Returns a message when the values can't be used. */
  check?: (values: Record<string, string>) => string | undefined;
  run: (values: Record<string, string>) => Promise<unknown>;
};

/** One small form for every staff action, so each action has the same shape and error handling. */
export function ActionDialog({ spec, onClose }: { spec: ActionSpec | null; onClose: () => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [spoken, setSpoken] = useState(0);
  useEffect(() => {
    setValues(Object.fromEntries((spec?.fields ?? []).map((f) => [f.name, f.initial ?? ""])));
    setProblem("");
  }, [spec]);
  if (!spec) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const missing = spec.fields.find(
      (f) => f.required && (f.when?.(values) ?? true) && !(values[f.name] ?? "").trim(),
    );
    const issue = missing
      ? missing.label.endsWith("?")
        ? `Please answer: ${missing.label}`
        : `${missing.label} is needed.`
      : spec.check?.(values);
    if (issue) return setProblem(issue);
    setBusy(true);
    setProblem("");
    try {
      await spec.run(values);
      onClose();
    } catch {
      setProblem(SAVE_ERROR);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-[calc(100%-2rem)] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogTitle>{spec.title}</DialogTitle>
        <DialogDescription>{spec.description}</DialogDescription>
        {spec.script && (
          <div className="rounded-xl bg-secondary p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="font-semibold">Read this to her</p>
              <div className="flex gap-3">
                {spec.script.map((x, i) => (
                  <button
                    key={x.language}
                    type="button"
                    aria-pressed={spoken === i}
                    className={
                      spoken === i ? "min-h-11 font-semibold" : "min-h-11 text-primary underline"
                    }
                    onClick={() => setSpoken(i)}
                  >
                    {x.language}
                  </button>
                ))}
              </div>
            </div>
            {spec.script[spoken]?.lines.map((line) => (
              <p key={line} className="mt-1">
                {line}
              </p>
            ))}
          </div>
        )}
        <form onSubmit={submit} className="grid gap-4" noValidate>
          {spec.fields.map((f) => {
            if (f.when && !f.when(values)) return null;
            const id = `action-${f.name}`;
            const set = (value: string) => setValues((v) => ({ ...v, [f.name]: value }));
            return (
              <div key={f.name} className="grid gap-2">
                <Label htmlFor={id} id={`${id}-label`}>
                  {f.label}
                  {f.required ? "" : " (optional)"}
                </Label>
                {f.type === "select" ? (
                  <Select value={values[f.name] ?? ""} onValueChange={set}>
                    <SelectTrigger
                      id={id}
                      aria-labelledby={`${id}-label`}
                      className="min-h-11 w-full text-base"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(f.options ?? []).map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : f.type === "textarea" ? (
                  <Textarea
                    id={id}
                    rows={5}
                    maxLength={500}
                    className="text-base"
                    value={values[f.name] ?? ""}
                    onChange={(e) => set(e.target.value)}
                  />
                ) : (
                  <Input
                    id={id}
                    type={f.type}
                    {...(f.type === "number" ? { step: "any", inputMode: "decimal" as const } : {})}
                    className="min-h-11 text-base"
                    {...(f.min ? { min: f.min } : {})}
                    maxLength={120}
                    value={values[f.name] ?? ""}
                    onChange={(e) => set(e.target.value)}
                  />
                )}
              </div>
            );
          })}
          {problem && (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          )}
          <button type="submit" className="care-button care-button-primary" disabled={busy}>
            {busy ? "Saving…" : spec.submit}
          </button>
          <button type="button" className="care-button care-button-quiet" onClick={onClose}>
            Not now
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
