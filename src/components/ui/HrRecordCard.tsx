import { Feather } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import Badge from '@/components/ui/Badge';
import { statusTone } from '@/services/hr';

type FeatherName = keyof typeof Feather.glyphMap;

/** Compact list row for HR records (leave, expense, attendance, payslip, holiday). */
export default function HrRecordCard({
  icon,
  title,
  subtitle,
  meta,
  status,
  onPress,
}: {
  icon: FeatherName;
  title: string;
  subtitle?: string;
  meta?: string;
  status?: string;
  onPress?: () => void;
}) {
  const tone = statusTone(status);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className="mb-3 flex-row items-center rounded-3xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <View className="h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50">
        <Feather name={icon} size={20} color="#4f46e5" />
      </View>
      <View className="ml-3 min-w-0 flex-1">
        <Text className="text-[15px] font-semibold text-slate-900" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-xs text-slate-500" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        {meta ? (
          <Text className="mt-0.5 text-xs text-slate-400" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
      {status ? <Badge label={status} bg={tone.bg} text={tone.text} /> : null}
      {onPress ? <Feather name="chevron-right" size={18} color="#cbd5e1" style={{ marginLeft: 6 }} /> : null}
    </Pressable>
  );
}
