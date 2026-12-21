import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { getMoreMenuSections } from '@/components/navigation/more-menu';
import EnterpriseHeader from '@/components/ui/EnterpriseHeader';
import { logout } from '@/services/auth';
import { getHrRole, type HrRole } from '@/services/hr';
import { useAppTheme } from '@/hooks/use-app-theme';

/** Navigation menu (route /more, opened from the Dashboard menu icon; slides in from the left). No bottom tab bar. */
export default function MenuScreen() {
  const theme = useAppTheme();
  const [signingOut, setSigningOut] = useState(false);
  const insets = useSafeAreaInsets();
  // HR is shown only to admins and employees (backend hrAccess remains authoritative)
  const [hrRole, setHrRole] = useState<HrRole>('none');
  useEffect(() => {
    getHrRole().then(setHrRole).catch(() => setHrRole('none'));
  }, []);

  const sections = getMoreMenuSections(hrRole);

  // Same sign-out as the former Dashboard button
  const handleLogout = async () => {
    try {
      setSigningOut(true);
      await logout();
      router.replace('/');
    } catch (err) {
      console.log('Logout error:', err);
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-slate-50" edges={['top']}>
      <EnterpriseHeader
        onBack
        icon="menu"
        title="Menu"
        badge="ReadyTech Solutions"
        subtitle="Every workspace and module in one place"
      />

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 + insets.bottom }} showsVerticalScrollIndicator={false}>
        {sections.map((section) => (
          <View key={section.title} className="mb-6">
            <View className="mb-2.5 flex-row items-center gap-2 px-1">
              <View className="h-6 w-6 items-center justify-center rounded-lg bg-indigo-50">
                <Feather name={section.icon} size={12} color="#4f46e5" />
              </View>
              <Text className="text-xs font-semibold uppercase tracking-widest text-slate-500">{section.title}</Text>
            </View>

            <View className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              {section.items.map((mod, i) => (
                <Pressable
                  key={mod.label}
                  onPress={mod.onPress}
                  className={`flex-row items-center px-4 py-3.5 active:bg-slate-50 ${i > 0 ? 'border-t border-slate-100' : ''}`}
                >
                  <View className={`h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${mod.tint}`}>
                    <Feather name={mod.icon} size={20} color={theme.icon(mod.color)} />
                  </View>
                  <View className="ml-3 min-w-0 flex-1">
                    <Text className="text-[15px] font-semibold text-slate-900">{mod.label}</Text>
                    <Text className="mt-0.5 text-xs leading-4 text-slate-500" numberOfLines={2}>
                      {mod.description}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={18} color="#cbd5e1" />
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        <Pressable
          onPress={handleLogout}
          disabled={signingOut}
          className="mt-2 flex-row items-center justify-center rounded-3xl border border-rose-200 bg-white py-4 shadow-sm active:bg-rose-50"
        >
          {signingOut ? <ActivityIndicator size="small" color="#e11d48" /> : <Feather name="log-out" size={18} color="#e11d48" />}
          <Text className="ml-2 text-base font-semibold text-rose-600">Logout</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
