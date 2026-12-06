"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Headphones,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
} from "lucide-react";
import type { AudioBriefingData } from "@/lib/schemas/pack";
import { byokHeaders } from "@/lib/byok";

export function AudioBriefingView({
  packSlug,
  initialAudio,
  compact = false,
}: {
  packSlug: string;
  initialAudio: AudioBriefingData | null;
  compact?: boolean;
}) {
  const [audio, setAudio] = useState<AudioBriefingData | null>(initialAudio);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [activeTurn, setActiveTurn] = useState(0);
  const [rate, setRate] = useState<1 | 1.25 | 1.5>(1);
  const [speechReady, setSpeechReady] = useState(true);
  const playingRef = useRef(false);

  useEffect(() => {
    setAudio(initialAudio);
    setActiveTurn(0);
    setPlaying(false);
    playingRef.current = false;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    } else {
      setSpeechReady(false);
    }
    return () => {
      playingRef.current = false;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [initialAudio, packSlug]);

  const stopPlayback = useCallback(() => {
    playingRef.current = false;
    setPlaying(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakTurn = useCallback(
    (idx: number, playbackRate: number, data: AudioBriefingData) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setSpeechReady(false);
        return;
      }
      if (idx >= data.turns.length) {
        playingRef.current = false;
        setPlaying(false);
        setActiveTurn(0);
        return;
      }

      window.speechSynthesis.cancel();
      const turn = data.turns[idx];
      if (!turn) return;
      setActiveTurn(idx);

      const utter = new SpeechSynthesisUtterance(turn.text);
      utter.rate = playbackRate;
      const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
      if (voices.length >= 2) {
        utter.voice = turn.speaker === "Alex" ? voices[0]! : voices[1]!;
      } else if (voices[0]) {
        utter.voice = voices[0];
        utter.pitch = turn.speaker === "Alex" ? 1.08 : 0.92;
      }

      utter.onend = () => {
        if (playingRef.current) {
          speakTurn(idx + 1, playbackRate, data);
        }
      };
      utter.onerror = () => {
        playingRef.current = false;
        setPlaying(false);
      };

      window.speechSynthesis.speak(utter);
    },
    [],
  );

  const togglePlay = () => {
    if (!audio) return;
    if (playing) {
      stopPlayback();
      return;
    }
    playingRef.current = true;
    setPlaying(true);
    speakTurn(activeTurn, rate, audio);
  };

  const jumpToTurn = (idx: number) => {
    if (!audio) return;
    const bounded = Math.max(0, Math.min(audio.turns.length - 1, idx));
    setActiveTurn(bounded);
    if (playing) {
      playingRef.current = true;
      speakTurn(bounded, rate, audio);
    }
  };

  const changeRate = (nextRate: 1 | 1.25 | 1.5) => {
    setRate(nextRate);
    if (playing && audio) {
      speakTurn(activeTurn, nextRate, audio);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(`/api/packs/${encodeURIComponent(packSlug)}/audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...byokHeaders() },
      });
      const data = (await res.json()) as { audioBriefing?: AudioBriefingData; error?: string };
      if (!res.ok || !data.audioBriefing) {
        setError(data.error || "Could not build audio seminar.");
      } else {
        setAudio(data.audioBriefing);
      }
    } catch {
      setError("Network error while building audio seminar.");
    } finally {
      setGenerating(false);
    }
  };

  if (!audio) {
    return (
      <div className="alnd-plate mx-auto max-w-xl rounded-2xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E04F26]/14 text-[#E04F26]">
          <Headphones className="h-6 w-6" />
        </div>
        <h2 className="font-display mt-4 text-lg font-bold">2-Host Audio Study Seminar</h2>
        <p className="mt-2 text-sm leading-relaxed opacity-80">
          Turn this reading into a sharp back-and-forth conversation between two hosts unpacking the
          hardest ideas, analogies, and exam traps. Plays directly in your browser.
        </p>
        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-xs text-rose-600">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={generating}
          onClick={() => void handleGenerate()}
          className="alnd-keycap-primary mt-5 inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold disabled:opacity-60"
        >
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{generating ? "Writing seminar script..." : "Generate 2-Host Audio Seminar"}</span>
        </button>
      </div>
    );
  }

  const pct = Math.round(((activeTurn + 1) / Math.max(1, audio.turns.length)) * 100);

  return (
    <div className="space-y-5">
      {/* Hardware Audio Deck */}
      <div className="alnd-chassis">
        <div className="alnd-well-dark p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-400">
                <Volume2 className="h-3.5 w-3.5" />
                <span>2-Host Seminar / {audio.durationLabel}</span>
              </div>
              <h3 className="font-display mt-1 text-base font-bold text-white sm:text-lg">
                {audio.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{audio.summary}</p>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1 font-mono text-[11px]">
              {([1, 1.25, 1.5] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => changeRate(r)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    rate === r ? "bg-[#E04F26] text-white" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous turn"
                onClick={() => jumpToTurn(activeTurn - 1)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 transition hover:bg-white/[0.12]"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="alnd-keycap-primary inline-flex h-11 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{playing ? "Pause Seminar" : "Play Seminar"}</span>
              </button>
              <button
                type="button"
                aria-label="Next turn"
                onClick={() => jumpToTurn(activeTurn + 1)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-200 transition hover:bg-white/[0.12]"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="min-w-[160px] flex-1">
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
                <span>
                  Turn {activeTurn + 1} of {audio.turns.length} ({audio.turns[activeTurn]?.speaker})
                </span>
                <span>{pct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E04F26] to-[#38BDF8] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          {!speechReady && (
            <p className="mt-3 font-mono text-[11px] text-amber-300">
              Browser speech playback is unavailable in this environment; click any transcript line below to read along.
            </p>
          )}
        </div>
      </div>

      {/* Synchronized Clickable Transcript */}
      <div
        className={`alnd-plate divide-y divide-current/10 overflow-hidden rounded-2xl ${
          compact ? "max-h-[260px] overflow-y-auto" : ""
        }`}
      >
        {audio.turns.map((turn, idx) => {
          const isCurrent = idx === activeTurn;
          const isAlex = turn.speaker === "Alex";
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setActiveTurn(idx);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  playingRef.current = true;
                  setPlaying(true);
                  speakTurn(idx, rate, audio);
                }
              }}
              className={`block w-full px-4 py-3.5 text-left transition sm:px-5 ${
                isCurrent
                  ? "bg-[#E04F26]/[0.08] ring-1 ring-inset ring-[#E04F26]/35"
                  : "hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-[11px] font-bold ${
                    isAlex
                      ? "text-sky-600 dark:text-sky-400"
                      : "text-[#E04F26]"
                  }`}
                >
                  {turn.speaker} {isAlex ? "(Questioner)" : "(Explainer)"}
                </span>
                {turn.citationRef && (
                  <span className="font-mono text-[10px] opacity-60">{turn.citationRef}</span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed opacity-90">{turn.text}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
