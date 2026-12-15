import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import "./clinic-fonts.css";
import dallahLogo from "./assets/dallah_logo.png";
import corridor from "./assets/clinic_corridor.jpg";
import { doctorPhoto, type Doctor } from "./lib/doctors";

/**
 * Dallah clinic waiting-room screen — bilingual (Arabic + English).
 * Typography: IBM Plex Sans Arabic for Arabic, Inter for English and numbers
 * (bundled in src/assets/fonts, see src/clinic-fonts.css — works offline).
 * Fluid layout: fills ANY screen (10" 16:10 tablets, 4:3, 16:9 ...) with no
 * empty bars. Sizes are authored for 1920x1080 and multiplied by a scale
 * factor (min of width/1920 and height/1080); the leftover space is absorbed
 * by the flex layout.
 *
 * Settings: tap the Dallah logo. Double-click (or double-tap) the patient
 * number to change it on the device.
 */

export const CLINIC = {
  clinicName: "عيادة 3",
  clinicNameEn: "Clinic 3",   // shown under the Arabic name as ONE bilingual element
  patientLabel: "رقم المريض الحالي",
  patientLabelEn: "Current Patient Number",
  patientNo: "27",
  noDoctor: "لا يوجد طبيب في العيادة حالياً",
  noDoctorEn: "No doctor in the clinic at the moment",
  queueDown: "الطابور غير متاح مؤقتاً",
  queueDownEn: "Queue temporarily unavailable",
};

const c = {
  number: "#00C4D3",  // brand primary
  ink: "#4A4E4F",     // brand accent (replaces black)
  muted: "#5A6264",
  muted2: "#6B7477",  // English secondary lines
  page: "#FFFFFF",
};

// Hierarchy: the DOCTOR'S NAME is the clearest line on the screen; the patient
// number stays large but a bit smaller so the name is easy to read.
const NUMBER_SIZE = 400;

const AR_FONT = "'IBM Plex Sans Arabic', 'Tajawal', 'Segoe UI', Tahoma, system-ui, sans-serif";
const EN_FONT = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";

function useScale(): number {
  const calc = () => {
    const w = window.visualViewport?.width || window.innerWidth;
    const h = window.visualViewport?.height || window.innerHeight;
    return Math.min(w / 1920, h / 1080);
  };
  const [scale, setScale] = useState(calc);
  useLayoutEffect(() => {
    const update = () => setScale(calc());
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);
  return scale;
}

/** English line shown under / next to an Arabic one (always left-to-right text). */
function En({ children, size, weight = 500, color = c.muted2, align = "right" }: {
  children: React.ReactNode;
  size: number;
  weight?: number;
  color?: string;
  align?: "left" | "right" | "center";
}) {
  return (
    <div dir="ltr" style={{ fontFamily: EN_FONT, fontSize: size, fontWeight: weight, color, textAlign: align, lineHeight: 1.3, letterSpacing: "0.01em" }}>
      {children}
    </div>
  );
}

interface PatientNumberProps {
  value: string;
  onChange: (v: string) => void;
  p: (n: number) => number;
  fit: number; // 1 = full size; shrinks only if the doctor text is very long
}

function PatientNumber({ value, onChange, p, fit }: PatientNumberProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastTap = useRef(0);

  useEffect(() => setDraft(value), [value]);
  useLayoutEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const commit = () => {
    setEditing(false);
    onChange(draft.trim() || value);
  };

  const common: React.CSSProperties = {
    fontSize: p(NUMBER_SIZE * fit),
    fontWeight: 700,
    lineHeight: 0.86,
    color: c.number,
    fontFamily: EN_FONT,
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        inputMode="numeric"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") { setDraft(value); setEditing(false); }
        }}
        style={{ ...common, width: p(760), border: "none", outline: `${p(4)}px solid ${c.number}`, background: "transparent", padding: 0 }}
      />
    );
  }

  return (
    <div
      style={{ ...common, cursor: "pointer", userSelect: "none", WebkitUserSelect: "none" }}
      onDoubleClick={() => setEditing(true)}
      onTouchEnd={() => {
        const now = Date.now();
        if (now - lastTap.current < 300) setEditing(true);
        lastTap.current = now;
      }}
      title="Double click or double tap to edit"
    >
      {value}
    </div>
  );
}

interface ClinicScreenProps {
  /** Doctor currently in the clinic. null = no doctor (shows a message instead). */
  doctor: Doctor | null;
  /** false = the queue is stuck / not responding: the number is replaced by a message. */
  queueOk?: boolean;
  /** Tapping the logo opens the settings panel. */
  onLogoClick?: () => void;
}

