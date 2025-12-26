import YAML from 'yaml'

/**
 * Configuration options for the YAML formatter.
 * These correspond to configuration options available in the 'yaml' library.
 */
export interface YamlOptions {
  /** Number of spaces for indentation (typically 2 or 4). */
  indent: number
  /** Maximum line width for wrapping scalars (null/0 for no wrapping). */
  lineWidth: number | null
  /** Whether to use block style (true) or flow style (false) for sequences (lists). */
  blockSequenceAsBlock: boolean
  /** Whether to use quoted strings when possible. */
  minFlowString: boolean
}

/**
 * Interface for the result of a formatting or parsing operation.
 */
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

// YamlFormatter.ts (Configurable)

const VALIDATE_SUCCESS_MSG = 'Input is valid YAML.';

export class YamlFormatter {

  /**
   * Provides default settings suitable for a UI config tab.
   */
  public static defaultOptions: YamlOptions = {
    indent: 2,
    lineWidth: 80, // Standard line width
    blockSequenceAsBlock: true, // Use '-' style lists instead of flow '[a, b]'
    minFlowString: false, // Don't try to minimize quoting strings
  }

  // --- Internal Processing Method ---

  private static process(
    input: string, 
    options: Partial<YamlOptions> | undefined, 
    operation: 'format' | 'minify' | 'validate'
  ): FormatResult {
    try {
      // Step 1: Parse (Validation)
      const parsed = YAML.parse(input);

      // --- Formatting Configuration ---
      let config: Partial<YamlOptions> = options || {};
      
      // Determine indentation based on operation type
      let indent: number | undefined;
      if (operation === 'minify') {
        // Minify: Use a minimal indent (or undefined) to force flow style
        indent = undefined;
        // Also force flow style for sequences/mappings during minification
        config = { ...config, blockSequenceAsBlock: false }; 
      } else {
        // Format/Validate: Use user-defined indent or default
        indent = config.indent ?? YamlFormatter.defaultOptions.indent;
      }
      
      // Step 2: Stringify (Formatting/Minifying)
      const stringifyOptions: any = {
        lineWidth: config.lineWidth ?? YamlFormatter.defaultOptions.lineWidth,
        // Override flow style for sequences
        collectionStyle: config.blockSequenceAsBlock === false ? 'flow' : 'block',
        // Example of passing other options
        minContentFlow: config.minFlowString,
      };

      if (indent !== undefined) {
        stringifyOptions.indent = indent;
      }

      const output = YAML.stringify(parsed, stringifyOptions);
      
      // --- Success Messaging ---
      let message;
      if (operation === 'format') message = `Input is valid and formatted with ${indent} spaces.`;
      else if (operation === 'minify') message = 'Input is valid and minified successfully.';
      else message = VALIDATE_SUCCESS_MSG;

      return {
        output,
        isValid: true,
        message,
        line: null,
        column: null,
      };

    } catch (err: any) {
      // Step 3: Error Handling and Positional Extraction (VALIDATOR LOGIC)

      const errorMsg = err.message ? err.message.split('\n')[0] : 'Unknown parsing error.';
      const line = err.linePos?.start?.line ?? null;
      const column = err.linePos?.start?.col ?? null;
      
      let finalMessage = `Error at`;
      if (line) finalMessage += ` Line ${line}`;
      if (column) finalMessage += `, Column ${column}`;
      finalMessage += `: ${errorMsg}`;

      return {
        output: null,
        isValid: false,
        message: finalMessage,
        line,
        column,
      };
    }
  }
  
  // --- Public Formatting Methods ---

  /**
   * Parses and formats (beautifies) the YAML input using configurable options.
   * @param input The YAML string.
   * @param options The user-defined formatting options from the configuration tabs.
   */
  public static format(input: string, options: Partial<YamlOptions> = {}): FormatResult {
    return this.process(input, options, 'format');
  }

  /**
   * Parses and minifies the YAML input (uses hardcoded options for compactness).
   */
  public static minify(input: string): FormatResult {
    // Note: Minify ignores user options and uses internal settings for maximum compression
    return this.process(input, undefined, 'minify'); 
  }

  // --- Public Validation Methods (Unchanged) ---
  
  public static validate(input: string): FormatResult {
    const result = this.process(input, undefined, 'validate');
    
    return {
        ...result,
        output: result.isValid ? input : null,
        message: result.isValid ? VALIDATE_SUCCESS_MSG : result.message,
    };
  }

  public static getErrorDetails(input: string): ValidationDetail {
    const result = this.validate(input);
    
    if (result.isValid) {
      return { isValid: true, message: result.message ?? VALIDATE_SUCCESS_MSG };
    } else {
      return {
        isValid: false,
        message: result.message || 'Validation failed with an unknown error.',
        line: result.line,
        column: result.column,
      } as ErrorDetails;
    }
  }
}

export type ValidationDetail = ErrorDetails | SuccessDetails;