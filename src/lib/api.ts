import type { Backend } from "./backend";
import { createLiveBackend } from "./live";
import { createDemoBackend } from "./demo";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Live (Supabase) when both build variables are set, otherwise demo mode in this browser. */
export const api: Backend = URL_ && KEY ? createLiveBackend(URL_, KEY) : createDemoBackend();
