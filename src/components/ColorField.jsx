import React, { useEffect, useId, useRef, useState } from "react";
import Button from "./Button.jsx";

function fromHex(hex, fallbackHue = 0) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  let h = fallbackHue;
  if (delta) h = ((max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60 + 360) % 360;
  return { h, s: max ? delta / max : 0, v: max };
}
function toHex({ h, s, v }) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${f(5)}${f(3)}${f(1)}`;
}
function HslValue({ label, value, max, unit, gradient, onChange }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const next = Number(draft);
    if (!draft.trim() || !Number.isFinite(next)) { setDraft(String(value)); return; }
    const bounded = Math.max(0, Math.min(max, next));
    setDraft(String(bounded));
    onChange(bounded);
  };
  return <div className="color-channel-row">
    <span className="color-channel-label">{label}</span>
    <input className="color-channel-slider" type="range" min="0" max={max} step="1"
      aria-label={`${label} slider`} value={value} style={{ backgroundImage: gradient }}
      onChange={(e) => onChange(+e.target.value)} />
    <div className="color-channel-value">
    <input type="number" min="0" max={max} step="1" aria-label={label}
      value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === "Escape") { e.stopPropagation(); setDraft(String(value)); }
      }} />
      <span aria-hidden="true">{unit}</span>
    </div>
  </div>;
}
export default function ColorField({ label, value, onChange }) {
  const id = useId(), popover = useRef(null), trigger = useRef(null);
  const [draft, setDraft] = useState(value), [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => fromHex(value));
  const emitted = useRef(null);
  useEffect(() => {
    setDraft(value);
    if (value !== emitted.current) setHsv((old) => fromHex(value, old.h));
  }, [value]);
  const update = (next) => {
    setHsv(next);
    const hex = toHex(next);
    emitted.current = hex;
    setDraft(hex);
    onChange(hex);
  };
  const commit = () => {
    let hex = draft.trim().replace(/^#/, "");
    if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) { setDraft(value); return; }
    if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
    hex = `#${hex.toLowerCase()}`;
    setDraft(hex);
    setHsv((old) => fromHex(hex, old.h));
    if (hex !== value.toLowerCase()) onChange(hex);
  };
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const box = trigger.current.getBoundingClientRect(), panel = popover.current;
      const gap = parseFloat(getComputedStyle(panel).getPropertyValue("--space-2")) || 8;
      panel.style.left = `${Math.max(gap, Math.min(box.right - panel.offsetWidth, window.innerWidth - panel.offsetWidth - gap))}px`;
      const below = box.bottom + gap;
      panel.style.top = `${Math.max(gap, below + panel.offsetHeight <= window.innerHeight - gap ? below : box.top - panel.offsetHeight - gap)}px`;
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open]);
  const pick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    update({ ...hsv, s: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), v: 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) });
  };
  const lightness = hsv.v * (1 - hsv.s / 2);
  const saturation = lightness === 0 || lightness === 1 ? 0 : (hsv.v - lightness) / Math.min(lightness, 1 - lightness);
  const updateHsl = (channel, next) => {
    const h = channel === "h" ? next : hsv.h;
    const s = channel === "s" ? next / 100 : saturation;
    const l = channel === "l" ? next / 100 : lightness;
    const v = l + s * Math.min(l, 1 - l);
    update({ h, s: v === 0 ? 0 : 2 * (1 - l / v), v });
  };
  const hexInput = (suffix) => <input className="color-code" type="text" aria-label={`${label} hex code${suffix}`} value={draft}
    spellCheck={false} autoComplete="off" onChange={(e) => setDraft(e.target.value)} onBlur={commit}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} />;
  return <div className="color-field">
    <span>{label}</span>
    <Button ref={trigger} className="color-swatch" aria-label={`${label} picker`} aria-haspopup="dialog" aria-expanded={open}
      popoverTarget={id} style={{ backgroundColor: value }} />
    {hexInput("")}
    <div ref={popover} id={id} popover="auto" role="dialog" aria-label={`${label} picker`} className="color-picker-dropdown"
      onToggle={(e) => setOpen(e.newState === "open")}>
      <div className="color-spectrum" style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
        onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e); }}>
        <span className="color-spectrum-marker" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: value }} />
      </div>
      <div className="color-picker-channels">
        <HslValue gradient="linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" label="Hue" unit="°" max={360} value={Math.round(hsv.h)} onChange={(next) => updateHsl("h", next)} />
        <HslValue gradient={`linear-gradient(to right, hsl(${hsv.h} 0% ${lightness * 100}%), hsl(${hsv.h} 100% ${lightness * 100}%))`} label="Saturation" unit="%" max={100} value={Math.round(saturation * 100)} onChange={(next) => updateHsl("s", next)} />
        <HslValue gradient={`linear-gradient(to right, #000, hsl(${hsv.h} ${saturation * 100}% 50%), #fff)`} label="Lightness" unit="%" max={100} value={Math.round(lightness * 100)} onChange={(next) => updateHsl("l", next)} />
      </div>
      <div className="color-field"><span>Hex</span>{hexInput(" in picker")}</div>
    </div>
  </div>;
}
