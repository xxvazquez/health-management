// The database as every function reaches it, with the key that passes all row rules.

import { createClient } from "npm:@supabase/supabase-js@2";
import { secretKey } from "./keys.ts";
import { patientFetch } from "./patient.ts";

export const database = createClient(Deno.env.get("SUPABASE_URL")!, secretKey()!, { global: { fetch: patientFetch() } });
