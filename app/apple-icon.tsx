import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// The app/icon.svg mark, full-bleed: iOS rounds the corners itself and
// would show transparent corners as black.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: "#ead0c9" }}>
        <svg width="124" height="124" viewBox="-24 -24 48 48">
          {[0, 60, 120].map((angle) => (
            <rect key={angle} x="-5" y="-22" width="10" height="44" rx="2" fill="#c8203a" transform={`rotate(${angle})`} />
          ))}
        </svg>
      </div>
    ),
    size,
  );
}
