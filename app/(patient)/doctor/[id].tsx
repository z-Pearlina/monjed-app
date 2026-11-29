import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  StatusBar, Alert, Dimensions, ActivityIndicator, Modal,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft, Star, User, Activity, Award, Calendar,
  MapPin, Clock, MessageSquare, Send, Shield,
} from 'lucide-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useI18n } from '@/hooks/useI18n';
import { Colors } from '@/constants/colors';
import { Fonts } from '@/constants/fonts';
import { supabase, getDoctorById, getMyPatientId, localized, type Doctor } from '@/services/supabase';
import { rs } from '@/utils/responsive';
import { getAvatarColor, getInitials } from '@/utils/doctorUtils';

const { width: SW } = Dimensions.get('window');
const AVATAR_SIZE = rs(104);

function localizedArray(doctor: Doctor, field: string, lang: string): string[] {
  if (lang === 'en') return (doctor as any)[`${field}_en`] || (doctor as any)[field] || [];
  if (lang === 'fr') return (doctor as any)[`${field}_fr`] || (doctor as any)[field] || [];
  return (doctor as any)[field] || [];
}

/* ── Check if patient can rate ──────────────────────────────── */
async function checkCanRate(doctorId: string) {
  const patientId = await getMyPatientId();
  if (!patientId) return { canRate: false, appointmentId: null as string | null, patientId: null as string | null };

  // Also check appointments where user might be under a different patient record
  const { data: allPatientIds } = await supabase
    .from('patients')
    .select('id')
    .or(`user_id.eq.${(await supabase.auth.getUser()).data.user?.id}`);

  const pids = allPatientIds?.map(p => p.id) || [patientId];

  const { data: appts } = await supabase
    .from('appointments').select('id, patient_id')
    .eq('doctor_id', doctorId).in('patient_id', pids).eq('status', 'completed');

  if (!appts?.length) return { canRate: false, appointmentId: null as string | null, patientId: null as string | null };

  const { data: reviews } = await supabase
    .from('reviews').select('appointment_id')
    .in('appointment_id', appts.map(a => a.id));
  const reviewed = new Set((reviews || []).map(r => r.appointment_id));
  const unreviewed = appts.find(a => !reviewed.has(a.id));
  return unreviewed
    ? { canRate: true, appointmentId: unreviewed.id, patientId: unreviewed.patient_id }
    : { canRate: false, appointmentId: null as string | null, patientId: null as string | null };
}

/* ── Fetch / Submit reviews ─────────────────────────────────── */
async function fetchReviews(doctorId: string) {
  const { data } = await supabase
    .from('reviews')
    .select('id, rating, comment, created_at, patients(full_name)')
    .eq('doctor_id', doctorId)
    .order('created_at', { ascending: false })
    .limit(5);
  return data || [];
}

async function submitReview(
  doctorId: string, appointmentId: string, patientId: string, rating: number, comment: string,
) {
  const { error } = await supabase.from('reviews').insert({
    doctor_id: doctorId, patient_id: patientId,
    appointment_id: appointmentId, rating, comment: comment || null,
  });
  if (error) return false;
  return true;
}

/* ══════════════════════════════════════════════════════════════
   UI COMPONENTS
   ══════════════════════════════════════════════════════════════ */

