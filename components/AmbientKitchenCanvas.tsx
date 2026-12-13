"use client";

import { useEffect, useRef } from "react";

interface Mote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  hue: string;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export default function AmbientKitchenCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const motes: Mote[] = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 3.5,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.25,
      alpha: 0.15 + Math.random() * 0.3,
      hue: i % 3 === 0 ? "217, 119, 6" : "6, 95, 70", // Warm amber & deep emerald
    }));

    const ripples: Ripple[] = [];

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const addRipple = (x: number, y: number) => {
      if (ripples.length > 8) ripples.shift();
      ripples.push({ x, y, radius: 4, alpha: 0.22 });
    };

    const onPointerDown = (e: PointerEvent) => addRipple(e.clientX, e.clientY);

    window.addEventListener("resize", handleResize);
    window.addEventListener("pointerdown", onPointerDown);

    let animId: number;
    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Continuous floating botanical light motes
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) m.y = height + 10;
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${m.hue}, ${m.alpha})`;
        ctx.fill();
      }

      // Interactive water-mist ripples on touch/click
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.radius += 2.2;
        rp.alpha *= 0.94;

        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(6, 78, 59, ${rp.alpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        if (rp.alpha < 0.01) ripples.splice(i, 1);
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 opacity-80"
      aria-hidden="true"
    />
  );
}