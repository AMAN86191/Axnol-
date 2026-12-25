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
import {DrawerActions, useFocusEffect, useNavigation} from '@react-navigation/native';
import {
  AlertCircle,
  CalendarDays,
  ChevronRight,
  Clock,
  FileSignature,
  Menu,
  Percent,
  Target,
} from 'lucide-react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import CommonHeader from '../../../components/ui/CommonHeader';
import BrandFooter from '../../../components/ui/BrandFooter';
import Skeleton from '../../../components/ui/Skeleton';
import {colors, fontSize, radius, scale, shadows, spacing} from '../../../theme';
import {useAppDispatch, useAppSelector} from '../../../redux/hooks';
import {fetchContractsSlice} from '../../../redux/ContractSlice';
import {ContractRecord} from '../../../api/ContractProvider';
import {fmtDate, fmtMoney, getContractMeta} from '../contractUtils';





const ProgressBar = ({percent, color}: {percent?: number; color: string}) => {
  const p = Math.max(0, Math.min(100, Number(percent || 0)));
  return (
    <View style={styles.progressTrack}>
      <View style={[styles.progressFill, {width: `${p}%`, backgroundColor: color}]} />
    </View>
  );
};

const ContractCard = ({item, onPress}: {item: ContractRecord; onPress: () => void}) => {
  const meta = getContractMeta(item.state);
  const daysLeft = Number(item.days_left || 0);

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.85} onPress={onPress}>
      <View style={styles.cardTop}>
        <View style={styles.cardIdentity}>
          <View style={styles.cardIcon}>
            <FileSignature size={scale(17)} color={colors.primary} strokeWidth={2.1} />
          </View>
          <View style={styles.cardTitleBlock}>
            <Text style={styles.contractNo} numberOfLines={1}>
              {item.contract_number || `Contract #${item.id}`}
            </Text>
            <View style={styles.cardDates}>
              <CalendarDays size={scale(11)} color={colors.textMuted} strokeWidth={2} />
              <Text style={styles.cardDatesText}>
                {fmtDate(item.start_date)} – {fmtDate(item.end_date)}
              </Text>
            </View>
          </View>
        </View>
        <ChevronRight size={scale(18)} color="#CBD5E1" strokeWidth={2.4} />
      </View>

      <View style={styles.badgeRow}>
        <View style={[styles.stateBadge, {backgroundColor: meta.bg}]}>
          <View style={[styles.stateDot, {backgroundColor: meta.dot}]} />
          <Text style={[styles.stateText, {color: meta.text}]}>{meta.shortLabel}</Text>
        </View>
        {/* {item.discount_percent != null ? (
          <View style={styles.discountChip}>
            <Percent size={scale(10)} color={colors.primary} strokeWidth={2.4} />
            <Text style={styles.discountChipText}>{item.discount_percent}% discount</Text>
          </View>
        ) : null} */}
      </View>

      {item.can_respond ? (
        <View style={styles.actionBanner}>
          <AlertCircle size={scale(14)} color="#B45309" strokeWidth={2.3} />
          <Text style={styles.actionBannerText}>Action required: review and respond</Text>
          <ChevronRight size={scale(13)} color="#B45309" strokeWidth={2.5} />
        </View>
      ) : null}

      <View style={styles.progressBlock}>
        <View style={styles.progressRow}>
          <Text style={styles.progressLabel}>Target progress</Text>
          <Text style={[styles.progressPct, {color: meta.progress}]}>
            {Math.max(0, Math.min(100, Number(item.progress_percent || 0)))}%
          </Text>
        </View>
        <ProgressBar percent={item.progress_percent} color={meta.progress} />
      </View>

      <View style={styles.divider} />

      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Target</Text>
          <Text style={styles.statValue}>{fmtMoney(item.target_amount)}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Achieved</Text>
          <Text style={[styles.statValue, {color: colors.approved}]}>
            {fmtMoney(item.achieved_amount)}
          </Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Remaining</Text>
          <Text style={[styles.statValue, {color: colors.warning}]}>
            {fmtMoney(item.remaining_amount)}
          </Text>
        </View>
      </View>

      <View style={styles.cardFooter}>
        <View style={styles.daysPill}>
          <Clock size={scale(12)} color={colors.textSecondary} strokeWidth={2.2} />
          <Text style={styles.daysText}>
            {daysLeft > 0 ? `${daysLeft} days left` : daysLeft === 0 ? 'Ends today' : 'Period ended'}
          </Text>
        </View>
        <Text style={styles.viewDetails}>View details</Text>
      </View>
    </TouchableOpacity>
  );
};

const ContractCardSkeleton = () => (
  <View style={styles.card}>
    <View style={styles.skeletonTop}>
      <Skeleton width={scale(40)} height={scale(40)} borderRadius={radius.md} />
      <View style={styles.skeletonLines}>
        <Skeleton width="55%" height={scale(13)} />
        <Skeleton width="70%" height={scale(10)} />
      </View>
    </View>
    <Skeleton width={scale(110)} height={scale(20)} borderRadius={radius.pill} style={{marginTop: spacing.md}} />
    <Skeleton width="100%" height={scale(8)} borderRadius={radius.pill} style={{marginTop: spacing.lg}} />
    <View style={styles.statsRow}>
      <Skeleton height={scale(40)} borderRadius={radius.md} />
      <Skeleton height={scale(40)} borderRadius={radius.md} />
      <Skeleton height={scale(40)} borderRadius={radius.md} />
    </View>
  </View>
);

