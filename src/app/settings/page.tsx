import type { Metadata } from 'next';
import { SettingsPanel } from '@/components/settings/SettingsPanel';

export const metadata: Metadata = {
  title: 'Settings',
  description: 'Configure your DevSwiftTools preferences and privacy settings',
  robots: {
    index: false, // Don't index settings page
    follow: true,
  },
};

export default function SettingsPage() {
  return <SettingsPanel />;
}
