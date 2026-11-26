import QrCode from "../../components/QrCode";
import CopyButton from "./CopyButton";

/** A QR code on a white tile (dark cells on white, in both themes), with its text and copy. */
export default function QrTile({
  value,
  label,
  caption,
  showText = true,
  testId,
  textTestId,
}: {
  value: string;
  label: string;
  caption?: string;
  showText?: boolean;
  testId?: string;
  /** A test ID on the text itself. */
  textTestId?: string;
}) {
  return (
    <div className="qr-tile" data-testid={testId}>
      <QrCode value={value} label={label} />
      <div className="qr-tile__side">
        {caption && <p className="hint">{caption}</p>}
        {showText && (
          <div className="qr-tile__text">
            <code className="mono" data-testid={textTestId}>
              {value}
            </code>
            <CopyButton text={value} />
          </div>
        )}
      </div>
    </div>
  );
}
