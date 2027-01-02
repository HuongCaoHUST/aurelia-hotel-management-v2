import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { WebView } from 'react-native-webview';
import { COLORS } from '../theme';
import { styles } from '../styles';
import { API_BASE_URL } from '../api/booking';

const STATE_META = {
  idle: {
    label: 'Sẵn sàng',
    hint: 'Chạm micro để điều khiển phòng bằng giọng nói',
    dotColor: '#AAB2BD',
    orbBg: '#4F7D72',
    ringColor: 'rgba(79, 125, 114, 0.16)',
    icon: 'mic-outline',
  },
  connecting: {
    label: 'Đang kết nối',
    hint: 'Đang khởi động Gemini Live và micro...',
    dotColor: '#CC9A84',
    orbBg: '#876847',
    ringColor: 'rgba(204, 154, 132, 0.25)',
    icon: 'ellipsis-horizontal',
  },
  listening: {
    label: 'Đang lắng nghe',
    hint: 'Hãy nói yêu cầu, ví dụ: "Bật điều hòa" hoặc "Bật đèn ngủ"',
    dotColor: '#35A576',
    orbBg: '#35A576',
    ringColor: 'rgba(53, 165, 118, 0.25)',
    icon: 'mic',
  },
  thinking: {
    label: 'Đang xử lý',
    hint: 'Gemini Live đang phân tích yêu cầu của bạn...',
    dotColor: '#876847',
    orbBg: '#876847',
    ringColor: 'rgba(135, 104, 71, 0.24)',
    icon: 'sparkles-outline',
  },
  speaking: {
    label: 'Đang trả lời',
    hint: 'Chạm "Ngắt lời" nếu bạn muốn nói tiếp ngay',
    dotColor: '#3578C8',
    orbBg: '#3578C8',
    ringColor: 'rgba(53, 120, 200, 0.22)',
    icon: 'volume-high-outline',
  },
  error: {
    label: 'Lỗi kết nối',
    hint: 'Không kết nối được Gemini Live. Chạm micro để thử lại.',
    dotColor: COLORS.error,
    orbBg: COLORS.error,
    ringColor: 'rgba(167, 98, 93, 0.22)',
    icon: 'alert-circle-outline',
  },
};

const BRIDGE_CHECK_JS = `
  (function () {
    var ok = Boolean(window.AureliaAssistant);
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: ok ? 'bridge_ready' : 'bridge_unavailable'
      }));
    }
  })();
  true;
`;