/* ── Stats Card ─────────────────────────────────────────────── */
function StatsCard({
  rating, experience, reviews,
  ratingLabel, expLabel, reviewsLabel, isRTL,
}: {
  rating: number; experience: number; reviews: number;
  ratingLabel: string; expLabel: string; reviewsLabel: string;
  isRTL: boolean;
}) {
  const stats = [
    {
      icon: Star, value: rating.toFixed(1), label: ratingLabel,
      iconColor: '#F59E0B', iconBg: '#FEF3C7', filled: true,
    },
    {
      icon: Clock, value: `${experience}`, label: expLabel,
      iconColor: Colors.primaryDark, iconBg: Colors.bgMint, filled: false,
    },
    {
      icon: MessageSquare, value: `${reviews}`, label: reviewsLabel,
      iconColor: Colors.primary, iconBg: Colors.bgMint, filled: false,
    },
  ];
  const displayStats = isRTL ? [...stats].reverse() : stats;

  return (
    <View style={{
      flexDirection: 'row',
      backgroundColor: Colors.white,
      marginHorizontal: rs(20),
      marginTop: -rs(28),
      borderRadius: rs(22),
      paddingVertical: rs(16),
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      shadowColor: Colors.primaryDark,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.13, shadowRadius: 18, elevation: 10,
    }}>
      {displayStats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <React.Fragment key={stat.label}>
            {index > 0 && (
              <View style={{
                width: 1, backgroundColor: Colors.cardBorder, marginVertical: rs(6),
              }} />
            )}
            <View style={{ flex: 1, alignItems: 'center', gap: rs(5) }}>
              <View style={{
                width: rs(40), height: rs(40), borderRadius: rs(13),
                backgroundColor: stat.iconBg,
                alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon
                  size={rs(17)} color={stat.iconColor} strokeWidth={1.8}
                  fill={stat.filled ? stat.iconColor : 'transparent'}
                />
              </View>
              <Text style={{
                fontFamily: Fonts.black, fontSize: rs(19),
                color: Colors.textDark, lineHeight: rs(23),
              }}>
                {stat.value}
              </Text>
              <Text style={{
                fontFamily: Fonts.regular, fontSize: rs(10), color: Colors.textMuted,
              }}>
                {stat.label}
              </Text>
            </View>
          </React.Fragment>
        );
      })}
    </View>
  );
}

/* ── Section Card ───────────────────────────────────────────── */
/*
 * No left-border accents, no foreign palette colours.
 * Every section uses Colors.bgMint + Colors.primary for its icon,
 * giving the whole screen a unified teal identity.
 */
