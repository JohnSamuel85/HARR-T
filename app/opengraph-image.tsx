import { ImageResponse } from "next/og";

export const alt = "Prepit - Washed, Peeled & Chopped Fresh for Your Kadhai";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0D4F3C",
          color: "#FFFFFF",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                backgroundColor: "#D9F99D",
                color: "#0D4F3C",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                fontWeight: 800,
              }}
            >
              P
            </div>
            <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              Prepit
            </span>
          </div>

          <div
            style={{
              backgroundColor: "#13664E",
              border: "2px solid #1E7E62",
              color: "#D9F99D",
              padding: "10px 22px",
              borderRadius: "999px",
              fontSize: "20px",
              fontWeight: 700,
            }}
          >
            45-Minute Express Kitchen Prep
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "920px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
            }}
          >
            Washed, Peeled &amp; Chopped Fresh for Your Kadhai.
          </div>
          <div style={{ fontSize: "26px", color: "#D1FAE5", lineHeight: 1.4 }}>
            3-stage RO water rinse • Custom cuts sliced only after you order • Net weight measured after peeling
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {["Fine Chop", "Curry Cubes", "Stir-Fry Slices", "Peeled Aromatics"].map(
            (pill) => (
              <div
                key={pill}
                style={{
                  backgroundColor: "#D9F99D",
                  color: "#0D4F3C",
                  padding: "10px 20px",
                  borderRadius: "14px",
                  fontSize: "20px",
                  fontWeight: 800,
                }}
              >
                {pill}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}