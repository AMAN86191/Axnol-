import {AppRegistry} from 'react-native';
import App from './App';
import {name as appName} from './app.json';
import notifee, {EventType} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {getMessaging, setBackgroundMessageHandler} from '@react-native-firebase/messaging';
import {displayRemoteNotification} from './src/utils/notificationService';

const PENDING_INVOICE_KEY = 'pendingInvoicePath';

notifee.onBackgroundEvent(async ({type, detail}) => {
  if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    const path = detail?.notification?.data?.invoicePath;
    if (path) {
      await AsyncStorage.setItem(PENDING_INVOICE_KEY, String(path));
    }
  }
});

setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
  // Firebase displays notification-payload messages in the system tray while
  // the app is backgrounded. Only render data-only messages ourselves.
  if (!remoteMessage.notification) {
    await displayRemoteNotification(remoteMessage);
  }
});

AppRegistry.registerComponent(appName, () => App);
