import type { ReactNode } from "react";

export type DocPage = { slug: string; group: string; title: string; description: string; body: ReactNode };

export const doc = (slug: string, group: string, title: string, description: string, body: ReactNode): DocPage => ({ slug, group, title, description, body });
