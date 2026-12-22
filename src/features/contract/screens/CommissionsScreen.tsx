import React, {useCallback, useMemo} from 'react';
import {FlatList, RefreshControl, StatusBar, StyleSheet, Text, View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {BadgeCheck, Clock3, IndianRupee, Wallet} from 'lucide-react-native';
import CommonHeader from '../../../components/ui/CommonHeader';
import BrandFooter from '../../../components/ui/BrandFooter';
import {colors, fontSize, radius, scale, spacing} from '../../../theme';
import {useAppDispatch, useAppSelector} from '../../../redux/hooks';
import {fetchCommissionsSlice} from '../../../redux/ContractSlice';
import {CommissionRecord} from '../../../api/ContractProvider';

const fmtMoney = (v?: number | null) =>
  `Rs. ${Number(v || 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}`;
const fmtDate = (v?: string | null) => {
  if (!v) return '-';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'});
};

const StatusPill = ({status}: {status?: string}) => {
  const paid = String(status || '').toLowerCase() === 'paid';
  return (
    <View style={[styles.pill, paid ? styles.pillPaid : styles.pillDue]}>
      {paid ? <BadgeCheck size={scale(12)} color="#15803D" /> : <Clock3 size={scale(12)} color="#B45309" />}
      <Text style={[styles.pillText, paid ? styles.pillPaidText : styles.pillDueText]}>{paid ? 'Paid' : 'Due'}</Text>
    </View>
  );
};

const SummaryCard = ({label, value, icon, tint, valueColor}: {label: string; value: string; icon: React.ReactNode; tint: string; valueColor: string}) => (
  <View style={[styles.summaryCard, {backgroundColor: tint}]}>
    <View style={styles.summaryIcon}>{icon}</View>
    <Text style={styles.summaryLabel}>{label}</Text>
    <Text style={[styles.summaryValue, {color: valueColor}]}>{value}</Text>
  </View>
);

const CommissionCard = ({item}: {item: CommissionRecord}) => {
  const paid = String(item.status || '').toLowerCase() === 'paid';
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <View style={{flex: 1, paddingRight: spacing.sm}}>
          <Text style={styles.contractNo}>{item.contract_number || (item.contract_id ? `Contract #${item.contract_id}` : 'Commission')}</Text>
          <Text style={styles.cardSub}>Commission on contract orders</Text>
        </View>
        <StatusPill status={item.status} />
      </View>

      <View style={styles.amountBox}>
        <Text style={styles.amountLabel}>Commission amount</Text>
        <Text style={[styles.amountValue, paid ? {color: '#15803D'} : {color: colors.primary}]}>{fmtMoney(item.amount)}</Text>
      </View>

      <View style={styles.rows}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Base amount</Text>
          <Text style={styles.rowValue}>{item.base_amount != null ? fmtMoney(item.base_amount) : 'Manual / not set'}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Rate</Text>
          <Text style={styles.rowValue}>{item.percent != null ? `${item.percent}%` : 'Manual / not set'}</Text>
        </View>
        <View style={[styles.row, styles.rowLast]}>
          <Text style={styles.rowLabel}>Paid at</Text>
          <Text style={styles.rowValue}>{paid ? fmtDate(item.paid_at) : 'Not paid yet'}</Text>
        </View>
      </View>

      {!paid ? <Text style={styles.note}>Due amount can change as orders are paid. Paid amount is final.</Text> : null}
    </View>
  );
};

