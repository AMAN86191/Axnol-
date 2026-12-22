import React, {useCallback, useMemo} from 'react';
import {
  FlatList,
  RefreshControl,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {CalendarDays, ChevronRight, Clock, FileSignature, Target} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import CommonHeader from '../../../components/ui/CommonHeader';
import BrandFooter from '../../../components/ui/BrandFooter';
import {colors, fontSize, radius, scale, spacing} from '../../../theme';
import {useAppDispatch, useAppSelector} from '../../../redux/hooks';
import {fetchContractsSlice} from '../../../redux/ContractSlice';
import {ContractRecord} from '../../../api/ContractProvider';

const STATE_META: Record<string, {label: string; bg: string; text: string; dot: string}> = {
  sent: {label: 'Waiting for your answer', bg: '#FEF3C7', text: '#B45309', dot: '#F59E0B'},
  upcoming: {label: 'Accepted, starts later', bg: '#DBEAFE', text: '#1D4ED8', dot: '#3B82F6'},
  active: {label: 'Active', bg: '#DCFCE7', text: '#15803D', dot: '#22C55E'},
  achieved: {label: 'Target reached', bg: '#D1FAE5', text: '#047857', dot: '#10B981'},
  completed: {label: 'Completed', bg: '#E0E7FF', text: '#4338CA', dot: '#6366F1'},
  possible_breach: {label: 'Ended, target not reached', bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444'},
  breached: {label: 'Breached', bg: '#FEE2E2', text: '#B91C1C', dot: '#EF4444'},
  rejected: {label: 'Rejected', bg: '#F1F5F9', text: '#475569', dot: '#94A3B8'},
};

const getMeta = (state?: string) =>
  STATE_META[String(state || '').toLowerCase()] || {label: state || 'Unknown', bg: '#F1F5F9', text: '#475569', dot: '#94A3B8'};

const fmtMoney = (v?: number) => `Rs. ${Number(v || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
const fmtDate = (v?: string) => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'});
};

const ProgressBar = ({percent}: {percent?: number}) => {
  const p = Math.max(0, Math.min(100, Number(percent || 0)));
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, {width: `${p}%`}]} />
    </View>
  );
};

const ContractCard = ({item, onPress}: {item: ContractRecord; onPress: () => void}) => {
  const meta = getMeta(item.state);
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.cardTop}>
        <View style={styles.cardTopLeft}>
          <Text style={styles.contractNo}>{item.contract_number || `Contract #${item.id}`}</Text>
          <View style={[styles.stateBadge, {backgroundColor: meta.bg}]}>
            <View style={[styles.stateDot, {backgroundColor: meta.dot}]} />
            <Text style={[styles.stateText, {color: meta.text}]}>{meta.label}</Text>
          </View>
        </View>
        <ChevronRight size={scale(18)} color="#94A3B8" />
      </View>

      {item.can_respond ? (
        <View style={styles.actionBanner}>
          <Text style={styles.actionBannerText}>Action required: please review and respond</Text>
        </View>
      ) : null}

      <View style={styles.progressRow}>
        <Text style={styles.progressLabel}>Progress</Text>
        <Text style={styles.progressPct}>{Number(item.progress_percent || 0)}%</Text>
      </View>
      <ProgressBar percent={item.progress_percent} />

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Target</Text>
          <Text style={styles.statValue}>{fmtMoney(item.target_amount)}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Achieved</Text>
          <Text style={[styles.statValue, {color: '#15803D'}]}>{fmtMoney(item.achieved_amount)}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Remaining</Text>
          <Text style={[styles.statValue, {color: '#B45309'}]}>{fmtMoney(item.remaining_amount)}</Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <CalendarDays size={scale(13)} color="#64748B" />
          <Text style={styles.metaText}>{fmtDate(item.start_date)} - {fmtDate(item.end_date)}</Text>
        </View>
        <View style={styles.metaItem}>
          <Clock size={scale(13)} color="#64748B" />
          <Text style={styles.metaText}>{Number(item.days_left || 0)} days left</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const ContractsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {contracts, contractsLoading, contractsError} = useAppSelector((s: any) => s.contract);

  const load = useCallback(() => {
    dispatch(fetchContractsSlice())
      .unwrap()
      .then(data => console.log('[ContractsScreen] contracts:', data))
      .catch(err => console.log('[ContractsScreen] contracts error:', err));
  }, [dispatch]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sorted = useMemo(() => {
    return [...(contracts || [])].sort((a: ContractRecord, b: ContractRecord) => {
      const ar = a.can_respond ? 1 : 0;
      const br = b.can_respond ? 1 : 0;
      if (br !== ar) return br - ar;
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }, [contracts]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader title="My Contracts" />
      <FlatList
        data={sorted}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={[styles.list, {paddingBottom: insets.bottom + scale(30)}]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={contractsLoading && sorted.length > 0} onRefresh={load} colors={[colors.primary]} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={styles.hero}>
            <View style={styles.heroIcon}><FileSignature size={scale(22)} color={colors.primary} /></View>
            <View style={{flex: 1}}>
              <Text style={styles.heroTitle}>Dealer Contracts</Text>
              <Text style={styles.heroSub}>Review, respond, and track your contract progress.</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          !contractsLoading ? (
            <View style={styles.empty}>
              <Target size={scale(34)} color="#94A3B8" />
              <Text style={styles.emptyTitle}>{contractsError ? 'Could not load contracts' : 'No contracts yet'}</Text>
              <Text style={styles.emptyText}>{contractsError?.message || (contractsError ? 'Please pull to retry.' : 'Your contracts from Axnol will appear here.')}</Text>
            </View>
          ) : (
            <View style={styles.empty}><Text style={styles.emptyText}>Loading contracts...</Text></View>
          )
        }
        ListFooterComponent={
          <View style={styles.footerWrap}>
            <BrandFooter title={'Stronger partnerships,\nbuilt on trust'} />
          </View>
        }
        renderItem={({item}) => (
          <ContractCard item={item} onPress={() => navigation.navigate('ContractDetails', {contractId: item.id})} />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8FAFC'},
  list: {padding: spacing.lg, gap: spacing.md},
  footerWrap: {marginHorizontal: -spacing.lg},
  hero: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: '#DBEAFE', marginBottom: spacing.sm, gap: spacing.md},
  heroIcon: {width: scale(44), height: scale(44), borderRadius: radius.md, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center'},
  heroTitle: {fontSize: fontSize.md, fontWeight: '800', color: '#0F172A'},
  heroSub: {fontSize: fontSize.xs, color: '#64748B', marginTop: scale(2)},
  card: {backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1, borderColor: '#E8EEF4', padding: spacing.lg},
  cardTop: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start'},
  cardTopLeft: {flex: 1, paddingRight: spacing.sm},
  contractNo: {fontSize: scale(13), fontWeight: '800', color: '#0F172A', marginBottom: scale(6)},
  stateBadge: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: scale(6), paddingHorizontal: scale(10), paddingVertical: scale(5), borderRadius: radius.pill},
  stateDot: {width: scale(6), height: scale(6), borderRadius: scale(3)},
  stateText: {fontSize: scale(10), fontWeight: '700'},
  actionBanner: {marginTop: spacing.md, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', paddingHorizontal: spacing.md, paddingVertical: scale(8), borderRadius: radius.md},
  actionBannerText: {fontSize: scale(11), fontWeight: '700', color: '#B45309'},
  progressRow: {flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg, marginBottom: scale(6)},
  progressLabel: {fontSize: scale(11), color: '#64748B', fontWeight: '600'},
  progressPct: {fontSize: scale(11), color: colors.primary, fontWeight: '800'},
  progressTrack: {height: scale(8), backgroundColor: '#E2E8F0', borderRadius: radius.pill, overflow: 'hidden'},
  progressFill: {height: '100%', backgroundColor: colors.primary, borderRadius: radius.pill},
  statsRow: {flexDirection: 'row', marginTop: spacing.lg, gap: spacing.sm},
  statBox: {flex: 1, backgroundColor: '#F8FAFC', borderRadius: radius.md, padding: spacing.sm, borderWidth: 1, borderColor: '#EEF2F6'},
  statLabel: {fontSize: scale(9.5), color: '#94A3B8', fontWeight: '700', marginBottom: scale(3)},
  statValue: {fontSize: scale(11), color: '#0F172A', fontWeight: '800'},
  metaRow: {marginTop: spacing.md, gap: scale(6)},
  metaItem: {flexDirection: 'row', alignItems: 'center', gap: scale(6)},
  metaText: {fontSize: scale(10.5), color: '#64748B', fontWeight: '500'},
  empty: {alignItems: 'center', justifyContent: 'center', paddingVertical: scale(70), paddingHorizontal: spacing.xl},
  emptyTitle: {fontSize: fontSize.md, fontWeight: '800', color: '#0F172A', marginTop: spacing.md},
  emptyText: {fontSize: fontSize.sm, color: '#94A3B8', textAlign: 'center', marginTop: scale(6)},
});

export default ContractsScreen;
