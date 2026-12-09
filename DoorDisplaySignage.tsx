import React, { useState, useRef, useLayoutEffect, useEffect } from "react";

import burjeelLogo from "./burjeel_logo.png";
import { FALLBACK, useCareSignDevice } from "@/lib/caresign";
import ClinicScreen from "@/ClinicScreen";
import { DOCTORS, NO_DOCTOR } from "@/lib/doctors";

/**
 * CareInn — Door Display Signage (first draft)
 * --------------------------------------------------------------------------
 * Concept mirror of demo.careinn.com, intended for the CT repo.
 * Authored at a FIXED 1920x1080 (landscape, Full HD) — the target kiosk size.
 *
 * In CT this would consume the live theme via `const t = useTheme()` from
 * ThemeContext.tsx and labels via `const { tr, dir } = useLocale()`.
 * Here `t` and `L` are inlined so the draft is self-contained and previewable.
 *
 * Three cases (per the brief):
 *   1. No info     -> status "Available", no physician, no patient
 *   2. With doctor  -> Option 1 layout (Room + Physician + small gender)
 *   3. With patient -> Option 2 layout (Room + large gender panel)
 *
 * The <FitScaler> wrapper only exists for previewing the 1920x1080 board
 * inside a narrow viewport. In production the board renders at full size.
 * --------------------------------------------------------------------------
 */

// --- Canvas (locked) -------------------------------------------------------
const CANVAS = { w: 1920, h: 1080 };

// --- Theme tokens (maps 1:1 to CT ThemeContext `t.*`) ----------------------
const t = {
  primary: "#871C55",      // Burjeel burgundy  -> t.primary
  primaryDeep: "#6E0F2C",  //                   -> t.primaryDeep
  ink: "#1A1A1A",          //                   -> t.ink
  muted: "#9A9AA0",        //                   -> t.muted
  surface: "#FFFFFF",      //                   -> t.surface
  occupied: "#E0533D",     // status dot (red)
  available: "#34A853",    // status dot (green)
  radiusMd: 26,            //                   -> t.radiusMd
  gutter: 28,              // burgundy frame gap between panels
};

// --- Gender presentation ---------------------------------------------------
const GENDER = {
  male: { tintBg: "#E8F2FB", tint: "#2F80C4" },
  female: { tintBg: "#FBE9F1", tint: "#D94F8C" },
};

// --- Labels (maps to useLocale tr() keys; en/ar/ur later) ------------------
const L = {
  occupied: "Occupied",
  available: "Available",
  roomInfo: "ROOM INFO",
  attendingPhysician: "ATTENDING PHYSICIAN",
  patientGender: "PATIENT GENDER",
  internalMedicine: "Internal Medicine",
  noPhysician: "No Physician Assigned",
  noPatient: "No Patient",
  male: "MALE",
  female: "FEMALE",
  readyForAdmission: "Ready for admission",
};

interface FigureIconProps {
  color: string;
  size?: number;
}

// --- Restroom-style figure, tintable ---------------------------------------
function FigureIcon({ color, size = 60 }: FigureIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="6" r="3.1" fill={color} />
      <path
        d="M7.2 21.5 C7.2 14.6 8.7 10.8 12 10.8 C15.3 10.8 16.8 14.6 16.8 21.5 Z"
        fill={color}
      />
    </svg>
  );
}

interface DoctorCardProps {
  active: boolean;
  accent: string;
  accentSoft: string;
  onClick: () => void;
  name: string;
  subtitle?: string;
  photo?: string;
}

// Selectable doctor card used in the settings panel (Dallah).
function DoctorCard({ active, accent, accentSoft, onClick, name, subtitle, photo }: DoctorCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      dir="rtl"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        width: 236,
        padding: "8px 8px 8px 12px",
        borderRadius: 16,
        border: active ? `2px solid ${accent}` : "2px solid transparent",
        background: active ? accentSoft : "rgba(0, 0, 0, 0.05)",
        cursor: "pointer",
        textAlign: "start",
        fontFamily: "inherit",
        color: t.ink,
      }}
    >
      <span
        style={{
          width: 52,
          height: 52,
          borderRadius: 999,
          overflow: "hidden",
          background: "#E3E9EA",
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#7A8386",
        }}
      >
        {photo ? (
          <img
            src={photo}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.9)", transformOrigin: "50% 24%" }}
          />
        ) : (
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            <path d="M3 3l18 18" />
          </svg>
        )}
      </span>
      <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.25 }}>{name}</span>
        {subtitle && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              lineHeight: 1.3,
              color: t.muted,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {subtitle}
          </span>
        )}
      </span>
    </button>
  );
}

