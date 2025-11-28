import { IconSymbol } from '@/components/ui/icon-symbol';
import Constants from 'expo-constants';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
// Banner ads are only available in dev/prod builds; Expo Go shows placeholder

type Gender = 'male' | 'female';
type BaziResult = { dayMaster: string; strength: string };

function parseInline(text: string) {
  const parts: { t: string; bold?: boolean }[] = [];
  const re = /\*\*(.*?)\*\*/g;
  let last = 0; let m: RegExpExecArray | null;
  while ((m = re.exec(text))) { const pre = text.slice(last, m.index); if (pre) parts.push({ t: pre }); parts.push({ t: m[1], bold: true }); last = m.index + m[0].length; }
  const tail = text.slice(last); if (tail) parts.push({ t: tail });
  return parts;
}

function MarkdownView({ content }: { content: string }) {
  const lines = content.split(/\n/);
  const items = lines.map((line, idx) => {
    if (line.startsWith('### ')) return { type: 'h3', text: line.slice(4), key: idx };
    if (line.startsWith('## ')) return { type: 'h2', text: line.slice(3), key: idx };
    if (line.startsWith('# ')) return { type: 'h1', text: line.slice(2), key: idx };
    if (line.startsWith('- ')) return { type: 'li', text: line.slice(2), key: idx };
    if (/^\d+\.\s/.test(line)) return { type: 'ol', text: line.replace(/^\d+\.\s/, ''), num: idx + 1, key: idx } as any;
    return { type: 'p', text: line, key: idx };
  });
  return (
    <View style={styles.mdList}>
      {items.map((it: any) => {
        if (it.type === 'h1') return <Text key={it.key} style={styles.mdH1}>{it.text}</Text>;
        if (it.type === 'h2') return <Text key={it.key} style={styles.mdH2}>{it.text}</Text>;
        if (it.type === 'h3') return <Text key={it.key} style={styles.mdH3}>{it.text}</Text>;
        if (it.type === 'li') return (
          <View key={it.key} style={styles.mdLiRow}>
            <Text style={styles.mdBullet}>•</Text>
            <Text style={styles.mdP}>{parseInline(it.text).map((p, i) => <Text key={i} style={p.bold ? styles.mdBold : undefined}>{p.t}</Text>)}</Text>
          </View>
        );
        if (it.type === 'ol') return (
          <View key={it.key} style={styles.mdLiRow}>
            <Text style={styles.mdP}>{it.num}.</Text>
            <Text style={styles.mdP}>{parseInline(it.text).map((p, i) => <Text key={i} style={p.bold ? styles.mdBold : undefined}>{p.t}</Text>)}</Text>
          </View>
        );
        return <Text key={it.key} style={styles.mdP}>{parseInline(it.text).map((p, i) => <Text key={i} style={p.bold ? styles.mdBold : undefined}>{p.t}</Text>)}</Text>;
      })}
    </View>
  );
}

function mockLLM(section: 'overview' | 'swot' | 'path', bazi: BaziResult, name: string): Promise<string> {
  const delay = 3200 + Math.floor(Math.random() * 800);
  return new Promise((resolve) => {
    setTimeout(() => {
      if (section === 'overview') {
        resolve(`# Personality Overview\n\n## ${name}\n\n${bazi.dayMaster} with a ${bazi.strength} profile suggests a blend of intrinsic temperament and adaptable drive. Daily choices tend to reflect steady intention and a preference for clear structure.\n\n- Core orientation: **${bazi.dayMaster}**\n- Energetic tendency: **${bazi.strength}**\n- Decision pattern: Deliberate, values consistency over speed\n\n### Key Themes\nResilience, measured ambition, and a thoughtful way of relating to others underpin how opportunities are pursued and maintained.`);
      } else if (section === 'swot') {
        resolve(`# SWOT Analysis\n\n## Strengths\n- Focused and consistent under pressure\n- Pragmatic planning and follow-through\n- Trust-building through reliable actions\n\n## Weaknesses\n- Hesitation when facing ambiguous paths\n- Can over-index on stability\n- Occasional difficulty delegating\n\n## Opportunities\n- Niche expertise that compounds advantage\n- Systems that scale personal output\n- Partnerships that complement blind spots\n\n## Threats\n- Scope creep eroding momentum\n- Misaligned expectations from rapid changes\n- Overcommitment without capacity checks`);
      } else {
        resolve(`# Life Path Suggestions\n\n1. Define a 12-week goal and track weekly milestones.\n2. Create a feedback loop with a mentor or peer every two weeks.\n3. Prioritize routines that conserve cognitive load: plan mornings and deep-work blocks.\n4. Choose one domain to compound expertise and publish learnings monthly.`);
      }
    }, delay);
  });
}

