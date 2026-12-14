import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import dallahLogo from "./assets/dallah_logo.png";
import corridor from "./assets/clinic_corridor.jpg";
import { doctorPhoto, type Doctor } from "./lib/doctors";

/**
 * Dallah clinic waiting-room screen — bilingual (Arabic + English).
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
  clinicNameEn: "Clinic 3",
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

const FONT = "'Tajawal', 'Segoe UI', Tahoma, system-ui, sans-serif";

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
    <div dir="ltr" style={{ fontSize: size, fontWeight: weight, color, textAlign: align, lineHeight: 1.3 }}>
      {children}
    </div>
  );
}

interface PatientNumberProps {
  value: string;
  onChange: (v: string) => void;
  p: (n: number) => number;
}

function PatientNumber({ value, onChange, p }: PatientNumberProps) {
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
    fontSize: p(440),
    fontWeight: 800,
    lineHeight: 1,
    color: c.number,
    fontFamily: FONT,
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
        style={{ ...common, width: p(700), border: "none", outline: `${p(4)}px solid ${c.number}`, background: "transparent", padding: 0 }}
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
    fontFamily: FONT,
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

  // Clinic name: Arabic + English on one line
  const clinicTitle = (
    <div style={{ display: "flex", alignItems: "baseline", gap: p(24) }}>
      <div style={{ fontSize: p(80), fontWeight: 800, lineHeight: 1.2 }}>{CLINIC.clinicName}</div>
      <En size={p(44)} weight={600}>{CLINIC.clinicNameEn}</En>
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
          <div style={{ fontSize: p(110), fontWeight: 800, lineHeight: 1.3 }}>{CLINIC.noDoctor}</div>
          <En size={p(56)} align="center">{CLINIC.noDoctorEn}</En>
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
        style={{
          position: "relative",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          alignItems: "flex-start",
          minWidth: 0,
          padding: `${p(64)}px ${p(24)}px ${p(72)}px ${p(96)}px`,
        }}
      >
        <div style={{ alignSelf: "flex-end" }}>{clinicTitle}</div>

        {/* Current patient (or the "queue unavailable" message) */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ fontSize: p(60), fontWeight: 500, color: c.muted, lineHeight: 1.2 }}>{CLINIC.patientLabel}</div>
          <En size={p(34)}>{CLINIC.patientLabelEn}</En>
          {queueOk ? (
            <PatientNumber value={patientNo} onChange={setPatientNo} p={p} />
          ) : (
            <div style={{ height: p(440), display: "flex", flexDirection: "column", justifyContent: "center", gap: p(12) }}>
              <div style={{ fontSize: p(84), fontWeight: 800, lineHeight: 1.2 }}>{CLINIC.queueDown}</div>
              <En size={p(44)}>{CLINIC.queueDownEn}</En>
            </div>
          )}
        </div>

        {/* Doctor */}
        <div style={{ display: "flex", flexDirection: "column", gap: p(14) }}>
          <div>
            <div style={{ fontSize: p(62), fontWeight: 800, lineHeight: 1.2 }}>{doctor.name}</div>
            <En size={p(36)} weight={600} color={c.muted}>{doctor.nameEn}</En>
          </div>
          <div>
            <div style={{ fontSize: p(38), fontWeight: 500, color: c.muted, lineHeight: 1.35 }}>{doctor.specialty}</div>
            <En size={p(28)}>{doctor.specialtyEn}</En>
          </div>
        </div>
      </div>
    </div>
  );
}
