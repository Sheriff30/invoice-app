import { type FC, type PointerEvent, useEffect, useRef } from 'react';

const WIDTH = 400;
const HEIGHT = 160;
const MOST_POINTS = 900;

type SignaturePadProps = { label: string; path: string; onChange: (path: string) => void };

/** A sheet to sign on with a finger or a mouse. Kept as lines on a sheet 400 by 160, whatever the screen's size. */
export const SignaturePad: FC<SignaturePadProps> = ({ label, path, onChange }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isDown = useRef(false);
  const drawn = useRef('');

  useEffect(() => {
    // Wiped from outside.
    if (path || !drawn.current) return;
    drawn.current = '';
    canvas.current?.getContext('2d')?.clearRect(0, 0, WIDTH * 2, HEIGHT * 2);
  }, [path]);

  const placeOf = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const within = (value: number, most: number) => Math.max(0, Math.min(most, Math.round(value * 10) / 10));
    return [
      within(((event.clientX - box.left) / box.width) * WIDTH, WIDTH),
      within(((event.clientY - box.top) / box.height) * HEIGHT, HEIGHT),
    ] as const;
  };
  const handleDown = (event: PointerEvent) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    isDown.current = true;
    const [x, y] = placeOf(event);
    drawn.current += `${drawn.current ? ' ' : ''}M${x} ${y}`;
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = getComputedStyle(event.currentTarget).color;
    context.beginPath();
    context.moveTo(x * 2, y * 2);
  };
  const handleMove = (event: PointerEvent) => {
    if (!isDown.current || drawn.current.split(' ').length > MOST_POINTS) return;
    const [x, y] = placeOf(event);
    drawn.current += ` L${x} ${y}`;
    const context = canvas.current?.getContext('2d');
    context?.lineTo(x * 2, y * 2);
    context?.stroke();
  };
  const handleUp = () => {
    if (!isDown.current) return;
    isDown.current = false;
    onChange(drawn.current);
  };

  return (
    <canvas
      ref={canvas}
      width={WIDTH * 2}
      height={HEIGHT * 2}
      role="img"
      aria-label={label}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      className="border-border bg-quiet text-fg aspect-5/2 w-full cursor-crosshair touch-none rounded-lg border"
    />
  );
};
