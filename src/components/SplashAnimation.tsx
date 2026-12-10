import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';
import { alpha } from '../theme/tokens';

// The logo mark, exported from Figma at 93 × 151. The star is its own path so it
// can pop on its own; TREE is the P-shaped trunk with both leaves; HOLES are the
// dark cut-outs (leaf veins, inside of the P) drawn on top in the badge colour.
const VB_W = 93;
const VB_H = 151;
const STAR =
  'M49.07 2.966C49.436 4.273 50.169 6.05 50.744 6.938C51.738 8.611 54.981 10.492 57.648 11.067C59.583 11.485 59.06 12.06 56.131 12.896C52.627 13.89 50.012 16.607 48.913 20.37C47.972 23.611 47.344 23.82 46.769 21.102C45.775 16.66 43.212 13.942 38.976 12.792C37.616 12.426 36.57 12.008 36.57 11.851C36.57 11.642 37.877 11.119 39.446 10.597C42.898 9.551 45.566 6.729 46.507 3.071C47.606 -1.006 47.972 -1.006 49.07 2.966Z';
const TREE =
  'M84.166 15.457C84.95 16.973 84.793 21.729 83.852 24.865C81.394 33.227 74.699 38.611 64.395 40.492C61.728 40.963 59.583 41.485 59.583 41.642C59.583 41.799 61.675 42.426 64.186 43.001C69.939 44.412 74.49 46.607 78.988 50.266C85.421 55.44 90.128 63.07 91.802 70.91C92.9 76.084 92.534 84.551 91.018 88.837C86.624 101.224 76.739 109.9 63.088 113.297C59.897 114.081 56.236 114.447 49.018 114.656L39.237 114.969L39.08 132.164C38.923 148.523 38.871 149.412 37.93 150.143C37.093 150.718 33.693 150.875 19.467 150.875C2.729 150.875 1.997 150.823 1.003 149.83C-0.2 148.628 -0.252 147.06 0.48 137.809C1.788 121.136 6.861 110.318 17.217 102.373C19.728 100.387 25.325 97.617 29.509 96.259C33.222 95.004 35.053 94.743 46.246 94.168C56.497 93.645 59.322 93.332 61.518 92.443C65.284 90.98 68.004 88.732 69.835 85.44C71.195 82.931 71.351 82.199 71.351 77.966C71.299 73.942 71.09 72.896 69.939 70.597C67.376 65.736 62.46 62.391 56.811 61.712L54.091 61.398L52.836 63.645C51.215 66.625 47.24 71.59 44.154 74.569C40.963 77.652 39.394 80.84 38.923 85.074L38.557 88.576L36.622 88.889C32.909 89.516 31.862 89.307 31.862 88.001C31.915 85.022 33.065 79.325 34.059 77.234C34.635 75.98 37.25 72.739 39.865 69.969C42.428 67.199 45.461 63.593 46.56 61.868C49.698 57.008 51.633 50.266 52.522 40.858C52.941 36.468 54.457 31.503 56.55 27.321C60.472 19.534 69.469 14.621 80.086 14.517C83.067 14.464 83.695 14.621 84.166 15.457ZM24.331 16.764C31.078 18.541 36.308 23.14 39.708 30.248C42.532 36.206 43.631 40.492 43.578 45.823C43.526 53.349 41.277 57.896 33.275 66.834C25.586 75.405 23.86 78.75 22.866 87.164L22.239 92.339L17.845 94.691C15.439 95.997 13.242 97.042 13.033 97.042C12.824 97.042 12.196 95.318 11.673 93.227C10.889 90.353 10.68 87.53 10.68 81.102C10.68 73.262 10.784 72.426 12.196 68.088C15.439 58.262 23.808 49.325 33.745 45.144C35.419 44.412 36.831 43.576 36.779 43.262C36.727 42.949 36.674 42.374 36.674 41.956C36.622 41.485 35.524 41.172 33.588 40.963C29.038 40.544 25.429 39.238 21.872 36.781C16.642 33.227 13.295 27.269 12.667 20.318C12.406 17.391 12.458 16.816 13.347 16.189C14.498 15.301 19.885 15.562 24.331 16.764Z';
