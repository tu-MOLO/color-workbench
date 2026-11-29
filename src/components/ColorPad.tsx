import { useEffect, useMemo, useRef, useState } from 'react';
import { hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from '../lib/color';

interface ColorPadProps {
  value: string;
  onChange: (hex: string, commit: boolean) => void;
}

export default function ColorPad({ value, onChange }: ColorPadProps) {
  const valueHsl = useMemo(() => rgbToHsl(hexToRgb(value) ?? { r: 255, g: 107, b: 53 }), [value]);
  const [hue, setHue] = useState(() => valueHsl.h);
  const hueRef = useRef(hue);
  hueRef.current = hue;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    setHue(valueHsl.h);
  }, [valueHsl.h]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 180;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      const lightness = Math.max(1, Math.min(99, 100 - (y / (size - 1)) * 100));
      for (let x = 0; x < size; x++) {
        const saturation = (x / (size - 1)) * 100;
        const rgb = hslToRgb({ h: hue, s: saturation, l: lightness });
        const index = (y * size + x) * 4;
        image.data[index] = rgb.r;
        image.data[index + 1] = rgb.g;
        image.data[index + 2] = rgb.b;
        image.data[index + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, [hue]);

  const pick = (clientX: number, clientY: number, commit: boolean) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const saturation = Math.round(x * 100);
    const lightness = Math.max(1, Math.min(99, Math.round((1 - y) * 100)));
    const hex = rgbToHex(
      hslToRgb({ h: hueRef.current, s: saturation, l: lightness })
    );
    onChange(hex, commit);
  };

  return (
    <div>
      <div
        ref={padRef}
        className="color-pad"
        onPointerDown={(event) => {
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          pick(event.clientX, event.clientY, false);
        }}
        onPointerMove={(event) => {
          if (dragging.current) pick(event.clientX, event.clientY, false);
        }}
        onPointerUp={(event) => {
          if (dragging.current) {
            pick(event.clientX, event.clientY, true);
            dragging.current = false;
          }
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        role="application"
        aria-label="色盘取色"
      >
        <canvas ref={canvasRef} />
        <span
          className="color-pad-marker"
          style={{
            left: `${Math.min(100, Math.max(0, valueHsl.s))}%`,
            top: `${Math.min(100, Math.max(0, 100 - valueHsl.l))}%`,
            background: value
          }}
        />
      </div>

      <div
        className="hue-strip"
        style={{ background: 'linear-gradient(90deg, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)' }}
      >
        <span
          className="hue-thumb"
          style={{ left: `${(hue / 360) * 100}%`, background: `hsl(${hue}, 100%, 50%)` }}
        />
        <input
          type="range"
          min={0}
          max={359}
          value={Math.round(hue)}
          aria-label="色相"
          onChange={(event) => {
            const next = Number(event.target.value);
            setHue(next);
            onChange(
              rgbToHex(hslToRgb({ h: next, s: valueHsl.s, l: valueHsl.l })),
              true
            );
          }}
        />
      </div>

      <div className="flex between mt-8">
        <span className="tiny faint">
          色相 {Math.round(hue)}° · 饱和度 {Math.round(valueHsl.s)}% · 明度 {Math.round(valueHsl.l)}%
        </span>
        <span className="mono tiny">{value}</span>
      </div>
      <p className="tiny faint mt-8">
        方盘横向为饱和度、纵向为明度，可在整块区域拖动取色；松手后按新主色重建方案角色与候选。
      </p>
    </div>
  );
}