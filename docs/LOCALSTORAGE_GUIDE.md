# localStorage System Guide

## Overview

The application uses **Zustand** with conditional persistence middleware to manage localStorage. The system respects a user-controlled toggle in settings that enables/disables data persistence across the entire application.

## Key Principle

**Privacy-first approach:** localStorage is **disabled by default**. Users must explicitly enable it in settings.

## How It Works

### 1. The Toggle Setting

Located in `/src/lib/store/appStore.ts`:

```typescript
export interface AppSettings {
  useLocalStorage: boolean; // Default: false
  theme: 'light' | 'dark' | 'system';
  autoFormat: boolean;
  showLineNumbers: boolean;
  fontSize: 'small' | 'medium' | 'large';
}
```

### 2. Conditional Storage

The store only persists data when `useLocalStorage` is `true`:

```typescript
const conditionalStorage = {
  getItem: (name: string): string | null => {
    const item = localStorage.getItem(name);
    if (!item) return null;
    const parsed = JSON.parse(item);

    // If toggle is OFF, clear storage and return null
    if (parsed?.state?.settings?.useLocalStorage === false) {
      localStorage.removeItem(name);
      return null;
    }
    return item;
  },

  setItem: (name: string, value: string): void => {
    const parsed = JSON.parse(value);

    // Only persist if toggle is ON
    if (parsed?.state?.settings?.useLocalStorage === true) {
      localStorage.setItem(name, value);
    } else {
      localStorage.removeItem(name);
    }
  }
};
```

### 3. Automatic Clearing

When the toggle is disabled:
- All existing data is immediately cleared
- No new data will be saved until toggle is re-enabled

## For Tool Developers

### Adding a New Tool with localStorage

Follow this pattern when creating a new tool:

#### Step 1: Define State Interface

In `/src/lib/store/appStore.ts`, add your tool's state:

```typescript
export interface AppStore {
  settings: AppSettings;

  // Your tool state
  myToolData: {
    input: string;
    output: string;
    someOption: boolean;
  };

  // ... other tools
}
```

#### Step 2: Create Setter Method

Add a setter that checks the toggle:

```typescript
export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,

      myToolData: {
        input: '',
        output: '',
        someOption: false,
      },

      // Setter for your tool
      setMyToolData: (data: Partial<AppStore['myToolData']>) => {
        const { settings } = get();

        // Only update if localStorage is enabled
        if (settings.useLocalStorage) {
          set((state) => ({
            myToolData: { ...state.myToolData, ...data },
          }));
        }
      },

      // ... other methods
    }),
    {
      name: 'devswift-storage',
      storage: conditionalStorage,
      partialize: (state) =>
        state.settings.useLocalStorage
          ? state
          : { settings: state.settings },
    }
  )
);
```

#### Step 3: Use in Component

```typescript
'use client';

import { useAppStore } from '@/lib/store/appStore';

export default function MyToolPage() {
  const { myToolData, setMyToolData, settings } = useAppStore();

  const handleInputChange = (value: string) => {
    setMyToolData({ input: value });
  };

  return (
    <div>
      {!settings.useLocalStorage && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded">
          <p className="text-sm text-yellow-800">
            💡 Enable localStorage in settings to persist your data
          </p>
        </div>
      )}

      <textarea
        value={myToolData.input}
        onChange={(e) => handleInputChange(e.target.value)}
      />
    </div>
  );
}
```

### Best Practices

1. **Always check the toggle in setters:**
   ```typescript
   if (settings.useLocalStorage) {
     set((state) => ({ ... }));
   }
   ```

2. **Provide user feedback:**
   Show a notice when localStorage is disabled so users know data won't persist.

3. **Use partial updates:**
   ```typescript
   setMyToolData({ input: newValue }); // Only update what changed
   ```

4. **Don't duplicate state:**
   If data should persist, use Zustand store. Don't use `useState` for persistent data.

5. **Test both modes:**
   - Test with `useLocalStorage: true` (data should persist on reload)
   - Test with `useLocalStorage: false` (data should NOT persist on reload)

## User Controls

### Settings Panel

Located at `/settings`, users can:
- Toggle localStorage ON/OFF
- View privacy notice
- Clear all stored data manually

### Clearing Data

Two ways to clear data:

1. **Disable toggle:** Automatically clears all data except settings
2. **"Clear All Data" button:** Manually clears everything (requires confirmation)

## Storage Structure

localStorage key: `devswift-storage`

```json
{
  "state": {
    "settings": {
      "useLocalStorage": true,
      "theme": "system",
      "autoFormat": true,
      "showLineNumbers": true,
      "fontSize": "medium"
    },
    "jsonFormatterData": { ... },
    "myToolData": { ... }
  },
  "version": 0
}
```

## Existing Tools Reference

### JSON Formatter Example

```typescript
jsonFormatterData: {
  input: '',
  output: '',
  error: null,
  isFormatted: false,
},

setJsonFormatterData: (data: Partial<AppStore['jsonFormatterData']>) => {
  const { settings } = get();
  if (settings.useLocalStorage) {
    set((state) => ({
      jsonFormatterData: { ...state.jsonFormatterData, ...data },
    }));
  }
},
```

### XML Formatter Example

```typescript
xmlFormatterData: {
  input: '',
  output: '',
  error: null,
  indentSize: 2,
},

setXmlFormatterData: (data: Partial<AppStore['xmlFormatterData']>) => {
  const { settings } = get();
  if (settings.useLocalStorage) {
    set((state) => ({
      xmlFormatterData: { ...state.xmlFormatterData, ...data },
    }));
  }
},
```

## Troubleshooting

### Data not persisting?

1. Check if toggle is enabled: Go to `/settings` and verify "Use localStorage" is checked
2. Open browser DevTools > Application > Local Storage
3. Look for key `devswift-storage`
4. Verify `state.settings.useLocalStorage` is `true`

### Data persisting when it shouldn't?

1. Check your setter - does it check `settings.useLocalStorage`?
2. Make sure you're using the store setter, not `localStorage.setItem()` directly
3. Verify `partialize` function includes your tool's data

### Toggle not working?

1. Check browser console for errors
2. Verify `updateSettings()` is called when toggle changes
3. Test in incognito mode (rules out browser extension conflicts)

## Migration from React App

If migrating a tool from the React app (`/frontend`):

1. **Don't copy localStorage logic from React app** - use Zustand store instead
2. **Replace `useState` with store state** for persistent data
3. **Replace custom hooks** with `useAppStore()` hook
4. **Update setter calls** to use store setters
5. **Remove direct `localStorage` API calls**

### Before (React app):

```typescript
const [input, setInput] = useState('');

useEffect(() => {
  const saved = localStorage.getItem('myTool-input');
  if (saved) setInput(saved);
}, []);

useEffect(() => {
  localStorage.setItem('myTool-input', input);
}, [input]);
```

### After (Next.js app):

```typescript
const { myToolData, setMyToolData } = useAppStore();

const handleChange = (value: string) => {
  setMyToolData({ input: value });
};
```

## Summary

- **Store:** `/src/lib/store/appStore.ts` - Central state management
- **Settings UI:** `/src/components/settings/SettingsPanel.tsx`
- **Default:** localStorage disabled (privacy-first)
- **Pattern:** Always check toggle in setters
- **Automatic:** Data cleared when toggle disabled
- **Simple:** Use `useAppStore()` hook in components
