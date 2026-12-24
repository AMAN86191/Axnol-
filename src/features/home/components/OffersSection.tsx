import React, {useEffect, useRef, useState} from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import LinearGradient from 'react-native-linear-gradient';
import {
  BadgePercent,
  CalendarDays,
  Check,
  Copy,
  Gift,
  Layers,
  Percent,
  Sparkles,
  Ticket,
} from 'lucide-react-native';
import CachedImage from '../../../components/ui/CachedImage';
import {colors, radius, scale} from '../../../theme';
import HomeSectionHeader from './HomeSectionHeader';

export interface OfferItem {
  id?: number | string;
  name?: string;
  banner_url?: string | null;
  is_personal?: boolean;
  is_coupon?: boolean;
  code?: string | null;
  module?: string | null;
  module_label?: string | null;
  value_type?: 'percent' | 'flat' | string;
  value?: number | string;
  label?: string;
  min_order_amount?: number | string | null;
  starts_at?: string;
  ends_at?: string;
  applies_to?: string;
  categories?: {id: number; name: string}[];
  products?: {id: number; name: string}[];
}

type Theme = {
  gradient: [string, string];
  accent: string;
  pillBg: string;
  overlay: [string, string, string];
};

const MODULE_THEMES: Record<string, Theme> = {
  special_offer: {
    gradient: ['#0B7ED1', '#083B72'],
    accent: '#FDE68A',
    pillBg: 'rgba(255,255,255,0.18)',
    overlay: ['rgba(4,16,30,0.9)', 'rgba(4,16,30,0.62)', 'rgba(4,16,30,0.1)'],
  },
  annual: {
    gradient: ['#1E3A8A', '#0F172A'],
    accent: '#FBBF24',
    pillBg: 'rgba(251,191,36,0.2)',
    overlay: ['rgba(10,18,44,0.9)', 'rgba(10,18,44,0.6)', 'rgba(10,18,44,0.1)'],
  },
  monthly: {
    gradient: ['#0F766E', '#064E3B'],
    accent: '#A7F3D0',
    pillBg: 'rgba(167,243,208,0.2)',
    overlay: ['rgba(4,40,34,0.9)', 'rgba(4,40,34,0.6)', 'rgba(4,40,34,0.1)'],
  },
  stock_clearance: {
    gradient: ['#EA580C', '#9A3412'],
    accent: '#FED7AA',
    pillBg: 'rgba(254,215,170,0.22)',
    overlay: ['rgba(64,20,4,0.9)', 'rgba(64,20,4,0.6)', 'rgba(64,20,4,0.1)'],
  },
};

const COUPON_THEME: Theme = {
  gradient: ['#0B7ED1', '#073660'],
  accent: '#FDE68A',
  pillBg: 'rgba(253,230,138,0.2)',
  overlay: ['rgba(4,22,44,0.9)', 'rgba(4,22,44,0.62)', 'rgba(4,22,44,0.1)'],
};

const PERSONAL_THEME: Theme = {
  gradient: ['#6D28D9', '#3B1D75'],
  accent: '#E9D5FF',
  pillBg: 'rgba(233,213,255,0.22)',
  overlay: ['rgba(30,12,64,0.9)', 'rgba(30,12,64,0.6)', 'rgba(30,12,64,0.1)'],
};

const FLAT_THEME: Theme = {
  gradient: ['#0F766E', '#064E3B'],
  accent: '#A7F3D0',
  pillBg: 'rgba(167,243,208,0.2)',
  overlay: ['rgba(4,40,34,0.9)', 'rgba(4,40,34,0.62)', 'rgba(4,40,34,0.1)'],
};

const DEFAULT_THEME: Theme = {
  gradient: ['#0A4D8C', '#073660'],
  accent: '#FDE68A',
  pillBg: 'rgba(255,255,255,0.18)',
  overlay: ['rgba(4,22,44,0.9)', 'rgba(4,22,44,0.62)', 'rgba(4,22,44,0.1)'],
};

const getTheme = (o: OfferItem): Theme => {
  if (o.module && MODULE_THEMES[o.module]) return MODULE_THEMES[o.module];
  if (o.is_coupon) return COUPON_THEME;
  if (o.is_personal) return PERSONAL_THEME;
  if (o.value_type === 'flat') return FLAT_THEME;
  return DEFAULT_THEME;
};

const money = (v?: number | string | null) => {
  const n = Number(v);
  return Number.isFinite(n)
    ? n.toLocaleString('en-IN', {maximumFractionDigits: 2})
    : String(v ?? '');
};

const headlineText = (o: OfferItem) => {
  if (o.label && String(o.label).trim()) return String(o.label).trim();
  const val = money(o.value);
  if (!val) return 'Special Offer';
  return o.value_type === 'flat' ? `₹ ${val} off` : `${val}% off`;
};

const formatDate = (v?: string) => {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short'});
};

