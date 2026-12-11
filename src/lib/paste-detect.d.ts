export interface View { id: string; label: string; text?: string; html?: string; image?: string; frame?: string }
export interface FormatInfo { label: string; tool: string; name: string }
declare const DST: {
  detect(raw: string): string;
  codeLang(raw: string): string | null;
  transform(fmt: string, raw: string, opts?: { file?: boolean; lang?: string }): Promise<{ views: View[]; error?: undefined } | { error: string; views?: undefined }>;
  FORMATS: Record<string, FormatInfo>;
  esc(s: string): string;
};
export default DST;
