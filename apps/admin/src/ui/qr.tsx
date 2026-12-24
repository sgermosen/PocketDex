/** Draws a QR code right here in the browser. The secret inside never leaves this page. */
import encodeQR from 'qr';

/** Modules as one path: a 1x1 square for every dark module, joined to rows. */
export function qrPath(rows: readonly (readonly boolean[])[]): string {
  return rows
    .flatMap((row, y) => {
      const runs: string[] = [];
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        const start = x;
        while (row[x + 1]) x++;
        runs.push(`M${start} ${y}h${x - start + 1}v1h${start - x - 1}z`);
      }
      return runs;
    })
    .join('');
}

export const qrRows = (text: string): boolean[][] => encodeQR(text, 'raw', { ecc: 'medium', border: 2 });

/** Always dark on white, also at night: some cameras cannot read inverted codes. */
export function QrCode({ text, label, size = 196 }: { text: string; label: string; size?: number }) {
  const rows = qrRows(text);
  return (
    <svg
      className="qr"
      width={size}
      height={size}
      viewBox={`0 0 ${rows.length} ${rows.length}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={rows.length} height={rows.length} fill="#ffffff" />
      <path d={qrPath(rows)} fill="#10181f" />
    </svg>
  );
}
