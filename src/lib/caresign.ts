// Live data layer for the CareInn door-signage board.
// Flow (all server-parsed — no HL7 parsing on the client):
//   1. GET /caresign/curd/  -> this device's record (room_no, bed_no, type, admit)
//   2. resolve current reference_id for this device's location  [SEE NOTE A]
//   3. GET /hl7/httpreceiver/?reference_id=..&attributes=..  -> doctor + gender
// Always falls back to hardcoded content if anything is unreachable.

import { useEffect, useState } from "react";

export const CARESIGN = {
  proxyUrl: "/api/proxy",
  deviceId: "ad18fea69141759c",
  pollMs: 30000,
};

const ATTRS = [
  "pid_administrative_sex", // PID-8 -> gender (string "M"/"F")
  "pv_attending_doctor",    // PV1-7 -> doctor (XCN: given_name/family_name)
  "mh_message_type",        // MSH-9 -> admit (A01) vs discharge (A03)
].join(",");

export type SignageData = {
  room: string;
  roomType: string;
  occupied: boolean;
  gender: "male" | "female" | null;
  physician: { name: string; specialty: string } | null;
};

export const FALLBACK: SignageData = {
  room: "305",
  roomType: "Suite Room",
  occupied: false,
  gender: "male",
  physician: { name: "Dr. Abdulrahman Abdulhalim", specialty: "Internal Medicine" },
};

async function proxyFetch(upstreamPath: string, extraParams?: Record<string, string>): Promise<any> {
  const url = new URL(CARESIGN.proxyUrl, window.location.origin);
  url.searchParams.set("path", upstreamPath);
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      url.searchParams.set(k, v);
    }
  }
  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) throw new Error(`${upstreamPath} -> ${res.status}`);
  return res.json();
}

async function getMyDevice(): Promise<any | null> {
  const devices = await proxyFetch("caresign/curd/");
  return (devices && devices.length > 0) ? devices[0] : null;
}

async function getAdmission(referenceId: string | number): Promise<any> {
  return proxyFetch("hl7/httpreceiver/", {
    reference_id: String(referenceId),
    attributes: ATTRS,
  });
}

// NOTE A: receiver is keyed by reference_id, but the tablet only knows room/bed.
// This reads the link from admit_data. CONFIRM the real field and update here.
function resolveReferenceId(device: any): string | number | null {
  const a = device?.admit_data;
  if (!a) return null;
  if (typeof a === "string" || typeof a === "number") {
    return a;
  }
  return a.reference_id ?? a.referenceId ?? a.hl7_reference_id ?? null;
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDoctor(doc: any): { name: string; specialty: string } | null {
  if (!doc) return null;
  if (typeof doc === "string") return { name: doc, specialty: "" };
  const full = `${doc.given_name || ""} ${doc.family_name || ""}`.trim();
  if (!full) return null;
  return { name: `Dr. ${titleCase(full)}`, specialty: doc.specialty || doc.department || "" };
}

function toGender(sex: any): "male" | "female" | null {
  const raw = (typeof sex === "object" ? sex?.value : sex || "").toString().toUpperCase();
  if (raw.startsWith("M")) return "male";
  if (raw.startsWith("F")) return "female";
  return null;
}

function isDischarge(mh: any): boolean {
  return (mh?.trigger_event || "").toUpperCase() === "A03";
}

async function load(): Promise<SignageData> {
  const device = await getMyDevice();
  if (!device) return FALLBACK;

  const room = device.room_no || FALLBACK.room;
  const roomType = device.caresign_type?.caresign_type || FALLBACK.roomType;

  const refId = resolveReferenceId(device);
  if (refId == null) return { room, roomType, occupied: false, gender: null, physician: null };

  let physician: SignageData["physician"] = null;
  let gender: SignageData["gender"] = null;
  let occupied = true;
  try {
    const adm = await getAdmission(refId);
    if (isDischarge(adm.mh_message_type)) occupied = false;
    if (occupied) {
      physician = formatDoctor(adm.pv_attending_doctor);
      gender = toGender(adm.pid_administrative_sex);
    }
  } catch (e) {
    console.warn("[caresign] admission fetch failed", e);
  }
  return { room, roomType, occupied, gender, physician };
}

export function useCareSignDevice(): SignageData {
  const [data, setData] = useState<SignageData>(FALLBACK);
  useEffect(() => {
    let active = true;
    const run = () =>
      load().then((d) => active && setData(d))
            .catch((e) => console.warn("[caresign] load failed, keeping last data", e));
    run();
    const id = setInterval(run, CARESIGN.pollMs);
    return () => { active = false; clearInterval(id); };
  }, []);
  return data;
}
