import alagha from "../assets/clinic_doctor.png";
import alzahrani from "../assets/doctor_alzahrani.png";
import kari from "../assets/doctor_kari.png";
import placeholderMale from "../assets/doctor_placeholder_male.png";
import placeholderFemale from "../assets/doctor_placeholder_female.png";

/**
 * Doctors available for the Dallah clinic screen (Arabic + English).
 * To add a doctor: add an entry here. If the doctor has no photo yet, simply
 * leave `photo` out and set `gender` — the male/female placeholder is used.
 * (A real photo = background-removed PNG in src/assets.)
 */
export interface Doctor {
  id: string;
  gender: "male" | "female";
  name: string;         // Arabic name
  nameEn: string;       // English name
  specialty: string;    // Arabic specialty
  specialtyEn: string;  // English specialty
  department?: string;    // optional department line (Arabic), shown under the specialty
  departmentEn?: string;  // optional department line (English)
  photo?: string;       // optional — falls back to the placeholder for `gender`
}

export const DOCTORS: Doctor[] = [
  {
    id: "alagha",
    gender: "male",
    name: "بروفيسور عبد المعين الأغا",
    nameEn: "Prof. Abdulmoeen Al-Agha",
    specialty: "استشاري الغدد الصماء للأطفال",
    specialtyEn: "Consultant, Pediatric Endocrinology",
    photo: alagha,
  },
  {
    id: "alzahrani",
    gender: "male",
    name: "بروفيسور أحمد الزهراني",
    nameEn: "Prof. Ahmed Alzahrani",
    specialty: "استشاري طب الأطفال وأمراض الحساسية والمناعة لدى الأطفال",
    specialtyEn: "Consultant, Pediatrics, Allergy & Immunology",
    photo: alzahrani,
  },
  {
    id: "kari",
    gender: "female",
    name: "جميلة عبد العزيز قاري",
    nameEn: "Jameela Abdulaziz Kari",
    specialty: "استشارية أمراض الكلى لدى الأطفال",
    specialtyEn: "Consultant, Pediatric Nephrology",
    photo: kari,
  },
  {
    id: "alsayed",
    gender: "female",   // no photo yet -> female placeholder
    name: "هدى أنور السيد",
    nameEn: "Huda Anwar Al-Sayed",
    specialty: "استشاري الأنف والأذن والحنجرة وجراحات أورام الرأس والعنق والغدة الدرقية والترميم",
    specialtyEn: "Consultant, Ear, Nose & Throat, Head & Neck Oncologic Surgery, Thyroid Surgery and Reconstruction",
  },
  {
    id: "abusamaan",
    gender: "male",     // no photo yet -> male placeholder
    name: "مازن سمير أبو سمعان",
    nameEn: "Mazen Samir Abu Samaan",
    specialty: "استشاري طب الأمراض الباطنية",
    specialtyEn: "Consultant, Internal Medicine",
    department: "قسم طب الأمراض الباطنية العامة",
    departmentEn: "General Internal Medicine Department",
  },
];

/** Special selection: nobody is in the clinic right now. */
export const NO_DOCTOR = "none";

/** The doctor's photo, or the male/female placeholder when there is none. */
export function doctorPhoto(d: Doctor): string {
  return d.photo ?? (d.gender === "female" ? placeholderFemale : placeholderMale);
}
