import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { colors, scale, shadows } from '../../theme';
import { formatPrice } from '../../utils/formatPrice';
import AddToCartButton from '../../features/cart/components/AddToCartButton';
import WishlistButton from '../../features/wishlist/components/WishlistButton';
import CachedImage from './CachedImage';

export interface ProductCardData {
  id: string;
  name: string;
  image?: string;
  code?: string;
  price: number;
  unit?: string;
  qty?: number | string;
  size?: string;
  rateChartId?: string | number;
  mrp?: number;
  discountLabel?: string;
}

const splitDiscountParts = (value: string): string[] =>
  value
    .split(/\s*(?:\+|\||\/|,|;|\n)\s*/i)
    .map(part => part.trim())
    .filter(Boolean);

const normalizeDiscountText = (value: string): string =>
  value.replace(/\s+/g, ' ').trim().toUpperCase();

const formatPrimaryDiscount = (label: string): string => {
  let text = normalizeDiscountText(label).replace(/^\+\s*/, '').trim();
  if (!text) return '';
  if (/\bOFF\b/.test(text)) return text;
  const token = text.match(
    /(?:\d+(?:[.,]\d+)?\s*%|(?:₹|RS\.?|INR)\s*\d+(?:[.,]\d+)?)/i,
  );
  return token ? `${token[0].trim()} OFF` : `${text} OFF`;
};

