// Local doctors not stored in Supabase — merged into getDoctors() and getDoctorById() results.
// The Oran doctor appears on the map near Belgaid University at absolute coordinates.

export type LocalDoctor = {
  id: string;
  user_id: string;
  full_name: string;
  full_name_en: string | null;
  full_name_fr: string | null;
  specialty: string;
  specialty_en: string | null;
  specialty_fr: string | null;
  hospital: string;
  hospital_en: string | null;
  hospital_fr: string | null;
  phone: string;
  bio: string;
  bio_en: string | null;
  bio_fr: string | null;
  avatar_url: string | null;
  rating: number;
  experience: number;
  price: number;
  is_available: boolean;
  reviews_count: number;
  avatar_color: string;
  specializations: string[];
  specializations_en: string[] | null;
  specializations_fr: string[] | null;
  qualifications: string[];
  qualifications_en: string[] | null;
  qualifications_fr: string[] | null;
  created_at: string;
};

export const LOCAL_DOCTORS: LocalDoctor[] = [
  {
    id: 'local-oran-001',
    user_id: 'local',
    full_name: 'د. كريم بن طالب',
    full_name_en: 'Dr. Karim Bentaleb',
    full_name_fr: 'Dr. Karim Bentaleb',
    specialty: 'طب عام',
    specialty_en: 'General Medicine',
    specialty_fr: 'Médecine Générale',
    hospital: 'عيادة بلغيد – وهران',
    hospital_en: 'Belgaid Clinic – Oran',
    hospital_fr: 'Clinique Belgaid – Oran',
    phone: '+213 41 33 77 00',
    bio: 'طبيب عام بخبرة 12 سنة في وهران. متخصص في طب الأسرة والأمراض المزمنة. يستقبل في عيادته بجوار جامعة بلغيد، وهران.',
    bio_en: 'General practitioner with 12 years of experience in Oran. Specializes in family medicine and chronic disease management. Consults at his clinic near Belgaid University, Oran.',
    bio_fr: 'Médecin généraliste avec 12 ans d\'expérience à Oran. Spécialisé en médecine de famille et suivi des maladies chroniques. Consulte dans sa clinique près de l\'université Belgaid, à Oran.',
    avatar_url: null,
    rating: 4.6,
    experience: 12,
    price: 1500,
    is_available: true,
    reviews_count: 87,
    avatar_color: '#6366F1',
    specializations: ['طب الأسرة', 'الأمراض المزمنة', 'داء السكري والضغط'],
    specializations_en: ['Family Medicine', 'Chronic Diseases', 'Diabetes & Hypertension'],
    specializations_fr: ['Médecine de famille', 'Maladies chroniques', 'Diabète et hypertension'],
    qualifications: [
      'دكتوراه في الطب – جامعة وهران 1',
      'دبلوم الطب العام الشامل',
    ],
    qualifications_en: [
      'Doctor of Medicine – University of Oran 1',
      'Comprehensive General Practice Diploma',
    ],
    qualifications_fr: [
      'Doctorat en Médecine – Université d\'Oran 1',
      'Diplôme de Médecine Générale Complet',
    ],
    created_at: '2024-01-01T00:00:00.000Z',
  },
];

export function getLocalDoctor(id: string): LocalDoctor | undefined {
  return LOCAL_DOCTORS.find(d => d.id === id);
}
