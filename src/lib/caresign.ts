// Live data layer for the CareInn door-signage board.
// Flow (all server-parsed — no HL7 parsing on the client):
//   1. GET /caresign/curd/  -> this device's record (room_no, bed_no, type, admit)
//   2. resolve current reference_id for this device's location  [SEE NOTE A]
//   3. GET /hl7/httpreceiver/?reference_id=..&attributes=..  -> doctor + gender
// Always falls back to hardcoded content if anything is unreachable.

import { useEffect, useState } from "react";

export const CARESIGN = {
  baseUrl: "http://control.careinn.com",
  pollMs: 30000,
  configs: [
    {
      apiKey: "e5fc249d-6f21-4f74-a959-dfa22adf6893",
      deviceId: "ad18fea69141759c",
    },
    {
      apiKey: "efc9bcbf-6951-436a-8694-c13cc6f30913",
      deviceId: "ad18fea69141759c",
    }
  ]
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
  occupied: true,
  gender: "male",
  physician: { name: "Dr. Abdulrahman Abdulhalim", specialty: "Internal Medicine" },
};

async function getJson(path: string, apiKey: string): Promise<any> {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${CARESIGN.baseUrl}${path}${sep}apikey=${apiKey}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

async function getDeviceForConfig(config: { apiKey: string; deviceId: string }): Promise<any | null> {
  const devices = await getJson("/caresign/curd/", config.apiKey);
  return devices.find((d: any) => d.device_id === config.deviceId) || null;
}

// NOTE A: receiver is keyed by reference_id, but the tablet only knows room/bed.
// This reads the link from admit_data. CONFIRM the real field and update here.
function resolveReferenceId(device: any): string | number | null {
  const a = device?.admit_data;
  if (!a) return null;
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
  let lastError: any = null;

  for (const config of CARESIGN.configs) {
    try {
      const device = await getDeviceForConfig(config);
      if (!device) continue;

      const room = device.room_no || FALLBACK.room;
      const roomType = device.caresign_type?.caresign_type || FALLBACK.roomType;

      const refId = resolveReferenceId(device);
      if (refId == null) return { room, roomType, occupied: false, gender: null, physician: null };

      let physician: SignageData["physician"] = null;
      let gender: SignageData["gender"] = null;
      let occupied = true;
      try {
        const adm = await getJson(`/hl7/httpreceiver/?reference_id=${refId}&attributes=${ATTRS}`, config.apiKey);
        if (isDischarge(adm.mh_message_type)) occupied = false;
        if (occupied) {
          physician = formatDoctor(adm.pv_attending_doctor);
          gender = toGender(adm.pid_administrative_sex);
        }
      } catch (e) {
        console.warn("[caresign] admission fetch failed", e);
      }
      return { room, roomType, occupied, gender, physician };
    } catch (e) {
      lastError = e;
      console.warn(`[caresign] config with apiKey ${config.apiKey} failed:`, e);
    }
  }

  if (lastError) {
    throw lastError;
  }
  return FALLBACK;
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
