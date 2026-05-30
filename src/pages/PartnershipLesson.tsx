import { useState, useCallback, useEffect } from "react";
import {
  PARTNER_NAMES,
  PARTNER_COLORS,
  DEFAULT_CAPITALS,
  DEFAULT_PROFITS,
  ROAD_SANCTIONS_PRESET,
  formatINR,
  computeDistribution,
  gcdMultiple,
} from "../lib/math";

interface Props {
  onHome: () => void;
}

interface SavedPreset {
  id: string;
  name: string;
  partnerCount: number;
  names: string[];
  capitals: number[];
  profit: number;
  amountType: "profit" | "bill";
  formulaChoice: "A" | "B";
  savedAt: number;
}

const STORAGE_KEY = "pm_saved_presets";

const HINDI_NUMS: Record<number, string> = {
  2: "दो", 3: "तीन", 4: "चार", 5: "पाँच",
  6: "छह", 7: "सात", 8: "आठ", 9: "नौ",
  10: "दस", 11: "ग्यारह", 12: "बारह",
};

const FORMULA_A = [
  { label: "Income Tax (IT)",  short: "IT",          rate: 2,    color: "text-red-700",    bg: "bg-red-50",    dot: "bg-red-500"    },
  { label: "GST",              short: "GST",          rate: 2,    color: "text-orange-700", bg: "bg-orange-50", dot: "bg-orange-500" },
  { label: "Security Deposit", short: "Sec. Dep.",    rate: 10,   color: "text-yellow-700", bg: "bg-yellow-50", dot: "bg-yellow-500" },
  { label: "Labour Welfare",   short: "Lab. Welfare", rate: 1,    color: "text-green-700",  bg: "bg-green-50",  dot: "bg-green-500"  },
];

const FORMULA_B = [
  { label: "Income Tax (IT)",  short: "IT",           rate: 2,    color: "text-red-700",    bg: "bg-red-50",    dot: "bg-red-500"    },
  { label: "GST",              short: "GST",           rate: 2,    color: "text-orange-700", bg: "bg-orange-50", dot: "bg-orange-500" },
  { label: "Security Deposit", short: "Sec. Dep.",     rate: 10,   color: "text-yellow-700", bg: "bg-yellow-50", dot: "bg-yellow-500" },
  { label: "Labour Welfare",   short: "Lab. Welfare",  rate: 1,    color: "text-green-700",  bg: "bg-green-50",  dot: "bg-green-500"  },
  { label: "Mining Royalty",   short: "Mining Roy.",   rate: 1.5,  color: "text-blue-700",   bg: "bg-blue-50",   dot: "bg-blue-500"   },
  { label: "DFMT",             short: "DFMT",          rate: 0.15, color: "text-purple-700", bg: "bg-purple-50", dot: "bg-purple-500" },
];

// Deductions are calculated on each partner's PROFIT share (not prorata amount)
function calcDeductions(gross: number, items: typeof FORMULA_A) {
  const rounded = items.map((d) => Math.round(gross * d.rate / 100));
  const totalDed = rounded.reduce((a, b) => a + b, 0);
  const net = gross - totalDed;
  return { rounded, totalDed, net };
}

