import { useState } from "react";
import qrcode from "qrcode-generator";

import { doctorPageUrl, runDoctorAction, servesDoctorPage, type DoctorAction, type VisitPhase } from "./lib/doctorPage";

// The label repeats in words what the light says, so nobody has to rely on colour alone.
const LABELS: Record<VisitPhase, { color: string; ar: string; en: string }> = {
  free: { color: "#1565C0", ar: "الطبيب متاح، يرجى انتظار رقمك", en: "Doctor available. Please wait for your number" },
  called: { color: "#1E7E34", ar: "تفضل بالدخول", en: "Please enter" },
  inside: { color: "#C62828", ar: "المريض مع الطبيب", en: "In consultation" },
  overtime: { color: "#B45309", ar: "تجاوز الوقت المحدد", en: "Over 10 minutes" },
};

const FONT = "'IBM Plex Sans Arabic', 'Inter', system-ui, sans-serif";

const ACTIONS: { action: DoctorAction; color: string; text: string; phases: VisitPhase[] }[] = [
  { action: "call", color: "#1E7E34", text: "Call next patient", phases: ["free", "called"] },
  { action: "enter", color: "#C62828", text: "Patient entered", phases: ["called"] },
  { action: "finish", color: "#1565C0", text: "Finish visit", phases: ["inside", "overtime"] },
];

function qrImage(url: string): string {
  const qr = qrcode(0, "M");
  qr.addData(url);
  qr.make();
  return qr.createDataURL(6, 12);
}

/**
 * Tapping the label shows how to open the doctor's page. In a plain browser nothing serves that page,
 * so the doctor's buttons appear here instead.
 */
export default function StatusLabel({ phase, p }: { phase: VisitPhase; p: (n: number) => number }) {
  const [url, setUrl] = useState<string | null>(null);
  const label = LABELS[phase];
  const close = () => setUrl(null);

  return (
    <>
      <div
        id="case-label"
        role="button"
        onClick={() => setUrl(doctorPageUrl())}
        style={{
          position: "fixed", top: p(52), left: "50%", transform: "translateX(-50%)", zIndex: 50,
          padding: `${p(14)}px ${p(48)}px`, borderRadius: p(28), background: label.color, color: "#FFF",
          textAlign: "center", whiteSpace: "nowrap", fontFamily: FONT, fontWeight: 600, lineHeight: 1.35,
          cursor: "pointer", userSelect: "none", WebkitUserSelect: "none",
        }}
      >
        <div dir="rtl" style={{ fontSize: p(44) }}>{label.ar}</div>
        <div dir="ltr" style={{ fontSize: p(30) }}>{label.en}</div>
      </div>

      {url !== null && (
        <div
          id="doctor-panel"
          dir="ltr"
          onClick={close}
          style={{
            position: "fixed", top: 0, right: 0, bottom: 0, left: 0, zIndex: 120, background: "rgba(0,0,0,0.55)",
            display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FONT,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#FFF", color: "#1A1A1A", borderRadius: 20, padding: "24px 32px", textAlign: "center",
              maxWidth: "88%", maxHeight: "94%", overflow: "auto", boxSizing: "border-box",
            }}
          >
            <div style={{ fontSize: 24, fontWeight: 700 }}>Doctor's page</div>
            {!servesDoctorPage() ? (
              ACTIONS.map(({ action, color, text, phases }) => {
                const enabled = phases.includes(phase);
                return (
                  <button
                    key={action}
                    disabled={!enabled}
                    onClick={() => { runDoctorAction(action); close(); }}
                    style={{
                      display: "block", width: 300, margin: "14px auto 0", padding: 16, border: 0, borderRadius: 14,
                      fontSize: 19, fontWeight: 700, fontFamily: FONT, cursor: enabled ? "pointer" : "default",
                      background: enabled ? color : "#D5DADC", color: enabled ? "#FFF" : "#636B6E",
                    }}
                  >
                    {text}
                  </button>
                );
              })
            ) : url ? (
              <>
                <div style={{ fontSize: 16, margin: "6px 0 12px" }}>
                  On a phone or laptop on the same Wi-Fi, scan this or type the address:
                </div>
                <img src={qrImage(url)} alt="QR code for the doctor's page" style={{ width: 220, height: 220, imageRendering: "pixelated" }} />
                <div style={{ fontSize: 22, fontWeight: 700, marginTop: 8, wordBreak: "break-all" }}>{url}</div>
              </>
            ) : (
              <div style={{ fontSize: 18, margin: "12px 0" }}>Connect this panel to Wi-Fi, then tap the label again.</div>
            )}
            <button
              onClick={close}
              style={{
                marginTop: 16, fontSize: 18, fontWeight: 600, padding: "12px 32px", border: 0, borderRadius: 999,
                background: "#1565C0", color: "#FFF", fontFamily: FONT,
              }}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
