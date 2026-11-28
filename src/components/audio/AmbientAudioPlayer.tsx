"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Music, Pause, Play, Volume2 } from "lucide-react";

type TrackId = "morning_breeze" | "gentle_rain" | "calm_focus";

const TRACKS: ReadonlyArray<{
  id: TrackId;
  label: string;
  subtitle: string;
}> = [
  {
    id: "morning_breeze",
    label: "Morning Breeze",
    subtitle: "Soft pink wind + warm pad",
  },
  {
    id: "gentle_rain",
    label: "Gentle Rain",
    subtitle: "Warm raindrop brown noise",
  },
  {
    id: "calm_focus",
    label: "Calm Focus",
    subtitle: "Minimal ambient chord drone",
  },
];

const AUDIO_PREF_KEY = "vayudost-ambient-audio";

interface AudioNodesHandle {
  stop: () => void;
}

function createNoiseBuffer(
  ctx: AudioContext,
  mode: "pink" | "brown",
  seconds = 4
): AudioBuffer {
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (mode === "brown") {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.8;
    }
    return buffer;
  }

  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
    b6 = white * 0.115926;
  }
  return buffer;
}

function startSoundscape(
  ctx: AudioContext,
  track: TrackId,
  destination: GainNode
): AudioNodesHandle {
  const stopCallbacks: Array<() => void> = [];
  const subGain = ctx.createGain();
  subGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  subGain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.32);
  subGain.connect(destination);

  if (track === "morning_breeze") {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, "pink", 4);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(480, ctx.currentTime);

    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(150, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(subGain);

    const padOscs = [261.63, 392.0].map((freq) => {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      oscGain.gain.setValueAtTime(0.025, ctx.currentTime);
      osc.connect(oscGain);
      oscGain.connect(subGain);
      osc.start();
      return osc;
    });

    src.start();
    lfo.start();
    stopCallbacks.push(() => {
      try {
        src.stop();
        lfo.stop();
        padOscs.forEach((o) => o.stop());
      } catch {
        // already stopped
      }
      subGain.disconnect();
    });
  } else if (track === "gentle_rain") {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, "brown", 4);
    src.loop = true;

    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.setValueAtTime(920, ctx.currentTime);

    const air = ctx.createBufferSource();
    air.buffer = createNoiseBuffer(ctx, "pink", 3);
    air.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.setValueAtTime(1450, ctx.currentTime);
    band.Q.setValueAtTime(1.2, ctx.currentTime);
    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.24, ctx.currentTime);

    src.connect(low);
    low.connect(subGain);
    air.connect(band);
    band.connect(airGain);
    airGain.connect(subGain);

    src.start();
    air.start();
    stopCallbacks.push(() => {
      try {
        src.stop();
        air.stop();
      } catch {
        // already stopped
      }
      subGain.disconnect();
    });
  } else {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(640, ctx.currentTime);
    filter.connect(subGain);

    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(0.06, ctx.currentTime);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(140, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    const notes = [
      { freq: 146.83, type: "sine" as OscillatorType, level: 0.08 },
      { freq: 220.0, type: "sine" as OscillatorType, level: 0.055 },
      { freq: 293.66, type: "triangle" as OscillatorType, level: 0.025 },
      { freq: 369.99, type: "sine" as OscillatorType, level: 0.02 },
    ];
    const oscs = notes.map((n) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq, ctx.currentTime);
      g.gain.setValueAtTime(n.level, ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    stopCallbacks.push(() => {
      try {
        lfo.stop();
        oscs.forEach((o) => o.stop());
      } catch {
        // already stopped
      }
      subGain.disconnect();
    });
  }

  let stopped = false;
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      try {
        subGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05);
      } catch {
        // context already closing
      }
      window.setTimeout(() => {
        stopCallbacks.forEach((fn) => fn());
      }, 220);
    },
  };
}

