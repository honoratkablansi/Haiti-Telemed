import qrcode from "qrcode-generator";

/**
 * A QR code drawn as SVG cells: always dark on light, whatever the light / night mode, since many
 * phone scanners can't read an inverted code. Built from the library's grid rather than its HTML
 * string, so nothing is injected into the page.
 */
export default function QrCode({ value, label }: { value: string; label: string }) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 4;
  const size = count + margin * 2;
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) path += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  return (
    <svg
      className="qr"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} className="qr__background" />
      <path d={path} className="qr__cells" />
    </svg>
  );
}
