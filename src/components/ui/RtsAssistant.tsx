import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';

import useRtsVoice, { VOICE_LANGS, type RtsVoice } from '@/hooks/useRtsVoice';
import { askRts, isTamil, navigationReply, parseNavigation, type RtsCard, type RtsMessage } from '@/services/rts';

/**
 * RTS AI Assistant (mobile) — port of the website's RtsAssistantWidget +
 * RtsAssistantPanel: voice orb, waveform, listening / thinking / speaking
 * states, live read-only figures from POST /rts/command. Floats directly above
 * the Help Desk button (SupportChatWidget) on every signed-in screen except the
 * Menu. Read-only: it never creates or changes records.
 */

type UiState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

const SUGGESTIONS = ["Today's sales?", 'Find overdue payments', 'Which products are low on stock?', 'Go to invoices', 'இன்று விற்பனை எவ்வளவு?'];
const STATE_LABEL: Record<UiState, string> = {
  idle: 'CRM & ERP · live data · read-only',
  listening: 'RTS Listening…',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
  error: 'Voice error',
};

const METRIC_LABELS: Record<string, string> = {
  leads: 'Leads', opportunities: 'Opportunities', clients: 'Clients', activities: 'Activities',
  sales_orders: 'Sales Orders', purchase_orders: 'Purchase Orders', invoices: 'Invoices',
  payments: 'Payments', revenue: 'Revenue', inventory: 'Inventory', employees: 'Employees',
  attendance: 'Attendance', leaves: 'Leave Requests', expenses: 'Expense Claims',
};
const ENTITY_LABELS: Record<string, string> = {
  invoice: 'Invoices', client: 'Clients', lead: 'Leads', sales_order: 'Sales Orders',
  product: 'Products', vendor: 'Vendors', warehouse: 'Warehouses', employee: 'Employees',
};
const human = (k: string) => k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const fmt = (v: unknown) => {
  if (typeof v === 'number') return v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).toLocaleDateString();
  return v == null || v === '' ? '—' : String(v);
};

/* ---------------- animated pieces ---------------- */
function Wave({ state, light = false, reduceMotion = false }: { state: UiState; light?: boolean; reduceMotion?: boolean }) {
  // Created once (lazy state, not a ref: values are read while rendering)
  const [bars] = useState(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(0.3)));
  const active = state !== 'idle' && state !== 'error' && !reduceMotion;
  useEffect(() => {
    if (!active) {
      bars.forEach((b) => b.setValue(0.3));
      return undefined;
    }
    const half = (state === 'listening' ? 450 : state === 'speaking' ? 300 : 700);
    const loops = bars.map((b, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 110),
          Animated.timing(b, { toValue: 1, duration: half, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(b, { toValue: 0.3, duration: half, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [active, state, bars]);
  return (
    <View className="h-5 flex-row items-center gap-[3px]">
      {bars.map((b, i) => (
        <Animated.View
          key={i}
          style={{ width: 3, height: 20, borderRadius: 2, backgroundColor: light ? '#ffffff' : '#7c3aed', opacity: state === 'thinking' ? 0.75 : 1, transform: [{ scaleY: b }] }}
        />
      ))}
    </View>
  );
}

/** Glowing orb: spinning gradient ring + pulse while listening (website Siri-style glow). */
function Orb({ size, state, onPress, label, reduceMotion }: { size: number; state: UiState; onPress: () => void; label: string; reduceMotion: boolean }) {
  const [spin] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(0));
  const active = state !== 'idle' && state !== 'error' && !reduceMotion;
  const listening = state === 'listening';
  useEffect(() => {
    if (!active) return undefined;
    const s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: listening ? 1400 : 3000, easing: Easing.linear, useNativeDriver: true }));
    const p = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1200, easing: Easing.out(Easing.ease), useNativeDriver: true }));
    s.start();
    if (listening) p.start();
    return () => {
      s.stop();
      p.stop();
      spin.setValue(0);
      pulse.setValue(0);
    };
  }, [active, listening, spin, pulse]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const ring = size + 10;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
      {listening && !reduceMotion ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute', width: ring + 8, height: ring + 8, borderRadius: ring, backgroundColor: 'rgba(217,70,239,0.35)',
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.35] }) }],
          }}
        />
      ) : null}
      {active ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', width: ring, height: ring, borderRadius: ring / 2, overflow: 'hidden', opacity: listening ? 1 : 0.75, transform: [{ rotate }] }}>
          <LinearGradient colors={['#d946ef', '#6366f1', '#22d3ee', '#f472b6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
        </Animated.View>
      ) : null}
      <LinearGradient
        colors={['#c026d3', '#4f46e5']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#ffffff', elevation: 8 }}
      >
        {active ? <Wave state={state} light reduceMotion={reduceMotion} /> : <Feather name={size > 70 ? 'mic' : 'star'} size={size > 70 ? 32 : 22} color="#ffffff" />}
      </LinearGradient>
    </Pressable>
  );
}

