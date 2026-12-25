import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {RouteProp, useRoute} from '@react-navigation/native';
import Pdf from 'react-native-pdf';
import RNBlobUtil from 'react-native-blob-util';
import axios from 'axios';
import {Download, RefreshCw} from 'lucide-react-native';
import CommonHeader from '../../../components/ui/CommonHeader';
import {MainStackParamList} from '../../../navigation/types';
import {colors, radius, scale, spacing} from '../../../theme';
import {toast} from '../../../components/ui/ToastProvider';
import {saveInvoiceToDevice, showInvoiceDownloadedNotification} from '../../../utils/invoiceFile';

type Route = RouteProp<MainStackParamList, 'ContractPdf'>;
const TOKEN_KEY = 'axnol_token';
const DOWNLOAD_TIMEOUT = 120000;

const sanitizeUrl = (value?: string) => String(value ?? '').trim().replace(/([?&](?:token|access_token|auth)=)[^&]+/gi, '$1[REDACTED]');
const deleteFile = async (path: string | null) => {
  if (!path) return;
  try { if (await RNBlobUtil.fs.exists(path)) await RNBlobUtil.fs.unlink(path); } catch {}
};
const bytesToBase64 = (bytes: Uint8Array): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const chunks: string[] = [];
  let chunk = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i], b = bytes[i + 1] ?? 0, c = bytes[i + 2] ?? 0;
    const value = (a << 16) | (b << 8) | c;
    chunk += chars[(value >> 18) & 63] + chars[(value >> 12) & 63] + (i + 1 < bytes.length ? chars[(value >> 6) & 63] : '=') + (i + 2 < bytes.length ? chars[value & 63] : '=');
    if (chunk.length >= 16384) { chunks.push(chunk); chunk = ''; }
  }
  chunks.push(chunk);
  return chunks.join('');
};
const isValidPdf = (bytes: Uint8Array) => bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 401) return 'Session expired. Please login again.';
    if (status === 403) return 'You do not have permission to view this contract.';
    if (status === 404) return 'Contract PDF not found.';
    if (status && status >= 500) return `Server error (${status}). Please try again later.`;
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'Download timed out. Please try again.';
    if (error.code === 'ERR_NETWORK') return 'Network error. Unable to download contract.';
    return error.message || 'Unable to download contract PDF.';
  }
  if (error instanceof Error) return error.message;
  return String(error || 'Something went wrong.');
};

