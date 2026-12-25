import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import AsyncStorage from '@react-native-async-storage/async-storage';
import {RouteProp, useRoute} from '@react-navigation/native';
import Pdf from 'react-native-pdf';
import RNBlobUtil from 'react-native-blob-util';
import axios from 'axios';
import {Download, RefreshCw} from 'lucide-react-native';

import CommonHeader from '../../components/ui/CommonHeader';
import {OrdersStackParamList} from '../../navigation/types';
import {colors, radius, scale, spacing} from '../../theme';
import {toast} from '../../components/ui/ToastProvider';
import {
  saveInvoiceToDevice,
  showInvoiceDownloadedNotification,
} from '../../utils/invoiceFile';

type Route = RouteProp<
  OrdersStackParamList,
  'InvoicePreview'
>;

const TOKEN_KEY = 'axnol_token';
const DOWNLOAD_TIMEOUT = 120000;

// Enable only if backend requires token in query params.
const USE_QUERY_TOKEN = false;

// Remove sensitive information from debug logs.
const sanitizeUrl = (value?: string): string => {
  return String(value ?? '')
    .trim()
    .replace(
      /([?&](?:token|access_token|auth)=)[^&]+/gi,
      '$1[REDACTED]',
    );
};

// Build authenticated invoice URL.
const buildRequestUrl = (
  url: string,
  token: string,
): string => {
  if (!USE_QUERY_TOKEN) {
    return url;
  }

  if (/[?&]token=/i.test(url)) {
    return url;
  }

  const separator = url.includes('?') ? '&' : '?';

  return `${url}${separator}token=${encodeURIComponent(
    token,
  )}`;
};

// Delete temporary PDF safely.
const deleteFile = async (
  path: string | null,
): Promise<void> => {
  if (!path) {
    return;
  }

  try {
    const exists = await RNBlobUtil.fs.exists(path);

    if (exists) {
      await RNBlobUtil.fs.unlink(path);
    }
  } catch {
    // Ignore cache cleanup errors.
  }
};

// Convert binary PDF data to Base64.
const bytesToBase64 = (
  bytes: Uint8Array,
): string => {
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  const chunks: string[] = [];
  let chunk = '';

  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;

    const value = (a << 16) | (b << 8) | c;

    chunk +=
      chars[(value >> 18) & 63] +
      chars[(value >> 12) & 63] +
      (i + 1 < bytes.length
        ? chars[(value >> 6) & 63]
        : '=') +
      (i + 2 < bytes.length
        ? chars[value & 63]
        : '=');

    if (chunk.length >= 16384) {
      chunks.push(chunk);
      chunk = '';
    }
  }

  chunks.push(chunk);

  return chunks.join('');
};

// Validate PDF binary signature: %PDF-
const isValidPdf = (
  bytes: Uint8Array,
): boolean => {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
};

// Convert errors into readable messages.
const getErrorMessage = (
  error: unknown,
): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;

    if (status === 401) {
      return 'Session expired. Please login again.';
    }

    if (status === 403) {
      return 'You do not have permission to view this invoice.';
    }

    if (status === 404) {
      return 'Invoice not found.';
    }

    if (status && status >= 500) {
      return `Server error (${status}). Please try again later.`;
    }

    if (
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT'
    ) {
      return 'Invoice download timed out. Please try again.';
    }

    if (error.code === 'ERR_NETWORK') {
      return 'Network error. Unable to download invoice.';
    }

    if (status) {
      return `Invoice request failed with status ${status}.`;
    }

    return error.message || 'Unable to download invoice.';
  }

  if (error instanceof Error) {
    return error.message;
  }

  return String(error || 'Something went wrong.');
};

