interface Props {
  onStart: () => void;
}

export default function Home({ onStart }: Props) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-12"
      style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" }}
    >
      <div className="max-w-lg w-full text-center text-white">

        {/* Icon */}
        <div className="text-7xl mb-5 drop-shadow-xl">📚</div>

        {/* Title */}
        <h1 className="text-4xl font-bold mb-2 drop-shadow-lg tracking-tight">
          साझेदारी गणित
        </h1>
        <p className="text-xl opacity-90 mb-1 font-semibold">Partnership Mathematics</p>
        <p className="text-base opacity-75 mb-10">कक्षा 7 | Class 7</p>

        {/* Feature card */}
        <div className="bg-white/20 backdrop-blur-sm rounded-2xl p-6 mb-8 text-left space-y-4 shadow-xl">
          <h2 className="text-lg font-bold text-center mb-2">
            आज हम सीखेंगे / Today We Learn
          </h2>

          <div className="flex items-start gap-4">
            <span className="text-3xl">💰</span>
            <div>
              <p className="font-semibold text-base">साझेदारी अनुपात</p>
              <p className="text-sm opacity-80">
                Partnership Ratio — पूँजी के आधार पर हिस्सा
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <span className="text-3xl">📊</span>
            <div>
              <p className="font-semibold text-base">लाभ का बँटवारा</p>
              <p className="text-sm opacity-80">
                Profit Distribution — अनुपात के अनुसार लाभ
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <span className="text-3xl">👥</span>
            <div>
              <p className="font-semibold text-base">2 से 12 साझेदार</p>
              <p className="text-sm opacity-80">
                2 to 12 Partners — चरण-दर-चरण उदाहरण
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <span className="text-3xl">🏦</span>
            <div>
              <p className="font-semibold text-base">Budget Head Allocation (8:2:3)</p>
              <p className="text-sm opacity-80">
                Heads 2059-80-001 · 2059-80-052 · 3054-03-337
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4">
            <span className="text-3xl">🧾</span>
            <div>
              <p className="font-semibold text-base">Zero-Mining · Mining-15 · Mining-30</p>
              <p className="text-sm opacity-80">
                IT · GST · Sec.Deposit · Labour Welfare · Mining Royalty · DFMT
              </p>
            </div>
          </div>
        </div>

        {/* CTA Button — matches original exactly */}
        <button
          onClick={onStart}
          className="w-full py-4 bg-white text-purple-700 font-bold text-xl rounded-2xl shadow-2xl
            hover:scale-105 hover:shadow-purple-300/50 transition-all duration-200
            active:scale-95 cursor-pointer"
        >
          शुरू करें 🚀
          <span className="block text-sm font-normal text-purple-500 mt-1">
            Start Learning
          </span>
        </button>

        <p className="mt-6 text-sm opacity-60">
          ✨ हर उदाहरण में पूरा हल देखें | See complete solution for each example
        </p>
      </div>
    </div>
  );
}
