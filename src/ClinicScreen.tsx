import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import dallahLogo from "./assets/dallah_logo.png";
import corridor from "./assets/clinic_corridor.jpg";
import type { Doctor } from "./lib/doctors";

/**
 * Dallah clinic waiting-room screen.
 * Fluid layout: fills ANY screen (10" 16:10 tablets, 4:3, 16:9 ...) with no
 * empty bars. Sizes are authored for 1920x1080 and multiplied by a scale
 * factor (min of width/1920 and height/1080); the leftover space is absorbed
 * by the flex layout.
 *
 * Double-click (or double-tap) the patient number to change it on the device.
 */

export const CLINIC = {
  clinicName: "عيادة 3",
  patientLabel: "رقم المريض الحالي",
  patientNo: "27",
  noDoctorMessage: "لا يوجد طبيب في العيادة حالياً",
};

const c = {
  number: "#00C4D3",  // brand primary
  ink: "#4A4E4F",     // brand accent (replaces black)
  muted: "#5A6264",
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
    fontSize: p(520),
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
  /** Tapping the logo / gear opens the settings panel. */
  onLogoClick?: () => void;
}

export default function ClinicScreen({ doctor, onLogoClick }: ClinicScreenProps) {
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

  const gearButton = (
    <button
      type="button"
      onClick={onLogoClick}
      aria-label="Settings"
      title="Settings"
      style={{
        width: Math.max(p(72), 44),
        height: Math.max(p(72), 44),
        flexShrink: 0,
        borderRadius: 999,
        border: "1px solid #D5DDDE",
        background: "#FFFFFF",
        color: c.ink,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        padding: 0,
      }}
    >
      <svg width="55%" height="55%" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </button>
  );

  // Logo with the settings (gear) button right next to it, top of the screen
  const logo = (margin: string) => (
    <div style={{ display: "flex", alignItems: "center", gap: p(28), margin }}>
      <img
        src={dallahLogo}
        alt="Dallah Hospitals"
        onClick={onLogoClick}
        title="Click to toggle controls"
        style={{ height: p(108), width: "auto", display: "block", cursor: "pointer", userSelect: "none" }}
      />
      {gearButton}
    </div>
  );

  // ---- No doctor in the clinic -------------------------------------------
  if (!doctor) {
    return (
      <div dir="rtl" style={{ ...root, flexDirection: "column" }}>
        {background}
        <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", padding: `${p(64)}px ${p(96)}px 0` }}>
          {logo("0")}
          <div style={{ fontSize: p(84), fontWeight: 800, lineHeight: 1.2 }}>{CLINIC.clinicName}</div>
        </div>
        <div style={{ position: "relative", flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: `0 ${p(96)}px ${p(96)}px`, textAlign: "center" }}>
          <div style={{ fontSize: p(110), fontWeight: 800, lineHeight: 1.3 }}>{CLINIC.noDoctorMessage}</div>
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
          src={doctor.photo}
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
        <div style={{ alignSelf: "flex-end", fontSize: p(84), fontWeight: 800, lineHeight: 1.2 }}>
          {CLINIC.clinicName}
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ fontSize: p(64), fontWeight: 500, color: c.muted }}>{CLINIC.patientLabel}</div>
          <PatientNumber value={patientNo} onChange={setPatientNo} p={p} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: p(10) }}>
          <div style={{ fontSize: p(70), fontWeight: 800, lineHeight: 1.2 }}>{doctor.name}</div>
          <div style={{ fontSize: p(42), fontWeight: 500, color: c.muted, lineHeight: 1.35 }}>{doctor.specialty}</div>
        </div>
      </div>
    </div>
  );
}
