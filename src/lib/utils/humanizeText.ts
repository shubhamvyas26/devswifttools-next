export interface HumanizeOptions {
  tone: 'natural' | 'formal' | 'casual' | 'friendly';
  complexity: number; // 1-10 scale
  variability: number; // 1-10 scale for sentence structure variation
}

export interface HumanizeResult {
  success: boolean;
  output: string;
  error?: string;
  stats?: {
    originalWords: number;
    humanizedWords: number;
    sentencesModified: number;
  };
}

/**
 * Humanize AI-generated text by making it sound more natural and conversational
 */
export function humanizeText(
  input: string,
  options: HumanizeOptions = { tone: 'natural', complexity: 5, variability: 5 }
): HumanizeResult {
  try {
    if (!input.trim()) {
      return {
        success: false,
        output: '',
        error: 'Please provide some text to humanize',
      };
    }

    let text = input;
    const originalWords = countWords(text);
    let sentencesModified = 0;

    // Step 1: Add contractions based on tone
    if (options.tone === 'casual' || options.tone === 'friendly') {
      const contractionResult = addContractions(text);
      text = contractionResult.text;
      sentencesModified += contractionResult.modified;
    }

    // Step 2: Reduce formality
    if (options.tone !== 'formal') {
      const formalityResult = reduceFormal(text, options.tone);
      text = formalityResult.text;
      sentencesModified += formalityResult.modified;
    }

    // Step 3: Vary sentence structure
    if (options.variability > 5) {
      const variationResult = varySentenceStructure(text, options.variability);
      text = variationResult.text;
      sentencesModified += variationResult.modified;
    }

    // Step 4: Simplify or complexify based on complexity setting
    if (options.complexity < 5) {
      const simplifyResult = simplifyLanguage(text, options.complexity);
      text = simplifyResult.text;
      sentencesModified += simplifyResult.modified;
    } else if (options.complexity > 7) {
      const complexifyResult = addDepth(text);
      text = complexifyResult.text;
      sentencesModified += complexifyResult.modified;
    }

    // Step 5: Remove AI patterns
    const patternResult = removeAIPatterns(text);
    text = patternResult.text;
    sentencesModified += patternResult.modified;

    // Step 6: Add natural transitions
    if (options.tone === 'friendly' || options.tone === 'casual') {
      const transitionResult = addNaturalTransitions(text);
      text = transitionResult.text;
      sentencesModified += transitionResult.modified;
    }

    // Step 7: Fix spacing and punctuation
    text = normalizeSpacing(text);

    const humanizedWords = countWords(text);

    return {
      success: true,
      output: text.trim(),
      stats: {
        originalWords,
        humanizedWords,
        sentencesModified,
      },
    };
  } catch (error) {
    return {
      success: false,
      output: input,
      error: error instanceof Error ? error.message : 'Failed to humanize text',
    };
  }
}

/**
 * Add contractions to make text more conversational
 */
function addContractions(text: string): { text: string; modified: number } {
  let modified = 0;
  const contractions: Record<string, string> = {
    'do not': "don't",
    'does not': "doesn't",
    'did not': "didn't",
    'will not': "won't",
    'would not': "wouldn't",
    'should not': "shouldn't",
    'could not': "couldn't",
    'cannot': "can't",
    'can not': "can't",
    'is not': "isn't",
    'are not': "aren't",
    'was not': "wasn't",
    'were not': "weren't",
    'have not': "haven't",
    'has not': "hasn't",
    'had not': "hadn't",
    'will have': "will've",
    'would have': "would've",
    'should have': "should've",
    'could have': "could've",
    'I am': "I'm",
    'you are': "you're",
    'we are': "we're",
    'they are': "they're",
    'it is': "it's",
    'that is': "that's",
    'there is': "there's",
    'I will': "I'll",
    'you will': "you'll",
    'we will': "we'll",
    'they will': "they'll",
    'I would': "I'd",
    'you would': "you'd",
    'we would': "we'd",
    'they would': "they'd",
  };

  Object.entries(contractions).forEach(([full, contracted]) => {
    const regex = new RegExp(`\\b${full}\\b`, 'gi');
    const newText = text.replace(regex, (match) => {
      modified++;
      // Preserve original capitalization
      return match[0] === match[0].toUpperCase()
        ? contracted.charAt(0).toUpperCase() + contracted.slice(1)
        : contracted;
    });
    text = newText;
  });

  return { text, modified };
}

