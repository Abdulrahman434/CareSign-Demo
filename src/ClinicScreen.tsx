import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

import "./clinic-fonts.css";
import dallahLogo from "./assets/dallah_logo.png";
import fakeehLogo from "./assets/fakeeh_riyadh_logo.png";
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
  noPatient: "لا يوجد مريض حالياً",
  noPatientEn: "No Active Patient",
  noDoctor: "لا يوجد طبيب في العيادة حالياً",
  noDoctorEn: "No doctor in the clinic at the moment",
  queueDown: "الطابور غير متاح مؤقتاً",
  queueDownEn: "Queue temporarily unavailable",
};

const CALL_HOLD_MS = 2 * 60 * 1000; // 2 minutes
const BLINK_DURATION_MS = 3200; // ~4 smooth blinks then holds steady
const SESSION_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const OVERTIME_CHECK_MS = 1000;

type RoomLedState = "VACANT" | "IN_SESSION" | "OVERTIME";

function normalizePatientNumber(raw?: string | number | null): string {
  if (raw === null || raw === undefined) return "";
  const cleaned = String(raw).trim();
  if (!cleaned || cleaned === "--" || cleaned === "0" || Number(cleaned) === 0) {
    return "";
  }
  return cleaned;
}

function syncLedState(state: RoomLedState) {
  const bridge = (window as any).CareSignLed;
  if (!bridge) return;
  try {
    if (state === "VACANT") {
      if (typeof bridge.available === "function") bridge.available();
    } else if (state === "IN_SESSION") {
      if (typeof bridge.occupied === "function") bridge.occupied();
    } else if (state === "OVERTIME") {
      if (typeof bridge.blink === "function") bridge.blink(255, 190, 0, 6);
      if (typeof bridge.setColor === "function") bridge.setColor(255, 170, 0);
    }
  } catch {
    // تجاهل أخطاء الجسر في المتصفح
  }
}

export type HospitalId = "dallah" | "burjeel" | "fakeeh-riyadh";

export interface HospitalTheme {
  id: HospitalId;
  nameAr: string;
  nameEn: string;
  primary: string;
  accent: string;
  logo: string;
}

export const HOSPITAL_THEMES: Record<HospitalId, HospitalTheme> = {
  dallah: {
    id: "dallah",
    nameAr: "مستشفيات دلة",
    nameEn: "Dallah Hospitals",
    primary: "#00C4D3",
    accent: "#4A4E4F",
    logo: dallahLogo,
  },
  burjeel: {
    id: "burjeel",
    nameAr: "برجيل الطبية",
    nameEn: "Burjeel Medical",
    primary: "#008AAB",
    accent: "#1F3A52",
    logo: dallahLogo,
  },
 "fakeeh-riyadh": {
    id: "fakeeh-riyadh",
    nameAr: "مستشفيات فقيه • الرياض",
    nameEn: "Dr. Soliman Fakeeh Hospital • Riyadh",
    primary: "#D10044",
    accent: "#008AAB",
    logo: fakeehLogo,

  },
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
const NUMBER_SIZE = 340;
const COMPACT_NUMBER_SIZE = 148;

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
  baseSize?: number;
  blinking?: boolean;
  brandNumberColor?: string;
}

function PatientNumber({ value, onChange, p, fit, baseSize = NUMBER_SIZE, blinking = false,
  brandNumberColor = c.number,
}: PatientNumberProps) {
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
    onChange(draft.trim());
  };

  const common: React.CSSProperties = {
    fontSize: p(baseSize * fit),
    fontWeight: 700,
    lineHeight: 0.86,
    color: brandNumberColor,
    fontFamily: EN_FONT,
    transition: "font-size 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        inputMode="numeric"
        placeholder="--"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") { setDraft(value); setEditing(false); }
        }}
        style={{ ...common, width: p(baseSize === NUMBER_SIZE ? 640 : 300), textAlign: "center", border: "none", outline: `${p(4)}px solid ${c.number}`, background: "transparent", padding: 0 }}
      />
    );
  }

  return (
    <div
      className={blinking ? "clinic-number-blink" : undefined}
      style={{ ...common, cursor: "pointer", userSelect: "none", WebkitUserSelect: "none" }}
      onDoubleClick={() => setEditing(true)}
      onTouchEnd={() => {
        const now = Date.now();
        if (now - lastTap.current < 300) setEditing(true);
        lastTap.current = now;
      }}
      title="Double click or double tap to edit"
    >
      {value || "--"}
    </div>
  );
}