export const CommissionsScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {commissions, commissionsLoading, commissionsError} = useAppSelector((s: any) => s.contract);

  const load = useCallback(() => {
    dispatch(fetchCommissionsSlice())
      .unwrap()
      .then(data => console.log('[CommissionsScreen] commissions:', data))
      .catch(err => console.log('[CommissionsScreen] commissions error:', err));
  }, [dispatch]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const list = useMemo(() => [...(commissions?.commissions || [])].sort((a: CommissionRecord, b: CommissionRecord) => Number(b.id || 0) - Number(a.id || 0)), [commissions]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader title="Commissions" />
      <FlatList
        data={list}
        keyExtractor={item => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, {paddingBottom: insets.bottom + scale(30)}]}
        refreshControl={<RefreshControl refreshing={commissionsLoading && list.length > 0} onRefresh={load} colors={[colors.primary]} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            <View style={styles.hero}>
              <View style={styles.heroIcon}><Wallet size={scale(22)} color={colors.primary} /></View>
              <View style={{flex: 1}}>
                <Text style={styles.heroTitle}>Your Commissions</Text>
                <Text style={styles.heroSub}>Track due and paid commissions from your contracts.</Text>
              </View>
            </View>
            <View style={styles.summaryRow}>
              <SummaryCard label="Total Due" value={fmtMoney(commissions?.total_due)} icon={<Clock3 size={scale(18)} color="#B45309" />} tint="#FFFBEB" valueColor="#B45309" />
              <SummaryCard label="Total Paid" value={fmtMoney(commissions?.total_paid)} icon={<BadgeCheck size={scale(18)} color="#15803D" />} tint="#F0FDF4" valueColor="#15803D" />
            </View>
            <Text style={styles.sectionTitle}>Commission history</Text>
          </View>
        }
        ListEmptyComponent={
          !commissionsLoading ? (
            <View style={styles.empty}>
              <IndianRupee size={scale(34)} color="#94A3B8" />
              <Text style={styles.emptyTitle}>{commissionsError ? 'Could not load commissions' : 'No commissions yet'}</Text>
              <Text style={styles.emptyText}>{commissionsError?.message || (commissionsError ? 'Pull to refresh and try again.' : 'Commissions appear here after a contract is completed or added by Axnol.')}</Text>
            </View>
          ) : (
            <View style={styles.empty}><Text style={styles.emptyText}>Loading commissions...</Text></View>
          )
        }
        ListFooterComponent={
          <View style={styles.footerWrap}>
            <BrandFooter title={'Rewards for\nyour growth'} />
          </View>
        }
        renderItem={({item}) => <CommissionCard item={item} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8FAFC'},
  list: {padding: spacing.lg, gap: spacing.md},
  footerWrap: {marginHorizontal: -spacing.lg},
  hero: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: '#DBEAFE', gap: spacing.md},
  heroIcon: {width: scale(44), height: scale(44), borderRadius: radius.md, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center'},
  heroTitle: {fontSize: fontSize.md, fontWeight: '800', color: '#0F172A'},
  heroSub: {fontSize: fontSize.xs, color: '#64748B', marginTop: scale(2)},
  summaryRow: {flexDirection: 'row', gap: spacing.md, marginTop: spacing.md},
  summaryCard: {flex: 1, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: '#EAEFF5'},
  summaryIcon: {marginBottom: scale(8)},
  summaryLabel: {fontSize: scale(11), color: '#64748B', fontWeight: '700'},
  summaryValue: {fontSize: scale(16), fontWeight: '800', marginTop: scale(4)},
  sectionTitle: {fontSize: scale(13), fontWeight: '800', color: '#0F172A', marginTop: spacing.lg, marginBottom: scale(2)},
  card: {backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1, borderColor: '#E8EEF4', padding: spacing.lg},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between'},
  contractNo: {fontSize: scale(13), fontWeight: '800', color: '#0F172A'},
  cardSub: {fontSize: scale(10.5), color: '#94A3B8', marginTop: scale(3)},
  pill: {flexDirection: 'row', alignItems: 'center', gap: scale(5), paddingHorizontal: scale(10), paddingVertical: scale(5), borderRadius: radius.pill},
  pillDue: {backgroundColor: '#FEF3C7'},
  pillPaid: {backgroundColor: '#DCFCE7'},
  pillText: {fontSize: scale(10), fontWeight: '800'},
  pillDueText: {color: '#B45309'},
  pillPaidText: {color: '#15803D'},
  amountBox: {marginTop: spacing.lg, backgroundColor: '#F8FAFC', borderRadius: radius.md, padding: spacing.md, borderWidth: 1, borderColor: '#EEF2F6'},
  amountLabel: {fontSize: scale(10), color: '#94A3B8', fontWeight: '700', marginBottom: scale(4)},
  amountValue: {fontSize: scale(18), fontWeight: '800'},
  rows: {marginTop: spacing.md},
  row: {flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: scale(9), borderBottomWidth: 1, borderBottomColor: '#F1F5F9'},
  rowLast: {borderBottomWidth: 0, paddingBottom: 0},
  rowLabel: {fontSize: scale(11.5), color: '#64748B', fontWeight: '500'},
  rowValue: {fontSize: scale(11.5), color: '#0F172A', fontWeight: '700', flex: 1, textAlign: 'right'},
  note: {marginTop: spacing.md, fontSize: scale(10.5), color: '#64748B', lineHeight: scale(16), backgroundColor: '#FFFBEB', padding: spacing.sm, borderRadius: radius.sm},
  empty: {alignItems: 'center', justifyContent: 'center', paddingVertical: scale(60), paddingHorizontal: spacing.xl},
  emptyTitle: {fontSize: fontSize.md, fontWeight: '800', color: '#0F172A', marginTop: spacing.md},
  emptyText: {fontSize: fontSize.sm, color: '#94A3B8', textAlign: 'center', marginTop: scale(6)},
});

export default CommissionsScreen;