const HOLES = [
  'M75.536 21.102C71.509 21.991 67.743 23.663 65.703 25.44C63.454 27.426 59.636 34.011 60.316 34.743C60.891 35.318 66.435 33.907 69.783 32.287C73.235 30.667 75.013 28.785 76.791 24.917C78.517 21.102 78.308 20.475 75.536 21.102Z',
  'M57.543 51.572C56.759 55.231 56.707 55.074 59.113 55.492C60.263 55.701 63.088 56.799 65.337 57.896C75.222 62.861 79.877 72.008 77.68 82.304C75.85 90.98 70.567 96.311 60.682 99.499C59.06 100.021 54.405 100.387 46.507 100.701C37.982 101.014 33.955 101.38 31.863 102.007C21.716 105.143 13.243 113.192 9.843 123.018C8.692 126.363 7.541 133.209 7.018 139.69L6.705 143.924L8.378 144.29C9.267 144.446 11.412 144.603 13.033 144.603H16.067L16.433 139.481C17.479 123.75 19.885 118.053 27.574 112.879C32.961 109.272 36.151 108.541 48.861 108.018C60.943 107.548 63.715 107.025 69.782 104.046C76.739 100.649 81.969 94.743 84.375 87.53C86.049 82.67 86.258 74.934 84.898 70.335C81.446 58.68 70.149 49.063 59.74 48.959C58.171 48.959 58.067 49.116 57.543 51.572Z',
  'M19.832 23.088C19.832 24.551 21.977 28.524 23.703 30.196C24.592 31.084 26.422 32.391 27.782 33.071C30.188 34.325 34.477 35.318 34.477 34.638C34.477 34.429 33.902 32.966 33.117 31.45C31.339 27.583 27.887 24.656 23.598 23.349C19.571 22.095 19.832 22.095 19.832 23.088Z',
  'M32.385 53.245C28.463 55.44 21.977 62.13 20.251 65.684C18.42 69.342 17.374 73.523 17.008 78.332L16.694 82.147L17.688 79.22C19.676 73.105 21.663 70.178 30.45 60.091C33.536 56.642 36.047 52.879 36.047 51.834C36.047 51.311 35.21 51.624 32.385 53.245Z',
  'M30.136 118.523C25.22 122.547 23.546 127.095 23.128 137.391L22.814 144.603H27.626H32.386V130.753C32.386 123.122 32.333 116.903 32.229 116.903C32.176 116.903 31.235 117.635 30.136 118.523Z',
];

// Where the leaves meet the trunk, in logo units. Above SPLIT are the leaves.
const SPLIT = 43;
const LEFT_PIVOT = { x: 39, y: 43 };
const RIGHT_PIVOT = { x: 57, y: 42 };
const STAR_CENTER = { x: 48, y: 11.5 };

const BADGE = 200; // the round patch, in points
const BORDER = 3;
// The mark is lopsided (heavy trunk bottom-left, light star on top), so centring
// its bounding box looks off and lets the trunk cross the stitching. Instead its
// visual centre of weight, in logo units, goes on the badge's centre, and it is
// sized so no part reaches past 76pt from there (the stitch ring is at ~88pt).
const ANCHOR = { x: 42, y: 77 };
const REACH = 83.5; // furthest ink from ANCHOR, in logo units (measured)
const SCALE = 76 / REACH;
const W = VB_W * SCALE;
const H = VB_H * SCALE;
const INNER = BADGE / 2 - BORDER; // badge centre, measured inside the border
const LOGO_X = INNER - ANCHOR.x * SCALE;
const LOGO_Y = INNER - ANCHOR.y * SCALE;

/** One full-size copy of the mark, clipped to a rectangle (in logo units). */
function Layer({ id, clip, star, ink, hole }: { id: string; clip?: { x: number; y: number; w: number; h: number }; star?: boolean; ink: string; hole: string }) {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${VB_W} ${VB_H}`}>
      {clip ? (
        <Defs>
          <ClipPath id={id}>
            <Rect x={clip.x} y={clip.y} width={clip.w} height={clip.h} />
          </ClipPath>
        </Defs>
      ) : null}
      <G clipPath={clip ? `url(#${id})` : undefined}>
        {star ? (
          <Path d={STAR} fill={ink} />
        ) : (
          <>
            <Path d={TREE} fill={ink} />
            {HOLES.map((d) => (
              <Path key={d.slice(0, 12)} d={d} fill={hole} />
            ))}
          </>
        )}
      </G>
    </Svg>
  );
}

/**
 * Rotate/scale a full-size layer around a point given in logo units: translate,
 * transform, translate back. Works the same on iOS, Android and web.
 */
function around(p: { x: number; y: number }, inner: object[]) {
  const dx = p.x * SCALE - W / 2;
  const dy = p.y * SCALE - H / 2;
  return [{ translateX: dx }, { translateY: dy }, ...inner, { translateX: -dx }, { translateY: -dy }];
}

/**
 * Launch animation in the current theme's colours: a stitched patch appears, the
 * trunk grows up from the ground like a tree, the two leaves unfold from where they
 * join it, then the star pops with a ripple. Fades out once played. Tap to skip.
 * Skipped entirely under Reduce Motion.
 */