interface SettingsButtonProps {
  onClick?: () => void;
}

// Round gear button shown next to the status pill; opens the settings panel.
function SettingsButton({ onClick }: SettingsButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Settings"
      title="Settings"
      style={{
        width: 58,
        height: 58,
        borderRadius: 999,
        border: "none",
        background: t.surface,
        color: t.ink,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        padding: 0,
        flexShrink: 0,
      }}
    >
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    </button>
  );
}

interface StatusPillProps {
  occupied: boolean;
}

function StatusPill({ occupied }: StatusPillProps) {
  const timerRef = useRef<any>(null);

  const startHold = () => {
    // Clear any existing timer just in case
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    // Set timer to reload page after 2 seconds of continuous press
    timerRef.current = setTimeout(() => {
      window.location.reload();
    }, 2000);
  };

  const endHold = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <span
      onMouseDown={startHold}
      onMouseUp={endHold}
      onMouseLeave={endHold}
      onTouchStart={startHold}
      onTouchEnd={endHold}
      style={{
        display: "inline-flex",
        alignItems: "center",
        background: t.surface,
        color: t.ink,
        fontSize: 30,
        fontWeight: 600,
        padding: "14px 34px",
        borderRadius: 999,
        cursor: "pointer",
        userSelect: "none",
        WebkitUserSelect: "none", // For iOS WebView selection prevention
      }}
      title="Hold to refresh screen"
    >
      <span
        style={{
          width: 16,
          height: 16,
          borderRadius: 999,
          background: occupied ? t.occupied : t.available,
          marginRight: 14,
        }}
      />
      {occupied ? L.occupied : L.available}
    </span>
  );
}

interface EyebrowProps {
  children: React.ReactNode;
}

function Eyebrow({ children }: EyebrowProps) {
  return (
    <div
      style={{
        fontSize: 24,
        fontWeight: 700,
        letterSpacing: 3,
        color: t.muted,
        textTransform: "uppercase",
      }}
    >
      {children}
    </div>
  );
}

function Accent() {
  return <div style={{ height: 4, width: 72, background: t.primary, borderRadius: 4 }} />;
}

interface PanelProps {
  children: React.ReactNode;
  style?: React.CSSProperties;
}

function Panel({ children, style }: PanelProps) {
  return (
    <div style={{ background: t.surface, borderRadius: t.radiusMd, padding: 56, ...style }}>
      {children}
    </div>
  );
}

interface RoomInfoPanelProps {
  room: string;
  roomType: string;
  onRoomChange?: (newRoom: string) => void;
  occupied: boolean;
  showStatus: boolean;
}

// --- Room info (left column) ----------------------------------------------
function RoomInfoPanel({ room: initialRoom, roomType, onRoomChange, occupied, showStatus }: RoomInfoPanelProps) {
  const [room, setRoom] = useState(initialRoom);
  const [isEditing, setIsEditing] = useState(false);
  const [editVal, setEditVal] = useState(initialRoom);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRoom(initialRoom);
    setEditVal(initialRoom);
  }, [initialRoom]);

  useLayoutEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      setRoom(editVal);
      setIsEditing(false);
      if (onRoomChange) onRoomChange(editVal);
    } else if (e.key === "Escape") {
      setEditVal(room);
      setIsEditing(false);
    }
  };

  const handleBlur = () => {
    setRoom(editVal);
    setIsEditing(false);
    if (onRoomChange) onRoomChange(editVal);
  };

  return (
    <Panel style={{ display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box" }}>
      <Eyebrow>{L.roomInfo}</Eyebrow>
      <div style={{ marginTop: 32 }}><Accent /></div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editVal}
            onChange={(e) => setEditVal(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            style={{
              fontSize: 140,
              fontWeight: 800,
              color: t.primary,
              width: "80%",
              textAlign: "center",
              border: `2px solid ${t.primary}`,
              borderRadius: 8,
              outline: "none",
              background: "#FFF",
              padding: 0,
              lineHeight: 1,
            }}
          />
        ) : (
          <div
            onDoubleClick={() => setIsEditing(true)}
            onTouchEnd={(e) => {
              // Simple double tap detection
              const now = Date.now();
              const lastTap = (e.currentTarget as any).lastTap || 0;
              if (now - lastTap < 300) {
                setIsEditing(true);
              }
              (e.currentTarget as any).lastTap = now;
            }}
            style={{ fontSize: 190, fontWeight: 800, color: t.primary, lineHeight: 1, cursor: "pointer" }}
            title="Double click or double tap to edit"
          >
            {room}
          </div>
        )}
        <div style={{ fontSize: 86, fontWeight: 700, color: t.ink, marginTop: 28, lineHeight: 1.05 }}>
          {roomType}
        </div>
      </div>
      {showStatus && occupied && (
        <div
          style={{
            width: "100%",
            background: "rgba(135, 28, 85, 0.08)", // Light tint of Burjeel burgundy
            color: t.primary,
            fontSize: 44,
            fontWeight: 800,
            padding: "24px 0",
            borderRadius: 16,
            textAlign: "center",
            letterSpacing: 2,
            textTransform: "uppercase",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: 999,
              background: t.primary,
              marginRight: 16,
            }}
          />
          {L.occupied}
        </div>
      )}
    </Panel>
  );
}

