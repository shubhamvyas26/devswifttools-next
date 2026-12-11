/**
 * Zustand Store with Toggleable localStorage
 *
 * Features:
 * - User can enable/disable localStorage persistence from settings
 * - Theme management (light/dark/system)
 * - Recent items tracking per tool
 * - Settings management
 * - Privacy-first: localStorage is opt-in
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

/* ============================================
   TYPES
============================================ */

export interface AppSettings {
  useLocalStorage: boolean; // Toggle localStorage ON/OFF
  theme: 'light' | 'dark' | 'system';
  autoFormat: boolean; // Auto-format in formatter tools
  autoConvert: boolean; // Auto-convert in encoder/decoder tools
  autoGenerate: boolean; // Auto-generate in generator tools
  showLineNumbers: boolean;
  fontSize: 'small' | 'medium' | 'large';
  downloadFileType: 'txt' | 'inherit'; // Download as .txt or inherit file type (json->json, xml->xml)
  timeZone: string; // IANA zone for dates the home page box shows; '' = this device's zone
  dateFormat: 'iso' | 'long' | 'short' | 'us' | 'rfc' | 'unix';
}

export interface RecentItem {
  id: string;
  content: string;
  timestamp: number;
  toolType: string;
}

export interface FormatterState {
  input: string;
  output: string;
  indent: number;
  autoFormat: boolean;
}

export interface JsonFormatterState extends FormatterState {
  smartFormat: boolean;
}

export interface XmlFormatterState extends FormatterState {}

export interface YamlFormatterState extends FormatterState {}

export interface Json5FormatterState extends FormatterState {}

export interface SqlFormatterState extends FormatterState {
  dialect: 'mysql' | 'postgresql' | 'sqlite' | 'mssql';
}

export interface HtmlFormatterState extends FormatterState {}

export interface ConverterState {
  input: string;
  output: string;
}

export interface AppState {
  // Settings
  settings: AppSettings;
  updateSettings: (settings: Partial<AppSettings>) => void;

  // Recent items (per tool)
  recentItems: Record<string, RecentItem[]>;
  addRecentItem: (toolType: string, content: string) => void;
  clearRecentItems: (toolType: string) => void;

  // Tool-specific state (legacy - keeping for backwards compatibility)
  jsonFormatterInput: string;
  setJsonFormatterInput: (input: string) => void;

  xmlFormatterInput: string;
  setXmlFormatterInput: (input: string) => void;

  yamlFormatterInput: string;
  setYamlFormatterInput: (input: string) => void;

  // Formatter states
  jsonFormatterState: JsonFormatterState;
  setJsonFormatterState: (state: Partial<JsonFormatterState>) => void;

  xmlFormatterState: XmlFormatterState;
  setXmlFormatterState: (state: Partial<XmlFormatterState>) => void;

  yamlFormatterState: YamlFormatterState;
  setYamlFormatterState: (state: Partial<YamlFormatterState>) => void;

  json5FormatterState: Json5FormatterState;
  setJson5FormatterState: (state: Partial<Json5FormatterState>) => void;

  sqlFormatterState: SqlFormatterState;
  setSqlFormatterState: (state: Partial<SqlFormatterState>) => void;

  htmlFormatterState: HtmlFormatterState;
  setHtmlFormatterState: (state: Partial<HtmlFormatterState>) => void;

  // Converter states
  jsonToXmlState: ConverterState;
  setJsonToXmlState: (state: Partial<ConverterState>) => void;

  xmlToJsonState: ConverterState;
  setXmlToJsonState: (state: Partial<ConverterState>) => void;

  jsonToYamlState: ConverterState;
  setJsonToYamlState: (state: Partial<ConverterState>) => void;

  yamlToJsonState: ConverterState;
  setYamlToJsonState: (state: Partial<ConverterState>) => void;

  base64EncodeState: ConverterState;
  setBase64EncodeState: (state: Partial<ConverterState>) => void;

  base64DecodeState: ConverterState;
  setBase64DecodeState: (state: Partial<ConverterState>) => void;

  // Helpers
  clearAllData: () => void;
}

/* ============================================
   DEFAULT VALUES
============================================ */

