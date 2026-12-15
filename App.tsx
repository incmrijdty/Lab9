import { useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import React from 'react';

type DialogVariant = 'info' | 'warning' | 'error' | 'success';
type GameDialog = {
  title: string;
  message: string;
  variant: DialogVariant;
};

const LOCK_CODES = [
  [0, 1, 4, 7],
  [2, 1, 4, 3],
  [6, 3, 4, 1],
  [8, 7, 4, 1],
  [0, 3, 4, 5],
  [2, 5, 4, 3],
  [6, 7, 4, 1],
  [8, 5, 4, 3],
  [0, 4, 8, 7],
  [2, 4, 6, 3],
];
const POINTS = [
  { x: 20, y: 20 },
  { x: 50, y: 20 },
  { x: 80, y: 20 },
  { x: 20, y: 50 },
  { x: 50, y: 50 },
  { x: 80, y: 50 },
  { x: 20, y: 80 },
  { x: 50, y: 80 },
  { x: 80, y: 80 },
];

export default function Index() {
  const [codeIndex, setCodeIndex] = useState(() => Math.floor(Math.random() * LOCK_CODES.length));
  const [sequence, setSequence] = useState<number[]>([]);
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [unlocked, setUnlocked] = useState(false);
  const [dialog, setDialog] = useState<GameDialog | null>(null);
  const sequenceRef = useRef<number[]>([]);
  const failedGestureRef = useRef(false);
  const code = LOCK_CODES[codeIndex];

  const showDialog = (title: string, message: string, variant: DialogVariant = 'info') => {
    setDialog({ title, message, variant });
  };

  const resetSequence = () => {
    sequenceRef.current = [];
    setSequence([]);
  };

  const startNewGame = () => {
    const offset = Math.floor(Math.random() * (LOCK_CODES.length - 1)) + 1;
    setCodeIndex((currentIndex) => (currentIndex + offset) % LOCK_CODES.length);
    failedGestureRef.current = false;
    resetSequence();
    setUnlocked(false);
  };

  const failAttempt = () => {
    failedGestureRef.current = true;
    resetSequence();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    showDialog('Mechanizm zablokowany', 'To nie ten wzór. Spróbuj ponownie od początku.', 'error');
  };

  const addPointAt = (x: number, y: number) => {
    if (failedGestureRef.current || unlocked || !boardSize.width || !boardSize.height) return;

    const pointIndex = POINTS.findIndex((point) => {
      const dx = (x - (point.x / 100) * boardSize.width) / boardSize.width / 0.095;
      const dy = (y - (point.y / 100) * boardSize.height) / boardSize.height / 0.19;
      return dx * dx + dy * dy <= 1;
    });

    if (pointIndex < 0 || sequenceRef.current[sequenceRef.current.length - 1] === pointIndex) return;

    if (sequenceRef.current.length >= code.length) return;

    const expectedPoint = code[sequenceRef.current.length];
    if (pointIndex !== expectedPoint) {
      failAttempt();
      return;
    }

    const nextSequence = [...sequenceRef.current, pointIndex];
    sequenceRef.current = nextSequence;
    setSequence(nextSequence);
    Haptics.selectionAsync();
  };

  const traceGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((event) => addPointAt(event.x, event.y))
    .onUpdate((event) => addPointAt(event.x, event.y))
    .onEnd(() => {
      if (failedGestureRef.current) {
        failedGestureRef.current = false;
      } else if (sequenceRef.current.length > 0 && sequenceRef.current.length < code.length) {
        resetSequence();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        showDialog(
          'Niepełny wzór',
          'Przesuń palcem po całej sekwencji bez odrywania go od ekranu.',
          'warning',
        );
      }
    });

  const turnKeyGesture = Gesture.LongPress()
    .runOnJS(true)
    .minDuration(700)
    .onStart(() => {
      if (unlocked) return;
      if (sequenceRef.current.length !== code.length) {
        resetSequence();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        showDialog(
          'Zamek nie ustąpił',
          'Najpierw narysuj cały wzór, a potem przytrzymaj pieczęć.',
          'warning',
        );
        return;
      }

      setUnlocked(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showDialog('Zamek otwarty!', 'Mechanizm zadziałał. Możesz przejść dalej w grze.', 'success');
    });

  const lineStyles = sequence.slice(1).map((pointIndex, index) => {
    const from = POINTS[sequence[index]];
    const to = POINTS[pointIndex];
    const x1 = (from.x / 100) * boardSize.width;
    const y1 = (from.y / 100) * boardSize.height;
    const x2 = (to.x / 100) * boardSize.width;
    const y2 = (to.y / 100) * boardSize.height;
    const width = Math.hypot(x2 - x1, y2 - y1);

    return {
      left: (x1 + x2) / 2 - width / 2,
      top: (y1 + y2) / 2 - 2,
      width,
      transform: [{ rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` }],
    };
  });

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider style={styles.safeArea}>
        <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={styles.safeArea}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
          <Pressable
            accessibilityRole="button"
            style={styles.backButton}
            onPress={() => showDialog('Poprzedni paragraf', 'To początek tej sceny.')}
          >
            <Text style={styles.backLabel}>‹  Wróć</Text>
          </Pressable>

          <Text style={styles.title}>Zamknięte drzwi</Text>
          <Text style={styles.intro}>
            Ciężkie drzwi skrywają komnatę. Otwórz zamek, kreśląc właściwy wzór.
          </Text>

          <Image
            source={require('./door.png')}
            style={styles.door}
            resizeMode="contain"
            accessibilityLabel="Zamknięte, drewniane drzwi do komnaty"
          />

          <View style={styles.lockCard}>
            <Text style={styles.sectionTitle}>Wzór zamka</Text>
            <Text style={styles.instruction}>
              Przesuń palcem: {code.map((point) => point + 1).join(' → ')}
            </Text>

            <GestureDetector gesture={traceGesture}>
              <View
                style={styles.board}
                onLayout={(event) => {
                  const { width, height } = event.nativeEvent.layout;
                  setBoardSize({ width, height });
                }}
                accessibilityLabel="Pole do narysowania wzoru zamka"
              >
                {lineStyles.map((line, index) => (
                  <View key={`line-${index}`} pointerEvents="none" style={[styles.line, line]} />
                ))}
                {POINTS.map((point, index) => {
                  const activeIndex = sequence.indexOf(index);
                  return (
                    <View
                      key={index}
                      pointerEvents="none"
                      style={[
                        styles.point,
                        { left: `${point.x}%`, top: `${point.y}%` },
                        activeIndex >= 0 && styles.activePoint,
                      ]}
                    >
                      {activeIndex >= 0 ? (
                        <Text style={styles.pointNumber}>{activeIndex + 1}</Text>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </GestureDetector>

            <View style={styles.progressRow} accessibilityLiveRegion="polite">
              {code.map((point, index) => (
                <View
                  key={point}
                  style={[styles.progressDot, index < sequence.length && styles.progressDotActive]}
                />
              ))}
              <Text style={styles.progressText}>{sequence.length} / {code.length}</Text>
            </View>

            <GestureDetector gesture={turnKeyGesture}>
              <View style={[styles.seal, unlocked && styles.sealUnlocked]}>
                <Text style={styles.sealIcon}>{unlocked ? '✓' : '✦'}</Text>
                <Text style={styles.sealLabel}>
                  {unlocked ? 'Zamek otwarty' : 'Przytrzymaj, aby przekręcić klucz'}
                </Text>
              </View>
            </GestureDetector>

            {unlocked ? (
              <Pressable
                accessibilityRole="button"
                style={styles.playAgainButton}
                onPress={startNewGame}
              >
                <Text style={styles.playAgainLabel}>Zagraj ponownie</Text>
              </Pressable>
            ) : null}
          </View>
          </ScrollView>
        </SafeAreaView>
        <Modal
          visible={dialog !== null}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setDialog(null)}
        >
          <View style={styles.dialogBackdrop}>
            {dialog ? (
              <View style={styles.dialogCard} accessibilityViewIsModal>
                <View
                  style={[
                    styles.dialogIcon,
                    dialog.variant === 'error' && styles.dialogIconError,
                    dialog.variant === 'warning' && styles.dialogIconWarning,
                    dialog.variant === 'success' && styles.dialogIconSuccess,
                  ]}
                >
                  <Text style={styles.dialogIconLabel}>
                    {dialog.variant === 'success' ? '✓' : dialog.variant === 'info' ? '✦' : '!'}
                  </Text>
                </View>
                <Text style={styles.dialogTitle}>{dialog.title}</Text>
                <Text style={styles.dialogMessage}>{dialog.message}</Text>
                <Pressable
                  accessibilityRole="button"
                  style={styles.dialogButton}
                  onPress={() => setDialog(null)}
                >
                  <Text style={styles.dialogButtonLabel}>Rozumiem</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </Modal>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#171311',
  },
  safeArea: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 32,
    alignItems: 'center',
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  backLabel: {
    color: '#e5c28a',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    color: '#f4e7d0',
    fontSize: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  intro: {
    color: '#c5b7a4',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 14,
    textAlign: 'center',
  },
  door: {
    width: '100%',
    height: 230,
  },
  lockCard: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    marginTop: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#57432e',
    backgroundColor: '#241d18',
  },
  sectionTitle: {
    color: '#f0d7ae',
    fontSize: 20,
    fontWeight: '700',
  },
  instruction: {
    color: '#c5b7a4',
    fontSize: 14,
    marginTop: 5,
    marginBottom: 8,
  },
  board: {
    width: '100%',
    height: 190,
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: '#181512',
  },
  line: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e6b868',
  },
  point: {
    position: 'absolute',
    width: 42,
    height: 42,
    marginLeft: -21,
    marginTop: -21,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    borderWidth: 2,
    borderColor: '#8a745a',
    backgroundColor: '#30271f',
  },
  activePoint: {
    borderColor: '#f3cd82',
    backgroundColor: '#bd8240',
  },
  pointNumber: {
    color: '#20170f',
    fontSize: 15,
    fontWeight: '800',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 12,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#594a3a',
  },
  progressDotActive: {
    backgroundColor: '#edbd6c',
  },
  progressText: {
    color: '#c5b7a4',
    fontSize: 13,
    marginLeft: 'auto',
  },
  seal: {
    width: '100%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a27a45',
    backgroundColor: '#392b1e',
  },
  sealUnlocked: {
    borderColor: '#8eaa76',
    backgroundColor: '#263322',
  },
  sealIcon: {
    color: '#f0cf91',
    fontSize: 19,
  },
  sealLabel: {
    color: '#f4e7d0',
    fontSize: 14,
    fontWeight: '600',
  },
  playAgainButton: {
    width: '100%',
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    borderRadius: 12,
    backgroundColor: '#805b32',
  },
  playAgainLabel: {
    color: '#fff2dc',
    fontSize: 16,
    fontWeight: '700',
  },
  dialogBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: 'rgba(10, 8, 7, 0.82)',
  },
  dialogCard: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#806142',
    backgroundColor: '#241d18',
  },
  dialogIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#a27a45',
    backgroundColor: '#392b1e',
  },
  dialogIconError: {
    borderColor: '#a65b4d',
    backgroundColor: '#482722',
  },
  dialogIconWarning: {
    borderColor: '#b18a4d',
    backgroundColor: '#43351f',
  },
  dialogIconSuccess: {
    borderColor: '#8eaa76',
    backgroundColor: '#263322',
  },
  dialogIconLabel: {
    color: '#f0cf91',
    fontSize: 22,
    fontWeight: '700',
  },
  dialogTitle: {
    color: '#f0d7ae',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  dialogMessage: {
    color: '#c5b7a4',
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10,
    textAlign: 'center',
  },
  dialogButton: {
    width: '100%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    borderRadius: 12,
    backgroundColor: '#805b32',
  },
  dialogButtonLabel: {
    color: '#fff2dc',
    fontSize: 15,
    fontWeight: '700',
  },
});
