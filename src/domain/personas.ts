import type { DemoState, Persona, Role } from "./types";

export const DEFAULT_PERSONA_ID = "p-asha";

/** Each role's home screen in the demo. */
export const ROLE_HOME = {
  patient: "/demo/patient",
  caregiver: "/demo/caregiver",
  clinician: "/demo/care",
  operations: "/demo/ops",
  security_admin: "/demo/admin",
} as const satisfies Record<Role, string>;

export const ROLE_LABEL: Record<Role, string> = {
  patient: "Patient",
  caregiver: "Caregiver",
  clinician: "Clinician",
  operations: "Operations",
  security_admin: "Security admin",
};

export const isPersonaId = (state: DemoState, as: unknown): as is string =>
  typeof as === "string" && state.personas.some((p) => p.id === as);

/** The persona named by the `as` URL value, or the default when it is missing or unknown. */
export function resolvePersona(state: DemoState, as: unknown): Persona {
  const id = isPersonaId(state, as) ? as : DEFAULT_PERSONA_ID;
  return state.personas.find((p) => p.id === id)!;
}

/** First persona with one of these roles whose access has not been revoked. */
export const personaForRoles = (state: DemoState, roles: Role[]) =>
  state.personas.find((p) => roles.includes(p.role) && !p.revoked);