export const ContractsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const {contracts, contractsLoading, contractsError} = useAppSelector((s: any) => s.contract);


  const load = useCallback(() => {
    dispatch(fetchContractsSlice())
      .unwrap()
      .catch(() => undefined);
  }, [dispatch]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const list = useMemo<ContractRecord[]>(() => [...(contracts || [])], [contracts]);


  const sorted = useMemo(() => {
    return [...list].sort((a: ContractRecord, b: ContractRecord) => {
      const ar = a.can_respond ? 1 : 0;
      const br = b.can_respond ? 1 : 0;
      if (br !== ar) return br - ar;
      return Number(b.id || 0) - Number(a.id || 0);
    });
  }, [list]);

  const refreshing = contractsLoading && list.length > 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CommonHeader
        title="My Contracts"
        showBack={false}
        left={
          <TouchableOpacity
            style={styles.headerBtn}
            activeOpacity={0.7}
            onPress={() => navigation.dispatch(DrawerActions.openDrawer())}>
            <Menu size={scale(22)} color="#1E293B" strokeWidth={2.2} />
          </TouchableOpacity>
        }
      />

      <FlatList
        data={sorted}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={[styles.list, {paddingBottom: insets.bottom + scale(30)}]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={load}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
     
        ListEmptyComponent={
          contractsLoading && list.length === 0 ? (
            <View style={styles.skeletonList}>
              <ContractCardSkeleton />
              <ContractCardSkeleton />
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Target size={scale(30)} color={colors.primary} strokeWidth={1.8} />
              </View>
              <Text style={styles.emptyTitle}>
                {contractsError ? 'Could not load contracts' : 'No contracts yet'}
              </Text>
              <Text style={styles.emptyText}>
                {contractsError
                  ? contractsError?.message || 'Please pull to retry or try again.'
                  : 'Your contracts from Axnol will appear here.'}
              </Text>
              {contractsError ? (
                <TouchableOpacity style={styles.retryBtn} activeOpacity={0.85} onPress={load}>
                  <Text style={styles.retryText}>Try Again</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )
        }
        ListFooterComponent={
          <View style={styles.footerWrap}>
            <BrandFooter title={'Stronger partnerships,\nbuilt on trust'} />
          </View>
        }
        renderItem={({item}) => (
          <ContractCard
            item={item}
            onPress={() => navigation.navigate('ContractDetails', {contractId: item.id})}
          />
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F8FAFC'},
  headerBtn: {padding: scale(4)},
  list: {padding: spacing.lg, gap: spacing.md},
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.lg,
    ...shadows.small,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  cardIdentity: {flexDirection: 'row', alignItems: 'center', flex: 1, gap: spacing.md},
  cardIcon: {
    width: scale(42),
    height: scale(42),
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleBlock: {flex: 1},
  contractNo: {
    fontSize: scale(13.5),
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  cardDates: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    marginTop: scale(4),
  },
  cardDatesText: {
    fontSize: scale(10),
    fontWeight: '600',
    color: colors.textMuted,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  stateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    paddingHorizontal: scale(10),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
  },
  stateDot: {width: scale(6), height: scale(6), borderRadius: scale(3)},
  stateText: {fontSize: scale(10), fontWeight: '800'},
  discountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
  },
  discountChipText: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: colors.primary,
  },
  actionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(7),
    marginTop: spacing.md,
    backgroundColor: colors.warningLight,
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: spacing.md,
    paddingVertical: scale(9),
    borderRadius: radius.md,
  },
  actionBannerText: {
    flex: 1,
    fontSize: scale(10.5),
    fontWeight: '700',
    color: '#B45309',
  },
  progressBlock: {marginTop: spacing.lg},
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(7),
  },
  progressLabel: {
    fontSize: scale(10.5),
    color: colors.textSecondary,
    fontWeight: '700',
  },
  progressPct: {fontSize: scale(12), fontWeight: '800'},
  progressTrack: {
    height: scale(8),
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {height: '100%', borderRadius: radius.pill},
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  statsRow: {flexDirection: 'row', gap: spacing.sm},
  statBox: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: scale(8),
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  statLabel: {
    fontSize: scale(9),
    color: colors.textMuted,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: scale(4),
  },
  statValue: {
    fontSize: scale(10.5),
    color: colors.text,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  daysPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    paddingHorizontal: scale(9),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
    backgroundColor: colors.background,
  },
  daysText: {
    fontSize: scale(10),
    fontWeight: '700',
    color: colors.textSecondary,
  },
  viewDetails: {
    fontSize: scale(10.5),
    fontWeight: '800',
    color: colors.primary,
  },
  skeletonList: {gap: spacing.md},
  skeletonTop: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  skeletonLines: {flex: 1, gap: scale(7)},
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(70),
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    width: scale(72),
    height: scale(72),
    borderRadius: scale(36),
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontSize: fontSize.md,
    fontWeight: '800',
    color: colors.text,
  },
  emptyText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: scale(19),
    marginTop: scale(6),
  },
  retryBtn: {
    height: scale(38),
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    fontSize: fontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footerWrap: {
    marginHorizontal: -spacing.lg,
    marginTop: spacing.lg,
  },
});

export default ContractsScreen;
