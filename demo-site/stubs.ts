/** Parts of the full app that the public demo leaves out: accounts, the server runtime and AI calls. */
export * from "@tanstack/react-router";
export const useServerFn = <T>(fn: T): T => fn;
const signedOut = { data: { user: null, session: null }, error: null };
const unavailable = {
  data: { user: null, session: null },
  error: new Error("Sign-in is off in this demo."),
};
export const supabase = {
  auth: {
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    getUser: async () => signedOut,
    getSession: async () => signedOut,
    signOut: async () => ({ error: null }),
    signUp: async () => unavailable,
    signInWithPassword: async () => unavailable,
    signInWithOAuth: async () => unavailable,
  },
};
export const createClient = () => supabase;
export const aiModel = () => null;
export const streamText = () => {
  throw new Error("AI is off in this demo.");
};
