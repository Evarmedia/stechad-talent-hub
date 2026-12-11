import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

// Rendered locally from the value; the encoded secret never leaves the browser.
export default function QrCode({ value, label, size = 208 }: { value: string; label: string; size?: number }) {
  const { count, path } = useMemo(() => {
    const qr = qrcode(0, 'M'); qr.addData(value); qr.make();
    const modules = qr.getModuleCount(); let d = '';
    for (let row = 0; row < modules; row += 1) for (let col = 0; col < modules; col += 1) if (qr.isDark(row, col)) d += `M${col + 4} ${row + 4}h1v1h-1z`;
    return { count: modules + 8, path: d };
  }, [value]);
  return <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${count} ${count}`} shapeRendering="crispEdges" className="rounded-md border bg-white"><rect width={count} height={count} fill="#fff" /><path d={path} fill="#000" /></svg>;
}