/**
 * Reduce formal language to more casual alternatives
 */
function reduceFormal(text: string, tone: string): { text: string; modified: number } {
  let modified = 0;
  const replacements: Record<string, string> = tone === 'casual' || tone === 'friendly' ? {
    'utilize': 'use',
    'commence': 'start',
    'terminate': 'end',
    'implement': 'use',
    'facilitate': 'help',
    'endeavor': 'try',
    'ascertain': 'find out',
    'obtain': 'get',
    'purchase': 'buy',
    'require': 'need',
    'assist': 'help',
    'regarding': 'about',
    'concerning': 'about',
    'therefore': 'so',
    'furthermore': 'also',
    'subsequently': 'then',
    'approximately': 'about',
    'in order to': 'to',
    'due to the fact that': 'because',
    'at this point in time': 'now',
    'in the event that': 'if',
    'for the purpose of': 'to',
    'with regard to': 'about',
    'in accordance with': 'following',
    'prior to': 'before',
    'subsequent to': 'after',
  } : {
    'utilize': 'use',
    'commence': 'begin',
    'in order to': 'to',
    'due to the fact that': 'because',
    'at this point in time': 'now',
    'in the event that': 'if',
  };

  Object.entries(replacements).forEach(([formal, casual]) => {
    const regex = new RegExp(`\\b${formal}\\b`, 'gi');
    const newText = text.replace(regex, (match) => {
      modified++;
      // Preserve original capitalization
      return match[0] === match[0].toUpperCase()
        ? casual.charAt(0).toUpperCase() + casual.slice(1)
        : casual;
    });
    text = newText;
  });

  return { text, modified };
}

/**
 * Vary sentence structure to avoid monotony while preserving newlines
 */
function varySentenceStructure(text: string, variability: number): { text: string; modified: number } {
  let modified = 0;

  // Split by any newline pattern and preserve the delimiters
  const parts = text.split(/(\n+)/);

  const processedParts = parts.map(part => {
    // If it's just newlines, keep them as-is
    if (/^\n+$/.test(part)) {
      return part;
    }

    // Process text parts
    const sentences = part.match(/[^.!?]+[.!?]+/g) || [];

    if (sentences.length < 2) {
      return part;
    }

    // Add occasional sentence starters for variety
    const starters = ['Well,', 'So,', 'Plus,', 'Also,', 'And', 'But', 'However,', 'In fact,', 'Actually,'];
    const probability = variability / 20; // 0.5 at max variability

    const variedSentences = sentences.map((sentence, i) => {
      // Skip first sentence and apply probability
      if (i > 0 && Math.random() < probability && !sentence.trim().match(/^(Well|So|Plus|Also|And|But|However|In fact|Actually)/i)) {
        modified++;
        const starter = starters[Math.floor(Math.random() * starters.length)];
        return ` ${starter} ${sentence.trim()}`;
      }
      return sentence;
    });

    return variedSentences.join('');
  });

  return { text: processedParts.join(''), modified };
}

/**
 * Simplify complex language
 */
function simplifyLanguage(text: string, complexity: number): { text: string; modified: number } {
  let modified = 0;
  const simplifications: Record<string, string> = {
    'substantial': 'large',
    'numerous': 'many',
    'sufficient': 'enough',
    'adequate': 'enough',
    'optimized': 'improved',
    'enhanced': 'better',
    'functionality': 'features',
    'methodology': 'method',
    'demonstrate': 'show',
    'indicate': 'show',
    'significant': 'big',
    'considerable': 'large',
    'alternative': 'other option',
    'component': 'part',
    'comprehensive': 'complete',
  };

  // More aggressive simplification for lower complexity
  const threshold = complexity < 3 ? 1.0 : 0.5;

  Object.entries(simplifications).forEach(([complex, simple]) => {
    if (Math.random() < threshold) {
      const regex = new RegExp(`\\b${complex}\\b`, 'gi');
      const newText = text.replace(regex, (match) => {
        modified++;
        return match[0] === match[0].toUpperCase()
          ? simple.charAt(0).toUpperCase() + simple.slice(1)
          : simple;
      });
      text = newText;
    }
  });

  return { text, modified };
}

