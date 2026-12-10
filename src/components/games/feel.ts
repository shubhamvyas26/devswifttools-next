/**
 * Game feel: screen shake, hit-stop, particles, a trail, floating score text and a full-screen flash.
 * One per game. A game calls the triggers when something happens and wraps its drawing in begin/end.
 * Reduced motion keeps the information (text, a softer flash) and drops the movement.
 */
type Bit = { x: number; y: number; vx: number; vy: number; s: number; rot: number; vr: number; life: number; color: string };
type Pop = { x: number; y: number; text: string; color: string; life: number };

export function makeFeel() {
  const still = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  return {
    shake: 0,
    /** seconds the game should skip its simulation, so a hit reads as a jolt */
    hitstop: 0,
    flash: 0,
    flashColor: "#fff",
    bits: [] as Bit[],
    pops: [] as Pop[],
    trail: [] as { x: number; y: number; life: number }[],

    kick(mag: number) { if (!still) this.shake = Math.min(this.shake + mag, 18); },
    stop(sec: number) { if (!still) this.hitstop = Math.max(this.hitstop, sec); },
    blink(color: string, a = 0.5) { this.flash = still ? a / 3 : a; this.flashColor = color; },
    burst(x: number, y: number, color: string, n: number, speed = 240) {
      if (still) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random());
        this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, s: 2 + Math.random() * 4, rot: Math.random() * 3, vr: (Math.random() - 0.5) * 14, life: 0.45 + Math.random() * 0.45, color });
      }
    },
    /** "+10" rising from where it was earned */
    pop(x: number, y: number, text: string, color: string) { this.pops.push({ x, y, text, color, life: 1 }); },
    mark(x: number, y: number) { this.trail.push({ x, y, life: 1 }); if (this.trail.length > 14) this.trail.shift(); },

    update(dt: number) {
      this.shake *= Math.pow(0.0015, dt);
      if (this.shake < 0.2) this.shake = 0;
      this.flash = Math.max(0, this.flash - dt * 3);
      for (let i = this.bits.length - 1; i >= 0; i--) {
        const b = this.bits[i];
        b.vy += 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; b.life -= dt;
        if (b.life <= 0) this.bits.splice(i, 1);
      }
      for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i]; p.life -= dt * 1.4; if (!still) p.y -= 42 * dt; if (p.life <= 0) this.pops.splice(i, 1); }
      for (let i = this.trail.length - 1; i >= 0; i--) { this.trail[i].life -= dt * 3.2; if (this.trail[i].life <= 0) this.trail.splice(i, 1); }
    },

    reset() { this.shake = this.hitstop = this.flash = 0; this.bits.length = this.pops.length = this.trail.length = 0; },

    /** Before drawing: applies the shake. */
    begin(ctx: CanvasRenderingContext2D) {
      ctx.save();
      if (this.shake) ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    },
    drawTrail(ctx: CanvasRenderingContext2D, color: string, r: number) {
      ctx.fillStyle = color;
      for (const t of this.trail) { ctx.globalAlpha = t.life * 0.3; ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.5, r * t.life), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    },
    /** After drawing: particles, floating text and the flash, then undoes the shake. */
    end(ctx: CanvasRenderingContext2D, w: number, h: number) {
      for (const b of this.bits) {
        ctx.save(); ctx.globalAlpha = Math.min(1, b.life / 0.3); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = b.color; ctx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s); ctx.restore();
      }
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "800 18px Manrope, system-ui, sans-serif";
      for (const p of this.pops) { ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y); }
      ctx.globalAlpha = 1;
      if (this.flash > 0) { ctx.globalAlpha = this.flash * 0.55; ctx.fillStyle = this.flashColor; ctx.fillRect(-20, -20, w + 40, h + 40); ctx.globalAlpha = 1; }
      ctx.restore();
    },
  };
}

/** A big banner across the screen ("LEVEL 2"), drawn by the game while t counts down from 1 to 0. */
export function banner(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, title: string, sub: string, ink: string, acc: string) {
  if (t <= 0) return;
  const a = Math.min(1, t * 4, (1 - t) * 8 + 0.2);
  ctx.save();
  ctx.globalAlpha = a * 0.85; ctx.fillStyle = "#000"; ctx.fillRect(0, h / 2 - 54, w, 108);
  ctx.globalAlpha = a; ctx.fillStyle = acc; ctx.fillRect(0, h / 2 - 54, w, 2); ctx.fillRect(0, h / 2 + 52, w, 2);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = ink; ctx.font = "800 44px Manrope, system-ui, sans-serif"; ctx.fillText(title, w / 2, h / 2 - 10);
  ctx.fillStyle = acc; ctx.font = "600 14px 'JetBrains Mono', ui-monospace, monospace"; ctx.fillText(sub.toUpperCase(), w / 2, h / 2 + 28);
  ctx.restore();
}
