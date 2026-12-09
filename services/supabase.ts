import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { getLocalDoctor } from '@/data/localDoctors';

// Read from .env (see .env.example). Never commit real keys.
const SUPABASE_URL      = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('[Monjed] Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — copy .env.example to .env');
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage:            AsyncStorage,
    autoRefreshToken:   true,
    persistSession:     true,
    detectSessionInUrl: false,
  },
});

// ── Types ──────────────────────────────────────────────────────

export type Profile = {
  id:                   string;
  first_name:           string;
  last_name:            string;
  patient_id:           string;
  phone:                string;
  date_of_birth:        string;
  gender:               string;
  nationality:          string;
  marital_status:       string;
  blood_type:           string;
  city:                 string;
  height:               number;
  weight:               number;
  chronic_conditions:   string;
  allergies:            string;
  current_medications:  string;
  insurance_id:         string;
  smoking_status:       string;
  past_surgeries:       string;
  family_history:       string;
  medical_notes:        string;
};

export type EmergencyContact = {
  id:         string;
  user_id:    string;
  name:       string;
  phone:      string;
  relation:   string;
  is_primary: boolean;
};

export type AIChat = {
  id:         string;
  user_id:    string;
  title:      string;
  messages:   { role: string; text: string; time: string }[];
  created_at: string;
  updated_at: string;
};

export type Doctor = {
  id:              string;
  user_id:         string;
  full_name:       string;
  full_name_en:    string | null;
  full_name_fr:    string | null;
  specialty:       string;
  specialty_en:    string | null;
  specialty_fr:    string | null;
  hospital:        string;
  hospital_en:     string | null;
  hospital_fr:     string | null;
  phone:           string;
  bio:             string;
  avatar_url:      string | null;
  rating:          number;
  experience:      number;
  price:           number;
  is_available:    boolean;
  reviews_count:   number;
  avatar_color:    string;
  specializations: string[];
  qualifications:  string[];
  created_at:      string;
};

export type Appointment = {
  id:               string;
  doctor_id:        string;
  patient_id:       string;
  appointment_date: string;
  appointment_time: string;
  type:             string;
  status:           string;
  notes:            string;
  created_at:       string;
};

export type DoctorSchedule = {
  id:            string;
  doctor_id:     string;
  day_of_week:   number;
  start_time:    string;
  end_time:      string;
  slot_duration: number;
  is_available:  boolean;
  is_active:     boolean;
  /** JSON array of { start, end } — blocks only those intervals, not the whole day */
  timeoff_periods?: { start: string; end: string }[] | null;
  /** Legacy single vacation window (migrated to timeoff_periods) */
  timeoff_start?: string | null;
  timeoff_end?:   string | null;
};

// ── Localization helper ────────────────────────────────────────
// Usage: localized(doctor, 'full_name', lang)
// Returns the translated field if available, falls back to Arabic

export function localized(
  doctor: Doctor,
  field: 'full_name' | 'specialty' | 'hospital' | 'bio',
  lang: string,
): string {
  type TranslationMap = Partial<Record<'en' | 'fr', string | null>>;
  const translations: Record<typeof field, TranslationMap> = {
    full_name: { en: doctor.full_name_en, fr: doctor.full_name_fr },
    specialty:  { en: doctor.specialty_en, fr: doctor.specialty_fr },
    hospital:  { en: doctor.hospital_en,  fr: doctor.hospital_fr  },
    bio:       {},
  };
  if (lang === 'en' || lang === 'fr') return translations[field][lang] || doctor[field] || '';
  return doctor[field] || '';
}

// ── Profile helpers ────────────────────────────────────────────

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) return null;
  return data;
}

export async function upsertProfile(profile: Partial<Profile> & { id: string }) {
  const { error } = await supabase
    .from('profiles').upsert({ ...profile, updated_at: new Date().toISOString() });
  return !error;
}

// ── Emergency contacts ─────────────────────────────────────────

export async function getEmergencyContacts(userId: string): Promise<EmergencyContact[]> {
  const { data, error } = await supabase
    .from('emergency_contacts').select('*')
    .eq('user_id', userId).order('is_primary', { ascending: false });
  if (error) return [];
  return data ?? [];
}

export async function addEmergencyContact(
  userId: string, contact: { name: string; phone: string; relation: string; is_primary?: boolean }
) {
  const { data, error } = await supabase
    .from('emergency_contacts').insert({ user_id: userId, ...contact }).select().single();
  if (error) return null;
  return data;
}

export async function deleteEmergencyContact(id: string) {
  const { error } = await supabase.from('emergency_contacts').delete().eq('id', id);
  return !error;
}

// ── AI chats ───────────────────────────────────────────────────

export async function getAIChats(userId: string): Promise<AIChat[]> {
  const { data, error } = await supabase
    .from('ai_chats').select('*')
    .eq('user_id', userId).order('updated_at', { ascending: false }).limit(10);
  if (error) return [];
  return data ?? [];
}

export async function saveAIChat(
  userId: string,
  chatId: string | null,
  title: string,
  messages: { role: string; text: string; time: string }[]
): Promise<string | null> {
  if (chatId) {
    const { error } = await supabase.from('ai_chats').update({
      messages, title, updated_at: new Date().toISOString(),
    }).eq('id', chatId);
    if (error) return null;
    return chatId;
  } else {
    const { data, error } = await supabase.from('ai_chats').insert({
      user_id: userId, title, messages,
    }).select('id').single();
    if (error) return null;
    return data?.id ?? null;
  }
}

export async function deleteAIChat(id: string) {
  const { error } = await supabase.from('ai_chats').delete().eq('id', id);
  return !error;
}

// ── Doctors ────────────────────────────────────────────────────

export async function getDoctors(): Promise<Doctor[]> {
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .order('rating', { ascending: false });
  // Only doctors stored in Supabase are listed: they are the ones that can really be booked.
  if (error) return [];
  return data ?? [];
}

export async function getDoctorById(id: string): Promise<Doctor | null> {
  const local = getLocalDoctor(id);
  if (local) return local as Doctor;
  const { data, error } = await supabase
    .from('doctors')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) return null;
  return data;
}

// ── Patient identity ───────────────────────────────────────────

export async function getMyPatientId(): Promise<string | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from('patients')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (error || !data) return null;
  return data.id;
}

// ── Appointments (patient side) ────────────────────────────────

export async function getNextAppointment(patientId: string) {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('appointments')
    .select('*, doctor:doctors(id, full_name, full_name_en, full_name_fr, specialty, specialty_en, specialty_fr, avatar_color, avatar_url, rating)')
    .eq('patient_id', patientId)
    .gte('appointment_date', today)
    .in('status', ['pending', 'confirmed'])
    .order('appointment_date', { ascending: true })
    .order('appointment_time', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return data;
}

// ── Doctor schedule ────────────────────────────────────────────

export async function getDoctorSchedule(doctorId: string): Promise<DoctorSchedule[]> {
  const { data, error } = await supabase
    .from('doctor_schedule')
    .select('*')
    .eq('doctor_id', doctorId)
    .eq('is_active', true);
  if (error) return [];
  return data ?? [];
}