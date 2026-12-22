import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

type FeatherName = keyof typeof Feather.glyphMap;

/** Full-height loading spinner. */
export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center px-6 py-12">
      <View className="w-full max-w-sm items-center rounded-3xl border border-slate-200 bg-white px-6 py-7 shadow-sm">
        <LinearGradient
          colors={['#4f46e5', '#2563eb', '#7c3aed']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
        >
          <Feather name="activity" size={22} color="#ffffff" />
        </LinearGradient>
        <ActivityIndicator className="mt-4" size="small" color="#4f46e5" accessibilityLabel={label} />
        <Text className="mt-3 text-sm font-medium text-slate-600">{label}</Text>
      </View>
    </View>
  );
}

/** Centered icon + message, optionally with a retry button. */
export function MessageState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  tone = 'neutral',
}: {
  icon: FeatherName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'neutral' | 'error';
}) {
  const isError = tone === 'error';
  return (
    <View className="flex-1 items-center justify-center px-6 py-12">
      <View className="w-full max-w-sm items-center rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <View
          className={`h-14 w-14 items-center justify-center rounded-2xl ${
            isError ? 'bg-rose-50' : 'bg-indigo-50'
          }`}
        >
          <Feather name={icon} size={25} color={isError ? '#e11d48' : '#4f46e5'} />
        </View>
        <Text className="mt-4 text-center text-lg font-semibold text-slate-900">{title}</Text>
        {message ? (
          <Text className="mt-1 text-center text-sm leading-5 text-slate-500">
            {message}
          </Text>
        ) : null}

        {actionLabel && onAction ? (
          <Pressable
            onPress={onAction}
            className="mt-5 flex-row items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 active:opacity-80"
          >
            <Feather name="refresh-cw" size={16} color="#ffffff" />
            <Text className="font-medium text-white">{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