export default function SmartRoomAssistantCard({ roomState, onAction }) {
  const webViewRef = useRef(null);
  const retryTimerRef = useRef(null);
  const roomStateRef = useRef(roomState);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  roomStateRef.current = roomState;

  const [mounted, setMounted] = useState(false);
  const [bridgeMode, setBridgeMode] = useState('native'); // 'native' | 'fallback'
  const [assistantState, setAssistantState] = useState('idle');
  const [statusText, setStatusText] = useState('');
  const [userTranscript, setUserTranscript] = useState('');
  const [assistantTranscript, setAssistantTranscript] = useState('');
  const [lastActionText, setLastActionText] = useState('');
  const [errorText, setErrorText] = useState('');

  const assistantUrl = useMemo(() => {
    const configuredUrl = process.env.EXPO_PUBLIC_ASSISTANT_URL;
    const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '');
    const raw = configuredUrl || `${baseUrl}/assistant/`;
    const sep = raw.includes('?') ? '&' : '?';
    return `${raw}${sep}embed=1&start=1`;
  }, []);

  const isSessionActive = mounted && assistantState !== 'idle' && assistantState !== 'error';
  const isAnimating = assistantState === 'listening' || assistantState === 'thinking' || assistantState === 'speaking' || assistantState === 'connecting';

  useEffect(() => {
    if (!isAnimating) {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.24, duration: 750, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isAnimating, pulseAnim]);

  useEffect(() => () => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    try {
      webViewRef.current?.injectJavaScript('window.AureliaAssistant && window.AureliaAssistant.stop(); true;');
    } catch {
      // Ignore cleanup errors when unmounting.
    }
  }, []);

  useEffect(() => {
    if (!mounted || bridgeMode !== 'native' || !roomState) return;
    pushRoomState(roomState);
  }, [roomState, mounted, bridgeMode]);

  function pushRoomState(state) {
    if (!state) return;
    try {
      const payload = JSON.stringify(state);
      webViewRef.current?.injectJavaScript(
        `window.AureliaAssistant && window.AureliaAssistant.syncState(${payload}); true;`,
      );
    } catch {
      // Ignore sync errors if WebView is not ready yet.
    }
  }

  function startAssistant() {
    setErrorText('');
    setStatusText('Đang khởi động Gemini Live...');
    setAssistantState('connecting');
    setBridgeMode('native');
    if (mounted) {
      webViewRef.current?.injectJavaScript('window.AureliaAssistant && window.AureliaAssistant.start(); true;');
    } else {
      setMounted(true);
    }
  }

  function stopAssistant() {
    if (mounted) {
      webViewRef.current?.injectJavaScript('window.AureliaAssistant && window.AureliaAssistant.stop(); true;');
    }
    setMounted(false);
    setBridgeMode('native');
    setAssistantState('idle');
    setStatusText('');
    setErrorText('');
  }

  function handleOrbPress() {
    if (mounted && assistantState !== 'error') {
      stopAssistant();
    } else if (assistantState === 'error') {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      setMounted(false);
      retryTimerRef.current = setTimeout(() => {
        setErrorText('');
        setStatusText('Đang khởi động Gemini Live...');
        setAssistantState('connecting');
        setBridgeMode('native');
        setMounted(true);
      }, 60);
    } else {
      startAssistant();
    }
  }

  function handleInterrupt() {
    webViewRef.current?.injectJavaScript('window.AureliaAssistant && window.AureliaAssistant.interrupt(); true;');
    setAssistantState('listening');
  }

  function handleMessage(event) {
    let payload;
    try {
      payload = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (!payload || typeof payload !== 'object') return;

    switch (payload.type) {
      case 'bridge_ready':
        setBridgeMode('native');
        pushRoomState(roomStateRef.current);
        break;
      case 'bridge_unavailable':
        setBridgeMode('fallback');
        break;
      case 'ready':
        setErrorText('');
        setAssistantState('listening');
        setStatusText(payload.model ? `Đã kết nối · ${payload.model}` : 'Đã kết nối Gemini Live');
        pushRoomState(roomStateRef.current);
        break;
      case 'status':
        if (payload.text) setStatusText(payload.text);
        break;
      case 'state':
        if (payload.state === 'idle') {
          setAssistantState((current) => (current === 'connecting' || current === 'error' ? current : 'idle'));
        } else if (payload.state === 'listening' || payload.state === 'thinking' || payload.state === 'speaking') {
          setAssistantState(payload.state);
        }
        break;
      case 'user_transcript':
        if (payload.text) setUserTranscript(payload.text);
        break;
      case 'assistant_transcript':
      case 'assistant_text':
        if (payload.text) setAssistantTranscript(payload.text);
        break;
      case 'devices':
      case 'room_state':
        // Mobile UI is the source of truth for the current room screen; keep backend aligned.
        if (bridgeMode === 'native') {
          pushRoomState(roomStateRef.current);
        }
        break;
      case 'action': {
        if (payload.kind === 'ac' && payload.ac) {
          setLastActionText(payload.summary || 'Đã cập nhật điều hòa');
        } else if (payload.kind === 'devices' && payload.devices) {
          const isOn = payload.state === 'on';
          setLastActionText(`Đã ${isOn ? 'bật' : 'tắt'} ${payload.label || 'tất cả đèn'}`);
        } else {
          const isOn = payload.state === 'on';
          const verb = payload.device === 'curtains' ? (isOn ? 'mở' : 'đóng') : (isOn ? 'bật' : 'tắt');
          setLastActionText(`Đã ${verb} ${payload.label || payload.device}`);
        }
        if (onAction) {
          onAction(payload);
        }
        break;
      }
      case 'interrupted':
        setAssistantState('listening');
        break;
      case 'session_ended':
        setStatusText('Đang kết thúc phiên...');
        break;
      case 'session_stopped':
        setMounted(false);
        setAssistantState('idle');
        if (payload.reason === 'ended') {
          setStatusText('Phiên trò chuyện đã kết thúc');
        } else {
          setStatusText('');
        }
        break;
      case 'error':
        setErrorText(payload.message || 'Đã xảy ra lỗi khi kết nối Gemini Live.');
        setAssistantState('error');
        break;
      default:
        break;
    }
  }

  const meta = STATE_META[assistantState] || STATE_META.idle;
  const showTranscript = Boolean(userTranscript || assistantTranscript || isSessionActive);

  return (
    <View style={[styles.assistantCard, isSessionActive && styles.assistantCardActive]}>
      <View style={styles.assistantCardHeader}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isSessionActive ? 'Dừng Gemini Live' : 'Bắt đầu Gemini Live'}
          onPress={handleOrbPress}
          style={({ pressed }) => [styles.assistantOrbWrap, pressed && styles.assistantOrbPressed]}
        >
          <Animated.View
            style={[
              styles.assistantOrbHalo,
              {
                backgroundColor: meta.ringColor,
                transform: [{ scale: pulseAnim }],
              },
            ]}
          />
          <View style={[styles.assistantOrbCore, { backgroundColor: meta.orbBg }]}>
            <Ionicons name={meta.icon} size={23} color={COLORS.white} />
          </View>
        </Pressable>

        <View style={styles.assistantCardCopy}>
          <View style={styles.assistantStatusRow}>
            <View style={[styles.assistantStatusDot, { backgroundColor: meta.dotColor }]} />
            <Text style={styles.assistantEyebrow}>GEMINI LIVE · {meta.label.toUpperCase()}</Text>
          </View>
          <Text style={styles.assistantCardTitle}>Trợ lý giọng nói</Text>
          <Text style={styles.assistantCardHint} numberOfLines={2}>
            {statusText || meta.hint}
          </Text>
        </View>

        {mounted ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tắt trợ lý giọng nói"
            onPress={stopAssistant}
            style={({ pressed }) => [styles.assistantStopButton, pressed && styles.assistantOrbPressed]}
          >
            <Ionicons name="stop" size={16} color={COLORS.error} />
          </Pressable>
        ) : null}
      </View>

      {errorText ? (
        <View style={styles.assistantErrorBanner}>
          <Ionicons name="alert-circle-outline" size={15} color={COLORS.error} />
          <Text style={styles.assistantErrorText}>{errorText}</Text>
        </View>
      ) : null}

      {lastActionText ? (
        <View style={styles.assistantActionPill}>
          <Ionicons name="checkmark-circle-outline" size={14} color="#34856C" />
          <Text style={styles.assistantActionPillText}>{lastActionText}</Text>
        </View>
      ) : null}

      {showTranscript && bridgeMode === 'native' ? (
        <View style={styles.assistantTranscriptBox}>
          <View style={styles.assistantTranscriptRow}>
            <Text style={styles.assistantTranscriptLabel}>Bạn nói</Text>
            <Text style={styles.assistantTranscriptValue}>
              {userTranscript || (isSessionActive ? 'Đang chờ bạn nói...' : '—')}
            </Text>
          </View>
          <View style={[styles.assistantTranscriptRow, styles.assistantTranscriptRowAssistant]}>
            <Text style={[styles.assistantTranscriptLabel, styles.assistantTranscriptLabelAssistant]}>Trợ lý</Text>
            <Text style={styles.assistantTranscriptValue}>
              {assistantTranscript || (isSessionActive ? 'Sẵn sàng hỗ trợ bạn' : '—')}
            </Text>
          </View>
          {isSessionActive ? (
            <View style={styles.assistantControlsRow}>
              <Pressable
                accessibilityRole="button"
                onPress={handleInterrupt}
                style={({ pressed }) => [styles.assistantSecondaryAction, pressed && styles.assistantOrbPressed]}
              >
                <Ionicons name="hand-left-outline" size={14} color={COLORS.secondary} />
                <Text style={styles.assistantSecondaryActionText}>Ngắt lời</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={stopAssistant}
                style={({ pressed }) => [styles.assistantSecondaryAction, pressed && styles.assistantOrbPressed]}
              >
                <Ionicons name="stop-circle-outline" size={14} color={COLORS.error} />
                <Text style={[styles.assistantSecondaryActionText, styles.assistantStopText]}>Kết thúc</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}

      {!mounted ? (
        <Text style={styles.assistantExamples}>
          Thử nói: &ldquo;Bật đèn đầu giường trái&rdquo;, &ldquo;Mở rèm cửa&rdquo;, &ldquo;Chỉnh điều hòa 24 độ quạt nhẹ&rdquo;, &ldquo;Tắt hết đèn&rdquo;
        </Text>
      ) : null}

      {mounted ? (
        <View
          style={bridgeMode === 'fallback' ? styles.assistantFallbackWrap : styles.assistantHiddenWebView}
          pointerEvents={bridgeMode === 'fallback' ? 'auto' : 'none'}
        >
          <WebView
            ref={webViewRef}
            source={{ uri: assistantUrl }}
            style={bridgeMode === 'fallback' ? styles.assistantFallbackWebView : styles.assistantHiddenWebView}
            javaScriptEnabled
            domStorageEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            mediaCapturePermissionGrantType="grant"
            injectedJavaScript={BRIDGE_CHECK_JS}
            onMessage={handleMessage}
            onError={() => {
              setErrorText('Không tải được Gemini Live. Vui lòng kiểm tra kết nối và thử lại.');
              setAssistantState('error');
            }}
            onHttpError={(event) => {
              setErrorText(`Lỗi kết nối máy chủ trợ lý (${event.nativeEvent.statusCode}).`);
              setAssistantState('error');
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
