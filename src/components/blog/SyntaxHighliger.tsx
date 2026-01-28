"use client";
import { useTheme } from 'next-themes';
import React, { ReactNode } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/cjs/styles/prism'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'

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

    React.useEffect(() => {
        setMounted(true);
    }, []);

    // Use light theme as default for SSR to match initial render
    const style = mounted && resolvedTheme === 'dark' ? transparentOneDark : transparentOneLight;

    return (
        <SyntaxHighlighter
          language={language}
          style={style}
          customStyle={{
            background: 'transparent',
            fontSize: '0.75rem', // 15px - more compact than text-lg
            lineHeight: '1.5', // More compact line height
            margin: 0,
            padding: '1.5rem', // Reduced padding
          }}
          PreTag="div"
        >
          {children}
        </SyntaxHighlighter>
    );
};