import { useState, useRef, useCallback } from "react";
import { createWorker } from "tesseract.js";
import {
  PARTNER_COLORS, PARTNER_EMOJIS, FORMULAS, FormulaKey,
  formatINR, computeDistribution,
} from "../lib/math";

// ─── types ───────────────────────────────────────────────────────────────────
interface Row { name: string; capital: string; }
interface ParsedPartner { name: string; capital: string; }

const EMOJIS = PARTNER_EMOJIS;
const COLORS = PARTNER_COLORS;
const COUNT_OPTIONS = [2,3,4,5,6,7,8,9,10,11,12];

function makeRows(n: number, prev: Row[]): Row[] {
  return Array.from({ length: n }, (_, i) => prev[i] ?? { name: "", capital: "" });
}

// ─── 9-partner Road Works preset (from WAM page images) ──────────────────────
const ROAD_PRESET_9: Row[] = [
  { name: "K-789",       capital: "4010782"  },
  { name: "K-796",       capital: "3067069"  },
  { name: "K-337",       capital: "16514986" },
  { name: "O-337",       capital: "2029375"  },
  { name: "O-789",       capital: "492848"   },
  { name: "O-796",       capital: "376884"   },
  { name: "Morwal-337",  capital: "4129600"  },
  { name: "Morwal-789",  capital: "1002903"  },
  { name: "Morwal-796",  capital: "766925"   },
];

// Same but Morwal contribution = 0
const ROAD_PRESET_9_NO_MORWAL: Row[] = [
  { name: "K-789",       capital: "4010782"  },
  { name: "K-796",       capital: "3067069"  },
  { name: "K-337",       capital: "16514986" },
  { name: "O-337",       capital: "2029375"  },
  { name: "O-789",       capital: "492848"   },
  { name: "O-796",       capital: "376884"   },
  { name: "Morwal-337",  capital: "0"        },
  { name: "Morwal-789",  capital: "0"        },
  { name: "Morwal-796",  capital: "0"        },
];

// ─── WAM page text parser ─────────────────────────────────────────────────────
// Reads pasted WAM page text and extracts head codes + amounts.
// Pattern: 5054-04-XXX-...-V-P: Rs AMOUNT
// Names each partner by prefix + head code (K-, O-, Morwal- etc.)
function parseWAMText(raw: string): ParsedPartner[] {
  const results: ParsedPartner[] = [];
  // Match: optional prefix word, then head code, then Rs amount
  const re = /(\d{4}-\d{2}-(\d{3})-[\d-]+-V-P)[:\s]+(?:Rs\.?\s*)?([\d,]+(?:\.\d+)?)/gi;
  let m: RegExpExecArray | null;
  const seen = new Set<string>();
  while ((m = re.exec(raw)) !== null) {
    const code = m[2];
    const amt  = m[3].replace(/,/g, "").replace(/\.00$/, "");
    const key  = `K-${code}`;
    if (!seen.has(key)) { seen.add(key); results.push({ name: key, capital: amt }); }
  }
  return results;
}

// ─── component ───────────────────────────────────────────────────────────────
interface CalcProps { onHome?: () => void; }

