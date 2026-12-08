import { useEffect, useRef, useImperativeHandle, forwardRef, useState } from 'react';
import { generateCaptchaText } from '../utils/captchaUtils';

// difficulty: 'easy' | 'medium' | 'hard'
const CaptchaImage = forwardRef(({ difficulty = 'medium', onGenerate }, ref) => {
  const canvasRef = useRef(null);
  const [captchaText, setCaptchaText] = useState('');

  const config = {
    easy:   { blur: 0,   scratches: 3,  noise: 30,  warp: 2 },
    medium: { blur: 1.2, scratches: 10, noise: 120, warp: 8 },
    hard:   { blur: 2,   scratches: 16, noise: 200, warp: 14 },
  }[difficulty] ?? { blur: 1.2, scratches: 10, noise: 120, warp: 8 };

  const draw = () => {
    const text = generateCaptchaText();
    setCaptchaText(text);
    onGenerate?.(text);

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#e8e8e8');
    bg.addColorStop(1, '#d0d0d0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Noise dots
    for (let i = 0; i < config.noise; i++) {
      ctx.fillStyle = `rgba(${rand(0,180)},${rand(0,180)},${rand(0,180)},${Math.random() * 0.6 + 0.2})`;
      ctx.beginPath();
      ctx.arc(rand(0, W), rand(0, H), rand(1, 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // Scratch lines
    for (let i = 0; i < config.scratches; i++) {
      ctx.strokeStyle = `rgba(${rand(80,160)},${rand(80,160)},${rand(80,160)},${Math.random() * 0.5 + 0.3})`;
      ctx.lineWidth = Math.random() * 1.5 + 0.5;
      ctx.beginPath();
      ctx.moveTo(rand(0, W), rand(0, H));
      ctx.bezierCurveTo(rand(0, W), rand(0, H), rand(0, W), rand(0, H), rand(0, W), rand(0, H));
      ctx.stroke();
    }

    // Apply blur via filter
    if (config.blur > 0) ctx.filter = `blur(${config.blur}px)`;

    // Draw each character with warp
    const charW = W / (text.length + 1);
    text.split('').forEach((char, i) => {
      ctx.save();
      const x = charW * (i + 0.8) + charW / 2;
      const y = H / 2 + rand(-config.warp, config.warp);
      ctx.translate(x, y);
      ctx.rotate((Math.random() - 0.5) * 0.5);
      ctx.scale(1 + (Math.random() - 0.5) * 0.3, 1 + (Math.random() - 0.5) * 0.3);
      ctx.font = `bold ${rand(22, 30)}px 'Courier New', monospace`;
      ctx.fillStyle = `hsl(${rand(0, 360)}, 60%, 30%)`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(char, 0, 0);
      ctx.restore();
    });

    ctx.filter = 'none';
  };

  useImperativeHandle(ref, () => ({ refresh: draw, getValue: () => captchaText }));

  useEffect(() => { draw(); }, [difficulty]);

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
      <canvas
        ref={canvasRef}
        width={200}
        height={60}
        style={{ borderRadius: 6, border: '1px solid #ccc', cursor: 'pointer', display: 'block' }}
        title="Click to refresh"
        onClick={draw}
      />
      <span style={{ fontSize: 11, color: '#888' }}>Click image to refresh</span>
    </div>
  );
});

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export default CaptchaImage;
