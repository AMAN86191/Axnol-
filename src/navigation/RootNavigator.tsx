import React, {useEffect, useState} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import AuthStack from './AuthStack';
import MainStack from './MainStack';
import {RootStackParamList} from './types';
import {useAppDispatch, useAppSelector} from '../redux/hooks';
import {setAuth} from '../redux/AuthSlice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SplashScreenView} from '../features/auth/SplashScreen';
import CompleteProfileScreen from '../features/profile/CompleteProfileScreen';
import {getProfile} from '../api/AuthProvider';
import {useCart} from '../features/cart/useCart';
import {setCartItems} from '../features/cart/cartSlice';
import {useWishlist} from '../features/wishlist/useWishlist';
import {clearWishlist} from '../features/wishlist/wishlistSlice';
import {navigationRef} from './navigationRef';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const dispatch = useAppDispatch();
  const {token, user} = useAppSelector(state => state.auth);
  const {fetchCart} = useCart();
  const {fetchWishlist} = useWishlist();

  const ready = Boolean(token && user?.status === 'active');
  const needsProfileCompletion = ready && user?.profile_completed === false;

  const [restoring, setRestoring] = useState(true);

  useEffect(() => {
    if (ready && !needsProfileCompletion) {
      fetchCart();
      fetchWishlist();
    } else {
      dispatch(setCartItems([]));
      dispatch(clearWishlist());
    }
  }, [dispatch, fetchCart, fetchWishlist, ready, needsProfileCompletion]);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const storedToken = await AsyncStorage.getItem('axnol_token');
        const storedUser = await AsyncStorage.getItem('axnol_user');
        if (storedToken && storedUser) {
          const parsedUser = JSON.parse(storedUser);
          dispatch(setAuth({token: storedToken, user: parsedUser}));
          if (parsedUser?.status === 'active' && parsedUser?.profile_completed === false) {
            try {
              const res = await getProfile();
              const data = res?.data ?? res;
              const freshUser = data?.user ?? data;
              if (freshUser) {
                await AsyncStorage.setItem('axnol_user', JSON.stringify(freshUser));
                dispatch(setAuth({token: storedToken, user: freshUser}));
              }
            } catch {
              // keep stored user
            }
          }
        }
      } catch {
        // ignore
      } finally {
        setRestoring(false);
      }
    };
    hydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (restoring) {
    return <SplashScreenView />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {needsProfileCompletion ? (
          <Stack.Screen name="CompleteProfile" component={CompleteProfileScreen} />
        ) : ready ? (
          <Stack.Screen name="Main" component={MainStack} />
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default RootNavigator;
