import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  TrendingUp, DollarSign, Zap, RotateCcw, Target, Play, Check, X, Square,
  Clock, Trash2, Percent, AlertTriangle, Crosshair, GitCompare, Flag,
} from "lucide-react";

/* ═══════════════════════════════════════════════════════════════════
   GOOGLE ADSENSE SETUP — replace these with your real IDs
   ───────────────────────────────────────────────────────────────────
   1. Replace ADSENSE_CLIENT with your publisher ID (ca-pub-xxxxxx)
   2. Replace each AD_SLOTS value with the slot ID from your AdSense dashboard
   3. Make sure to add the AdSense script to your site's <head>:
      <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>
   ═══════════════════════════════════════════════════════════════════ */
const ADSENSE_CLIENT = "ca-pub-XXXXXXXXXXXXXXXX";
const AD_SLOTS = {
  top: "1111111111",
  mid: "2222222222",
  bottom: "3333333333",
};

function AdSlot({ slot, label = "SPONSORED" }) {
  const ref = useRef(null);
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.adsbygoogle) {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      }
    } catch (e) {}
  }, []);
  return (
    <div className="border border-emerald-500/10 bg-black/40 my-2 relative">
      <div className="text-[8px] tracking-[0.4em] text-emerald-500/30 text-center py-0.5 border-b border-emerald-500/10">
        ─ {label} ─
      </div>
      <ins
        ref={ref}
        className="adsbygoogle"
        style={{ display: "block", minHeight: "90px", background: "transparent" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}

export default function CompoundCalculator() {
  const [startBalance, setStartBalance] = useState(10);
  const [payoutPct, setPayoutPct] = useState(92);
  const [stages, setStages] = useState(6);
  const [stakePct, setStakePct] = useState(100);
  const [stopStage, setStopStage] = useState(null);
  const [winProb, setWinProb] = useState(60);
  const [goalTarget, setGoalTarget] = useState(500);
  const [mode, setMode] = useState("planner");
  const [compareStarts, setCompareStarts] = useState([10, 25, 50, 100]);
  const [session, setSession] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);

  // Load AdSense script once
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!document.getElementById("adsense-script")) {
      const s = document.createElement("script");
      s.id = "adsense-script";
      s.async = true;
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
      s.crossOrigin = "anonymous";
      document.head.appendChild(s);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("session_history");
        if (res && res.value) setHistory(JSON.parse(res.value));
      } catch (e) {}
      setHistoryLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!historyLoaded) return;
    (async () => {
      try { await window.storage.set("session_history", JSON.stringify(history)); } catch (e) {}
    })();
  }, [history, historyLoaded]);

  const fmt = (n) => Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (n, d = 2) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

  const winMult = 1 + (stakePct / 100) * (payoutPct / 100);
  const lossMult = 1 - stakePct / 100;

  const buildPlan = (start, pay, n, sPct) => {
    const rows = [];
    let bal = Number(start) || 0;
    for (let i = 1; i <= n; i++) {
      const stake = bal * (sPct / 100);
      const profit = stake * (pay / 100);
      const next = bal + profit;
      const lossBal = bal - stake;
      rows.push({ stage: i, balance: bal, stake, profit, next, lossBal });
      bal = next;
    }
    return { rows };
  };

  const plan = useMemo(() => buildPlan(startBalance, payoutPct, stages, stakePct),
    [startBalance, payoutPct, stages, stakePct]);

  const effectiveStop = stopStage && stopStage >= 1 && stopStage <= stages ? stopStage : stages;
  const effectiveFinal = plan.rows[effectiveStop - 1]?.next ?? Number(startBalance) || 0;
  const effectiveProfit = effectiveFinal - (Number(startBalance) || 0);
  const effectiveROI = startBalance > 0 ? (effectiveProfit / startBalance) * 100 : 0;

  const breakEvenWR = 100 / (1 + payoutPct / 100);
  const p = winProb / 100;
  const b = payoutPct / 100;
  const q = 1 - p;
  const kellyFrac = Math.max(0, (p * b - q) / b) * 100;

  const evRows = useMemo(() => {
    const out = [];
    if (stakePct >= 100) {
      for (let k = 1; k <= stages; k++) {
        const balK = plan.rows[k - 1].next;
        const probComplete = Math.pow(p, k);
        const ev = probComplete * balK - startBalance;
        out.push({ k, balK, probComplete, ev });
      }
    } else {
      const eMult = p * winMult + (1 - p) * lossMult;
      for (let k = 1; k <= stages; k++) {
        const expBal = startBalance * Math.pow(eMult, k);
        out.push({ k, balK: expBal, probComplete: 1, ev: expBal - startBalance });
      }
    }
    return out;
  }, [stakePct, stages, p, plan, startBalance, payoutPct, winMult, lossMult]);

  const optimalStage = useMemo(() => {
    if (!evRows.length) return null;
    let best = evRows[0];
    for (const r of evRows) if (r.ev > best.ev) best = r;
    return best;
  }, [evRows]);

  const goalSeek = useMemo(() => {
    if (goalTarget <= startBalance) return { stagesNeeded: 0, valid: false };
    if (winMult <= 1) return { stagesNeeded: Infinity, valid: false };
    const n = Math.log(goalTarget / startBalance) / Math.log(winMult);
    return { stagesNeeded: Math.ceil(n), exactStages: n, valid: true };
  }, [goalTarget, startBalance, winMult]);

  const maxNext = Math.max(...plan.rows.map((r) => r.next), 1);
  const presets = [10, 25, 35, 50, 75, 100];

  const startSession = () => {
    setSession({
      id: Date.now(), startedAt: new Date().toISOString(),
      startBalance: Number(startBalance), payoutPct: Number(payoutPct),
      targetStages: Number(stages), stakePct: Number(stakePct),
      currentBalance: Number(startBalance), currentStage: 1,
      log: [], ended: false, endReason: null,
    });
    setMode("live");
  };

  const archiveSession = (s) => {
    setHistory((prev) => [{
      id: s.id, startedAt: s.startedAt, startBalance: s.startBalance,
      payoutPct: s.payoutPct, targetStages: s.targetStages, stakePct: s.stakePct,
      stagesWon: s.log.filter((l) => l.result === "W").length,
      stagesPlayed: s.log.length, finalBalance: s.currentBalance, endReason: s.endReason,
    }, ...prev].slice(0, 50));
  };

  const recordWin = () => {
    if (!session || session.ended) return;
    const stake = session.currentBalance * (session.stakePct / 100);
    const balanceAfter = session.currentBalance + stake * (session.payoutPct / 100);
    const entry = { stage: session.currentStage, stake, result: "W", balanceAfter, ts: new Date().toISOString() };
    const isLast = session.currentStage >= session.targetStages;
    const updated = { ...session, log: [...session.log, entry], currentBalance: balanceAfter,
      currentStage: session.currentStage + 1, ended: isLast, endReason: isLast ? "completed" : null };
    setSession(updated);
    if (isLast) archiveSession(updated);
  };

  const recordLoss = () => {
    if (!session || session.ended) return;
    const stake = session.currentBalance * (session.stakePct / 100);
    const balanceAfter = session.currentBalance - stake;
    const entry = { stage: session.currentStage, stake, result: "L", balanceAfter, ts: new Date().toISOString() };
    const bustOut = balanceAfter <= 0.001;
    const isLast = session.currentStage >= session.targetStages;
    const ends = bustOut || isLast;
    const updated = { ...session, log: [...session.log, entry], currentBalance: balanceAfter,
      currentStage: session.currentStage + 1, ended: ends,
      endReason: bustOut ? "loss" : isLast ? "completed" : null };
    setSession(updated);
    if (ends) archiveSession(updated);
  };

  const endEarly = () => {
    if (!session || session.ended) return;
    const updated = { ...session, ended: true, endReason: "stopped" };
    setSession(updated);
    archiveSession(updated);
  };

  const compareData = useMemo(() =>
    compareStarts.map((s) => buildPlan(s, payoutPct, stages, stakePct)),
    [compareStarts, payoutPct, stages, stakePct]
  );

  return (
    <div className="min-h-screen w-full p-2 sm:p-3 md:p-5" style={{
      background: "radial-gradient(ellipse at top, #0a1410 0%, #050807 60%, #000 100%)",
      fontFamily: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
      color: "#d4ffd4",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700;800&family=Space+Grotesk:wght@400;500;700;900&display=swap');
        .scan::before { content:""; position:absolute; inset:0; background: repeating-linear-gradient(0deg, rgba(0,255,128,0.03) 0px, rgba(0,255,128,0.03) 1px, transparent 1px, transparent 3px); pointer-events:none; }
        .glow-green { text-shadow: 0 0 6px rgba(74,222,128,0.6), 0 0 16px rgba(74,222,128,0.25); }
        .glow-amber { text-shadow: 0 0 6px rgba(251,191,36,0.5), 0 0 14px rgba(251,191,36,0.2); }
        .glow-red { text-shadow: 0 0 6px rgba(248,113,113,0.6), 0 0 16px rgba(248,113,113,0.25); }
        .glow-cyan { text-shadow: 0 0 6px rgba(34,211,238,0.5), 0 0 14px rgba(34,211,238,0.2); }
        .panel { background: linear-gradient(180deg, rgba(10,30,20,0.7) 0%, rgba(5,15,10,0.85) 100%); }
        .num { font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }
        input[type=range] { -webkit-appearance:none; appearance:none; height:3px; background:#1a3a2a; border-radius:2px; outline:none; }
        input[type=range]::-webkit-slider-thumb { -webkit-appearance:none; appearance:none; width:12px; height:12px; border-radius:50%; background:#4ade80; cursor:pointer; box-shadow:0 0 8px rgba(74,222,128,0.8); }
        input[type=range]::-moz-range-thumb { width:12px; height:12px; border-radius:50%; background:#4ade80; cursor:pointer; border:none; box-shadow:0 0 8px rgba(74,222,128,0.8); }
        .blink { animation: blink 1.5s steps(2, start) infinite; }
        @keyframes blink { to { visibility: hidden; } }
        .stagger { animation: rise 0.4s ease-out backwards; }
        @keyframes rise { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform: translateY(0); } }
        .bar-fill { animation: grow 0.7s ease-out backwards; transform-origin: left center; }
        @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        .pulse-green { animation: pulseG 2s ease-in-out infinite; }
        @keyframes pulseG { 0%,100% { box-shadow: 0 0 14px rgba(74,222,128,0.3); } 50% { box-shadow: 0 0 28px rgba(74,222,128,0.55); } }
        .dimmed { opacity: 0.25; }
      `}</style>

      <div className="max-w-5xl mx-auto">
        {/* HEADER — compact, BCE branding */}
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full glow-green" />
            <span className="text-[9px] tracking-[0.3em] text-emerald-500/70">BCE</span>
            <span className="text-[9px] tracking-[0.3em] text-emerald-500/30">v1.3</span>
          </div>
          <span className="text-[9px] tracking-[0.2em] text-emerald-500/50">LIVE <span className="blink text-emerald-400">●</span></span>
        </div>
        <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight glow-green leading-none"
          style={{ fontFamily: "'Space Grotesk', sans-serif", color: "#4ade80", letterSpacing: "-0.02em" }}>
          BINARY COMPOUND <span className="text-emerald-500/60">ENGINE</span>
        </h1>
        <div className="text-emerald-500/40 text-[10px] mb-3 tracking-wider mt-0.5">
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
        </div>

        {/* MODE TABS */}
        <div className="flex gap-px bg-emerald-500/20 border border-emerald-500/20 mb-2">
          {[
            { id: "planner", label: "PLANNER" },
            { id: "compare", label: "COMPARE" },
            { id: "live", label: "LIVE" },
          ].map((t) => (
            <button key={t.id} onClick={() => setMode(t.id)}
              className={`flex-1 py-1.5 text-[10px] tracking-[0.3em] transition ${
                mode === t.id ? "bg-emerald-400/10 text-emerald-300 glow-green" : "bg-black/60 text-emerald-500/50 hover:text-emerald-400"
              }`}>
              ▸ {t.label}
              {t.id === "live" && session && !session.ended && <span className="ml-2 text-red-400 blink">●</span>}
            </button>
          ))}
        </div>

        {/* TOP AD */}
        <AdSlot slot={AD_SLOTS.top} label="SPONSORED" />

        {/* ════════ PLANNER ════════ */}
        {mode === "planner" && (
          <>
            {/* CONTROLS - 4 columns, compact */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2">
              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><DollarSign className="w-2.5 h-2.5 text-emerald-400" />
                  <span className="text-[8px] tracking-[0.25em] text-emerald-400/70">START</span></div>
                <div className="flex items-baseline gap-0.5 mb-1.5">
                  <span className="text-emerald-500/50 text-sm">$</span>
                  <input type="number" value={startBalance} onChange={(e) => setStartBalance(Math.max(0, Number(e.target.value)))}
                    className="bg-transparent text-lg sm:text-xl font-bold text-emerald-300 outline-none w-full num glow-green" min="0" />
                </div>
                <div className="flex flex-wrap gap-0.5">
                  {presets.map((preset) => (
                    <button key={preset} onClick={() => setStartBalance(preset)}
                      className={`text-[8px] px-1 py-0.5 border transition ${
                        Number(startBalance) === preset ? "border-emerald-400 bg-emerald-400/10 text-emerald-300"
                          : "border-emerald-500/20 text-emerald-500/60 hover:border-emerald-500/50"
                      }`}>${preset}</button>
                  ))}
                </div>
              </div>

              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Zap className="w-2.5 h-2.5 text-amber-400" />
                  <span className="text-[8px] tracking-[0.25em] text-amber-400/70">PAYOUT</span></div>
                <div className="flex items-baseline gap-0.5 mb-1.5">
                  <input type="number" value={payoutPct} onChange={(e) => setPayoutPct(Math.max(0, Math.min(500, Number(e.target.value))))}
                    className="bg-transparent text-lg sm:text-xl font-bold text-amber-300 outline-none w-full num glow-amber" />
                  <span className="text-amber-500/50 text-sm">%</span>
                </div>
                <input type="range" min="50" max="100" value={payoutPct} onChange={(e) => setPayoutPct(Number(e.target.value))}
                  className="w-full" style={{ accentColor: "#fbbf24" }} />
                <div className="text-[8px] text-amber-500/50 mt-0.5 tracking-wider text-center">×{winMult.toFixed(3)}/win</div>
              </div>

              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Target className="w-2.5 h-2.5 text-cyan-400" />
                  <span className="text-[8px] tracking-[0.25em] text-cyan-400/70">STAGES</span></div>
                <div className="flex items-baseline gap-0.5 mb-1.5">
                  <input type="number" value={stages} onChange={(e) => { setStages(Math.max(1, Math.min(15, Number(e.target.value)))); setStopStage(null); }}
                    className="bg-transparent text-lg sm:text-xl font-bold text-cyan-300 outline-none w-full num glow-cyan" min="1" max="15" />
                  <span className="text-cyan-500/50 text-sm">×</span>
                </div>
                <input type="range" min="1" max="15" value={stages} onChange={(e) => { setStages(Number(e.target.value)); setStopStage(null); }}
                  className="w-full" style={{ accentColor: "#22d3ee" }} />
                <div className="text-[8px] text-cyan-500/50 mt-0.5 tracking-wider text-center">{stages} rounds</div>
              </div>

              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Percent className="w-2.5 h-2.5 text-fuchsia-400" />
                  <span className="text-[8px] tracking-[0.25em] text-fuchsia-400/70">STAKE</span></div>
                <div className="flex items-baseline gap-0.5 mb-1.5">
                  <input type="number" value={stakePct} onChange={(e) => setStakePct(Math.max(1, Math.min(100, Number(e.target.value))))}
                    className="bg-transparent text-lg sm:text-xl font-bold text-fuchsia-300 outline-none w-full num"
                    style={{ textShadow: "0 0 6px rgba(232,121,249,0.5)" }} min="1" max="100" />
                  <span className="text-fuchsia-500/50 text-sm">%</span>
                </div>
                <input type="range" min="1" max="100" value={stakePct} onChange={(e) => setStakePct(Number(e.target.value))}
                  className="w-full" style={{ accentColor: "#e879f9" }} />
                <div className="text-[8px] text-fuchsia-500/50 mt-0.5 tracking-wider text-center">of bal/trade</div>
              </div>
            </div>

            {/* SUMMARY - 5 cols */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-emerald-500/10 border border-emerald-500/20 mb-2">
              <div className="bg-black/60 p-2">
                <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">
                  FINAL {stopStage && <span className="text-amber-400">@{stopStage}</span>}
                </div>
                <div className="text-base font-bold text-emerald-300 num glow-green">${fmt(effectiveFinal)}</div>
              </div>
              <div className="bg-black/60 p-2">
                <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">PROFIT</div>
                <div className="text-base font-bold text-amber-300 num glow-amber">+${fmt(effectiveProfit)}</div>
              </div>
              <div className="bg-black/60 p-2">
                <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">ROI</div>
                <div className="text-base font-bold text-cyan-300 num">{fmtPct(effectiveROI, 1)}%</div>
              </div>
              <div className="bg-black/60 p-2">
                <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">BE_WR</div>
                <div className="text-base font-bold text-red-300 num glow-red">{fmtPct(breakEvenWR, 2)}%</div>
              </div>
              <div className="bg-black/60 p-2">
                <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">KELLY</div>
                <div className={`text-base font-bold num ${kellyFrac > 0 ? "text-fuchsia-300" : "text-red-400"}`}>
                  {kellyFrac > 0 ? `${fmtPct(kellyFrac, 1)}%` : "NEG"}
                </div>
              </div>
            </div>

            {/* GOAL SEEKER - compact row */}
            <div className="panel border border-emerald-500/20 rounded-sm p-2 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Crosshair className="w-3 h-3 text-cyan-400" />
                <span className="text-[9px] tracking-[0.3em] text-cyan-400">GOAL</span>
                <span className="text-emerald-500/50 text-xs">$</span>
                <input type="number" value={goalTarget} onChange={(e) => setGoalTarget(Math.max(0, Number(e.target.value)))}
                  className="bg-transparent text-base font-bold text-cyan-300 outline-none w-20 num glow-cyan" step="50" min="0" />
                <span className="text-emerald-500/40 text-xs">→</span>
                {goalSeek.valid ? (
                  <>
                    <span className="text-lg font-bold text-emerald-300 num glow-green">{goalSeek.stagesNeeded}</span>
                    <span className="text-[9px] text-emerald-500/60 tracking-wider">stages ({goalSeek.exactStages.toFixed(2)} exact)</span>
                  </>
                ) : (
                  <span className="text-[9px] text-amber-400 tracking-wider">
                    {goalTarget <= startBalance ? "ALREADY REACHED" : "IMPOSSIBLE"}
                  </span>
                )}
                <div className="ml-auto flex gap-0.5">
                  {[100, 250, 500, 1000, 5000].map((t) => (
                    <button key={t} onClick={() => setGoalTarget(t)}
                      className={`text-[8px] px-1.5 py-0.5 border transition ${
                        goalTarget === t ? "border-cyan-400 text-cyan-300 bg-cyan-400/10" : "border-emerald-500/20 text-emerald-500/60 hover:border-cyan-500/40"
                      }`}>${t}</button>
                  ))}
                </div>
              </div>
            </div>

            {/* LADDER */}
            <div className="panel border border-emerald-500/20 rounded-sm overflow-hidden mb-2">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-emerald-500/20 bg-emerald-500/5 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-3 h-3 text-emerald-400" />
                  <span className="text-[9px] tracking-[0.3em] text-emerald-400">LADDER</span>
                  <span className="text-[8px] text-emerald-500/40 tracking-wider">click row = set stop</span>
                </div>
                <div className="flex items-center gap-2">
                  {stopStage && (
                    <button onClick={() => setStopStage(null)}
                      className="flex items-center gap-1 text-[9px] text-amber-400 hover:text-amber-300 tracking-wider">
                      <Flag className="w-2.5 h-2.5" /> CLR
                    </button>
                  )}
                  <button onClick={startSession}
                    className="flex items-center gap-1 text-[9px] px-2 py-0.5 border border-emerald-400 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20 tracking-wider transition pulse-green">
                    <Play className="w-2.5 h-2.5" /> LIVE
                  </button>
                  <button onClick={() => { setStartBalance(10); setPayoutPct(92); setStages(6); setStakePct(100); setStopStage(null); }}
                    className="flex items-center gap-1 text-[9px] text-emerald-500/60 hover:text-emerald-400 tracking-wider">
                    <RotateCcw className="w-2.5 h-2.5" /> RST
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 px-3 py-1 text-[8px] tracking-[0.2em] text-emerald-500/50 border-b border-emerald-500/10 bg-black/40">
                <div className="col-span-1">STG</div>
                <div className="col-span-2">STAKE</div>
                <div className="col-span-2">+PROF</div>
                <div className="col-span-2">−LOSS</div>
                <div className="col-span-5">→ IF_WIN</div>
              </div>

              {plan.rows.map((r, idx) => {
                const width = (r.next / maxNext) * 100;
                const isPastStop = stopStage && r.stage > stopStage;
                const isStop = stopStage === r.stage;
                return (
                  <div key={r.stage}
                    onClick={() => setStopStage(stopStage === r.stage ? null : r.stage)}
                    className={`grid grid-cols-12 gap-2 px-3 py-1.5 items-center border-b border-emerald-500/5 hover:bg-emerald-500/5 transition stagger cursor-pointer ${isPastStop ? "dimmed" : ""} ${isStop ? "bg-amber-500/10" : ""}`}
                    style={{ animationDelay: `${idx * 50}ms` }}>
                    <div className="col-span-1 flex items-center gap-0.5">
                      <span className={`font-bold text-xs ${isStop ? "text-amber-300" : "text-emerald-300"}`}>[{r.stage}]</span>
                      {isStop && <Flag className="w-2.5 h-2.5 text-amber-400" />}
                    </div>
                    <div className="col-span-2 num text-emerald-200/90 text-xs">${fmt(r.stake)}</div>
                    <div className="col-span-2 num text-amber-300/90 text-xs">+${fmt(r.profit)}</div>
                    <div className="col-span-2 num text-red-400/80 text-xs">${fmt(r.lossBal)}</div>
                    <div className="col-span-5 relative">
                      <div className="h-5 bg-emerald-500/5 relative overflow-hidden">
                        <div className="bar-fill absolute inset-y-0 left-0"
                          style={{
                            width: `${width}%`,
                            background: isStop
                              ? "linear-gradient(90deg, rgba(251,191,36,0.2) 0%, rgba(251,191,36,0.5) 100%)"
                              : "linear-gradient(90deg, rgba(74,222,128,0.15) 0%, rgba(74,222,128,0.4) 100%)",
                            borderRight: `1px solid ${isStop ? "rgba(251,191,36,0.9)" : "rgba(74,222,128,0.8)"}`,
                            animationDelay: `${idx * 50 + 150}ms`,
                          }} />
                        <div className="absolute inset-0 flex items-center px-2">
                          <span className={`num font-bold text-xs ${isStop ? "text-amber-300 glow-amber" : "text-emerald-300 glow-green"}`}>
                            ${fmt(r.next)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* MID AD */}
            <AdSlot slot={AD_SLOTS.mid} label="SPONSORED" />

            {/* RISK PANEL */}
            <div className="panel border border-red-500/30 rounded-sm overflow-hidden mb-2">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-red-500/20 bg-red-500/5 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-3 h-3 text-red-400" />
                  <span className="text-[9px] tracking-[0.3em] text-red-400">RISK_REALITY</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[8px] tracking-[0.25em] text-emerald-500/60">WIN_PROB</span>
                  <input type="number" value={winProb} onChange={(e) => setWinProb(Math.max(0, Math.min(100, Number(e.target.value))))}
                    className="bg-transparent text-sm font-bold text-emerald-300 outline-none w-10 num text-right" min="0" max="100" />
                  <span className="text-emerald-500/50 text-xs">%</span>
                  <input type="range" min="0" max="100" value={winProb} onChange={(e) => setWinProb(Number(e.target.value))}
                    className="w-24" style={{ accentColor: "#4ade80" }} />
                </div>
              </div>

              <div className="px-3 py-1.5 border-b border-red-500/10 bg-black/40 grid grid-cols-1 md:grid-cols-3 gap-2 text-[9px] tracking-wider">
                <div>
                  <span className="text-emerald-500/60">EDGE: </span>
                  <span className={`num font-bold ${p > breakEvenWR / 100 ? "text-emerald-300" : "text-red-400"}`}>
                    {p > breakEvenWR / 100 ? "+" : ""}{fmtPct((winProb - breakEvenWR), 2)} pts
                  </span>
                </div>
                <div>
                  <span className="text-emerald-500/60">TRADE EV: </span>
                  <span className={`num font-bold ${p * b > q ? "text-emerald-300" : "text-red-400"}`}>
                    {(p * b - q) >= 0 ? "+" : ""}{fmtPct((p * b - q) * 100, 2)}%
                  </span>
                </div>
                <div>
                  <span className="text-emerald-500/60">KELLY: </span>
                  <span className={`num font-bold ${kellyFrac > 0 ? "text-fuchsia-300" : "text-red-400"}`}>
                    {kellyFrac > 0 ? `${fmtPct(kellyFrac, 1)}%/trade` : "DON'T PLAY"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 px-3 py-1 text-[8px] tracking-[0.2em] text-emerald-500/50 border-b border-red-500/10 bg-black/40">
                <div className="col-span-1">STG</div>
                <div className="col-span-3">{stakePct >= 100 ? "P(REACH)" : "E[BAL]"}</div>
                <div className="col-span-3">E[OUT]</div>
                <div className="col-span-3">SESSION_EV</div>
                <div className="col-span-2">VERDICT</div>
              </div>

              {evRows.map((r) => {
                const isOptimal = optimalStage && r.k === optimalStage.k;
                const positive = r.ev > 0.001;
                const evPct = (r.ev / startBalance) * 100;
                return (
                  <div key={r.k}
                    className={`grid grid-cols-12 gap-2 px-3 py-1 items-center border-b border-red-500/5 text-[11px] ${isOptimal ? "bg-emerald-500/10" : ""}`}>
                    <div className="col-span-1 text-emerald-300 font-bold">[{r.k}]</div>
                    <div className="col-span-3 num text-cyan-300/90">
                      {stakePct >= 100 ? `${fmtPct(r.probComplete * 100, 2)}%` : `$${fmt(r.balK)}`}
                    </div>
                    <div className="col-span-3 num text-emerald-200/80">${fmt(r.balK)}</div>
                    <div className={`col-span-3 num font-bold ${positive ? "text-emerald-300" : "text-red-400"}`}>
                      {r.ev >= 0 ? "+" : ""}${fmt(r.ev)} <span className="text-[9px] opacity-60">({r.ev >= 0 ? "+" : ""}{fmtPct(evPct, 1)}%)</span>
                    </div>
                    <div className="col-span-2 text-[9px] tracking-wider">
                      {isOptimal ? <span className="text-emerald-400 font-bold">◆ OPTIMAL</span>
                        : positive ? <span className="text-emerald-500/70">+EV</span>
                        : <span className="text-red-400/70">-EV</span>}
                    </div>
                  </div>
                );
              })}

              <div className="px-3 py-1.5 bg-black/60 text-[9px] tracking-wider text-emerald-500/60 flex flex-wrap gap-2 justify-between">
                <span>{stakePct >= 100
                  ? `Full stake: any loss = bust. Need ${fmtPct(breakEvenWR, 2)}% WR.`
                  : `Partial stake: losses reduce, don't bust.`}</span>
                {optimalStage && optimalStage.ev > 0 && (
                  <span className="text-emerald-400">▸ STOP @ STAGE {optimalStage.k}</span>
                )}
              </div>
            </div>
          </>
        )}

        {/* ════════ COMPARE ════════ */}
        {mode === "compare" && (
          <>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Zap className="w-2.5 h-2.5 text-amber-400" />
                  <span className="text-[8px] tracking-[0.25em] text-amber-400/70">PAYOUT</span></div>
                <div className="flex items-baseline gap-0.5">
                  <input type="number" value={payoutPct} onChange={(e) => setPayoutPct(Math.max(0, Math.min(500, Number(e.target.value))))}
                    className="bg-transparent text-lg font-bold text-amber-300 outline-none w-full num glow-amber" />
                  <span className="text-amber-500/50 text-sm">%</span>
                </div>
              </div>
              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Target className="w-2.5 h-2.5 text-cyan-400" />
                  <span className="text-[8px] tracking-[0.25em] text-cyan-400/70">STAGES</span></div>
                <div className="flex items-baseline gap-0.5">
                  <input type="number" value={stages} onChange={(e) => setStages(Math.max(1, Math.min(15, Number(e.target.value))))}
                    className="bg-transparent text-lg font-bold text-cyan-300 outline-none w-full num glow-cyan" min="1" max="15" />
                  <span className="text-cyan-500/50 text-sm">×</span>
                </div>
              </div>
              <div className="panel border border-emerald-500/20 rounded-sm p-2 relative scan">
                <div className="flex items-center gap-1 mb-1"><Percent className="w-2.5 h-2.5 text-fuchsia-400" />
                  <span className="text-[8px] tracking-[0.25em] text-fuchsia-400/70">STAKE</span></div>
                <div className="flex items-baseline gap-0.5">
                  <input type="number" value={stakePct} onChange={(e) => setStakePct(Math.max(1, Math.min(100, Number(e.target.value))))}
                    className="bg-transparent text-lg font-bold text-fuchsia-300 outline-none w-full num" min="1" max="100" />
                  <span className="text-fuchsia-500/50 text-sm">%</span>
                </div>
              </div>
            </div>

            <div className="panel border border-emerald-500/20 rounded-sm p-2 mb-2">
              <div className="flex items-center gap-2 mb-2">
                <GitCompare className="w-3 h-3 text-emerald-400" />
                <span className="text-[9px] tracking-[0.3em] text-emerald-400">SCENARIOS</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {compareStarts.map((s, i) => (
                  <div key={i} className="border border-emerald-500/10 p-1.5 bg-black/40">
                    <div className="text-[8px] tracking-wider text-emerald-500/50">{String.fromCharCode(65 + i)}</div>
                    <div className="flex items-baseline gap-0.5">
                      <span className="text-emerald-500/50 text-xs">$</span>
                      <input type="number" value={s}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value));
                          const next = [...compareStarts]; next[i] = v; setCompareStarts(next);
                        }}
                        className="bg-transparent text-base font-bold text-emerald-300 outline-none w-full num glow-green" min="0" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-1 mt-1.5 flex-wrap">
                <button onClick={() => setCompareStarts([10, 25, 50, 100])}
                  className="text-[8px] px-1.5 py-0.5 border border-emerald-500/20 text-emerald-500/70 hover:border-emerald-400 hover:text-emerald-300">10/25/50/100</button>
                <button onClick={() => setCompareStarts([10, 35, 75, 150])}
                  className="text-[8px] px-1.5 py-0.5 border border-emerald-500/20 text-emerald-500/70 hover:border-emerald-400 hover:text-emerald-300">10/35/75/150</button>
                <button onClick={() => setCompareStarts([25, 50, 100, 250])}
                  className="text-[8px] px-1.5 py-0.5 border border-emerald-500/20 text-emerald-500/70 hover:border-emerald-400 hover:text-emerald-300">25/50/100/250</button>
              </div>
            </div>

            <div className="panel border border-emerald-500/20 rounded-sm overflow-hidden mb-2 overflow-x-auto">
              <div className="px-3 py-1.5 border-b border-emerald-500/20 bg-emerald-500/5">
                <span className="text-[9px] tracking-[0.3em] text-emerald-400">COMPARISON</span>
              </div>
              <div className="grid gap-2 px-3 py-1 text-[8px] tracking-[0.2em] text-emerald-500/50 border-b border-emerald-500/10 bg-black/40"
                style={{ gridTemplateColumns: `30px repeat(${compareStarts.length}, minmax(0, 1fr))` }}>
                <div>STG</div>
                {compareStarts.map((s, i) => (
                  <div key={i} className="text-center">{String.fromCharCode(65 + i)} · ${s}</div>
                ))}
              </div>
              {Array.from({ length: stages }).map((_, stageIdx) => (
                <div key={stageIdx} className="grid gap-2 px-3 py-1 items-center border-b border-emerald-500/5 stagger"
                  style={{ gridTemplateColumns: `30px repeat(${compareStarts.length}, minmax(0, 1fr))`, animationDelay: `${stageIdx * 50}ms` }}>
                  <div className="text-emerald-300 font-bold text-xs">[{stageIdx + 1}]</div>
                  {compareData.map((cd, i) => (
                    <div key={i} className="num text-emerald-300 font-bold text-xs text-center glow-green">
                      ${fmt(cd.rows[stageIdx].next)}
                    </div>
                  ))}
                </div>
              ))}
              <div className="grid gap-2 px-3 py-1.5 items-center bg-amber-500/5 border-t border-amber-500/20"
                style={{ gridTemplateColumns: `30px repeat(${compareStarts.length}, minmax(0, 1fr))` }}>
                <div className="text-[8px] tracking-wider text-amber-400">P&L</div>
                {compareData.map((cd, i) => {
                  const finalBal = cd.rows[stages - 1]?.next ?? compareStarts[i];
                  return (
                    <div key={i} className="num text-amber-300 font-bold text-xs text-center glow-amber">
                      +${fmt(finalBal - compareStarts[i])}
                    </div>
                  );
                })}
              </div>
              <div className="grid gap-2 px-3 py-1 items-center bg-cyan-500/5"
                style={{ gridTemplateColumns: `30px repeat(${compareStarts.length}, minmax(0, 1fr))` }}>
                <div className="text-[8px] tracking-wider text-cyan-400">ROI</div>
                {compareData.map((cd, i) => {
                  const finalBal = cd.rows[stages - 1]?.next ?? compareStarts[i];
                  const roi = compareStarts[i] > 0 ? ((finalBal - compareStarts[i]) / compareStarts[i]) * 100 : 0;
                  return <div key={i} className="num text-cyan-300 font-bold text-xs text-center">{fmtPct(roi, 1)}%</div>;
                })}
              </div>
            </div>
          </>
        )}

        {/* ════════ LIVE ════════ */}
        {mode === "live" && (
          <>
            {!session && (
              <div className="panel border border-emerald-500/20 rounded-sm p-5 text-center mb-2">
                <Clock className="w-6 h-6 text-emerald-400/60 mx-auto mb-2" />
                <div className="text-emerald-300 text-xs tracking-wider mb-1">NO ACTIVE SESSION</div>
                <div className="text-emerald-500/50 text-[10px] mb-3 tracking-wider">
                  Configure in PLANNER, then start live tracking.
                </div>
                <button onClick={startSession}
                  className="inline-flex items-center gap-2 px-4 py-1.5 border border-emerald-400 bg-emerald-400/10 text-emerald-300 text-[10px] tracking-[0.25em] hover:bg-emerald-400/20 transition pulse-green">
                  <Play className="w-3 h-3" /> START
                </button>
                <div className="mt-2 text-[9px] text-emerald-500/40 tracking-wider">
                  ${startBalance} • {payoutPct}% • {stages} stages • {stakePct}% stake
                </div>
              </div>
            )}

            {session && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-emerald-500/10 border border-emerald-500/20 mb-2">
                  <div className="bg-black/60 p-2">
                    <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">BAL</div>
                    <div className={`text-base sm:text-lg font-bold num ${session.currentBalance === 0 ? "text-red-400 glow-red" : "text-emerald-300 glow-green"}`}>
                      ${fmt(session.currentBalance)}
                    </div>
                  </div>
                  <div className="bg-black/60 p-2">
                    <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">STAGE</div>
                    <div className="text-base sm:text-lg font-bold text-cyan-300 num">
                      {Math.min(session.currentStage, session.targetStages)}<span className="text-cyan-500/40 text-sm">/{session.targetStages}</span>
                    </div>
                  </div>
                  <div className="bg-black/60 p-2">
                    <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">P&L</div>
                    <div className={`text-base sm:text-lg font-bold num ${session.currentBalance - session.startBalance >= 0 ? "text-amber-300 glow-amber" : "text-red-400 glow-red"}`}>
                      {session.currentBalance - session.startBalance >= 0 ? "+" : ""}${fmt(session.currentBalance - session.startBalance)}
                    </div>
                  </div>
                  <div className="bg-black/60 p-2">
                    <div className="text-[8px] tracking-[0.25em] text-emerald-500/60">W/L</div>
                    <div className="text-base sm:text-lg font-bold text-emerald-300 num">
                      {session.log.filter((l) => l.result === "W").length}<span className="text-red-400 text-sm">/{session.log.filter((l) => l.result === "L").length}</span>
                    </div>
                  </div>
                </div>

                {!session.ended ? (
                  <div className="panel border-2 border-emerald-400/40 rounded-sm p-3 mb-2 pulse-green">
                    <div className="flex items-center justify-between mb-2 flex-wrap gap-1">
                      <div>
                        <div className="text-[9px] tracking-[0.3em] text-emerald-400/70">STAGE {session.currentStage}</div>
                        <div className="text-[9px] text-emerald-500/50 tracking-wider">
                          W → ${fmt(session.currentBalance + (session.currentBalance * session.stakePct / 100) * (session.payoutPct / 100))} ·
                          L → ${fmt(session.currentBalance - session.currentBalance * session.stakePct / 100)}
                        </div>
                      </div>
                      <button onClick={endEarly}
                        className="flex items-center gap-1 text-[9px] px-1.5 py-0.5 border border-amber-500/40 text-amber-400/80 hover:bg-amber-500/10 tracking-wider transition">
                        <Square className="w-2.5 h-2.5" /> STOP
                      </button>
                    </div>
                    <div className="text-center mb-3">
                      <div className="text-[9px] tracking-[0.3em] text-emerald-500/60">STAKE</div>
                      <div className="text-3xl sm:text-4xl font-black text-emerald-300 num glow-green">
                        ${fmt(session.currentBalance * session.stakePct / 100)}
                      </div>
                      {session.stakePct < 100 && (
                        <div className="text-[9px] text-emerald-500/50 tracking-wider">
                          ({session.stakePct}% of ${fmt(session.currentBalance)})
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={recordWin}
                        className="py-3 border-2 border-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/25 text-emerald-300 tracking-[0.3em] text-xs font-bold transition flex items-center justify-center gap-2 glow-green">
                        <Check className="w-3.5 h-3.5" /> WIN
                      </button>
                      <button onClick={recordLoss}
                        className="py-3 border-2 border-red-500 bg-red-500/10 hover:bg-red-500/25 text-red-300 tracking-[0.3em] text-xs font-bold transition flex items-center justify-center gap-2 glow-red">
                        <X className="w-3.5 h-3.5" /> LOSS
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={`panel border-2 rounded-sm p-3 mb-2 ${
                    session.endReason === "completed" ? "border-emerald-400/60"
                      : session.endReason === "loss" ? "border-red-500/60" : "border-amber-500/60"}`}>
                    <div className={`text-[9px] tracking-[0.3em] mb-2 ${
                      session.endReason === "completed" ? "text-emerald-400"
                        : session.endReason === "loss" ? "text-red-400" : "text-amber-400"}`}>
                      {session.endReason === "completed" && "◆ COMPLETED ◆"}
                      {session.endReason === "loss" && "✕ BUSTED ✕"}
                      {session.endReason === "stopped" && "■ STOPPED ■"}
                    </div>
                    <div className="grid grid-cols-3 gap-2 mb-2">
                      <div>
                        <div className="text-[8px] tracking-[0.2em] text-emerald-500/60">FINAL</div>
                        <div className={`text-lg font-bold num ${session.currentBalance === 0 ? "text-red-400" : "text-emerald-300"}`}>
                          ${fmt(session.currentBalance)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[8px] tracking-[0.2em] text-emerald-500/60">P&L</div>
                        <div className={`text-lg font-bold num ${session.currentBalance - session.startBalance >= 0 ? "text-amber-300" : "text-red-400"}`}>
                          {session.currentBalance - session.startBalance >= 0 ? "+" : ""}${fmt(session.currentBalance - session.startBalance)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[8px] tracking-[0.2em] text-emerald-500/60">W/L</div>
                        <div className="text-lg font-bold text-cyan-300 num">
                          {session.log.filter((l) => l.result === "W").length}/{session.log.filter((l) => l.result === "L").length}
                        </div>
                      </div>
                    </div>
                    <button onClick={() => setSession(null)}
                      className="w-full py-1.5 border border-emerald-400/60 bg-emerald-400/5 text-emerald-300 text-[10px] tracking-[0.3em] hover:bg-emerald-400/15 transition">
                      ▸ NEW
                    </button>
                  </div>
                )}

                {session.log.length > 0 && (
                  <div className="panel border border-emerald-500/20 rounded-sm overflow-hidden mb-2">
                    <div className="px-3 py-1 border-b border-emerald-500/20 bg-emerald-500/5">
                      <span className="text-[9px] tracking-[0.3em] text-emerald-400">LOG</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2 px-3 py-1 text-[8px] tracking-[0.2em] text-emerald-500/50 border-b border-emerald-500/10 bg-black/40">
                      <div className="col-span-1">STG</div>
                      <div className="col-span-3">STAKE</div>
                      <div className="col-span-2">RES</div>
                      <div className="col-span-3">BAL</div>
                      <div className="col-span-3">TIME</div>
                    </div>
                    {session.log.map((e, i) => (
                      <div key={i} className="grid grid-cols-12 gap-2 px-3 py-1 items-center border-b border-emerald-500/5 stagger">
                        <div className="col-span-1 text-emerald-300 font-bold text-xs">[{e.stage}]</div>
                        <div className="col-span-3 num text-emerald-200/90 text-xs">${fmt(e.stake)}</div>
                        <div className="col-span-2">
                          {e.result === "W"
                            ? <span className="text-emerald-400 text-[10px] font-bold tracking-wider">✓ W</span>
                            : <span className="text-red-400 text-[10px] font-bold tracking-wider">✕ L</span>}
                        </div>
                        <div className={`col-span-3 num text-xs ${e.balanceAfter === 0 ? "text-red-400" : e.result === "W" ? "text-emerald-300" : "text-amber-300"}`}>
                          ${fmt(e.balanceAfter)}
                        </div>
                        <div className="col-span-3 text-[9px] text-emerald-500/50 tracking-wider">
                          {new Date(e.ts).toLocaleTimeString("en-US", { hour12: false })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {history.length > 0 && (
              <div className="panel border border-emerald-500/20 rounded-sm overflow-hidden mb-2">
                <div className="flex items-center justify-between px-3 py-1 border-b border-emerald-500/20 bg-emerald-500/5">
                  <span className="text-[9px] tracking-[0.3em] text-emerald-400">HISTORY · {history.length}</span>
                  <button onClick={() => setHistory([])}
                    className="flex items-center gap-1 text-[9px] text-emerald-500/60 hover:text-red-400 tracking-wider transition">
                    <Trash2 className="w-2.5 h-2.5" /> CLR
                  </button>
                </div>
                <div className="grid grid-cols-12 gap-2 px-3 py-1 text-[8px] tracking-[0.2em] text-emerald-500/50 border-b border-emerald-500/10 bg-black/40">
                  <div className="col-span-3">DATE</div>
                  <div className="col-span-2">START</div>
                  <div className="col-span-2">FINAL</div>
                  <div className="col-span-2">P&L</div>
                  <div className="col-span-2">STG</div>
                  <div className="col-span-1">END</div>
                </div>
                {history.slice(0, 10).map((h) => {
                  const pl = h.finalBalance - h.startBalance;
                  return (
                    <div key={h.id} className="grid grid-cols-12 gap-2 px-3 py-1 items-center border-b border-emerald-500/5 text-[11px]">
                      <div className="col-span-3 text-emerald-500/70 text-[9px] tracking-wider">
                        {new Date(h.startedAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div className="col-span-2 num text-emerald-200/80">${fmt(h.startBalance)}</div>
                      <div className={`col-span-2 num ${h.finalBalance === 0 ? "text-red-400" : "text-emerald-300"}`}>${fmt(h.finalBalance)}</div>
                      <div className={`col-span-2 num ${pl >= 0 ? "text-amber-300" : "text-red-400"}`}>{pl >= 0 ? "+" : ""}${fmt(pl)}</div>
                      <div className="col-span-2 text-cyan-300 num">{h.stagesWon}/{h.targetStages}</div>
                      <div className="col-span-1">
                        {h.endReason === "completed" && <span className="text-emerald-400 text-[9px]">◆</span>}
                        {h.endReason === "loss" && <span className="text-red-400 text-[9px]">✕</span>}
                        {h.endReason === "stopped" && <span className="text-amber-400 text-[9px]">■</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* BOTTOM AD */}
        <AdSlot slot={AD_SLOTS.bottom} label="SPONSORED" />

        <div className="flex items-center justify-between text-[8px] tracking-[0.25em] text-emerald-500/40 px-1 flex-wrap gap-1 mt-1">
          <span>BCE © {new Date().getFullYear()} · {stakePct >= 100 ? "FULL_STAKE: LOSS = BUST" : `${stakePct}% STAKE`}</span>
          <span>⚠ TRADING INVOLVES RISK</span>
        </div>
      </div>
    </div>
  );
}
