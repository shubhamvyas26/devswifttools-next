"use client";
import React, { ReactNode } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/cjs/styles/prism'
import { useTheme } from 'next-themes';

interface CustomSyntaxHighlighterProps {
    children: string;
    language: string;
    className?: string;
}

const transparentOneDark = {
  ...oneDark,
  'pre[class*="language-"]': {
    ...oneDark['pre[class*="language-"]'],
    background: 'transparent',
  },
  'code[class*="language-"]': {
    ...oneDark['code[class*="language-"]'],
    background: 'transparent',
  },
}

const transparentOneLight = {
  ...oneLight,
  'pre[class*="language-"]': {
    ...oneLight['pre[class*="language-"]'],
    background: 'transparent',
  },
  'code[class*="language-"]': {
    ...oneLight['code[class*="language-"]'],
    background: 'transparent',
  },
}



export const CustomSyntaxHighlighter: React.FC<CustomSyntaxHighlighterProps> = ({
    children,
    language = 'typescript',
    className = '',
}) => {

    const { resolvedTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);
    // Dark until mounted so server and first client render match; then follow the site theme.
    const style = mounted && resolvedTheme === 'light' ? transparentOneLight : transparentOneDark;

    return (
        <SyntaxHighlighter
          language={language}
          style={style}
          customStyle={{
            background: 'transparent',
            fontSize: '12.5px',
            lineHeight: '1.7',
            margin: 0,
            padding: '14px',
            maxHeight: 520,
            overflow: 'auto',
            fontFamily: 'var(--mono)',
          }}
          PreTag="div"
        >
          {children}
        </SyntaxHighlighter>
    );
};