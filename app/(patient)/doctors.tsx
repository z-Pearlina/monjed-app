import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  ScrollView, StatusBar, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  ArrowLeft, Search, Star, MapPin,
  Clock, ChevronLeft, SlidersHorizontal,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useI18n } from '@/hooks/useI18n';
import { Colors } from '@/constants/colors';
import { Fonts } from '@/constants/fonts';
import { getDoctors, localized, type Doctor } from '@/services/supabase';
import { rs } from '@/utils/responsive';
import { getAvatarColor, getInitials } from '@/utils/doctorUtils';

/* ── Doctor card ────────────────────────────────────────────── */
function DoctorCard({ doctor }: { doctor: Doctor }) {
  const { t, isRTL, lang } = useI18n();
  const color = getAvatarColor(doctor);
  const [imgError, setImgError] = React.useState(false);

  const name      = localized(doctor, 'full_name', lang);
  const specialty = localized(doctor, 'specialty', lang);
  const hospital  = localized(doctor, 'hospital', lang);

  return (
    <TouchableOpacity
      onPress={() => router.push(`/(patient)/doctor/${doctor.id}` as any)}
      activeOpacity={0.82}
      style={{
        backgroundColor: Colors.white,
        borderRadius: 18,
        marginHorizontal: 16,
        marginBottom: 12,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 10,
        elevation: 3,
        borderWidth: 1,
        borderColor: Colors.cardBorder,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>

        {/* ── Avatar ── */}
        <View style={{
          width: rs(68), height: rs(68), borderRadius: rs(34),
          backgroundColor: color + '18',
          alignItems: 'center', justifyContent: 'center',
          borderWidth: 2, borderColor: color + '35',
          flexShrink: 0, overflow: 'hidden',
        }}>
          {doctor.avatar_url && !imgError ? (
            <Image source={{ uri: doctor.avatar_url }} style={{ width: rs(68), height: rs(68), borderRadius: rs(34) }} contentFit="cover" onError={() => setImgError(true)} />
          ) : (
            <Text style={{ fontFamily: Fonts.black, fontSize: 26, color }}>
              {getInitials(name)}
            </Text>
          )}
        </View>

        {/* ── Info ── */}
        <View style={{ flex: 1 }}>

          {/* Name + available badge */}
          <View style={{
            flexDirection: isRTL ? 'row' : 'row-reverse',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 3,
          }}>
            {/* Available badge */}
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 4,
              backgroundColor: doctor.is_available ? '#DCFCE7' : '#FEE2E2',
              borderRadius: 20, paddingHorizontal: 8, paddingVertical: 3,
            }}>
              <View style={{
                width: 6, height: 6, borderRadius: 3,
                backgroundColor: doctor.is_available ? '#16A34A' : '#DC2626',
              }} />
              <Text style={{
                fontFamily: Fonts.semiBold, fontSize: 10,
                color: doctor.is_available ? '#16A34A' : '#DC2626',
              }}>
                {doctor.is_available ? t('doctors.available_today') : t('doctors.not_available')}
              </Text>
            </View>

            {/* Name */}
            <Text style={{
              fontFamily: Fonts.bold, fontSize: 15,
              color: Colors.textDark,
              textAlign: isRTL ? 'right' : 'left',
              flex: 1,
              marginLeft: isRTL ? 8 : 0,
              marginRight: isRTL ? 0 : 8,
            }}>
              {name}
            </Text>
          </View>

          {/* Specialty */}
          <Text style={{
            fontFamily: Fonts.semiBold, fontSize: 12,
            color: Colors.primary,
            textAlign: isRTL ? 'right' : 'left',
            marginBottom: 4,
          }}>
            {specialty}
          </Text>

          {/* Hospital */}
          <View style={{
            flexDirection: isRTL ? 'row' : 'row-reverse',
            justifyContent: 'flex-end',
            alignItems: 'center', gap: 4, marginBottom: 10,
          }}>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 11, color: Colors.textMuted }}>
              {hospital}
            </Text>
            <MapPin size={11} color={Colors.textMuted} strokeWidth={2} />
          </View>

          {/* Stats row */}
          <View style={{
            flexDirection: 'row', justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 10,
            borderTopWidth: 1, borderTopColor: Colors.cardBorder,
          }}>
            {/* Price */}
            <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: Colors.textMuted }}>
                {t('doctors.consult_price')}
              </Text>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.primary }}>
                {(doctor.price || 0).toLocaleString()} {t('doctors.currency')}
              </Text>
            </View>

            {/* Experience */}
            <View style={{ alignItems: 'center' }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: Colors.textMuted }}>
                {t('doctors.experience')}
              </Text>
              <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.textDark }}>
                {doctor.experience || 0} {t('doctors.experience_years')}
              </Text>
            </View>

            {/* Rating */}
            <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={{ fontFamily: Fonts.regular, fontSize: 10, color: Colors.textMuted }}>
                {t('doctors.rating')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontFamily: Fonts.bold, fontSize: 13, color: Colors.textDark }}>
                  {(doctor.rating || 0).toFixed(1)}
                </Text>
                <Star size={12} color="#F59E0B" fill="#F59E0B" />
              </View>
            </View>
          </View>
        </View>
      </View>

      {/* Book button */}
      <TouchableOpacity
        onPress={() => router.push(`/(patient)/doctor/${doctor.id}` as any)}
        activeOpacity={0.85}
        disabled={!doctor.is_available}
        style={{
          marginTop: 12,
          backgroundColor: doctor.is_available ? Colors.primary : Colors.bgMint,
          borderRadius: 12,
          paddingVertical: 10,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <ChevronLeft size={16} color={doctor.is_available ? Colors.white : Colors.textMuted} strokeWidth={2.5} />
        <Text style={{
          fontFamily: Fonts.semiBold, fontSize: 13,
          color: doctor.is_available ? Colors.white : Colors.textMuted,
        }}>
          {doctor.is_available ? t('doctors.book_appt') : t('doctors.unavailable_now')}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

/* ── Main screen ────────────────────────────────────────────── */
export default function DoctorsScreen() {
  const { t, isRTL, lang } = useI18n();
  const [search, setSearch]                   = useState('');
  const [activeSpecialty, setActiveSpecialty]  = useState('all');
  const [doctors, setDoctors]                 = useState<Doctor[]>([]);
  const [loading, setLoading]                 = useState(true);

  useEffect(() => {
    getDoctors()
      .then(setDoctors)
      .finally(() => setLoading(false));
  }, []);

  /* Build specialty chips from real data (localized) */
  const specialtyChips = useMemo(() => {
    const unique = [...new Set(doctors.map(d => localized(d, 'specialty', lang)).filter(Boolean))];
    return [{ key: 'all', label: t('spec.all') }, ...unique.map(s => ({ key: s, label: s }))];
  }, [doctors, t, lang]);

  const filtered = useMemo(() => {
    return doctors.filter(d => {
      const q = search.toLowerCase();
      const dName      = localized(d, 'full_name', lang).toLowerCase();
      const dSpecialty = localized(d, 'specialty', lang).toLowerCase();
      const dHospital  = localized(d, 'hospital', lang).toLowerCase();
      const matchesSearch = !q
        || dName.includes(q)
        || dSpecialty.includes(q)
        || dHospital.includes(q);
      const matchesSpecialty = activeSpecialty === 'all' || localized(d, 'specialty', lang) === activeSpecialty;
      return matchesSearch && matchesSpecialty;
    });
  }, [search, activeSpecialty, doctors, lang]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.bgLight }} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={Colors.white} />

      {/* ── Header ── */}
      <View style={{
        backgroundColor: Colors.white,
        paddingHorizontal: 20, paddingVertical: 14,
        flexDirection: 'row', alignItems: 'center',
        justifyContent: 'space-between',
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 8, elevation: 4,
      }}>
        <TouchableOpacity onPress={() => router.back()}>
          <ArrowLeft size={24} color={Colors.primary} strokeWidth={2.5} />
        </TouchableOpacity>
        <Text style={{ fontFamily: Fonts.black, fontSize: 17, color: '#000000' }}>
          {t('doctors.title')}
        </Text>
        <View style={{
          width: 38, height: 38, borderRadius: 12,
          backgroundColor: Colors.bgMint,
          alignItems: 'center', justifyContent: 'center',
        }}>
          <SlidersHorizontal size={18} color={Colors.primary} strokeWidth={2} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* ── Search ── */}
        <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 }}>
          <View style={{
            flexDirection: isRTL ? 'row' : 'row-reverse',
            alignItems: 'center',
            backgroundColor: Colors.white, borderRadius: 14,
            paddingHorizontal: 14, paddingVertical: 10,
            gap: 10, borderWidth: 1, borderColor: Colors.cardBorder,
            shadowColor: '#000', shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
          }}>
            <Search size={18} color={Colors.textMuted} strokeWidth={2} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('doctors.search_ph')}
              placeholderTextColor={Colors.textMuted}
              textAlign={isRTL ? 'right' : 'left'}
              style={{
                flex: 1, fontFamily: Fonts.regular,
                fontSize: 14, color: Colors.textDark,
              }}
            />
          </View>
        </View>

        {/* ── Specialty chips ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16, paddingBottom: 16, gap: 8,
            flexDirection: isRTL ? 'row-reverse' : 'row',
          }}
        >
          {specialtyChips.map(chip => {
            const active = activeSpecialty === chip.key;
            return (
              <TouchableOpacity
                key={chip.key}
                onPress={() => setActiveSpecialty(chip.key)}
                activeOpacity={0.8}
                style={{
                  paddingHorizontal: 16, paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: active ? Colors.primary : Colors.white,
                  borderWidth: 1.5,
                  borderColor: active ? Colors.primary : Colors.cardBorder,
                  shadowColor: active ? Colors.primary : '#000',
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: active ? 0.25 : 0.04,
                  shadowRadius: 6, elevation: active ? 4 : 1,
                }}
              >
                <Text style={{
                  fontFamily: Fonts.semiBold, fontSize: 13,
                  color: active ? Colors.white : Colors.textMuted,
                }}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Results count ── */}
        <View style={{
          paddingHorizontal: 16, marginBottom: 12,
          flexDirection: isRTL ? 'row' : 'row-reverse',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={14} color={Colors.textMuted} strokeWidth={2} />
            <Text style={{ fontFamily: Fonts.regular, fontSize: 12, color: Colors.textMuted }}>
              {t('doctors.next_available')}
            </Text>
          </View>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.textMuted }}>
            {filtered.length} {t('doctors.count')}
          </Text>
        </View>

        {/* ── Loading / Doctor cards ── */}
        {loading ? (
          <View style={{ alignItems: 'center', paddingTop: 60 }}>
            <ActivityIndicator size="large" color={Colors.primary} />
          </View>
        ) : filtered.length === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 60, gap: 12 }}>
            <Text style={{ fontSize: 48 }}>🔍</Text>
            <Text style={{ fontFamily: Fonts.bold, fontSize: 16, color: Colors.textDark }}>
              {t('doctors.no_results')}
            </Text>
            <Text style={{ fontFamily: Fonts.regular, fontSize: 13, color: Colors.textMuted }}>
              {t('doctors.no_results_sub')}
            </Text>
          </View>
        ) : (
          filtered.map(doc => <DoctorCard key={doc.id} doctor={doc} />)
        )}
      </ScrollView>
    </SafeAreaView>
  );
}