export default function ResultScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ name?: string; birthDate?: string; gender?: string; bazi?: string; overview?: string }>();
  const name = String(params.name ?? '');
  const birthDate = String(params.birthDate ?? '');
  const gender = (String(params.gender ?? 'male') as Gender);
  const bazi: BaziResult = (() => { try { return JSON.parse(String(params.bazi ?? '{}')) as BaziResult; } catch { return { dayMaster: 'Yin Wood', strength: 'Balanced' }; } })();
  const [overview] = useState(String(params.overview ?? ''));
  const [swot, setSwot] = useState('');
  const [path, setPath] = useState('');
  const [loading, setLoading] = useState<'none' | 'swot' | 'path' | 'ad'>('none');
  const [adCounter, setAdCounter] = useState(0);
  const [showingAd, setShowingAd] = useState(false);

  const canGenerateSecondary = !!overview;

  async function generateSecondary(section: 'swot' | 'path') {
    if (!canGenerateSecondary) return;
    const next = adCounter + 1; setAdCounter(next);
    if (next % 3 === 0) { setShowingAd(true); setLoading('ad'); await new Promise((r) => setTimeout(r, 3000)); setShowingAd(false); }
    setLoading(section);
    try {
      const content = await mockLLM(section, bazi, name);
      if (section === 'swot') setSwot(content); else setPath(content);
    } finally { setLoading('none'); }
  }

  const isBusy = loading !== 'none';
  const bannerUnitId = process.env.EXPO_PUBLIC_ADMOB_BANNER_ID || 'ca-app-pub-3940256099942544/6300978111';
  const canShowBanner = Constants.appOwnership !== 'expo';
  const GoogleAds: any = canShowBanner ? require('react-native-google-mobile-ads') : null;

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <IconSymbol name="chevron.left" size={20} color={brand} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Results</Text>
          <View style={styles.backButtonPlaceholder} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{name}</Text>
            <Text style={styles.metaDivider}>•</Text>
            <Text style={styles.meta}>{gender}</Text>
            <Text style={styles.metaDivider}>•</Text>
            <Text style={styles.meta}>{birthDate}</Text>
          </View>
          <View style={styles.chipRow}>
            <View style={styles.chip}><Text style={styles.chipText}>Day Master: {bazi.dayMaster}</Text></View>
            <View style={styles.chip}><Text style={styles.chipText}>Strength: {bazi.strength}</Text></View>
          </View>

          <View style={styles.card}>
            {/* <Text style={styles.sectionTitle}>Personality Overview</Text> */}
            {overview ? <MarkdownView content={overview} /> : <Text style={styles.emptyText}>No content</Text>}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.sectionTitle}>SWOT Analysis</Text>
              <TouchableOpacity disabled={!canGenerateSecondary || isBusy} onPress={() => generateSecondary('swot')} style={[styles.actionButton, (!canGenerateSecondary||isBusy)?styles.primaryButtonBusy:styles.primaryButtonReady]}>
                <Text numberOfLines={1} style={styles.actionButtonText}>Generate SWOT</Text>
              </TouchableOpacity>
            </View>
            {swot ? <MarkdownView content={swot} /> : <Text style={styles.emptyText}>No content yet</Text>}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.sectionTitle}>Life Path Suggestions</Text>
              <TouchableOpacity disabled={!canGenerateSecondary || isBusy} onPress={() => generateSecondary('path')} style={[styles.actionButton, (!canGenerateSecondary||isBusy)?styles.primaryButtonBusy:styles.primaryButtonReady]}>
                <Text numberOfLines={1} style={styles.actionButtonText}>Generate Life Path</Text>
              </TouchableOpacity>
            </View>
            {path ? <MarkdownView content={path} /> : <Text style={styles.emptyText}>No content yet</Text>}
          </View>
        </ScrollView>

        {isBusy && (
          <View style={styles.overlay}>
            <View style={styles.overlayBox}>
              <ActivityIndicator size="large" color="#0DA815" />
              <Text style={styles.overlayText}>{showingAd ? 'Showing Interstitial Ad' : 'Processing'}</Text>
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
      </View>
    </SafeAreaView>
  );
}

const brand = '#0DA815';
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f9fafb' },
  container: { flex: 1 },
  headerRow: { paddingTop: 24, paddingBottom: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 20, fontWeight: '700', color: brand },
  backButton: { borderRadius: 16, paddingVertical: 8, paddingHorizontal: 8, backgroundColor: '#E7F6E9' },
  backButtonPlaceholder: { width: 36 },
  content: { padding: 16, paddingBottom: 140 },
  metaRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 8 },
  meta: { fontSize: 14, color: '#1f2937' },
  metaDivider: { marginHorizontal: 8, color: '#9CA3AF' },
  chipRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 12 },
  chip: { backgroundColor: '#E7F6E9', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 10 },
  chipText: { color: brand, fontWeight: '600' },
  card: { backgroundColor: '#ffffff', borderRadius: 16, borderWidth: 1, borderColor: '#e5e7eb', padding: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1f2937', marginBottom: 8 },
  actionsRow: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', marginBottom: 12 },
  primaryButton: { flex: 1, minWidth: 0, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 12 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  actionButton: { borderRadius: 16, paddingVertical: 8, paddingHorizontal: 12 },
  actionButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  primaryButtonReady: { backgroundColor: brand },
  primaryButtonBusy: { backgroundColor: '#89C989' },
  primaryButtonText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  emptyText: { color: '#6B7280', marginBottom: 8 },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 88, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  overlayBox: { backgroundColor: '#ffffff', borderRadius: 8, padding: 16, alignItems: 'center' },
  overlayText: { marginTop: 8, fontSize: 16, fontWeight: '500', color: '#1f2937' },
  bannerContainer: { position: 'absolute', left: 0, right: 0, bottom: 24, paddingTop: 8, paddingBottom: 16, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: '#E5E7EB' },
  bannerInner: { alignItems: 'center', justifyContent: 'center' },
  banner: { width: '100%', paddingHorizontal: 16, paddingVertical: 4, alignItems: 'center' },
  bannerText: { color: '#9CA3AF', fontWeight: '600', fontSize: 12 },
  mdList: { gap: 8 },
  mdH1: { fontSize: 22, fontWeight: '700', color: '#0da815ff' },
  mdH2: { fontSize: 18, fontWeight: '700', color: '#0d22a8ff' },
  mdH3: { fontSize: 16, fontWeight: '700', color: '#d61e9fff' },
  mdP: { fontSize: 14, color: '#060606ff' },
  mdBold: { fontWeight: '700' },
  mdLiRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  mdBullet: { fontSize: 14, color: '#d61e9fff' },
});
