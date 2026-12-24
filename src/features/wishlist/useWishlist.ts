import {useCallback} from 'react';
import {useAppDispatch, useAppSelector} from '../../store';
import {
  clearWishlist,
  setWishlistItems,
  setWishlistLoading,
  WishlistItem,
} from './wishlistSlice';
import {
  selectWishlistCount,
  selectWishlistItems,
} from './wishlistSelectors';
import {
  addToWishlistApi,
  clearWishlistApi,
  getWishlist,
  removeFromWishlistApi,
} from '../../api/WishlistProvider';
import {toast} from '../../components/ui/ToastProvider';
import {useAppNotification} from '../../components/ui/NotificationProvider';
import {getNetworkErrorKind, getNetworkErrorMessage} from '../../utils/apiError';
import {toProductCardData} from '../../utils/productCardData';

const getWishlistErrorMessage = (error: any, fallback: string): string => {
  const kind = getNetworkErrorKind(error);
  if (kind) {
    return getNetworkErrorMessage(kind);
  }
  const message = error?.message ?? error?.error;
  return typeof message === 'string' && message.trim() ? message : fallback;
};

const mapApiWishlistItem = (item: any): WishlistItem => {
  const product = item?.product ?? item?.product_detail ?? null;
  const productId =
    product?.id ??
    item?.product_id ??
    item?.productId ??
    item?.id;
  const id = String(productId ?? item?.id ?? '');
  const source = product
    ? {...product, ...item, rate_charts: item?.rate_charts ?? product?.rate_charts}
    : item;
  const card = toProductCardData(source, id);
  return {
    ...card,
    id,
    productId,
    image:
      item?.thumbnail_url ??
      product?.thumbnail_url ??
      product?.image_urls?.[0] ??
      item?.image ??
      '',
  };
};

export const useWishlist = () => {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectWishlistItems);
  const count = useAppSelector(selectWishlistCount);
  const {showWishlistNotification} = useAppNotification();

  const fetchWishlist = useCallback(
    async (silent = false, force = false) => {
      try {
        dispatch(setWishlistLoading(true));
        const res = await getWishlist(force);
        const data = res?.data ?? res;
        const list = Array.isArray(data)
          ? data
          : data?.items ?? data?.wishlist ?? data?.data ?? [];
        const mappedItems = list.map(mapApiWishlistItem);
        dispatch(setWishlistItems(mappedItems));
        return true;
      } catch (error) {
        if (!silent) {
          toast.error(
            'Wishlist',
            getWishlistErrorMessage(
              error,
              'Unable to load your wishlist. Please try again.',
            ),
          );
        }
        return false;
      } finally {
        dispatch(setWishlistLoading(false));
      }
    },
    [dispatch],
  );

  const add = useCallback(
    async (product: WishlistItem) => {
      const productId = product.productId ?? product.id;
      try {
        await addToWishlistApi({product_id: productId});
        await fetchWishlist(true);
        showWishlistNotification({productName: product.name, action: 'added'});
        return true;
      } catch (error) {
        toast.error(
          'Wishlist',
          getWishlistErrorMessage(error, 'Unable to add to wishlist. Please try again.'),
        );
        return false;
      }
    },
    [fetchWishlist, showWishlistNotification],
  );

  const remove = useCallback(
    async (id: string) => {
      try {
        await removeFromWishlistApi(id);
        await fetchWishlist(true);
        return true;
      } catch (error) {
        toast.error(
          'Wishlist',
          getWishlistErrorMessage(error, 'Unable to remove from wishlist. Please try again.'),
        );
        return false;
      }
    },
    [fetchWishlist],
  );

  const toggle = useCallback(
    async (product: WishlistItem) => {
      const productId = product.productId ?? product.id;
      const exists = items.some(item => item.id === String(productId) || item.id === String(product.id));
      try {
        if (exists) {
          await removeFromWishlistApi(productId);
        } else {
          await addToWishlistApi({product_id: productId});
          showWishlistNotification({productName: product.name, action: 'added'});
        }
        await fetchWishlist(true);
        return true;
      } catch (error) {
        toast.error(
          'Wishlist',
          getWishlistErrorMessage(error, 'Unable to update wishlist. Please try again.'),
        );
        return false;
      }
    },
    [fetchWishlist, items, showWishlistNotification],
  );

  const clear = useCallback(async () => {
    try {
      await clearWishlistApi();
      dispatch(clearWishlist());
      await fetchWishlist(true);
      return true;
    } catch (error) {
      toast.error(
        'Wishlist',
        getWishlistErrorMessage(error, 'Unable to clear wishlist. Please try again.'),
      );
      return false;
    }
  }, [dispatch, fetchWishlist]);

  const isWishlisted = useCallback(
    (id: string) => items.some(item => item.id === String(id) || String(item.productId) === String(id)),
    [items],
  );

  return {items, count, add, remove, toggle, clear, isWishlisted, fetchWishlist};
};

export default useWishlist;