const ContractPdfScreen: React.FC = () => {
  const {params} = useRoute<Route>();
  const url = params?.url;
  const title = params?.title || 'Contract PDF';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [localPdfPath, setLocalPdfPath] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [saving, setSaving] = useState(false);

  const pdfSource = useMemo(() => (localPdfPath ? {uri: `file://${localPdfPath}`, cache: false} : null), [localPdfPath]);

  useEffect(() => {
    let active = true;
    let downloadedPath: string | null = null;
    const controller = new AbortController();

    const loadPdf = async () => {
      setError(null);
      setLoading(true);
      setLocalPdfPath(null);
      setDownloadProgress(0);
      try {
        if (!url) throw new Error('Contract PDF URL is not available.');
        if (!/^https:\/\//i.test(url)) throw new Error('Invalid or insecure contract PDF URL.');
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (!active) return;
        if (!token) throw new Error('Session not found. Please login again.');
        console.log('[ContractPdf] download start:', sanitizeUrl(url));

        const response = await axios.get<ArrayBuffer>(url, {
          responseType: 'arraybuffer',
          timeout: DOWNLOAD_TIMEOUT,
          signal: controller.signal,
          headers: {Authorization: `Bearer ${token}`, Accept: 'application/pdf', 'Cache-Control': 'no-cache'},
          onDownloadProgress: event => {
            if (!active || !event.total) return;
            setDownloadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          },
        });
        if (!active) return;
        console.log('[ContractPdf] status:', response.status, 'type:', response.headers['content-type']);
        const bytes = new Uint8Array(response.data);
        if (bytes.length === 0) throw new Error('Server returned an empty PDF.');
        if (!isValidPdf(bytes)) throw new Error('Server did not return a valid PDF file.');

        downloadedPath = `${RNBlobUtil.fs.dirs.CacheDir}/contract-${Date.now()}-${Math.random().toString(36).slice(2, 9)}.pdf`;
        await RNBlobUtil.fs.writeFile(downloadedPath, bytesToBase64(bytes), 'base64');
        if (!active) { await deleteFile(downloadedPath); return; }
        const exists = await RNBlobUtil.fs.exists(downloadedPath);
        const stat = exists ? await RNBlobUtil.fs.stat(downloadedPath) : null;
        if (!exists || Number(stat?.size || 0) !== bytes.length) throw new Error('Contract PDF file is incomplete.');
        setDownloadProgress(100);
        setLocalPdfPath(downloadedPath);
      } catch (e: unknown) {
        await deleteFile(downloadedPath);
        if (!active || controller.signal.aborted || axios.isCancel(e)) return;
        console.log('[ContractPdf] error:', axios.isAxiosError(e) ? {status: e.response?.status, code: e.code, message: e.message} : e);
        setError(getErrorMessage(e));
        setLoading(false);
      }
    };

    loadPdf();
    return () => { active = false; controller.abort(); void deleteFile(downloadedPath); };
  }, [url, reloadKey]);

  const handleRetry = useCallback(() => {
    setError(null); setLoading(true); setLocalPdfPath(null); setDownloadProgress(0); setReloadKey(v => v + 1);
  }, []);

  const handleDownload = useCallback(async () => {
    if (!localPdfPath || saving) return;
    setSaving(true);
    try {
      const savedPath = await saveInvoiceToDevice(localPdfPath, title);
      await showInvoiceDownloadedNotification(savedPath, title);
      toast.success('Downloaded', 'Contract PDF saved to your device.');
    } catch (e: unknown) {
      toast.error('Download Failed', getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }, [localPdfPath, saving, title]);

  return (
    <View style={styles.container}>
      <CommonHeader
        title={title}
        right={localPdfPath ? (
          <TouchableOpacity style={styles.headerAction} activeOpacity={0.75} onPress={handleDownload} disabled={saving}>
            {saving ? <ActivityIndicator size="small" color={colors.primary} /> : <Download size={scale(20)} color={colors.primary} strokeWidth={2.2} />}
          </TouchableOpacity>
        ) : null}
      />

      {error ? (
        <ScrollView contentContainerStyle={styles.stateContainer} keyboardShouldPersistTaps="handled">
          <Text style={styles.stateTitle}>Unable to open contract PDF</Text>
          <Text selectable style={styles.stateMessage}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} activeOpacity={0.85} onPress={handleRetry}>
            <RefreshCw size={scale(15)} color="#FFFFFF" strokeWidth={2.5} />
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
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
            onLoadComplete={(n: number) => { setLoading(false); console.log('[ContractPdf] rendered pages:', n); }}
            onError={(e: unknown) => { console.log('[ContractPdf] render error:', e); setError('Unable to render contract PDF. Please retry.'); }}
          />
          {loading ? (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading contract...</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>{downloadProgress > 0 ? `Downloading contract... ${downloadProgress}%` : 'Preparing contract PDF...'}</Text>
          {downloadProgress > 0 ? <View style={styles.progressTrack}><View style={[styles.progressBar, {width: `${downloadProgress}%`}]} /></View> : null}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#FFFFFF'},
  pdfContainer: {flex: 1, backgroundColor: '#F1F5F9'},
  pdf: {flex: 1, width: '100%', backgroundColor: '#F1F5F9'},
  loadingContainer: {flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, gap: scale(10)},
  loadingOverlay: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.86)', gap: scale(10)},
  loadingText: {fontSize: scale(12), fontWeight: '600', color: '#64748B', textAlign: 'center'},
  progressTrack: {width: '70%', height: scale(5), backgroundColor: '#E2E8F0', borderRadius: scale(10), overflow: 'hidden'},
  progressBar: {height: '100%', backgroundColor: colors.primary, borderRadius: scale(10)},
  stateContainer: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xl, gap: scale(8)},
  stateTitle: {fontSize: scale(16), fontWeight: '800', color: '#0F172A', textAlign: 'center'},
  stateMessage: {fontSize: scale(12), color: '#64748B', textAlign: 'center', lineHeight: scale(18)},
  headerAction: {width: scale(36), height: scale(36), borderRadius: scale(18), alignItems: 'center', justifyContent: 'center'},
  retryBtn: {marginTop: scale(8), height: scale(42), paddingHorizontal: scale(18), borderRadius: radius.md, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: scale(8)},
  retryText: {color: '#FFFFFF', fontSize: scale(12.5), fontWeight: '800'},
});

export default ContractPdfScreen;