export function AmbientAudioPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [track, setTrack] = useState<TrackId>("morning_breeze");
  const [volume, setVolume] = useState(0.45);
  const [popoverOpen, setPopoverOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const activeNodesRef = useRef<AudioNodesHandle | null>(null);
  const opSeqRef = useRef(0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(AUDIO_PREF_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          track?: TrackId;
          volume?: number;
        };
        if (parsed.track && TRACKS.some((t) => t.id === parsed.track)) {
          setTrack(parsed.track);
        }
        if (
          typeof parsed.volume === "number" &&
          parsed.volume >= 0 &&
          parsed.volume <= 1
        ) {
          setVolume(parsed.volume);
        }
      }
    } catch {
      // ignore invalid storage
    }

    return () => {
      opSeqRef.current += 1;
      activeNodesRef.current?.stop();
      activeNodesRef.current = null;
      if (ctxRef.current && ctxRef.current.state !== "closed") {
        void ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!popoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopoverOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [popoverOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        AUDIO_PREF_KEY,
        JSON.stringify({ track, volume })
      );
    } catch {
      // ignore storage quota failure
    }
  }, [track, volume]);

  useEffect(() => {
    if (ctxRef.current && masterGainRef.current && isPlaying) {
      masterGainRef.current.gain.setTargetAtTime(
        volume,
        ctxRef.current.currentTime,
        0.05
      );
    }
  }, [volume, isPlaying]);

  const ensureContext = async (): Promise<{
    ctx: AudioContext;
    gain: GainNode;
  } | null> => {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctxRef.current || ctxRef.current.state === "closed") {
      const ctx = new AudioCtx();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.connect(ctx.destination);
      ctxRef.current = ctx;
      masterGainRef.current = gain;
    }

    if (ctxRef.current.state === "suspended") {
      await ctxRef.current.resume();
    }

    return { ctx: ctxRef.current, gain: masterGainRef.current! };
  };

  const togglePlay = async () => {
    const op = ++opSeqRef.current;
    if (isPlaying) {
      if (ctxRef.current && masterGainRef.current) {
        masterGainRef.current.gain.setTargetAtTime(
          0.0001,
          ctxRef.current.currentTime,
          0.06
        );
      }
      activeNodesRef.current?.stop();
      activeNodesRef.current = null;
      setIsPlaying(false);
      return;
    }

    const ready = await ensureContext();
    if (!ready || op !== opSeqRef.current) return;

    activeNodesRef.current?.stop();
    ready.gain.gain.setTargetAtTime(volume, ready.ctx.currentTime, 0.08);
    activeNodesRef.current = startSoundscape(ready.ctx, track, ready.gain);
    setIsPlaying(true);
  };

  const handleSelectTrack = async (nextTrack: TrackId) => {
    setTrack(nextTrack);
    if (!isPlaying) return;

    const op = ++opSeqRef.current;
    activeNodesRef.current?.stop();
    activeNodesRef.current = null;

    const ready = await ensureContext();
    if (!ready || op !== opSeqRef.current) return;
    activeNodesRef.current = startSoundscape(ready.ctx, nextTrack, ready.gain);
  };

  const currentTrackMeta = TRACKS.find((t) => t.id === track) ?? TRACKS[0]!;

  return (
    <div ref={containerRef} className="relative">
      <div className="inline-flex items-center rounded-full border border-[var(--vayu-border)] bg-[var(--vayu-surface)] p-0.5 shadow-2xs">
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={isPlaying ? "Pause ambient sound" : "Play ambient sound"}
          title={isPlaying ? "Pause ambient sound" : "Play calming soundscape"}
          className={`flex h-7 w-7 items-center justify-center rounded-full transition active:scale-[0.95] ${
            isPlaying
              ? "bg-[#287A55] text-white"
              : "text-[var(--vayu-text-secondary)] hover:bg-[var(--vayu-mint)] hover:text-[#287A55]"
          }`}
        >
          {isPlaying ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setPopoverOpen((v) => !v)}
          aria-expanded={popoverOpen}
          aria-label="Ambient audio settings"
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-medium text-[var(--vayu-text)] transition hover:text-[#287A55] active:scale-[0.98]"
        >
          <Music className="h-3.5 w-3.5 text-[#287A55] dark:text-[#6EE7B7]" />
          <span className="hidden lg:inline">{currentTrackMeta.label}</span>
          <ChevronDown className="h-3 w-3 text-[var(--vayu-text-secondary)]" />
        </button>
      </div>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Ambient soundscape controls"
          className="vayu-card absolute right-0 z-40 mt-2 w-64 p-4 shadow-2xl"
        >
          <div className="text-xs font-semibold text-[var(--vayu-text)]">
            Ambient Soundscape
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--vayu-text-secondary)]">
            Calming synthetic background audio
          </p>

          <div className="mt-3 space-y-1.5">
            {TRACKS.map((t) => {
              const active = t.id === track;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void handleSelectTrack(t.id)}
                  className={`flex w-full flex-col rounded-xl px-3 py-2 text-left transition active:scale-[0.98] ${
                    active
                      ? "bg-[var(--vayu-mint)] text-[#1E6042] dark:text-[#6EE7B7]"
                      : "text-[var(--vayu-text)] hover:bg-[var(--vayu-surface-muted)]"
                  }`}
                >
                  <span className="text-xs font-semibold">{t.label}</span>
                  <span className="text-[10px] text-[var(--vayu-text-secondary)]">
                    {t.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-[var(--vayu-border)] pt-3">
            <label
              htmlFor="ambient-volume"
              className="flex items-center justify-between text-[11px] font-medium text-[var(--vayu-text-secondary)]"
            >
              <span className="inline-flex items-center gap-1">
                <Volume2 className="h-3.5 w-3.5" />
                Volume
              </span>
              <span>{Math.round(volume * 100)}%</span>
            </label>
            <input
              id="ambient-volume"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="mt-1.5 w-full accent-[#287A55]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
