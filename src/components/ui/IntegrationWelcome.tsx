import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';

type FeatherName = keyof typeof Feather.glyphMap;
type Provider = 'meta' | 'whatsapp' | 'instagram' | 'email' | 'shopify';

const EXPERIENCES: Record<
  Provider,
  {
    eyebrow: string;
    title: string;
    description: string;
    colors: [string, string, string];
    accent: string;
    nodes: FeatherName[];
    highlights: string[];
  }
> = {
  meta: {
    eyebrow: 'READYTECH · META BUSINESS',
    title: 'Bring your business channels together.',
    description: 'Review Page, Instagram and messaging setup from one workspace.',
    colors: ['#10284f', '#263c86', '#512f91'],
    accent: '#93c5fd',
    nodes: ['facebook', 'instagram', 'message-circle'],
    highlights: ['Page status', 'Messaging setup', 'DM readiness'],
  },
  whatsapp: {
    eyebrow: 'READYTECH · WHATSAPP BUSINESS',
    title: 'Keep business conversations moving.',
    description: 'Connect a business number and use its conversations in the ReadyTech inbox.',
    colors: ['#064e3b', '#047857', '#0f766e'],
    accent: '#6ee7b7',
    nodes: ['message-circle', 'inbox', 'check-circle'],
    highlights: ['Business number', 'Unified inbox', 'Delivery indicators'],
  },
  instagram: {
    eyebrow: 'READYTECH · INSTAGRAM',
    title: 'Bring Instagram DMs into your workflow.',
    description: 'Connect a supported account and manage confirmed Direct conversations from the inbox.',
    colors: ['#831843', '#be185d', '#9a3412'],
    accent: '#f9a8d4',
    nodes: ['instagram', 'message-circle', 'activity'],
    highlights: ['Business connection', 'Direct inbox', 'Webhook status'],
  },
  email: {
    eyebrow: 'READYTECH · EMAIL',
    title: 'Your work email, connected to CRM.',
    description: 'Connect supported mailboxes to send, manage drafts and link conversations with CRM records.',
    colors: ['#1e3a8a', '#4338ca', '#155e75'],
    accent: '#a5f3fc',
    nodes: ['inbox', 'mail', 'send'],
    highlights: ['Gmail · Microsoft 365 · Zoho', 'SMTP / IMAP', 'Inbox sync'],
  },
  shopify: {
    eyebrow: 'READYTECH · SHOPIFY',
    title: 'Connect your store to your operations.',
    description: 'Bring orders and products into ReadyTech CRM + ERP and keep stock aligned.',
    colors: ['#14532d', '#3f6212', '#166534'],
    accent: '#bef264',
    nodes: ['shopping-bag', 'package', 'cloud'],
    highlights: ['Secure approval', 'Draft orders', 'Inventory sync'],
  },
};

export default function IntegrationWelcome({ provider }: { provider: Provider }) {
  const experience = EXPERIENCES[provider];

  return (
    <View
      className="mt-4 overflow-hidden rounded-3xl border border-white/15"
      accessibilityLabel={`${experience.eyebrow}. ${experience.title} ${experience.description}`}
    >
      <LinearGradient
        colors={experience.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ padding: 16 }}
      >
        <View
          pointerEvents="none"
          className="absolute -right-10 -top-10 h-32 w-32 rounded-full"
          style={{ backgroundColor: `${experience.accent}18` }}
        />
        <Text className="text-[10px] font-bold tracking-[1.4px]" style={{ color: experience.accent }}>
          {experience.eyebrow}
        </Text>
        <Text className="mt-2 text-xl font-bold leading-6 text-white">{experience.title}</Text>
        <Text className="mt-1 text-xs leading-5 text-white/75">{experience.description}</Text>

        <View
          className="mt-4 flex-row items-center justify-center gap-3"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        >
          {experience.nodes.map((name, index) => (
            <View key={`${name}-${index}`} className="flex-row items-center">
              <View
                className="h-10 w-10 items-center justify-center rounded-2xl border border-white/15 bg-white/10"
                style={index === 1 ? { borderColor: `${experience.accent}99`, backgroundColor: `${experience.accent}24` } : undefined}
              >
                <Feather name={name} size={17} color={index === 1 ? experience.accent : '#ffffff'} />
              </View>
              {index < experience.nodes.length - 1 ? (
                <View className="ml-3 h-px w-8 bg-white/30" />
              ) : null}
            </View>
          ))}
        </View>

        <View className="mt-4 flex-row flex-wrap gap-2">
          {experience.highlights.map((highlight) => (
            <View key={highlight} className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1">
              <Text className="text-[10px] font-medium text-white/90">{highlight}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
}