export default function ClinicScreen({ doctor, queueOk = true, onLogoClick }: ClinicScreenProps) {
  const [patientNo, setPatientNo] = useState(CLINIC.patientNo);
  const scale = useScale();
  const p = (n: number) => Math.round(n * scale);

  // Auto-fit: if a doctor has a very long specialty, the patient number shrinks a
  // little (never below 55%) so nothing overlaps or gets cut off.
  const colRef = useRef<HTMLDivElement>(null);
  const fitKey = `${doctor?.id ?? "none"}|${scale}|${queueOk}`;
  const [fitState, setFitState] = useState({ key: fitKey, fit: 1 });
  const fit = fitState.key === fitKey ? fitState.fit : 1; // restart at full size when the doctor / screen changes
  useLayoutEffect(() => {
    const el = colRef.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const inner = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const used = Array.from(el.children).reduce((sum, ch) => sum + (ch as HTMLElement).offsetHeight, 0);
    const minGaps = p(10) * (el.children.length - 1); // keep some breathing room between blocks
    if (used + minGaps > inner && fit > 0.55) {
      setFitState({ key: fitKey, fit: Math.max(0.55, fit - 0.05) });
    }
  }, [fitKey, fit]);

  // very long specialty text -> slightly smaller type
  const longText = !!doctor && doctor.specialty.length > 60;

  const root: React.CSSProperties = {
    position: "fixed",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
    display: "flex",
    overflow: "hidden",
    background: c.page,
    color: c.ink,
    fontFamily: AR_FONT,
    WebkitFontSmoothing: "antialiased",
    textRendering: "optimizeLegibility",
  };

  const background = (
    <img
      src={corridor}
      alt=""
      aria-hidden="true"
      style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.22 }}
    />
  );

  const logo = (margin: string) => (
    <img
      src={dallahLogo}
      alt="Dallah Hospitals"
      onClick={onLogoClick}
      title="Tap the logo for settings"
      style={{ height: p(108), width: "auto", display: "block", margin, cursor: "pointer", userSelect: "none" }}
    />
  );

  // Clinic name: ONE bilingual element — Arabic on top, English directly underneath
  const clinicTitle = (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: p(2) }}>
      <div style={{ fontSize: p(72), fontWeight: 600, lineHeight: 1.25 }}>{CLINIC.clinicName}</div>
      <En size={p(36)} align="center">{CLINIC.clinicNameEn}</En>
    </div>
  );

  // ---- No doctor in the clinic -------------------------------------------
  if (!doctor) {
    return (
      <div dir="rtl" style={{ ...root, flexDirection: "column" }}>
        {background}
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: `${p(64)}px ${p(96)}px 0` }}>
          {logo("0")}
          {clinicTitle}
        </div>
        <div style={{ position: "relative", flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: p(16), padding: `0 ${p(96)}px ${p(96)}px`, textAlign: "center" }}>
          <div style={{ fontSize: p(100), fontWeight: 600, lineHeight: 1.3 }}>{CLINIC.noDoctor}</div>
          <En size={p(50)} align="center">{CLINIC.noDoctorEn}</En>
        </div>
      </div>
    );
  }

  // ---- Doctor in the clinic ----------------------------------------------
  return (
    <div dir="rtl" style={root}>
      {background}

      {/* Right: logo + doctor photo (flush to the bottom-right edge) */}
      <div style={{ position: "relative", width: p(760), flexShrink: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "flex-start" }}>
        {logo(`${p(64)}px ${p(96)}px 0 0`)}
        <img
          src={doctorPhoto(doctor)}
          alt={doctor.name}
          style={{ width: p(760), height: p(869), objectFit: "cover", display: "block" }}
        />
      </div>

      {/* Left: clinic name, current patient, doctor details */}
      <div
        ref={colRef}
        style={{
          position: "relative",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "flex-start",
          minWidth: 0,
          padding: `${p(64)}px ${p(48)}px ${p(72)}px ${p(96)}px`,
        }}
      >
        <div style={{ alignSelf: "flex-end" }}>{clinicTitle}</div>

        {/* Current patient (or the "queue unavailable" message) */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <div style={{ fontSize: p(50), fontWeight: 500, color: c.muted, lineHeight: 1.3 }}>{CLINIC.patientLabel}</div>
          <En size={p(28)} align="center">{CLINIC.patientLabelEn}</En>
          <div style={{ height: p(10) }} />
          {queueOk ? (
            <PatientNumber value={patientNo} onChange={setPatientNo} p={p} fit={fit} />
          ) : (
            <div style={{ height: p(NUMBER_SIZE * 0.86 * fit), display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: p(10) }}>
              <div style={{ fontSize: p(76), fontWeight: 600, lineHeight: 1.25 }}>{CLINIC.queueDown}</div>
              <En size={p(40)} align="center">{CLINIC.queueDownEn}</En>
            </div>
          )}
        </div>

        {/* Doctor — left side of the screen, text left-aligned (portrait stays on the right) */}
        <div style={{ alignSelf: "flex-end", maxWidth: p(980), display: "flex", flexDirection: "column", gap: p(22), textAlign: "left" }}>
          <div>
            <div style={{ fontSize: p(68), fontWeight: 600, lineHeight: 1.25 }}>{doctor.name}</div>
            <div style={{ height: p(4) }} />
            <En size={p(38)} color={c.muted} align="left">{doctor.nameEn}</En>
          </div>
          <div>
            <div style={{ fontSize: p(longText ? 32 : 36), fontWeight: 500, color: c.muted, lineHeight: 1.4 }}>{doctor.specialty}</div>
            <En size={p(longText ? 25 : 28)} align="left">{doctor.specialtyEn}</En>
          </div>
          {doctor.department && (
            <div style={{ marginTop: p(-8) }}>
              <div style={{ fontSize: p(30), fontWeight: 500, color: c.muted, lineHeight: 1.4 }}>{doctor.department}</div>
              {doctor.departmentEn && <En size={p(24)} align="left">{doctor.departmentEn}</En>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