interface ClinicScreenProps {
  /** Doctor currently in the clinic. null = no doctor (shows a message instead). */
  doctor: Doctor | null;
  /** false = the queue is stuck / not responding: the number is replaced by a message. */
  queueOk?: boolean;
  /** Optional external patient number. */
  patientNo?: string;
  /** Active hospital theme (defaults to Dallah; supports Burjeel & Fakeeh Riyadh). */
  hospital?: HospitalId;
  /** Tapping the logo opens the settings panel. */
  onLogoClick?: () => void;
}

type DisplayMode = "no-patient" | "calling" | "compact";

export default function ClinicScreen({ doctor, queueOk = true, patientNo: externalPatientNo, hospital = "dallah", onLogoClick }: ClinicScreenProps) {
  const activeTheme = HOSPITAL_THEMES[hospital] ?? HOSPITAL_THEMES.dallah;
  const brandNumberColor = activeTheme.primary;
  const brandAccentColor = activeTheme.accent;
  const [internalPatientNo, setInternalPatientNo] = useState(externalPatientNo ?? CLINIC.patientNo);

  useEffect(() => {
    if (externalPatientNo !== undefined) {
      setInternalPatientNo(externalPatientNo);
    }
  }, [externalPatientNo]);

  const patientNo = internalPatientNo.trim();
  const normalizedPatientNo = normalizePatientNumber(patientNo);
  const hasPatient = queueOk && normalizedPatientNo !== "";
  const [sessionStartMs, setSessionStartMs] = useState<number | null>(null);
  const [isOvertime, setIsOvertime] = useState(false);
  const lastLedStateRef = useRef<RoomLedState | null>(null);

  useEffect(() => {
    if (!hasPatient) {
      setSessionStartMs(null);
      setIsOvertime(false);
      return;
    }
    if (normalizedPatientNo !== normalizePatientNumber(prevPatientRef.current)) {
      setSessionStartMs(Date.now());
      setIsOvertime(false);
    } else if (sessionStartMs === null) {
      setSessionStartMs(Date.now());
    }
  }, [hasPatient, normalizedPatientNo, sessionStartMs]);

  useEffect(() => {
    if (!hasPatient || sessionStartMs === null) return;
    const check = () => {
      setIsOvertime(Date.now() - sessionStartMs >= SESSION_DURATION_MS);
    };
    check();
    const id = window.setInterval(check, OVERTIME_CHECK_MS);
    return () => window.clearInterval(id);
  }, [hasPatient, sessionStartMs]);

  useEffect(() => {
    const nextState: RoomLedState = !hasPatient
      ? "VACANT"
      : isOvertime
        ? "OVERTIME"
        : "IN_SESSION";
    if (lastLedStateRef.current !== nextState) {
      lastLedStateRef.current = nextState;
      syncLedState(nextState);
    }
  }, [hasPatient, isOvertime]);

  const [mode, setMode] = useState<DisplayMode>(hasPatient ? "calling" : "no-patient");
  const [isBlinking, setIsBlinking] = useState(false);

  const prevPatientRef = useRef<string>(patientNo);
  const holdTimerRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number | null>(null);

  const clearTimers = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (blinkTimerRef.current !== null) {
      window.clearTimeout(blinkTimerRef.current);
      blinkTimerRef.current = null;
    }
  };

  const startHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
    }
    holdTimerRef.current = window.setTimeout(() => {
      setMode("compact");
    }, CALL_HOLD_MS);
  };

  useEffect(() => {
    if (!hasPatient) {
      clearTimers();
      setIsBlinking(false);
      setMode("no-patient");
      prevPatientRef.current = patientNo;
      return;
    }

    if (patientNo !== prevPatientRef.current) {
      prevPatientRef.current = patientNo;
      clearTimers();
      setMode("calling");
      setIsBlinking(true);

      blinkTimerRef.current = window.setTimeout(() => {
        setIsBlinking(false);
      }, BLINK_DURATION_MS);

      startHoldTimer();
    } else if (mode === "no-patient") {
      setMode("calling");
      startHoldTimer();
    }

    return undefined;
  }, [patientNo, hasPatient]);

  useEffect(() => {
    if (hasPatient && mode === "calling" && holdTimerRef.current === null) {
      startHoldTimer();
    }
    return () => clearTimers();
  }, []);

  const scale = useScale();
  const p = (n: number) => Math.round(n * scale);

  const colRef = useRef<HTMLDivElement>(null);
  const patientRef = useRef<HTMLDivElement>(null);
  const fitKey = `${doctor?.id ?? "none"}|${scale}|${queueOk}|${mode}`;
  const [fitState, setFitState] = useState({ key: fitKey, fit: 1 });
  const fit = fitState.key === fitKey ? fitState.fit : 1;
  useLayoutEffect(() => {
    const el = colRef.current;
    const patientEl = patientRef.current;
    if (!el || !patientEl || mode !== "calling") return;
    const cs = getComputedStyle(el);
    const inner = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const title = el.children[0] as HTMLElement;
    const used = title.offsetHeight + patientEl.offsetHeight + p(24);
    if (used > inner && fit > 0.55) {
      setFitState({ key: fitKey, fit: Math.max(0.55, fit - 0.05) });
    }
  }, [fitKey, fit, mode]);

  const longText = !!doctor && doctor.specialty.length > 60;
  const isCalling = mode === "calling" && hasPatient;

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
    color: brandAccentColor,
    fontFamily: AR_FONT,
    WebkitFontSmoothing: "antialiased",
    textRendering: "optimizeLegibility",
  };

  const styles = (
    <style>{`
      @keyframes clinicNumberBlink {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.2; transform: scale(0.96); }
      }
      .clinic-number-blink {
        animation: clinicNumberBlink 0.78s ease-in-out 4;
      }
      @keyframes doctorSwitchFadeSlide {
        0% {
          opacity: 0;
          transform: translateY(10px);
        }
        100% {
          opacity: 1;
          transform: translateY(0);
        }
      }
      .doctor-switch-anim {
        animation: doctorSwitchFadeSlide 450ms ease-in-out both;
        will-change: opacity, transform;
      }
      .clinic-anim {
        transition:
          transform 450ms ease-in-out,
          left 450ms ease-in-out,
          right 450ms ease-in-out,
          top 450ms ease-in-out,
          width 450ms ease-in-out,
          height 450ms ease-in-out,
          opacity 450ms ease-in-out;
        will-change: transform, left, right, width, height, opacity;
      }
    `}</style>
  );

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
      src={activeTheme.logo}
      alt={activeTheme.nameEn}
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
        {styles}
        {background}
        <div style={{ position: "relative", height: p(228), display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: `${p(64)}px ${p(96)}px 0`, boxSizing: "border-box", background: "transparent" }}>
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
  // In dir="rtl":
  // - Top-right: Dallah logo
  // - Top-left: Clinic name ("عيادة 3 / Clinic 3") -> in RTL flex/row, left side is the end of the row (or left: p(96))
  // - Right side of stage: Doctor photo standing on the bottom bar
  // - Left/center of stage: Patient number (centered in the left/center open space when calling; small on far left after 2 min)

  return (
    <div dir="rtl" style={{ ...root, flexDirection: "column" }}>
      {styles}
      {background}

      {/* Top bar: fixed height, transparent (blends with background, no card/border) */}
      <div
        dir="rtl"
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          left: 0,
          height: p(210),
          padding: `${p(56)}px ${p(96)}px 0`,
          boxSizing: "border-box",
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          background: "transparent",
          border: "none",
          pointerEvents: "none",
          zIndex: 3,
        }}
      >
        <div style={{ pointerEvents: "auto", flexShrink: 0 }}>
          {logo("0")}
        </div>
        <div style={{ pointerEvents: "auto", flexShrink: 0 }}>
          {clinicTitle}
        </div>
      </div>

      {/* Top area */}
      <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex" }}>

        {/* Doctor photo: right side when calling, centered when compact or no-patient */}
        <img
          key={`photo-${doctor.id}`}
          className="clinic-anim doctor-switch-anim"
          src={doctorPhoto(doctor)}
          alt={doctor.name}
          style={{
            position: "absolute",
            bottom: 0,
            right: isCalling ? p(120) : p(320),
            transform: isCalling ? "translateX(0)" : "translateX(0)",
            width: p(isCalling ? 610 : 690),
            height: p(isCalling ? 640 : 710),
            objectPosition: "center top",
            objectFit: "cover",
            display: "block",
            pointerEvents: "none",
            zIndex: 1,
          }}
        />

        {/* Patient area */}
        <div
          ref={colRef}
          style={{
            position: "relative",
            flex: 1,
            minWidth: 0,
            height: "100%",
            zIndex: 2,
          }}
        >
          <div
            ref={patientRef}
            className="clinic-anim"
            style={{
              position: "absolute",
              left: isCalling ? "50%" : "36%",
              top: isCalling ? "56%" : "52%",
              transform: "translate(-50%, -50%)",
              width: p(isCalling ? 760 : 420),
              height: p(isCalling ? 480 : 250),
              boxSizing: "border-box",
              background: "transparent",
              border: "none",
              boxShadow: "none",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
            }}
          >
            {!queueOk ? (
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: p(10) }}>
                <div style={{ fontSize: p(isCalling ? 68 : 42), fontWeight: 600, lineHeight: 1.25 }}>{CLINIC.queueDown}</div>
                <En size={p(isCalling ? 36 : 22)} align="center">{CLINIC.queueDownEn}</En>
              </div>
            ) : !hasPatient ? (
              <div
                onDoubleClick={() => setInternalPatientNo("28")}
                title="Double click to call a patient"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  gap: p(6),
                  padding: `${p(16)}px ${p(44)}px`,
                  borderRadius: p(18),
                  background: "rgba(255,255,255,0.9)",
                  border: "1px solid #E5E9EA",
                  boxShadow: `0 ${p(6)}px ${p(22)}px rgba(74,78,79,0.06)`,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: p(42), fontWeight: 600, color: brandAccentColor, lineHeight: 1.2, textAlign: "center" }}>{CLINIC.noPatient}</div>
                <En size={p(26)} weight={500} color={c.muted} align="center">{CLINIC.noPatientEn}</En>
                <div
                  style={{
                    fontSize: p(64),
                    fontWeight: 700,
                    lineHeight: 1.0,
                    color: brandNumberColor,
                    fontFamily: EN_FONT,
                    marginTop: p(2),
                  }}
                >
                  --
                </div>
              </div>
            ) : (
              <>
                <div
                  className="clinic-anim"
                  style={{
                    fontSize: p(isCalling ? 58 : 34),
                    fontWeight: 500,
                    color: c.muted,
                    lineHeight: 1.3,
                  }}
                >
                  {CLINIC.patientLabel}
                </div>
                <En size={p(isCalling ? 34 : 22)} align="center">
                  {CLINIC.patientLabelEn}
                </En>
                <div style={{ height: p(12) }} />
                <PatientNumber
                  value={patientNo}
                  onChange={setInternalPatientNo}
                  p={p}
                  fit={isCalling ? fit : 1}
                  baseSize={isCalling ? NUMBER_SIZE : COMPACT_NUMBER_SIZE}
                  blinking={isBlinking}
                  brandNumberColor={brandNumberColor}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar (light): fixed-size doctor info container so name/specialty length never shifts layout */}
      <div
        dir="rtl"
        className="clinic-anim"
        style={{
          position: "relative",
          background: "rgba(255,255,255,0.93)",
          borderTop: "2px solid #E3E9EA",
          padding: `${p(34)}px ${p(96)}px`,
          height: p(228),
          boxSizing: "border-box",
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr) 2px minmax(0, 1fr)",
          alignItems: "center",
          columnGap: p(56),
          zIndex: 3,
        }}
      >
        <div
          key={`name-${doctor.id}`}
          className="doctor-switch-anim"
          style={{
            width: "100%",
            height: "100%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            overflow: "hidden",
            textAlign: isCalling ? "right" : "center",
          }}
        >
          <div
            style={{
              fontSize: p(doctor.name.length > 26 ? 50 : 66),
              fontWeight: 600,
              lineHeight: 1.22,
              color: brandAccentColor,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {doctor.name}
          </div>
          <div style={{ height: p(4) }} />
          <div
            dir="ltr"
            style={{
              fontFamily: EN_FONT,
              fontSize: p(36),
              fontWeight: 500,
              color: c.muted,
              lineHeight: 1.3,
              letterSpacing: "0.01em",
              textAlign: isCalling ? "right" : "center",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {doctor.nameEn}
          </div>
        </div>

        <div style={{ height: "100%", width: 2, background: "#D5DDDE" }} />

        <div
          key={`spec-${doctor.id}`}
          className="doctor-switch-anim"
          style={{
            width: "100%",
            height: "100%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: p(10),
            overflow: "hidden",
            textAlign: isCalling ? "right" : "center",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: p(longText ? 32 : 36),
                fontWeight: 500,
                color: c.muted,
                lineHeight: 1.35,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {doctor.specialty}
            </div>
            <div
              dir="ltr"
              style={{
                fontFamily: EN_FONT,
                fontSize: p(longText ? 25 : 28),
                fontWeight: 500,
                color: c.muted2,
                lineHeight: 1.3,
                letterSpacing: "0.01em",
                textAlign: isCalling ? "right" : "center",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {doctor.specialtyEn}
            </div>
          </div>
          {doctor.department && (
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: p(28),
                  fontWeight: 500,
                  color: c.muted,
                  lineHeight: 1.3,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {doctor.department}
              </div>
              {doctor.departmentEn && (
                <div
                  dir="ltr"
                  style={{
                    fontFamily: EN_FONT,
                    fontSize: p(22),
                    fontWeight: 500,
                    color: c.muted2,
                    lineHeight: 1.3,
                    letterSpacing: "0.01em",
                    textAlign: isCalling ? "right" : "center",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {doctor.departmentEn}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



