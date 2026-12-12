export interface View { id: string; label: string; text?: string; html?: string; image?: string; frame?: string }
export interface FormatInfo { label: string; tool: string; name: string }
declare const DST: {
  detect(raw: string): string;
  parseDate(raw: string): Date | null;
  codeLang(raw: string): string | null;
  transform(fmt: string, raw: string, opts?: { file?: boolean; lang?: string; tz?: string; dateFmt?: string }): Promise<{ views: View[]; note?: string; error?: undefined } | { error: string; views?: undefined; note?: undefined }>;
  zoned(d: Date, tz?: string, fmt?: string): string;
  DATE_FORMATS: Record<string, string>;
  FORMATS: Record<string, FormatInfo>;
  esc(s: string): string;
};
export default DST;
