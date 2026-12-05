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
import { useProgress } from '@/components/prep/useProgress';
import { reset as resetPrep } from '@/lib/prep/progress';
import { useToastStore } from '@/lib/store/toastStore';
import Checkbox from '@/components/common/Checkbox';
import { Footer } from '@/components/common/Footer';
import { PageHead, PageFrame } from '@/components/common/PageHead';

export function SettingsPanel() {
  const { settings, updateSettings, clearAllData } = useAppStore();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { addToast } = useToastStore();
  const [prep, writePrep] = useProgress();

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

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
    <div className="dst">
      <PageFrame>
        <PageHead title="Settings" claim="Stored in this browser only. Nothing here is sent to a server." />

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
          <div className="section-h"><h2 id="set-prep">Interview prep</h2></div>
          <ul className="set">
            <Row id="set-game" title="Interview prep game" desc="Guide me chapter by chapter. Progress stays in this browser.">
              <Seg label="Interview prep game" value={prep.game ? 'on' : 'off'} options={[['on', 'On'], ['off', 'Off']]}
                onPick={(v) => { writePrep((p) => ({ ...p, game: v === 'on' })); addToast(`Interview prep game ${v === 'on' ? 'on' : 'off'}`, 'success'); }} />
            </Row>
            <Row id="set-prep-reset" title="Interview progress" desc="Forget which articles you have finished.">
              <button type="button" className="btn btn-quiet danger"
                onClick={() => { if (window.confirm('Clear all interview progress in this browser?')) { resetPrep(); addToast('Interview progress cleared', 'success'); } }}>
                Reset
              </button>
            </Row>
          </ul>
        </section>

        <section aria-labelledby="set-look">
          <div className="section-h"><h2 id="set-look">Appearance</h2></div>
          <ul className="set">
            <Row id="set-theme" title="Theme" desc="Light, dark, or follow your system setting.">
              <Seg label="Theme" value={(theme ?? 'dark') as 'light' | 'dark' | 'system'} options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'System']]}
                onPick={(t) => { setTheme(t); addToast(`Theme changed to ${t}`, 'success'); }} />
            </Row>
            <Row id="set-font" title="Font size" desc="Changes the text size across the app.">
              <Seg label="Font size" value={settings.fontSize} options={[['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']]}
                onPick={(size) => { updateSettings({ fontSize: size }); addToast(`Font size changed to ${size}`, 'success'); }} />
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
      </PageFrame>
      <Footer />
    </div>
  );
}
