'use client';

/**
 * Settings Panel Component
 *
 * Allows users to configure:
 * - localStorage toggle (privacy control)
 * - Theme (light/dark/system)
 * - Editor settings
 */

import { useAppStore } from '@/lib/store/appStore';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { READ_KEY, READ_EVENT } from '@/lib/learn/read';
import { LANG_KEY } from '@/lib/learn/byte';
import { useToastStore } from '@/lib/store/toastStore';
import Checkbox from '@/components/common/Checkbox';
import { Footer } from '@/components/common/Footer';
import { PageHead, PageFrame } from '@/components/common/PageHead';
import DST from '@/lib/paste-detect';

const { zoned, DATE_FORMATS } = DST;
export const SETTINGS_CLAIM = 'Stored in this browser only. Nothing here is sent to a server.';
const SAMPLE_DATE = new Date(Date.UTC(2026, 11, 31, 14, 30));

/** Every settings section, without page chrome: the /settings page and the settings dialog both render it. */
export function SettingsSections() {
  const { settings, updateSettings, clearAllData } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { addToast } = useToastStore();

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];

  const Row = ({ id, title, desc, children }: { id: string; title: string; desc: string; children: React.ReactNode }) => (
    <li className="set-row" aria-labelledby={id}>
      <span><b id={id}>{title}</b><small>{desc}</small></span>
      <span>{children}</span>
    </li>
  );
  const Seg = <T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) => (
    <span className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onPick(v)}>{text}</button>
      ))}
    </span>
  );

  return (
    <>
        <section aria-labelledby="set-privacy">
          <div className="section-h"><h2 id="set-privacy">Privacy</h2></div>
          <ul className="set">
            <Row id="set-ls" title="Remember inputs and preferences" desc="Saves tool inputs and preferences in localStorage. Off means nothing is stored and everything clears on refresh.">
              <Checkbox
                label={settings.useLocalStorage ? 'On' : 'Off'}
                checked={settings.useLocalStorage}
                onChange={(on) => {
                  updateSettings({ useLocalStorage: on });
                  addToast(`localStorage ${on ? 'enabled' : 'disabled'}`, 'info');
                }}
              />
            </Row>
            {settings.useLocalStorage && (
              <Row id="set-clear" title="Clear saved data" desc="Removes recent items, saved inputs and preferences from this browser.">
                <button
                  type="button"
                  className="btn btn-quiet danger"
                  onClick={() => {
                    if (window.confirm('Clear all saved data, including recent items and preferences?')) {
                      clearAllData();
                      addToast('All data cleared successfully', 'success');
                    }
                  }}
                >
                  Clear all data
                </button>
              </Row>
            )}
          </ul>
        </section>

        <section aria-labelledby="set-prep">
          <div className="section-h"><h2 id="set-prep">Learning</h2></div>
          <ul className="set">
            <Row id="set-prep-reset" title="Reading progress" desc="Forget which lessons you have read and your interview language.">
              <button type="button" className="btn btn-quiet danger"
                onClick={() => { if (window.confirm('Clear all reading progress in this browser?')) { localStorage.removeItem(READ_KEY); localStorage.removeItem(LANG_KEY); window.dispatchEvent(new Event(READ_EVENT)); addToast('Reading progress cleared', 'success'); } }}>
                Reset
              </button>
            </Row>
          </ul>
        </section>

        <section aria-labelledby="set-look">
          <div className="section-h"><h2 id="set-look">Appearance</h2></div>
          <ul className="set">
            <Row id="set-theme" title="Theme" desc="Light, dark, or follow your system setting.">
              <Seg label="Theme" value={(theme ?? 'system') as 'light' | 'dark' | 'system'} options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]}
                onPick={(t) => { setTheme(t); addToast(`Theme changed to ${t}`, 'success'); }} />
            </Row>
            <Row id="set-font" title="Font size" desc="Changes the text size across the app.">
              <Seg label="Font size" value={settings.fontSize} options={[['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]}
                onPick={(size) => { updateSettings({ fontSize: size }); addToast(`Font size changed to ${size}`, 'success'); }} />
            </Row>
          </ul>
        </section>

        <section aria-labelledby="set-dates" id="dates">
          <div className="section-h"><h2 id="set-dates">Dates &amp; times</h2></div>
          <ul className="set">
            <Row id="set-tz" title="Time zone" desc={`Dates you paste on the home page are shown in this zone. Default: this device's (${deviceZone}).`}>
              <select className="set-select" aria-labelledby="set-tz" value={settings.timeZone ?? ''}
                onChange={(e) => { updateSettings({ timeZone: e.target.value }); addToast(`Time zone set to ${e.target.value || `this device's (${deviceZone})`}${settings.useLocalStorage ? '' : ' for this visit. Turn on "Remember inputs and preferences" to keep it'}`, 'success'); }}>
                <option value="">This device ({deviceZone})</option>
                {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
              </select>
            </Row>
            <Row id="set-datefmt" title="Date format" desc="How those dates are written. ISO 8601 is the default.">
              <select className="set-select" aria-labelledby="set-datefmt" value={settings.dateFormat ?? 'iso'}
                onChange={(e) => { updateSettings({ dateFormat: e.target.value as typeof settings.dateFormat }); addToast('Date format changed', 'success'); }}>
                {Object.entries(DATE_FORMATS).map(([v, name]) => <option key={v} value={v}>{name}: {zoned(SAMPLE_DATE, settings.timeZone, v)}</option>)}
              </select>
            </Row>
          </ul>
        </section>

        <section aria-labelledby="set-editor">
          <div className="section-h"><h2 id="set-editor">Editor</h2></div>
          <ul className="set">
            <Row id="set-auto" title="Format on paste" desc="Formats code automatically when you paste it.">
              <Checkbox label={settings.autoFormat ? 'On' : 'Off'} checked={settings.autoFormat}
                onChange={(on) => { updateSettings({ autoFormat: on }); addToast(`Auto format ${on ? 'enabled' : 'disabled'}`, 'success'); }} />
            </Row>
            <Row id="set-lines" title="Line numbers" desc="Shows line numbers in code editors.">
              <Checkbox label={settings.showLineNumbers ? 'On' : 'Off'} checked={settings.showLineNumbers}
                onChange={(on) => { updateSettings({ showLineNumbers: on }); addToast(`Line numbers ${on ? 'shown' : 'hidden'}`, 'success'); }} />
            </Row>
            <Row id="set-dl" title="Download file type" desc="Always .txt, or match the data: JSON downloads as .json, XML as .xml.">
              <Seg label="Download file type" value={settings.downloadFileType} options={[['inherit', 'Match type'], ['txt', 'Always .txt']]}
                onPick={(type) => { updateSettings({ downloadFileType: type }); addToast(`Download file type set to ${type === 'txt' ? 'always .txt' : 'match type'}`, 'success'); }} />
            </Row>
          </ul>
        </section>
    </>
  );
}

export function SettingsPanel() {
  return (
    <div className="dst">
      <PageFrame>
        <PageHead title="Settings" claim={SETTINGS_CLAIM} />
        <SettingsSections />
      </PageFrame>
      <Footer />
    </div>
  );
}