export default function Calculator({ onHome }: CalcProps) {
  const [partnerCount, setPartnerCount] = useState<number>(9);
  const [rows, setRows]   = useState<Row[]>(ROAD_PRESET_9_NO_MORWAL);
  const [formula, setFormula]     = useState<FormulaKey>("MINING30");
  const [amountType, setAmountType] = useState<"profit"|"bill">("bill");
  const [amountInput, setAmountInput] = useState("6680079");
  const [showResult, setShowResult]   = useState(true);  // auto-show on load
  const resultRef = useRef<HTMLDivElement>(null);

  // paste-import panel
  const [showPaste, setShowPaste]       = useState(false);
  const [pasteText, setPasteText]       = useState("");
  const [parsePreview, setParsePreview] = useState<ParsedPartner[]>([]);
  const [parseError, setParseError]     = useState("");

  // image upload panel
  interface UploadedImage { id: string; url: string; name: string; ocrText?: string; ocrStatus: "idle"|"scanning"|"done"|"error"; }
  const [showImages, setShowImages]     = useState(false);
  const [images, setImages]             = useState<UploadedImage[]>([]);
  const [ocrPreview, setOcrPreview]     = useState<ParsedPartner[]>([]);
  const [ocrError, setOcrError]         = useState("");
  const imgInputRef = useRef<HTMLInputElement>(null);

  const handleImageFiles = useCallback((files: FileList | null) => {
    if (!files) return;
    const newImgs: UploadedImage[] = Array.from(files)
      .filter(f => f.type.startsWith("image/"))
      .map(f => ({
        id: `${Date.now()}-${Math.random()}`,
        url: URL.createObjectURL(f),
        name: f.name,
        ocrStatus: "idle" as const,
      }));
    setImages(prev => [...prev, ...newImgs]);
    setShowImages(true);
  }, []);

  const removeImage = useCallback((id: string) => {
    setImages(prev => {
      const img = prev.find(i => i.id === id);
      if (img) URL.revokeObjectURL(img.url);
      return prev.filter(i => i.id !== id);
    });
  }, []);

  const runOCR = useCallback(async () => {
    if (images.length === 0) return;
    setOcrError("");
    setOcrPreview([]);
    // mark all as scanning
    setImages(prev => prev.map(img => ({ ...img, ocrStatus: "scanning" as const })));
    try {
      const worker = await createWorker("eng");
      let combinedText = "";
      const updated: UploadedImage[] = [];
      for (const img of images) {
        const { data: { text } } = await worker.recognize(img.url);
        combinedText += "\n" + text;
        updated.push({ ...img, ocrText: text, ocrStatus: "done" as const });
      }
      await worker.terminate();
      setImages(updated);
      // parse the combined OCR text
      const parsed = parseWAMText(combinedText);
      if (parsed.length === 0) {
        setOcrError("OCR completed but no head codes found (e.g. 5054-04-789-...-V-P: Rs 4010782). Try the Paste Text option for better accuracy.");
      } else {
        setOcrPreview(parsed);
      }
    } catch {
      setImages(prev => prev.map(img => ({ ...img, ocrStatus: "error" as const })));
      setOcrError("OCR failed. Please use the Paste Text option instead.");
    }
  }, [images]);

  const applyOcrParsed = useCallback(() => {
    const n = ocrPreview.length;
    setPartnerCount(n);
    setRows(ocrPreview.map(p => ({ name: p.name, capital: p.capital })));
    setOcrPreview([]);
    setShowImages(false);
    setShowResult(false);
  }, [ocrPreview]);

  function handleCount(n: number) {
    setPartnerCount(n);
    setRows((prev) => makeRows(n, prev));
    setShowResult(false);
  }

  function setRow(i: number, field: keyof Row, val: string) {
    setRows((prev) => { const next = [...prev]; next[i] = { ...next[i], [field]: val }; return next; });
    setShowResult(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>, rowIdx: number, col: "name"|"capital") {
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      const cellIdx = rowIdx * 2 + (col === "name" ? 0 : 1);
      const next = cellIdx + 1;
      if (next < partnerCount * 2) {
        const nr = Math.floor(next / 2);
        const nc = next % 2 === 0 ? "name" : "capital";
        document.getElementById(`cell-${nr}-${nc}`)?.focus();
      } else {
        document.getElementById("amount-input")?.focus();
      }
    }
  }

  // load 9-partner road preset (all works)
  function loadRoadPreset() {
    setPartnerCount(9);
    setRows(ROAD_PRESET_9);
    setAmountInput("6680079");
    setAmountType("bill");
    setFormula("MINING30");
    setShowResult(false);
  }

  // load 9-partner road preset — Morwal contribution = 0
  function loadRoadPresetNoMorwal() {
    setPartnerCount(9);
    setRows(ROAD_PRESET_9_NO_MORWAL);
    setAmountInput("6680079");
    setAmountType("bill");
    setFormula("MINING30");
    setShowResult(false);
  }

  // parse pasted text → preview
  function handleParsePaste() {
    const parsed = parseWAMText(pasteText);
    if (parsed.length === 0) {
      setParseError("No head codes found. Make sure the text contains patterns like: 5054-04-789-...-V-P: Rs 4010782");
      setParsePreview([]);
    } else {
      setParseError("");
      setParsePreview(parsed);
    }
  }

  // apply parsed preview to table
  function applyParsed() {
    const n = parsePreview.length;
    setPartnerCount(n);
    setRows(parsePreview.map(p => ({ name: p.name, capital: p.capital })));
    setShowPaste(false);
    setPasteText("");
    setParsePreview([]);
    setShowResult(false);
  }

  const capitals    = rows.map((r) => parseFloat(r.capital.replace(/,/g, "")) || 0);
  const totalCapital = capitals.reduce((a, b) => a + b, 0);
  const amount      = parseFloat(amountInput.replace(/,/g, "")) || 0;
  const formulaDef  = FORMULAS[formula];
  const canCalculate = capitals.some((c) => c > 0) && amount > 0 && rows.every((r) => r.name.trim() !== "");

  function handleCalculate() {
    if (!canCalculate) return;
    setShowResult(true);
    setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }

  const { ratio, profits, ratioSum } = computeDistribution(capitals, amount);

  return (
    <div className="min-h-screen bg-background">

      {/* ── Sticky Header ── */}
      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          {onHome && (
            <button onClick={onHome}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xl cursor-pointer hover:opacity-70 transition-opacity"
              style={{ background: "linear-gradient(135deg,#667eea,#764ba2)" }}
              title="Back to Home">←</button>
          )}
          {!onHome && (
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xl"
              style={{ background: "linear-gradient(135deg,#667eea,#764ba2)" }}>📊</div>
          )}
          <div className="flex-1">
            <h1 className="font-bold text-base leading-tight text-gray-900">WAM Budget Head Calculator</h1>
            <p className="text-xs text-muted-foreground">साझेदारी · Prorata · Budget Heads · Deductions</p>
          </div>
          <button onClick={() => window.print()}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 text-white rounded-lg text-xs font-bold hover:bg-gray-700 cursor-pointer print:hidden">
            🖨️ Print
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-6 space-y-5 print:px-0 print:py-2">

        {/* ══ STEP 1 — Partner Count ══ */}
        <section className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden print:hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2"
            style={{ background: "linear-gradient(90deg,#667eea22,#764ba211)" }}>
            <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">1</span>
            <span className="font-bold text-sm text-purple-800">Number of Partners / साझेदारों की संख्या</span>
          </div>
          <div className="px-5 py-4 flex flex-wrap gap-2 items-center">
            {COUNT_OPTIONS.map((n) => (
              <button key={n} onClick={() => handleCount(n)}
                className={`w-11 h-11 rounded-xl font-bold text-sm transition-all cursor-pointer border-2 ${
                  partnerCount === n
                    ? "border-purple-600 bg-purple-600 text-white shadow-lg scale-110"
                    : "border-border bg-white text-gray-700 hover:border-purple-400 hover:text-purple-700"
                }`}>{n}</button>
            ))}
            {/* Quick-load preset buttons */}
            <button onClick={loadRoadPreset}
              className="ml-2 flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-amber-400 bg-amber-50 text-amber-800 text-xs font-bold hover:bg-amber-100 cursor-pointer transition-all">
              ⚡ All 9 (incl. Morwal)
            </button>
            <button onClick={loadRoadPresetNoMorwal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-orange-500 bg-orange-50 text-orange-800 text-xs font-bold hover:bg-orange-100 cursor-pointer transition-all">
              🚫 Morwal = 0 (6 active)
            </button>
          </div>
        </section>

        {/* ══ IMAGE IMPORT — Upload WAM Sanction Page Images ══ */}
        <section className="bg-white rounded-2xl shadow-sm border-2 border-dashed border-indigo-300 overflow-hidden print:hidden">
          <div className="px-5 py-3 border-b border-indigo-100 flex items-center justify-between"
            style={{ background: "linear-gradient(90deg,#667eea18,#764ba210)" }}>
            <div className="flex items-center gap-2">
              <span className="text-xl">🖼️</span>
              <span className="font-bold text-sm text-indigo-800">Import from WAM Page Image / Screenshot</span>
              <span className="text-xs text-indigo-500 font-normal">(upload sanction page screenshots)</span>
            </div>
            <button
              onClick={() => setShowImages(v => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer transition-all">
              {showImages ? "▲ Hide" : "📂 Open Image Import"}
            </button>
          </div>

          {showImages && (
            <div className="px-5 py-4 space-y-4">

              {/* Drop zone */}
              <div
                onClick={() => imgInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); handleImageFiles(e.dataTransfer.files); }}
                className="border-2 border-dashed border-indigo-300 rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-500 hover:bg-indigo-50 transition-all"
              >
                <div className="text-4xl mb-2">📸</div>
                <p className="font-bold text-indigo-700 text-sm">Click to upload or drag &amp; drop images here</p>
                <p className="text-xs text-muted-foreground mt-1">
                  PNG, JPG, WEBP — screenshots of WAM sanction pages<br/>
                  Multiple images supported (one per work / sanction row)
                </p>
                <input
                  ref={imgInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleImageFiles(e.target.files)}
                />
              </div>

              {/* Uploaded image thumbnails */}
              {images.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-indigo-800">{images.length} image{images.length > 1 ? "s" : ""} uploaded</span>
                    <div className="flex gap-2">
                      <button onClick={runOCR}
                        disabled={images.some(i => i.ocrStatus === "scanning")}
                        className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-all">
                        {images.some(i => i.ocrStatus === "scanning")
                          ? "⏳ Scanning…"
                          : "🔍 Auto-Read (OCR)"}
                      </button>
                      <button onClick={() => { setImages([]); setOcrPreview([]); setOcrError(""); }}
                        className="px-3 py-2 border border-border rounded-xl text-xs font-semibold hover:bg-muted cursor-pointer">
                        🗑️ Clear All
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {images.map((img) => (
                      <div key={img.id} className="relative rounded-xl border border-indigo-200 overflow-hidden bg-gray-50">
                        <img src={img.url} alt={img.name}
                          className="w-full object-contain max-h-48 bg-white" />
                        <div className="px-3 py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              img.ocrStatus === "done"     ? "bg-green-100 text-green-700" :
                              img.ocrStatus === "scanning" ? "bg-yellow-100 text-yellow-700" :
                              img.ocrStatus === "error"    ? "bg-red-100 text-red-700" :
                              "bg-gray-100 text-gray-500"
                            }`}>
                              {img.ocrStatus === "done" ? "✅ Scanned" :
                               img.ocrStatus === "scanning" ? "⏳ Scanning…" :
                               img.ocrStatus === "error" ? "❌ Error" : "⬜ Ready"}
                            </span>
                            <span className="text-xs text-muted-foreground truncate">{img.name}</span>
                          </div>
                          <button onClick={() => removeImage(img.id)}
                            className="text-xs px-2 py-1 bg-red-100 text-red-600 rounded-lg font-bold hover:bg-red-200 cursor-pointer flex-shrink-0">✕</button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* OCR tip */}
                  <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-800">
                    <strong>💡 Tip:</strong> OCR works best on clear, high-resolution screenshots.
                    If auto-read misses values, use the <strong>📋 Paste WAM Page</strong> button (copy text from browser) for 100% accuracy.
                  </div>
                </div>
              )}

              {/* OCR error */}
              {ocrError && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700 font-semibold">
                  ⚠️ {ocrError}
                </div>
              )}

              {/* OCR preview + apply */}
              {ocrPreview.length > 0 && (
                <div className="rounded-xl border border-green-200 overflow-hidden">
                  <div className="bg-green-600 text-white px-3 py-2 text-xs font-bold flex items-center justify-between">
                    <span>✅ OCR found {ocrPreview.length} partners — review then apply</span>
                    <button onClick={applyOcrParsed}
                      className="px-4 py-1.5 bg-white text-green-700 rounded-lg font-bold hover:bg-green-50 cursor-pointer">
                      ✅ Apply to Table
                    </button>
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-green-50">
                      <tr>
                        <th className="text-left px-3 py-1.5 font-semibold text-green-800">#</th>
                        <th className="text-left px-3 py-1.5 font-semibold text-green-800">Name</th>
                        <th className="text-right px-3 py-1.5 font-semibold text-green-800">Capital (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ocrPreview.map((p, i) => (
                        <tr key={i} className="border-t border-green-100">
                          <td className="px-3 py-1.5 text-green-700 font-bold">{i+1}</td>
                          <td className="px-3 py-1.5 font-semibold" style={{ color: COLORS[i % COLORS.length] }}>{EMOJIS[i % EMOJIS.length]} {p.name}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-green-800">{formatINR(parseInt(p.capital))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* ══ STEP 2 — Partner Input Table ══ */}        <section className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between"
            style={{ background: "linear-gradient(90deg,#4facfe22,#00f2fe11)" }}>
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center print:hidden">2</span>
              <span className="font-bold text-sm text-blue-800">Partner Name &amp; Share Capital / Sanction Amount</span>
            </div>
            {/* Paste-import toggle */}
            <button onClick={() => { setShowPaste(v => !v); setParsePreview([]); setParseError(""); }}
              className="print:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-300 bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 cursor-pointer transition-all">
              📋 {showPaste ? "Close Import" : "Paste WAM Page"}
            </button>
          </div>

          {/* ── Paste-import panel ── */}
          {showPaste && (
            <div className="border-b border-border bg-blue-50/60 px-5 py-4 space-y-3">
              <p className="text-xs text-blue-800 font-semibold">
                📌 Copy the WAM work page text (Ctrl+A, Ctrl+C on the WAM page) and paste below.
                The app will extract head codes like <code className="bg-white px-1 rounded">5054-04-789-...-V-P: Rs 4010782</code> automatically.
              </p>
              <textarea
                value={pasteText}
                onChange={(e) => { setPasteText(e.target.value); setParsePreview([]); setParseError(""); }}
                placeholder={"Paste WAM page text here...\n\nExample:\n5054-04-789-05-00-74-V-P: Rs 4010782.00\n5054-04-796-07-00-74-V-P: Rs 3067069.00\n5054-04-337-20-01-74-V-P: Rs 16514986.00"}
                rows={6}
                className="w-full text-xs font-mono rounded-xl border border-blue-200 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-y"
              />
              <div className="flex gap-2">
                <button onClick={handleParsePaste} disabled={!pasteText.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold cursor-pointer hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all">
                  🔍 Parse &amp; Preview
                </button>
                {parsePreview.length > 0 && (
                  <button onClick={applyParsed}
                    className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold cursor-pointer hover:bg-green-700 transition-all">
                    ✅ Apply {parsePreview.length} Partners to Table
                  </button>
                )}
                <button onClick={() => { setShowPaste(false); setPasteText(""); setParsePreview([]); setParseError(""); }}
                  className="px-4 py-2 border border-border rounded-xl text-xs font-semibold hover:bg-muted cursor-pointer">
                  Cancel
                </button>
              </div>
              {parseError && <p className="text-xs text-red-600 font-semibold">⚠️ {parseError}</p>}
              {parsePreview.length > 0 && (
                <div className="rounded-xl border border-green-200 overflow-hidden">
                  <div className="bg-green-600 text-white px-3 py-1.5 text-xs font-bold">
                    ✅ Found {parsePreview.length} partners — review then click Apply
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-green-50">
                      <tr>
                        <th className="text-left px-3 py-1.5 font-semibold text-green-800">#</th>
                        <th className="text-left px-3 py-1.5 font-semibold text-green-800">Name</th>
                        <th className="text-right px-3 py-1.5 font-semibold text-green-800">Capital (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsePreview.map((p, i) => (
                        <tr key={i} className="border-t border-green-100">
                          <td className="px-3 py-1.5 text-green-700 font-bold">{i+1}</td>
                          <td className="px-3 py-1.5 font-semibold" style={{ color: COLORS[i] }}>{EMOJIS[i]} {p.name}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-green-800">{formatINR(parseInt(p.capital))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ── Partner Input Table ── */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-border">
                  <th className="text-center px-3 py-2.5 font-semibold text-gray-500 w-12">#</th>
                  <th className="text-left px-3 py-2.5 font-semibold text-gray-700">Partner Name</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-gray-700">Share Capital / Sanction (₹)</th>
                  <th className="text-right px-3 py-2.5 font-semibold text-blue-700 w-20">% Share</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const cap = parseFloat(row.capital.replace(/,/g, "")) || 0;
                  const pct = totalCapital > 0 ? ((cap / totalCapital) * 100).toFixed(2) : "—";
                  return (
                    <tr key={i} className="border-b border-border/60 hover:bg-muted/30 transition-colors"
                      style={{ borderLeft: `4px solid ${COLORS[i % COLORS.length]}` }}>
                      <td className="px-3 py-2 text-center">
                        <span className="w-7 h-7 rounded-full inline-flex items-center justify-center text-white text-xs font-bold"
                          style={{ background: COLORS[i % COLORS.length] }}>
                          {EMOJIS[i % EMOJIS.length]}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <input id={`cell-${i}-name`} type="text" value={row.name}
                          onChange={(e) => setRow(i, "name", e.target.value)}
                          onKeyDown={(e) => handleKeyDown(e, i, "name")}
                          placeholder={`Partner ${i + 1}`}
                          className="w-full bg-transparent font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 rounded-lg px-2 py-1 border border-transparent focus:border-blue-300 focus:bg-blue-50 transition-all"
                          style={{ color: COLORS[i % COLORS.length] }}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-1">
                          <span className="text-gray-400 text-xs font-bold">₹</span>
                          <input id={`cell-${i}-capital`} type="text" inputMode="numeric"
                            value={row.capital}
                            onChange={(e) => setRow(i, "capital", e.target.value)}
                            onKeyDown={(e) => handleKeyDown(e, i, "capital")}
                            placeholder="0"
                            className="w-36 text-right font-bold text-sm bg-muted/50 rounded-lg px-3 py-1.5 border border-border focus:outline-none focus:ring-2 focus:ring-blue-400 focus:bg-blue-50 transition-all"
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${cap > 0 ? "bg-blue-100 text-blue-700" : "text-gray-300"}`}>
                          {pct}{cap > 0 ? "%" : ""}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gradient-to-r from-purple-50 to-blue-50 border-t-2 border-purple-200">
                  <td colSpan={2} className="px-4 py-2.5 font-bold text-purple-800 text-sm">Total Capital / कुल पूँजी</td>
                  <td className="px-4 py-2.5 text-right font-bold text-purple-800 font-mono text-sm">
                    {totalCapital > 0 ? formatINR(totalCapital) : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-purple-700 text-xs">100%</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Capital proportion bar */}
          {totalCapital > 0 && (
            <div className="px-5 pb-4 pt-2">
              <div className="flex rounded-xl overflow-hidden h-5 gap-px">
                {rows.map((row, i) => {
                  const cap = parseFloat(row.capital.replace(/,/g, "")) || 0;
                  return cap > 0 ? (
                    <div key={i} title={`${row.name || `P${i+1}`}: ${formatINR(cap)}`}
                      className="flex items-center justify-center text-white text-xs font-bold transition-all duration-500"
                      style={{ width: `${(cap / totalCapital) * 100}%`, background: COLORS[i % COLORS.length], minWidth: "2%" }}>
                      {(cap / totalCapital) > 0.08 ? EMOJIS[i % EMOJIS.length] : ""}
                    </div>
                  ) : null;
                })}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                {rows.map((row, i) => (
                  <span key={i} className="text-xs flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full inline-block" style={{ background: COLORS[i % COLORS.length] }}></span>
                    <span style={{ color: COLORS[i % COLORS.length] }} className="font-semibold">{row.name || `P${i+1}`}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* ══ STEP 3 — Formula ══ */}
        <section className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden print:hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2"
            style={{ background: "linear-gradient(90deg,#fa709a22,#fee14011)" }}>
            <span className="w-6 h-6 rounded-full bg-rose-500 text-white text-xs font-bold flex items-center justify-center">3</span>
            <span className="font-bold text-sm text-rose-800">Deduction Formula / कटौती सूत्र</span>
          </div>
          <div className="px-5 py-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(Object.keys(FORMULAS) as FormulaKey[]).map((key) => {
              const f = FORMULAS[key];
              const active = formula === key;
              const styles = {
                ZERO:     { border: "border-rose-500",   bg: "bg-rose-50",   text: "text-rose-700"   },
                MINING15: { border: "border-blue-500",   bg: "bg-blue-50",   text: "text-blue-700"   },
                MINING30: { border: "border-indigo-600", bg: "bg-indigo-50", text: "text-indigo-700" },
              }[key];
              return (
                <button key={key} onClick={() => { setFormula(key); setShowResult(false); }}
                  className={`rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${active ? `${styles.border} ${styles.bg}` : "border-border bg-white hover:border-gray-300"}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className={`font-bold text-sm ${active ? styles.text : "text-gray-700"}`}>
                      {active ? "✅ " : ""}{f.label}
                    </span>
                    <span className={`text-xs font-bold text-white px-2 py-0.5 rounded-full ${f.badgeColor}`}>{f.badge}</span>
                  </div>
                  <p className={`text-xs mb-2 ${active ? styles.text : "text-muted-foreground"}`}>{f.subtitle}</p>
                  <div className="space-y-0.5">
                    {f.items.map((d) => (
                      <div key={d.short} className="flex justify-between text-xs">
                        <span className={active ? d.color : "text-gray-500"}>{d.label}</span>
                        <span className={`font-bold ${active ? d.color : "text-gray-500"}`}>{d.rate}%</span>
                      </div>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ══ STEP 4 — Amount ══ */}
        <section className="bg-white rounded-2xl shadow-sm border border-border overflow-hidden print:hidden">
          <div className="px-5 py-3 border-b border-border flex items-center gap-2"
            style={{ background: "linear-gradient(90deg,#43e97b22,#38f9d711)" }}>
            <span className="w-6 h-6 rounded-full bg-green-600 text-white text-xs font-bold flex items-center justify-center">4</span>
            <span className="font-bold text-sm text-green-800">Amount / राशि</span>
          </div>
          <div className="px-5 py-4 space-y-3">
            <div className="flex rounded-xl border border-border overflow-hidden text-sm font-bold w-fit">
              <button onClick={() => { setAmountType("profit"); setShowResult(false); }}
                className={`px-5 py-2 cursor-pointer transition-colors ${amountType === "profit" ? "bg-green-600 text-white" : "bg-white text-muted-foreground hover:bg-muted"}`}>
                💰 Profit
              </button>
              <button onClick={() => { setAmountType("bill"); setShowResult(false); }}
                className={`px-5 py-2 cursor-pointer transition-colors ${amountType === "bill" ? "bg-blue-600 text-white" : "bg-white text-muted-foreground hover:bg-muted"}`}>
                🧾 Bill Amount
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className={`text-3xl font-bold ${amountType === "profit" ? "text-green-600" : "text-blue-600"}`}>₹</span>
              <input id="amount-input" type="text" inputMode="numeric"
                value={amountInput}
                onChange={(e) => { setAmountInput(e.target.value); setShowResult(false); }}
                onKeyDown={(e) => e.key === "Enter" && handleCalculate()}
                placeholder={amountType === "profit" ? "Enter total profit" : "Enter bill amount"}
                className={`flex-1 text-2xl font-bold rounded-xl px-5 py-3 border-2 focus:outline-none transition-all ${
                  amountType === "profit"
                    ? "text-green-700 bg-green-50 border-green-200 focus:border-green-500"
                    : "text-blue-700 bg-blue-50 border-blue-200 focus:border-blue-500"
                }`}
              />
            </div>
          </div>
        </section>

        {/* ══ Calculate Button ══ */}
        <button onClick={handleCalculate} disabled={!canCalculate}
          className={`w-full py-4 font-bold text-lg rounded-2xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-3 print:hidden ${
            canCalculate
              ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:opacity-90"
              : "bg-gray-200 text-gray-400 cursor-not-allowed"
          }`}>
          <span>🔍</span>
          <span>गणना करें / Calculate</span>
          {!canCalculate && <span className="text-xs font-normal opacity-70">(fill all fields first)</span>}
        </button>

        {/* ══ RESULTS ══ */}
        {showResult && (
          <div ref={resultRef} className="space-y-5">

            {/* Result header */}
            <div className="flex items-center justify-between print:hidden">
              <h2 className="font-bold text-lg text-primary flex items-center gap-2 flex-wrap">
                ✅ परिणाम / Result
                <span className="text-xs font-normal text-muted-foreground">
                  {formulaDef.label} · {amountType === "bill" ? "Bill" : "Profit"} {formatINR(amount)} · {partnerCount} partners
                </span>
              </h2>
              <div className="flex gap-2">
                <button onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-gray-800 text-white rounded-xl text-sm font-bold hover:bg-gray-700 cursor-pointer">
                  🖨️ Print / PDF
                </button>
                <button onClick={() => setShowResult(false)}
                  className="px-4 py-2 border border-border rounded-xl text-sm font-semibold hover:bg-muted cursor-pointer">
                  ✏️ Edit
                </button>
              </div>
            </div>

            {/* Print title */}
            <div className="hidden print:block text-center pb-3 border-b-2 border-gray-400 mb-4">
              <div className="font-bold text-xl">WAM Budget Head Calculation Statement</div>
              <div className="text-sm text-gray-600 mt-1">
                Formula: {formulaDef.label} ({formulaDef.badge}) &nbsp;·&nbsp;
                {amountType === "bill" ? "Bill Amount" : "Profit"}: {formatINR(amount)} &nbsp;·&nbsp;
                Partners: {partnerCount}
              </div>
            </div>

            {/* ── Prorata Distribution ── */}
            <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-border">
              <div className="px-4 py-3 font-bold text-sm flex items-center gap-2 text-white"
                style={{ background: "linear-gradient(90deg,#667eea,#764ba2)" }}>
                <span>📋</span> Prorata Distribution / अनुपात वितरण
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-purple-50 border-b border-border">
                    <tr>
                      <th className="text-center px-3 py-2.5 font-semibold text-gray-500 w-10">#</th>
                      <th className="text-left px-4 py-2.5 font-semibold text-gray-700">Partner</th>
                      <th className="text-right px-4 py-2.5 font-semibold text-gray-700">Capital / Sanction</th>
                      <th className="text-right px-4 py-2.5 font-semibold text-purple-700">Ratio</th>
                      <th className="text-right px-4 py-2.5 font-semibold text-green-700">Profit Share</th>
                      <th className="text-right px-4 py-2.5 font-semibold text-blue-700">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => {
                      const cap = parseFloat(row.capital.replace(/,/g, "")) || 0;
                      return (
                        <tr key={i} className="border-t border-border hover:bg-muted/40"
                          style={{ borderLeft: `4px solid ${COLORS[i % COLORS.length]}` }}>
                          <td className="px-3 py-2 text-center">
                            <span className="w-7 h-7 rounded-full inline-flex items-center justify-center text-white text-xs"
                              style={{ background: COLORS[i % COLORS.length] }}>{EMOJIS[i % EMOJIS.length]}</span>
                          </td>
                          <td className="px-4 py-2.5 font-semibold" style={{ color: COLORS[i % COLORS.length] }}>{row.name}</td>
                          <td className="px-4 py-2.5 text-right font-mono">{formatINR(cap)}</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold" style={{ color: COLORS[i % COLORS.length] }}>{ratio[i]}</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-green-700">{formatINR(profits[i])}</td>
                          <td className="px-4 py-2.5 text-right text-xs text-blue-600 font-semibold">
                            {((profits[i] / amount) * 100).toFixed(2)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t-2 border-purple-300 bg-purple-50 font-bold">
                    <tr>
                      <td colSpan={2} className="px-4 py-2.5 text-purple-800">Total / कुल</td>
                      <td className="px-4 py-2.5 text-right font-mono text-purple-800">{formatINR(totalCapital)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-purple-800">{ratioSum}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-green-800">{formatINR(amount)}</td>
                      <td className="px-4 py-2.5 text-right text-blue-700">100%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* ── Deduction Table — on Total Bill Amount, prorata per partner ── */}
            {(() => {
              const fDef = FORMULAS[formula];
              const totalRate = fDef.items.reduce((s, d) => s + d.rate, 0);

              // Each deduction is on the TOTAL bill amount
              const totalDedPerHead = fDef.items.map(d => ({
                ...d,
                totalAmt: Math.round(amount * d.rate / 100),
              }));
              const grandTotalDed = totalDedPerHead.reduce((s, d) => s + d.totalAmt, 0);
              const grandNetPayable = amount - grandTotalDed;

              // Each partner's share of each deduction = prorata ratio × total deduction
              // (same ratio as their profit share — WAM auto-calculates this)
              const partnerDeds = rows.map((_, i) => {
                const share = amount > 0 ? profits[i] / amount : 0;
                const rounded = totalDedPerHead.map(d => Math.round(d.totalAmt * share));
                const totalDed = rounded.reduce((a, b) => a + b, 0);
                const net = profits[i] - totalDed;
                return { rounded, totalDed, net };
              });

              const accent = { ZERO: "border-rose-400", MINING15: "border-blue-400", MINING30: "border-indigo-500" }[formula];
              const hdrBg  = { ZERO: "linear-gradient(90deg,#f5576c,#f093fb)", MINING15: "linear-gradient(90deg,#4facfe,#00f2fe)", MINING30: "linear-gradient(90deg,#667eea,#764ba2)" }[formula];

              return (
                <div className={`bg-white rounded-2xl overflow-hidden shadow-sm border-2 ${accent}`}>
                  <div className="px-4 py-3 font-bold text-sm flex items-center gap-2 text-white" style={{ background: hdrBg }}>
                    <span>🧾</span> Deduction Statement — {fDef.label}
                    <span className="ml-auto text-xs font-normal opacity-90">Total rate: {totalRate}% on {formatINR(amount)}</span>
                  </div>

                  {/* Deduction rates badge row */}
                  <div className="px-4 py-2 flex flex-wrap gap-2 bg-gray-50 border-b border-border">
                    {fDef.items.map((d) => (
                      <span key={d.short} className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${d.bg} ${d.color} border border-current/20`}>
                        {d.label}: {d.rate}%
                      </span>
                    ))}
                  </div>

                  {/* ── PART A: Total deductions on bill amount ── */}
                  <div className="px-4 pt-3 pb-1">
                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                      A — Total Deductions on {amountType === "bill" ? "Bill Amount" : "Profit"} {formatINR(amount)}
                    </div>
                  </div>
                  <div className="overflow-x-auto px-4 pb-4">
                    <table className="w-full text-sm rounded-xl overflow-hidden border border-border">
                      <thead className="bg-gray-50 border-b border-border">
                        <tr>
                          <th className="text-left px-4 py-2.5 font-semibold text-gray-700">Deduction Head</th>
                          <th className="text-right px-4 py-2.5 font-semibold text-gray-600">Rate</th>
                          <th className="text-right px-4 py-2.5 font-semibold text-red-700">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-t border-border bg-green-50">
                          <td className="px-4 py-2.5 font-bold text-green-800">
                            {amountType === "bill" ? "🧾 Bill Amount (Gross)" : "💰 Profit (Gross)"}
                          </td>
                          <td className="px-4 py-2.5 text-right text-green-700 font-bold">—</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-green-800 text-base">{formatINR(amount)}</td>
                        </tr>
                        {totalDedPerHead.map((d, i) => (
                          <tr key={i} className={`border-t border-border ${d.bg}`}>
                            <td className={`px-4 py-2.5 font-semibold ${d.color}`}>
                              <span className={`w-2 h-2 rounded-full inline-block mr-2 ${d.color.replace("text-","bg-")}`}></span>
                              {d.label}
                            </td>
                            <td className={`px-4 py-2.5 text-right font-bold ${d.color}`}>{d.rate}%</td>
                            <td className={`px-4 py-2.5 text-right font-mono font-bold ${d.color}`}>− {formatINR(d.totalAmt)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-red-300 bg-red-50 font-bold">
                          <td className="px-4 py-2.5 text-red-800">Total Deductions</td>
                          <td className="px-4 py-2.5 text-right text-red-700">{totalRate}%</td>
                          <td className="px-4 py-2.5 text-right font-mono text-red-800 text-base">− {formatINR(grandTotalDed)}</td>
                        </tr>
                        <tr className="border-t-2 border-emerald-400 bg-emerald-50 font-bold">
                          <td className="px-4 py-3 text-emerald-900 text-base">✅ Net Payable (Total)</td>
                          <td className="px-4 py-3 text-right text-emerald-700">—</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-800 text-xl font-extrabold">{formatINR(grandNetPayable)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* ── PART B: Partner-wise prorata deduction shares ── */}
                  <div className="px-4 pt-1 pb-1 border-t border-border bg-gray-50">
                    <div className="text-xs font-bold text-gray-500 uppercase tracking-wider py-2">
                      B — Partner-wise Prorata Deduction Shares
                      <span className="ml-2 font-normal normal-case text-gray-400">(auto-calculated by WAM in same ratio as bill share)</span>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-gray-50 border-b border-border">
                        <tr>
                          <th className="text-left px-3 py-2.5 font-semibold text-gray-700">Partner</th>
                          <th className="text-right px-3 py-2.5 font-semibold text-green-700">Gross Share</th>
                          {fDef.items.map((d) => (
                            <th key={d.short} className={`text-right px-3 py-2.5 font-semibold ${d.color}`}>
                              {d.short}<br/><span className="font-normal opacity-70">{d.rate}%</span>
                            </th>
                          ))}
                          <th className="text-right px-3 py-2.5 font-semibold text-red-700">Total Ded.</th>
                          <th className="text-right px-3 py-2.5 font-semibold text-emerald-700">Net ✓</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row, i) => {
                          const { rounded, totalDed, net } = partnerDeds[i];
                          return (
                            <tr key={i} className="border-t border-border hover:bg-muted/40"
                              style={{ borderLeft: `4px solid ${COLORS[i % COLORS.length]}` }}>
                              <td className="px-3 py-2 font-semibold" style={{ color: COLORS[i % COLORS.length] }}>
                                {EMOJIS[i % EMOJIS.length]} {row.name}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-green-700">{formatINR(profits[i])}</td>
                              {rounded.map((r, ri) => (
                                <td key={ri} className={`px-3 py-2 text-right font-mono ${fDef.items[ri].color}`}>{formatINR(r)}</td>
                              ))}
                              <td className="px-3 py-2 text-right font-mono font-bold text-red-700">{formatINR(totalDed)}</td>
                              <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700">{formatINR(net)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="border-t-2 border-gray-300 bg-gray-50 font-bold">
                        <tr>
                          <td className="px-3 py-2.5 text-gray-800">Total / कुल</td>
                          <td className="px-3 py-2.5 text-right font-mono text-green-800">{formatINR(amount)}</td>
                          {fDef.items.map((d, di) => (
                            <td key={di} className={`px-3 py-2.5 text-right font-mono ${d.color}`}>
                              {formatINR(partnerDeds.reduce((s, x) => s + x.rounded[di], 0))}
                            </td>
                          ))}
                          <td className="px-3 py-2.5 text-right font-mono text-red-800">{formatINR(grandTotalDed)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-emerald-800">{formatINR(grandNetPayable)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Summary chips */}
                  <div className="px-4 py-3 bg-gray-50 border-t border-border flex flex-wrap gap-3 text-xs">
                    <span className="bg-green-100 text-green-800 font-bold px-3 py-1 rounded-full">Gross: {formatINR(amount)}</span>
                    <span className="bg-red-100 text-red-800 font-bold px-3 py-1 rounded-full">Total Deduction: {formatINR(grandTotalDed)} ({totalRate}%)</span>
                    <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-full">Net Payable: {formatINR(grandNetPayable)}</span>
                  </div>
                </div>
              );
            })()}

            {/* Bottom buttons */}
            <div className="flex gap-3 pb-8 print:hidden">
              <button onClick={() => window.print()}
                className="flex-1 py-3 bg-gray-800 text-white font-bold rounded-xl text-sm hover:bg-gray-700 cursor-pointer flex items-center justify-center gap-2">
                🖨️ Print / Save as PDF
              </button>
              <button onClick={() => setShowResult(false)}
                className="px-6 py-3 border-2 border-border rounded-xl text-sm font-semibold hover:bg-muted cursor-pointer">
                ✏️ Edit
              </button>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
