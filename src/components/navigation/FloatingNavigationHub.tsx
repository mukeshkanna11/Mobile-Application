import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMoreMenuSections, type MenuEntry, type MenuSection } from '@/components/navigation/more-menu';
import { useAppTheme } from '@/hooks/use-app-theme';
import { getHrRole, type HrRole } from '@/services/hr';
import { getItem, setItem, StorageKeys } from '@/services/storage';

const BADGE_SIZE = 64;
const EDGE_GAP = 12;
const DEFAULT_POSITION = { x: 0.04, y: 0.72 };
const PANEL_ANIMATION_MS = 220;

type PositionRatio = { x: number; y: number };

function clamp(value: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(value, min), max);
}

function pathMatchesPattern(pathname: string, pattern: string) {
  const pathParts = pathname.split('/').filter(Boolean);
  const patternParts = pattern.split('/').filter(Boolean);

  if (patternParts[patternParts.length - 1] === '*') {
    const prefix = patternParts.slice(0, -1);
    if (pathParts.length < prefix.length) return false;
    return prefix.every((part, index) => part === pathParts[index]);
  }

  if (pathParts.length !== patternParts.length) return false;
  return patternParts.every((part, index) =>
    part.startsWith('[') && part.endsWith(']')
      ? pathParts[index].length > 0
      : part === pathParts[index]
  );
}

function getActiveEntryLabel(sections: MenuSection[], pathname: string) {
  let activeLabel: string | null = null;
  let specificity = -1;

  for (const section of sections) {
    for (const item of section.items) {
      for (const pattern of item.activeRoutes || [item.route]) {
        if (!pathMatchesPattern(pathname, pattern)) continue;
        const score = pattern
          .split('/')
          .filter(Boolean)
          .filter((part) => part !== '*' && !part.startsWith('[')).length;
        if (score > specificity) {
          specificity = score;
          activeLabel = item.label;
        }
      }
    }
  }

  return activeLabel;
}

