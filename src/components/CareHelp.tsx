import { useState } from "react";
import { Phone, ArrowUpRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";

export function CareHelp() {
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState<string>();
  return (
    <>
      <button
        className="care-button care-button-quiet"
        onClick={() => {
          setNumber(undefined);
          setOpen(true);
        }}
      >
        <Phone size={16} aria-hidden="true" /> Get help
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md rounded-2xl">
          <DialogTitle>{number ? `Call ${number}?` : "Get help"}</DialogTitle>
          <DialogDescription>
            {number
              ? "This opens your phone to make a real call."
              : "Call for an emergency or for emotional support."}
          </DialogDescription>
          {number ? (
            <div className="flex flex-wrap gap-3">
              <a href={`tel:${number}`} className="care-button care-button-primary">
                Call {number} <ArrowUpRight size={16} />
              </a>
              <button
                className="care-button care-button-quiet"
                onClick={() => setNumber(undefined)}
              >
                Go back
              </button>
            </div>
          ) : (
            <>
              <p className="rounded-xl bg-secondary p-4 text-base">
                This demo has no clinic number. The two numbers below are real.
              </p>
              <button
                onClick={() => setNumber("112")}
                className="care-button border border-destructive text-destructive"
              >
                Emergency, 112
              </button>
              <button onClick={() => setNumber("14416")} className="care-button care-button-quiet">
                Emotional support, 14416
              </button>
            </>
          )}
          <DialogClose className="care-button care-button-quiet">Close help</DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
