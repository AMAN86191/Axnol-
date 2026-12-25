import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  FlatList,
  ViewToken,
  useWindowDimensions,
} from 'react-native';
import RenderHtml from 'react-native-render-html';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Animated, {
  FadeInDown,
  FadeOutDown,
} from 'react-native-reanimated';
import {
  ArrowRight,
  Check,
  Download,
  FileText,
  Heart,
  Percent,
  ShoppingCart,
  Tag,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CatalogueStackParamList } from '../../navigation/types';
import CommonHeader from '../../components/ui/CommonHeader';
import { toast } from '../../components/ui/ToastProvider';
import { colors, radius, scale, spacing, verticalScale } from '../../theme';
import { getRateChartId } from '../../utils/productCardData';
import ProductDetailsSkeleton from './components/ProductDetailsSkeleton';
import {
  getCartProductMutationKey,
  useCart,
} from '../cart/useCart';
import EditableQuantity from '../cart/components/EditableQuantity';
import WishlistButton from '../wishlist/components/WishlistButton';
import { getProductById, ProductApi } from '../../api/ProductProvider';
import {store, useAppSelector} from '../../store';
import {selectWishlistCount} from '../wishlist/wishlistSelectors';
import Skeleton from '../../components/ui/Skeleton';
import { getLoadErrorMessage } from '../../utils/apiError';

type Route = RouteProp<CatalogueStackParamList, 'ProductDetails'>;

const { width: SCREEN_W } = Dimensions.get('window');

const MIN_QUANTITY = 1;

type DetailOffer = {
  key: string;
  label: string;
  detail: string;
  token: string;
  amount: number;
};

const formatDetailPrice = (value: number): string =>
  `₹${value.toLocaleString('en-IN', {maximumFractionDigits: 2})}`;

const formatDetailNumber = (value: number): string =>
  String(Number(value.toFixed(2)));

const toDetailPositive = (value: unknown): number => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

const getDetailDiscountPercent = (
  originalPrice: number,
  sellingPrice: number,
): number => {
  if (originalPrice <= 0 || sellingPrice >= originalPrice) return 0;
  return Number((((originalPrice - sellingPrice) / originalPrice) * 100).toFixed(2));
};

const extractOfferToken = (label: string): string => {
  const percentMatch = label.match(/([\d.,]+)\s*%/);
  if (percentMatch) {
    return `${Number(percentMatch[1].replace(',', '.'))}%`;
  }
  const amountMatch = label.match(/(?:₹|rs\.?|inr)\s*([\d,.]+)/i);
  if (amountMatch) {
    const num = toDetailPositive(amountMatch[1].replace(/,/g, ''));
    if (num > 0) return formatDetailPrice(num);
  }
  const bareAmount = label.match(/^\s*([\d.,]+)\s*$/);
  if (bareAmount) {
    const num = toDetailPositive(bareAmount[1].replace(/,/g, ''));
    if (num > 0) return formatDetailPrice(num);
  }
  return '';
};

const getDetailOffers = (
  src: any,
  originalPrice: number,
  sellingPrice: number,
): DetailOffer[] => {
  const rawParts = Array.isArray(src?.discount_parts) ? src.discount_parts : [];
  const offers: DetailOffer[] = rawParts
    .map((part: any, index: number) => {
      const type = String(part?.type ?? part?.discount_type ?? '').toLowerCase();
      const isPercent = type === 'percent' || type === 'percentage';
      const isFlat = type === 'flat' || type === 'amount' || type === 'fixed';
      const amount = toDetailPositive(part?.amount);
      const value = toDetailPositive(part?.value ?? part?.discount_value) || (isFlat ? amount : 0);
      const label =
        String(part?.label ?? part?.discount_label ?? '').trim() ||
        (isPercent ? 'Percentage discount' : 'Special offer');
      const token = isPercent
        ? value
          ? `${formatDetailNumber(value)}%`
          : ''
        : isFlat
        ? value
          ? formatDetailPrice(value)
          : ''
        : extractOfferToken(label);
      let detail = '';
      if (isPercent) {
        detail = token ? `${token} OFF` : '';
      } else if (isFlat) {
        detail = token ? `FLAT ${token}` : '';
      } else if (token) {
        detail = token;
      }
      return { key: `${label}-${index}`, label, detail, token, amount };
    })
    .filter((offer: DetailOffer) => offer.label || offer.amount > 0);

  if (offers.length > 0) return offers;

  const rawLabel = String(src?.discount_label ?? src?.label ?? '').trim();
  const labelParts = rawLabel
    .split('+')
    .map((part: string) => part.trim())
    .filter(Boolean);
  if (labelParts.length > 0) {
    return labelParts.map((label: string, index: number) => {
      const token = extractOfferToken(label);
      return {
        key: `${label}-${index}`,
        label,
        detail: token ? `${token} OFF` : '',
        token,
        amount: 0,
      };
    });
  }

  const savings = originalPrice > sellingPrice ? originalPrice - sellingPrice : 0;
  if (savings > 0) {
    return [
      {
        key: 'total-savings',
        label: 'Special offer',
        detail: 'Total savings',
        token: '',
        amount: savings,
      },
    ];
  }
  return [];
};