/**
 * Add depth to simple text
 */
function addDepth(text: string): { text: string; modified: number } {
  // This is a placeholder for more complex logic
  // In a real implementation, you might add qualifiers, examples, or elaborations
  return { text, modified: 0 };
}

/**
 * Remove common AI writing patterns
 */
function removeAIPatterns(text: string): { text: string; modified: number } {
  let modified = 0;

  // Remove redundant phrases - keep surrounding context
  const redundantPhrases = [
    { pattern: /\b(it is important to note that|it should be noted that)\s+/gi, replacement: '' },
    { pattern: /\b(in conclusion|to conclude|in summary|to summarize),?\s*/gi, replacement: '' },
    { pattern: /\b(as an AI language model|as an AI|as a language model),?\s*/gi, replacement: '' },
    { pattern: /\b(delve into|diving into|dive into)\b/gi, replacement: 'explore' },
    { pattern: /\b(ensure that|ensures that)\b/gi, replacement: 'make sure' },
    { pattern: /\b(it's worth noting that|worth noting that)\s+/gi, replacement: '' },
    { pattern: /\b(in today's digital age|in the digital age),?\s*/gi, replacement: 'today' },
    { pattern: /\bin the (world|realm) of\s+/gi, replacement: 'in ' },
  ];

  redundantPhrases.forEach(({ pattern, replacement }) => {
    const matches = text.match(pattern);
    if (matches) {
      modified += matches.length;
      text = text.replace(pattern, replacement);
    }
  });

  // Fix double spaces and clean up punctuation (preserve newlines)
  text = text.replace(/[ \t]+/g, ' '); // Multiple spaces/tabs to single (preserve newlines)
  text = text.replace(/ +([.,!?;:])/g, '$1');
  text = text.replace(/([.,!?;:])\s+([.,!?;:])/g, '$1 $2');

  return { text, modified };
}

/**
 * Add natural transitions between ideas while preserving newlines
 */
function addNaturalTransitions(text: string): { text: string; modified: number } {
  let modified = 0;

  // Split by any newline pattern and preserve the delimiters
  const parts = text.split(/(\n+)/);

  const processedParts = parts.map(part => {
    // If it's just newlines, keep them as-is
    if (/^\n+$/.test(part)) {
      return part;
    }

    // Process text parts
    const sentences = part.match(/[^.!?]+[.!?]+/g) || [];

    if (sentences.length < 3) {
      return part;
    }

    // Add occasional transitions
    const transitions = ['By the way,', 'On top of that,', 'Here\'s the thing:', 'The thing is,'];

    if (sentences.length > 2 && Math.random() < 0.3) {
      const insertIndex = Math.floor(sentences.length / 2);
      const transition = transitions[Math.floor(Math.random() * transitions.length)];
      sentences[insertIndex] = ` ${transition} ${sentences[insertIndex].trim()}`;
      modified++;
    }

    return sentences.join('');
  });

  return { text: processedParts.join(''), modified };
}

/**
 * Normalize spacing and punctuation while preserving newlines
 */
function normalizeSpacing(text: string): string {
  return text
    .replace(/[ \t]+/g, ' ') // Multiple spaces/tabs to single space (but preserve newlines)
    .replace(/ +\n/g, '\n') // Remove trailing spaces before newlines
    .replace(/\n +/g, '\n') // Remove leading spaces after newlines
    .replace(/\n{3,}/g, '\n\n') // Multiple newlines to double
    .replace(/ +([.,!?;:])/g, '$1') // Remove space before punctuation
    .replace(/([.,!?;:]) +([A-Z])/g, '$1 $2') // Ensure space after punctuation before capital (space only, not \s)
    .trim();
}

/**
 * Count words in text
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}
