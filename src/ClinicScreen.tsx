import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import dallahLogo from "./assets/dallah_logo.png";
import doctorPhoto from "./assets/clinic_doctor.png";
import corridor from "./assets/clinic_corridor.jpg";

/**
 * Clinic 1 — doctor waiting-room screen.
 * Authored at a FIXED 1920x1080 (same canvas as DoorDisplay), so it can be
 * wrapped in <SignageStage> and scaled to any kiosk resolution.
 *
 * Content lives in CLINIC below. Double-click (or double-tap) the patient
 * number to change it on the device.
 */

export const CLINIC = {
  clinicName: "عيادة 3",
  patientLabel: "رقم المريض الحالي",
  patientNo: "27",
  doctorName: "بروفيسور عبد المعين الأغا",
  specialty: "استشاري الغدد الصماء للأطفال",
};

const c = {
  number: "#00C4D3",  // brand primary
  ink: "#4A4E4F",     // brand accent (replaces black)
  muted: "#5A6264",
  page: "#FFFFFF",
};

const FONT = "'Tajawal', 'Segoe UI', Tahoma, system-ui, sans-serif";

interface PatientNumberProps {
  value: string;
  onChange: (v: string) => void;
}

function PatientNumber({ value, onChange }: PatientNumberProps) {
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
    fontSize: 520,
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
        style={{ ...common, width: 760, border: "none", outline: `4px solid ${c.number}`, background: "transparent", padding: 0 }}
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
  /** Tapping the logo opens the settings panel (same as the room board). */
  onLogoClick?: () => void;
}

export default function ClinicScreen({ onLogoClick }: ClinicScreenProps) {
  const [patientNo, setPatientNo] = useState(CLINIC.patientNo);

  return (
    <div
      dir="rtl"
      style={{
        position: "relative",
        width: 1920,
        height: 1080,
        display: "flex",
        overflow: "hidden",
        background: c.page,
        color: c.ink,
        fontFamily: FONT,
      }}
    >
      <img
        src={corridor}
        alt=""
        aria-hidden="true"
        style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, objectFit: "cover", opacity: 0.22 }}
      />

      {/* Right: logo + doctor photo (flush to the bottom-right edge) */}
      <div style={{ position: "relative", width: 760, display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "flex-start" }}>
        <img
          src={dallahLogo}
          alt="Dallah Hospitals"
          onClick={onLogoClick}
          title="Click to toggle controls"
          style={{ height: 108, width: "auto", display: "block", margin: "64px 96px 0 0", cursor: "pointer", userSelect: "none" }}
        />
        <img
          src={doctorPhoto}
          alt={CLINIC.doctorName}
          style={{ width: 760, height: 869, objectFit: "cover", display: "block" }}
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
          padding: "64px 24px 72px 96px",
        }}
      >
        <div style={{ alignSelf: "flex-end", fontSize: 84, fontWeight: 800, lineHeight: 1.2 }}>
          {CLINIC.clinicName}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ fontSize: 64, fontWeight: 500, color: c.muted }}>{CLINIC.patientLabel}</div>
          <PatientNumber value={patientNo} onChange={setPatientNo} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 70, fontWeight: 800, lineHeight: 1.2 }}>{CLINIC.doctorName}</div>
          <div style={{ fontSize: 42, fontWeight: 500, color: c.muted }}>{CLINIC.specialty}</div>
        </div>
      </div>
    </div>
  );
}
