import YAML from 'yaml'

/* ---------------------------------- */
/* Types */
/* ---------------------------------- */

export interface YamlOptions {
  indent: number
  lineWidth: number | null
  blockSequenceAsBlock: boolean
  minFlowString: boolean
  descending: boolean
}

export interface FormatResult {
  output: string | null
  isValid: boolean
  message: string | null
  line: number | null
  column: number | null
}

export interface ErrorDetails {
  isValid: false
  message: string
  line: number | null
  column: number | null
}

export interface SuccessDetails {
  isValid: true
  message: string
}

export type ValidationDetail = ErrorDetails | SuccessDetails

/* ---------------------------------- */
/* Defaults */
/* ---------------------------------- */

const VALIDATE_SUCCESS_MSG = '✓ Valid YAML'

export class YamlFormatter {
  public static defaultOptions: YamlOptions = {
    indent: 2,
    lineWidth: 0,
    blockSequenceAsBlock: true,
    minFlowString: false,
    descending: false,
  }

  /* ---------------------------------- */
  /* Core Pipeline */
  /* ---------------------------------- */

  private static process(
    input: string,
    options: Partial<YamlOptions> | undefined,
    operation: 'format' | 'compact' | 'validate' | 'sort'
  ): FormatResult {
    try {
      const parsed = YAML.parse(input)

      if (operation === 'validate') {
        return {
          output: input,
          isValid: true,
          message: VALIDATE_SUCCESS_MSG,
          line: null,
          column: null,
        }
      }

      let value = parsed

      if (operation === 'sort') {
        value = this.sortKeys(parsed, options?.descending ?? false)
      }

      const config = { ...this.defaultOptions, ...options }

      const output = YAML.stringify(value, {
        indent: operation === 'compact' ? 2 : config.indent,
        lineWidth: config.lineWidth ?? undefined,
        collectionStyle:
          config.blockSequenceAsBlock === false ? 'flow' : 'block',
        minContentWidth: config.minFlowString ? 0 : undefined,
      }).trim()

      return {
        output,
        isValid: true,
        message:
          operation === 'compact'
            ? 'YAML compacted successfully.'
            : operation === 'sort'
            ? 'YAML keys sorted successfully.'
            : `YAML formatted with ${config.indent} spaces.`,
        line: null,
        column: null,
      }
    } catch (err: any) {
      return this.formatError(err)
    }
  }

  /* ---------------------------------- */
  /* Public APIs */
  /* ---------------------------------- */

  public static format(
    input: string,
    options: Partial<YamlOptions> = {}
  ): FormatResult {
    return this.process(input, options, 'format')
  }

  public static compact(input: string): FormatResult {
    return this.process(input, undefined, 'compact')
  }

  public static validate(input: string): FormatResult {
    return this.process(input, undefined, 'validate')
  }

  public static sort(
    input: string,
    options: Partial<YamlOptions> = {}
  ): FormatResult {
    return this.process(input, options, 'sort')
  }

  public static getErrorDetails(input: string): ValidationDetail {
    const result = this.validate(input)

    if (result.isValid) {
      return { isValid: true, message: result.message ?? VALIDATE_SUCCESS_MSG }
    }

    return {
      isValid: false,
      message: result.message || 'Invalid YAML',
      line: result.line,
      column: result.column,
    }
  }

  /* ---------------------------------- */
  /* Helpers */
/* ---------------------------------- */

  private static sortKeys(value: any, descending: boolean): any {
    if (Array.isArray(value)) {
      return value.map(v => this.sortKeys(v, descending))
    }

    if (value !== null && typeof value === 'object') {
      const keys = Object.keys(value).sort()
      if (descending) keys.reverse()

      const result: Record<string, any> = {}
      for (const key of keys) {
        result[key] = this.sortKeys(value[key], descending)
      }
      return result
    }

    return value
  }

  private static formatError(err: any): FormatResult {
    const message = err.message
      ? err.message.split('\n')[0]
      : 'Invalid YAML'

    const line = err.linePos?.start?.line ?? null
    const column = err.linePos?.start?.col ?? null

    return {
      output: null,
      isValid: false,
      message:
        line || column
          ? `Error at Line ${line}, Column ${column}: ${message}`
          : message,
      line,
      column,
    }
  }
}

/* ---------------------------------- */
/* Simple API (matches JSON formatter interface) */
/* ---------------------------------- */

export interface SimpleFormatResult {
  success: boolean;
  output: string;
  error?: string;
}

export function beautifyYAML(input: string, indent: number = 2): SimpleFormatResult {
  const result = YamlFormatter.format(input, { indent });
  return {
    success: result.isValid,
    output: result.output || input,
    error: result.message || undefined,
  };
}

export function minifyYAML(input: string): SimpleFormatResult {
  const result = YamlFormatter.compact(input);
  return {
    success: result.isValid,
    output: result.output || input,
    error: result.message || undefined,
  };
}

export function validateYAML(input: string): SimpleFormatResult {
  const result = YamlFormatter.validate(input);
  return {
    success: result.isValid,
    output: result.isValid ? '✓ Valid YAML' : input,
    error: result.message || undefined,
  };
}

export function sortYAML(input: string, indent: number = 2, descending: boolean = false): SimpleFormatResult {
  const result = YamlFormatter.sort(input, { indent, descending });
  return {
    success: result.isValid,
    output: result.output || input,
    error: result.message || undefined,
  };
}
