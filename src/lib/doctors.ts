import alagha from "../assets/clinic_doctor.png";
import alzahrani from "../assets/doctor_alzahrani.png";
import kari from "../assets/doctor_kari.png";

/**
 * Doctors available for the Dallah clinic screen.
 * To add a doctor: drop a background-removed PNG in src/assets and add an entry here.
 */
export interface Doctor {
  id: string;
  name: string;       // Arabic name as shown on the screen
  specialty: string;  // Arabic specialty
  photo: string;
}

export const DOCTORS: Doctor[] = [
  {
    id: "alagha",
    name: "بروفيسور عبد المعين الأغا",
    specialty: "استشاري الغدد الصماء للأطفال",
    photo: alagha,
  },
  {
    id: "alzahrani",
    name: "أحمد الزهراني",
    specialty: "استشاري طب الأطفال وأمراض الحساسية والمناعة لدى الأطفال",
    photo: alzahrani,
  },
  {
    id: "kari",
    name: "جميلة عبد العزيز قاري",
    specialty: "استشارية أمراض الكلى لدى الأطفال",
    photo: kari,
  },
];

/** Special selection: nobody is in the clinic right now. */
export const NO_DOCTOR = "none";
