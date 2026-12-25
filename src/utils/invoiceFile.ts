import {PermissionsAndroid, Platform} from 'react-native';
import notifee, {AndroidImportance} from '@notifee/react-native';
import RNBlobUtil from 'react-native-blob-util';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const PENDING_INVOICE_KEY = 'pendingInvoicePath';

const sanitizeFileName = (value: string): string =>
  value.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Invoice';

const ensurePdfExtension = (name: string): string =>
  name.toLowerCase().endsWith('.pdf') ? name : `${name}.pdf`;

export const openInvoiceFile = async (path: string): Promise<void> => {
  if (!path) {
    throw new Error('Invoice file path is missing.');
  }

  const rawPath = path.startsWith('file://') ? path.slice(7) : path;
  const exists = await RNBlobUtil.fs.exists(rawPath);
  if (!exists) {
    throw new Error('Invoice file is no longer available.');
  }

  const mime = 'application/pdf';
  if (Platform.OS === 'android') {
    const action = (RNBlobUtil as any)?.android?.actionViewIntent;
    if (typeof action === 'function') {
      await action(rawPath, mime);
      return;
    }
  }

  const iosOpen = (RNBlobUtil as any)?.ios?.openDocument;
  if (typeof iosOpen === 'function') {
    await iosOpen(rawPath);
    return;
  }

  // Fallback for older/native-linked builds.
  const FileViewer = require('react-native-file-viewer')?.default;
  if (FileViewer?.open) {
    await FileViewer.open(rawPath.startsWith('file://') ? rawPath : `file://${rawPath}`, {
      showOpenWithDialog: true,
      showAppsSuggestions: true,
      displayName: rawPath.split(/[\\/]/).pop() || 'Invoice.pdf',
    });
    return;
  }

  throw new Error('No PDF viewer is available on this device.');
};

export const saveInvoiceToDevice = async (
  sourcePath: string,
  fileName: string,
): Promise<string> => {
  const rawSource = sourcePath.startsWith('file://')
    ? sourcePath.slice(7)
    : sourcePath;
  const exists = await RNBlobUtil.fs.exists(rawSource);
  if (!exists) {
    throw new Error('Invoice file is not ready yet.');
  }

  const safeName = ensurePdfExtension(sanitizeFileName(fileName));
  const appDir = `${RNBlobUtil.fs.dirs.DocumentDir}/invoices`;
  const appDirExists = await RNBlobUtil.fs.exists(appDir);
  if (!appDirExists) {
    await RNBlobUtil.fs.mkdir(appDir);
  }

  const localPath = `${appDir}/${safeName}`;
  await RNBlobUtil.fs.cp(rawSource, localPath);

  if (Platform.OS === 'android') {
    if (Platform.Version >= 29) {
      await RNBlobUtil.MediaCollection.copyToMediaStore(
        {
          name: safeName,
          parentFolder: '',
          mimeType: 'application/pdf',
        },
        'Download',
        localPath,
      );
    } else {
      const permission = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
      );
      if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error('Storage permission is required to save invoices.');
      }
      const destination = `${RNBlobUtil.fs.dirs.DownloadDir}/${safeName}`;
      await RNBlobUtil.fs.cp(localPath, destination);
    }
  }

  return localPath;
};

export const showInvoiceDownloadedNotification = async (
  localPath: string,
  title: string,
): Promise<void> => {
  await notifee.requestPermission();
  const channelId = await notifee.createChannel({
    id: 'invoice-downloads',
    name: 'Invoice Downloads',
    importance: AndroidImportance.HIGH,
  });

  await notifee.displayNotification({
    title: 'Invoice Downloaded',
    body: `${title} saved successfully. Tap to open.`,
    data: {invoicePath: localPath},
    android: {
      channelId,
      pressAction: {id: 'default'},
    },
  });
};

export const getPendingInvoicePath = async (): Promise<string | null> => {
  const path = await AsyncStorage.getItem(PENDING_INVOICE_KEY);
  return path || null;
};
