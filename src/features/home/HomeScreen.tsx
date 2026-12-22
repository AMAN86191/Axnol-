import React, { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View, RefreshControl, Linking } from 'react-native';
import { stripHtml } from '../../utils/stripHtml';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, scale } from '../../theme';
import { store } from '../../store';
import { useAppDispatch } from '../../redux/hooks';
import { fetchSlidersSlice } from '../../redux/HomeSlice';
import { fetchIndustriesSlice } from '../../redux/IndustrySlice';
import { fetchCategoriesSlice } from '../../redux/CategorySlice';
import { fetchProductsSlice } from '../../redux/ProductSlice';
import { selectCartItemCount } from '../cart/cartSelectors';
import { selectWishlistCount } from '../wishlist/wishlistSelectors';
import { CategoryItem, HomeBannerItem, HomeProduct } from './homeData';
import type { Slider } from '../../api/HomeProvider';
import type { Industry } from '../../api/IndustryProvider';
import type { ApiCategory } from '../../api/CategoryProvider';
import type { ProductApi } from '../../api/ProductProvider';
import HomeHeader from './components/HomeHeader';
import HomeBanner from './components/HomeBanner';
import IndustriesSection from './components/IndustriesSection';
import FeaturedProductsSection from './components/FeaturedProductsSection';
import CategoriesSection from './components/CategoriesSection';
import AllProductsGrid from './components/AllProductsGrid';
import { useRefresh } from '../../hooks/useRefresh';
import { invalidateRequests } from '../../api/requestCache';
import { getLoadErrorMessage } from '../../utils/apiError';
import { toProductCardData } from '../../utils/productCardData';
import AdSlider from './components/AdSlider';
import BrandFooter from '../../components/ui/BrandFooter';
import { fetchCommissionsSlice, fetchContractsSlice } from '../../redux/ContractSlice';
import { fetchDiscountsSlice } from '../../redux/ContentSlice';

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const [sliders, setSliders] = useState<Slider[]>([]);
  const [slidersLoading, setSlidersLoading] = useState(false);
  const [apiIndustries, setApiIndustries] = useState<Industry[]>([]);
  const [industriesLoading, setIndustriesLoading] = useState(false);
  const [industriesError, setIndustriesError] = useState<unknown>(null);
  const [apiCategories, setApiCategories] = useState<ApiCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(false);
  const [categoriesError, setCategoriesError] = useState<unknown>(null);
  const [apiProducts, setApiProducts] = useState<ProductApi[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<unknown>(null);
  const [brochure, setBrochure] = useState('');
  const apiProductsRef = useRef(apiProducts);
  apiProductsRef.current = apiProducts;
  const apiCategoriesRef = useRef(apiCategories);
  apiCategoriesRef.current = apiCategories;
  const apiIndustriesRef = useRef(apiIndustries);
  apiIndustriesRef.current = apiIndustries;
  const slidersRef = useRef(sliders);
  slidersRef.current = sliders;
  const cartCount = useSyncExternalStore(
    store.subscribe,
    () => selectCartItemCount(store.getState()),
    () => selectCartItemCount(store.getState()),
  );
  const wishlistCount = useSyncExternalStore(
    store.subscribe,
    () => selectWishlistCount(store.getState()),
    () => selectWishlistCount(store.getState()),
  );
  const [isLoadingMoreProducts, setIsLoadingMoreProducts] = useState(false);
  const productsLoadingRef = useRef(false);
  const productsPageRef = useRef(1);
  const productsLastPageRef = useRef<number | null>(null);
  const loadMoreProductsRef = useRef<() => void>(() => {});

  const fetchData = useCallback(
    async (options: {
      sliders?: boolean;
      industries?: boolean;
      categories?: boolean;
      products?: boolean;
      contracts?: boolean;
      commissions?: boolean;
      discounts?: boolean;
      page?: number;
    } = {}) => {
      const {
        sliders: shouldFetchSliders = true,
        industries: shouldFetchIndustries = true,
        categories: shouldFetchCategories = true,
        products: shouldFetchProducts = true,
        contracts: shouldFetchContracts = true,
        commissions: shouldFetchCommissions = true,
        discounts: shouldFetchDiscounts = true,
        page = 1,
      } = options;
      const requests: Promise<void>[] = [];

      if (shouldFetchSliders) {
        setSlidersLoading(true);
        requests.push(
          dispatch(fetchSlidersSlice())
            .unwrap()
            .then(payload => {
              const data: any = payload?.data ?? payload;
              const list = Array.isArray(data) ? data : data?.sliders ?? [];
              setBrochure(list?.[0]?.second_button_pdf_url || '');
              setSliders(list);
            })
            .catch(() => undefined)
            .finally(() => setSlidersLoading(false)),
        );
      }

      if (shouldFetchIndustries) {
        setIndustriesLoading(true);
        setIndustriesError(null);
        requests.push(
          dispatch(fetchIndustriesSlice())
            .unwrap()
            .then(payload => {
              const data: any = payload?.data ?? payload;
              setApiIndustries(Array.isArray(data) ? data : data?.industries ?? []);
            })
            .catch(error => setIndustriesError(error))
            .finally(() => setIndustriesLoading(false)),
        );
      }

      if (shouldFetchCategories) {
        setCategoriesLoading(true);
        setCategoriesError(null);
        requests.push(
          dispatch(fetchCategoriesSlice())
            .unwrap()
            .then(payload => {
              const data: any = payload?.data ?? payload;
              setApiCategories(
                Array.isArray(data)
                  ? data
                  : data?.categories ?? data?.data ?? [],
              );
            })
            .catch(error => setCategoriesError(error))
            .finally(() => setCategoriesLoading(false)),
        );
      }

      if (shouldFetchProducts) {
        productsLoadingRef.current = true;
        setProductsLoading(true);
        setProductsError(null);
        requests.push(
          dispatch(fetchProductsSlice({ page }))
            .unwrap()
            .then(payload => {
              const data: any = payload?.data ?? payload;
              const products = Array.isArray(data)
                ? data
                : data?.products ?? data?.items ?? data?.data ?? [];
              const pagination = Array.isArray(data)
                ? null
                : data?.pagination ?? data?.meta?.pagination ?? data?.meta ?? null;
              setApiProducts(current => (page > 1 ? [...current, ...products] : products));
              productsPageRef.current = page;
              productsLastPageRef.current =
                pagination?.last_page != null ? Number(pagination.last_page) : null;
            })
            .catch(error => setProductsError(error))
            .finally(() => {
              productsLoadingRef.current = false;
              setProductsLoading(false);
            }),
        );
      }

      if (shouldFetchContracts) {
        requests.push(
          dispatch(fetchContractsSlice())
            .unwrap()
            .then(data => {
              console.log('[HomeScreen] contracts response:', data);
            })
            .catch(error => {
              console.log('[HomeScreen] contracts error:', error);
            }),
        );
      }

      if (shouldFetchCommissions) {
        requests.push(
          dispatch(fetchCommissionsSlice())
            .unwrap()
            .then(data => {
              console.log('[HomeScreen] commissions response:', data);
            })
            .catch(error => {
              console.log('[HomeScreen] commissions error:', error);
            }),
        );
      }

      if (shouldFetchDiscounts) {
        requests.push(
          dispatch(fetchDiscountsSlice())
            .unwrap()
            .then(data => {
              console.log('[HomeScreen] discounts response:', data);
            })
            .catch(error => {
              console.log('[HomeScreen] discounts error:', error);
            }),
        );
      }

      await Promise.all(requests);
    },
    [dispatch],
  );

  const handleHomeRefresh = useCallback(async () => {
    productsPageRef.current = 1;
    productsLastPageRef.current = null;
    invalidateRequests();
    setApiProducts([]);
    await fetchData({ page: 1 });
  }, [fetchData]);

  const { refreshing, onRefresh } = useRefresh(handleHomeRefresh);

  const retryIndustries = useCallback(() => {
    fetchData({ sliders: false, industries: true, categories: false, products: false });
  }, [fetchData]);

  const retryCategories = useCallback(() => {
    fetchData({ sliders: false, industries: false, categories: true, products: false });
  }, [fetchData]);

  const retryProducts = useCallback(() => {
    productsPageRef.current = 1;
    productsLastPageRef.current = null;
    setApiProducts([]);
    fetchData({ sliders: false, industries: false, categories: false, products: true, page: 1 });
  }, [fetchData]);

  const industriesErrorMessage = getLoadErrorMessage(industriesError, 'industries');
  const categoriesErrorMessage = getLoadErrorMessage(categoriesError, 'categories');
  const productsErrorMessage = getLoadErrorMessage(productsError, 'products');

  useFocusEffect(
    useCallback(() => {
      fetchData({
        sliders: slidersRef.current.length === 0,
        industries: apiIndustriesRef.current.length === 0,
        categories: apiCategoriesRef.current.length === 0,
        products: apiProductsRef.current.length === 0,
        page: 1,
      });
    }, [fetchData]),
  );


  const homeIndustries = useMemo(
    () =>
      (apiIndustries ?? [])
        .map(industry => ({
          id: String(industry.id),
          name: industry.title ?? '',
          image: industry.image_url ?? '',
          brochure_url: industry.brochure_url ?? '',
        }))
        .filter(industry => Boolean(industry.image && industry.image.trim())),
    [apiIndustries],
  );

  const homeCategories: CategoryItem[] = useMemo(
    () =>
      (apiCategories ?? [])
        .map(category => ({
          id: String(category.id),
          name: category.title ?? category.name ?? '',
          image: category.icon_url ?? category.image_url ?? category.image ?? '',
          industryId:
            category.industry_id != null
              ? String(category.industry_id)
              : category.industryId != null
                ? String(category.industryId)
                : undefined,
        }))
        .filter(category => Boolean(category.image && category.image.trim())),
    [apiCategories],
  );

  const openProduct = useCallback(
    (product: HomeProduct) => {
      navigation.navigate('ProductDetails', { productId: product.id });
    },
    [navigation],
  );

  const openAllProducts = useCallback(() => {
    navigation.getParent()?.navigate('Products', {
      screen: 'Products',
      params: { title: 'Products' },
    });
  }, [navigation]);

  const openCategory = useCallback(
    (category: CategoryItem) => {
      navigation.navigate('SubCategories', {
        categoryId: category.id,
        categoryName: category.name,
        industryId: category.industryId,
      });
    },
    [navigation],
  );

  const banners = useMemo<HomeBannerItem[]>(
    () =>
      (sliders ?? []).map((slider: any, index: number) => ({
        id: String(slider?.id ?? `slider-${index}`),
        tagline: slider?.tag_line ?? '',
        title: slider?.title ?? '',
        description: stripHtml(slider?.description ?? ''),
        image: slider?.image_url ?? '',
        primaryLabel: slider?.button || undefined,
        secondaryLabel: 'Download Brochure',
        pdfUrl: brochure,
        navigationLink: brochure,
      })),
    [sliders, brochure],
  );

  const homeProducts = useMemo(
    () => (apiProducts ?? []).map((product: any, index: number) => toProductCardData(product, index)),
    [apiProducts],
  );

  const loadMoreProducts = useCallback(() => {
    const lastPage = productsLastPageRef.current;
    const nextPage = productsPageRef.current + 1;
    if (productsLoadingRef.current) return;
    if (lastPage != null && nextPage > lastPage) return;

    setIsLoadingMoreProducts(true);
    fetchData({ sliders: false, industries: false, categories: false, products: true, page: nextPage }).finally(
      () => setIsLoadingMoreProducts(false),
    );
  }, [fetchData]);

  loadMoreProductsRef.current = loadMoreProducts;


  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="dark-content"
        translucent
        backgroundColor="transparent"
      />

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressViewOffset={insets.top}
          />
        }
        onScroll={({ nativeEvent }) => {
          const paddingToBottom = scale(400);
          const { contentOffset, layoutMeasurement, contentSize } = nativeEvent;
          if (contentOffset.y + layoutMeasurement.height + paddingToBottom >= contentSize.height) {
            loadMoreProductsRef.current();
          }
        }}
        scrollEventThrottle={200}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + scale(8),
            paddingBottom: insets.bottom + scale(40),
          },
        ]}>
        {/* 1. Header (logo + notifications + profile + search + scan) */}
        <HomeHeader
          onBellPress={() => navigation.navigate('Notifications')}
          onCartPress={() => navigation.navigate('Cart')}
          cartCount={cartCount}
          onWishlistPress={() => navigation.navigate('Wishlist')}
          wishlistCount={wishlistCount}
        />

        {/* 2. Hero banner carousel */}
        <HomeBanner
          banners={banners}
          loading={slidersLoading && banners.length === 0}
          downloadLabel="Download Brochure"
          showDownloadButton={true}
          onPressItem={item => {
            const url = item?.pdfUrl || '';
            if (url.trim()) {
              Linking.openURL(url).catch(() => { });
            } else {
              openAllProducts();
            }
          }}
          onPressDownload={item => {
            const url = item?.pdfUrl || '';

            if (url.trim()) {
              Linking.openURL(url).catch(() => { });
            } else {
              openAllProducts();
            }
          }}
        />

        {/* 3. Industries */}
        <View style={styles.sectionWrap}>
          <IndustriesSection
            industries={homeIndustries}
            loading={industriesLoading && !homeIndustries.length}
            errorMessage={industriesErrorMessage}
            onRetry={retryIndustries}
            onSeeAll={() =>
              navigation.getParent()?.navigate('Industry', {
                screen: 'Industries',
              })
            }
            onSelect={ind =>
              navigation.navigate('IndustryDetails', {
                industryId: ind.id,
                industryTitle: ind.name,
                industrybrochure:ind.brochure_url
              })
            }
          />
        </View>

        {/* 4. Featured products */}
        <View style={styles.sectionWrap}>
          <FeaturedProductsSection
            products={homeProducts}
            loading={productsLoading && homeProducts.length === 0}
            onSeeAll={() =>
              openAllProducts()
            }
            onPress={openProduct}
          />
        </View>

        {/* 5. Categories */}
        <View style={styles.sectionWrap}>
          <CategoriesSection
            categories={homeCategories}
            loading={categoriesLoading && !homeCategories.length}
            errorMessage={categoriesErrorMessage}
            onRetry={retryCategories}
            onSeeAll={() => navigation.navigate('Categories')}
            onSelect={openCategory}
          />
        </View>
        <View style={styles.sectionWrap}>
          <AdSlider />
        </View>
        {/* 6. All products grid */}
        <View style={styles.sectionWrap}>
          <AllProductsGrid
            products={homeProducts}
            loading={productsLoading && homeProducts.length === 0}
            errorMessage={productsErrorMessage}
            onRetry={retryProducts}
            onSeeAll={() => openAllProducts()}
     
            onPress={openProduct}
          />
          {isLoadingMoreProducts ? (
            <View style={styles.loadMoreWrap}>
              <Text style={styles.loadMoreText}>Loading more products...</Text>
            </View>
          ) : null}
        </View>

        {/* 7. Closing section; cancels the page's side padding */}
        <View style={styles.footerWrap}>
          <BrandFooter title={'Powering industry,\nevery day'} />
        </View>
      </ScrollView>
    </View>
  );
};
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: scale(14),
  },
  footerWrap: {
    marginHorizontal: -scale(14),
  },
  sectionWrap: {
    marginBottom: scale(20),
  },
  loadMoreWrap: {
    marginTop: scale(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadMoreText: {
    color: colors.textSecondary,
    fontSize: scale(12),
  },
});

export default HomeScreen;
