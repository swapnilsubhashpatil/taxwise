import { Icon } from "../icons";
import { FILES } from "./caseData";
import { RefChip } from "./Marks";

export function CaseFiles() {
  return (
    <div>
      <p className="px-5 pt-4 pb-3 text-sm text-ink">load_case: 5 files read, PAN matches</p>
      <ul className="divide-y divide-line border-t border-line">
        {FILES.map((file) => (
          <li key={file.name} className="grid gap-1 px-5 py-3 text-[13px] sm:grid-cols-[10rem_1fr_auto] sm:items-center sm:gap-4">
            <span className="num flex items-center gap-2 text-ink">
              <Icon name="check" size={12} className="text-good" />
              {file.name}
            </span>
            <span className="text-hushed">
              {file.what}, <span className="num text-ink">{file.figure}</span>
            </span>
            <RefChip>{file.ref}</RefChip>
          </li>
        ))}
      </ul>
    </div>
  );
}
