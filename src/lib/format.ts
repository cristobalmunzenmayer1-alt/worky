const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("es-CL", { notation: "compact", maximumFractionDigits: 1 });

export const money = (n: number) => clp.format(Math.round(Number(n) || 0));
export const moneyCompact = (n: number) => "$" + compact.format(Number(n) || 0);
export const percent = (n: number) => `${Math.round(n)}%`;
