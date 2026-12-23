import { ClipboardList, HeartPulse, PhoneCall, Stethoscope, Users } from "lucide-react";
import { ROLE_NAME } from "@/domain/day-log";
import { cn } from "@/lib/utils";

const ICON = {
  patient: HeartPulse,
  caregiver: Users,
  clinician: Stethoscope,
  coordinator: PhoneCall,
  admin: ClipboardList,
} as const;
export type RoleId = keyof typeof ICON;
/** The same mark for a user on the sign-in page, in the header, in the story and in the shared day. */
export function RoleMark({ role, dark }: { role: string; dark?: boolean }) {
  const Icon = ICON[role as RoleId] ?? Users;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold",
        dark ? "bg-primary-foreground text-primary" : "bg-accent text-accent-foreground",
      )}
    >
      <Icon size={16} aria-hidden="true" /> {ROLE_NAME[role] ?? role}
    </span>
  );
}
