import { ImageResponse } from "next/og";

export const alt = "Atilla Güngör — Software Developer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Road sign on a sunrise backdrop, matching the opening scene of the site. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(#5aa3cf, #ffd9b0 72%, #8fb863 72%)",
        }}
      >
        <div style={{ display: "flex", padding: 12, borderRadius: 44, background: "#00633a" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 980,
              padding: "56px 64px",
              border: "8px solid white",
              borderRadius: 34,
              color: "white",
            }}
          >
            <div style={{ display: "flex", fontSize: 44 }}>Software Developer</div>
            <div style={{ display: "flex", marginTop: 8, fontSize: 124, letterSpacing: -4, lineHeight: 1.1 }}>
              Atilla Güngör
            </div>
            <div style={{ display: "flex", marginTop: 36, paddingTop: 32, borderTop: "6px solid white", fontSize: 38 }}>
              C#, SQL, Unity, TypeScript, DevOps
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