interface Physician {
  name: string;
  specialty: string;
  photo?: string;
}

interface PhysicianRowProps {
  physician: Physician | null;
}

// --- Physician (Option 1 top-right) ---------------------------------------
function PhysicianRow({ physician }: PhysicianRowProps) {
  if (!physician) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 150 }}>
        <span style={{ color: t.muted, fontSize: 34 }}>{L.noPhysician}</span>
      </div>
    );
  }
  const initials = physician.name
    .replace(/^Dr\.?\s*/i, "")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      {physician.photo ? (
        <img src={physician.photo} alt="" style={{ width: 150, height: 150, borderRadius: 999, objectFit: "cover" }} />
      ) : (
        <div
          style={{
            width: 150, height: 150, borderRadius: 999,
            background: "#FBE9F1", color: t.primary,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 700, fontSize: 48,
          }}
        >
          {initials}
        </div>
      )}
      <div style={{ marginLeft: 36 }}>
        <div style={{ fontSize: 48, fontWeight: 700, color: t.ink, lineHeight: 1.1 }}>{physician.name}</div>
        <div style={{ fontSize: 32, color: t.primary, marginTop: 10 }}>{physician.specialty}</div>
      </div>
    </div>
  );
}

interface GenderStripProps {
  gender: "male" | "female" | null;
}

// --- Small gender strip (Option 1 bottom-right) ---------------------------
function GenderStrip({ gender }: GenderStripProps) {
  if (!gender) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 110 }}>
        <span style={{ color: t.muted, fontSize: 32 }}>{L.noPatient}</span>
      </div>
    );
  }
  const g = GENDER[gender];
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <div
        style={{
          width: 110, height: 110, borderRadius: 999, background: g.tintBg,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <FigureIcon color={g.tint} size={60} />
      </div>
      <div style={{ marginLeft: 28 }}>
        <Eyebrow>{L.patientGender}</Eyebrow>
        <div style={{ fontSize: 44, fontWeight: 700, color: t.ink, marginTop: 6 }}>
          {gender === "male" ? L.male : L.female}
        </div>
      </div>
    </div>
  );
}

interface GenderPanelLargeProps {
  gender: "male" | "female" | null;
  brandColor?: boolean;
}

