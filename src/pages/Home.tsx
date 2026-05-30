interface Props {
  onStart: () => void;
}

export default function Home({ onStart }: Props) {
  return (
    <div className="min-h-screen flex flex-col"
      style={{ background: "linear-gradient(160deg,#0f0524 0%,#2d1b69 45%,#764ba2 100%)" }}>

      {/* ══ Top festive ticker ══ */}
      <div className="text-center py-2 text-xs font-bold tracking-widest overflow-hidden"
        style={{ background: "linear-gradient(90deg,#f7971e,#ffd200,#f7971e,#ffd200,#f7971e)", color: "#1a0533" }}>
        🪔 &nbsp; WAM · PWD Rajasthan &nbsp; 🪔 &nbsp; राजस्थान लोक निर्माण विभाग &nbsp; 🪔 &nbsp;
        Works Accounting Module &nbsp; 🪔 &nbsp; Budget Head Calculation Tool &nbsp; 🪔
      </div>

      {/* ══ Main content ══ */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-10">
        <div className="max-w-lg w-full text-center text-white">

          {/* Decorative flowers */}
          <div className="text-3xl mb-4 tracking-widest select-none">
            🌸 &nbsp; 🪔 &nbsp; 🌸 &nbsp; 🪔 &nbsp; 🌸
          </div>

          {/* App icon */}
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-3xl mb-5 shadow-2xl text-5xl"
            style={{ background: "linear-gradient(135deg,#f7971e,#ffd200)" }}>
            📊
          </div>

          {/* Title block */}
          <h1 className="text-4xl font-extrabold mb-1 tracking-tight"
            style={{ textShadow: "0 2px 20px #ffd20088" }}>
            WAM Budget Head
          </h1>
          <h2 className="text-2xl font-bold mb-2 text-yellow-200">Calculation Tool</h2>
          <div className="flex items-center justify-center gap-2 mb-1">
            <span className="h-px w-12 bg-yellow-400/40"></span>
            <p className="text-sm text-yellow-100/80 font-medium">साझेदारी · Prorata · कटौती</p>
            <span className="h-px w-12 bg-yellow-400/40"></span>
          </div>
          <p className="text-xs text-white/50 mb-8">PWD Rajasthan · Works Accounting Module</p>

          {/* Feature card */}
          <div className="rounded-2xl p-6 mb-8 text-left space-y-3 shadow-2xl border border-white/10"
            style={{ background: "rgba(255,255,255,0.10)", backdropFilter: "blur(12px)" }}>
            <h3 className="text-sm font-bold text-center text-yellow-200 mb-4 tracking-wide uppercase">
              ✦ Features / विशेषताएं ✦
            </h3>
            {[
              { icon: "👥", hi: "साझेदारी अनुपात",   en: "Partnership Ratio — 1 to 12 partners"         },
              { icon: "💰", hi: "प्रोराटा वितरण",     en: "Prorata Bill / Profit Distribution"           },
              { icon: "🧾", hi: "कटौती विवरण",        en: "Zero-Mining · Mining-15 · Mining-30"          },
              { icon: "👤", hi: "एकल स्वामी",         en: "Single Proprietor deduction support"          },
              { icon: "📋", hi: "WAM पेज इम्पोर्ट",  en: "Paste WAM text → auto-fill partner table"    },
              { icon: "🖨️", hi: "प्रिंट / PDF",       en: "Print or Save as PDF"                        },
            ].map((f, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="text-xl flex-shrink-0 mt-0.5">{f.icon}</span>
                <div>
                  <p className="font-semibold text-sm text-yellow-100">{f.hi}</p>
                  <p className="text-xs text-white/60">{f.en}</p>
                </div>
              </div>
            ))}
          </div>

          {/* CTA */}
          <button onClick={onStart}
            className="w-full py-4 font-extrabold text-xl rounded-2xl shadow-2xl transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer border-2 border-yellow-300/60"
            style={{ background: "linear-gradient(135deg,#f7971e 0%,#ffd200 100%)", color: "#1a0533" }}>
            शुरू करें 🚀
            <span className="block text-sm font-semibold mt-0.5" style={{ color: "#2d1b69" }}>
              Start Calculator
            </span>
          </button>

          {/* Bottom flowers */}
          <div className="text-2xl mt-7 tracking-widest select-none opacity-50">
            🌸 &nbsp; 🪔 &nbsp; 🌸 &nbsp; 🪔 &nbsp; 🌸
          </div>
          <p className="mt-2 text-xs text-white/40">
            ✨ हर उदाहरण में पूरा हल देखें | See complete solution for each example
          </p>
        </div>
      </div>

      {/* ══ Credits footer ══ */}
      <footer className="text-center py-5 px-4 space-y-1.5 border-t border-white/10"
        style={{ background: "rgba(0,0,0,0.45)" }}>
        <div className="text-base font-bold text-yellow-300">
          🌸 &nbsp; WAM Budget Head Calculation Tool &nbsp; 🌸
        </div>
        <div className="text-xs text-white/70">
          Developed for &nbsp;
          <span className="text-yellow-200 font-bold">PWD Rajasthan</span>
          &nbsp;·&nbsp; Works Accounting Module (WAM)
        </div>
        <div className="text-xs text-white/70">
          Designed &amp; Built by &nbsp;
          <span className="text-yellow-200 font-bold">Rajkumar</span>
          &nbsp;·&nbsp; EE / AEN, PWD
        </div>
        <div className="text-xs text-white/40">
          Zero-Mining · Mining-15 · Mining-30 · Prorata · Budget Heads 2059 / 3054
        </div>
        <div className="text-xs text-yellow-400/50 pt-1">
          🪔 &nbsp; राजस्थान लोक निर्माण विभाग &nbsp; 🪔
        </div>
      </footer>
    </div>
  );
}
