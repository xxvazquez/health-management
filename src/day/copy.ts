import type { Entry } from "@/data/store";
import { buildExport, downloadFile } from "@/lib/exportData";
import { supabase } from "@/lib/supabase/client";
import { dayOf } from "./time";

const TIMEOUT_MS = 120_000;

export interface Copy {
  file: File;
  records: number;
}

/** To a stranger the database answers "no records", not "no". That would make an empty copy look like a whole one. */
async function signedInAs(owner: string) {
  const { data } = await supabase!.auth.getSession();
  if (data.session?.user.id !== owner) throw new Error("Not signed in");
}

async function gather(owner: string, waiting: Entry[]): Promise<Copy> {
  await signedInAs(owner);
  const bundle = await buildExport(owner);
  await signedInAs(owner);
  const notSent = waiting.map(({ table, row, base }) => ({ table, row, base }));
  const text = JSON.stringify({ ...bundle, notSent }, null, 2);
  return { file: new File([text], `lauva-${dayOf(new Date())}.json`, { type: "application/json" }), records: bundle.totalRows };
}

/** Everything the account holds in one file, with the changes that only this device has yet. */
export async function makeCopy(owner: string, waiting: Entry[]): Promise<Copy> {
  let timer = 0;
  const late = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error("Took too long")), TIMEOUT_MS);
  });
  try {
    return await Promise.race([gather(owner, waiting), late]);
  } finally {
    window.clearTimeout(timer);
  }
}

/** An iPhone keeps a file through its share sheet, which opens only right after a tap. Elsewhere it is downloaded.
 * False when it isn't kept yet: the person closed the share sheet without choosing, or the phone wants another tap for it. */
export async function keep(file: File): Promise<boolean> {
  const content = { files: [file], title: file.name };
  if (navigator.canShare?.(content) && window.matchMedia("(pointer: coarse)").matches) {
    try {
      await navigator.share(content);
      return true;
    } catch (error) {
      if (["AbortError", "NotAllowedError"].includes((error as Error).name)) return false;
    }
  }
  downloadFile(file.name, file);
  return true;
}
