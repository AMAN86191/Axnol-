import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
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
  Sparkles,
  Ticket,
} from 'lucide-react-native';
import CachedImage from '../../../components/ui/CachedImage';
import {colors, radius, scale, shadows} from '../../../theme';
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

const money = (v?: number | string | null) => {
  const n = Number(v);
  return Number.isFinite(n)
    ? n.toLocaleString('en-IN', {maximumFractionDigits: 2})
    : String(v ?? '');
};

const discountText = (o: OfferItem) => {
  const val = money(o.value);
  if (val) {
    return o.value_type === 'flat' ? `₹${val} OFF` : `${val}% OFF`;
  }
  const label = o.label?.trim();
  return label ? label.toUpperCase() : 'SPECIAL OFFER';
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

const expiryText = (o: OfferItem) => {
  const end = formatDate(o.ends_at);
  return end ? `Till ${end}` : validityText(o);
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
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const expiry = expiryText(offer);
  const hasMin =
    offer.min_order_amount != null && String(offer.min_order_amount) !== '';
  const hasCode = Boolean(offer.is_coupon && offer.code);
  const showBanner = Boolean(offer.banner_url);

  useEffect(
    () => () => {
      if (copyTimer.current) {
        clearTimeout(copyTimer.current);
      }
    },
    [],
  );

  const handleCopy = () => {
    if (!offer.code) return;
    Clipboard.setString(offer.code);
    setCopied(true);
    if (copyTimer.current) {
      clearTimeout(copyTimer.current);
    }
    copyTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  const badgeIcon = offer.is_coupon ? (
    <Ticket size={scale(10)} color="#FFFFFF" strokeWidth={2.3} />
  ) : offer.is_personal ? (
    <Gift size={scale(10)} color="#FFFFFF" strokeWidth={2.3} />
  ) : (
    <Sparkles size={scale(10)} color="#FFFFFF" strokeWidth={2.3} />
  );

  return (
    <View style={styles.cardShadow}>
      <View style={styles.cardClip}>
        {showBanner ? (
          <CachedImage
            uri={offer.banner_url}
            style={styles.banner}
            resizeMode="cover"
          />
        ) : (
          <LinearGradient
            colors={[colors.primary, colors.primaryDark]}
            start={{x: 0, y: 0}}
            end={{x: 1, y: 1}}
            style={styles.banner}
          />
        )}

        <LinearGradient
          pointerEvents="none"
          colors={[
            'rgba(7,24,44,0.72)',
            'rgba(7,24,44,0.54)',
            'rgba(7,24,44,0.84)',
          ]}
          locations={[0, 0.48, 1]}
          start={{x: 0, y: 0}}
          end={{x: 0, y: 1}}
          style={styles.overlay}
        />

        <View style={styles.content}>
          <View style={styles.topRow}>
            <View style={styles.typeBadge}>
              {badgeIcon}
              <Text style={styles.typeBadgeText} numberOfLines={1}>
                {badgeText(offer)}
              </Text>
            </View>
            {expiry ? (
              <View style={styles.expiryBadge}>
                <CalendarDays
                  size={scale(10)}
                  color="rgba(255,255,255,0.92)"
                  strokeWidth={2.2}
                />
                <Text style={styles.expiryText} numberOfLines={1}>
                  {expiry}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.middle}>
            <Text style={styles.discount} numberOfLines={1}>
              {discountText(offer)}
            </Text>
            <Text style={styles.title} numberOfLines={2}>
              {offer.name || 'Exclusive Offer'}
            </Text>
            {/* <View style={styles.scopeRow}>
              <Layers
                size={scale(10)}
                color="rgba(255,255,255,0.8)"
                strokeWidth={2.2}
              />
              <Text style={styles.scopeText} numberOfLines={2}>
                {appliesText(offer)}
              </Text>
            </View> */}
          </View>

          <View style={styles.divider} />

          <View style={styles.bottomRow}>
            <View style={styles.minPill}>
              <BadgePercent
                size={scale(10)}
                color="#FFFFFF"
                strokeWidth={2.2}
              />
              <Text style={styles.minText} numberOfLines={1}>
                {hasMin ? `Min. ₹${money(offer.min_order_amount)}` : 'No min. order'}
              </Text>
            </View>

            {hasCode ? (
              <TouchableOpacity
                style={[styles.codePill, copied && styles.codePillCopied]}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Copy coupon code ${offer.code}`}
                onPress={handleCopy}>
                <Text style={styles.codeText} numberOfLines={1}>
                  {offer.code}
                </Text>
                {copied ? (
                  <Check
                    size={scale(11)}
                    color={colors.success}
                    strokeWidth={2.8}
                  />
                ) : (
                  <Copy
                    size={scale(10)}
                    color={colors.primary}
                    strokeWidth={2.4}
                  />
                )}
              </TouchableOpacity>
            ) : (
              <View style={styles.autoPill}>
                <Check size={scale(10)} color="#FFFFFF" strokeWidth={2.6} />
                <Text style={styles.autoText} numberOfLines={1}>
                  Auto-applied
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  );
};

export const OffersSection: React.FC<{offers: OfferItem[]}> = ({offers}) => {
  const {width: windowWidth} = useWindowDimensions();
  const cardWidth = Math.max(0, windowWidth - scale(28));
  const step = cardWidth + scale(12);
  const scrollRef = useRef<ScrollView>(null);
  const activeIndex = useRef(0);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const indicatorWidth = useRef(new Animated.Value(scale(18))).current;

  useEffect(() => {
    activeIndex.current = 0;
    setPage(0);
    setPaused(false);
    scrollRef.current?.scrollTo({x: 0, animated: false});
  }, [offers.length, cardWidth]);

  useEffect(() => {
    indicatorWidth.setValue(scale(6));
    Animated.timing(indicatorWidth, {
      toValue: scale(18),
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [page, indicatorWidth]);

  useEffect(() => {
    if (offers.length < 2 || paused) return;
    const timer = setInterval(() => {
      const next = (activeIndex.current + 1) % offers.length;
      activeIndex.current = next;
      setPage(next);
      scrollRef.current?.scrollTo({x: next * step, animated: true});
    }, 4500);
    return () => clearInterval(timer);
  }, [offers.length, step, paused]);

  const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next =
      step > 0
        ? Math.max(
            0,
            Math.min(
              offers.length - 1,
              Math.round(event.nativeEvent.contentOffset.x / step),
            ),
          )
        : 0;
    activeIndex.current = next;
    setPage(next);
    setPaused(false);
  };

  const goTo = (index: number) => {
    if (index < 0 || index >= offers.length) return;
    activeIndex.current = index;
    setPage(index);
    setPaused(false);
    scrollRef.current?.scrollTo({x: index * step, animated: true});
  };

  if (!offers.length) return null;

  return (
    <View>
      <HomeSectionHeader title="Offers For You" />
      <ScrollView
        ref={scrollRef}
        horizontal
        decelerationRate="fast"
        snapToInterval={step}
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
            <TouchableOpacity
              key={String(offer.id ?? index)}
              activeOpacity={0.8}
              hitSlop={{top: 8, bottom: 8, left: 4, right: 4}}
              onPress={() => goTo(index)}
              style={styles.dotHit}>
              {index === page ? (
                <Animated.View
                  style={[styles.dot, styles.activeDot, {width: indicatorWidth}]}
                />
              ) : (
                <View style={styles.dot} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    gap: scale(12),
    // paddingBottom: scale(3),
    // paddingTop: scale(2),
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(4),
    marginTop: scale(4),
  },
  dotHit: {
    paddingVertical: scale(4),
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: scale(6),
    height: scale(6),
    borderRadius: scale(3),
    backgroundColor: 'rgba(10,77,140,0.24)',
  },
  activeDot: {
    height: scale(6),
    borderRadius: scale(3),
    backgroundColor: colors.primary,
  },
  cardShadow: {
    width: '100%',
    borderRadius: scale(20),
    backgroundColor: colors.surface,
    ...shadows.small,
  },
  cardClip: {
    borderRadius: scale(20),
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  banner: {
    ...StyleSheet.absoluteFillObject,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    // height: scale(228),
    paddingHorizontal: scale(18),
    paddingTop: scale(16),
    paddingBottom: scale(15),
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    flexShrink: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: radius.pill,
    paddingHorizontal: scale(9),
    paddingVertical: scale(4),
  },
  typeBadgeText: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  expiryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    flexShrink: 1,
    backgroundColor: 'rgba(7,24,44,0.28)',
    borderRadius: radius.pill,
    paddingHorizontal: scale(8),
    paddingVertical: scale(4),
  },
  expiryText: {
    fontSize: scale(9.5),
    fontWeight: '600',
    color: 'rgba(255,255,255,0.92)',
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: scale(6),
  },
  discount: {
    fontSize: scale(28),
    fontWeight: '800',
    lineHeight: scale(38),
    letterSpacing: -0.8,
    color: '#FFFFFF',
  },
  title: {
    fontSize: scale(13),
    fontWeight: '700',
    lineHeight: scale(19),
    color: 'rgba(255,255,255,0.96)',
    marginTop: scale(4),
  },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(5),
    marginTop: scale(8),
  },
  scopeText: {
    flex: 1,
    fontSize: scale(10.5),
    lineHeight: scale(15),
    fontWeight: '500',
    color: 'rgba(255,255,255,0.82)',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginBottom: scale(11),
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  minPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    flexShrink: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: radius.pill,
    paddingHorizontal: scale(9),
    paddingVertical: scale(6),
  },
  minText: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: '#FFFFFF',
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(6),
    flexShrink: 1,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radius.pill,
    paddingHorizontal: scale(10),
    paddingVertical: scale(6),
  },
  codePillCopied: {
    backgroundColor: colors.successLight,
  },
  codeText: {
    fontSize: scale(10.5),
    fontWeight: '800',
    letterSpacing: 0.4,
    color: colors.primaryDark,
  },
  autoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(4),
    flexShrink: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.pill,
    paddingHorizontal: scale(9),
    paddingVertical: scale(6),
  },
  autoText: {
    fontSize: scale(9.5),
    fontWeight: '700',
    color: 'rgba(255,255,255,0.94)',
  },
});

export default OffersSection;
