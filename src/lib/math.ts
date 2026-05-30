export function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
export function gcdMultiple(nums: number[]): number {
  return nums.reduce((acc, n) => gcd(acc, n));
}
export function simplifyRatio(nums: number[]): number[] {
  const g = gcdMultiple(nums);
  return nums.map((n) => n / g);
}

export const PARTNER_COLORS = [
  "#667eea","#f5576c","#4facfe","#43e97b",
  "#fa709a","#a18cd1","#f7971e","#84fab0",
  "#fddb92","#56ab2f","#c471ed","#fccb90",
];

export const PARTNER_EMOJIS = [
  "👦","👧","🧑","👩","👴","👵","🧔","🧕","🧑‍💼","👩‍🏫","🧑‍🌾","👩‍🎨",
];

export type FormulaKey = "ZERO" | "MINING15" | "MINING30";

export interface DeductionItem {
  label: string;
  short: string;
  rate: number;
  color: string;
  bg: string;
}

export const FORMULAS: Record<FormulaKey, { label: string; subtitle: string; badge: string; badgeColor: string; items: DeductionItem[] }> = {
  ZERO: {
    label: "Zero-Mining",
    subtitle: "No Mining Royalty / DFMT",
    badge: "15%",
    badgeColor: "bg-rose-500",
    items: [
      { label: "Income Tax",       short: "IT",         rate: 2,   color: "text-red-700",    bg: "bg-red-50"    },
      { label: "GST",              short: "GST",        rate: 2,   color: "text-orange-700", bg: "bg-orange-50" },
      { label: "Security Deposit", short: "Sec.Dep",    rate: 10,  color: "text-yellow-700", bg: "bg-yellow-50" },
      { label: "Labour Welfare",   short: "Lab.Welf",   rate: 1,   color: "text-green-700",  bg: "bg-green-50"  },
    ],
  },
  MINING15: {
    label: "Mining-15",
    subtitle: "Mining Royalty 1.5% + DFMT 0.15%",
    badge: "16.65%",
    badgeColor: "bg-blue-500",
    items: [
      { label: "Income Tax",       short: "IT",         rate: 2,    color: "text-red-700",    bg: "bg-red-50"    },
      { label: "GST",              short: "GST",        rate: 2,    color: "text-orange-700", bg: "bg-orange-50" },
      { label: "Security Deposit", short: "Sec.Dep",    rate: 10,   color: "text-yellow-700", bg: "bg-yellow-50" },
      { label: "Labour Welfare",   short: "Lab.Welf",   rate: 1,    color: "text-green-700",  bg: "bg-green-50"  },
      { label: "Mining Royalty",   short: "Min.Roy",    rate: 1.5,  color: "text-blue-700",   bg: "bg-blue-50"   },
      { label: "DFMT",             short: "DFMT",       rate: 0.15, color: "text-purple-700", bg: "bg-purple-50" },
    ],
  },
  MINING30: {
    label: "Mining-30",
    subtitle: "Mining Royalty 3% + DFMT 0.30%",
    badge: "18.30%",
    badgeColor: "bg-indigo-600",
    items: [
      { label: "Income Tax",       short: "IT",         rate: 2,   color: "text-red-700",    bg: "bg-red-50"    },
      { label: "GST",              short: "GST",        rate: 2,   color: "text-orange-700", bg: "bg-orange-50" },
      { label: "Security Deposit", short: "Sec.Dep",    rate: 10,  color: "text-yellow-700", bg: "bg-yellow-50" },
      { label: "Labour Welfare",   short: "Lab.Welf",   rate: 1,   color: "text-green-700",  bg: "bg-green-50"  },
      { label: "Mining Royalty",   short: "Min.Roy",    rate: 3,   color: "text-blue-700",   bg: "bg-blue-50"   },
      { label: "DFMT",             short: "DFMT",       rate: 0.30,color: "text-purple-700", bg: "bg-purple-50" },
    ],
  },
};

export function formatINR(n: number): string {
  return "₹" + n.toLocaleString("en-IN");
}

export function computeDistribution(capitals: number[], totalProfit: number) {
  // Single proprietor — full amount, no ratio needed
  if (capitals.length === 1) {
    return { ratio: [1], profits: [totalProfit], ratioSum: 1 };
  }
  // Partners with 0 capital get 0 share; only compute ratio on non-zero ones
  const nonZero = capitals.filter(c => c > 0);
  if (nonZero.length === 0) {
    return { ratio: capitals.map(() => 0), profits: capitals.map(() => 0), ratioSum: 0 };
  }
  const g = gcdMultiple(nonZero);
  const ratio = capitals.map(c => c > 0 ? Math.round(c / g) : 0);
  const total = ratio.reduce((a, b) => a + b, 0);
  const profits = ratio.map((r) => Math.round((r / total) * totalProfit));
  const diff = totalProfit - profits.reduce((a, b) => a + b, 0);
  const firstNonZero = profits.findIndex((_, i) => ratio[i] > 0);
  if (diff !== 0 && firstNonZero >= 0) profits[firstNonZero] += diff;
  return { ratio, profits, ratioSum: total };
}

export function calcDeductions(gross: number, items: DeductionItem[]) {
  const rounded = items.map((d) => Math.round(gross * d.rate / 100));
  const totalDed = rounded.reduce((a, b) => a + b, 0);
  return { rounded, totalDed, net: gross - totalDed };
}
