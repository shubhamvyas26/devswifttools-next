"use client";

import { useEffect, useRef } from "react";
import { EditorState, Compartment } from "@codemirror/state";
import { EditorView, highlightActiveLine, placeholder as cmPlaceholder } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { json, jsonParseLinter } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { yaml } from "@codemirror/lang-yaml";
import { linter, lintGutter } from "@codemirror/lint";
import { advancedSetup } from "@/lib/utils/editorSetup";
import { sql } from "@codemirror/lang-sql";
import { markdown } from "@codemirror/lang-markdown";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";

export type Language = "json" | "xml" | "yaml" | "sql" | "json5" | "markdown" | "html" | "css";

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: Language;
  readOnly?: boolean;
  userLinter?: boolean;
  hide?: boolean;
  placeholder?: string;
  /** Gives the parent the CodeMirror view, e.g. to insert text at the cursor. */
  onView?: (view: EditorView | null) => void;
}

const languageMap = {
  json: json(),
  xml: xml(),
  yaml: yaml(),
  sql: sql(),
  json5: json(),
  markdown: markdown(),
  html: html(),
  css: css(),
};

const jsonLinter = linter(jsonParseLinter());

// Colors come from the site tokens, so the editor follows the light and dark themes: keys, strings, literals, punctuation.
const worldTheme = [
  EditorView.theme({
    "&": { backgroundColor: "transparent", color: "var(--ink)", height: "100%" },
    ".cm-content": { caretColor: "var(--acc)", padding: "16px 0" },
    ".cm-cursor": { borderLeftColor: "var(--acc)", borderLeftWidth: "2px" },
    ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--faint)" },
    ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "color-mix(in srgb, var(--ink) 3%, transparent)" },
    "&.cm-focused": { outline: "none" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "var(--sel) !important" },
    ".cm-placeholder": { color: "var(--ph)" },
    ".cm-foldPlaceholder": { backgroundColor: "var(--raise-2)", border: "1px solid var(--line-2)", color: "var(--mute)" },
  }),
  syntaxHighlighting(HighlightStyle.define([
    { tag: [t.propertyName, t.keyword, t.tagName, t.heading], color: "var(--k)" },
    { tag: [t.string, t.attributeValue], color: "var(--s)" },
    { tag: [t.number, t.bool, t.null, t.atom], color: "var(--n)" },
    { tag: [t.punctuation, t.bracket, t.brace, t.squareBracket, t.angleBracket, t.comment], color: "var(--dim)" },
    { tag: t.attributeName, color: "var(--mute)" },
    { tag: t.strong, fontWeight: "700" },
    { tag: t.emphasis, fontStyle: "italic" },
  ])),
];

export default function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  userLinter = false,
  hide,
  placeholder = "",
  onView,
}: CodeEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const languageCompartmentRef = useRef(new Compartment());
  const readOnlyCompartmentRef = useRef(new Compartment());
  function putEditorOnFocus() {
    viewRef.current?.focus();
  }

  useEffect(() => {
    if (!editorRef.current) return;

    const extensions = [
      advancedSetup,
      languageCompartmentRef.current.of(languageMap[language]),
      worldTheme,
      ...(placeholder ? [cmPlaceholder(placeholder)] : []),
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
    onView?.(view);
    return () => {
      onView?.(null);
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
    <div className="w-full h-full" style={{ display: hide ? "none" : "block" }}>
      <div
        className="cm-host cursor-text"
        onClick={putEditorOnFocus}
        ref={editorRef}
      />
    </div>
  );
}
