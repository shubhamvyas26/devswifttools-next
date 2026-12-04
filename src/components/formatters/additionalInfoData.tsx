import { RefreshCcw, Wand2, ShieldCheck, Zap, Copy, LucideIcon } from "lucide-react"

export interface AdditionalInfoItem {
    title: string;
    description: string;
    icon: LucideIcon;
    iconColor: string;
}

export const jsonAdditionalInfo: AdditionalInfoItem[] = [
    {
        title: "Auto-Format",
        description: "Beautify messy JSON instantly with customizable indentation and standardized key sorting logic.",
        icon: RefreshCcw,
        iconColor: "text-blue-600 dark:text-blue-400"
    },
    {
        title: "Smart Detect",
        description: "Deep-detects and recursively formats JSON strings nested inside other objects automatically.",
        icon: Wand2,
        iconColor: "text-purple-600 dark:text-purple-400"
    },
    {
        title: "Strict Validation",
        description: "Syntax is checked as you type, and the parser's error message tells you what broke.",
        icon: ShieldCheck,
        iconColor: "text-cyan-600 dark:text-cyan-400"
    },
    {
        title: "Stays in this tab",
        description: "Formatting runs as JavaScript in your browser. Nothing is uploaded, so private payloads stay on your machine.",
        icon: Zap,
        iconColor: "text-amber-600 dark:text-amber-400"
    },
    {
        title: "Quick Export",
        description: "Toggle between minified or pretty-printed output and copy to clipboard in a single tap.",
        icon: Copy,
        iconColor: "text-emerald-600 dark:text-emerald-400"
    }
]

export const xmlAdditionalInfo: AdditionalInfoItem[] = [
  {
    title: "Auto-Format",
    description: "Beautify XML with configurable indentation, normalized structure, and clean tag alignment.",
    icon: RefreshCcw,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Smart Normalize",
    description: "Safely normalizes whitespace and nested structures without altering XML semantics.",
    icon: Wand2,
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    title: "Strict Validation",
    description: "Detects malformed XML with precise line and column feedback for faster debugging.",
    icon: ShieldCheck,
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "High Performance",
    description: "Handles large XML documents efficiently using browser-native parsing.",
    icon: Zap,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Quick Export",
    description: "Instantly switch between formatted or compact XML and copy output with one click.",
    icon: Copy,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
]

export const yamlAdditionalInfo: AdditionalInfoItem[] = [
  {
    title: "Clean Formatting",
    description: "Beautify YAML with consistent indentation while preserving structure and readability.",
    icon: RefreshCcw,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Smart Reformat",
    description: "Normalizes complex YAML structures into a clean, human-readable format automatically.",
    icon: Wand2,
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    title: "Strict Validation",
    description: "Detects syntax errors with exact line and column information for quick fixes.",
    icon: ShieldCheck,
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "Format Conversion",
    description: "Seamlessly convert YAML to JSON and back without losing data integrity.",
    icon: Zap,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Quick Export",
    description: "Copy formatted or compact YAML output instantly for configs and pipelines.",
    icon: Copy,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
]

export const json5AdditionalInfo: AdditionalInfoItem[] = [
  {
    title: "Flexible Formatting",
    description: "Beautify JSON5 with support for comments, trailing commas, and relaxed syntax.",
    icon: RefreshCcw,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Smart Parsing",
    description: "Understands modern JSON5 features and formats them into clean, standard output.",
    icon: Wand2,
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    title: "Syntax Validation",
    description: "Validates JSON5 with detailed error reporting for safer configuration files.",
    icon: ShieldCheck,
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "Fast Processing",
    description: "Processes large JSON5 files instantly using in-browser parsing.",
    icon: Zap,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Quick Export",
    description: "Convert JSON5 to standard JSON or copy formatted output in one click.",
    icon: Copy,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
]
export const sqlAdditionalInfo: AdditionalInfoItem[] = [
  {
    title: "Query Formatting",
    description: "Beautify SQL queries with consistent indentation, keyword casing, and clause alignment.",
    icon: RefreshCcw,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Smart Layout",
    description: "Automatically restructures complex queries for improved readability and maintenance.",
    icon: Wand2,
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    title: "Syntax Awareness",
    description: "Highlights invalid or malformed SQL patterns to help prevent runtime errors.",
    icon: ShieldCheck,
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "Instant Results",
    description: "Formats large SQL scripts instantly with zero backend dependency.",
    icon: Zap,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Quick Export",
    description: "Copy formatted or compact SQL output instantly for sharing or execution.",
    icon: Copy,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
]

export const htmlAdditionalInfo: AdditionalInfoItem[] = [
  {
    title: "Code Formatting",
    description: "Beautify HTML with proper indentation, tag alignment, and consistent structure.",
    icon: RefreshCcw,
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  {
    title: "Smart Cleanup",
    description: "Automatically fixes common HTML issues and normalizes tag casing and attributes.",
    icon: Wand2,
    iconColor: "text-purple-600 dark:text-purple-400",
  },
  {
    title: "Syntax Validation",
    description: "Detects unclosed tags, invalid nesting, and malformed HTML for quick fixes.",
    icon: ShieldCheck,
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  {
    title: "Fast Processing",
    description: "Formats large HTML documents instantly using browser-native parsing.",
    icon: Zap,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  {
    title: "Quick Export",
    description: "Copy formatted or minified HTML output instantly for web development.",
    icon: Copy,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
]