// --- Large gender panel (Option 2) ----------------------------------------
function GenderPanelLarge({ gender, brandColor }: GenderPanelLargeProps) {
  return (
    <Panel style={{ display: "flex", flexDirection: "column" }}>
      <Eyebrow>{L.patientGender}</Eyebrow>
      <div style={{ marginTop: 28 }}><Accent /></div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        {gender ? (
          <>
            <div
              style={{
                width: 300, height: 300, borderRadius: 999,
                background: brandColor ? "#FBE9F1" : GENDER[gender].tintBg,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <FigureIcon color={brandColor ? t.primary : GENDER[gender].tint} size={170} />
            </div>
            <div style={{ fontSize: 60, fontWeight: 700, color: t.ink, letterSpacing: 2, marginTop: 40 }}>
              {gender === "male" ? L.male : L.female}
            </div>
          </>
        ) : (
          <span style={{ color: t.muted, fontSize: 40 }}>{L.noPatient}</span>
        )}
      </div>
    </Panel>
  );
}

interface CheckIconProps {
  color: string;
  size?: number;
}

// --- Available state (fills the whole right column) ------------------------
function CheckIcon({ color, size = 170 }: CheckIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function AvailablePanel() {
  return (
    <Panel style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 320, height: 320, borderRadius: 999, background: "#E6F4EA",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <CheckIcon color={t.available} size={180} />
      </div>
      <div style={{ textAlign: "center", marginTop: 48 }}>
        <div style={{ fontSize: 64, fontWeight: 800, color: t.ink, letterSpacing: 2, textTransform: "uppercase" }}>
          {L.available}
        </div>
        <div style={{ fontSize: 30, color: t.muted, marginTop: 14 }}>{L.readyForAdmission}</div>
      </div>
    </Panel>
  );
}

interface DoorDisplayProps {
  variant: "doctor" | "gender";
  occupied: boolean;
  gender: "male" | "female" | null;
  physician: Physician | null;
  brandColor?: boolean;
  onLogoClick?: () => void;
  room?: string;
  roomType?: string;
  onRoomChange?: (newRoom: string) => void;
  showStatus: boolean;
}

// --- The signage board (FIXED 1920x1080) -----------------------------------
export function DoorDisplay({
  variant,
  occupied,
  gender,
  physician,
  brandColor = false,
  onLogoClick,
  room = FALLBACK.room,
  roomType = FALLBACK.roomType,
  onRoomChange,
  showStatus,
}: DoorDisplayProps) {
  const safeGender = occupied ? gender : null;
  const safePhysician = occupied ? physician : null;

  return (
    <div
      style={{
        width: CANVAS.w,
        height: CANVAS.h,
        background: t.primary,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Header */}
      <div
        style={{
          height: 150,
          flex: "0 0 150px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 56px",
        }}
      >
        <div
          onClick={onLogoClick}
          style={{
            display: "flex",
            alignItems: "center",
            cursor: "pointer",
            userSelect: "none",
            transition: "opacity 0.2s ease",
          }}
          title="Click to toggle controls"
        >
          <img
            src={burjeelLogo}
            alt="Burjeel Logo"
            style={{
              height: 80,
              objectFit: "contain",
            }}
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <SettingsButton onClick={onLogoClick} />
          <StatusPill occupied={occupied} />
        </div>
      </div>

      {/* Body — burgundy frame shows through the gutters */}
      <div
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gridGap: t.gutter,
          padding: t.gutter,
          paddingTop: 0,
        }}
      >
        <RoomInfoPanel room={room} roomType={roomType} onRoomChange={onRoomChange} occupied={occupied} showStatus={showStatus} />

        {!occupied ? (
          <AvailablePanel />
        ) : variant === "doctor" ? (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Panel style={{ flex: 1 }}>
              <Eyebrow>{L.attendingPhysician}</Eyebrow>
              <div style={{ marginTop: 44 }}>
                <PhysicianRow physician={safePhysician} />
              </div>
            </Panel>
            <Panel style={{ paddingTop: 40, paddingBottom: 40, marginTop: t.gutter }}>
              <GenderStrip gender={safeGender} />
            </Panel>
          </div>
        ) : (
          <GenderPanelLarge gender={safeGender} brandColor={brandColor} />
        )}
      </div>
    </div>
  );
}

interface SignageStageProps {
  children: React.ReactNode;
}

// --- Scales the fixed 1920x1080 board to fit the viewport dimensions --------------------
export function SignageStage({ children }: SignageStageProps) {
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const update = () => {
      let parentWidth = window.innerWidth;
      let parentHeight = window.innerHeight;

      // Use visualViewport if valid and available
      if (window.visualViewport) {
        if (window.visualViewport.width > 0) parentWidth = window.visualViewport.width;
        if (window.visualViewport.height > 0) parentHeight = window.visualViewport.height;
      }

      // Calculate scale to fit both width and height (contain)
      const scaleX = parentWidth / CANVAS.w;
      const scaleY = parentHeight / CANVAS.h;
      const computedScale = Math.min(scaleX, scaleY);

      setScale(computedScale);
    };

    update();
    window.addEventListener("resize", update);
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", update);
    }

    return () => {
      window.removeEventListener("resize", update);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", update);
      }
    };
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        background: t.primary,
        overflow: "hidden",
        zIndex: 1,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          width: CANVAS.w,
          height: CANVAS.h,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: "center center",
          flexShrink: 0,
        }}
      >
        {children}
      </div>
    </div>
  );
}

