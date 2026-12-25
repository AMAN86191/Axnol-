import {
  AuthorizationStatus,
  deleteToken,
  getMessaging,
  getToken,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import type {FirebaseMessagingTypes} from '@react-native-firebase/messaging';
import notifee, {AndroidImportance} from '@notifee/react-native';
import {PermissionsAndroid, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const FCM_TOKEN_STORAGE_KEY = '@axnol_fcm_token';
export const REMOTE_NOTIFICATION_CHANNEL_ID = 'axnol-general';
const messagingInstance = getMessaging();

export const ensureNotificationChannel = async (): Promise<string | null> => {
  if (Platform.OS !== 'android') return null;

  return notifee.createChannel({
    id: REMOTE_NOTIFICATION_CHANNEL_ID,
    name: 'Axnol Notifications',
    importance: AndroidImportance.HIGH,
  });
};

export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android') {
      if (Platform.Version >= 33) {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
      return true;
    }

    const authStatus = await requestPermission(messagingInstance);
    const enabled =
      authStatus === AuthorizationStatus.AUTHORIZED ||
      authStatus === AuthorizationStatus.PROVISIONAL;

    return enabled;
  } catch {
    return false;
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    const permissionGranted = await requestNotificationPermission();
    if (!permissionGranted) {
      const storedToken = await AsyncStorage.getItem(FCM_TOKEN_STORAGE_KEY);
      return storedToken || null;
    }

    const token = await getToken(messagingInstance);
    if (token) {
      await AsyncStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
      return token;
    }

    const storedToken = await AsyncStorage.getItem(FCM_TOKEN_STORAGE_KEY);
    return storedToken || null;
  } catch (error) {
    console.log('[FCM] getFcmToken error:', error);
    try {
      const storedToken = await AsyncStorage.getItem(FCM_TOKEN_STORAGE_KEY);
      return storedToken || null;
    } catch {
      return null;
    }
  }
};



export const subscribeToFcmTokenRefresh = (): (() => void) =>
  onTokenRefresh(messagingInstance, async token => {
    try {
      await AsyncStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
    } catch {}
  });

export const displayRemoteNotification = async (
  remoteMessage: FirebaseMessagingTypes.RemoteMessage,
): Promise<void> => {
  const title = remoteMessage.notification?.title ?? remoteMessage.data?.title;
  const body = remoteMessage.notification?.body ?? remoteMessage.data?.body;

  if (!title && !body) return;

  const channelId = await ensureNotificationChannel();
  await notifee.displayNotification({
    title: title ? String(title) : 'Axnol',
    body: body ? String(body) : '',
    data: Object.fromEntries(
      Object.entries(remoteMessage.data ?? {}).map(([key, value]) => [
        key,
        String(value),
      ]),
    ),
    android: channelId
      ? {channelId, pressAction: {id: 'default'}}
      : undefined,
  });
};

export const getStoredFcmToken = async (): Promise<string | null> => {
  try {
    const storedToken = await AsyncStorage.getItem(FCM_TOKEN_STORAGE_KEY);
    return storedToken || null;
  } catch {
    return null;
  }
};

export const deleteFcmToken = async (): Promise<void> => {
  try {
    await deleteToken(messagingInstance);
    await AsyncStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  } catch {}
};
