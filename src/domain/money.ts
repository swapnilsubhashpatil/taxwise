export type Paise = number;

export const rupees = (amount: number): Paise => Math.round(amount * 100);
export const toRupees = (paise: Paise): number => paise / 100;

export function parseAmount(text: string): Paise | null {
  const cleaned = text.replace(/₹|rs\.?|inr|,|\s/gi, "");
  if (cleaned === "" || cleaned === "-") return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return rupees(Number(cleaned));
}

export const roundToNearest = (paise: Paise, stepRupees: number): Paise => {
  const step = stepRupees * 100;
  return Math.round(paise / step) * step;
};

export const roundDown = (paise: Paise, stepRupees: number): Paise => {
  const step = stepRupees * 100;
  return Math.floor(paise / step) * step;
};

export function formatInr(paise: Paise): string {
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100).toString();
  const fraction = abs % 100;
  const lastThree = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  const grouped = rest ? `${rest},${lastThree}` : lastThree;
  const tail = fraction ? `.${fraction.toString().padStart(2, "0")}` : "";
  return `${negative ? "-" : ""}₹${grouped}${tail}`;
}