const DEFAULT_SETTINGS: AppSettings = {
  useLocalStorage: false, // Privacy-first: OFF by default
  theme: 'system',
  autoFormat: true, // Auto-format enabled by default for formatters
  autoConvert: false, // Auto-convert disabled by default for converters
  autoGenerate: false, // Auto-generate disabled by default for generators
  showLineNumbers: true,
  fontSize: 'small',
  downloadFileType: 'txt', // Default to .txt for compatibility
  timeZone: '',
  dateFormat: 'iso',
};

const DEFAULT_FORMATTER_STATE: FormatterState = {
  input: '',
  output: '',
  indent: 2,
  autoFormat: true,
};

const DEFAULT_JSON_FORMATTER_STATE: JsonFormatterState = {
  ...DEFAULT_FORMATTER_STATE,
  smartFormat: true,
};

const DEFAULT_XML_FORMATTER_STATE: XmlFormatterState = {
  ...DEFAULT_FORMATTER_STATE,
};

const DEFAULT_YAML_FORMATTER_STATE: YamlFormatterState = {
  ...DEFAULT_FORMATTER_STATE,
};

const DEFAULT_JSON5_FORMATTER_STATE: Json5FormatterState = {
  ...DEFAULT_FORMATTER_STATE,
};

const DEFAULT_SQL_FORMATTER_STATE: SqlFormatterState = {
  ...DEFAULT_FORMATTER_STATE,
  dialect: 'mysql',
};

const DEFAULT_HTML_FORMATTER_STATE: HtmlFormatterState = {
  ...DEFAULT_FORMATTER_STATE,
};

const DEFAULT_CONVERTER_STATE: ConverterState = {
  input: '',
  output: '',
};

const INITIAL_STATE = {
  settings: DEFAULT_SETTINGS,
  recentItems: {},
  jsonFormatterInput: '',
  xmlFormatterInput: '',
  yamlFormatterInput: '',
  jsonFormatterState: DEFAULT_JSON_FORMATTER_STATE,
  xmlFormatterState: DEFAULT_XML_FORMATTER_STATE,
  yamlFormatterState: DEFAULT_YAML_FORMATTER_STATE,
  json5FormatterState: DEFAULT_JSON5_FORMATTER_STATE,
  sqlFormatterState: DEFAULT_SQL_FORMATTER_STATE,
  htmlFormatterState: DEFAULT_HTML_FORMATTER_STATE,
  jsonToXmlState: DEFAULT_CONVERTER_STATE,
  xmlToJsonState: DEFAULT_CONVERTER_STATE,
  jsonToYamlState: DEFAULT_CONVERTER_STATE,
  yamlToJsonState: DEFAULT_CONVERTER_STATE,
  base64EncodeState: DEFAULT_CONVERTER_STATE,
  base64DecodeState: DEFAULT_CONVERTER_STATE,
};

/* ============================================
   CONDITIONAL STORAGE
============================================ */

// Custom storage that respects useLocalStorage setting
const conditionalStorage = {
  getItem: (name: string): string | null => {
    try {
      const item = localStorage.getItem(name);
      if (!item) return null;

      const parsed = JSON.parse(item);

      // Check if localStorage is disabled
      if (parsed?.state?.settings?.useLocalStorage === false) {
        // Clear storage if user disabled it
        localStorage.removeItem(name);
        return null;
      }

      return item;
    } catch {
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      const parsed = JSON.parse(value);

      // Only persist if useLocalStorage is true
      if (parsed?.state?.settings?.useLocalStorage === true) {
        localStorage.setItem(name, value);
      } else {
        // Remove from localStorage if disabled
        localStorage.removeItem(name);
      }
    } catch {
      // If parsing fails, don't store
    }
  },
  removeItem: (name: string): void => {
    localStorage.removeItem(name);
  },
};

