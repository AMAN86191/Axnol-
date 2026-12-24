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

  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  const hasDiscount =
    Number.isFinite(originalPrice) && originalPrice > price;
  const savings = hasDiscount ? originalPrice - price : 0;
  const discountText = hasDiscount
    ? (product.discountLabel?.trim() ||
        `${Math.round((savings / originalPrice) * 100)}% off`).toUpperCase()
    : undefined;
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
      {discountText ? (
        <LinearGradient
          colors={['#f0be28', '#F4BD3C', '#C9820B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.ribbon}>
          <Text style={styles.ribbonText} numberOfLines={1}>
            {discountText}
          </Text>
          <View pointerEvents="none" style={styles.ribbonFold} />
        </LinearGradient>
      ) : null}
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
    width: '100%',
    height: '100%',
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
  ribbon: {
    position: 'absolute',
    top: scale(6),
    right: scale(5),
    maxWidth: '60%',
    minHeight: scale(22),
    justifyContent: 'center',
    paddingLeft: scale(9),
    paddingRight: scale(11),
    borderWidth: 1,
    borderColor: '#FFF0BE',
    borderTopLeftRadius: scale(5),
    borderBottomLeftRadius: scale(10),
    borderTopRightRadius: scale(5),
    zIndex: 3,
    elevation: 3,
    shadowColor: '#8A5708',
    shadowOffset: { width: 0, height: scale(2) },
    shadowOpacity: 0.22,
    shadowRadius: scale(2),
  },
  ribbonText: {
    color: "#000",
    fontSize: scale(9.5),
    fontWeight: '800',
    letterSpacing: 0.15,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  ribbonFold: {
    position: 'absolute',
    right: 0,
    bottom: -scale(4),
    width: 0,
    height: 0,
    borderTopWidth: scale(4),
    borderTopColor: '#9A5F08',
    borderRightWidth: scale(4),
    borderRightColor: 'transparent',
  },
  name: {
    // height: scale(36),
    fontSize: scale(12.5),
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