export function SplashAnimation({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const native = Platform.OS !== 'web';
  // grow animates a height, so it runs on the JS driver; everything else is native.
  const [badge] = useState(() => new Animated.Value(0));
  const [grow] = useState(() => new Animated.Value(0));
  const [leaves] = useState(() => new Animated.Value(0));
  const [star] = useState(() => new Animated.Value(0));
  const [ripple] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          onDone();
          return;
        }
        Animated.parallel([
          Animated.spring(badge, { toValue: 1, friction: 7, tension: 70, useNativeDriver: native }),
          Animated.timing(grow, { toValue: 1, delay: 250, duration: 900, easing: Easing.bezier(0.45, 0, 0.2, 1), useNativeDriver: false }),
          Animated.timing(leaves, { toValue: 1, delay: 1000, duration: 620, easing: Easing.out(Easing.back(1.7)), useNativeDriver: native }),
          Animated.spring(star, { toValue: 1, delay: 1500, friction: 4, tension: 150, useNativeDriver: native }),
          Animated.timing(ripple, { toValue: 1, delay: 1520, duration: 620, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
        ]).start(({ finished }) => {
          if (finished && !cancelled) setTimeout(() => !cancelled && setPlayed(true), 320);
        });
      });
    return () => {
      cancelled = true;
    };
  }, [badge, grow, leaves, star, ripple, native, onDone]);

  useEffect(() => {
    if (!played) return;
    Animated.timing(fade, { toValue: 0, duration: 360, easing: Easing.in(Easing.quad), useNativeDriver: native }).start(() => onDone());
  }, [played, fade, native, onDone]);

  const skip = () => {
    for (const v of [badge, grow, leaves, star, ripple]) {
      v.stopAnimation();
      v.setValue(1);
    }
    setPlayed(true);
  };

  const ink = colors.primary;
  const leafScale = leaves.interpolate({ inputRange: [0, 1], outputRange: [0.05, 1] });
  const leafOpacity = leaves.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
  const leftRotate = leaves.interpolate({ inputRange: [0, 1], outputRange: ['40deg', '0deg'] });
  const rightRotate = leaves.interpolate({ inputRange: [0, 1], outputRange: ['-40deg', '0deg'] });
  const starRotate = star.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] });
  // The trunk is revealed by a box anchored to the bottom that grows upwards.
  const trunkHeight = grow.interpolate({ inputRange: [0, 1], outputRange: [0, H - SPLIT * SCALE + 2] });
  const rippleSize = 64;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.bg, opacity: fade }]}>
      <Pressable onPress={skip} accessibilityRole="image" accessibilityLabel="Pathways" style={styles.center}>
        <Animated.View
          style={[
            styles.badge,
            {
              backgroundColor: colors.surface,
              borderColor: alpha(ink, 0.55),
              opacity: badge.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
              transform: [{ scale: badge.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            },
          ]}
        >
          <View style={[styles.stitch, { borderColor: alpha(ink, 0.35) }]} />
          <View style={styles.logo}>
            <Animated.View style={[styles.trunk, { height: trunkHeight }]}>
              <View style={styles.trunkInner}>
                <Layer id="clipTrunk" clip={{ x: 0, y: SPLIT - 0.5, w: VB_W, h: VB_H }} ink={ink} hole={colors.surface} />
              </View>
            </Animated.View>
            <Animated.View style={[styles.layer, { opacity: leafOpacity, transform: around(LEFT_PIVOT, [{ rotate: leftRotate }, { scale: leafScale }]) }]}>
              <Layer id="clipLeafL" clip={{ x: 0, y: 0, w: 48, h: SPLIT }} ink={ink} hole={colors.surface} />
            </Animated.View>
            <Animated.View style={[styles.layer, { opacity: leafOpacity, transform: around(RIGHT_PIVOT, [{ rotate: rightRotate }, { scale: leafScale }]) }]}>
              <Layer id="clipLeafR" clip={{ x: 48, y: 0, w: VB_W - 48, h: SPLIT }} ink={ink} hole={colors.surface} />
            </Animated.View>
            {/* The pop: a ring of thread colour spreads from the star as it lands. */}
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: STAR_CENTER.x * SCALE - rippleSize / 2,
                top: STAR_CENTER.y * SCALE - rippleSize / 2,
                width: rippleSize,
                height: rippleSize,
                borderRadius: rippleSize / 2,
                borderWidth: 3,
                borderColor: '#FFC233',
                opacity: ripple.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }),
                transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.6] }) }],
              }}
            />
            <Animated.View style={[styles.layer, { opacity: star.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: around(STAR_CENTER, [{ scale: star }, { rotate: starRotate }]) }]}>
              <Layer id="star" star ink={ink} hole={colors.surface} />
            </Animated.View>
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, borderWidth: BORDER },
  stitch: { position: 'absolute', top: 7, left: 7, right: 7, bottom: 7, borderRadius: BADGE / 2, borderWidth: 2, borderStyle: 'dashed' },
  logo: { position: 'absolute', left: LOGO_X, top: LOGO_Y, width: W, height: H },
  layer: { position: 'absolute', left: 0, top: 0, width: W, height: H },
  trunk: { position: 'absolute', left: 0, bottom: 0, width: W, overflow: 'hidden' },
  trunkInner: { position: 'absolute', left: 0, bottom: 0, width: W, height: H },
});
