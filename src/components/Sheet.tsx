import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { MAX_WIDTH } from './ui';

const native = Platform.OS !== 'web';
const OPEN = Easing.bezier(0.2, 0.9, 0.25, 1);
const SHUT = Easing.bezier(0.4, 0, 0.9, 0.6);

/**
 * A bottom sheet over a dimmed backdrop. It slides up on open and back down on
 * close, whether that is the backdrop, the Android back button, a drag down on
 * the handle, or a button inside calling `close`. `onClose` runs once it is
 * fully off screen, so the parent can unmount it then.
 *
 * Children get `close`, so their own buttons can animate the sheet away.
 */
export function Sheet({
  visible,
  onClose,
  label,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Read by screen readers for the backdrop, e.g. "Close settings". */
  label: string;
  children: (close: (then?: () => void) => void) => ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [shown] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  const [sheetH, setSheetH] = useState(700);
  const closing = useRef(false);

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    drag.setValue(0);
    shown.setValue(0);
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) shown.setValue(1);
        else Animated.timing(shown, { toValue: 1, duration: 360, easing: OPEN, useNativeDriver: native }).start();
      });
  }, [visible, shown, drag]);

  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(shown, { toValue: 0, duration: 260, easing: SHUT, useNativeDriver: native }).start(() => {
      onClose();
      then?.();
    });
  };
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });
  // Stable handle for children; it only reaches the ref when pressed, never in render.
  const [requestClose] = useState(() => (then?: () => void) => closeRef.current(then));

  // Pull down on the handle to close. The handlers read refs only during a gesture.
  // eslint-disable-next-line react-hooks/refs
  const [pull] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) closeRef.current();
        else Animated.spring(drag, { toValue: 0, useNativeDriver: false, bounciness: 6 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: false }).start(),
    }),
  );

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={() => requestClose()}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', opacity: shown }}
        >
          <Pressable accessibilityLabel={label} onPress={() => requestClose()} style={{ flex: 1 }} />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setSheetH(e.nativeEvent.layout.height + 40)}
          style={{ transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [sheetH, 0] }) }] }}
        >
          <Animated.View
            accessibilityViewIsModal
            style={{
              width: '100%',
              maxWidth: MAX_WIDTH,
              alignSelf: 'center',
              backgroundColor: colors.surface,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: insets.bottom + 24,
              gap: 18,
              transform: [{ translateY: drag }],
            }}
          >
            <View
              {...pull.panHandlers}
              accessibilityLabel="Drag down to close"
              style={{ alignItems: 'center', paddingVertical: 10, marginVertical: -10 }}
            >
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border }} />
            </View>
            {children(requestClose)}
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