/* ---------------- cards (same content as the website DataCard) ---------------- */
function DataCard({ card }: { card: RtsCard }) {
  const records = Array.isArray(card.records) ? card.records : [];
  if (card.type === 'records') {
    return (
      <View className="mt-2 overflow-hidden rounded-xl border border-indigo-100 bg-white">
        <View className="flex-row items-center justify-between bg-indigo-50 px-3 py-1.5">
          <Text className="text-xs font-semibold text-indigo-800">{ENTITY_LABELS[card.entity || ''] || human(card.entity || 'Records')}</Text>
          <Text className="ml-2 flex-1 text-right text-xs text-indigo-500" numberOfLines={1}>
            {[card.query && `“${card.query}”`, card.status].filter(Boolean).join(' · ') || 'latest'} · {card.count ?? records.length}
          </Text>
        </View>
        {!records.length ? (
          <Text className="px-3 py-2 text-xs text-slate-500">No matching records found.</Text>
        ) : (
          records.map((r, i) => (
            <View key={i} className={`flex-row flex-wrap px-3 py-2 ${i ? 'border-t border-slate-100' : ''}`}>
              {Object.entries(r).filter(([, v]) => v !== '' && v != null).map(([k, v]) => (
                <Text key={k} className="mr-3 text-xs">
                  <Text className="text-slate-400">{human(k)}: </Text>
                  <Text className="font-medium text-slate-700">{fmt(v)}</Text>
                </Text>
              ))}
            </View>
          ))
        )}
      </View>
    );
  }
  const summary = Object.entries(card.summary || {});
  const isEmpty = summary.length > 0 && summary.every(([, v]) => !v);
  const breakdowns = Object.entries(card.breakdown || {}).filter(([, b]) => b && Object.keys(b).length);
  return (
    <View className="mt-2 overflow-hidden rounded-xl border border-indigo-100 bg-white">
      <View className="flex-row items-center justify-between bg-indigo-50 px-3 py-1.5">
        <Text className="text-xs font-semibold text-indigo-800">{METRIC_LABELS[card.metric || ''] || human(card.metric || 'Data')}</Text>
        <Text className="text-xs text-indigo-500">{human(card.period || '')}</Text>
      </View>
      {isEmpty ? (
        <Text className="px-3 py-2 text-xs text-slate-500">No records found for this period.</Text>
      ) : (
        <View className="flex-row flex-wrap">
          {summary.map(([k, v]) => (
            <View key={k} className="w-1/2 border-b border-r border-slate-100 px-3 py-1.5">
              <Text className="text-[10px] uppercase tracking-wide text-slate-400">{human(k)}</Text>
              <Text className="text-xs font-semibold text-slate-800">{fmt(v)}</Text>
            </View>
          ))}
        </View>
      )}
      {breakdowns.map(([k, b]) => (
        <View key={k} className="border-t border-slate-100 px-3 py-1.5">
          <Text className="text-[10px] uppercase tracking-wide text-slate-400">{human(k)}</Text>
          <View className="mt-1 flex-row flex-wrap gap-1">
            {Object.entries(b).map(([name, count]) => (
              <Text key={name} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{name}: {fmt(count)}</Text>
            ))}
          </View>
        </View>
      ))}
      {records.slice(0, 8).map((r, i) => (
        <Text key={i} className="border-t border-slate-100 px-3 py-1.5 text-xs text-slate-600" numberOfLines={1}>
          {Object.values(r).map(fmt).join(' · ')}
        </Text>
      ))}
      {card.note ? <Text className="border-t border-slate-100 px-3 py-1.5 text-[10px] text-slate-400">{card.note}</Text> : null}
    </View>
  );
}

