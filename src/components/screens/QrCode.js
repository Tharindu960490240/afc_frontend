import React, { useMemo } from "react";
import { qrMatrix } from "../../utils/qr";

// Draws a QR code as an SVG (dark squares on white, with the quiet border scanners need).
const QrCode = ({ text, size = 180, label = "QR code" }) => {
  const rows = useMemo(() => {
    try { return qrMatrix(text); } catch (e) { return null; }
  }, [text]);
  if (!rows) return null;
  const n = rows.length;
  const border = 4;
  let d = "";
  rows.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + border},${y + border}h1v1h-1z`; }));
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${n + border * 2} ${n + border * 2}`} shapeRendering="crispEdges" style={{ background: "#fff", borderRadius: 8, border: "1px solid var(--border-color)" }}>
      <path d={d} fill="#000" />
    </svg>
  );
};

export default QrCode;