export default function FloatingNavigationHub() {
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const theme = useAppTheme();
  const positionRatio = useRef<PositionRatio>(DEFAULT_POSITION);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [positionLoaded, setPositionLoaded] = useState(false);
  const [hrRole, setHrRole] = useState<HrRole>('none');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [query, setQuery] = useState('');
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const positionX = useSharedValue(0);
  const positionY = useSharedValue(0);
  const minX = useSharedValue(insets.left + EDGE_GAP);
  const maxX = useSharedValue(Math.max(minX.value, width - insets.right - BADGE_SIZE - EDGE_GAP));
  const minY = useSharedValue(insets.top + EDGE_GAP);
  const maxY = useSharedValue(Math.max(minY.value, height - insets.bottom - BADGE_SIZE - EDGE_GAP));
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const breathe = useSharedValue(0);
  const panelProgress = useSharedValue(0);

  useEffect(() => {
    let active = true;
    getItem(StorageKeys.token)
      .then((token) => {
        if (active) setAuthenticated(Boolean(token));
      })
      .catch((error) => {
        console.warn('Unable to verify navigation hub session:', error);
        if (active) setAuthenticated(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (pathname === '/') {
      setAuthenticated(false);
      setMenuOpen(false);
      setModalVisible(false);
      return;
    }

    if (authenticated !== false) return;
    let active = true;
    getItem(StorageKeys.token)
      .then((token) => {
        if (active) setAuthenticated(Boolean(token));
      })
      .catch((error) => {
        console.warn('Unable to verify navigation hub session:', error);
        if (active) setAuthenticated(false);
      });

    return () => {
      active = false;
    };
  }, [authenticated, pathname]);

  useEffect(() => {
    if (!authenticated) {
      setHrRole('none');
      return;
    }

    let active = true;
    getHrRole()
      .then((role) => {
        if (active) setHrRole(role);
      })
      .catch((error) => {
        console.warn('Unable to load HR navigation access:', error);
        if (active) setHrRole('none');
      });

    return () => {
      active = false;
    };
  }, [authenticated]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(enabled);
      })
      .catch((error) => console.warn('Unable to read reduced-motion preference:', error));

    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const restorePosition = async () => {
      try {
        const saved = await getItem(StorageKeys.navigationHubPosition);
        if (!active) return;
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (
            typeof parsed === 'object' &&
            parsed !== null &&
            'x' in parsed &&
            'y' in parsed &&
            typeof parsed.x === 'number' &&
            typeof parsed.y === 'number' &&
            Number.isFinite(parsed.x) &&
            Number.isFinite(parsed.y)
          ) {
            positionRatio.current = {
              x: Math.min(1, Math.max(0, parsed.x)),
              y: Math.min(1, Math.max(0, parsed.y)),
            };
          } else {
            console.warn('Saved navigation hub position was invalid; using the default.');
          }
        }
      } catch (error) {
        console.warn('Unable to restore navigation hub position:', error);
      } finally {
        if (active) setPositionLoaded(true);
      }
    };

    void restorePosition();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const nextMinX = insets.left + EDGE_GAP;
    const nextMaxX = Math.max(nextMinX, width - insets.right - BADGE_SIZE - EDGE_GAP);
    const nextMinY = insets.top + EDGE_GAP;
    const nextMaxY = Math.max(nextMinY, height - insets.bottom - BADGE_SIZE - EDGE_GAP);
    minX.value = nextMinX;
    maxX.value = nextMaxX;
    minY.value = nextMinY;
    maxY.value = nextMaxY;

    if (positionLoaded) {
      positionX.value = nextMinX + positionRatio.current.x * (nextMaxX - nextMinX);
      positionY.value = nextMinY + positionRatio.current.y * (nextMaxY - nextMinY);
    }
  }, [
    height,
    insets.bottom,
    insets.left,
    insets.right,
    insets.top,
    maxX,
    maxY,
    minX,
    minY,
    positionLoaded,
    positionX,
    positionY,
    width,
  ]);

  useEffect(() => {
    if (reduceMotion || authenticated !== true || keyboardVisible) {
      cancelAnimation(breathe);
      breathe.value = 0;
      return;
    }
    breathe.value = withRepeat(withTiming(1, { duration: 2400 }), -1, true);
    return () => cancelAnimation(breathe);
  }, [authenticated, breathe, keyboardVisible, reduceMotion]);

  useEffect(() => {
    panelProgress.value = withTiming(menuOpen ? 1 : 0, {
      duration: reduceMotion ? 0 : PANEL_ANIMATION_MS,
    });
  }, [menuOpen, panelProgress, reduceMotion]);

  useEffect(() => {
    if (menuOpen && pathname === '/') {
      setMenuOpen(false);
      setModalVisible(false);
    }
  }, [menuOpen, pathname]);

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  const sections = useMemo(() => getMoreMenuSections(hrRole), [hrRole]);
  const activeEntryLabel = useMemo(
    () => getActiveEntryLabel(sections, pathname),
    [pathname, sections]
  );
  const filteredSections = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return sections;
    return sections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) =>
          `${item.label} ${item.description}`.toLocaleLowerCase().includes(normalized)
        ),
      }))
      .filter((section) => section.items.length > 0);
  }, [query, sections]);

  const savePosition = useCallback((x: number, y: number) => {
    positionRatio.current = { x, y };
    void setItem(StorageKeys.navigationHubPosition, JSON.stringify({ x, y })).catch((error) => {
      console.warn('Unable to save navigation hub position:', error);
    });
  }, []);

  const openMenu = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setQuery('');
    setModalVisible(true);
    setMenuOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (reduceMotion) {
      setModalVisible(false);
    } else {
      closeTimer.current = setTimeout(() => setModalVisible(false), PANEL_ANIMATION_MS);
    }
  }, [reduceMotion]);

  const selectDestination = useCallback((item: MenuEntry) => {
    closeMenu();
    item.onPress();
  }, [closeMenu]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(8)
        .onBegin(() => {
          dragStartX.value = positionX.value;
          dragStartY.value = positionY.value;
        })
        .onUpdate((event) => {
          positionX.value = clamp(dragStartX.value + event.translationX, minX.value, maxX.value);
          positionY.value = clamp(dragStartY.value + event.translationY, minY.value, maxY.value);
        })
        .onEnd((event) => {
          const targetX = clamp(positionX.value + event.velocityX * 0.025, minX.value, maxX.value);
          const targetY = clamp(positionY.value + event.velocityY * 0.025, minY.value, maxY.value);
          positionX.value = withSpring(targetX, { damping: 24, stiffness: 220 });
          positionY.value = withSpring(targetY, { damping: 24, stiffness: 220 });
          const xRange = Math.max(1, maxX.value - minX.value);
          const yRange = Math.max(1, maxY.value - minY.value);
          runOnJS(savePosition)(
            (targetX - minX.value) / xRange,
            (targetY - minY.value) / yRange
          );
        }),
    [
      dragStartX,
      dragStartY,
      maxX,
      maxY,
      minX,
      minY,
      positionX,
      positionY,
      savePosition,
    ]
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .maxDistance(7)
        .onEnd((_event, succeeded) => {
          if (succeeded) runOnJS(openMenu)();
        }),
    [openMenu]
  );
  const gesture = useMemo(
    () => Gesture.Race(panGesture, tapGesture),
    [panGesture, tapGesture]
  );

  const badgePositionStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: positionX.value }, { translateY: positionY.value }],
  }));
  const breatheStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0.12 : 0.1 + breathe.value * 0.16,
    transform: [{ scale: reduceMotion ? 1 : 1 + breathe.value * 0.08 }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 1 : panelProgress.value,
  }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 1 : panelProgress.value,
    transform: [
      { translateY: reduceMotion ? 0 : (1 - panelProgress.value) * 18 },
      { scale: reduceMotion ? 1 : 0.985 + panelProgress.value * 0.015 },
    ],
  }));

  if (
    authenticated !== true ||
    !positionLoaded ||
    pathname === '/' ||
    keyboardVisible
  ) {
    return null;
  }

  return (
    <>
      <GestureDetector gesture={gesture}>
        <Animated.View
          accessible
          accessibilityRole="button"
          accessibilityLabel="Open navigation hub"
          accessibilityHint="Drag to reposition or tap to browse app sections"
          style={[styles.badgePosition, badgePositionStyle]}
        >
          <Animated.View pointerEvents="none" style={[styles.pulseRing, breatheStyle]} />
          <LinearGradient
            colors={['#071426', '#0b4961', '#087e8b']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.badge}
          >
            <View pointerEvents="none" style={styles.badgeHighlight} />
            <Feather name="grid" size={23} color="#e0fbff" />
            <View style={styles.badgeIndicator} />
            <View style={styles.badgeLabel}>
              <Text style={styles.badgeLabelText}>HUB</Text>
            </View>
          </LinearGradient>
        </Animated.View>
      </GestureDetector>

      <Modal
        visible={modalVisible}
        transparent
        animationType="none"
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={closeMenu}
      >
        <View style={styles.modalRoot}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, backdropStyle]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={closeMenu}
              accessibilityRole="button"
              accessibilityLabel="Close navigation hub"
            />
          </Animated.View>
          <SafeAreaView style={styles.safePanelArea} edges={['top', 'bottom', 'left', 'right']}>
            <Animated.View style={[styles.panel, { maxHeight: height - insets.top - insets.bottom - 28 }, panelStyle]}>
              <LinearGradient
                colors={['#071426', '#0b2941', '#0a5262']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.panelHeader}
              >
                <View style={styles.panelHeaderIcon}>
                  <Feather name="command" size={19} color="#b9f4ff" />
                </View>
                <View style={styles.panelHeading}>
                  <Text style={styles.eyebrow}>READYTECH · MOBILE</Text>
                  <Text style={styles.panelTitle}>Navigation Hub</Text>
                  <Text style={styles.panelSubtitle}>Every workspace, one touch away</Text>
                </View>
                <Pressable
                  onPress={closeMenu}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Close navigation hub"
                  style={styles.closeButton}
                >
                  <Feather name="x" size={19} color="#e2f7ff" />
                </Pressable>
              </LinearGradient>

              <View style={styles.searchBox}>
                <Feather name="search" size={16} color="#94a3b8" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search CRM, ERP, HR…"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="search"
                  style={styles.searchInput}
                  accessibilityLabel="Search navigation sections"
                />
                {query.length > 0 ? (
                  <Pressable
                    onPress={() => setQuery('')}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Clear navigation search"
                  >
                    <Feather name="x-circle" size={16} color="#94a3b8" />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                style={styles.sectionScroll}
                contentContainerStyle={styles.sectionContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {filteredSections.length === 0 ? (
                  <View style={styles.emptySearch}>
                    <Feather name="search" size={24} color="#64748b" />
                    <Text style={styles.emptySearchText}>No sections match “{query}”</Text>
                  </View>
                ) : (
                  filteredSections.map((section) => (
                    <View key={section.title} style={styles.section}>
                      <View style={styles.sectionHeading}>
                        <Feather name={section.icon} size={13} color="#67e8f9" />
                        <Text style={styles.sectionTitle}>{section.title}</Text>
                        <View style={styles.sectionRule} />
                      </View>
                      <View style={styles.itemGrid}>
                        {section.items.map((item) => {
                          const active = activeEntryLabel === item.label;
                          return (
                            <Pressable
                              key={item.label}
                              onPress={() => selectDestination(item)}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              accessibilityLabel={`${item.label}${active ? ', current section' : ''}`}
                              style={({ pressed }) => [
                                styles.menuItem,
                                active && styles.menuItemActive,
                                pressed && styles.menuItemPressed,
                              ]}
                            >
                              <View style={[styles.itemIcon, { backgroundColor: `${theme.icon(item.color)}18` }]}>
                                <Feather name={item.icon} size={18} color={theme.icon(item.color)} />
                              </View>
                              <View style={styles.itemTextBlock}>
                                <Text numberOfLines={1} style={[styles.itemLabel, active && styles.itemLabelActive]}>
                                  {item.label}
                                </Text>
                                <Text numberOfLines={1} style={styles.itemDescription}>
                                  {item.description}
                                </Text>
                              </View>
                              {active ? (
                                <View style={styles.activeIndicator}>
                                  <Feather name="check" size={12} color="#67e8f9" />
                                </View>
                              ) : (
                                <Feather name="chevron-right" size={17} color="#64748b" />
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))
                )}
              </ScrollView>

              <Pressable
                onPress={() => {
                  closeMenu();
                  router.push('/more');
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.fullMenuButton, pressed && styles.menuItemPressed]}
              >
                <Feather name="list" size={15} color="#a5f3fc" />
                <Text style={styles.fullMenuText}>Open full menu & account actions</Text>
                <Feather name="arrow-up-right" size={15} color="#a5f3fc" />
              </Pressable>
            </Animated.View>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  badgePosition: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    zIndex: 90,
    elevation: 18,
  },
  pulseRing: {
    position: 'absolute',
    left: -6,
    top: -6,
    width: BADGE_SIZE + 12,
    height: BADGE_SIZE + 12,
    borderRadius: (BADGE_SIZE + 12) / 2,
    borderWidth: 1,
    borderColor: '#67e8f9',
    backgroundColor: 'rgba(34, 211, 238, 0.1)',
  },
  badge: {
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: 'rgba(165, 243, 252, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0891b2',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 14,
    elevation: 14,
  },
  badgeHighlight: {
    ...StyleSheet.absoluteFill,
    borderRadius: 23,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.28)',
  },
  badgeIndicator: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#071426',
    backgroundColor: '#6ee7b7',
  },
  badgeLabel: {
    position: 'absolute',
    bottom: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 5,
    backgroundColor: 'rgba(2, 15, 30, 0.52)',
  },
  badgeLabelText: {
    color: '#cffafe',
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrim: {
    backgroundColor: 'rgba(2, 8, 23, 0.68)',
  },
  safePanelArea: {
    width: '100%',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  panel: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.34)',
    backgroundColor: '#f8fafc',
    shadowColor: '#020617',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.35,
    shadowRadius: 32,
    elevation: 24,
  },
  panelHeader: {
    minHeight: 105,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 17,
  },
  panelHeaderIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(165, 243, 252, 0.26)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelHeading: {
    flex: 1,
    marginLeft: 12,
  },
  eyebrow: {
    color: '#a5f3fc',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  panelTitle: {
    marginTop: 2,
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  panelSubtitle: {
    marginTop: 2,
    color: '#cbd5e1',
    fontSize: 11,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 14,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  searchInput: {
    flex: 1,
    height: '100%',
    marginLeft: 9,
    color: '#0f172a',
    fontSize: 13,
  },
  sectionScroll: {
    flexShrink: 1,
    marginTop: 14,
  },
  sectionContent: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  section: {
    marginBottom: 15,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 7,
    paddingHorizontal: 3,
  },
  sectionTitle: {
    marginLeft: 7,
    color: '#64748b',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionRule: {
    flex: 1,
    height: 1,
    marginLeft: 10,
    backgroundColor: '#e2e8f0',
  },
  itemGrid: {
    overflow: 'hidden',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
  },
  menuItem: {
    minHeight: 59,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e2e8f0',
  },
  menuItemActive: {
    backgroundColor: '#ecfeff',
    borderLeftWidth: 3,
    borderLeftColor: '#06b6d4',
    paddingLeft: 8,
  },
  menuItemPressed: {
    opacity: 0.78,
    backgroundColor: '#f1f5f9',
  },
  itemIcon: {
    width: 37,
    height: 37,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTextBlock: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
  },
  itemLabel: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '700',
  },
  itemLabelActive: {
    color: '#0e7490',
  },
  itemDescription: {
    marginTop: 2,
    color: '#64748b',
    fontSize: 10,
  },
  activeIndicator: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#cffafe',
  },
  emptySearch: {
    minHeight: 110,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptySearchText: {
    color: '#64748b',
    fontSize: 12,
  },
  fullMenuButton: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginHorizontal: 16,
    marginTop: 5,
    marginBottom: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(103, 232, 249, 0.24)',
    backgroundColor: '#0b1c2e',
  },
  fullMenuText: {
    color: '#e0f2fe',
    fontSize: 11,
    fontWeight: '700',
  },
});
