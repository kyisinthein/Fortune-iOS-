import { BaziCalculator } from '@aharris02/bazi-calculator-by-alvamind';
import DateTimePicker from '@react-native-community/datetimepicker';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

type Gender = 'male' | 'female';
type BaziResult = { dayMaster: string; strength: string };

function validateInput(name: string, birthDate: string, gender: Gender) {
  if (!name || !birthDate || !gender) throw new Error('All fields are required');
  const m = /^\d{4}-\d{2}-\d{2}$/.test(birthDate); if (!m) throw new Error('Birth Date must be YYYY-MM-DD');
  const d = new Date(birthDate); if (isNaN(d.getTime())) throw new Error('Birth Date is invalid');
}

function mockBaziCalculator(name: string, birthDate: string, gender: Gender): BaziResult {
  validateInput(name, birthDate, gender);
  const dm = ['Yin Wood', 'Yang Wood', 'Yin Fire', 'Yang Fire', 'Yin Earth', 'Yang Earth', 'Yin Metal', 'Yang Metal', 'Yin Water', 'Yang Water'];
  const idx = (new Date(birthDate).getDate() + name.length + (gender === 'male' ? 1 : 2)) % dm.length;
  const strengths = ['Weak', 'Balanced', 'Strong'];
  const sidx = (new Date(birthDate).getMonth() + name.length) % strengths.length;
  return { dayMaster: dm[idx], strength: strengths[sidx] };
}

function calcBazi(name: string, birthDate: string, gender: Gender): BaziResult {
  validateInput(name, birthDate, gender);
  try {
    const date = new Date(birthDate);
    const anyBC: any = BaziCalculator as any;
    let res: any;
    if (typeof anyBC === 'function') { const instance = new anyBC(date); res = instance?.calculate?.() ?? instance?.getResult?.() ?? instance; }
    else if (typeof anyBC === 'object' && typeof anyBC?.calculate === 'function') { res = anyBC.calculate(date); }
    const dm = String(res?.dayMaster ?? res?.day_master ?? res?.day?.master ?? res?.dm ?? '') || (gender === 'male' ? 'Yang Wood' : 'Yin Wood');
    const strength = String(res?.strength ?? res?.dmStrength ?? res?.day_strength ?? res?.power ?? '') || 'Balanced';
    return { dayMaster: dm, strength };
  } catch { return mockBaziCalculator(name, birthDate, gender); }
}

function mockLLM(section: 'overview', bazi: BaziResult, name: string): Promise<string> {
  const delay = 3200 + Math.floor(Math.random() * 800);
  return new Promise((resolve) => setTimeout(() => resolve(`# Personality Overview\n\n## ${name}\n\n${bazi.dayMaster} with a ${bazi.strength} profile suggests a blend of intrinsic temperament and adaptable drive. Daily choices tend to reflect steady intention and a preference for clear structure.\n\n- Core orientation: **${bazi.dayMaster}**\n- Energetic tendency: **${bazi.strength}**\n- Decision pattern: Deliberate, values consistency over speed\n\n### Key Themes\nResilience, measured ambition, and a thoughtful way of relating to others underpin how opportunities are pursued and maintained.`), delay));
}

function fmt(d: Date) { const y = d.getFullYear(); const m = `${d.getMonth()+1}`.padStart(2,'0'); const day = `${d.getDate()}`.padStart(2,'0'); return `${y}-${m}-${day}`; }