export default function PartnershipLesson({ onHome }: Props) {
  const [partnerCount, setPartnerCount] = useState(2);
  const [capitals, setCapitals] = useState<number[]>(DEFAULT_CAPITALS[2]);
  const [profit, setProfit] = useState<number>(DEFAULT_PROFITS[2]);
  const [showSolution, setShowSolution] = useState(false);
  const [profitInput, setProfitInput] = useState(String(DEFAULT_PROFITS[2]));
  const [customNames, setCustomNames] = useState<string[]>(
    PARTNER_NAMES.slice(0, 2).map((p) => p.nameHindi)
  );
  const [presetActive, setPresetActive] = useState(false);
  const [formulaChoice, setFormulaChoice] = useState<"A" | "B">("A");
  const [amountType, setAmountType] = useState<"profit" | "bill">("profit");
  const [savedPresets, setSavedPresets] = useState<SavedPreset[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
    catch { return []; }
  });
  const [showSavePanel, setShowSavePanel] = useState(false);
  const [saveNameInput, setSaveNameInput] = useState("");
  const [showPresetsPanel, setShowPresetsPanel] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedPresets));
  }, [savedPresets]);

  const changePartnerCount = useCallback((n: number) => {
    setPartnerCount(n);
    setCapitals(DEFAULT_CAPITALS[n]);
    const p = DEFAULT_PROFITS[n];
    setProfit(p);
    setProfitInput(String(p));
    setShowSolution(false);
    setCustomNames((prev) =>
      PARTNER_NAMES.slice(0, n).map((def, i) => prev[i] ?? def.nameHindi)
    );
  }, []);

  const saveCurrentPreset = useCallback(() => {
    const name = saveNameInput.trim();
    if (!name) return;
    const preset: SavedPreset = {
      id: Date.now().toString(), name, partnerCount,
      names: [...customNames], capitals: [...capitals],
      profit, amountType, formulaChoice, savedAt: Date.now(),
    };
    setSavedPresets((prev) => [preset, ...prev].slice(0, 20));
    setSaveNameInput("");
    setShowSavePanel(false);
    setShowPresetsPanel(true);
  }, [saveNameInput, partnerCount, customNames, capitals, profit, amountType, formulaChoice]);

  const loadSavedPreset = useCallback((p: SavedPreset) => {
    setPartnerCount(p.partnerCount); setCapitals(p.capitals);
    setProfit(p.profit); setProfitInput(String(p.profit));
    setCustomNames(p.names); setFormulaChoice(p.formulaChoice);
    setAmountType(p.amountType); setShowSolution(false);
    setPresetActive(true); setShowPresetsPanel(false);
  }, []);

  const deleteSavedPreset = useCallback((id: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const loadRoadPreset = useCallback(() => {
    const p = ROAD_SANCTIONS_PRESET;
    setPartnerCount(p.partners.length);
    setCapitals(p.partners.map((x) => x.capital));
    setProfit(p.prorataProfit);
    setProfitInput(String(p.prorataProfit));
    setCustomNames(p.partners.map((x) => x.name));
    setShowSolution(false); setPresetActive(true);
  }, []);

  const clearPreset = useCallback((n: number) => {
    setPresetActive(false); changePartnerCount(n);
  }, [changePartnerCount]);

  const updateName = (idx: number, val: string) => {
    setCustomNames((prev) => { const next = [...prev]; next[idx] = val; return next; });
    setShowSolution(false);
  };
  const updateCapital = (idx: number, val: string) => {
    const num = parseInt(val.replace(/\D/g, ""), 10) || 0;
    const next = [...capitals]; next[idx] = num; setCapitals(next); setShowSolution(false);
  };
  const updateProfit = (val: string) => {
    const clean = val.replace(/\D/g, "");
    setProfitInput(clean);
    setProfit(parseInt(clean, 10) || 0);
    setShowSolution(false);
  };

  const { ratio, profits, ratioSum } = computeDistribution(capitals, profit);
  const g = gcdMultiple(capitals.filter((c) => c > 0).length > 0 ? capitals.filter((c) => c > 0) : [1]);
  const partners = PARTNER_NAMES.slice(0, partnerCount).map((p, i) => ({
    ...p,
    nameHindi: customNames[i] ?? p.nameHindi,
    capital: capitals[i] ?? 0,
    color: PARTNER_COLORS[i],
    ratio: ratio[i] ?? 0,
    profit: profits[i] ?? 0,
  }));
  const totalCapital = capitals.reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky Header */}
      <div className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={onHome} className="text-primary hover:opacity-70 transition-opacity text-xl cursor-pointer">←</button>
        <div className="flex-1">
          <h1 className="font-bold text-lg leading-tight">साझेदारी गणित</h1>
          <p className="text-xs text-muted-foreground">WAM Budget Head Calculator • Partnership Mathematics</p>
        </div>
        <span className="bg-primary text-primary-foreground text-xs px-3 py-1 rounded-full font-semibold">कक्षा 7</span>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">

        {/* Theory Box */}
        <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-2xl p-5 border border-purple-100">
          <h2 className="font-bold text-base text-purple-800 mb-3 flex items-center gap-2">
            <span>📖</span> साझेदारी क्या है? (What is Partnership?)
          </h2>
          <div className="space-y-2 text-sm text-purple-900">
            <p>जब दो या अधिक लोग मिलकर <strong>पूँजी लगाते</strong> हैं और व्यापार करते हैं, तो उसे <strong>साझेदारी</strong> कहते हैं।</p>
            <p className="text-xs text-purple-700 italic">When two or more people invest capital together in a business, it's called a Partnership.</p>
            <div className="bg-white/60 rounded-xl p-3 mt-3 font-mono text-center text-purple-800 font-semibold text-sm">
              लाभ का अनुपात = पूँजी का अनुपात
              <div className="text-xs font-normal text-purple-600 mt-1">Profit Ratio = Capital Ratio</div>
            </div>
            <div className="bg-white/60 rounded-xl p-3 font-mono text-center text-purple-800 font-semibold text-sm">
              किसी का लाभ = (उसका अनुपात ÷ कुल अनुपात) × कुल लाभ
              <div className="text-xs font-normal text-purple-600 mt-1">Partner's Profit = (Their Ratio ÷ Total Ratio) × Total Profit</div>
            </div>
          </div>
        </div>

        {/* Road Sanctions Preset */}
        <div className="rounded-2xl overflow-hidden border-2 border-amber-300 shadow-sm">
          <div className="bg-amber-500 text-white px-4 py-2 flex items-center gap-2 text-sm font-bold">
            <span>🏗️</span> Preset: Road Works — 9 Sanctions
            <span className="ml-auto text-xs font-normal opacity-80">Ready to load</span>
          </div>
          <div className="bg-amber-50 px-4 py-3">
            <div className="grid grid-cols-3 gap-2 text-xs mb-3">
              <div className="bg-white rounded-lg p-2 text-center border border-amber-200">
                <div className="font-bold text-amber-800">Khakdi to Motavida</div>
                <div className="text-muted-foreground mt-0.5">0/0 to 4/0 km</div>
                <div className="font-mono text-xs mt-1 space-y-0.5">
                  <div>789: ₹40,10,782</div><div>796: ₹30,67,069</div><div>337: ₹1,65,14,986</div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 text-center border border-amber-200">
                <div className="font-bold text-amber-800">Obra Chalwa Road</div>
                <div className="text-muted-foreground mt-0.5">0/0 to 0/500</div>
                <div className="font-mono text-xs mt-1 space-y-0.5">
                  <div>337: ₹20,29,375</div><div>789: ₹4,92,848</div><div>796: ₹3,76,884</div>
                </div>
              </div>
              <div className="bg-white rounded-lg p-2 text-center border border-amber-200">
                <div className="font-bold text-amber-800">Morwal to Kalunda</div>
                <div className="text-muted-foreground mt-0.5">0/0 to 1/0</div>
                <div className="font-mono text-xs mt-1 space-y-0.5">
                  <div>337: ₹41,29,600</div><div>789: ₹10,02,903</div><div>796: ₹7,66,925</div>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-xs mb-3">
              <span className="bg-white border border-amber-300 rounded-full px-3 py-1 font-mono">Total Sanction: <strong>₹3,23,91,372</strong></span>
              <span className="bg-white border border-amber-300 rounded-full px-3 py-1 font-mono">Profit: <strong>₹66,80,079</strong></span>
              <span className="bg-green-100 border border-green-300 rounded-full px-3 py-1 font-mono font-bold text-green-800">13% Prorata: ₹8,68,411</span>
            </div>
            <button
              onClick={loadRoadPreset}
              className={`w-full py-2.5 rounded-xl font-bold text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
                presetActive ? "bg-green-600 text-white" : "bg-amber-500 hover:bg-amber-600 text-white"
              }`}
            >
              {presetActive ? "✅ Preset Loaded — scroll down & click गणना करें" : "⚡ Load This Preset → 9 Partners + ₹8,68,411 Profit"}
            </button>
          </div>
        </div>

        {/* My Saved Presets */}
        <div className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden">
          <button
            onClick={() => setShowPresetsPanel((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/40 transition-colors"
          >
            <span className="font-bold text-sm flex items-center gap-2">
              📁 मेरे Presets / My Saved Presets
              {savedPresets.length > 0 && (
                <span className="bg-primary text-primary-foreground text-xs rounded-full px-2 py-0.5">{savedPresets.length}</span>
              )}
            </span>
            <span className="text-muted-foreground text-sm">{showPresetsPanel ? "▲" : "▼"}</span>
          </button>
          {showPresetsPanel && (
            <div className="border-t border-border px-4 pb-4 pt-3 space-y-2">
              {savedPresets.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  कोई preset नहीं — नीचे भरकर "Save Preset" दबाएं<br/>
                  <span className="text-xs">No presets yet. Fill in your data below and save.</span>
                </p>
              ) : (
                savedPresets.map((p) => (
                  <div key={p.id} className="flex items-start gap-2 bg-muted/30 rounded-xl px-3 py-2 border border-border">
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-2">
                        <span>{p.partnerCount} partners</span>
                        <span>Formula {p.formulaChoice}</span>
                        <span>{p.amountType === "bill" ? "Bill" : "Profit"} ₹{p.profit.toLocaleString("en-IN")}</span>
                      </div>
                      <div className="text-xs text-muted-foreground/60 mt-0.5">
                        {p.names.slice(0, 3).join(", ")}{p.partnerCount > 3 ? ` +${p.partnerCount - 3}` : ""}
                      </div>
                    </div>
                    <div className="flex gap-1 flex-shrink-0 mt-0.5">
                      <button onClick={() => loadSavedPreset(p)} className="text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg font-bold cursor-pointer hover:opacity-90">Load</button>
                      <button onClick={() => deleteSavedPreset(p.id)} className="text-xs px-2 py-1.5 bg-red-100 text-red-600 rounded-lg font-bold cursor-pointer hover:bg-red-200">✕</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Partner Count Selector */}
        <div>
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wider mb-3">
            साझेदारों की संख्या चुनें / Choose Number of Partners
          </h3>
          <div className="flex flex-wrap gap-2">
            {[2,3,4,5,6,7,8,9,10,11,12].map((n) => (
              <button
                key={n}
                onClick={() => clearPreset(n)}
                className={`px-4 py-2 rounded-xl font-bold text-sm transition-all cursor-pointer ${
                  partnerCount === n && !presetActive
                    ? "bg-primary text-primary-foreground shadow-lg scale-105"
                    : "bg-white border border-border text-foreground hover:border-primary"
                }`}
              >
                {n} <span className="font-normal text-xs">({HINDI_NUMS[n]})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Partners Capital Input */}
        <div>
          <h3 className="font-bold text-sm text-muted-foreground uppercase tracking-wider mb-3">
            साझेदारों की पूँजी / Partners' Capital (Sanction Amount)
          </h3>
          <div className="space-y-3">
            {partners.map((p, i) => (
              <div key={i} className="flex items-center gap-3 bg-white rounded-xl px-4 py-3 shadow-sm border border-border">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold text-white flex-shrink-0" style={{ background: p.color }}>
                  {p.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={customNames[i] ?? ""}
                    onChange={(e) => updateName(i, e.target.value)}
                    placeholder={PARTNER_NAMES[i].nameHindi}
                    className="font-semibold text-sm w-full bg-transparent border-b-2 border-dashed focus:outline-none focus:border-primary pb-0.5"
                    style={{ borderColor: p.color + "88" }}
                  />
                  <div className="text-xs text-muted-foreground mt-0.5">साझेदार {i + 1} / Partner {i + 1}</div>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-muted-foreground font-bold text-sm">₹</span>
                  <input
                    type="number" min={0} value={capitals[i] || ""}
                    onChange={(e) => updateCapital(i, e.target.value)}
                    className="w-28 text-right font-bold text-sm bg-muted rounded-lg px-2 py-1 border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Total Capital Visual */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border">
          <div className="flex justify-between items-center mb-3">
            <span className="font-semibold text-sm">कुल पूँजी / Total Capital</span>
            <span className="font-bold text-primary">{formatINR(totalCapital)}</span>
          </div>
          <div className="flex rounded-xl overflow-hidden h-8 gap-0.5">
            {partners.map((p, i) => (
              <div
                key={i}
                title={`${p.nameHindi}: ${formatINR(p.capital)}`}
                className="flex items-center justify-center text-xs font-bold text-white transition-all duration-500"
                style={{
                  width: totalCapital > 0 ? `${(p.capital / totalCapital) * 100}%` : `${100 / partnerCount}%`,
                  background: p.color,
                  minWidth: totalCapital > 0 && p.capital > 0 ? "2%" : "0",
                }}
              >
                {totalCapital > 0 && (p.capital / totalCapital) > 0.08 ? p.emoji : ""}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {partners.map((p, i) => (
              <span key={i} className="text-xs flex items-center gap-1">
                <span className="w-2 h-2 rounded-full inline-block" style={{ background: p.color }}></span>
                {p.nameHindi}
              </span>
            ))}
          </div>
        </div>

        {/* Amount Type + Profit/Bill Input */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border">
          <div className="flex items-center justify-between mb-3">
            <label className="font-semibold text-sm">
              {amountType === "profit" ? "कुल लाभ / Total Profit" : "बिल राशि / Bill Amount"}
            </label>
            <div className="flex rounded-lg border border-border overflow-hidden text-xs font-bold">
              <button
                onClick={() => setAmountType("profit")}
                className={`px-3 py-1.5 cursor-pointer transition-colors ${amountType === "profit" ? "bg-green-600 text-white" : "bg-white text-muted-foreground hover:bg-muted"}`}
              >Profit</button>
              <button
                onClick={() => setAmountType("bill")}
                className={`px-3 py-1.5 cursor-pointer transition-colors ${amountType === "bill" ? "bg-blue-600 text-white" : "bg-white text-muted-foreground hover:bg-muted"}`}
              >Bill Amount</button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-2xl font-bold ${amountType === "profit" ? "text-green-600" : "text-blue-600"}`}>₹</span>
            <input
              type="number" min={0} value={profitInput}
              onChange={(e) => updateProfit(e.target.value)}
              className={`flex-1 text-2xl font-bold rounded-xl px-4 py-3 border focus:outline-none focus:ring-2 ${
                amountType === "profit"
                  ? "text-green-600 bg-green-50 border-green-200 focus:ring-green-400"
                  : "text-blue-600 bg-blue-50 border-blue-200 focus:ring-blue-400"
              }`}
              placeholder={amountType === "profit" ? "लाभ डालें" : "बिल राशि डालें"}
            />
          </div>
        </div>

        {/* Formula Selector */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-border">
          <div className="font-semibold text-sm mb-3">कटौती सूत्र / Deduction Formula</div>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setFormulaChoice("A")}
              className={`rounded-xl border-2 p-3 text-left transition-all cursor-pointer ${formulaChoice === "A" ? "border-rose-500 bg-rose-50" : "border-border bg-white hover:border-rose-300"}`}
            >
              <div className={`font-bold text-sm mb-1 ${formulaChoice === "A" ? "text-rose-700" : "text-foreground"}`}>
                {formulaChoice === "A" ? "✅ " : ""}Formula A
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div>IT 2% · GST 2%</div>
                <div>Sec. Deposit 10%</div>
                <div>Labour Welfare 1%</div>
                <div className="font-bold text-rose-600 mt-1">Total: 15%</div>
              </div>
            </button>
            <button
              onClick={() => setFormulaChoice("B")}
              className={`rounded-xl border-2 p-3 text-left transition-all cursor-pointer ${formulaChoice === "B" ? "border-indigo-500 bg-indigo-50" : "border-border bg-white hover:border-indigo-300"}`}
            >
              <div className={`font-bold text-sm mb-1 ${formulaChoice === "B" ? "text-indigo-700" : "text-foreground"}`}>
                {formulaChoice === "B" ? "✅ " : ""}Formula B
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <div>IT 2% · GST 2%</div>
                <div>Sec. Deposit 10% · LW 1%</div>
                <div>Mining Royalty 1.5%</div>
                <div>DFMT 0.15%</div>
                <div className="font-bold text-indigo-600 mt-1">Total: 16.65%</div>
              </div>
            </button>
          </div>
        </div>

        {/* Save Preset */}
        {!showSavePanel ? (
          <button
            onClick={() => { setShowSavePanel(true); setSaveNameInput(""); }}
            className="w-full py-2.5 border-2 border-dashed border-border rounded-2xl text-sm font-semibold text-muted-foreground hover:border-primary hover:text-primary transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            💾 इस setup को Save करें / Save as Preset
          </button>
        ) : (
          <div className="bg-white rounded-2xl p-4 shadow-sm border-2 border-primary/30 space-y-3">
            <div className="font-bold text-sm text-primary flex items-center gap-2">💾 Preset का नाम दें / Name this Preset</div>
            <input
              type="text" value={saveNameInput}
              onChange={(e) => setSaveNameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && saveCurrentPreset()}
              placeholder="जैसे: Khakdi Road, Road Work Q1, …"
              className="w-full px-4 py-2.5 rounded-xl border border-border bg-muted/30 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
              autoFocus
            />
            <div className="flex gap-2">
              <button
                onClick={saveCurrentPreset}
                disabled={!saveNameInput.trim()}
                className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm cursor-pointer hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
              >✅ Save Preset</button>
              <button
                onClick={() => setShowSavePanel(false)}
                className="px-4 py-2.5 border border-border rounded-xl text-sm font-semibold hover:bg-muted cursor-pointer"
              >Cancel</button>
            </div>
          </div>
        )}

        {/* Calculate Button */}
        <button
          onClick={() => setShowSolution(true)}
          className="w-full py-4 bg-primary text-primary-foreground font-bold text-lg rounded-2xl shadow-lg hover:opacity-90 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <span>गणना करें / Calculate</span>
          <span>🔍</span>
        </button>

        {/* ===== SOLUTION SECTION ===== */}
        {showSolution && (
          <div id="print-section" className="space-y-4">
            {/* Result header */}
            <div className="flex items-center justify-between print:hidden">
              <h2 className="font-bold text-lg flex items-center gap-2 text-primary">
                <span>✅</span> परिणाम / Result
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  Formula {formulaChoice} · {amountType === "bill" ? "Bill" : "Profit"} ₹{profit.toLocaleString("en-IN")} · {partnerCount} partners
                </span>
              </h2>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 bg-gray-800 text-white rounded-xl text-sm font-bold hover:bg-gray-700 cursor-pointer"
              >🖨️ Print / PDF</button>
            </div>
            <div className="hidden print:block text-center py-2 border-b-2 border-gray-300 mb-4">
              <div className="font-bold text-lg">Partnership Deduction Statement</div>
              <div className="text-sm text-gray-600">Formula {formulaChoice} · {amountType === "bill" ? "Bill Amount" : "Profit"}: ₹{profit.toLocaleString("en-IN")} · Partners: {partnerCount}</div>
            </div>

            {/* Step 1: Capital Ratio */}
            <div className="step-box">
              <div className="font-bold text-sm text-purple-700 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-purple-700 text-white rounded-full flex items-center justify-center text-xs">1</span>
                पूँजी का अनुपात निकालो / Find Capital Ratio
              </div>
              <div className="bg-purple-50 rounded-xl p-3 font-mono text-sm mb-2">
                <div className="text-muted-foreground text-xs mb-1">पूँजी / Capitals:</div>
                {partners.map((p, i) => (
                  <span key={i} className="font-bold" style={{ color: p.color }}>
                    {formatINR(p.capital)}{i < partners.length - 1 ? " : " : ""}
                  </span>
                ))}
              </div>
              {g > 1 && (
                <div className="bg-yellow-50 rounded-xl p-3 font-mono text-sm mb-2">
                  <div className="text-muted-foreground text-xs mb-1">सभी को {g} से भाग दो (HCF = {g}) / Divide all by HCF:</div>
                  {partners.map((p, i) => (
                    <span key={i} className="font-bold" style={{ color: p.color }}>
                      {p.capital}/{g} = {ratio[i]}{i < partners.length - 1 ? " : " : ""}
                    </span>
                  ))}
                </div>
              )}
              <div className="bg-purple-100 rounded-xl p-3 text-center">
                <div className="text-xs text-purple-600 mb-1">सरलतम अनुपात / Simplified Ratio:</div>
                <div className="font-bold text-xl text-purple-800">
                  {partners.map((p, i) => (
                    <span key={i}>
                      <span style={{ color: p.color }}>{ratio[i]}</span>
                      {i < partners.length - 1 ? <span className="text-purple-400"> : </span> : ""}
                    </span>
                  ))}
                </div>
                <div className="text-xs text-purple-500 mt-1">({partners.map((p) => p.nameHindi).join(" : ")})</div>
              </div>
            </div>

            {/* Step 2: Total Ratio */}
            <div className="step-box">
              <div className="font-bold text-sm text-blue-700 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-blue-700 text-white rounded-full flex items-center justify-center text-xs">2</span>
                कुल अनुपात / Total of Ratio Parts
              </div>
              <div className="bg-blue-50 rounded-xl p-3 font-mono text-sm">
                <span className="text-muted-foreground text-xs block mb-1">जोड़ / Sum:</span>
                {ratio.map((r, i) => (
                  <span key={i} className="font-bold" style={{ color: PARTNER_COLORS[i] }}>
                    {r}{i < ratio.length - 1 ? " + " : ""}
                  </span>
                ))}
                <span className="font-bold text-blue-800"> = {ratioSum}</span>
              </div>
            </div>

            {/* Step 3: Each Partner's Profit */}
            <div className="step-box">
              <div className="font-bold text-sm text-green-700 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-green-700 text-white rounded-full flex items-center justify-center text-xs">3</span>
                हर साझेदार का लाभ / Each Partner's Profit Share
              </div>
              <div className="space-y-3">
                {partners.map((p, i) => (
                  <div key={i} className="bg-gradient-to-r from-white to-green-50 rounded-xl p-3 border border-green-100">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl">{p.emoji}</span>
                      <span className="font-bold" style={{ color: p.color }}>{p.nameHindi}</span>
                      <span className="text-muted-foreground text-xs">का लाभ</span>
                    </div>
                    <div className="font-mono text-sm bg-white rounded-lg p-2 border border-green-100 mb-2">
                      = <span className="text-blue-700 font-bold">{ratio[i]}</span> ÷ <span className="text-blue-500">{ratioSum}</span>{" "}
                      × <span className="text-green-600 font-bold">{formatINR(profit)}</span>
                    </div>
                    <div className="font-mono text-sm bg-white rounded-lg p-2 border border-green-100 mb-1">
                      = <span className="font-bold" style={{ color: p.color }}>{formatINR(p.profit)}</span>
                    </div>
                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden mt-2">
                      <div className="h-full rounded-full profit-bar-fill" style={{ width: `${profit > 0 ? (p.profit / profit) * 100 : 0}%`, background: p.color }} />
                    </div>
                    <div className="text-right text-xs text-muted-foreground mt-1">
                      {profit > 0 ? ((p.profit / profit) * 100).toFixed(1) : "0"}% of total
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Verification */}
            <div className="step-box bg-amber-50 border-amber-200">
              <div className="font-bold text-sm text-amber-700 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 bg-amber-600 text-white rounded-full flex items-center justify-center text-xs">✓</span>
                जाँच / Verification
              </div>
              <div className="font-mono text-sm space-y-1">
                {partners.map((p, i) => (
                  <span key={i} className="block">
                    <span style={{ color: p.color }}>{p.nameHindi} का लाभ</span> = {formatINR(p.profit)}
                  </span>
                ))}
                <div className="border-t border-amber-200 pt-2 mt-2 font-bold">
                  कुल लाभ = {formatINR(profits.reduce((a, b) => a + b, 0))}
                  {profits.reduce((a, b) => a + b, 0) === profit
                    ? <span className="text-green-600 ml-2">✅ सही है!</span>
                    : <span className="text-red-500 ml-2">⚠️ (पूर्णांकन अंतर)</span>}
                </div>
              </div>
            </div>

            {/* Summary Table */}
            <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-border">
              <div className="bg-primary text-primary-foreground px-4 py-3 font-bold flex items-center gap-2">
                <span>📋</span><span>सारांश तालिका / Summary Table</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left px-4 py-2 font-semibold">साझेदार</th>
                      <th className="text-right px-4 py-2 font-semibold">पूँजी</th>
                      <th className="text-right px-4 py-2 font-semibold">अनुपात</th>
                      <th className="text-right px-4 py-2 font-semibold text-green-700">लाभ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partners.map((p, i) => (
                      <tr key={i} className="border-t border-border hover:bg-muted/50">
                        <td className="px-4 py-2 flex items-center gap-2"><span>{p.emoji}</span><span className="font-medium" style={{ color: p.color }}>{p.nameHindi}</span></td>
                        <td className="px-4 py-2 text-right font-mono">{formatINR(p.capital)}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold" style={{ color: p.color }}>{ratio[i]}</td>
                        <td className="px-4 py-2 text-right font-mono font-bold text-green-700">{formatINR(p.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-border bg-muted font-bold">
                    <tr>
                      <td className="px-4 py-2">कुल / Total</td>
                      <td className="px-4 py-2 text-right font-mono">{formatINR(totalCapital)}</td>
                      <td className="px-4 py-2 text-right font-mono">{ratioSum}</td>
                      <td className="px-4 py-2 text-right font-mono text-green-700">{formatINR(profit)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Step 4: Budget Head Allocation */}
            <div className="step-box">
              <div className="font-bold text-sm text-orange-700 mb-1 flex items-center gap-2">
                <span className="w-6 h-6 bg-orange-600 text-white rounded-full flex items-center justify-center text-xs">4</span>
                बजट मद आवंटन / Budget Head Allocation
              </div>
              <p className="text-xs text-muted-foreground mb-4">
                प्रत्येक साझेदार का लाभ 13 भागों में बाँटा जाता है — अनुपात 8 : 2 : 3
                <span className="block text-orange-600 mt-0.5">Each partner's profit split 8:2:3 across three budget heads</span>
              </p>
              <div className="space-y-4 mb-5">
                {partners.map((p, i) => {
                  const h1 = Math.round(p.profit * 8 / 13);
                  const h2 = Math.round(p.profit * 2 / 13);
                  const h3 = p.profit - h1 - h2;
                  return (
                    <div key={i} className="rounded-xl border overflow-hidden" style={{ borderColor: p.color + "55" }}>
                      <div className="px-3 py-2 flex items-center gap-2 text-white text-sm font-bold" style={{ background: p.color }}>
                        <span>{p.emoji}</span>{p.nameHindi}<span className="ml-auto font-mono">{formatINR(p.profit)}</span>
                      </div>
                      <div className="divide-y divide-border">
                        <div className="flex items-center px-3 py-2 gap-2 bg-blue-50">
                          <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-blue-700">Head I · 8/13 भाग</div>
                            <div className="text-xs text-blue-600 font-mono truncate">2059-80-001-04-01-98-V-P</div>
                          </div>
                          <div className="font-mono font-bold text-blue-800 text-sm">{formatINR(h1)}</div>
                        </div>
                        <div className="flex items-center px-3 py-2 gap-2 bg-green-50">
                          <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-green-700">Head II · 2/13 भाग</div>
                            <div className="text-xs text-green-600 font-mono truncate">2059-80-052-04-01-98-V-P</div>
                          </div>
                          <div className="font-mono font-bold text-green-800 text-sm">{formatINR(h2)}</div>
                        </div>
                        <div className="flex items-center px-3 py-2 gap-2 bg-purple-50">
                          <div className="w-2 h-2 rounded-full bg-purple-500 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-purple-700">Head III · 3/13 भाग</div>
                            <div className="text-xs text-purple-600 font-mono truncate">3054-03-337-01-03-98-V-P</div>
                          </div>
                          <div className="font-mono font-bold text-purple-800 text-sm">{formatINR(h3)}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Consolidated Budget Head Table */}
              <div className="rounded-xl overflow-hidden border border-border">
                <div className="bg-orange-600 text-white px-3 py-2 text-xs font-bold flex items-center gap-2">
                  <span>📊</span> समेकित बजट मद तालिका / Consolidated Budget Head Table
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-orange-50">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">साझेदार</th>
                        <th className="text-right px-3 py-2 font-semibold text-blue-700">Head I<br/><span className="font-normal text-blue-500">2059-80-001</span></th>
                        <th className="text-right px-3 py-2 font-semibold text-green-700">Head II<br/><span className="font-normal text-green-500">2059-80-052</span></th>
                        <th className="text-right px-3 py-2 font-semibold text-purple-700">Head III<br/><span className="font-normal text-purple-500">3054-03-337</span></th>
                        <th className="text-right px-3 py-2 font-semibold text-orange-700">कुल लाभ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {partners.map((p, i) => {
                        const h1 = Math.round(p.profit * 8 / 13);
                        const h2 = Math.round(p.profit * 2 / 13);
                        const h3 = p.profit - h1 - h2;
                        return (
                          <tr key={i} className="border-t border-border hover:bg-muted/40">
                            <td className="px-3 py-2 flex items-center gap-1.5"><span>{p.emoji}</span><span className="font-medium" style={{ color: p.color }}>{p.nameHindi}</span></td>
                            <td className="px-3 py-2 text-right font-mono text-blue-700">{formatINR(h1)}</td>
                            <td className="px-3 py-2 text-right font-mono text-green-700">{formatINR(h2)}</td>
                            <td className="px-3 py-2 text-right font-mono text-purple-700">{formatINR(h3)}</td>
                            <td className="px-3 py-2 text-right font-mono font-bold" style={{ color: p.color }}>{formatINR(p.profit)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="border-t-2 border-orange-300 bg-orange-50 font-bold">
                      <tr>
                        <td className="px-3 py-2 font-bold">कुल / Total</td>
                        <td className="px-3 py-2 text-right font-mono text-blue-800">{formatINR(partners.reduce((s, p) => s + Math.round(p.profit * 8 / 13), 0))}</td>
                        <td className="px-3 py-2 text-right font-mono text-green-800">{formatINR(partners.reduce((s, p) => s + Math.round(p.profit * 2 / 13), 0))}</td>
                        <td className="px-3 py-2 text-right font-mono text-purple-800">{formatINR(partners.reduce((s, p) => s + (p.profit - Math.round(p.profit * 8 / 13) - Math.round(p.profit * 2 / 13)), 0))}</td>
                        <td className="px-3 py-2 text-right font-mono text-orange-800">{formatINR(profit)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>

            {/* Step 5: Formula A Deductions (deductions on each partner's profit share) */}
            {formulaChoice === "A" && (() => {
              const activeFormula = FORMULA_A;
              const totalRate = activeFormula.reduce((s, d) => s + d.rate, 0);
              const totalDedAll = partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).totalDed, 0);
              const totalNetAll = partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).net, 0);
              return (
                <div className="step-box border-l-4 border-rose-400">
                  <div className="font-bold text-sm text-rose-700 mb-1 flex items-center gap-2">
                    <span className="w-6 h-6 bg-rose-600 text-white rounded-full flex items-center justify-center text-xs font-bold">5</span>
                    कटौती तालिका — Formula A
                    <span className="text-xs font-normal text-muted-foreground ml-1">(deductions on each partner's profit share)</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {activeFormula.map((d) => (
                      <span key={d.short} className={`text-xs px-2 py-0.5 rounded-full font-semibold ${d.bg} ${d.color} border border-current/20`}>
                        {d.short} {d.rate}%
                      </span>
                    ))}
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-gray-100 text-gray-700 border border-gray-300">
                      Total: {totalRate}%
                    </span>
                  </div>
                  <div className="space-y-3 mb-4">
                    {partners.map((p, i) => {
                      const { rounded, totalDed, net } = calcDeductions(p.profit, activeFormula);
                      return (
                        <div key={i} className="rounded-xl border overflow-hidden" style={{ borderColor: p.color + "55" }}>
                          <div className="px-3 py-2 flex items-center gap-2 text-white text-xs font-bold" style={{ background: p.color }}>
                            <span>{p.emoji}</span>{p.nameHindi}
                            <span className="opacity-80 font-normal ml-1">Gross:</span>
                            <span className="font-mono">{formatINR(p.profit)}</span>
                            <span className="ml-auto opacity-80 font-normal">Net:</span>
                            <span className="font-mono">{formatINR(net)}</span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-border">
                            {activeFormula.map((d, di) => (
                              <div key={di} className={`${d.bg} px-3 py-1.5 text-center`}>
                                <div className={`text-xs font-bold ${d.color}`}>{d.short} ({d.rate}%)</div>
                                <div className={`font-mono font-bold text-sm ${d.color}`}>{formatINR(rounded[di])}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-xl overflow-hidden border border-rose-200">
                    <div className="bg-rose-600 text-white px-3 py-2 text-xs font-bold flex items-center gap-2">
                      <span>📋</span> Formula A — Consolidated Deduction Table
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-rose-50">
                          <tr>
                            <th className="text-left px-3 py-2 font-semibold">साझेदार</th>
                            <th className="text-right px-3 py-2 font-semibold text-gray-600">Gross</th>
                            {activeFormula.map((d) => (
                              <th key={d.short} className={`text-right px-3 py-2 font-semibold ${d.color}`}>
                                {d.short}<br/><span className="font-normal opacity-70">{d.rate}%</span>
                              </th>
                            ))}
                            <th className="text-right px-3 py-2 font-semibold text-rose-700">Total Ded.</th>
                            <th className="text-right px-3 py-2 font-semibold text-emerald-700">Net ✓</th>
                          </tr>
                        </thead>
                        <tbody>
                          {partners.map((p, i) => {
                            const { rounded, totalDed, net } = calcDeductions(p.profit, activeFormula);
                            return (
                              <tr key={i} className="border-t border-border hover:bg-muted/40">
                                <td className="px-3 py-2"><span className="flex items-center gap-1.5"><span>{p.emoji}</span><span className="font-medium" style={{ color: p.color }}>{p.nameHindi}</span></span></td>
                                <td className="px-3 py-2 text-right font-mono">{formatINR(p.profit)}</td>
                                {rounded.map((r, ri) => (
                                  <td key={ri} className={`px-3 py-2 text-right font-mono ${activeFormula[ri].color}`}>{formatINR(r)}</td>
                                ))}
                                <td className="px-3 py-2 text-right font-mono font-bold text-rose-700">{formatINR(totalDed)}</td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">{formatINR(net)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="border-t-2 border-rose-300 bg-rose-50 font-bold">
                          <tr>
                            <td className="px-3 py-2">कुल / Total</td>
                            <td className="px-3 py-2 text-right font-mono">{formatINR(profit)}</td>
                            {activeFormula.map((d, di) => (
                              <td key={di} className={`px-3 py-2 text-right font-mono ${d.color}`}>
                                {formatINR(partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).rounded[di], 0))}
                              </td>
                            ))}
                            <td className="px-3 py-2 text-right font-mono text-rose-800">{formatINR(totalDedAll)}</td>
                            <td className="px-3 py-2 text-right font-mono text-emerald-800">{formatINR(totalNetAll)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Step 6: Formula B Deductions (deductions on each partner's profit share) */}
            {formulaChoice === "B" && (() => {
              const activeFormula = FORMULA_B;
              const totalRate = activeFormula.reduce((s, d) => s + d.rate, 0);
              const totalDedAll = partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).totalDed, 0);
              const totalNetAll = partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).net, 0);
              return (
                <div className="step-box border-l-4 border-indigo-400">
                  <div className="font-bold text-sm text-indigo-700 mb-1 flex items-center gap-2">
                    <span className="w-6 h-6 bg-indigo-600 text-white rounded-full flex items-center justify-center text-xs font-bold">6</span>
                    कटौती तालिका — Formula B
                    <span className="text-xs font-normal text-muted-foreground ml-1">(deductions on each partner's profit share)</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {activeFormula.map((d) => (
                      <span key={d.short} className={`text-xs px-2 py-0.5 rounded-full font-semibold ${d.bg} ${d.color} border border-current/20`}>
                        {d.short} {d.rate}%
                      </span>
                    ))}
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-gray-100 text-gray-700 border border-gray-300">
                      Total: {totalRate}%
                    </span>
                  </div>
                  <div className="space-y-3 mb-4">
                    {partners.map((p, i) => {
                      const { rounded, totalDed, net } = calcDeductions(p.profit, activeFormula);
                      return (
                        <div key={i} className="rounded-xl border overflow-hidden" style={{ borderColor: p.color + "55" }}>
                          <div className="px-3 py-2 flex items-center gap-2 text-white text-xs font-bold" style={{ background: p.color }}>
                            <span>{p.emoji}</span>{p.nameHindi}
                            <span className="opacity-80 font-normal ml-1">Gross:</span>
                            <span className="font-mono">{formatINR(p.profit)}</span>
                            <span className="ml-auto opacity-80 font-normal">Net:</span>
                            <span className="font-mono">{formatINR(net)}</span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-y divide-border">
                            {activeFormula.map((d, di) => (
                              <div key={di} className={`${d.bg} px-2 py-1.5 text-center`}>
                                <div className={`text-xs font-bold ${d.color}`}>{d.short} ({d.rate}%)</div>
                                <div className={`font-mono font-bold text-sm ${d.color}`}>{formatINR(rounded[di])}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="rounded-xl overflow-hidden border border-indigo-200">
                    <div className="bg-indigo-600 text-white px-3 py-2 text-xs font-bold flex items-center gap-2">
                      <span>📋</span> Formula B — Consolidated Deduction Table
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-indigo-50">
                          <tr>
                            <th className="text-left px-3 py-2 font-semibold">साझेदार</th>
                            <th className="text-right px-3 py-2 font-semibold text-gray-600">Gross</th>
                            {activeFormula.map((d) => (
                              <th key={d.short} className={`text-right px-3 py-2 font-semibold ${d.color}`}>
                                {d.short}<br/><span className="font-normal opacity-70">{d.rate}%</span>
                              </th>
                            ))}
                            <th className="text-right px-3 py-2 font-semibold text-indigo-700">Total Ded.</th>
                            <th className="text-right px-3 py-2 font-semibold text-emerald-700">Net ✓</th>
                          </tr>
                        </thead>
                        <tbody>
                          {partners.map((p, i) => {
                            const { rounded, totalDed, net } = calcDeductions(p.profit, activeFormula);
                            return (
                              <tr key={i} className="border-t border-border hover:bg-muted/40">
                                <td className="px-3 py-2"><span className="flex items-center gap-1.5"><span>{p.emoji}</span><span className="font-medium" style={{ color: p.color }}>{p.nameHindi}</span></span></td>
                                <td className="px-3 py-2 text-right font-mono">{formatINR(p.profit)}</td>
                                {rounded.map((r, ri) => (
                                  <td key={ri} className={`px-3 py-2 text-right font-mono ${activeFormula[ri].color}`}>{formatINR(r)}</td>
                                ))}
                                <td className="px-3 py-2 text-right font-mono font-bold text-indigo-700">{formatINR(totalDed)}</td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">{formatINR(net)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="border-t-2 border-indigo-300 bg-indigo-50 font-bold">
                          <tr>
                            <td className="px-3 py-2">कुल / Total</td>
                            <td className="px-3 py-2 text-right font-mono">{formatINR(profit)}</td>
                            {activeFormula.map((d, di) => (
                              <td key={di} className={`px-3 py-2 text-right font-mono ${d.color}`}>
                                {formatINR(partners.reduce((s, p) => s + calcDeductions(p.profit, activeFormula).rounded[di], 0))}
                              </td>
                            ))}
                            <td className="px-3 py-2 text-right font-mono text-indigo-800">{formatINR(totalDedAll)}</td>
                            <td className="px-3 py-2 text-right font-mono text-emerald-800">{formatINR(totalNetAll)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Bottom action buttons */}
            <div className="print:hidden flex gap-3 pb-8">
              <button
                onClick={() => window.print()}
                className="flex-1 py-3 bg-gray-800 text-white font-bold rounded-xl text-sm hover:bg-gray-700 cursor-pointer flex items-center justify-center gap-2"
              >🖨️ Print / Save as PDF</button>
              <button
                onClick={() => setShowSolution(false)}
                className="px-5 py-3 border border-border rounded-xl text-sm font-semibold hover:bg-muted cursor-pointer"
              >✏️ Edit</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
