import { modelPages } from "./modelPages";
import { referencePages } from "./referencePages";
import { startPages } from "./startPages";
import { taxPages } from "./taxPages";
import { usingPages } from "./usingPages";

const [what, start, reading] = startPages;

export const pages = [what, start, reading, ...taxPages, ...referencePages, ...usingPages, ...modelPages];
