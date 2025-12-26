'use client';

import { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import { EditorView, highlightActiveLine } from "@codemirror/view";
import { json, jsonParseLinter } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";
import { linter, lintGutter } from "@codemirror/lint";
import { advancedSetup } from '@/lib/utils/editorSetup';
import { lightTheme, darkTheme } from "@/styles/codemirror-theme";
import { useTheme } from 'next-themes';

type Language = "json" | "xml" | "yaml" | "sql" | "json5";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: Language;
  readOnly?: boolean;
  userLinter?: boolean;
  hide?: boolean;
}

const languageMap = {
  json: json(),
  xml: xml(),
  yaml: yaml(),
};

const jsonLinter = linter(jsonParseLinter());

export default function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  userLinter = false,
  hide
}: CodeEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());
  const themeCompartmentRef = useRef(new Compartment());
  const readOnlyCompartmentRef = useRef(new Compartment());
  const { resolvedTheme } = useTheme();
  const isDarkMode = resolvedTheme === 'dark';
  function putEditorOnFocus() {
    viewRef.current?.focus();
  }

  useEffect(() => {
    if (!editorRef.current) return;

    const extensions = [
      advancedSetup,
      languageCompartmentRef.current.of(languageMap[language]),
      themeCompartmentRef.current.of(isDarkMode ? darkTheme : lightTheme),
      readOnlyCompartmentRef.current.of(EditorState.readOnly.of(readOnly)),
      EditorView.lineWrapping,
    ];
    if (userLinter) {
      if (language === "json") {
        extensions.push(jsonLinter);
      }
      extensions.push(lintGutter());
    }

    if (!readOnly) {
      extensions.push(
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChange(update.state.doc.toString());
          }
        }),
      );
      extensions.push(highlightActiveLine());
    }

    const state = EditorState.create({
      doc: value,
      extensions,
    });

    const view = new EditorView({
      state,
      parent: editorRef.current,
    });

    viewRef.current = view;
    return () => {
      view.destroy();
    };
  }, []);

  // Update value when prop changes
  useEffect(() => {
    if (viewRef.current) {
      const currentValue = viewRef.current.state.doc.toString();
      if (currentValue !== value) {
        viewRef.current.dispatch({
          changes: {
            from: 0,
            to: currentValue.length,
            insert: value,
          },
        });
      }
    }
  }, [value]);

  // Update theme
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: themeCompartmentRef.current.reconfigure(
          isDarkMode ? darkTheme : lightTheme,
        ),
      });
    }
  }, [isDarkMode]);

  // Update language
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: languageCompartmentRef.current.reconfigure(
          languageMap[language],
        ),
      });
    }
  }, [language]);

  // Update readonly state
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: readOnlyCompartmentRef.current.reconfigure(
          EditorState.readOnly.of(readOnly),
        ),
      });
    }
  }, [readOnly]);

  return (
    <div className="w-full h-full max-h-[calc(100vh-240px)]" style={{ display: hide ? 'none' : 'block' }}>
      <div
        className="w-full text-sm h-screen font-mono px-2"
        onClick={putEditorOnFocus}
        ref={editorRef}
      />
    </div>
  );
}
