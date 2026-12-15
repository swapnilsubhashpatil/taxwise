import type { UploadFile } from "./api.ts";

export const MAX_BYTES = 2 * 1024 * 1024;
const TEXT = /\.(json|txt|csv)$/i;

export async function readPicked(list: FileList | File[]): Promise<{ files: UploadFile[]; skipped: string[] }> {
  const files: UploadFile[] = [];
  const skipped: string[] = [];
  for (const file of Array.from(list)) {
    const name = file.name;
    if (name === "expected.json" || name === "meta.json") continue;
    if (!TEXT.test(name)) skipped.push(`${name} (not a .json, .txt or .csv export)`);
    else if (file.size > MAX_BYTES) skipped.push(`${name} (larger than 2 MB)`);
    else files.push({ name, text: await file.text() });
  }
  return { files, skipped };
}

export const openNewCase = () => window.dispatchEvent(new Event("tw:new-case"));