/* ---------------- widget ---------------- */
export default function RtsAssistant() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<RtsMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const reqId = useRef(0);
  const scrollRef = useRef<ScrollView>(null);
  const historyRef = useRef<RtsMessage[]>([]);
  const voiceRef = useRef<RtsVoice | null>(null);

  const push = (...items: RtsMessage[]) => {
    historyRef.current = [...historyRef.current, ...items];
    setMessages(historyRef.current);
  };

  const navigate = (path: string) => {
    setOpen(false); // full-screen panel would hide the screen
    router.push(path as Href);
  };

  const ask = async (question: string) => {
    abortRef.current?.abort(); // latest command wins
    const controller = new AbortController();
    abortRef.current = controller;
    const id = (reqId.current += 1);
    push({ role: 'user', text: question });
    setBusy(true);
    let reply: RtsMessage;
    try {
      reply = await askRts(question, controller.signal);
    } catch {
      return; // cancelled / superseded
    }
    if (id !== reqId.current) return;
    push(reply);
    setBusy(false);
    abortRef.current = null;
    if (!reply.error) voiceRef.current?.speak(reply.text);
  };

  const runCommand = (raw: string) => {
    const value = raw.trim();
    if (!value) return;
    voiceRef.current?.stopSpeaking();
    const nav = parseNavigation(value);
    if (nav) {
      abortRef.current?.abort();
      reqId.current += 1;
      setBusy(false);
      const reply = navigationReply(value, nav);
      push({ role: 'user', text: value }, reply);
      voiceRef.current?.speak(reply.text);
      const go = reply.actions?.[0];
      if (go) navigate(go.path);
      return;
    }
    ask(value);
  };

  const voice = useRtsVoice((command) => runCommand(command));
  useEffect(() => {
    voiceRef.current = voice; // latest voice controls for async replies
  }, [voice]);

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    reqId.current += 1;
    setBusy(false);
    voice.cancel();
  };

  const retry = () => {
    const h = historyRef.current;
    if (!h.at(-1)?.error || h.at(-2)?.role !== 'user' || busy) return;
    const question = h.at(-2)!.text;
    historyRef.current = h.slice(0, -2);
    ask(question);
  };

  const clear = () => {
    cancel();
    historyRef.current = [];
    setMessages([]);
  };

  const send = () => {
    if (!text.trim() || busy) return;
    const value = text;
    setText('');
    runCommand(value);
  };

  const toggleMic = () => (voice.listening ? voice.stopListening() : voice.startListening());

  useEffect(() => () => abortRef.current?.abort(), []);

  const state: UiState = voice.listening ? 'listening' : busy ? 'thinking' : voice.speaking ? 'speaking' : voice.error ? 'error' : 'idle';
  const langIdx = VOICE_LANGS.findIndex((l) => l.code === voice.lang);
  const nextLang = VOICE_LANGS[(langIdx + 1) % VOICE_LANGS.length];
  const last = messages[messages.length - 1];

  // Same visibility as the Help Desk button: not on login or the Menu
  if (pathname === '/' || pathname === '/more') return null;

  return (
    <>
      {/* Launcher — directly above the Help Desk button (bottom: insets + 96, 56px tall) */}
      {!open ? (
        <View style={{ position: 'absolute', right: 19, bottom: insets.bottom + 24 + 56 + 16 + 56 + 10, elevation: 9 }}>
          <Orb size={56} state={state} onPress={() => setOpen(true)} label="Open RTS AI Assistant" reduceMotion={reduceMotion} />
        </View>
      ) : null}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
        <SafeAreaView className="flex-1 bg-white" edges={['top', 'bottom']}>
          <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            {/* Header */}
            <LinearGradient colors={['#c026d3', '#4f46e5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-glass/15">
                {state === 'idle' ? <Feather name="star" size={18} color="#fff" /> : <Wave state={state} light reduceMotion={reduceMotion} />}
              </View>
              <View className="ml-3 min-w-0 flex-1">
                <Text className="text-sm font-semibold text-white">RTS AI Assistant</Text>
                <Text className="text-xs text-indigo-100" numberOfLines={1}>{STATE_LABEL[state]}</Text>
              </View>
              {messages.length ? (
                <Pressable onPress={clear} accessibilityLabel="New conversation" hitSlop={8} className="rounded-lg p-2 active:bg-glass/15">
                  <Feather name="rotate-ccw" size={16} color="#fff" />
                </Pressable>
              ) : null}
              <Pressable onPress={() => { voice.stopSpeaking(); setOpen(false); }} accessibilityLabel="Close RTS AI Assistant" hitSlop={8} className="rounded-lg p-2 active:bg-glass/15">
                <Feather name="x" size={20} color="#fff" />
              </Pressable>
            </LinearGradient>

            {/* Messages */}
            <ScrollView
              ref={scrollRef}
              className="flex-1 bg-slate-50"
              contentContainerStyle={{ padding: 16, gap: 12 }}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
              keyboardShouldPersistTaps="handled"
            >
              {!messages.length ? (
                <View className="items-center rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <Orb size={84} state={state} onPress={toggleMic} label={voice.listening ? 'Stop listening' : 'Talk to RTS'} reduceMotion={reduceMotion} />
                  <Text className="mt-3 text-base font-semibold text-slate-900">Hi, I&apos;m RTS AI</Text>
                  <Text className="mt-1 text-center text-sm leading-5 text-slate-600">
                    Ask about your live CRM & ERP figures or open any screen — in English, தமிழ் or Tanglish. I only read data; I never change it.
                    {voice.supported ? ' Tap the orb to talk.' : ''}
                  </Text>
                  <View className="mt-4 flex-row flex-wrap justify-center gap-2">
                    {SUGGESTIONS.map((s) => (
                      <Pressable key={s} onPress={() => runCommand(s)} disabled={busy} className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 active:bg-indigo-100">
                        <Text className="text-xs text-indigo-700">{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}

              {messages.map((m, i) => (
                <View key={i} className={m.role === 'user' ? 'items-end' : 'items-start'}>
                  <View className={m.role === 'user' ? 'max-w-[85%]' : 'w-full'}>
                    {m.role === 'user' ? (
                      <LinearGradient colors={['#4f46e5', '#7c3aed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10 }}>
                        <Text className="text-sm leading-5 text-white">{m.text}</Text>
                      </LinearGradient>
                    ) : (
                      <View className={`rounded-2xl rounded-bl-md border px-3.5 py-2.5 ${m.error ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white'}`}>
                        <Text className={`text-sm leading-5 ${m.error ? 'text-rose-700' : 'text-slate-700'}`}>{m.text}</Text>
                      </View>
                    )}
                    {m.cards?.map((c, j) => <DataCard key={j} card={c} />)}
                    {m.actions?.length ? (
                      <View className="mt-2 flex-row flex-wrap gap-2">
                        {m.actions.map((a) => (
                          <Pressable key={a.path} onPress={() => navigate(a.path)} className="flex-row items-center rounded-full border border-indigo-200 bg-white px-3 py-1.5 active:bg-indigo-50">
                            <Feather name="arrow-up-right" size={12} color="#4338ca" />
                            <Text className="ml-1 text-xs text-indigo-700">{a.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                    ) : null}
                    {m.error && m === last ? (
                      <Pressable onPress={retry} disabled={busy} className="mt-2 flex-row items-center">
                        <Feather name="rotate-ccw" size={12} color="#e11d48" />
                        <Text className="ml-1 text-xs text-rose-600">Retry</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))}

              {busy ? (
                <View className="flex-row items-center self-start rounded-2xl border border-slate-200 bg-white px-3 py-2">
                  <Wave state="thinking" reduceMotion={reduceMotion} />
                  <Text className="ml-2 text-xs text-slate-500">Thinking — reading your workspace data…</Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Voice bar */}
            <View className="flex-row items-center gap-2 border-t border-slate-200 bg-indigo-50/60 px-3 py-2">
              {voice.supported ? (
                <Pressable onPress={() => voice.setLang(nextLang.code)} accessibilityLabel={`Voice language ${VOICE_LANGS[langIdx]?.name}`} className="rounded-lg border border-slate-200 bg-white px-2 py-1">
                  <Text className="text-xs font-medium text-slate-600">{VOICE_LANGS[langIdx]?.label}</Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={voice.speaking ? voice.stopSpeaking : voice.toggleMute}
                accessibilityLabel={voice.speaking ? 'Stop speaking' : voice.muted ? 'Unmute replies' : 'Mute replies'}
                className="h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white"
              >
                <Feather name={voice.speaking ? 'square' : voice.muted ? 'volume-x' : 'volume-2'} size={13} color="#64748b" />
              </Pressable>
              {state === 'listening' || state === 'thinking' || state === 'speaking' ? (
                <Pressable onPress={cancel} accessibilityLabel="Cancel" className="h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-white">
                  <Feather name="x" size={13} color="#f43f5e" />
                </Pressable>
              ) : null}
              <Text className={`min-w-0 flex-1 text-xs ${voice.error ? 'text-rose-600' : 'text-slate-600'}`} numberOfLines={1}>
                {voice.error ||
                  (voice.listening
                    ? `RTS Listening…${voice.heard ? ` “${voice.heard}”` : ' say your command'}`
                    : voice.supported
                      ? `Tap the mic · ${VOICE_LANGS[langIdx]?.name}`
                      : 'Voice needs the app build — typing works everywhere')}
              </Text>
            </View>

            {/* Composer */}
            <View className="flex-row items-center gap-2 border-t border-slate-200 bg-white px-3 py-3">
              <TextInput
                value={text}
                onChangeText={setText}
                onSubmitEditing={send}
                placeholder={isTamil(text) ? 'கேளுங்கள்…' : 'Ask about data or open a screen…'}
                placeholderTextColor="#94a3b8"
                returnKeyType="send"
                maxLength={300}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900"
              />
              {voice.supported ? (
                <Pressable
                  onPress={toggleMic}
                  accessibilityLabel={voice.listening ? 'Stop listening' : 'Speak a command'}
                  className={`h-10 w-10 items-center justify-center rounded-xl border ${voice.listening ? 'border-fuchsia-300 bg-fuchsia-50' : 'border-slate-200 bg-white'}`}
                >
                  <Feather name={voice.listening ? 'mic-off' : 'mic'} size={17} color={voice.listening ? '#c026d3' : '#4f46e5'} />
                </Pressable>
              ) : null}
              <Pressable onPress={send} disabled={busy || !text.trim()} accessibilityLabel="Send" style={{ opacity: busy || !text.trim() ? 0.5 : 1 }}>
                <LinearGradient colors={['#4f46e5', '#7c3aed']} style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
                  <Feather name="send" size={16} color="#fff" />
                </LinearGradient>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