interface BtnProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

interface LblProps {
  children: React.ReactNode;
}

// --- Preview harness (controls are NOT part of the component) --------------
export default function App() {
  const isLive =
    window.location.hostname === 'caresign.careinn.com' ||
    window.location.pathname === '/live' ||
    window.location.search.includes('live');

  const liveData = useCareSignDevice();

  const [isOverridden, setIsOverridden] = useState(false);
  const [variant, setVariant] = useState<"doctor" | "gender">("doctor");
  const [occupied, setOccupied] = useState(false);
  const [gender, setGender] = useState<"male" | "female">("male");
  const [showStatus, setShowStatus] = useState(true);
  const [showControls, setShowControls] = useState(false);
  // Which hospital's screen is shown: Burjeel = patient room board, Dallah = doctor clinic screen
  const [hospital, setHospital] = useState<"burjeel" | "dallah">("burjeel");
  const [doctorId, setDoctorId] = useState<string>(DOCTORS[0].id);
  const selectedDoctor = DOCTORS.find((d) => d.id === doctorId) ?? null;

  const [room, setRoom] = useState(FALLBACK.room);
  const [roomType, setRoomType] = useState(FALLBACK.roomType);
  const [physician, setPhysician] = useState<Physician | null>(FALLBACK.physician);

  // Sync with live data if live and not overridden
  useEffect(() => {
    if (isLive && !isOverridden && liveData) {
      setRoom(liveData.room);
      setRoomType(liveData.roomType);
      setOccupied(liveData.occupied);
      if (liveData.gender) {
        setGender(liveData.gender);
      }
      setPhysician(liveData.physician);
    }
  }, [liveData, isLive, isOverridden]);

  React.useEffect(() => {
    try {
      // @ts-ignore
      if (window.CareSignLed) {
        // @ts-ignore
        occupied ? window.CareSignLed.occupied() : window.CareSignLed.available();
      }
    } catch (_) { /* normal browser: no bridge, ignore */ }
  }, [occupied]);

  // Panel accent: Burjeel keeps its burgundy, Dallah uses its teal (same as the patient number)
  const accent = hospital === "dallah" ? "#00C4D3" : t.primary;
  const accentSoft = hospital === "dallah" ? "rgba(0, 196, 211, 0.12)" : "rgba(135, 28, 85, 0.08)";
  const accentShadow = hospital === "dallah" ? "rgba(0, 196, 211, 0.35)" : "rgba(135, 28, 85, 0.3)";

  const Btn = ({ active, onClick, children }: BtnProps) => (
    <button
      onClick={onClick}
      style={{
        padding: "8px 16px",
        borderRadius: 999,
        border: "none",
        background: active ? accent : "rgba(0, 0, 0, 0.05)",
        color: active ? "#FFF" : t.ink,
        fontSize: 13,
        fontWeight: 600,
        cursor: "pointer",
        transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        boxShadow: active ? `0 4px 10px ${accentShadow}` : "none",
      }}
    >
      {children}
    </button>
  );

  const Lbl = ({ children }: LblProps) => (
    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.6, color: t.muted, textTransform: "uppercase", marginBottom: 4 }}>
      {children}
    </div>
  );

  return (
    <>
      {/* Keyframe animations */}
      <style>{`
        @keyframes slideDown {
          from { transform: translateY(-100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
      `}</style>

      {showControls && (
        <>
          {/* Backdrop layer. Clicking here closes the control panel */}
          <div
            onClick={() => setShowControls(false)}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100vw",
              height: "100vh",
              background: "rgba(0, 0, 0, 0.5)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              zIndex: 99,
              cursor: "pointer",
              animation: "fadeIn 0.2s ease",
            }}
          />

          {/* Settings Dropdown Overlay */}
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 100,
              background: "rgba(255, 255, 255, 0.9)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
              boxShadow: "0 20px 40px rgba(0, 0, 0, 0.15)",
              padding: "28px 56px",
              display: "flex",
              justifyContent: "center",
              animation: "slideDown 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <div style={{ width: "100%", maxWidth: 1200, display: "flex", flexWrap: "wrap", gap: 32, alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 32 }}>
                {/* Hospital */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <Lbl>Hospital</Lbl>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Btn active={hospital === "burjeel"} onClick={() => setHospital("burjeel")}>Burjeel</Btn>
                    <Btn active={hospital === "dallah"} onClick={() => setHospital("dallah")}>Dallah</Btn>
                  </div>
                </div>

                {hospital === "burjeel" ? (
                  <>
                    {/* Layout */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <Lbl>Layout</Lbl>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Btn active={variant === "doctor"} onClick={() => { setVariant("doctor"); setIsOverridden(true); }}>Option 1 · Doctor</Btn>
                        <Btn active={variant === "gender"} onClick={() => { setVariant("gender"); setIsOverridden(true); }}>Option 2 · Gender</Btn>
                      </div>
                    </div>

                    {/* Occupancy */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <Lbl>Occupancy</Lbl>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Btn active={occupied} onClick={() => { setOccupied(true); setIsOverridden(true); }}>Occupied</Btn>
                        <Btn active={!occupied} onClick={() => { setOccupied(false); setIsOverridden(true); }}>Available (no info)</Btn>
                      </div>
                    </div>

                    {/* Patient Gender */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, opacity: occupied ? 1 : 0.4, pointerEvents: occupied ? "auto" : "none" }}>
                      <Lbl>Patient gender</Lbl>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Btn active={gender === "male"} onClick={() => { setGender("male"); setIsOverridden(true); }}>Male</Btn>
                        <Btn active={gender === "female"} onClick={() => { setGender("female"); setIsOverridden(true); }}>Female</Btn>
                      </div>
                    </div>

                    {/* Status under Room Type */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <Lbl>Status under Room Type</Lbl>
                      <div style={{ display: "flex", gap: 8 }}>
                        <Btn active={showStatus} onClick={() => { setShowStatus(true); setIsOverridden(true); }}>Show</Btn>
                        <Btn active={!showStatus} onClick={() => { setShowStatus(false); setIsOverridden(true); }}>Hide</Btn>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Dallah: choose the doctor shown on the clinic screen */
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <Lbl>Doctor</Lbl>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                      {DOCTORS.map((d) => (
                        <DoctorCard
                          key={d.id}
                          accent={accent}
                          accentSoft={accentSoft}
                          active={doctorId === d.id}
                          onClick={() => setDoctorId(d.id)}
                          name={d.name}
                          subtitle={d.specialty}
                          photo={d.photo}
                        />
                      ))}
                      <DoctorCard
                        accent={accent}
                        accentSoft={accentSoft}
                        active={doctorId === NO_DOCTOR}
                        onClick={() => setDoctorId(NO_DOCTOR)}
                        name="No doctor"
                        subtitle="Not in the clinic"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Close/Apply Action */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                <button
                  onClick={() => setShowControls(false)}
                  style={{
                    padding: "12px 28px",
                    borderRadius: 999,
                    background: accent,
                    color: "#FFF",
                    border: "none",
                    fontSize: 14,
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: `0 4px 14px ${accentShadow}`,
                    transition: "transform 0.1s ease",
                  }}
                  onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
                  onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
                >
                  Apply & Close
                </button>
                {isOverridden && (
                  <span style={{ fontSize: 11, color: t.primary, fontWeight: 600 }}>
                    ⚠️ Overriding API (Refresh to reset)
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Scaled Full-Screen Preview using SignageStage */}
      {hospital === "dallah" ? (
        <ClinicScreen doctor={selectedDoctor} onLogoClick={() => setShowControls(prev => !prev)} />
      ) : (
        <SignageStage>
          <DoorDisplay
            variant={variant}
            occupied={occupied}
            gender={gender}
            physician={physician}
            brandColor={false}
            showStatus={showStatus}
            room={room}
            roomType={roomType}
            onLogoClick={() => setShowControls(prev => !prev)}
            onRoomChange={(newRoom) => {
              setRoom(newRoom);
              setIsOverridden(true);
            }}
          />
        </SignageStage>
      )}
    </>
  );
}