const collectDiscountLabels = (product: ProductCardData): string[] => {
  const raw = product as any;
  const candidates: unknown[] = [
    raw?.discountLabels,
    raw?.discount_labels,
    raw?.discounts,
    raw?.offers,
    product.discountLabel,
  ];
  const labels: string[] = [];

  const pushLabel = (value: unknown) => {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach(pushLabel);
      return;
    }
    if (typeof value === 'object') {
      const obj = value as any;
      const text =
        obj?.label ?? obj?.discountLabel ?? obj?.discount_label ?? obj?.text ?? obj?.name;
      if (typeof text === 'string' && text.trim()) {
        splitDiscountParts(text).forEach(part => labels.push(part));
      }
      return;
    }
    if (typeof value === 'string') {
      splitDiscountParts(value).forEach(part => labels.push(part));
    }
  };

  candidates.forEach(pushLabel);

  const seen = new Set<string>();
  return labels
    .map(normalizeDiscountText)
    .filter(label => {
      const key = label.toLowerCase();
      if (!label || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const DiscountBadge: React.FC<{
  primaryText: string;
  moreOffers: number;
}> = ({ primaryText, moreOffers }) => {
  if (!primaryText) return null;

  return (
    <View style={styles.discountBadge} pointerEvents="none">
      <View style={styles.offerBadge}>
        <Text style={styles.offerBadgeText}>{primaryText}</Text>
      </View>
      {moreOffers > 0 ? (
        <View style={styles.offerBadge}>
          <Text style={styles.offerBadgeText}>
            {`+ ${moreOffers} more ${moreOffers === 1 ? 'offer' : 'offers'}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

interface ProductCardProps {
  product: ProductCardData;
  onPress: () => void;
  /** Container style, e.g. a width for grids or carousels. */
  style?: StyleProp<ViewStyle>;
  /** Soft gradient behind the image instead of plain white. */
  gradientImage?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  style,
  gradientImage = false,
}) => {
  const price = Number(product.price);
  const originalPrice = Number(product.mrp);
  const hasDiscount = Number.isFinite(originalPrice) && originalPrice > price;
  const savings = hasDiscount ? originalPrice - price : 0;
  const fallbackDiscount = hasDiscount
    ? product.discountLabel?.trim() ||
      `${Math.round((savings / originalPrice) * 100)}% off`
    : undefined;
  const discountLabels = hasDiscount ? collectDiscountLabels(product) : [];
  const primaryText = hasDiscount
    ? formatPrimaryDiscount(discountLabels[0] ?? fallbackDiscount ?? '')
    : '';
  const moreOffers = hasDiscount ? Math.max(0, discountLabels.length - 1) : 0;

  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }
  const cartProduct = {
    id: product.id,
    name: product.name,
    code: product.code,
    image: product.image,
    price: product.price,
    mrp: product.mrp,
    discountLabel: product.discountLabel,
    unit: product.unit,
    size: product.size ?? product.unit,
    rateChartId: product.rateChartId,
  } as any;

  const qty =
    product.qty !== undefined &&
    product.qty !== null &&
    String(product.qty).trim() !== ''
      ? String(product.qty).trim()
      : undefined;
  const unit =
    product.unit && product.unit.trim() && product.unit.trim() !== 'Unit'
      ? product.unit.trim()
      : undefined;
  const quantityLabel = [qty, unit].filter(Boolean).join(' ') || undefined;

  const image = (
    <>
      <View pointerEvents="none" style={styles.imageShadow} />
      <CachedImage
        uri={product.image}
        style={styles.img}
        resizeMode="contain"
      />
      <WishlistButton
        product={cartProduct}
        containerSize={26}
        size={14}
        style={styles.favBtn}
      />
      <View style={styles.discountBadgeArea}>
        <DiscountBadge primaryText={primaryText} moreOffers={moreOffers} />
      </View>
    </>
  );

  return (
    <TouchableOpacity
      style={[styles.card, style]}
      activeOpacity={0.85}
      onPress={onPress}>
      {gradientImage ? (
        <LinearGradient
          colors={['#F8FBFF', '#E8F2FB']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.imgArea}>
          {image}
        </LinearGradient>
      ) : (
        <View style={styles.imgArea}>{image}</View>
      )}

      <Text style={styles.name} numberOfLines={1}>
        {product.name}
      </Text>

      <Text style={styles.quantity} numberOfLines={1}>
        {quantityLabel ?? ''}
      </Text>

      <View style={styles.priceRow}>
        <View style={styles.priceDetails}>
          <Text style={styles.price} numberOfLines={1}>
            {formatPrice(product.price)}
          </Text>
          {hasDiscount ? (
            <Text style={styles.mrp} numberOfLines={1}>
              {formatPrice(originalPrice)}
            </Text>
          ) : null}
        </View>
        {hasDiscount ? (
          <View style={styles.savingsBadge}>
            <Text style={styles.savingsText} numberOfLines={1}>
              Save {formatPrice(savings)}
            </Text>
          </View>
        ) : null}
      </View>
      <AddToCartButton
        product={cartProduct}
        compact
        disabled={Number(product.price) === 0}
        style={styles.cartButton}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: scale(17),
    padding: scale(9),
    ...shadows.small,
  },
  imgArea: {
    height: scale(128),
    borderRadius: scale(13),
    backgroundColor: '#F5F8FC',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: scale(25),
    paddingBottom: scale(5),
    paddingHorizontal: scale(7),
    marginBottom: scale(8),
    overflow: 'hidden',
  },
  img: {
    width: '90%',
    height: '90%',
    zIndex: 1,
  },
  imageShadow: {
    position: 'absolute',
    bottom: scale(7),
    width: '54%',
    height: scale(8),
    borderRadius: scale(50),
    backgroundColor: '#AAB7C8',
    opacity: 0.28,
  },
  favBtn: {
    position: 'absolute',
    top: scale(5),
    left: scale(7),
    borderRadius: scale(10),
    zIndex: 3,
  },
  discountBadgeArea: {
    position: 'absolute',
    top: scale(6),
    right: scale(0),
    // left: scale(38),
    alignItems: 'flex-end',
    zIndex: 3,
  },
  discountBadge: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
    gap: scale(1),
  },
  offerBadge: {
    backgroundColor: '#FFD34D',
    // borderRadius: scale(5),
    borderTopLeftRadius: scale(5),
    borderBottomLeftRadius: scale(5),
    paddingHorizontal: scale(4),
    paddingVertical: scale(2),
    alignSelf: 'flex-end',
  },
  offerBadgeText: {
    fontSize: scale(8.5),
    fontWeight: '700',
    letterSpacing: 0.1,
    color: '#1A1A1A',
    includeFontPadding: false,
  },
  name: {
    // height: scale(36),
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.1,
    lineHeight: scale(16.5),
    marginBottom: scale(2),
  },
  quantity: {
    height: scale(16),
    fontSize: scale(11),
    fontWeight: '500',
    color: colors.textSecondary,
    lineHeight: scale(15),
    marginBottom: scale(6),
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: scale(24),
    flexWrap: 'wrap',
    rowGap: scale(3),
    marginBottom: scale(5),
  },
  priceDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    minWidth: 0,
  },
  price: {
    fontSize: scale(14),
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: -0.3,
    flexShrink: 0,
  },
  mrp: {
    fontSize: scale(11),
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    marginLeft: scale(5),
    flexShrink: 1,
  },
  savingsBadge: {
    alignSelf: 'center',
    marginLeft: 'auto',
    maxWidth: '100%',
    backgroundColor: '#E7F7E8',
    borderRadius: scale(8),
    paddingHorizontal: scale(7),
    paddingVertical: scale(4),
  },
  savingsText: {
    fontSize: scale(9),
    fontWeight: '700',
    color: '#176B35',
    flexShrink: 1,
  },
  cartButton: {
    height: scale(35),
    borderRadius: scale(11),
  },
});

export default ProductCard;