/* ============================================
   STORE
============================================ */

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      // Update settings
      updateSettings: (newSettings) => {
        set((state) => {
          const updatedSettings = { ...state.settings, ...newSettings };

          // If turning OFF localStorage, clear data immediately
          if (newSettings.useLocalStorage === false) {
            localStorage.removeItem('devswifttools-storage');
          }

          return { settings: updatedSettings };
        });
      },

      // Add recent item
      addRecentItem: (toolType, content) => {
        const state = get();

        // Only track recent items if localStorage is enabled
        if (!state.settings.useLocalStorage) {
          return;
        }

        set((state) => {
          const existing = state.recentItems[toolType] || [];
          const newItem: RecentItem = {
            id: Date.now().toString(),
            content,
            timestamp: Date.now(),
            toolType,
          };

          // Keep only last 10 items per tool
          const updated = [newItem, ...existing].slice(0, 10);

          return {
            recentItems: {
              ...state.recentItems,
              [toolType]: updated,
            },
          };
        });
      },

      // Clear recent items for a tool
      clearRecentItems: (toolType) => {
        set((state) => {
          const { [toolType]: _, ...rest } = state.recentItems;
          return { recentItems: rest };
        });
      },

      // JSON Formatter
      setJsonFormatterInput: (input) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          // Don't persist if localStorage is disabled
          set({ jsonFormatterInput: '' });
          return;
        }
        set({ jsonFormatterInput: input });
      },

      // XML Formatter
      setXmlFormatterInput: (input) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ xmlFormatterInput: '' });
          return;
        }
        set({ xmlFormatterInput: input });
      },

      // YAML Formatter
      setYamlFormatterInput: (input) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ yamlFormatterInput: '' });
          return;
        }
        set({ yamlFormatterInput: input });
      },

      // JSON Formatter State
      setJsonFormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ jsonFormatterState: DEFAULT_JSON_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          jsonFormatterState: { ...state.jsonFormatterState, ...newState },
        }));
      },

      // XML Formatter State
      setXmlFormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ xmlFormatterState: DEFAULT_XML_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          xmlFormatterState: { ...state.xmlFormatterState, ...newState },
        }));
      },

      // YAML Formatter State
      setYamlFormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ yamlFormatterState: DEFAULT_YAML_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          yamlFormatterState: { ...state.yamlFormatterState, ...newState },
        }));
      },

      // JSON5 Formatter State
      setJson5FormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ json5FormatterState: DEFAULT_JSON5_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          json5FormatterState: { ...state.json5FormatterState, ...newState },
        }));
      },

      // SQL Formatter State
      setSqlFormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ sqlFormatterState: DEFAULT_SQL_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          sqlFormatterState: { ...state.sqlFormatterState, ...newState },
        }));
      },

      // HTML Formatter State
      setHtmlFormatterState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ htmlFormatterState: DEFAULT_HTML_FORMATTER_STATE });
          return;
        }
        set((state) => ({
          htmlFormatterState: { ...state.htmlFormatterState, ...newState },
        }));
      },

      // JSON to XML Converter State
      setJsonToXmlState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ jsonToXmlState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          jsonToXmlState: { ...state.jsonToXmlState, ...newState },
        }));
      },

      // XML to JSON Converter State
      setXmlToJsonState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ xmlToJsonState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          xmlToJsonState: { ...state.xmlToJsonState, ...newState },
        }));
      },

      // JSON to YAML Converter State
      setJsonToYamlState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ jsonToYamlState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          jsonToYamlState: { ...state.jsonToYamlState, ...newState },
        }));
      },

      // YAML to JSON Converter State
      setYamlToJsonState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ yamlToJsonState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          yamlToJsonState: { ...state.yamlToJsonState, ...newState },
        }));
      },

      // Base64 Encode State
      setBase64EncodeState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ base64EncodeState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          base64EncodeState: { ...state.base64EncodeState, ...newState },
        }));
      },

      // Base64 Decode State
      setBase64DecodeState: (newState) => {
        const state = get();
        if (!state.settings.useLocalStorage) {
          set({ base64DecodeState: DEFAULT_CONVERTER_STATE });
          return;
        }
        set((state) => ({
          base64DecodeState: { ...state.base64DecodeState, ...newState },
        }));
      },

      // Clear all data
      clearAllData: () => {
        localStorage.removeItem('devswifttools-storage');
        set(INITIAL_STATE);
      },
    }),
    {
      name: 'devswifttools-storage',
      storage: createJSONStorage(() => conditionalStorage),
      partialize: (state) => {
        // Only persist if localStorage is enabled
        if (!state.settings.useLocalStorage) {
          return { settings: state.settings }; // Only persist settings
        }

        // Persist everything if enabled
        return state;
      },
    }
  )
);
