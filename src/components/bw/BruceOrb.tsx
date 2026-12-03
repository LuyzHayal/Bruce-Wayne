import { useEffect, useRef } from "react";

type OrbMode = "idle" | "listening" | "live" | "thinking" | "speaking";

interface BruceOrbProps {
  mode: OrbMode;
  compact: boolean;
  micSupported: boolean;
  onTap: () => void;
}

function makeOrbPoints(): Array<[number, number, number, number, number]> {
  const arr: Array<[number, number, number, number, number]> = [];
  const count = 2400;
  for (let i = 0; i < count; i++) {
    const y = 1 - 2 * Math.random();
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = Math.random() * Math.PI * 2;
    arr.push([r * Math.cos(th), y, r * Math.sin(th), 0.955 + Math.random() * 0.075, Math.random() * 6.283]);
  }
  return arr;
}

export function BruceOrb({ mode, compact, micSupported, onTap }: BruceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modeRef = useRef<OrbMode>(mode);
  modeRef.current = mode;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;

    const points = makeOrbPoints();
    let amp = 0;
    let rot = 0;
    let last = performance.now();
    let raf = 0;

    const draw = (ts: number) => {
      const W = cv.width;
      const c = W / 2;
      const R = W * 0.292;
      const m = modeRef.current;
      const t = ts / 1000;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

      let tgt = { idle: 0.1, listening: 0.3, live: 0.42, thinking: 0.26, speaking: 0.8 }[m];
      if (m === "speaking") {
        tgt = 0.35 + 0.5 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1));
      } else if (m === "listening" || m === "live") {
        tgt += 0.14 * Math.abs(Math.sin(t * 5));
      }
      if (reduce) tgt *= 0.4;
      amp += (tgt - amp) * 0.12;

      const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
      last = ts;
      rot += dt * (reduce ? 0.08 : m === "thinking" ? 1.1 : 0.25 + amp * 0.35);

      const beat = reduce ? 0 : Math.sin(t * 2.1);
      const pulse = 1 + beat * 0.035 + amp * 0.09;

      g.clearRect(0, 0, W, W);
      const hg = g.createRadialGradient(c, c, 0, c, c, c);
      hg.addColorStop(0, `rgba(255,255,255,${0.07 + amp * 0.08})`);
      hg.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = hg;
      g.fillRect(0, 0, W, W);

      // Outer orbit
      g.lineWidth = Math.max(1, W / 420);
      g.strokeStyle = `rgba(255,255,255,${0.1 + amp * 0.14})`;
      g.beginPath();
      g.ellipse(c, c, R * 1.67 * (1 + amp * 0.02), R * 1.18 * (1 + amp * 0.02), 0.21 + Math.sin(t * 0.4) * 0.04, 0, Math.PI * 2);
      g.stroke();

      // Core glow
      const cr = R * 0.69 * (1 + beat * 0.06 + amp * 0.12);
      g.fillStyle = `rgba(255,255,255,${0.075 + beat * 0.015 + amp * 0.09})`;
      g.beginPath();
      g.arc(c, c, cr, 0, Math.PI * 2);
      g.fill();

      // 3D Point cloud
      const cy = Math.cos(rot);
      const sy = Math.sin(rot);
      const cx = Math.cos(0.38);
      const sx = Math.sin(0.38);
      const layers: [number[], number[], number[]] = [[], [], []];
      const dot = Math.max(1, W / 300);

      for (let i = 0; i < points.length; i++) {
        const q = points[i]!;
        const rr = q[3] * pulse * (1 + (reduce ? 0 : Math.sin(q[4] + t * (2 + amp * 5)) * amp * 0.07));
        const x = q[0] * cy + q[2] * sy;
        const z = q[2] * cy - q[0] * sy;
        const y = q[1] * cx - z * sx;
        const z2 = q[1] * sx + z * cx;
        const k = 3.2 / (3.2 - z2 * 0.35);
        const bucket = z2 < -0.35 ? layers[0] : z2 < 0.35 ? layers[1] : layers[2];
        bucket.push(c + x * R * rr * k, c + y * R * rr * k, dot * (0.75 + (z2 + 1) * 0.35));
      }

      const alphas = [0.35, 0.65, 0.95] as const;
      for (let l = 0; l < 3; l++) {
        g.fillStyle = `rgba(255,255,255,${alphas[l]})`;
        const arr = layers[l]!;
        for (let i = 0; i < arr.length; i += 3) {
          const d = arr[i + 2]!;
          g.fillRect(arr[i]! - d / 2, arr[i + 1]! - d / 2, d, d);
        }
      }

      // Tilted ring
      const tilt = -0.3 + Math.sin(t * 0.55) * 0.03;
      const flat = R * (0.075 + Math.sin(t * 0.8) * 0.02);
      [1.39, 1.35].forEach((f, j) => {
        g.strokeStyle = `rgba(255,255,255,${j ? 0.2 + amp * 0.2 : 0.38 + amp * 0.3})`;
        g.beginPath();
        g.ellipse(c, c, R * f * (1 + beat * 0.015), flat * (j ? 0.7 : 1), tilt, 0, Math.PI * 2);
        g.stroke();
      });

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const label = {
    idle: micSupported ? "Toque na esfera para falar" : "Esfera do Bruce",
    listening: "Ouvindo… diga “Bruce” e o comando",
    live: "Ouvindo você",
    thinking: "Pensando…",
    speaking: "Falando · toque para interromper",
  }[mode];

  return (
    <div className="bw-gut flex flex-none flex-col items-center gap-0.5 pt-1.5 pb-0.5">
      <button
        type="button"
        onClick={onTap}
        className={`bw-orbbtn${compact ? " sm" : ""}`}
        aria-label="Esfera do Bruce: tocar para falar ou interromper"
      >
        <canvas ref={canvasRef} width={640} height={640} className="block h-full w-full" />
      </button>
      <div className="min-h-[1.3em] text-center text-[12.5px] text-bw-dim" role="status">
        {label}
      </div>
    </div>
  );
}