const InvoicePreviewScreen: React.FC = () => {
  const {params} = useRoute<Route>();

  const url = params?.url;
  const title = params?.title || 'Invoice Preview';

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(
    null,
  );

  const [localPdfPath, setLocalPdfPath] =
    useState<string | null>(null);

  const [reloadKey, setReloadKey] = useState(0);

  const [downloadProgress, setDownloadProgress] =
    useState(0);

  const [debugLines, setDebugLines] = useState<
    string[]
  >([]);
  const [saving, setSaving] = useState(false);

  // Development-only debugging.
  const addDebug = useCallback((message: string) => {
    if (!__DEV__) {
      return;
    }

    const safeMessage = sanitizeUrl(message);

    console.log('[InvoicePreview]', safeMessage);

    setDebugLines(previous => [
      ...previous.slice(-19),
      safeMessage,
    ]);
  }, []);

  // Report errors.
  const reportError = useCallback(
    (message: string) => {
      setError(message);
      setLoading(false);

      addDebug(`ERROR: ${message}`);
    },
    [addDebug],
  );

  // Keep PDF source stable across re-renders.
  const pdfSource = useMemo(() => {
    if (!localPdfPath) {
      return null;
    }

    return {
      uri: `file://${localPdfPath}`,
      cache: false,
    };
  }, [localPdfPath]);

  useEffect(() => {
    let active = true;
    let downloadedPath: string | null = null;

    const controller = new AbortController();

    const loadInvoice = async () => {
      setError(null);
      setLoading(true);
      setLocalPdfPath(null);
      setDownloadProgress(0);
      setDebugLines([]);

      try {
        if (!url) {
          throw new Error(
            'Invoice URL is not available.',
          );
        }

        if (!/^https:\/\//i.test(url)) {
          throw new Error(
            'Invalid or insecure invoice URL.',
          );
        }

        addDebug(`SCREEN: ${sanitizeUrl(url)}`);
        addDebug(`TITLE: ${title}`);

        // Step 1: Get authentication token.
        const token = await AsyncStorage.getItem(
          TOKEN_KEY,
        );

        if (!active) {
          return;
        }

        if (!token) {
          throw new Error(
            'Session not found. Please login again.',
          );
        }

        addDebug('TOKEN loaded successfully');

        const requestUrl = buildRequestUrl(
          url,
          token,
        );

        // Step 2: Download PDF using Axios.
        addDebug(
          `DOWNLOAD START: ${sanitizeUrl(requestUrl)}`,
        );

        const response = await axios.get<ArrayBuffer>(
          requestUrl,
          {
            responseType: 'arraybuffer',

            timeout: DOWNLOAD_TIMEOUT,

            signal: controller.signal,

            headers: {
              Authorization: `Bearer ${token}`,
              Accept: 'application/pdf',
              'Cache-Control': 'no-cache',
            },

            onDownloadProgress: event => {
              if (!active) {
                return;
              }

              if (event.total && event.total > 0) {
                const progress = Math.min(
                  100,
                  Math.round(
                    (event.loaded / event.total) *
                      100,
                  ),
                );

                setDownloadProgress(progress);
              }
            },
          },
        );

        if (!active) {
          return;
        }

        addDebug(`HTTP STATUS: ${response.status}`);

        addDebug(
          `CONTENT TYPE: ${
            response.headers['content-type'] || '-'
          }`,
        );

        addDebug(
          `CONTENT LENGTH: ${
            response.headers['content-length'] || '-'
          }`,
        );

        // Step 3: Validate binary response.
        const bytes = new Uint8Array(response.data);

        addDebug(`PDF SIZE: ${bytes.length} bytes`);

        if (bytes.length === 0) {
          throw new Error(
            'Server returned an empty invoice.',
          );
        }

        if (!isValidPdf(bytes)) {
          throw new Error(
            'Server did not return a valid PDF file.',
          );
        }

        addDebug('PDF signature validated');

        // Step 4: Create local cache file.
        const fileName = `invoice-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 9)}.pdf`;

        downloadedPath = `${RNBlobUtil.fs.dirs.CacheDir}/${fileName}`;

        const base64Data = bytesToBase64(bytes);

        if (!active) {
          return;
        }

        await RNBlobUtil.fs.writeFile(
          downloadedPath,
          base64Data,
          'base64',
        );

        if (!active) {
          await deleteFile(downloadedPath);
          return;
        }

        // Step 5: Verify saved file.
        const exists = await RNBlobUtil.fs.exists(
          downloadedPath,
        );

        if (!exists) {
          throw new Error(
            'Unable to save invoice locally.',
          );
        }

        const stat = await RNBlobUtil.fs.stat(
          downloadedPath,
        );

        const fileSize = Number(stat.size);

        addDebug(`LOCAL FILE SIZE: ${fileSize}`);

        if (fileSize !== bytes.length) {
          throw new Error(
            'Invoice file is incomplete.',
          );
        }

        if (!active) {
          await deleteFile(downloadedPath);
          return;
        }

        // Step 6: Render local PDF.
        setDownloadProgress(100);
        setLocalPdfPath(downloadedPath);

        addDebug('PDF READY FOR RENDER');
      } catch (downloadError: unknown) {
        await deleteFile(downloadedPath);

        if (
          !active ||
          controller.signal.aborted ||
          axios.isCancel(downloadError)
        ) {
          return;
        }

        if (axios.isAxiosError(downloadError)) {
          addDebug(
            `HTTP STATUS: ${
              downloadError.response?.status || '-'
            }`,
          );

          addDebug(
            `ERROR CODE: ${
              downloadError.code || '-'
            }`,
          );
        }

        reportError(
          getErrorMessage(downloadError),
        );
      }
    };

    loadInvoice();

    // Cancel requests and remove cached files.
    return () => {
      active = false;

      controller.abort();

      void deleteFile(downloadedPath);
    };
  }, [
    url,
    title,
    reloadKey,
    addDebug,
    reportError,
  ]);

  // Retry invoice download.
  const handleRetry = useCallback(() => {
    setError(null);
    setLoading(true);
    setLocalPdfPath(null);
    setDownloadProgress(0);
    setDebugLines([]);

    setReloadKey(previous => previous + 1);
  }, []);

  // PDF rendering completed.
  const handleLoadComplete = useCallback(
    (numberOfPages: number) => {
      setLoading(false);

      addDebug(
        `PDF RENDERED: ${numberOfPages} pages`,
      );
    },
    [addDebug],
  );

  // PDF rendering error.
  const handlePdfError = useCallback(
    (pdfError: unknown) => {
      const message = getErrorMessage(pdfError);

      addDebug(`PDF RENDER ERROR: ${message}`);

      reportError(
        'Unable to render invoice PDF. Please retry.',
      );
    },
    [addDebug, reportError],
  );

  const handleDownload = useCallback(async () => {
    if (!localPdfPath || saving) {
      return;
    }

    setSaving(true);
    try {
      const savedPath = await saveInvoiceToDevice(localPdfPath, title);
      await showInvoiceDownloadedNotification(savedPath, title);
      toast.success('Invoice Downloaded', 'Invoice saved to your device.');
      addDebug(`SAVED TO: ${savedPath}`);
    } catch (e: unknown) {
      const message = getErrorMessage(e);
      addDebug(`SAVE ERROR: ${message}`);
      toast.error('Download Failed', message);
    } finally {
      setSaving(false);
    }
  }, [addDebug, localPdfPath, saving, title]);

  return (
    <View style={styles.container}>
      <CommonHeader
        title={title}
        right={
          localPdfPath ? (
            <TouchableOpacity
              style={styles.headerAction}
              activeOpacity={0.75}
              onPress={handleDownload}
              disabled={saving}>
              {saving ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Download size={scale(20)} color={colors.primary} strokeWidth={2.2} />
              )}
            </TouchableOpacity>
          ) : null
        }
      />

      {error ? (
        <ScrollView
          contentContainerStyle={
            styles.stateContainer
          }
          keyboardShouldPersistTaps="handled">

          <Text style={styles.stateTitle}>
            Unable to open invoice
          </Text>

          <Text
            selectable
            style={styles.stateMessage}>
            {error}
          </Text>

          <TouchableOpacity
            style={styles.retryBtn}
            activeOpacity={0.85}
            onPress={handleRetry}>

            <RefreshCw
              size={scale(15)}
              color="#FFFFFF"
              strokeWidth={2.5}
            />

            <Text style={styles.retryText}>
              Retry
            </Text>
          </TouchableOpacity>

          {__DEV__ && debugLines.length > 0 ? (
            <View style={styles.debugBox}>
              <Text style={styles.debugTitle}>
                Debug logs
              </Text>

              <Text
                selectable
                style={styles.debugText}>
                {debugLines.join('\n')}
              </Text>
            </View>
          ) : null}
        </ScrollView>
      ) : pdfSource ? (
        <View style={styles.pdfContainer}>
          <Pdf
            key={`${reloadKey}-${localPdfPath}`}
            source={pdfSource}
            style={styles.pdf}
            fitPolicy={2}
            trustAllCerts={false}
            enablePaging={false}
            enableDoubleTapZoom={true}
            minScale={1}
            maxScale={4}
            onLoadComplete={handleLoadComplete}
            onError={handlePdfError}
          />

          {loading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator
                size="large"
                color={colors.primary}
              />

              <Text style={styles.loadingText}>
                Loading invoice...
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text style={styles.loadingText}>
            {downloadProgress > 0
              ? `Downloading invoice... ${downloadProgress}%`
              : 'Preparing invoice...'}
          </Text>

          {downloadProgress > 0 ? (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressBar,
                  {
                    width: `${downloadProgress}%`,
                  },
                ]}
              />
            </View>
          ) : null}

          <Text style={styles.loadingDescription}>
            Please wait while we prepare your invoice.
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  pdfContainer: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },

  pdf: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F1F5F9',
  },

  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: scale(10),
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.86)',
    gap: scale(10),
  },

  loadingText: {
    fontSize: scale(12),
    fontWeight: '600',
    color: '#64748B',
    textAlign: 'center',
  },

  loadingDescription: {
    fontSize: scale(10.5),
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: scale(16),
  },

  progressTrack: {
    width: '70%',
    height: scale(5),
    backgroundColor: '#E2E8F0',
    borderRadius: scale(10),
    overflow: 'hidden',
  },

  progressBar: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: scale(10),
  },

  stateContainer: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    gap: scale(8),
  },

  stateTitle: {
    fontSize: scale(16),
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },

  stateMessage: {
    fontSize: scale(12),
    color: '#64748B',
    textAlign: 'center',
    lineHeight: scale(18),
  },

  headerAction: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(18),
    alignItems: 'center',
    justifyContent: 'center',
  },

  retryBtn: {
    marginTop: scale(8),
    height: scale(42),
    paddingHorizontal: scale(18),
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(8),
  },

  retryText: {
    color: '#FFFFFF',
    fontSize: scale(12.5),
    fontWeight: '800',
  },

  debugBox: {
    alignSelf: 'stretch',
    marginTop: scale(14),
    padding: scale(10),
    borderRadius: radius.md,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  debugTitle: {
    fontSize: scale(10.5),
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: scale(6),
  },

  debugText: {
    fontSize: scale(10),
    color: '#475569',
    lineHeight: scale(15),
  },
});

export default InvoicePreviewScreen;