const validityText = (o: OfferItem) => {
  const start = formatDate(o.starts_at);
  const end = formatDate(o.ends_at);
  if (start && end) return `${start} – ${end}`;
  if (end) return `Till ${end}`;
  if (start) return `From ${start}`;
  return '';
};

const appliesText = (o: OfferItem) => {
  if (o.applies_to === 'products') {
    const names = (o.products ?? []).map(p => p.name).filter(Boolean);
    if (!names.length) return 'On selected products';
    const shown = names.slice(0, 2).join(', ');
    return names.length > 2
      ? `On ${shown} +${names.length - 2}`
      : `On ${shown}`;
  }
  if (o.applies_to === 'categories') {
    const names = (o.categories ?? []).map(c => c.name).filter(Boolean);
    if (!names.length) return 'On selected categories';
    const shown = names.slice(0, 2).join(', ');
    return names.length > 2
      ? `On ${shown} +${names.length - 2}`
      : `On ${shown}`;
  }
  return 'On all products';
};

const badgeText = (o: OfferItem) =>
  o.module_label ||
  (o.is_coupon ? 'Coupon Offer' : o.is_personal ? 'Just For You' : 'Offer');

const OfferCard: React.FC<{offer: OfferItem}> = ({offer}) => {
  const [copied, setCopied] = useState(false);
  const theme = getTheme(offer);
  const valid = validityText(offer);
  const hasMin =
    offer.min_order_amount != null && String(offer.min_order_amount) !== '';
  const hasCode = Boolean(offer.is_coupon && offer.code);
  const isFlat = offer.value_type === 'flat';
  const showBanner = Boolean(offer.banner_url);

  const handleCopy = () => {
    if (!offer.code) return;
    Clipboard.setString(offer.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <View style={styles.cardShadow}>
      <View style={styles.cardClip}>
        {showBanner ? (
          <CachedImage
            uri={offer.banner_url}
            style={styles.banner}
          />
        ) : (
          <LinearGradient
            colors={theme.gradient}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.banner}
          />
        )}

        <LinearGradient
          pointerEvents="none"
          colors={theme.overlay}
          locations={[0, 0.52, 1]}
          start={{x: 0, y: 1}}
          end={{x: 1, y: 0}}
          style={styles.overlay}
        />

        <View style={styles.content}>
          <View style={styles.topRow}>
            <View style={[styles.badge, {backgroundColor: theme.pillBg}]}>
              {offer.is_coupon ? (
                <Ticket size={scale(10)} color={theme.accent} strokeWidth={2.4} />
              ) : offer.is_personal ? (
                <Gift size={scale(10)} color={theme.accent} strokeWidth={2.4} />
              ) : (
                <Sparkles size={scale(10)} color={theme.accent} strokeWidth={2.4} />
              )}
              <Text style={[styles.badgeText, {color: theme.accent}]}>
                {badgeText(offer)}
              </Text>
            </View>
            {valid ? (
              <View style={styles.validityPill}>
                <CalendarDays
                  size={scale(9.5)}
                  color="rgba(255,255,255,0.92)"
                  strokeWidth={2.2}
                />
                <Text style={styles.validityText} numberOfLines={1}>
                  {formatDate(offer.ends_at) || valid}
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.headline} numberOfLines={1}>
            {headlineText(offer)}
          </Text>
          <Text style={styles.offerName} numberOfLines={1}>
            {offer.name || 'Exclusive Offer'}
          </Text>

          <View style={styles.scopeRow}>
            <Layers
              size={scale(10)}
              color="rgba(255,255,255,0.85)"
              strokeWidth={2.2}
            />
            <Text style={styles.scopeText} numberOfLines={1}>
              {appliesText(offer)}
            </Text>
          </View>

          <View style={styles.perforation}>
            <View style={[styles.notch, styles.notchLeft]} />
            <View style={styles.dashLine} />
            <View style={[styles.notch, styles.notchRight]} />
          </View>

          <View style={styles.footerRow}>
            {hasCode ? (
              <TouchableOpacity
                style={styles.codePill}
                activeOpacity={0.8}
                onPress={handleCopy}>
                <Text style={styles.codeText} numberOfLines={1}>
                  {offer.code}
                </Text>
                {copied ? (
                  <Check size={scale(11)} color="#FFFFFF" strokeWidth={2.8} />
                ) : (
                  <Copy size={scale(10)} color="#FFFFFF" strokeWidth={2.4} />
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.minPill}>
                {isFlat ? (
                  <BadgePercent
                    size={scale(10)}
                    color={colors.primary}
                    strokeWidth={2.3}
                  />
                ) : (
                  <Percent
                    size={scale(10)}
                    color={colors.primary}
                    strokeWidth={2.3}
                  />
                )}
                <Text style={styles.minText} numberOfLines={1}>
                  {hasMin ? `Min. ₹${money(offer.min_order_amount)}` : 'No min. order'}
                </Text>
              </View>
            )}
            <Text style={styles.footerHint} numberOfLines={1}>
              {hasCode ? (copied ? 'Copied!' : 'Tap to copy') : 'Auto-applied'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

export const OffersSection: React.FC<{offers: OfferItem[]}> = ({offers}) => {
  const {width: windowWidth} = useWindowDimensions();
  const cardWidth = Math.max(0, windowWidth - scale(28));
  const scrollRef = useRef<ScrollView>(null);
  const activeIndex = useRef(0);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    activeIndex.current = 0;
    setPage(0);
    scrollRef.current?.scrollTo({x: 0, animated: false});
  }, [offers.length, cardWidth]);

  useEffect(() => {
    if (offers.length < 2 || paused) return;
    const timer = setInterval(() => {
      const next = (activeIndex.current + 1) % offers.length;
      activeIndex.current = next;
      setPage(next);
      scrollRef.current?.scrollTo({x: next * (cardWidth + scale(12)), animated: true});
    }, 4500);
    return () => clearInterval(timer);
  }, [offers.length, cardWidth, paused]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.max(
      0,
      Math.min(
        offers.length - 1,
        Math.round(event.nativeEvent.contentOffset.x / (cardWidth + scale(12))),
      ),
    );
    activeIndex.current = next;
    setPage(next);
    setPaused(false);
  };

  if (!offers.length) return null;
  return (
    <View>
      <HomeSectionHeader title="Offers For You" />
      <ScrollView
        ref={scrollRef}
        horizontal
        decelerationRate="fast"
        snapToInterval={cardWidth + scale(12)}
        snapToAlignment="start"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        onScrollBeginDrag={() => setPaused(true)}
        onScrollEndDrag={handleScrollEnd}
        onMomentumScrollEnd={handleScrollEnd}>
        {offers.map((offer, i) => (
          <View key={String(offer.id ?? i)} style={{width: cardWidth}}>
            <OfferCard offer={offer} />
          </View>
        ))}
      </ScrollView>
      {offers.length > 1 ? (
        <View
          style={styles.pagination}
          accessibilityLabel={`Offer ${page + 1} of ${offers.length}`}>
          {offers.map((offer, index) => (
            <View
              key={String(offer.id ?? index)}
              style={[styles.dot, index === page && styles.activeDot]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: scale(12),
    paddingBottom: scale(3),
    paddingTop: scale(2),
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(5),
    marginTop: scale(9),
  },
  dot: {
    width: scale(5),
    height: scale(5),
    borderRadius: scale(3),
    backgroundColor: '#CBD5E1',
  },
  activeDot: {
    width: scale(18),
    backgroundColor: colors.primary,
  },
  cardShadow: {
    width: '100%',
    borderRadius: radius.lg,
    backgroundColor: '#FFFFFF',
    shadowColor: '#102A43',
    shadowOffset: {width: 0, height: 7},
    shadowOpacity: 0.17,
    shadowRadius: 13,
    elevation: 5,
  },
  cardClip: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  banner: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    minHeight: scale(214),
    paddingHorizontal: scale(19),
    paddingTop: scale(17),
    paddingBottom: scale(15),
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(6),
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
  },
  badgeText: {
    fontSize: scale(9.5),
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  validityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(3),
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: scale(7),
    paddingVertical: scale(4),
    borderRadius: radius.pill,
  },
  validityText: {
    fontSize: scale(9),
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  headline: {
    fontSize: scale(34),
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: scale(20),
    lineHeight: scale(37),
    color: '#FFFFFF',
  },
  offerName: {
    fontSize: scale(13.5),
    fontWeight: '700',
    color: 'rgba(255,255,255,0.94)',
    marginTop: scale(2),
  },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    marginTop: scale(12),
  },
  scopeText: {
    flex: 1,
    fontSize: scale(10),
    fontWeight: '500',
    color: 'rgba(255,255,255,0.85)',
  },
  perforation: {
    height: scale(1),
    marginTop: scale(12),
    marginBottom: scale(10),
    marginHorizontal: -scale(19),
    flexDirection: 'row',
    alignItems: 'center',
  },
  notch: {
    width: scale(12),
    height: scale(12),
    borderRadius: scale(6),
    backgroundColor: '#F8FAFC',
  },
  notchLeft: {marginLeft: -scale(6)},
  notchRight: {marginRight: -scale(6)},
  dashLine: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.4)',
    borderStyle: 'dashed',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(6),
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: scale(9),
    paddingVertical: scale(5),
    borderRadius: radius.sm,
  },
  codeText: {
    fontSize: scale(11),
    fontWeight: '900',
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  minPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    backgroundColor: '#FFFFFF',
    paddingHorizontal: scale(8),
    paddingVertical: scale(5),
    borderRadius: radius.pill,
  },
  minText: {
    fontSize: scale(9.5),
    fontWeight: '800',
    color: colors.primary,
  },
  footerHint: {
    fontSize: scale(9),
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
  },
});

export default OffersSection;