function SectionCard({
  icon: Icon, title, children,
}: {
  icon: any; title: string; children: React.ReactNode;
}) {
  const { isRTL } = useI18n();
  return (
    <View style={{
      backgroundColor: Colors.white,
      marginHorizontal: rs(16),
      borderRadius: rs(20),
      marginBottom: rs(12),
      borderWidth: 1,
      borderColor: Colors.cardBorder,
      shadowColor: Colors.primary,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.07, shadowRadius: 10, elevation: 2,
    }}>
      <View style={{ padding: rs(18) }}>
        {/* Header row */}
        <View style={{
          flexDirection: isRTL ? 'row-reverse' : 'row',
          alignItems: 'center', gap: rs(10), marginBottom: rs(14),
        }}>
          <View style={{
            width: rs(38), height: rs(38), borderRadius: rs(12),
            backgroundColor: Colors.bgMint,
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon size={rs(18)} color={Colors.primary} strokeWidth={2} />
          </View>
          <Text style={{
            fontFamily: Fonts.bold, fontSize: rs(15), color: Colors.textDark,
            flex: 1, textAlign: isRTL ? 'right' : 'left',
          }}>
            {title}
          </Text>
        </View>
        {children}
      </View>
    </View>
  );
}

/* ── Rating Stars ───────────────────────────────────────────── */
function RatingStars({
  value, onChange, size = 36,
}: {
  value: number; onChange?: (v: number) => void; size?: number;
}) {
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.2 }}>
      {[1, 2, 3, 4, 5].map(i => (
        <TouchableOpacity
          key={i} disabled={!onChange}
          onPress={() => onChange?.(i)} activeOpacity={0.7}
        >
          <Star
            size={size} color="#F59E0B"
            fill={i <= value ? '#F59E0B' : 'transparent'}
            strokeWidth={1.5}
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

/* ── Review Card ────────────────────────────────────────────── */
function ReviewCard({ review, isRTL }: { review: any; isRTL: boolean }) {
  const patientName = review.patients?.full_name || '—';
  const initial = patientName.replace(/^(د\.|Dr\.?)\s*/i, '').trim().charAt(0) || '?';
  const locale = isRTL ? 'ar-DZ' : 'fr-FR';
  const date = new Date(review.created_at).toLocaleDateString(locale, {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <View style={{
      backgroundColor: Colors.bgLight,
      borderRadius: rs(16), padding: rs(14), marginBottom: rs(10),
      borderWidth: 1, borderColor: Colors.cardBorder,
    }}>
      {/* Author */}
      <View style={{
        flexDirection: isRTL ? 'row-reverse' : 'row',
        alignItems: 'center', gap: rs(10), marginBottom: rs(8),
      }}>
        <View style={{
          width: rs(38), height: rs(38), borderRadius: rs(19),
          backgroundColor: Colors.bgMint,
          alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Text style={{
            fontFamily: Fonts.bold, fontSize: rs(16), color: Colors.primaryDark,
          }}>
            {initial}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{
            fontFamily: Fonts.bold, fontSize: rs(13), color: Colors.textDark,
            textAlign: isRTL ? 'right' : 'left',
          }}>
            {patientName}
          </Text>
          <Text style={{
            fontFamily: Fonts.regular, fontSize: rs(10), color: Colors.textMuted,
            textAlign: isRTL ? 'right' : 'left',
          }}>
            {date}
          </Text>
        </View>
      </View>
      {/* Stars */}
      <View style={{
        flexDirection: 'row', gap: 2, marginBottom: rs(6),
        justifyContent: isRTL ? 'flex-end' : 'flex-start',
      }}>
        {[1, 2, 3, 4, 5].map(i => (
          <Star
            key={i} size={rs(12)} color="#F59E0B"
            fill={i <= review.rating ? '#F59E0B' : 'transparent'}
            strokeWidth={1.5}
          />
        ))}
      </View>
      {review.comment ? (
        <Text style={{
          fontFamily: Fonts.regular, fontSize: rs(12), lineHeight: rs(20),
          color: Colors.textMuted, textAlign: isRTL ? 'right' : 'left',
        }}>
          {review.comment}
        </Text>
      ) : null}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   MAIN SCREEN
   ══════════════════════════════════════════════════════════════ */
export default function DoctorDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets  = useSafeAreaInsets();
  const { t, isRTL, lang } = useI18n();

  const [doctor,     setDoctor]     = useState<Doctor | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [reviews,    setReviews]    = useState<any[]>([]);
  const [canRate,    setCanRate]    = useState(false);
  const [rateApptId, setRateApptId] = useState<string | null>(null);
  const [ratePatientId, setRatePatientId] = useState<string | null>(null);
  const [showRating, setShowRating] = useState(false);
  const [stars,      setStars]      = useState(0);
  const [comment,    setComment]    = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgError,   setImgError]   = useState(false);

  useEffect(() => {
    if (!id) return;
    getDoctorById(id).then(d => { setDoctor(d); setLoading(false); });
    fetchReviews(id).then(setReviews);
    checkCanRate(id).then(r => { setCanRate(r.canRate); setRateApptId(r.appointmentId); setRatePatientId(r.patientId); });
  }, [id]);

  const handleSubmitReview = useCallback(async () => {
    if (stars === 0 || !rateApptId || !ratePatientId || !id) return;
    setSubmitting(true);
    const ok = await submitReview(id, rateApptId, ratePatientId, stars, comment);
    setSubmitting(false);
    if (ok) {
      setShowRating(false); setCanRate(false); setStars(0); setComment('');
      getDoctorById(id).then(setDoctor);
      fetchReviews(id).then(setReviews);
      Alert.alert('✅', t('doctor.review_thanks'));
    }
  }, [stars, comment, rateApptId, ratePatientId, id, t]);

  /* ── Loading / Not found ── */
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bgLight, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  if (!doctor) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bgLight, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <Text style={{ fontFamily: Fonts.bold, fontSize: rs(16), color: Colors.textDark }}>
          {t('doctors.no_results')}
        </Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={{ fontFamily: Fonts.semiBold, fontSize: rs(14), color: Colors.primary }}>
            {isRTL ? '→' : '←'} {t('common.back')}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const name      = localized(doctor, 'full_name', lang);
  const specialty = localized(doctor, 'specialty', lang);
  const hospital  = localized(doctor, 'hospital', lang);
  const bio       = localized(doctor, 'bio', lang);
  const specs     = localizedArray(doctor, 'specializations', lang);
  const quals     = localizedArray(doctor, 'qualifications', lang);
  const initials  = getInitials(name);

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bgLight }}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + rs(110) }}
      >

        {/* ══════════════════════════════════════
            TEAL GRADIENT HEADER
            Replaces the full-bleed photo + dark overlay.
            The photo lives inside a floating ring avatar
            so the app palette is always in full control.
            ══════════════════════════════════════ */}
        <LinearGradient
          colors={[Colors.primaryDark, Colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingBottom: rs(46) }}
        >
          {/* ── Top bar: back / verified ── */}
          <View style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingHorizontal: rs(20),
            paddingTop: insets.top + rs(12),
            marginBottom: rs(28),
          }}>
            {/* Back button */}
            <TouchableOpacity
              onPress={() => router.back()}
              style={{
                width: rs(42), height: rs(42), borderRadius: rs(14),
                backgroundColor: 'rgba(255,255,255,0.22)',
                alignItems: 'center', justifyContent: 'center',
              }}
            >
              <View style={isRTL ? { transform: [{ scaleX: -1 }] } : undefined}>
                <ArrowLeft size={rs(20)} color={Colors.white} strokeWidth={2.5} />
              </View>
            </TouchableOpacity>

            {/* Verified badge */}
            <View style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center', gap: rs(5),
              backgroundColor: 'rgba(255,255,255,0.22)',
              borderRadius: rs(20),
              paddingHorizontal: rs(12), paddingVertical: rs(7),
            }}>
              <Shield size={rs(13)} color={Colors.white} strokeWidth={2.5} />
              <Text style={{ fontFamily: Fonts.bold, fontSize: rs(11), color: Colors.white }}>
                {t('doctor.verified')}
              </Text>
            </View>
          </View>

          {/* ── Circular avatar (the signature element) ── */}
          {/*
            Three-layer ring: outer glow → white border → photo/initials.
            Feels premium without relying on any photo quality or composition.
          */}
          <View style={{ alignItems: 'center', marginBottom: rs(18) }}>
            {/* Outer soft glow ring */}
            <View style={{
              width: AVATAR_SIZE + rs(24),
              height: AVATAR_SIZE + rs(24),
              borderRadius: (AVATAR_SIZE + rs(24)) / 2,
              backgroundColor: 'rgba(255,255,255,0.18)',
              alignItems: 'center', justifyContent: 'center',
            }}>
              {/* Solid white border ring */}
              <View style={{
                width: AVATAR_SIZE + rs(8),
                height: AVATAR_SIZE + rs(8),
                borderRadius: (AVATAR_SIZE + rs(8)) / 2,
                backgroundColor: Colors.white,
                alignItems: 'center', justifyContent: 'center',
                shadowColor: Colors.primaryDark,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.25, shadowRadius: 12, elevation: 8,
              }}>
                {/* Photo or initials */}
                <View style={{
                  width: AVATAR_SIZE, height: AVATAR_SIZE,
                  borderRadius: AVATAR_SIZE / 2,
                  overflow: 'hidden',
                  backgroundColor: Colors.bgMint,
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {doctor.avatar_url && !imgError ? (
                    <Image
                      source={{ uri: doctor.avatar_url }}
                      style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
                      contentFit="cover"
                      onError={() => setImgError(true)}
                    />
                  ) : (
                    <Text style={{
                      fontFamily: Fonts.black, fontSize: rs(42), color: Colors.primary,
                    }}>
                      {initials}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          </View>

          {/* ── Doctor info (centred under avatar) ── */}
          <View style={{ alignItems: 'center', paddingHorizontal: rs(24) }}>
            <Text style={{
              fontFamily: Fonts.black, fontSize: rs(23), color: Colors.white,
              textAlign: 'center', lineHeight: rs(29), letterSpacing: -0.3,
            }}>
              {name}
            </Text>
            <Text style={{
              fontFamily: Fonts.semiBold, fontSize: rs(14),
              color: 'rgba(255,255,255,0.82)',
              marginTop: rs(5), textAlign: 'center',
            }}>
              {specialty}
            </Text>
            <View style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center', gap: rs(4), marginTop: rs(8),
            }}>
              <MapPin size={rs(12)} color="rgba(255,255,255,0.60)" strokeWidth={2} />
              <Text style={{
                fontFamily: Fonts.regular, fontSize: rs(12),
                color: 'rgba(255,255,255,0.60)',
              }}>
                {hospital}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* ══ STATS CARD — floats over the gradient bottom ══ */}
        <StatsCard
          rating={doctor.rating || 0}
          experience={doctor.experience || 0}
          reviews={doctor.reviews_count || 0}
          ratingLabel={t('doctors.rating')}
          expLabel={t('doctors.experience_years')}
          reviewsLabel={t('doctor.rating_label')}
          isRTL={isRTL}
        />

        {/* ══ AVAILABILITY ══ */}
        <View style={{ marginHorizontal: rs(16), marginTop: rs(14), marginBottom: rs(14) }}>
          <View style={{
            flexDirection: 'row', alignItems: 'center',
            justifyContent: 'center', gap: rs(8),
            backgroundColor: doctor.is_available
              ? Colors.bgMint
              : Colors.sos + '18',
            borderRadius: rs(16), paddingVertical: rs(13),
            borderWidth: 1.5,
            borderColor: doctor.is_available
              ? Colors.primary + '55'
              : Colors.sos + '60',
          }}>
            <View style={{
              width: rs(8), height: rs(8), borderRadius: rs(4),
              backgroundColor: doctor.is_available ? Colors.primaryDark : Colors.sos,
            }} />
            <Text style={{
              fontFamily: Fonts.bold, fontSize: rs(14),
              color: doctor.is_available ? Colors.primaryDark : Colors.sosDark,
            }}>
              {doctor.is_available
                ? t('doctors.available_today')
                : t('doctors.not_available')}
            </Text>
          </View>
        </View>

        {/* ══ ABOUT ══ */}
        {bio ? (
          <SectionCard icon={User} title={t('doctor.about')}>
            <Text style={{
              fontFamily: Fonts.regular, fontSize: rs(13.5), lineHeight: rs(23),
              color: Colors.textMuted, textAlign: isRTL ? 'right' : 'left',
            }}>
              {bio}
            </Text>
          </SectionCard>
        ) : null}

        {/* ══ SPECIALIZATIONS ══ */}
        {specs.length > 0 && (
          <SectionCard icon={Activity} title={t('doctor.specializations')}>
            <View style={{
              flexDirection: 'row', flexWrap: 'wrap', gap: rs(8),
              justifyContent: isRTL ? 'flex-end' : 'flex-start',
            }}>
              {specs.map((spec, i) => (
                <View key={i} style={{
                  borderRadius: rs(20), paddingHorizontal: rs(14), paddingVertical: rs(7),
                  // First chip: solid primary; rest: soft mint with teal border
                  backgroundColor: i === 0 ? Colors.primary : Colors.bgMint,
                  borderWidth: i === 0 ? 0 : 1.5,
                  borderColor: Colors.primary + '55',
                }}>
                  <Text style={{
                    fontFamily: Fonts.semiBold, fontSize: rs(12),
                    color: i === 0 ? Colors.white : Colors.primaryDark,
                  }}>
                    {spec}
                  </Text>
                </View>
              ))}
            </View>
          </SectionCard>
        )}

        {/* ══ QUALIFICATIONS ══ */}
        {quals.length > 0 && (
          <SectionCard icon={Award} title={t('doctor.qualifications')}>
            <View style={{ gap: rs(12) }}>
              {quals.map((qual, i) => (
                <View key={i} style={{
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  alignItems: 'flex-start', gap: rs(10),
                }}>
                  {/* Teal dot instead of amber */}
                  <View style={{
                    width: rs(7), height: rs(7), borderRadius: rs(4),
                    backgroundColor: Colors.primary, marginTop: rs(8), flexShrink: 0,
                  }} />
                  <Text style={{
                    fontFamily: Fonts.regular, fontSize: rs(13), color: Colors.textMuted,
                    textAlign: isRTL ? 'right' : 'left', flex: 1, lineHeight: rs(21),
                  }}>
                    {qual}
                  </Text>
                </View>
              ))}
            </View>
          </SectionCard>
        )}

        {/* ══ REVIEWS ══ */}
        <SectionCard
          icon={Star}
          title={`${t('doctor.ratings')} (${doctor.reviews_count || 0})`}
        >
          {/* Big rating number */}
          <View style={{ alignItems: 'center', marginBottom: rs(16), gap: rs(6) }}>
            <Text style={{
              fontFamily: Fonts.black, fontSize: rs(52),
              color: Colors.textDark, lineHeight: rs(58),
            }}>
              {(doctor.rating || 0).toFixed(1)}
            </Text>
            <RatingStars value={Math.round(doctor.rating || 0)} size={rs(22)} />
            <Text style={{
              fontFamily: Fonts.regular, fontSize: rs(12), color: Colors.textMuted,
            }}>
              {doctor.reviews_count || 0} {t('doctor.rating_label')}
            </Text>
          </View>

          {/* Rate button — palette-respecting (teal, not orange) */}
          {canRate && (
            <TouchableOpacity
              onPress={() => setShowRating(true)}
              activeOpacity={0.85}
              style={{
                backgroundColor: Colors.bgMint,
                borderRadius: rs(16), paddingVertical: rs(14),
                alignItems: 'center', marginBottom: rs(16), gap: rs(4),
                borderWidth: 1.5, borderColor: Colors.primary + '50',
              }}
            >
              <Text style={{
                fontFamily: Fonts.bold, fontSize: rs(14), color: Colors.primaryDark,
              }}>
                ⭐ {t('doctor.rate_btn')}
              </Text>
              <Text style={{
                fontFamily: Fonts.regular, fontSize: rs(11), color: Colors.textMuted,
              }}>
                {t('doctor.rate_sub')}
              </Text>
            </TouchableOpacity>
          )}

          {/* Review list */}
          {reviews.length > 0 ? (
            reviews.map(r => <ReviewCard key={r.id} review={r} isRTL={isRTL} />)
          ) : (
            <Text style={{
              fontFamily: Fonts.regular, fontSize: rs(13), color: Colors.textMuted,
              textAlign: 'center', paddingVertical: rs(12),
            }}>
              {t('doctor.no_reviews')}
            </Text>
          )}
        </SectionCard>
      </ScrollView>

      {/* ══════════════════════════════════════
          BOTTOM BAR
          Price on logical-start, gradient button on logical-end.
          The gradient button is the one "premium" moment
          that ties the bottom bar back to the header.
          ══════════════════════════════════════ */}
      <View style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: Colors.white,
        paddingHorizontal: rs(20), paddingTop: rs(14),
        paddingBottom: insets.bottom + rs(12),
        flexDirection: isRTL ? 'row-reverse' : 'row',
        justifyContent: 'space-between', alignItems: 'center',
        borderTopWidth: 1, borderTopColor: Colors.cardBorder,
        shadowColor: Colors.primaryDark,
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.07, shadowRadius: 12, elevation: 14,
      }}>
        {/* Price */}
        <View style={{ alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
          <View style={{
            flexDirection: isRTL ? 'row-reverse' : 'row',
            alignItems: 'baseline', gap: rs(3),
          }}>
            <Text style={{
              fontFamily: Fonts.black, fontSize: rs(27),
              color: Colors.primaryDark, lineHeight: rs(33),
            }}>
              {(doctor.price || 0).toLocaleString()}
            </Text>
            <Text style={{
              fontFamily: Fonts.semiBold, fontSize: rs(12), color: Colors.textMuted,
            }}>
              {t('doctors.currency')}
            </Text>
          </View>
          <Text style={{
            fontFamily: Fonts.regular, fontSize: rs(11), color: Colors.textMuted,
          }}>
            {t('doctors.consult_price')}
          </Text>
        </View>

        {/* Gradient book button — the premium signature touch */}
        <TouchableOpacity
          onPress={() => {
            if (!doctor.is_available) {
              Alert.alert(t('doctor.unavailable_title'), t('doctor.unavailable_msg'));
              return;
            }
            router.push(`/(patient)/booking/${doctor.id}` as any);
          }}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={
              doctor.is_available
                ? [Colors.primaryDark, Colors.primary]
                : ['#D1D5DB', '#D1D5DB']
            }
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={{
              flexDirection: isRTL ? 'row-reverse' : 'row',
              alignItems: 'center', gap: rs(10),
              borderRadius: rs(20),
              paddingVertical: rs(15), paddingHorizontal: rs(26),
              shadowColor: Colors.primaryDark,
              shadowOffset: { width: 0, height: 5 },
              shadowOpacity: doctor.is_available ? 0.30 : 0,
              shadowRadius: 12,
              elevation: doctor.is_available ? 8 : 0,
            }}
          >
            <Text style={{
              fontFamily: Fonts.bold, fontSize: rs(15), color: Colors.white,
            }}>
              {t('doctor.book_btn')}
            </Text>
            <Calendar size={rs(18)} color={Colors.white} strokeWidth={2} />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* ══ RATING MODAL ══ */}
      <Modal
        visible={showRating} transparent
        animationType="slide"
        onRequestClose={() => setShowRating(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <TouchableOpacity
            activeOpacity={1} onPress={() => setShowRating(false)}
            style={{
              flex: 1, backgroundColor: 'rgba(0,0,0,0.48)',
              justifyContent: 'flex-end',
            }}
          >
            <TouchableOpacity
              activeOpacity={1} onPress={() => {}}
              style={{
                backgroundColor: Colors.white,
                borderTopLeftRadius: rs(30), borderTopRightRadius: rs(30),
                paddingHorizontal: rs(24), paddingTop: rs(14),
                paddingBottom: insets.bottom + rs(20),
              }}
            >
              {/* Drag handle */}
              <View style={{
                width: rs(40), height: rs(4), borderRadius: rs(2),
                backgroundColor: Colors.cardBorder,
                alignSelf: 'center', marginBottom: rs(22),
              }} />

              {/* Doctor mini-card */}
              <View style={{ alignItems: 'center', marginBottom: rs(20) }}>
                <View style={{
                  width: rs(70), height: rs(70), borderRadius: rs(35),
                  overflow: 'hidden', marginBottom: rs(10),
                  backgroundColor: Colors.bgMint,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 2.5, borderColor: Colors.primary + '40',
                }}>
                  {doctor.avatar_url ? (
                    <Image
                      source={{ uri: doctor.avatar_url }}
                      style={{ width: rs(70), height: rs(70) }}
                      contentFit="cover"
                    />
                  ) : (
                    <Text style={{
                      fontFamily: Fonts.black, fontSize: rs(28), color: Colors.primary,
                    }}>
                      {initials}
                    </Text>
                  )}
                </View>
                <Text style={{
                  fontFamily: Fonts.bold, fontSize: rs(16), color: Colors.textDark,
                }}>
                  {name}
                </Text>
                <Text style={{
                  fontFamily: Fonts.regular, fontSize: rs(13), color: Colors.textMuted,
                }}>
                  {specialty}
                </Text>
              </View>

              {/* Stars prompt */}
              <Text style={{
                fontFamily: Fonts.bold, fontSize: rs(15), color: Colors.textDark,
                textAlign: 'center', marginBottom: rs(14),
              }}>
                {t('doctor.rate_question')}
              </Text>
              <View style={{ alignItems: 'center', marginBottom: rs(20) }}>
                <RatingStars value={stars} onChange={setStars} size={rs(42)} />
              </View>

              {/* Comment input */}
              <TextInput
                value={comment}
                onChangeText={setComment}
                placeholder={t('doctor.rate_comment_ph')}
                placeholderTextColor={Colors.textMuted}
                multiline numberOfLines={3}
                textAlign={isRTL ? 'right' : 'left'}
                style={{
                  fontFamily: Fonts.regular, fontSize: rs(14), color: Colors.textDark,
                  backgroundColor: Colors.bgLight,
                  borderRadius: rs(16), padding: rs(16),
                  minHeight: rs(80), textAlignVertical: 'top',
                  borderWidth: 1.5, borderColor: Colors.cardBorder, marginBottom: rs(18),
                }}
              />

              {/* Submit — gradient button matches bottom bar */}
              <TouchableOpacity
                disabled={stars === 0 || submitting}
                onPress={handleSubmitReview}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={
                    stars > 0
                      ? [Colors.primaryDark, Colors.primary]
                      : ['#D1D5DB', '#D1D5DB']
                  }
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    justifyContent: 'center', gap: rs(8),
                    borderRadius: rs(18), paddingVertical: rs(16),
                    shadowColor: Colors.primaryDark,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: stars > 0 ? 0.28 : 0, shadowRadius: 10,
                    elevation: stars > 0 ? 6 : 0,
                  }}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={Colors.white} />
                  ) : (
                    <>
                      <Text style={{
                        fontFamily: Fonts.bold, fontSize: rs(16), color: Colors.white,
                      }}>
                        {t('doctor.rate_submit')}
                      </Text>
                      <Send size={rs(18)} color={Colors.white} strokeWidth={2} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}