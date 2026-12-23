// Links the clinic screen to the doctor's page, which the Android app serves on the local network.
// In a plain browser there is no app, so these calls do nothing.

export type VisitPhase = "free" | "called" | "inside" | "overtime";
export type DoctorAction = "call" | "enter" | "finish";

export type SignState =
  | { screen: "room" | "no-doctor" }
  | { screen: "clinic"; phase: VisitPhase; number: string; next: string };

interface AppBridge {
  state?: (json: string) => void;
  remoteUrl?: () => string;
}

function bridge(): AppBridge | undefined {
  return (window as unknown as { CareSignLed?: AppBridge }).CareSignLed;
}

export function reportSignState(state: SignState): void {
  try {
    bridge()?.state?.(JSON.stringify(state));
  } catch (e) {
    console.warn("[caresign] state not reported", e);
  }
}

/** True inside the Android app, which serves the doctor's page to other devices. */
export function servesDoctorPage(): boolean {
  return typeof bridge()?.remoteUrl === "function";
}

/** The address of the doctor's page, or "" when the panel has no network. */
export function doctorPageUrl(): string {
  try {
    return bridge()?.remoteUrl?.() ?? "";
  } catch {
    return "";
  }
}

interface ActionWindow {
  clinicAction?: (action: DoctorAction) => void;
}

export function runDoctorAction(action: DoctorAction): void {
  (window as unknown as ActionWindow).clinicAction?.(action);
}

/** The Android app calls window.clinicAction when the doctor presses a button. */
export function onDoctorAction(handler: (action: DoctorAction) => void): () => void {
  const w = window as unknown as ActionWindow;
  w.clinicAction = handler;
  return () => {
    if (w.clinicAction === handler) delete w.clinicAction;
  };
}

/** "27" -> "28", "A09" -> "A10". A ticket without a number at its end stays as it is. */
export function nextTicket(ticket: string): string {
  return ticket.replace(/\d+$/, (n) => String(Number(n) + 1).padStart(n.length, "0"));
}