export const ProductDetailsScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const route = useRoute<Route>();
  const { width } = useWindowDimensions();
  const [productDetail, setProductDetail] = useState<ProductApi | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'specifications' | 'documents'>('overview');
  const [selectedPack, setSelectedPack] = useState('');
  const [quantity, setQuantity] = useState(MIN_QUANTITY);
  const [addingToCart, setAddingToCart] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const requestIdRef = useRef(0);
  const {add, items, isMutating} = useCart();
  const wishlistCount = useAppSelector(selectWishlistCount);
  const cartCount = useSyncExternalStore(
    store.subscribe,
    () => {
      try {
        return store.getState().cart?.items?.reduce((count, item) => count + (item?.quantity || 0), 0) || 0;
      } catch {
        return 0;
      }
    },
    () => {
      try {
        return store.getState().cart?.items?.reduce((count, item) => count + (item?.quantity || 0), 0) || 0;
      } catch {
        return 0;
      }
    },
  );
  const productId = route.params?.productId;

  const fetchData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!productId) {
      setProductDetail(null);
      setLoadError(new Error('Product was not found.'));
      setLoading(false);
      return;
    }
    setProductDetail(null);
    setLoading(true);
    setLoadError(null);
    setSelectedPack('');
    setActiveImage(0);
    try {
      const response = await getProductById(productId);
      if (requestId === requestIdRef.current) {
        setProductDetail(response?.data ?? null);
      }
    } catch (error) {
      if (requestId === requestIdRef.current) {
        setLoadError(error);
        console.error('Failed to load product details:', error);
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [productId]);

  useEffect(() => {
    fetchData();
    return () => {
      requestIdRef.current += 1;
    };
  }, [fetchData]);

  const onViewableItemsChanged = useRef((info: { viewableItems: ViewToken[] }) => {
    const item = info.viewableItems[0];
    if (item?.index != null) {
      setActiveImage(item.index);
    }
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const scrollToImage = (index: number) => {
    flatListRef.current?.scrollToIndex({ index, animated: true });
    setActiveImage(index);
  };

  const categoryName =
    productDetail?.category?.title ?? productDetail?.category?.name ?? '';
  const hasApiImages = !!(productDetail?.image_urls?.length || productDetail?.thumbnail_url);
  const apiImages =
    productDetail?.image_urls?.length
      ? productDetail.image_urls
      : productDetail?.thumbnail_url
      ? [productDetail.thumbnail_url]
      : [];
  const apiTags = [
    categoryName,
    productDetail?.industry?.title,
    productDetail?.sub_category?.title,
  ].filter(Boolean) as string[];
  const apiDescription = productDetail?.description ?? '';
  const apiExtraInfo = productDetail?.extra_information ?? '';

  const getProductPriceInfo = (product: any) => {
    const rateCharts = product?.rate_charts;
    const first = Array.isArray(rateCharts) && rateCharts.length > 0 ? rateCharts[0] : null;
    const src: any = first ?? product ?? {};
    const listPrice = Number(src?.price ?? src?.list_price ?? src?.mrp_price ?? src?.mrp ?? 0) || 0;
    const finalPriceRaw = src?.final_price;
    const finalPrice = finalPriceRaw !== undefined && finalPriceRaw !== null && finalPriceRaw !== '' ? Number(finalPriceRaw) : NaN;
    const hasDiscount = Number.isFinite(finalPrice) && listPrice > 0 && finalPrice < listPrice;
    const base = src?.rate ?? src?.amount ?? src?.selling_price ?? src?.dealer_price ?? 0;
    const price = hasDiscount ? finalPrice : (Number(listPrice || base) || 0);
    const discountPercent = hasDiscount
      ? getDetailDiscountPercent(listPrice, price)
      : 0;
    const discountParts = hasDiscount
      ? getDetailOffers(src, listPrice, price)
      : [];
    const qty = src?.qty ?? src?.quantity;
    const unit = src?.unit ? String(src.unit).trim() : (product?.unit ? String(product.unit).trim() : '');
    const explicitSize = src?.size ?? src?.packSize;
    const pack = explicitSize
      ? String(explicitSize).trim()
      : qty !== undefined && qty !== null && unit
        ? `${qty} ${unit}`.trim()
        : (unit || (product?.size ? String(product.size).trim() : ''));
    return {
      price,
      originalPrice: hasDiscount ? listPrice : undefined,
      discountPercent,
      discountParts,
      unit,
      pack,
    };
  };

  const priceInfo = getProductPriceInfo(productDetail);
  const packOptions = Array.isArray(productDetail?.rate_charts)
    ? productDetail.rate_charts
        .map((rc: any) => {
          const explicitSize = rc?.size ?? rc?.packSize;
          const unit = rc?.unit ?? priceInfo.unit;
          const qty = rc?.qty ?? rc?.quantity ?? rc?.pack_size;
          const listP = Number(rc?.price ?? rc?.list_price ?? rc?.mrp_price ?? rc?.mrp ?? 0) || 0;
          const finRaw = rc?.final_price;
          const fin = finRaw !== undefined && finRaw !== null && finRaw !== '' ? Number(finRaw) : NaN;
          const hasDisc = Number.isFinite(fin) && listP > 0 && fin < listP;
          const rawPrice = hasDisc ? fin : (rc?.rate ?? rc?.amount ?? rc?.selling_price ?? rc?.dealer_price ?? rc?.price ?? priceInfo.price);
          const optionPrice = Number(rawPrice);
          const originalPrice = hasDisc ? listP : undefined;
          const effectivePrice = Number.isFinite(optionPrice)
            ? optionPrice
            : priceInfo.price;
          const discountPercent = hasDisc
            ? getDetailDiscountPercent(listP, effectivePrice)
            : 0;
          const discountParts = hasDisc
            ? getDetailOffers(rc, listP, effectivePrice)
            : [];
          const hasExplicitSize =
            explicitSize !== undefined &&
            explicitSize !== null &&
            String(explicitSize).trim();
          const hasQty =
            qty !== undefined && qty !== null && String(qty).trim() !== '';
          const normalizedUnit = unit ? String(unit).trim() : '';
          const base = {
            rateChartId: getRateChartId(rc),
            price: effectivePrice,
            originalPrice,
            discountPercent,
            discountParts,
          };
          let label = '';
          if (hasExplicitSize) label = String(explicitSize).trim();
          else if (hasQty && normalizedUnit) label = `${String(qty).trim()} ${normalizedUnit}`.trim();
          else if (normalizedUnit) label = normalizedUnit;
          if (!label) return null;
          return { label, size: label, ...base };
        })
        .filter(
          (option: any) => option !== null && typeof option.label === 'string' && option.label.trim().length > 0,
        )
    : [];
  const packSizesFromApi = packOptions.map((option: any) => option.label);
  const selectedPackOption =
    packOptions.find((option: any) => option.label === selectedPack) ?? (packOptions[0] as any);
  const selectedSize = selectedPackOption?.size;
  const selectedRateChartId = selectedPackOption?.rateChartId;
  const price = selectedPackOption?.price ?? priceInfo.price;
  const mrp = (selectedPackOption as any)?.originalPrice ?? (priceInfo as any).originalPrice;
  const defaultPack =
    priceInfo.pack ||
    (priceInfo.unit ? `1 ${priceInfo.unit}`.trim() : '1 L');

  const product = {
    id: String(productDetail?.id ?? productId ?? ''),
    name: productDetail?.name ?? 'Product',
    subtitle: categoryName || productDetail?.sub_category?.title || 'Product Details',
    images: hasApiImages ? apiImages : [],
    tags: apiTags.length ? apiTags : [],
    description: apiDescription || '',
    packSizes: packSizesFromApi.length ? packSizesFromApi : [defaultPack],
    price,
    mrp,
    unit: priceInfo.unit,
    extraInfo: apiExtraInfo,
  };

  const documents = [
    productDetail?.technical_datasheet_url
      ? {
          key: 'technical',
          title: productDetail?.technical_datasheet_name || 'Technical Datasheet',
          url: productDetail.technical_datasheet_url,
          color: '#2563EB',
          bg: '#DBEAFE',
        }
      : null,
    productDetail?.msds_url
      ? {
          key: 'msds',
          title: productDetail?.msds_name || 'Material Safety Data Sheet',
          url: productDetail.msds_url,
          color: '#EF4444',
          bg: '#FEE2E2',
        }
      : null,
    productDetail?.brochure_url
      ? {
          key: 'brochure',
          title: 'Product Brochure',
          url: productDetail.brochure_url,
          color: '#22C55E',
          bg: '#DCFCE7',
        }
      : null,
  ].filter(Boolean) as Array<{
    key: string;
    title: string;
    url: string;
    color: string;
    bg: string;
  }>;

  useEffect(() => {
    if (product.packSizes.length > 0) {
      if (!product.packSizes.includes(selectedPack)) {
        setSelectedPack(product.packSizes[0] ?? '');
      }
    }
  }, [product.packSizes, selectedPack]);

  useEffect(() => {
    if (activeTab === 'overview' && !product.description) {
      if (product.extraInfo) {
        setActiveTab('specifications');
      } else if (documents.length > 0) {
        setActiveTab('documents');
      }
    } else if (activeTab === 'specifications' && !product.extraInfo) {
      if (product.description) {
        setActiveTab('overview');
      } else if (documents.length > 0) {
        setActiveTab('documents');
      }
    } else if (activeTab === 'documents' && documents.length === 0) {
      if (product.description) {
        setActiveTab('overview');
      } else if (product.extraInfo) {
        setActiveTab('specifications');
      }
    }
  }, [activeTab, product.description, product.extraInfo, documents.length]);

  const totalPrice = product.price * quantity;
  const hasPriceDiscount = Boolean(mrp && mrp > price);
  const originalTotal = hasPriceDiscount ? mrp * quantity : 0;
  const savings = hasPriceDiscount ? Math.max(0, originalTotal - totalPrice) : 0;
  const unitSavings = hasPriceDiscount ? Math.max(0, mrp - price) : 0;
  const discountPercent =
    (selectedPackOption as any)?.discountPercent ??
    (priceInfo as any).discountPercent ??
    getDetailDiscountPercent(mrp ?? 0, price);
  const discountParts: DetailOffer[] =
    (selectedPackOption as any)?.discountParts ??
    (priceInfo as any).discountParts ??
    [];
  const offerTokens = discountParts
    .map(offer => offer.token)
    .filter(Boolean);
  const bottomOfferSummary = offerTokens.length
    ? `${offerTokens.join(' + ')} OFF`
    : '';
  const heroOfferToken = discountParts[0]?.token ?? '';
  const heroOfferLabel = heroOfferToken
    ? `${heroOfferToken} OFF`
    : discountParts.length === 0 && discountPercent > 0
    ? `${formatDetailNumber(discountPercent)}% OFF`
    : '';
  const moreOffersCount = Math.max(0, discountParts.length - 1);
  const cartMutationPending = isMutating(
    getCartProductMutationKey({
      id: product.id,
      productId: productDetail?.id ?? product.id,
      rateChartId: selectedRateChartId,
      size: selectedSize,
      unit: selectedPack || product.unit,
    }),
  );
  const cartActionDisabled = addingToCart || cartMutationPending;

  const inCart = items.some(item => {
    if (String(item.productId ?? item.id) !== product.id) {
      return false;
    }
    if (
      selectedRateChartId === undefined ||
      selectedRateChartId === null ||
      String(selectedRateChartId).trim() === ''
    ) {
      return true;
    }
    return (
      item.rateChartId !== undefined &&
      item.rateChartId !== null &&
      String(item.rateChartId) === String(selectedRateChartId)
    );
  });

  const handleAddToCart = async (): Promise<boolean> => {
    if (addingToCart || Number(product.price) <= 0) {
      return false;
    }

    setAddingToCart(true);
    try {
      return await add(
        {
          id: product.id,
          productId: productDetail?.id ?? product.id,
          name: product.name,
          code: product.name,
          image: product.images[0],
          price: product.price,
          mrp: product.mrp,
          unit: selectedPack || product.unit,
          size: selectedSize,
          rateChartId: selectedRateChartId,
        } as any,
        quantity,
      );
    } finally {
      setAddingToCart(false);
    }
  };

  const handleRequestPrice = () => {
    navigation.navigate('RequestPrice', {
      productId: product.id,
      productName: product.name,
      productImage: product.images[0],
      rateChartId: selectedRateChartId,
      category: product.subtitle,
      price: product.price,
      mrp: product.mrp,
      unit: selectedPack || product.unit,
      quantity,
      packSizes: product.packSizes,
    });
  };

  const handleBuyNow = async () => {
    if (addingToCart) {
      return;
    }
    if (inCart) {
      navigation.navigate('Cart');
      return;
    }
    if (await handleAddToCart()) {
      navigation.navigate('Cart');
    }
  };

  const openDocument = (url: string) => {
    Linking.openURL(url).catch(() => toast.error('Error', 'Unable to open document.'));
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        <CommonHeader
          title="Product"
          right={
            <View style={{flexDirection: 'row', alignItems: 'center', gap: scale(6)}}>
              <TouchableOpacity
                style={styles.headerBtn}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Wishlist${wishlistCount ? `, ${wishlistCount} items` : ''}`}
                onPress={() => navigation.navigate('Wishlist' as never)}>
                <Heart size={scale(20)} color={colors.text} strokeWidth={2.2} />
                {wishlistCount > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerBtn}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Cart${cartCount ? `, ${cartCount} items` : ''}`}
                onPress={() => navigation.navigate('Cart' as never)}>
                <ShoppingCart size={scale(20)} color={colors.text} strokeWidth={2.2} />
                {cartCount > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          }
      />

      {loading ? (
        <ProductDetailsSkeleton />
      ) : productDetail ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + scale(145) }]}>

          {/* Image Gallery */}
          <View style={styles.heroWrap}>
            {hasPriceDiscount && heroOfferLabel ? (
              <View style={styles.heroOfferStack} pointerEvents="none">
                <View style={styles.heroOfferBadge}>
                  <Text style={styles.heroOfferText}>{heroOfferLabel}</Text>
                </View>
                {moreOffersCount > 0 ? (
                  <View style={styles.heroOfferBadge}>
                    <Text style={styles.heroOfferSubText}>
                      + {moreOffersCount} more{' '}
                      {moreOffersCount === 1 ? 'offer' : 'offers'}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            <WishlistButton
              product={{
                id: product.id,
                name: product.name,
                code: product.name,
                image: product.images[0],
                price: product.price,
                mrp: product.mrp,
                unit: selectedSize ?? product.unit,
                rateChartId: selectedRateChartId,
              }}
              size={18}
              containerSize={30}
              showBackground
              style={styles.galleryWishlistBtn}
            />
            <FlatList
              ref={flatListRef}
              data={product.images}
              keyExtractor={(item, index) => `${item}-${index}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewConfig}
              getItemLayout={(_, index) => ({
                length: SCREEN_W,
                offset: SCREEN_W * index,
                index,
              })}
              onScrollToIndexFailed={() => { }}
              renderItem={({ item }) => (
                <View style={styles.heroSlide}>
                  <Image
                    source={{uri: item}}
                    style={styles.image}
                    resizeMode="contain"
                  />
                </View>
              )}
            />
          </View>
          {product.images.length > 1 && (
            <View style={styles.thumbRow}>
              {product.images.map((img, index) => (
                <TouchableOpacity
                  key={`thumb-${img}-${index}`}
                  activeOpacity={0.8}
                  onPress={() => scrollToImage(index)}
                  style={[
                    styles.thumbBox,
                    index === activeImage && styles.thumbBoxActive,
                  ]}>
                  <Image
                    source={{uri: productDetail?.thumbnail_url as string}}
                    style={styles.image}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
          {/* Product Basic Info */}
          <View style={styles.bodyContent}>
            <Text style={styles.productName}>{product.name}</Text>
            <Text style={styles.productSubtitle}>{product.subtitle}</Text>


            {/* Tags */}
            {product.tags.length > 0 ? (
              <View style={styles.tagsRow}>
                {product.tags.map(tag => (
                  <View key={tag} style={styles.tagPill}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {price > 0 ? (
              <View style={styles.priceCard}>
                <View style={styles.priceCardHeader}>
                  <View style={styles.priceCardTitleRow}>
                    <Text style={styles.priceCardEyebrow}>Best price</Text>
                    {selectedPackOption?.label ? (
                      <View style={styles.packChip}>
                        <Text style={styles.packChipText}>
                          {selectedPackOption.label} pack
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {/* {hasPriceDiscount && discountPercent > 0 ? (
                    <View style={styles.discountPill} pointerEvents="none">
                      <Text style={styles.discountPillText}>
                        {formatDetailNumber(discountPercent)}% OFF
                      </Text>
                    </View>
                  ) : null} */}
                </View>

                <View style={styles.priceRow}>
                  <Text style={styles.priceValue}>{formatDetailPrice(price)}</Text>
                  {hasPriceDiscount && mrp ? (
                    <Text style={styles.priceMrp}> {formatDetailPrice(mrp)}</Text>
                  ) : null}
                </View>

                {hasPriceDiscount && unitSavings > 0 ? (
                  <View style={styles.savingsStrip}>
                    <Tag size={scale(13)} color={colors.success} strokeWidth={2.2} />
                    <Text style={styles.savingsStripText}>
                      You save {formatDetailPrice(unitSavings)} on this product.
                      {/* {discountPercent > 0
                        ? ` (${formatDetailNumber(discountPercent)}%)`
                        : ''} */}
                    </Text>
                  </View>
                ) : null}

                {discountParts.length > 0 ? (
                  <View style={styles.offersBox}>
                    <View style={styles.offersHeader}>
                      <Text style={styles.offersHeading}>Available Offers</Text>
                      <View style={styles.offersCountPill}>
                        <Text style={styles.offersCountText}>
                          {discountParts.length}{' '}
                          {discountParts.length === 1 ? 'offer' : 'offers'}
                        </Text>
                      </View>
                    </View>

                    {discountParts.map(offer => (
                      <View key={offer.key} style={styles.offerRow}>
                        <View style={styles.offerIconWrap}>
                          {offer.detail.includes('%') ? (
                            <Percent
                              size={scale(13)}
                              color={colors.primary}
                              strokeWidth={2.3}
                            />
                          ) : (
                            <Tag
                              size={scale(13)}
                              color={colors.primary}
                              strokeWidth={2.3}
                            />
                          )}
                        </View>
                        <View style={styles.offerInfo}>
                          <Text style={styles.offerLabel}>{offer.label}</Text>
                          {offer.detail ? (
                            <Text style={styles.offerDetail}>{offer.detail}</Text>
                          ) : null}
                        </View>
                        {offer.amount > 0 ? (
                          <Text style={styles.offerAmount}>
                            -{formatDetailPrice(offer.amount)}
                          </Text>
                        ) : (
                          <Check
                            size={scale(14)}
                            color={colors.success}
                            strokeWidth={2.5}
                          />
                        )}
                      </View>
                    ))}

                    {discountParts.length > 1 && unitSavings > 0 ? (
                      <View style={styles.offerTotalRow}>
                        <Text style={styles.offerTotalLabel}>Total savings</Text>
                        <Text style={styles.offerTotalValue}>
                          {formatDetailPrice(unitSavings)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Horizontal Underlined Tabs */}
            {(!!product.description || !!product.extraInfo || documents.length > 0) && (
              <View style={styles.tabsRow}>
                {!!product.description && (
                  <TouchableOpacity
                    style={[styles.tabItem, activeTab === 'overview' && styles.tabItemActive]}
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('overview')}>
                    <Text
                      style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>
                      Overview
                    </Text>
                  </TouchableOpacity>
                )}

                {!!product.extraInfo && (
                  <TouchableOpacity
                    style={[styles.tabItem, activeTab === 'specifications' && styles.tabItemActive]}
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('specifications')}>
                    <Text
                      style={[
                        styles.tabText,
                        activeTab === 'specifications' && styles.tabTextActive,
                      ]}>
                      Specifications
                    </Text>
                  </TouchableOpacity>
                )}

                {documents.length > 0 && (
                  <TouchableOpacity
                    style={[styles.tabItem, activeTab === 'documents' && styles.tabItemActive]}
                    activeOpacity={0.7}
                    onPress={() => setActiveTab('documents')}>
                    <Text
                      style={[
                        styles.tabText,
                        activeTab === 'documents' && styles.tabTextActive,
                      ]}>
                      Documents
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Tab Content */}
            {activeTab === 'overview' && !!product.description && (
              <View style={styles.tabContentBlock}>
                <RenderHtml
                  contentWidth={width - scale(48)}
                  source={{ html: product.description }}
                  tagsStyles={{
                    body: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    p: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    h1: { color: '#0F172A', fontSize: scale(16), fontWeight: '700', textAlign: 'justify' },
                    h2: { color: '#0F172A', fontSize: scale(15), fontWeight: '700', textAlign: 'justify' },
                    h3: { color: '#0F172A', fontSize: scale(14), fontWeight: '700', textAlign: 'justify' },
                    li: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    ul: { marginLeft: scale(4) },
                    strong: { fontWeight: '700', color: '#0F172A' },
                  }}
                />
              </View>
            )}

            {activeTab === 'specifications' && !!product.extraInfo && (
              <View style={styles.tabContentBlock}>
                <RenderHtml
                  contentWidth={width - scale(48)}
                  source={{ html: product.extraInfo }}
                  tagsStyles={{
                    body: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    p: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    h1: { color: '#0F172A', fontSize: scale(16), fontWeight: '700', textAlign: 'justify' },
                    h2: { color: '#0F172A', fontSize: scale(15), fontWeight: '700', textAlign: 'justify' },
                    h3: { color: '#0F172A', fontSize: scale(14), fontWeight: '700', textAlign: 'justify' },
                    li: { color: '#334155', fontSize: scale(13), lineHeight: scale(21), textAlign: 'justify' },
                    ul: { marginLeft: scale(4) },
                    ol: { marginLeft: scale(4) },
                    strong: { fontWeight: '700', color: '#0F172A' },
                  }}
                />
              </View>
            )}

            {activeTab === 'documents' && documents.length > 0 && (
              <View style={styles.documentsWrap}>
                {documents.map(doc => (
                  <View key={doc.key} style={styles.msdsCard}>
                    <View style={[styles.msdsIconWrap, { backgroundColor: doc.bg }]}>
                      <FileText size={scale(22)} color={doc.color} strokeWidth={2} />
                    </View>
                    <View style={styles.msdsInfo}>
                      <Text style={styles.msdsTitle} numberOfLines={2}>
                        {doc.title}
                      </Text>
                      <Text style={styles.msdsSubtitle}>PDF</Text>
                    </View>
                    <TouchableOpacity
                      style={[styles.pdfBtn, { backgroundColor: doc.color }]}
                      activeOpacity={0.8}
                      onPress={() => openDocument(doc.url)}>
                      <Download size={scale(14)} color="#FFFFFF" strokeWidth={2.5} />
                      <Text style={styles.pdfBtnText}>View</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}


            {/* Available Pack Sizes */}
            {product.packSizes.length > 0 ? (
              <View style={styles.packSection}>
                <Text style={styles.packHeading}>Available Sizes</Text>
                <View style={styles.packRow}>
                  {product.packSizes.map(size => {
                    const selected = size === selectedPack;
                    return (
                      <TouchableOpacity
                        key={size}
                        style={[styles.packPill, selected && styles.packPillSelected]}
                        activeOpacity={0.8}
                        onPress={() => setSelectedPack(size)}>
                        <Text
                          style={[
                            styles.packPillText,
                            selected && styles.packPillTextSelected,
                          ]}>
                          {size}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}

          </View>
        </ScrollView>
      ) : (
        <View style={styles.loadError}>
          <Text style={styles.loadErrorText}>
            {getLoadErrorMessage(loadError, 'product details') ||
              'Unable to load product details. Please try again.'}
          </Text>
          <TouchableOpacity onPress={fetchData} activeOpacity={0.8}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading ? (
        <View
          style={[
            styles.bottomBar,
            styles.bottomBarSkeleton,
            { paddingBottom: insets.bottom + scale(10) },
          ]}>
          <View style={styles.footerSummarySkeleton}>
            <View>
              <Skeleton width={scale(72)} height={scale(11)} />
              <Skeleton width={scale(110)} height={scale(21)} style={styles.footerSkeletonGap} />
            </View>
            <Skeleton width={scale(104)} height={scale(34)} borderRadius={radius.md} />
          </View>
          <View style={styles.bottomActions}>
            <Skeleton style={styles.actionSkeleton} height={scale(46)} borderRadius={radius.md} />
            <Skeleton style={styles.actionSkeleton} height={scale(46)} borderRadius={radius.md} />
          </View>
        </View>
      ) : productDetail ? (
        <View
          style={[styles.bottomBar, { paddingBottom: insets.bottom + scale(10) }]}>
          <View style={styles.footerSummary}>
            <View style={styles.bottomPriceCol}>
              <Text style={styles.bottomPriceLabel}>
                {product.price > 0 ? 'Order total' : 'Price'}
              </Text>
              <View style={styles.bottomPriceRow}>
                <Text style={styles.bottomPrice}>
                  {product.price > 0 ? formatDetailPrice(totalPrice) : 'On request'}
                </Text>
                {hasPriceDiscount ? (
                  <Text style={styles.bottomMrp}>
                    {formatDetailPrice(originalTotal)}
                  </Text>
                ) : null}
              </View>
              {hasPriceDiscount && savings > 0 ? (
                <View style={styles.bottomSavingsRow}>
                  <Tag
                    size={scale(11)}
                    color={colors.success}
                    strokeWidth={1.9}
                  />
                  <Text style={styles.bottomSavingsText}>
                    {bottomOfferSummary ? (
                      <>
                        {bottomOfferSummary}
                        <Text style={styles.bottomSavingsSeparator}> · </Text>
                      </>
                    ) : null}
                    Save {formatDetailPrice(savings)}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.footerQuantity}>
              <Text style={styles.footerQuantityLabel}>Qty</Text>
              <EditableQuantity
                size="compact"
                value={quantity}
                onChange={setQuantity}
                style={styles.footerQuantityStepper}
              />
            </View>
          </View>

          {product.price > 0 && inCart ? (
            <Animated.View
              entering={FadeInDown.duration(260)}
              exiting={FadeOutDown.duration(160)}
              style={styles.cartActionWrap}>
              <TouchableOpacity
                style={styles.goToCartBtn}
                activeOpacity={0.9}
                accessibilityRole="button"
                onPress={() => navigation.navigate('Cart')}>
                <ShoppingCart
                  size={scale(18)}
                  color={colors.textInverse}
                  strokeWidth={2.4}
                />
                <Text style={styles.buyNowText}>Go to Cart</Text>
                <ArrowRight
                  size={scale(16)}
                  color={colors.textInverse}
                  strokeWidth={2.6}
                />
              </TouchableOpacity>
            </Animated.View>
          ) : product.price > 0 ? (
            <View style={styles.bottomActions}>
              <TouchableOpacity
                style={[
                  styles.addToCartBtn,
                  cartActionDisabled && styles.actionDisabled,
                ]}
                activeOpacity={0.8}
                disabled={cartActionDisabled}
                accessibilityRole="button"
                accessibilityState={{disabled: cartActionDisabled}}
                onPress={handleAddToCart}>
                <ShoppingCart
                  size={scale(17)}
                  color={colors.primary}
                  strokeWidth={2.3}
                />
                <Text style={styles.addToCartText}>
                  {cartActionDisabled ? 'Please wait...' : 'Add to Cart'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.buyNowBtn,
                  cartActionDisabled && styles.actionDisabled,
                ]}
                activeOpacity={0.9}
                disabled={cartActionDisabled}
                accessibilityRole="button"
                accessibilityState={{disabled: cartActionDisabled}}
                onPress={handleBuyNow}>
                <Text style={styles.buyNowText}>Buy Now</Text>
                <ArrowRight
                  size={scale(16)}
                  color={colors.textInverse}
                  strokeWidth={2.6}
                />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.requestPriceBtn}
              activeOpacity={0.9}
              accessibilityRole="button"
              onPress={handleRequestPrice}>
              <Text style={styles.buyNowText}>Request Price</Text>
              <ArrowRight
                size={scale(16)}
                color={colors.textInverse}
                strokeWidth={2.6}
              />
            </TouchableOpacity>
          )}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerBtn: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
    // backgroundColor: '#F8FAFC',
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -scale(1),
    right: -scale(2),
    minWidth: scale(16),
    height: scale(16),
    borderRadius: scale(8),
    paddingHorizontal: scale(3),
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  cartBadgeText: {
    color: '#FFFFFF',
    fontSize: scale(9),
    fontWeight: '800',
  },
  scrollContent: {
    paddingTop: spacing.xs,
  },
  heroWrap: {
    backgroundColor: '#F4F6F8',
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    position: 'relative',
  },
  galleryWishlistBtn: {
    position: 'absolute',
    bottom: scale(16),
    right: scale(16),
    zIndex: 10,
    elevation: 4,
  },
  heroSlide: {
    width: SCREEN_W,
    height: verticalScale(280),
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(10),
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  thumbBox: {
    width: scale(35),
    height: scale(35),
    borderRadius: radius.sm,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  thumbBoxActive: {
    borderColor: colors.primary,
    borderWidth: 1.8,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  heroAura: {
    position: 'absolute',
    width: scale(180),
    height: scale(180),
    borderRadius: scale(90),
    backgroundColor: 'rgba(2, 132, 199, 0.06)',
  },
  heroImage: {
    width: scale(165),
    height: scale(195),
  },
  bodyContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
  },
  productName: {
    fontSize: scale(18),
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  productSubtitle: {
    fontSize: scale(12),
    color: '#64748B',
    marginTop: 2,
    marginBottom: spacing.md,
  },

  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  tagPill: {
    backgroundColor: '#F1F5F9',
    borderRadius: radius.pill,
    paddingHorizontal: scale(12),
    paddingVertical: scale(3),
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tagText: {
    fontSize: scale(11),
    fontWeight: '600',
    color: '#475569',
  },
  heroOfferStack: {
    position: 'absolute',
    top: scale(12),
    left: scale(12),
    alignItems: 'flex-start',
    gap: scale(1),
    zIndex: 10,
  },
  heroOfferBadge: {
    backgroundColor: '#FFD34D',
    borderRadius: scale(6),
    paddingHorizontal: scale(7),
    paddingVertical: scale(2),
    elevation: 1,
    shadowColor: '#1A1A1A',
    shadowOffset: { width: 0, height: scale(2) },
    shadowOpacity: 0.14,
    shadowRadius: scale(3),
  },
  heroOfferMoreBadge: {
    backgroundColor: '#FFD34D',
    borderRadius: scale(6),
    paddingHorizontal: scale(9),
    paddingVertical: scale(4),
    elevation: 2,
    shadowColor: '#1A1A1A',
    shadowOffset: { width: 0, height: scale(1) },
    shadowOpacity: 0.1,
    shadowRadius: scale(2),
  },
  heroOfferText: {
    fontSize: scale(10),
    fontWeight: '700',
    color: '#1A1A1A',
  },
  heroOfferSubText: {
    fontSize: scale(9),
    fontWeight: '700',
    color: '#4A3A00',
  },
  priceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    padding: spacing.md,
    marginBottom: spacing.lg,
    elevation: 1,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: scale(2) },
    shadowOpacity: 0.05,
    shadowRadius: scale(5),
  },
  priceCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  priceCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: scale(6),
  },
  priceCardEyebrow: {
    fontSize: scale(11),
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  packChip: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.pill,
    paddingHorizontal: scale(8),
    paddingVertical: scale(3),
  },
  packChipText: {
    fontSize: scale(10),
    fontWeight: '800',
    color: colors.primary,
  },
  discountPill: {
    backgroundColor: '#FFD34D',
    borderRadius: radius.pill,
    paddingHorizontal: scale(10),
    paddingVertical: scale(4),
  },
  discountPillText: {
    fontSize: scale(11),
    fontWeight: '800',
    color: '#1A1A1A',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: scale(8),
    // marginTop: scale(8),
  },
  priceValue: {
    fontSize: scale(20),
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: -0.6,
  },
  priceMrp: {
    fontSize: scale(12),
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
  },
  savingsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: scale(5),
    backgroundColor: colors.successLight,
    borderRadius: radius.sm,
    paddingHorizontal: scale(9),
    paddingVertical: scale(6),
    marginTop: scale(9),
  },
  savingsStripText: {
    fontSize: scale(11),
    fontWeight: '700',
    color: colors.success,
  },
  offersBox: {
    marginTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: spacing.md,
    gap: scale(10),
  },
  offersHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: scale(8),
  },
  offersHeading: {
    fontSize: scale(12.5),
    fontWeight: '800',
    color: colors.text,
  },
  offersCountPill: {
    backgroundColor: colors.accentLight,
    borderRadius: radius.pill,
    paddingHorizontal: scale(8),
    paddingVertical: scale(3),
  },
  offersCountText: {
    fontSize: scale(10),
    fontWeight: '800',
    color: colors.accentDark,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(9),
  },
  offerIconWrap: {
    width: scale(28),
    height: scale(28),
    borderRadius: scale(8),
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerInfo: {
    flex: 1,
    flexShrink: 1,
  },
  offerLabel: {
    fontSize: scale(12),
    fontWeight: '700',
    color: colors.text,
  },
  offerDetail: {
    fontSize: scale(10.5),
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: scale(2),
  },
  offerAmount: {
    fontSize: scale(12),
    fontWeight: '800',
    color: colors.success,
  },
  offerTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingTop: scale(8),
  },
  offerTotalLabel: {
    fontSize: scale(11.5),
    fontWeight: '700',
    color: colors.textSecondary,
  },
  offerTotalValue: {
    fontSize: scale(13),
    fontWeight: '800',
    color: colors.success,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1.5,
    borderBottomColor: '#F1F5F9',
    marginBottom: spacing.lg,
    gap: spacing.xl,
  },
  tabItem: {
    paddingBottom: scale(10),
  },
  tabItemActive: {
    borderBottomWidth: 2.5,
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: scale(13),
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  tabContentBlock: {
    marginBottom: spacing.xl,
  },
  descriptionText: {
    fontSize: scale(13),
    color: '#334155',
    lineHeight: scale(21),
    marginBottom: spacing.md,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
    backgroundColor: '#F0FDF4',
    paddingHorizontal: spacing.md,
    paddingVertical: scale(8),
    borderRadius: radius.md,
  },
  featureText: {
    fontSize: scale(11.5),
    fontWeight: '600',
    color: '#15803D',
  },
  specBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
    gap: scale(10),
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  specLabel: {
    fontSize: scale(12),
    color: '#64748B',
  },
  specValue: {
    fontSize: scale(12),
    fontWeight: '700',
    color: '#0F172A',
  },
  documentsWrap: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  msdsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  msdsIconWrap: {
    width: scale(44),
    height: scale(44),
    borderRadius: radius.sm,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  msdsInfo: {
    flex: 1,  
  },
  msdsTitle: {
    fontSize: scale(13),
    fontWeight: '700',
    color: '#0F172A',
  },
  msdsSubtitle: {
    fontSize: scale(11),
    color: '#64748B',
    marginTop: 2,
  },
  pdfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(5),
    backgroundColor: '#EF4444',
    borderRadius: radius.md,
    paddingHorizontal: scale(14),
    paddingVertical: scale(8),
  },
  pdfBtnText: {
    fontSize: scale(11),
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  packSection: {
    marginBottom: spacing.xl,
  },
  packHeading: {
    fontSize: scale(13),
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: scale(9),
  },
  packRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  packPill: {
    minWidth: scale(72),
    height: scale(40),
    paddingHorizontal: scale(16),
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
  },
  packPillSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  packPillText: {
    fontSize: scale(13),
    fontWeight: '600',
    color: '#475569',
  },
  packPillTextSelected: {
    color: colors.primary,
    fontWeight: '800',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    gap: scale(10),
    backgroundColor: '#FFFFFF',
    paddingHorizontal: spacing.lg,
    paddingTop: scale(12),
    paddingBottom: scale(10),
    borderTopWidth: 1,
    borderTopColor: '#EAEFF5',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 8,
  },
  bottomBarSkeleton: {
    minHeight: scale(120),
    justifyContent: 'center',
  },
  footerSummarySkeleton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerSkeletonGap: {
    marginTop: scale(7),
  },
  actionSkeleton: {
    flex: 1,
  },
  loadError: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  loadErrorText: {
    color: '#64748B',
    fontSize: scale(13),
    textAlign: 'center',
  },
  retryText: {
    color: colors.primary,
    fontSize: scale(13),
    fontWeight: '700',
    marginTop: spacing.md,
  },
  bottomPriceCol: {
    flex: 1,
    flexShrink: 1,
  },
  footerSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerQuantity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(7),
    marginLeft: spacing.md,
  },
  footerQuantityLabel: {
    color: '#64748B',
    fontSize: scale(11),
    fontWeight: '700',
  },
  footerQuantityStepper: {
    width: scale(102),
    height:scale(40)
  },
  bottomPriceLabel: {
    fontSize: scale(11),
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: scale(2),
  },
  bottomPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexShrink: 1,
  },
  bottomPrice: {
    fontSize: scale(19),
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: -0.5,
  },
  bottomMrp: {
    fontSize: scale(12),
    fontWeight: '600',
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    marginLeft: scale(6),
  },
  bottomSavingsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: scale(5),
    marginTop: scale(4),
    flexShrink: 1,
  },
  bottomSavingsText: {
    flexShrink: 1,
    fontSize: scale(10.5),
    fontWeight: '700',
    color: colors.success,
    lineHeight: scale(15),
  },
  bottomSavingsSeparator: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  bottomQtyText: {
    fontSize: scale(11),
    fontWeight: '600',
    color: '#64748B',
    marginTop: scale(2),
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(10),
  },
  cartActionWrap: {
    width: '100%',
  },
  goToCartBtn: {
    width: '100%',
    height: scale(46),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  addToCartBtn: {
    flex: 1,
    minWidth: 0,
    height: scale(46),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(6),
    borderRadius: radius.md,
    borderWidth: 1.2,
    borderColor: colors.primary,
    backgroundColor: '#FFFFFF',
  },
  addToCartText: {
    color: colors.primary,
    fontSize: scale(12),
    fontWeight: '800',
  },
  buyNowBtn: {
    flex: 1,
    minWidth: 0,
    height: scale(46),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(7),
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  requestPriceBtn: {
    height: scale(46),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(7),
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  actionDisabled: {
    opacity: 0.65,
  },
  buyNowText: {
    fontSize: scale(13),
    fontWeight: '800',
    letterSpacing: 0.2,
    color: colors.textInverse,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});

export default ProductDetailsScreen;