export default function HomeScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [loading, setLoading] = useState<'none' | 'overview'>('none');
  const [error, setError] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [pickerDate, setPickerDate] = useState<Date | undefined>(undefined);

  async function handleGenerateOverview() {
    try {
      setError(''); setLoading('overview');
      const bz = calcBazi(name.trim(), birthDate.trim(), gender);
      const content = await mockLLM('overview', bz, name.trim());
      router.push({ pathname: '/result', params: { name: name.trim(), birthDate: birthDate.trim(), gender, bazi: JSON.stringify(bz), overview: content } });
    } catch (e: any) { setError(e.message || 'Invalid input'); }
    finally { setLoading('none'); }
  }

  const isBusy = loading !== 'none';
  const bannerUnitId = process.env.EXPO_PUBLIC_ADMOB_BANNER_ID || 'ca-app-pub-3940256099942544/6300978111';
  const canShowBanner = Constants.appOwnership !== 'expo';
  const GoogleAds: any = canShowBanner ? require('react-native-google-mobile-ads') : null;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.title}>BaZi Style Reading</Text>
          <Text style={styles.subtitle}>Generate your personalized reading</Text>

          <Text style={styles.label}>Name</Text>
          <TextInput value={name} onChangeText={setName} placeholder="e.g., Alex" style={styles.input} />

          <Text style={styles.label}>Birth Date</Text>
          <View style={styles.row}>
            <TextInput value={birthDate} editable={false} placeholder="YYYY-MM-DD" style={[styles.input, styles.inputFlex]} />
            <TouchableOpacity onPress={() => { setShowPicker(true); setPickerDate(birthDate ? new Date(birthDate) : new Date()); }} style={styles.pickButton}>
              <Text style={styles.pickButtonText}>Pick</Text>
            </TouchableOpacity>
          </View>

          {showPicker && (
            <View style={styles.pickerContainer}>
              <DateTimePicker
                value={pickerDate ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, d) => {
                  if (Platform.OS !== 'ios') setShowPicker(false);
                  if (d) { setPickerDate(d); setBirthDate(fmt(d)); }
                }}
                maximumDate={new Date()}
              />
              {Platform.OS === 'ios' && (
                <View style={styles.pickerActions}>
                  <TouchableOpacity onPress={() => { if (pickerDate) setBirthDate(fmt(pickerDate)); setShowPicker(false); }} style={styles.doneButton}>
                    <Text style={styles.doneButtonText}>Done</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setShowPicker(false)} style={styles.cancelButton}>
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          <Text style={styles.label}>Gender</Text>
          <View style={styles.row}>
            <TouchableOpacity onPress={() => setGender('male')} style={[styles.genderButton, gender==='male'?styles.genderSelected:styles.genderUnselected, styles.genderSpacing]}>
              <Text style={gender==='male'?styles.genderTextSelected:styles.genderText}>Male</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setGender('female')} style={[styles.genderButton, gender==='female'?styles.genderSelected:styles.genderUnselected]}>
              <Text style={gender==='female'?styles.genderTextSelected:styles.genderText}>Female</Text>
            </TouchableOpacity>
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity disabled={isBusy} onPress={handleGenerateOverview} style={[styles.primaryButton, isBusy?styles.primaryButtonBusy:styles.primaryButtonReady]}>
            <Text style={styles.primaryButtonText}>Generate</Text>
          </TouchableOpacity>
        </View>

        {/* <View style={styles.infoCard}>
          <Text style={styles.infoText}>After generating, you will be redirected to the Results page.</Text>
        </View> */}
      </ScrollView>

      {isBusy && (
        <View style={styles.overlay}>
          <View style={styles.overlayBox}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={styles.overlayText}>Processing</Text>
          </View>
        </View>
      )}

      <View style={styles.bannerContainer}>
        <View style={styles.bannerInner}>
          {canShowBanner && GoogleAds ? (
            <GoogleAds.BannerAd unitId={bannerUnitId} size={GoogleAds.BannerAdSize.ADAPTIVE_BANNER} requestOptions={{ requestNonPersonalizedAdsOnly: true }} />
          ) : (
            <View style={styles.banner}> 
              <Text style={styles.bannerText}>Banner Ad</Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#20319343' },
  content: { padding: 16, marginTop: 30, paddingBottom: 120 },
  card: {
    backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 16,
    shadowColor: '#000000', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 4,
  },
  title: { fontSize: 24, fontWeight: '700', color: '#1c0da8ff', marginBottom: 5, marginTop: 20, alignSelf: 'center' },
  subtitle: { fontSize: 16, color: '#4b5563', marginBottom: 16, alignSelf: 'center', marginTop: 10 },
  label: { fontSize: 16, fontWeight: '500', color: '#1f2937', marginBottom: 8, marginTop: 15 },
  input: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 12, marginBottom: 12 },
  inputFlex: { flex: 1, marginBottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, alignSelf: 'center' },
  pickButton: { paddingHorizontal: 20, marginLeft: 8, paddingVertical: 12, borderRadius: 18, backgroundColor: '#1c0da8ff', height: 44, alignSelf: 'center' },
  pickButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16, alignSelf: 'center' },
  pickerContainer: { marginBottom: 12,},
  pickerActions: { flexDirection: 'row', justifyContent: 'center', marginTop: 8 },
  doneButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#1c0da8ff', marginRight: 8 },
  doneButtonText: { color: '#ffffff', fontWeight: '700' },
  cancelButton: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, backgroundColor: '#e5e7eb' },
  cancelButtonText: { color: '#1f2937', fontWeight: '500' },
  genderButton: { paddingHorizontal: 10, paddingVertical: 15, borderRadius: 15, borderWidth: 1, borderColor: '#e5e7eb', alignItems: 'center', width: 100 },
  genderSpacing: { marginRight: 8 },
  genderSelected: { backgroundColor: '#0da815ff' },
  genderUnselected: { backgroundColor: '#f3f4f6' },
  genderTextSelected: { color: '#ffffff', fontWeight: '800' },
  genderText: { color: '#1f2937', fontWeight: '800' },
  error: { color: '#e11d48', marginBottom: 8, alignSelf: 'center' },
  primaryButton: { borderRadius: 15, paddingHorizontal: 16, paddingVertical: 15, marginTop: 25, width: 150, alignSelf: 'center', marginBottom: 20 },
  primaryButtonReady: { backgroundColor: '#0da815ff' },
  primaryButtonBusy: { backgroundColor: '#0da815ff' },
  primaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 16, alignSelf: 'center' },
  infoCard: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb', padding: 16 },
  infoText: { fontSize: 14, color: '#4b5563' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 88, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  overlayBox: { backgroundColor: '#ffffff', borderRadius: 8, padding: 16, alignItems: 'center' },
  overlayText: { marginTop: 8, fontSize: 16, fontWeight: '500', color: '#1f2937' },
  bannerContainer: { position: 'absolute', left: 0, right: 0, bottom: 24, paddingTop: 8, paddingBottom: 16, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  bannerInner: { alignItems: 'center', justifyContent: 'center' },
  banner: { width: '100%', paddingHorizontal: 16, paddingVertical: 4, alignItems: 'center' },
  bannerText: { color: '#9CA3AF', fontWeight: '600', fontSize: 12 },
});
