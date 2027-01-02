/**
 * AI Scheduler Configuration
 * Centralized configuration for AI scheduling behavior
 * These values can be made user-configurable in the future
 */

import {
  DEFAULT_WEEKDAY_WORK_START,
  DEFAULT_WEEKDAY_WORK_END,
  DEFAULT_WEEKDAY_PERSONAL_START,
  DEFAULT_WEEKDAY_PERSONAL_END,
  DEFAULT_WEEKDAY_PROJECTS_START,
  DEFAULT_WEEKDAY_PROJECTS_END,
  DEFAULT_WEEKEND_WORK_START,
  DEFAULT_WEEKEND_WORK_END,
  DEFAULT_WEEKEND_PERSONAL_START,
  DEFAULT_WEEKEND_PERSONAL_END,
  DEFAULT_WEEKEND_PROJECTS_START,
  DEFAULT_WEEKEND_PROJECTS_END,
} from './business-constants';

// Helper to parse time string to hour
const parseTimeToHour = (timeStr: string): number => {
  const [hours] = timeStr.split(':').map(Number);
  return hours;
};

// ============================================================================
// Daily Hours Configuration
// ============================================================================

/**
 * Daily hour limit options for AI scheduling
 */
export const AI_DAILY_HOUR_OPTIONS = {
  FIVE_HOURS: 5,
  EIGHT_HOURS: 8,
  TEN_HOURS: 10,
} as const;

/**
 * Daily hour option labels and descriptions for UI display
 */
export const AI_DAILY_HOUR_LABELS = {
  [AI_DAILY_HOUR_OPTIONS.FIVE_HOURS]: {
    label: '5 Hours',
    description: 'Standard work day limit',
  },
  [AI_DAILY_HOUR_OPTIONS.EIGHT_HOURS]: {
    label: '8 Hours',
    description: 'Full work day limit',
  },
  [AI_DAILY_HOUR_OPTIONS.TEN_HOURS]: {
    label: '10 Hours',
    description: 'Extended work day limit',
  },
} as const;

/**
 * Maximum hours per day for task scheduling
 * Default: 5 hours
 * This is now user-configurable through settings (5HR/8HR/10HR)
 */
export const MAX_HOURS_PER_DAY = AI_DAILY_HOUR_OPTIONS.FIVE_HOURS; // Default fallback

/**
 * Description Generation Configuration
 */
export const DESCRIPTION_GENERATION_CONFIG = {
  maxContextLength: 500, // Maximum characters from context to use
  minSearchResults: 1, // Minimum results needed (legacy - not used with Browser AI)
  searchTimeout: 5000, // Timeout for async operations (ms)
  // Context processing thresholds
  minContextLength: 20, // Minimum context length to use in description (reduced to allow shorter but useful contexts)
  minSentenceLength: 10, // Minimum sentence length to extract (reduced to allow shorter useful sentences)
  maxSentenceLength: 500, // Maximum sentence length to extract (increased from 150 to allow longer, more complete descriptions)
  // Query processing
  minWordLength: 2, // Minimum word length to consider in task name
  maxQueriesPerSearch: 5, // Maximum number of queries to search in parallel
  resultsMultiplier: 2, // Multiplier for max results when combining multiple queries
  // Extraction limits
  maxTopKeywords: 2, // Maximum top keywords to use in queries
  maxTopPhrases: 2, // Maximum top phrases to use in queries
  maxTopVerbs: 2, // Maximum top verbs to use in queries
  maxTopNouns: 2, // Maximum top nouns to use in queries
  maxExtractedKeywords: 15, // Maximum extracted keywords to return (increased for better context and more comprehensive matching)
  maxExtractedPhrases: 10, // Maximum extracted phrases to return (increased for better context and more comprehensive matching)
  maxExtractedVerbs: 10, // Maximum extracted verbs to return (increased for better context and more comprehensive matching)
  maxExtractedNouns: 10, // Maximum extracted nouns to return (increased for better context and more comprehensive matching)
  maxExtractedPronouns: 5, // Maximum extracted pronouns to return (increased for better context)
  /** Max terms per category sent to server AI (stricter filter keeps prompt focused; use with filterTerminologyRelevantToTask). */
  maxTerminologyTermsForServer: 15,
  maxSnippetLength: 200, // Maximum snippet length for context extraction
  // Confidence calculation weights
  baseConfidence: 0.3, // Base confidence for fallback descriptions
  searchBaseConfidence: 0.6, // Base confidence for search-based descriptions
  keywordWeight: 0.03, // Weight per keyword in confidence calculation
  phraseWeight: 0.05, // Weight per phrase in confidence calculation (higher = more specific)
  verbWeight: 0.04, // Weight per verb in confidence calculation
  nounWeight: 0.03, // Weight per noun in confidence calculation
  pronounWeight: 0.01, // Weight per pronoun in confidence calculation
  resultCountWeight: 0.02, // Weight per search result in confidence calculation
  maxConfidence: 0.95, // Maximum confidence value
  highConfidenceThreshold: 0.7, // Confidence threshold for high-quality descriptions (used in UI to indicate source)
  // Fallback confidence weights
  fallbackKeywordWeight: 0.2, // Weight per keyword in fallback confidence
  fallbackVerbWeight: 0.15, // Weight per verb in fallback confidence
  fallbackMaxConfidence: 0.9, // Maximum confidence for fallback descriptions
  // Database cache
  cacheQueryLimit: 1, // Limit for cache query results
  initialHitCount: 1, // Initial hit count for new cache entries
  defaultHitCount: 0, // Default hit count if not set
  // Description display limits (for UI text generation)
  maxDisplayItemsSingle: 1, // Maximum items to display when showing single item
  maxDisplayItemsPair: 2, // Maximum items to display when showing pair
  // Domain context query modifiers for Instant Answer API searches
  domainContextModifiers: {
    business: 'professional work business',
    home: 'home maintenance household',
    personal: 'personal life self-care',
    world: 'global international travel',
    mixed: 'general',
  },
  // Text extraction from API results
  minPhraseLength: 2, // Minimum phrase length (words)
  maxPhraseLength: 5, // Maximum phrase length (words)
  minKeywordLength: 3, // Minimum keyword length (characters)
  maxKeywordLength: 20, // Maximum keyword length (characters)
  /** When task name has at least this many words, prefer description that uses user input verbatim (e.g. "This task involves [task name].") so AI analysis reflects user input. */
  minTaskNameWordsForUserInputFirst: 3,
  minWordFrequency: 2, // Minimum word frequency to be considered a keyword
  minWordLengthForFiltering: 3, // Minimum word length for filtering similar terms (to avoid matching very short words)
  stopWords: ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'what', 'which', 'who', 'where', 'when', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'now'],
  // Description template strings - Enhanced with more variety for better context
  descriptionTemplates: {
    involves: 'This task involves',
    focuses: 'This task focuses on',
    requires: 'This task requires',
    entails: 'This task entails',
    includes: 'This task includes',
    centers: 'This task centers on',
    consists: 'This task consists of',
    aims: 'This task aims at',
    targets: 'This task targets',
    addresses: 'This task addresses',
    covers: 'This task covers',
    encompasses: 'This task encompasses',
    concerns: 'This task concerns',
    relates: 'This task relates to',
    revolves: 'This task revolves around',
    emphasizes: 'This task emphasizes',
    prioritizes: 'This task prioritizes',
    concentrates: 'This task concentrates on',
    specializes: 'This task specializes in',
    deals: 'This task deals with',
    handles: 'This task handles',
    manages: 'This task manages',
    organizes: 'This task organizes',
    coordinates: 'This task coordinates',
    facilitates: 'This task facilitates',
    supports: 'This task supports',
    enables: 'This task enables',
    ensures: 'This task ensures',
    maintains: 'This task maintains',
    improves: 'This task improves',
    enhances: 'This task enhances',
    optimizes: 'This task optimizes',
    streamlines: 'This task streamlines',
  },
  // Domain-specific guidance messages
  domainGuidance: {
    business: 'Apply professional standards, best practices, and ensure efficiency in execution.',
    home: 'Follow established home maintenance methods and organize your living space effectively.',
    personal: 'Take a thoughtful and personal approach, prioritizing your well-being and preferences.',
    world: 'Consider global perspectives, cultural contexts, and broader implications.',
    mixed: 'Balancing multiple aspects and considering different perspectives.',
  },
  // Description separator for appending
  descriptionSeparator: '\n\n', // Separator when appending descriptions
  // Term priority weights for combining terms in descriptions
  termPriority: {
    phrase: 10, // Highest priority for phrases (most specific)
    keyword: 7, // Medium-high priority for keywords
    verb: 5, // Medium priority for verbs
    noun: 3, // Lower priority for nouns
  },
  // Maximum secondary terms to combine in description
  maxSecondaryTerms: 4, // Combine up to 4 terms (1 primary + 3 secondary)
  // Sentence scoring weights for context selection
  sentenceScoring: {
    phraseWeight: 3, // Highest weight for phrases in sentence scoring
    keywordWeight: 2, // Medium-high weight for keywords
    verbWeight: 1, // Medium weight for verbs
    nounWeight: 1, // Medium weight for nouns
  },
  // Truncation threshold for sentence truncation
  truncationThreshold: 0.8, // Use word boundary if truncation point is within 80% of max length
  // Description rules: accurate length (sentence or paragraph as needed), avoid run-ons only
  descriptionRules: {
    maxWordsPerSentence: 25, // Max words per sentence to avoid run-on clauses
    runOnWordThreshold: 40, // Sentence is treated as run-on when word count exceeds this (for trimRunOnOnly)
    maxSentences: 5, // Allow short paragraph when needed for accuracy
    maxCharsTotal: 400, // Reasonable cap for full description
    noRunOnHint: 'Write clear, well-structured sentences. Use one or more sentences (or a short paragraph) as needed to accurately describe the task. Avoid run-on sentences (do not chain many clauses with "and" or commas).',
  },
  // String separators for description building
  descriptionSeparators: {
    comma: ', ',
    commaAnd: ', and ',
    period: '. ',
    ellipsis: '...',
  },
  // Context extraction multipliers
  contextMultiplier: 2, // Multiplier for context length (allows more context for better sentence extraction)
  topTermsMultiplier: 2, // Multiplier for top terms when building search queries
  sentenceLengthMultiplier: 2, // Multiplier for max sentence length when extracting from context
  maxSearchResultsForContext: 15, // Maximum number of search results to use for context (increased for better coverage)
  maxDirectSearchResultsForContext: 5, // Maximum search results to use when building direct context from search results
  maxActionWordsForFiltering: 7, // Maximum action words to check when filtering verbs
  maxContextKeywordsForFallback: 2, // Maximum keywords to use as context in fallback descriptions
  // Sentence scoring bonuses and penalties
  sentenceScoringBonuses: {
    multipleKeywords2: 10, // Bonus for sentences with 2+ keywords
    multipleKeywords3: 15, // Bonus for sentences with 3+ keywords
    keywordsAndPhrases: 20, // Bonus for sentences with both keywords and phrases
    wellFormedSentence: 5, // Bonus for sentences 30-120 chars (well-formed)
    shortSentencePenalty: -5, // Penalty for sentences < 20 chars (fragments)
  },
  // Sentence length thresholds
  sentenceLengthThresholds: {
    wellFormedMin: 30, // Minimum length for well-formed sentence bonus
    wellFormedMax: 120, // Maximum length for well-formed sentence bonus
    fragmentMax: 20, // Maximum length to be considered a fragment (penalty)
    chunkMinWords: 5, // Minimum words for meaningful chunk extraction
    chunkMaxWords: 20, // Maximum words to extract as chunk
    minLenFallback: 10, // Fallback minimum length when reducing minSentenceLength
    minLenReduction: 5, // Amount to reduce minSentenceLength for lenient extraction
    contextBoostThreshold: 20, // Minimum context length for smaller confidence boost
    descriptionTooShortThreshold: 15, // Minimum description length to not be considered "too short" (reduced to allow concise but effective descriptions)
    directContextMinLength: 20, // Minimum length for using direct context from search results
    contextPreviewLength: 200, // Maximum length for context preview in logging
    searchResultPreviewLength: 100, // Maximum length for search result preview in logging
  },
  // Action words for task descriptions
  actionWords: {
    find: 'find',
    search: 'search',
    buy: 'buy',
    get: 'get',
    research: 'research',
    compare: 'compare',
    purchase: 'purchase',
    locate: 'locate',
    identify: 'identify',
    shop: 'shop',
    select: 'select',
  },
  // Action word detection list (for filtering verbs and task name structure analysis)
  actionWordList: ['find', 'search', 'research', 'compare', 'buy', 'purchase', 'get', 'locate', 'identify', 'shop', 'select', 'create', 'update', 'delete', 'manage', 'organize', 'plan', 'schedule', 'review', 'analyze', 'evaluate', 'implement', 'develop', 'design', 'build', 'write', 'read', 'study', 'learn', 'teach', 'prepare', 'cook', 'clean', 'repair', 'fix', 'install', 'setup', 'configure', 'continue', 'resume'],
  // Context filtering stop words (words to exclude when adding context)
  contextFilterStopWords: ['a', 'an', 'the', 'our', 'for', 'auto'],
  // Preferred context words (words that add value when used as context)
  preferredContextWords: {
    home: ['home', 'house', 'household'],
    business: ['work', 'office', 'business'],
    personal: ['personal', 'self', 'individual'],
  },
  // Domain phrase matching thresholds
  domainPhraseMatching: {
    minKeywordsForMatch: 2, // Minimum keywords a phrase must contain to match
    minLengthForSingleKeyword: 12, // Minimum length if phrase has only 1 keyword
  },
  // Keyword extraction limits for fallback
  fallbackKeywordLimits: {
    maxKeywordsForDescription: 3, // Maximum keywords to use in fallback description
    maxKeywordsForContext: 2, // Maximum keywords to use as context
  },
  // Punctuation patterns
  sentenceEndPattern: /[.!?]$/, // Pattern to check if sentence ends with punctuation
  whitespacePattern: /\s+/g, // Pattern to match multiple whitespace
  // Description source labels (for UI display)
  sourceLabels: {
    browserAI: 'browser AI',
    localTerminology: 'local terminology',
  },
  // Description connector words (US English) - natural connectors for sentence building
  // English articles for proper grammar (a/an by sound)
  articles: {
    indefinite: {
      a: 'a',
      an: 'an',
    },
    definite: 'the',
  },
  descriptionConnectors: {
    // Primary connectors
    involving: 'involving',
    relatedTo: 'related to',
    for: 'for',
    and: 'and',
    or: 'or',
    with: 'with',
    through: 'through',
    by: 'by',
    via: 'via',
    using: 'using',
    including: 'including',
    suchAs: 'such as',
    about: 'about',
    regarding: 'regarding',
    concerning: 'concerning',
    focusing: 'focusing',
    centered: 'centered',
    aimed: 'aimed',
    targeting: 'targeting',
    designed: 'designed',
    intended: 'intended',
    // Prepositions
    to: 'to',
    in: 'in',
    within: 'within',
    across: 'across',
    throughout: 'throughout',
    on: 'on',
    toward: 'toward',
    towards: 'towards',
    around: 'around',
    upon: 'upon',
    of: 'of',
    from: 'from',
    among: 'among',
    alongside: 'alongside',
    beside: 'beside',
    beyond: 'beyond',
    behind: 'behind',
    beneath: 'beneath',
    between: 'between',
    during: 'during',
    except: 'except',
    versus: 'versus',
    against: 'against',
    despite: 'despite',
    regardless: 'regardless',
    respecting: 'respecting',
    touching: 'touching',
    considering: 'considering',
    following: 'following',
    preceding: 'preceding',
    // Logical connectors
    together: 'together',
    separately: 'separately',
    independently: 'independently',
    collectively: 'collectively',
    individually: 'individually',
    respectively: 'respectively',
    alternatively: 'alternatively',
    additionally: 'additionally',
    furthermore: 'furthermore',
    moreover: 'moreover',
    likewise: 'likewise',
    similarly: 'similarly',
    conversely: 'conversely',
    nevertheless: 'nevertheless',
    nonetheless: 'nonetheless',
    however: 'however',
    therefore: 'therefore',
    thus: 'thus',
    hence: 'hence',
    consequently: 'consequently',
    accordingly: 'accordingly',
    subsequently: 'subsequently',
    previously: 'previously',
    initially: 'initially',
    finally: 'finally',
    ultimately: 'ultimately',
    eventually: 'eventually',
    // Emphasis modifiers (for context enhancement)
    specifically: 'specifically',
    particularly: 'particularly',
    especially: 'especially',
    primarily: 'primarily',
    mainly: 'mainly',
    mostly: 'mostly',
    largely: 'largely',
    entirely: 'entirely',
    completely: 'completely',
    fully: 'fully',
    partially: 'partially',
    somewhat: 'somewhat',
    rather: 'rather',
    quite: 'quite',
    very: 'very',
    extremely: 'extremely',
    highly: 'highly',
    significantly: 'significantly',
    substantially: 'substantially',
    considerably: 'considerably',
    relatively: 'relatively',
    comparatively: 'comparatively',
    differently: 'differently',
  },
  // Generic verbs that indicate low-quality descriptions
  genericVerbs: ['find', 'get', 'do', 'make', 'use', 'have'],
  // Contextual action words that add meaning to descriptions
  contextualActionWords: ['ensure', 'maintain', 'improve', 'create', 'develop', 'achieve', 'follow', 'use', 'optimize', 'enhance', 'resolve', 'implement', 'coordinate'],
  // Similarity detection thresholds
  similarityThresholds: {
    wordOverlapRatio: 0.8, // 80% word overlap indicates too similar
    maxWordDifference: 2, // Maximum word difference when checking similarity
    minPhraseLength: 10, // Minimum phrase length for domain phrases
    minKeywordLength: 3, // Minimum keyword length for filtering
    maxGenericWordCount: 3, // Maximum word count for generic descriptions
  },
  // Context boost values
  contextBoost: {
    high: 0.1, // Boost for high context length
    medium: 0.05, // Boost for medium context length
  },
  // Array slice limits for description building (increased to allow richer, more comprehensive descriptions)
  sliceLimits: {
    keywords: 5, // Maximum keywords to use in description parts (increased from 2 for richer context)
    keywordsExtended: 6, // Extended limit for keywords (increased from 3)
    keywordsLogging: 10, // Limit for logging/debugging (increased from 5)
    keywordsMaxJoin: 2, // Maximum keywords to join with "and" to avoid long chains (e.g., "keyword1 and keyword2")
    phrases: 4, // Maximum phrases to use in description parts (increased from 2 for richer context)
    phrasesLogging: 6, // Limit for logging/debugging (increased from 3)
    verbs: 4, // Maximum verbs to use in description parts (increased from 2 for richer context)
    verbsLogging: 6, // Limit for logging/debugging (increased from 3)
    nouns: 4, // Maximum nouns to use in description parts (increased from 2 for richer context)
    nounsSingle: 2, // Single noun limit (increased from 1)
    nounsMaxJoin: 2, // Maximum nouns to join with "and" to avoid long chains (e.g., "noun1 and noun2")
    nounsLogging: 6, // Limit for logging/debugging (increased from 3)
    domainTerms: 6, // Maximum domain terms to use (increased from 3 for richer context)
  },
  // Research task detection and phrase combination
  researchTask: {
    keywords: ['research', 'find', 'search', 'compare', 'purchase', 'buy', 'select', 'choose'], // Keywords that indicate research/comparison tasks
    phraseIndicators: ['research', 'compare', 'purchase', 'best options', 'quality and price', 'informed'], // Phrases that indicate research-related contextual phrases
    phraseConnectors: {
      researchCompare: ['research', 'compare'], // Phrases that connect research + compare
      comparePurchase: ['compare', 'purchase'], // Phrases that connect compare + purchase
    },
    minPhrasesForCombination: 2, // Minimum number of research phrases needed to combine
  },
  // Length thresholds for phrase/term matching
  lengthThresholds: {
    phraseKeywordBuffer: 2, // Buffer for phrase length vs keyword length
    minDirectSubstring: 3, // Minimum length for direct substring check
    minTaskNameSubstring: 5, // Minimum length for task name substring check
    minPhraseWords: 2, // Minimum words in phrase for context
    minPhraseSubstring: 5, // Minimum phrase length for substring check
  },
  // Word similarity thresholds for fuzzy matching
  wordSimilarity: {
    exactMatch: 1.0, // Exact word match similarity
    substringMatch: 0.8, // Substring match similarity (word contains another)
    exactStemMatch: 0.9, // Exact stem match similarity (same base word)
    partialStemMatch: 0.7, // Partial stem match similarity (stem contains another)
    wordRelationshipThreshold: 0.6, // Minimum similarity threshold for word relationship
    phraseMatchThreshold: 0.7, // Minimum percentage of phrase words that must match (70%)
    /** Words shorter than this only match exactly (stops "pr", "up", "in" matching inside other words). */
    minFuzzyWordLength: 3,
    /** A word only fuzzy-matches a longer word it starts (renew → renewing) when it covers this share of it. */
    minPrefixCoverage: 0.6,
  },
  // Variation configuration for description generation
  variation: {
    threshold: 0.3, // Threshold for variation seed (70% chance to use variation when seed > 0.3)
  },
  // Sentence structure improvements
  sentenceStructure: {
    // Connector selection based on template type
    templateConnectors: {
      aims: ['involving', 'regarding', 'for'],
      targets: ['involving', 'regarding', 'for'],
      focuses: ['involving', 'regarding', 'including'],
      centers: ['involving', 'regarding', 'including'],
      requires: ['for', 'of', 'from'],
      entails: ['for', 'of', 'from'],
      includes: ['with', 'among', 'within'],
      consists: ['involving', 'including', 'with'],
      addresses: ['regarding', 'concerning', 'about'],
      covers: ['including', 'encompassing', 'involving'],
      encompasses: ['including', 'covering', 'involving'],
      involves: ['in', 'with', 'through'],
      concerns: ['regarding', 'concerning', 'about'],
      relates: ['involving', 'regarding', 'including'],
      revolves: ['involving', 'regarding', 'including'],
      emphasizes: ['regarding', 'involving', 'including'],
      prioritizes: ['over', 'above', 'before'],
      concentrates: ['involving', 'regarding', 'including'],
      specializes: ['involving', 'regarding', 'for'],
      deals: ['involving', 'regarding', 'for'],
      handles: ['with', 'for', 'regarding'],
      manages: ['through', 'with', 'by'],
      organizes: ['for', 'around', 'by'],
      coordinates: ['with', 'among', 'between'],
      facilitates: ['through', 'by', 'with'],
      supports: ['through', 'by', 'with'],
      enables: ['through', 'by', 'via'],
      ensures: ['through', 'by', 'via'],
      maintains: ['through', 'by', 'via'],
      improves: ['through', 'by', 'via'],
      enhances: ['through', 'by', 'via'],
      optimizes: ['for', 'through', 'by'],
      streamlines: ['through', 'by', 'via'],
    },
    // Natural transitions for multi-clause sentences
    transitions: {
      addition: ['additionally', 'furthermore', 'moreover', 'also'],
      contrast: ['however', 'although', 'while', 'whereas'],
      cause: ['because', 'since', 'as', 'due to'],
      purpose: ['to', 'in order to', 'so as to', 'for'],
      result: ['resulting in', 'leading to', 'which results in'],
    },
    // Domain-specific sentence patterns
    domainPatterns: {
      business: {
        emphasis: ['professional', 'strategic', 'efficient', 'systematic'],
        outcomes: ['success', 'results', 'objectives', 'goals'],
      },
      home: {
        emphasis: ['practical', 'organized', 'maintained', 'comfortable'],
        outcomes: ['functionality', 'comfort', 'organization', 'maintenance'],
      },
      personal: {
        emphasis: ['meaningful', 'fulfilling', 'balanced', 'well-being'],
        outcomes: ['growth', 'satisfaction', 'wellness', 'development'],
      },
      world: {
        emphasis: ['global', 'international', 'cultural', 'diverse'],
        outcomes: ['understanding', 'coordination', 'communication', 'collaboration'],
      },
    },
  },
} as const;

/**
 * User keyword identification and context sentence generation.
 * Separates terms the user typed from library-suggested terms.
 */
export const USER_KEYWORD_CONTEXT = {
  maxUserKeywords: 8,
  maxUserPhrases: 5,
  maxContextSentences: 2,
  maxSummaryLength: 500,
  minKeywordLength: DESCRIPTION_GENERATION_CONFIG.minKeywordLength,
  minPhraseLength: DESCRIPTION_GENERATION_CONFIG.minPhraseLength,
  maxPhraseLength: DESCRIPTION_GENERATION_CONFIG.maxPhraseLength,
  minWordLength: DESCRIPTION_GENERATION_CONFIG.minWordLength,
  researchKeywordBoost: 2,
  vehicleKeywordBoost: 2,
  /** Compound patterns for user-input keyword extraction */
  compoundPatterns: {
    priceRange: /\b(\d+[Kk]?\s*[-–—]\s*\d+[Kk]?)\b/g,
    researchWithObject: /\b(best|top|find|research|compare|evaluate|review)\s+(\w+(?:\s+\w+){0,3})\b/gi,
    vehicleOr: /\b(suv|car|truck|vehicle|automobile|sedan|coupe|convertible|motorcycle|bike)\s*(or|and|\/)\s*(suv|car|truck|vehicle|automobile|sedan|coupe|convertible|motorcycle|bike)\b/gi,
    budgetBound: /\b(within|under|over|below|above|up to|less than|more than)\s+(\d+[Kk]?|\$\d+[Kk]?)\b/gi,
    numberWithUnit: /\b(\d+[KkMm]?|\$\d+[KkMm]?)\b/g,
  },
  researchKeywords: [
    'research', 'find', 'search', 'compare', 'evaluate', 'review', 'analyze', 'study',
    'investigate', 'explore', 'examine', 'assess', 'purchase', 'buy', 'shop', 'select', 'choose', 'decide',
  ] as const,
  vehicleKeywords: [
    'suv', 'car', 'truck', 'vehicle', 'automobile', 'sedan', 'coupe', 'convertible', 'motorcycle', 'bike', 'bicycle',
  ] as const,
  genericKeywords: ['task', 'work', 'todo', 'item', 'thing', 'stuff', 'do', 'make', 'get'] as const,
  contextOpeners: [
    'involves',
    'focuses',
    'requires',
    'addresses',
    'relates',
  ] as const,
} as const;

/**
 * AI function explanation text
 */
export const AI_FUNCTION_EXPLANATION = {
  TITLE: "How Auto Scheduling Works:",
  getDescription: (maxHoursPerDay: number, schedulingPeriodDays: number) => {
    // Build description of daily hour limit options dynamically (no hardcode)
    const hourOptionsList = Object.values(AI_DAILY_HOUR_OPTIONS);
    const hourOptionsCount = hourOptionsList.length;
    const hourOptions = hourOptionsList.map(hours => {
      const labels = AI_DAILY_HOUR_LABELS[hours as keyof typeof AI_DAILY_HOUR_LABELS];
      return `${hours}hr (${labels.description.toLowerCase()})`;
    }).join(', ');
    
    return `The auto scheduler analyzes each task's action verbs, complexity, and priority to estimate duration, then sorts by priority and due dates—scheduling urgent tasks first while respecting your calendar and enforcing your daily work hour limit (currently ${maxHoursPerDay} hours). Tasks are scheduled within your defined category hours, separating weekday and weekend schedules, and you can choose from ${hourOptionsCount} daily hour limits: ${hourOptions}. Tasks are distributed across available days starting from tomorrow, finding optimal time slots within your configured work hours. If a day exceeds your limit, you'll be consulted before proceeding, and tasks that can't be scheduled within ${schedulingPeriodDays} days are flagged for manual scheduling. You can reschedule entire days, weeks, or months with one click, and all schedules can be manually adjusted anytime.`;
  },
  DEFAULT_WORK_HOURS_EXAMPLE: "9 AM-5 PM", // Example work hours for display
} as const;

/**
 * Minimum hours requirement per day
 * Default: 5 hours (same as max for efficient packing)
 * TODO: Make this user-configurable
 */
export const MIN_HOURS_PER_DAY = 5;

/**
 * Share of the user's daily hour limit at which "approaching limit" warnings start
 * (4h of the default 5h limit), so the warning scales with the selected limit.
 */
export const DAILY_HOURS_WARNING_RATIO = 0.8;

// ============================================================================
// Date Range Configuration
// ============================================================================

/**
 * Default scheduling period in days
 * Default: 14 days (two weeks)
 * TODO: Make this user-configurable
 */
export const DEFAULT_SCHEDULING_PERIOD_DAYS = 14;

/**
 * Default rescheduling period for week view
 * Default: 7 days
 */
export const DEFAULT_WEEK_RESCHEDULE_DAYS = 7;

/**
 * Days to add for two-week period calculation
 * (tomorrow + 13 days = 14 days total)
 */
export const TWO_WEEK_DAYS_OFFSET = 13;

/**
 * Days to add for one week period calculation
 * (start date + 6 days = 7 days total)
 */
export const ONE_WEEK_DAYS_OFFSET = 6;

// ============================================================================
// Time Configuration
// ============================================================================

/**
 * Time rounding interval in minutes
 * All times are rounded to the nearest interval
 * Default: 15 minutes
 * TODO: Make this user-configurable
 */
export const TIME_ROUNDING_INTERVAL_MINUTES = 15;

/**
 * Default time slots for task distribution
 * Used when distributing tasks across available time windows
 * Default: 5 slots
 */
export const DEFAULT_TIME_SLOTS = 5;

/**
 * Maximum attempts when finding a conflict-free time slot for recurring tasks
 * This represents the maximum number of time slots to try when checking all occurrence days
 * Default: 48 slots (12 hours * 4 slots per hour at 15-minute intervals)
 * This ensures we try enough slots to find a valid time even in busy schedules
 */
export const MAX_RECURRING_TASK_SCHEDULING_ATTEMPTS = 48;

/**
 * Number of days to distribute high priority tasks across
 * High priority tasks are distributed across the first few days using round-robin
 * Default: 3 days
 */
export const HIGH_PRIORITY_DISTRIBUTION_DAYS = 3;

// ============================================================================
// Priority-Based Time Slots
// ============================================================================

/**
 * Default time slots based on task priority
 * These are fallback times when category hours are not available
 * Uses default work hours from business-constants.ts
 */
export const PRIORITY_TIME_SLOTS = {
  urgent: { hour: parseTimeToHour(DEFAULT_WEEKDAY_WORK_START), minute: 0 },   // Work start time
  high: { hour: 11, minute: 0 },     // 11:00 AM (mid-day) - between work start and end
  medium: { hour: 11, minute: 0 },    // 11:00 AM (mid-day) - between work start and end
  low: { hour: 14, minute: 0 },     // 2:00 PM (afternoon) - between work start and end
} as const;

/**
 * Default hours for category-based scheduling when category hours are disabled
 * Uses default category hours from business-constants.ts
 */
export const DEFAULT_CATEGORY_HOURS = {
  work: parseTimeToHour(DEFAULT_WEEKDAY_WORK_START),        // Work start hour
  personal: parseTimeToHour(DEFAULT_WEEKDAY_PERSONAL_START),   // Personal start hour
  projects: parseTimeToHour(DEFAULT_WEEKDAY_PROJECTS_START),    // Projects start hour
} as const;

/**
 * Default category for tasks when category cannot be determined
 * Used as fallback when forceCategoryHours is true but task has no category tags
 */
export const DEFAULT_TASK_CATEGORY: 'work' | 'personal' | 'projects' = 'work';

/** Default work window length (hours) when category hours are disabled but forceCategoryHours is true (e.g. 9–17). */
export const DEFAULT_CATEGORY_WORK_WINDOW_HOURS = 8;

// ============================================================================
// Priority Weights (for sorting)
// ============================================================================

/**
 * Priority weights for task sorting
 * Higher weight = higher priority in scheduling
 */
/** "Reset my day": share of the daily work limit to aim for at each energy level. */
export const DAY_RESET_CONFIG = {
  capacityShare: { low: 0.25, some: 0.5, plenty: 1 },
} as const;

export const PRIORITY_WEIGHTS = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
} as const;

/**
 * Status weights for task sorting
 * Higher weight = higher priority in scheduling
 */
export const STATUS_WEIGHTS = {
  'on-hold': 1,
  todo: 2,
  'in-progress': 3,
  done: 0,
} as const;

// ============================================================================
// Duration Estimation Configuration
// ============================================================================

/**
 * Base task duration in minutes
 * Used in duration estimation formula
 * Default: 30 minutes
 */
export const BASE_TASK_DURATION_MINUTES = 30;

/**
 * Minimum task duration in minutes
 * Default: 15 minutes
 */
export const MIN_TASK_DURATION_MINUTES = 15;

/**
 * Minimum prep/transition gap (minutes) between AI-scheduled tasks and around calendar events.
 * Gives time to prepare before the next task or meeting.
 */
export const AI_SCHEDULING_PREP_BUFFER_MIN_MINUTES = 10;

/**
 * Default prep/transition gap (minutes) used by the AI scheduler between tasks and calendar events.
 */
export const AI_SCHEDULING_PREP_BUFFER_MINUTES = 15;

/**
 * Maximum task duration in minutes
 * Default: 300 minutes (5 hours)
 */
export const MAX_TASK_DURATION_MINUTES = 300;

/**
 * Effort score normalization divisor
 * Used to normalize effort scores (1-5 scale)
 * Default: 2.5 (middle of 1-5 scale)
 */
export const EFFORT_NORMALIZATION_DIVISOR = 2.5;

/**
 * Effort score thresholds for action plan and description generation
 * Used to determine detail level and complexity based on effort
 */
export const EFFORT_SCORE_THRESHOLDS = {
  // Default effort score when not provided
  DEFAULT: 2.5,
  // Minimum valid effort score
  MIN: 1,
  // Maximum valid effort score
  MAX: 5,
  // High effort threshold (3+) - uses keywords + nouns for context
  HIGH: 3,
  // Very high effort threshold (4+) - uses contextual phrases for detailed actions
  VERY_HIGH: 4,
  // Low effort threshold (2-) - uses simple verb + noun
  LOW: 2,
  // Medium effort threshold (3-) - uses verb + noun
  MEDIUM: 3,
  // Display formatting
  DISPLAY_DECIMAL_PLACES: 1, // Decimal places for effort score display (e.g., 3.5)
  DISPLAY_MAX: 5, // Maximum value for effort score display (e.g., "/5")
} as const;

/**
 * Description UI configuration constants
 */
export const DESCRIPTION_UI_CONFIG = {
  // Description options display limits
  MAX_DESCRIPTION_OPTIONS: 6, // Maximum number of description options to display (matches DESCRIPTION_OPTIONS_CONFIG.MAX_OPTIONS)
  MAX_SUGGESTIONS_DISPLAY: 2, // Maximum number of enhancement suggestions to display
  // Description preview limits
  DESCRIPTION_PREVIEW_LENGTH: 60, // Maximum characters for description preview in badges
  // Primary verb fallback
  UNKNOWN_VERB: 'unknown', // Fallback verb when no verb is detected
} as const;

/**
 * Complexity score normalization divisor
 * Used to normalize complexity scores (1-5 scale)
 * Default: 2.5 (middle of 1-5 scale)
 */
export const COMPLEXITY_NORMALIZATION_DIVISOR = 2.5;

/**
 * Priority multipliers for duration estimation
 * Applied to base duration based on task priority
 */
export const PRIORITY_MULTIPLIERS = {
  urgent: 0.7,
  high: 1.0,
  medium: 1.5,
  low: 2.0,
} as const;

// ============================================================================
// Category Tags Configuration
// ============================================================================

/**
 * Category tag names used for task categorization
 * TODO: These should be dynamic based on user's actual tags
 */
export const CATEGORY_TAGS = {
  work: ['work'],
  personal: ['personal'],
  projects: ['projects', 'project'],
} as const;

// ============================================================================
// Weekend Configuration
// ============================================================================

/**
 * Weekend day indices (JavaScript Date.getDay() values)
 * Sunday = 0, Saturday = 6
 */
export const WEEKEND_DAYS = {
  sunday: 0,
  saturday: 6,
} as const;

// ============================================================================
// AI Usage Limits
// ============================================================================

/**
 * Weekly limit for AI scheduler usage (free tier)
 * Default: 3 suggestions per week
 * TODO: This should come from subscription tier configuration
 */
export const FREE_TIER_WEEKLY_AI_LIMIT = 3;

/**
 * LocalStorage key for AI scheduler usage tracking
 */
export const AI_USAGE_STORAGE_KEY = 'ai_scheduler_usage';

// ============================================================================
// Browser AI Task Breakdown Configuration
// ============================================================================

/**
 * Debounce delay for real-time task breakdown analysis (milliseconds)
 */
export const TASK_BREAKDOWN_DEBOUNCE_MS = 300;

/** Faster debounce when only the title is present (typical new-task flow). */
export const TASK_BREAKDOWN_TITLE_ONLY_DEBOUNCE_MS = 150;

/**
 * AI Assist behavior when creating new tasks in TaskDialog.
 */
export const NEW_TASK_AI_ASSIST = {
  minTitleLengthForOptions: 2,
  defaultPriorityForSuggestion: 'medium' as const,
  effortUrgentThreshold: 4.5,
  effortHighThreshold: 3.5,
  effortLowThreshold: 1.75,
  minEstimatedMinutesToApply: 5,
  maxSubtasksToAutoAdd: 5,
} as const;

/**
 * Expected timing for "scan library and provide response" (for reference):
 * - Debounce: TASK_BREAKDOWN_DEBOUNCE_MS (300ms) after user stops typing.
 * - Library scan (in-memory): ~50–150ms (domain detection + term extraction + validation + action plan); depends on device.
 * - Typical total with warm cache: ~400–600ms. With cold cache: ~0.5–2.5s.
 */
export const DESCRIPTION_OPTIONS_DEBOUNCE_MS = 500; // Debounce delay for generating description options after breakdown is ready

/**
 * Description deduplication configuration
 * Used to prevent duplicate words and sentences in generated descriptions
 */
export const DESCRIPTION_DEDUPLICATION_CONFIG = {
  // Word-level deduplication
  MAX_RECENT_WORDS: 5, // Track last N words to catch immediate duplicates
  MIN_WORD_DISTANCE: 2, // Minimum words apart before allowing same word again (natural repetition)
  
  // Sentence-level deduplication
  SENTENCE_SIMILARITY_THRESHOLD: 0.7, // 70% similarity threshold for duplicate sentence detection (0-1 scale)
  MIN_SENTENCE_LENGTH: 5, // Minimum sentence length (characters) to consider for deduplication
} as const;

/**
 * Description options generation configuration
 * Used for generating multiple description variations
 */
export const DESCRIPTION_OPTIONS_CONFIG = {
  // Number of options based on effort score (increased for more variety)
  MIN_OPTIONS: 4, // Minimum number of options (low effort)
  MID_OPTIONS: 5, // Medium number of options (medium effort)
  MAX_OPTIONS: 6, // Maximum number of options (high effort)

  // Effort score thresholds for determining number of options
  LOW_EFFORT_THRESHOLD: 2, // <= 2 = low effort
  MEDIUM_EFFORT_THRESHOLD: 3, // <= 3 = medium effort

  // Effort score variations for generating different detail levels
  VARIATION_SMALL: 0.3, // Small variation for alternating options
  VARIATION_MEDIUM: 0.5, // Medium variation for option 1 and 2
  VARIATION_LARGE: 0.7, // Large variation for retry attempts

  // Retry configuration
  MAX_RETRIES: 3, // Maximum additional attempts to generate unique options

  // Similarity threshold for duplicate detection (lower = accept more variety)
  DUPLICATE_SIMILARITY_THRESHOLD: 0.75, // 75% similarity = consider duplicate (0-1 scale)
  
  // Event loop yielding delay (milliseconds)
  EVENT_LOOP_YIELD_DELAY: 0, // Yield to event loop (0ms = next tick)
} as const;

/**
 * Maximum cache size for task breakdown results
 */
export const TASK_BREAKDOWN_CACHE_SIZE = 100;

/**
 * Domain detection confidence thresholds
 */
export const DOMAIN_DETECTION_THRESHOLDS = {
  MIN_CONFIDENCE: 0.1, // Minimum confidence to return a domain
  MIXED_THRESHOLD: 0.4, // Below this, mark as mixed if multiple domains are close (REDUCED to prevent false mixed)
  MIXED_SIMILARITY: 0.8, // Second domain must be at least this % of top domain to be mixed (INCREASED to require closer scores)
  CONTEXT_PROXIMITY: 3, // Maximum word distance for context scoring (words within 3 positions get bonus)
  CONTEXT_BONUS: 0.5, // Bonus multiplier for context-aware matches
  // Technical keyword boost - additional weight when multiple technical keywords are present
  TECHNICAL_KEYWORD_BOOST: 1.5, // Multiplier for technical keywords when 2+ are present
  MIN_TECHNICAL_KEYWORDS_FOR_BOOST: 2, // Minimum number of technical keywords to trigger boost
  // Default values for domain detection fallbacks
  DEFAULT_CONFIDENCE: 0, // Default confidence when domain detection fails
  DEFAULT_MATCHED_TERMS: { business: 0, home: 0, personal: 0, world: 0 }, // Default matched terms structure
} as const;

/**
 * Logging and debugging constants
 */
export const LOGGING_CONFIG = {
  MAX_LOG_TEXT_LENGTH: 50, // Maximum length for text in log messages (for truncation)
} as const;

/**
 * Browser AI API Configuration
 * Constants for Browser AI API (window.ai) integration
 */
export const BROWSER_AI_CONFIG = {
  // Temperature settings (0.0 - 1.0)
  TEMPERATURE: {
    DEFAULT: 0.7, // Default temperature for general text generation
    EXTRACTION: 0.3, // Lower temperature for consistent term extraction
    DESCRIPTION: 0.7, // Temperature for description generation
  } as const,
  // Max tokens settings
  MAX_TOKENS: {
    DEFAULT: 200, // Default max tokens for general text generation
    EXTRACTION: 300, // Max tokens for term extraction (needs more for JSON)
    DESCRIPTION: 300, // Max tokens for description (sentence or short paragraph as needed)
  } as const,
  // Prompt template constants
  PROMPT: {
    PHRASE_LENGTH_RANGE: '2-4 words', // Range for phrase extraction in prompts
    SUMMARY_LENGTH: '1-2 sentences', // Summary length specification in prompts
    MAX_WORDS_PER_SENTENCE: '25', // Max words per sentence to avoid run-ons
    ACCURATE_LENGTH: 'Use one sentence, or multiple sentences, or a short paragraph—whatever is needed to accurately describe the task. Be concise but complete. Output only the description, no preamble.',
  } as const,
  // Status check delay (ms)
  STATUS_CHECK_DELAY_MS: 1000, // Delay before checking Browser AI API status on startup
} as const;

/**
 * Domain-specific exclusion terms configuration
 * Used to filter out irrelevant terms from wrong domains
 */
export const DOMAIN_EXCLUSION_TERMS = {
  // Personal/health terms that should be excluded from business domain
  BUSINESS_EXCLUDE_PERSONAL: [
    'workout', 'fitness', 'exercise', 'gym', 'training', 'cardio', 'strength',
    'health', 'wellness', 'meditation', 'yoga', 'diet', 'nutrition'
  ] as const,
  // Technical terms that should be excluded from personal domain
  PERSONAL_EXCLUDE_TECHNICAL: [
    'code', 'codebase', 'software', 'application', 'programming', 'debugging',
    'api', 'database', 'backend', 'frontend', 'repository', 'git'
  ] as const,
  // Technical keywords used for business domain boost detection
  TECHNICAL_KEYWORDS: [
    'test', 'testing', 'code', 'codebase', 'software', 'programming',
    'debugging', 'dialog', 'box', 'section', 'component', 'api'
  ] as const,
  // Health-related task indicators (if task contains these, don't exclude health terms)
  HEALTH_TASK_INDICATORS: ['health', 'fitness', 'workout', 'exercise'] as const,
  // Technical task indicators (if task contains these, don't exclude technical terms)
  TECHNICAL_TASK_INDICATORS: ['code', 'software', 'programming', 'test'] as const,
  /** Terms to exclude from allowed vocabulary when they don't fit the situation (e.g. event terms for medical tasks). */
  TERMINOLOGY_WRONG_CONTEXT: {
    business: ['anniversary', 'banquet', 'celebration', 'birthday party', 'wedding', 'holiday party', 'family dinner', 'vacation', 'personal time'] as const,
    home: ['meeting', 'deadline', 'presentation', 'report', 'client', 'stakeholder', 'office', 'corporate'] as const,
    personal: ['anniversary', 'banquet', 'celebration', 'birthday party', 'wedding', 'holiday party', 'code', 'codebase', 'software', 'api', 'debug', 'deployment', 'pull request', 'repository'] as const,
    world: ['anniversary', 'banquet', 'celebration', 'workout', 'gym', 'exercise'] as const,
    mixed: [] as const,
  } as const,
  /** Minimum relevance score (0=one word, 1=two words, 2=full phrase) for a term to be included. */
  TERMINOLOGY_RELEVANCE_MIN_SCORE: 1,
} as const;

/**
 * Domain detection scoring weights
 */
export const DOMAIN_SCORING_WEIGHTS = {
  KEYWORD: 1.0, // Weight for keyword matches
  PHRASE: 2.0, // Weight for phrase matches (more specific)
  VERB: 1.5, // Weight for verb matches (action-oriented)
  NOUN: 1.5, // Weight for noun matches (the object of a task usually decides its context)
  CONTEXT_KEYWORD: 2.5, // Weight for context-specific keywords (INCREASED - higher priority for technical terms)
  CONTEXT_PHRASE: 4.0, // Weight for context-specific phrases (INCREASED - highest priority for technical phrases)
  // Fuzzy match multipliers (applied when using fuzzy matching instead of exact matching)
  FUZZY_KEYWORD_MULTIPLIER: 0.8, // Slightly lower weight for fuzzy keyword matches
  FUZZY_PHRASE_MULTIPLIER: 0.9, // Slightly lower weight for fuzzy phrase matches
  FUZZY_CONTEXT_KEYWORD_MULTIPLIER: 0.8, // Slightly lower weight for fuzzy context keyword matches
  FUZZY_VERB_MULTIPLIER: 0.8, // Slightly lower weight for fuzzy verb matches
} as const;

/**
 * Sequential indicators for detecting step-by-step tasks in descriptions
 * Used to identify tasks that have natural sequential structure
 */
export const SEQUENTIAL_INDICATORS = [
  'first', 'then', 'next', 'after', 'before', 'finally', 'last',
  'step 1', 'step 2', 'step 3', 'phase 1', 'phase 2',
  'start with', 'begin by', 'end with', 'finish by'
] as const;

/**
 * Action plan time distribution percentages
 */
export const ACTION_PLAN_TIME_DISTRIBUTION = {
  PREPARATION: {
    BUSINESS_MEETING: 0.2,
    BUSINESS_REPORT: 0.25,
    HOME_REPAIR: 0.15,
    HOME_CLEANING: 0.1,
    PERSONAL_EXERCISE: 0.1,
    PERSONAL_TRAVEL: 0.3,
    WORLD_TRAVEL: 0.2,
    WORLD_CALL: 0.15,
    GENERIC: 0.2,
  },
  EXECUTION: {
    BUSINESS: 0.6,
    HOME: 0.7,
    PERSONAL: 0.7,
    WORLD: 0.6,
    GENERIC: 0.6,
  },
  FOLLOW_UP: {
    BUSINESS_MEETING: 0.15,
    BUSINESS_REPORT: 0.15,
    HOME_CLEANING: 0.15,
    PERSONAL_EXERCISE: 0.2,
    GENERIC: 0.2,
  },
} as const;

/**
 * Action plan configuration
 */
export const ACTION_PLAN_CONFIG = {
  // Default minutes for empty tasks or when time estimation is 0
  DEFAULT_MINUTES: MIN_TASK_DURATION_MINUTES, // 15 minutes (uses existing constant)
  // Default step label when task has no title/description
  DEFAULT_STEP_ACTION: 'Complete task',
  // Minimum minutes per step when totalMinutes is 0
  MIN_MINUTES_PER_STEP: 1,
  // Maximum steps to display in task card
  MAX_STEPS_DISPLAY: {
    SHORT_TASK: 1, // For tasks <= 15 minutes
    NORMAL_TASK: 3, // For tasks > 15 minutes
  },
  // Threshold for short tasks (in minutes)
  SHORT_TASK_THRESHOLD_MINUTES: MIN_TASK_DURATION_MINUTES, // 15 minutes
} as const;

/**
 * Description analysis complexity thresholds
 */
export const DESCRIPTION_COMPLEXITY_THRESHOLDS = {
  COMPLEX: {
    WORD_COUNT: 50,
    CHAR_COUNT: 300,
  },
  MODERATE: {
    WORD_COUNT: 20,
    CHAR_COUNT: 100,
  },
  MIN_DESCRIPTION_LENGTH: 20, // Minimum chars to suggest enhancement
  MIN_PHRASE_LENGTH: 5, // Minimum chars for phrase extraction
} as const;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if a date is a weekend
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === WEEKEND_DAYS.sunday || day === WEEKEND_DAYS.saturday;
}

/**
 * Get category from task tags
 */
export function getCategoryFromTags(tags: string[]): 'work' | 'personal' | 'projects' | null {
  if (!tags || tags.length === 0) return null;
  
  const tagLower = tags.map(t => t.toLowerCase());
  
  if (CATEGORY_TAGS.work.some(tag => tagLower.includes(tag))) return 'work';
  if (CATEGORY_TAGS.personal.some(tag => tagLower.includes(tag))) return 'personal';
  if (CATEGORY_TAGS.projects.some(tag => tagLower.includes(tag))) return 'projects';
  
  return null;
}


// ============================================================================
// PLANNER CHAT (AI-first task capture, scheduling, and rescheduling)
// ============================================================================

/** Rules the planner chat uses to turn free text into draft tasks and intents. */
export const PLANNER_CHAT_CONFIG = {
  /** One draft per line, semicolon, or bullet. */
  draftSeparator: /\r?\n|;|•/,
  /** Leading list markers stripped from each draft line. */
  listMarker: /^\s*(?:[-*•]|\d+[.)])\s*/,
  maxDraftsPerMessage: 12,
  /** A brain dump is usually longer than a chat message, so it may produce more drafts. */
  maxDraftsPerBrainDump: 20,
  /** Characters of a brain dump echoed back as the user's chat bubble. */
  brainDumpPreviewChars: 280,
  minTitleLength: 2,
  maxStoredMessages: 50,
  storageKey: 'taskzm_planner_chat',
  /** A message is answered (not turned into drafts) when it reads like a question. */
  questionPattern: /\?\s*$|^(what|when|how|which|who|why|do i|am i|is there|show|list|summari[sz]e)\b/i,
  /** Small talk that is answered, never drafted ("thanks", "ok", "hi"). */
  conversationalPattern: /^(?:hi|hello|hey|yo|thanks?(?:\s+you)?|thank\s+you|thx|ty|ok(?:ay)?|k|cool|great|nice|perfect|awesome|got\s+it|sounds\s+good|yes|yeah|yep|no|nope|sure|good\s+(?:morning|afternoon|evening|night)|help|what\s+can\s+you\s+do)\b[\s!.?]*$/i,
  /** Requests addressed to the planner; stripped so the rest reads as the actual task or command. */
  assistantRequestPattern: /^(?:(?:can|could|would|will)\s+you\s+(?:please\s+)?|please\s+)?(?:help\s+me\s+(?:to\s+|with\s+)?|remind\s+me\s+to\s+|add\s+(?:a\s+)?(?:new\s+)?task\s+(?:to\s+|for\s+)?|create\s+(?:a\s+)?(?:new\s+)?task\s+(?:to\s+|for\s+)?|i\s+need\s+help\s+(?:with\s+)?)/i,
  /** A request only counts as one when this prefix was present; then a trailing "?" is dropped. */
  assistantLeadPattern: /^(?:(?:can|could|would|will)\s+you|please|help\s+me|remind\s+me|i\s+need\s+help)\b/i,
  /** Opens "Reset my day" from the chat. */
  dayResetPattern: /^(?:please\s+)?reset\s+(?:my|the)\s+day\b|^(?:my\s+|the\s+)?day\s+(?:fell|has\s+fallen)\s+apart\b/i,
  scheduleInboxPattern: /^(plan|schedule|place)\b.*\b(inbox|unscheduled|open tasks|my tasks)\b/i,
  reschedulePatterns: {
    day: /^(re-?schedule|optimi[sz]e|rebalance|replan)\b.*\b(today|day)\b/i,
    week: /^(re-?schedule|optimi[sz]e|rebalance|replan|plan)\b.*\bweek\b/i,
    month: /^(re-?schedule|optimi[sz]e|rebalance|replan|plan)\b.*\bmonth\b/i,
  },
  priorityPatterns: {
    urgent: /\b(urgent|asap|immediately|critical)\b/i,
    high: /\b(today|tonight|deadline|due|important|high priority)\b/i,
    low: /\b(someday|maybe|eventually|low priority|whenever)\b/i,
  },
  /** Checked before the other categories so "call mom" or "plan the trip" isn't filed as work or a project. */
  personalFirstPattern: /\b(mom|mum|dad|parents?|kids?|wife|husband|partner|grandma|grandpa|sister|brother|friends?|vet|dentist|doctor|birthday|groceries|laundry|dry\s+cleaning|daycare|rent|haircut|trip|vacation|holiday|passport)\b/i,
  categoryPatterns: {
    work: /\b(meeting|client|report|email|call|review|deck|presentation|standup|invoice|proposal|deploy|code|ship|interview|sync)\b/i,
    personal: /\b(gym|workout|doctor|dentist|groceries|laundry|clean|family|birthday|dinner|run|walk|pay|bills|errand|appointment)\b/i,
    projects: /\b(project|build|design|prototype|launch|write|draft|research|outline|plan)\b/i,
  },
  /** Explicit durations like "45m" or "1.5h" inside a draft title. */
  /** Priority tags that only set priority and are removed from the drafted title. */
  priorityTagPattern: /\s*\b(urgent|asap|high priority|low priority)\b!*/gi,
  durationPattern: /\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/i,
  hourUnitPattern: /^h/i,
  /**
   * Commands on existing tasks. Checked in this order; the first capture group is the task reference
   * unless noted. A reference of "it" / "that" means the task the planner touched last.
   */
  commandPatterns: {
    pomodoro: /^(?:start|begin|run|turn on|kick off)\s+(?:a\s+|the\s+)?(?:pomodoro|focus|timer)(?:\s+(?:timer|session))?\s+(?:for|on)\s+(.+)$/i,
    focus: /^focus\s+on\s+(.+)$/i,
    /** Groups: task, subtask list. */
    subtasks: /^(?:add|create)\s+(?:the\s+)?(?:subtasks?|steps?)\s+(?:to|for|on)\s+(.+?)\s*:\s*([\s\S]+)$/i,
    /** Groups: task, subtask list. */
    breakDown: /^break\s+(.+?)\s+(?:down\s+)?into\s*:?\s*([\s\S]+)$/i,
    /** Group: task. The planner works out the subtasks itself ("break down the website redo"). */
    breakDownAuto: /^(?:(?:break|split)\s+(?:down|up)|add\s+(?:subtasks|steps)\s+(?:to|for))\s+(.+?)(?:\s+into\s+(?:subtasks|steps|smaller\s+(?:tasks|steps)))?$/i,
    /** Group: task. */
    breakDownAutoTrailing: /^break\s+(.+?)\s+(?:down|up)(?:\s+into\s+(?:subtasks|steps|smaller\s+(?:tasks|steps)))?$/i,
    /** Groups: tags, task. */
    addTags: /^add\s+(?:the\s+)?tags?\s+(.+?)\s+to\s+(.+)$/i,
    /** Groups: task, tags. */
    tagTask: /^tag\s+(.+?)\s+(?:with|as)\s+(.+)$/i,
    /** Group: tags (no task). */
    createTag: /^(?:create|add|make)\s+(?:a\s+)?(?:new\s+)?tags?\s+(?:called\s+|named\s+)?(.+)$/i,
    /** Groups: task, member. */
    assign: /^assign\s+(.+?)\s+to\s+(.+)$/i,
    duplicate: /^(?:duplicate|copy|clone)\s+(.+)$/i,
    unschedule: /^(?:unschedule|clear the time (?:for|on))\s+(.+)$/i,
    /** Groups: task, new title. */
    rename: /^rename\s+(.+?)\s+to\s+(.+)$/i,
    /** Groups: task, duration. */
    durationSet: /^(?:set|change)\s+(.+?)\s+to\s+(\d+(?:\.\d+)?\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes))$/i,
    /** Groups: task, duration. */
    durationTakes: /^(.+?)\s+(?:takes|will take|should take|needs)\s+(\d+(?:\.\d+)?\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes))$/i,
    /** Groups: task, priority. */
    priority: /^(?:set|make|mark|change)\s+(.+?)(?:'s)?\s+(?:priority\s+)?(?:to\s+|as\s+)?(urgent|high|medium|low)(?:\s+priority)?$/i,
    done: /^(?:mark|set)\s+(.+?)\s+(?:as\s+)?(?:done|complete|completed|finished)$/i,
    complete: /^(?:complete|finish|check off)\s+(.+)$/i,
    /** Groups: task, when. */
    move: /^(?:move|reschedule|schedule|push|put|bump|postpone|delay|shift|change)\s+(.+?)\s+(?:to|for|on|until|till)\s+(.+)$/i,
    /** Groups: task, when ("the dentist got moved to friday"). */
    movedTo: /^(.+?)\s+(?:is|got|has\s+been|was)\s+(?:moved|pushed|rescheduled|postponed|bumped)\s+(?:to|until|till)\s+(.+)$/i,
    /** Group: task ("I finished the report", "done with taxes"). */
    doneNatural: /^(?:i\s+(?:just\s+|already\s+)?)?(?:finished|completed|did(?!\s+you\b)|wrapped\s+up|done\s+with)\s+(.+)$/i,
    /** Group: task ("the report is done"). */
    doneTrailing: /^(.+?)\s+is\s+(?:all\s+)?(?:done|finished|complete|completed)$/i,
    /** Groups: task, note text. */
    notes: /^(?:add\s+(?:a\s+)?note|note)\s+(?:to|on|for)\s+(.+?)\s*:\s*([\s\S]+)$/i,
    find: /^(?:find|locate|where(?:'s| is)|look up|open|edit|update|show\s+me)\s+(.+)$/i,
  },
  /** References to the task the planner touched last. */
  pronounPattern: /^(?:it|this|that|this one|that one|this task|that task|the task|the last one|last one)$/i,
  /** Words stripped from a task reference before matching titles. */
  referenceNoisePattern: /^(?:the|my|a|an)\s+|\s+(?:task|todo|item)$/gi,
  /** Splits a list of subtasks or tags. */
  listSplitPattern: /\s*(?:,|;|\r?\n|\band\b|•)\s*/i,
  /** References to the current user when assigning. */
  selfPattern: /^(?:me|myself)$/i,
  /** Minimum title similarity (0–1) for a task reference to count as a match. */
  minMatchScore: 0.5,
  /** Floor score when one title contains the other; the rest scales with how much they overlap. */
  containsBaseScore: 0.5,
  /** Matches within this score of the best are treated as ambiguous. */
  ambiguityMargin: 0.05,
  maxAmbiguousShown: 3,
  /** Natural date phrases for moving a task. */
  when: {
    weekdays: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
    months: ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'],
    /** Shortest prefix accepted for weekday and month names ("tue", "oct"). */
    namePrefixLength: 3,
    todayPattern: /\b(?:today|tonight|this (?:morning|afternoon|evening))\b/i,
    tomorrowPattern: /\b(?:tomorrow|tmrw|tmr)\b/i,
    inDaysPattern: /\bin\s+(\d+)\s+days?\b/i,
    nextWeekPattern: /\bnext week\b/i,
    /** Group: count. */
    inWeeksPattern: /\bin\s+(\d+)\s+weeks?\b/i,
    /** "this weekend" but not "the weekend trip", which describes the task. Group: which weekend. */
    weekendPattern: /\b(this|next|the)\s+weekend\b(?!\s+(?:trip|getaway|away|plans?|bag|project))/i,
    endOfWeekPattern: /\b(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?week\b/i,
    endOfMonthPattern: /\b(?:the\s+)?end\s+of\s+(?:the\s+|this\s+)?month\b/i,
    nextMonthPattern: /\bnext\s+month\b/i,
    /** "expires in March" means before March starts. Group: month name. */
    inMonthPattern: /\b(?:in|by|before)\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b(?!\s+\d)/i,
    /** Wording that makes a day a deadline rather than the day to do it. */
    deadlinePattern: /\b(?:by|before|due|deadline|until|end\s+of)\b/i,
    nextPrefixPattern: /\bnext\s+([a-z]+)/i,
    wordPattern: /\b([a-z]+)\b/gi,
    /** Groups: month name, day of month. */
    monthDayPattern: /\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/i,
    /** Groups: month, day. */
    numericDatePattern: /\b(\d{1,2})\/(\d{1,2})\b/,
    /** Groups: hour, minutes, meridiem. */
    meridiemTimePattern: /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)/i,
    /** Groups: hour, minutes (24h). */
    clockTimePattern: /\b(?:at\s+)?(\d{1,2}):(\d{2})\b/,
    noonPattern: /\bnoon\b/i,
    pmPattern: /^p/i,
    /** Words that introduce a date/time phrase and go with it when it is stripped from a title. */
    leadInWords: ['on', 'at', 'by', 'before', 'for', 'due', 'this', 'next', 'until', 'to'],
    /** Day abbreviations that are also ordinary words; only read as days after a lead-in ("on sun"). */
    ambiguousDayWords: ['sun', 'sat', 'wed', 'mon'],
  },
} as const;

/** Planner analysis: tidy drafted tasks and break bigger ones into subtasks (rule-based, runs on device). */
export const PLANNER_ANALYSIS_CONFIG = {
  /** Breaks inside a sentence that start another task ("redo the site, also call mom", "…. Then email Sam"). */
  clauseSeparator: /(?<=[a-z0-9)][.!?])\s+(?=[A-Za-z])|(?<!(?:^|[.!?]\s+)(?:i|we|you|they|he|she|it))(?:,?\s+(?:and\s+)?also\s+)|,\s*(?:then|plus)\s+|\s+and\s+then\s+|,?\s+(?:and\s+)?(?:after\s+that|afterwards?|once\s+that'?s\s+done),?\s+|\s+and\s+(?:maybe|probably|perhaps)?\s*(?=(?:call|email|text|message|reply|send|book|buy|order|pay|fix|finish|submit|renew|schedule|cancel|return|pick\s+up|follow\s+up|clean|prepare|review|check|update|write|draft|file|read|meet)\b)/i,
  /** Verbs that start a to-do. Used to split run-on lists and to tell a real action from a loose topic ("the car"). */
  actionVerbPattern: /^(?:add|apply|arrange|ask|assemble|back\s+up|bake|book|brief|bring|build|buy|call|cancel|change|check|choose|clean|clear|collect|compare|complete|confirm|contact|cook|create|declutter|decide|deep\s+clean|design|do|donate|draft|drop\s+off|edit|email|exercise|figure\s+out|file|fill|find|finish|fix|follow\s+up|get|give|go|hang|help|hire|install|invite|launch|learn|look|mail|make|meet|message|mow|move|order|organi[sz]e|pack|paint|pay|phone|pick\s+up|plan|post|practice|practise|prepare|prep|print|put|read|record|redo|refill|register|remove|renew|repair|replace|reply|research|reschedule|respond|return|review|run|schedule|sell|send|set\s*up|ship|shop|sign|sort|start|stop|study|submit|switch|take|talk|tell|text|tidy|train|try|update|upload|vacuum|visit|walk|wash|water|wrap|write)\b/i,
  /** Commas and "and" that may separate two to-dos; they only split when an action verb follows. */
  actionSeparator: /,\s*(?:and\s+)?|\s+and\s+/gi,
  /** A statement tacked on after a comma ("call the dentist, mom's birthday is Saturday") is its own thought. */
  statementSeparator: /,\s+(?:and\s+)?(?=(?:(?:my|our|the)\s+)?(?:[\w'’]+\s+){1,3}(?:is|are|was|needs|expires?|keeps?|won'?t|stopped)\b)/i,
  /** Filler that doesn't belong in a task title; stripped repeatedly from the start. */
  fillerPrefix: /^(?:(?:i|we)\s+(?:still\s+)?(?:(?:keep|kept)|(?:have\s+)?been|'?ve\s+been)\s+meaning\s+to\s+|(?:i|we)'?ve\s+been\s+meaning\s+to\s+|(?:i|we)\s+never\s+get\s+(?:a)?round\s+to\s+|(?:i|we)\s+(?:would|'?d)\s+(?:like|love)\s+to\s+|(?:i|we)'d\s+(?:like|love)\s+to\s+|(?:i|we)\s+still\s+(?:need|have)\s+to\s+|(?:i|we)\s+(?:really\s+)?(?:need|have|want|got|ought)\s+to\s+|(?:i\s+think\s+)?(?:i|we)\s+(?:should|must|will|could|might|have\s+got\s+to)\s+|(?:i'?m|i\s+am|we'?re|we\s+are)?\s*going\s+to\s+|(?:maybe|probably|perhaps|eventually|definitely|really|actually|finally)\s+|i\s+think\s+|(?:i'?ll|we'?ll|gotta|need\s+to|have\s+to|got\s+to|want\s+to)\s+|(?:don'?t\s+forget|remember|make\s+sure)\s+to\s+|remind\s+me\s+to\s+|(?:todo|to-do|task|reminder)\s*[:-]\s*|please\s+|(?:and|also|then|plus)\s+)/i,
  /** Trailing filler dropped from a title ("…at some point", "…asap"); priority is still read from the original text. */
  fillerSuffix: /\s+(?:at\s+some\s+point|sometime(?:\s+soon)?|soon(?:ish)?|asap|if\s+(?:i|we)\s+can|if\s+possible|when\s+(?:i|we)\s+(?:get|have)\s+(?:a\s+chance|time)|or\s+something|lol)$/i,
  /** Brain-dump sentences that read like a note or feeling rather than a task ("I'm so behind", "Not sure why…"). */
  noteSentencePattern: /^(?:i'?m|i\s+am|i\s+feel|feeling|it'?s|it\s+is|this\s+(?:is|week|month|weekend)|that\s+(?:is|was)|there'?s|there\s+(?:is|are)|ugh|honestly|lol|wow|so\s+(?:much|many|tired|busy|stressed)|not\s+sure|idk|fyi|note\b|notes?\s*:|(?:quick\s+)?(?:notes?|recap|summary|update)\s+(?:from|on|about|for)\b)/i,
  /** An action buried after context ("I'm so behind but I need to finish the report"); the task starts at the match. */
  embeddedActionPattern: /\b(?:(?:i|we)\s+)?(?:need|have|must|should|gotta|got)\s+to\s+|\b(?:wants|asked|needs|told)\s+me\s+to\s+|\b(?:remember|don'?t\s+forget|make\s+sure)\s+to\s+/i,
  /** Statements of fact or someone else's view ("The client wants blue", "Budget is $5k"): context for a task, not a task. */
  factSentencePattern: /^(?:the|a|an|our|my|his|her|their|this|that|these|those|he|she|they|it|we|you|[A-Z][a-z]+)\s+(?:\w+\s+){0,3}?(?:is|are|was|were|wants?|needs?|said|says|thinks?|likes?|prefers?|asked|has|had|will|would|can|could|seems?|looks?|went|came|got)\b/,
  /** Words that make a sentence a task even when it starts like a note ("I'm going to call Sam", "Is it time to renew…? need to check"). */
  actionCuePattern: /\b(?:need|needs|have|has|must|should|got|gotta|want|going)\s+to\b|\b(?:remember|don'?t\s+forget|make\s+sure)\b|\b(?:todo|to-do)\b/i,
  /**
   * Thoughts that state a problem and imply the to-do ("the car is making that noise again" → "get the car looked at").
   * Group 1 is the thing; group 2, when present, may hold a date, which becomes the deadline. Checked in order.
   */
  impliedActions: [
    { pattern: /^(?:my\s+|our\s+|the\s+)?(.+?\b(?:birthday|anniversary|wedding|party|graduation|shower|housewarming|reunion))\s+(?:is|are)\s+(.+)$/i, action: 'plan $1' },
    { pattern: /^(?:my\s+|our\s+|the\s+)?(.+?)\s+(?:expires?|expired|(?:is|are)\s+expir(?:ing|ed)|(?:is|are)\s+about\s+to\s+expire|(?:is|are)\s+up\s+for\s+renewal)\b\s*(.*)$/i, action: 'renew $1' },
    { pattern: /^(?:my\s+|our\s+|the\s+)?(.*\b(?:rent|bills?|invoice|mortgage|insurance|tuition|card|fees?|taxes))\s+(?:is|are)\s+(?:over)?due\b\s*(.*)$/i, action: 'pay $1' },
    { pattern: /^(?:my\s+|our\s+|the\s+)?(.+?)\s+(?:is|are)\s+(?:over)?due\b\s*(.*)$/i, action: 'take care of $1' },
    { pattern: /^(?:my\s+|our\s+|the\s+)?(?!(?:i|it|he|she|they|we|you|this|that|everything|everyone|life|work|brain|head)\b)(.+?)\s+(?:(?:is|are|keeps?|has)\s+(?:been\s+)?(?:still\s+)?(?:making\s+.*\b(?:noises?|sounds?|smells?)|broken?|breaking|leaking|dripping|clogged|flickering|beeping|dead|dying|stuck|jammed|cracked|acting\s+up|not\s+working|crashing|falling\s+apart)|(?:won'?t|doesn'?t|stopped)\s+(?:work|working|start|starting|close|open|charge|charging|turn\s+on))\b.*$/i, action: 'get the $1 looked at' },
    { pattern: /^(?:(?:we|i)(?:'?re|'?m|\s+are|\s+am)?\s+)?(?:almost\s+|nearly\s+|all\s+)?(?:out\s+of|running\s+(?:low\s+on|out\s+of)|low\s+on)\s+(?!time|energy|patience|ideas|steam|money|options|space)(.+)$/i, action: 'buy $1' },
  ] as ReadonlyArray<{ pattern: RegExp; action: string }>,
  /** Something not done yet ("I still haven't called the vet"). Groups: past verb, rest. */
  notYetPattern: /^(?:(?:i|we)\s+)?(?:still\s+)?(?:haven'?t|have\s+not|never)\s+(?:even\s+)?([a-z]+)\s+(.+)$/i,
  pastVerbs: {
    called: 'call', emailed: 'email', texted: 'text', replied: 'reply', paid: 'pay', booked: 'book', sent: 'send',
    finished: 'finish', started: 'start', bought: 'buy', scheduled: 'schedule', returned: 'return', written: 'write',
    cleaned: 'clean', filed: 'file', done: 'do', fixed: 'fix', renewed: 'renew', submitted: 'submit', ordered: 'order',
  } as Readonly<Record<string, string>>,
  /** One-word chores people write as a noun. */
  nounActions: {
    groceries: 'buy groceries', laundry: 'do the laundry', dishes: 'do the dishes', taxes: 'do my taxes',
  } as Readonly<Record<string, string>>,
  /** Titles this short without an action verb are topics, not to-dos, so the planner asks what to do about them. */
  maxTopicWords: 5,
  /** Shorthand expanded before parsing, so dates and wording read cleanly ("tmrw" → "tomorrow", "w/" → "with"). */
  shorthand: [
    [/\btmrw\b|\btmr\b|\btmrow\b/gi, 'tomorrow'],
    [/\btdy\b/gi, 'today'],
    [/\btonite\b/gi, 'tonight'],
    [/\bw\/o\b/gi, 'without'],
    [/\bw\/(?=\s|$)/gi, 'with'],
    [/\bb\/c\b/gi, 'because'],
    [/\s&\s/g, ' and '],
    [/\b(?:pls|plz)\b/gi, 'please'],
    [/\bappt\b/gi, 'appointment'],
    [/\bmtg\b/gi, 'meeting'],
    [/\bmsg\b/gi, 'message'],
    [/\bre:\s*/gi, 'about '],
    [/\babt\b/gi, 'about'],
    [/\bdont\b/gi, "don't"],
    [/\bcant\b/gi, "can't"],
    [/\bwont\b/gi, "won't"],
    [/\bim\b/gi, "I'm"],
    [/\bive\b/gi, "I've"],
    [/\bhavent\b/gi, "haven't"],
    [/\b(mom|mum|dad)s(?=\s+[a-z])/gi, "$1's"],
  ] as ReadonlyArray<readonly [RegExp, string]>,
  /** A leading "-ing" verb becomes a command ("Calling mom" → "Call mom"). Nouns like "meeting" are left alone. */
  imperativeVerbs: {
    calling: 'call', emailing: 'email', texting: 'text', messaging: 'message', writing: 'write', finishing: 'finish',
    booking: 'book', buying: 'buy', fixing: 'fix', updating: 'update', reviewing: 'review', preparing: 'prepare',
    scheduling: 'schedule', cleaning: 'clean', picking: 'pick', sending: 'send', paying: 'pay', ordering: 'order',
    planning: 'plan', making: 'make', getting: 'get', reading: 'read', checking: 'check', organizing: 'organize',
    organising: 'organise', submitting: 'submit', renewing: 'renew', replying: 'reply', drafting: 'draft',
    cancelling: 'cancel', canceling: 'cancel', returning: 'return', researching: 'research', finding: 'find',
    following: 'follow', filing: 'file', sorting: 'sort', packing: 'pack', starting: 'start', creating: 'create',
  } as Readonly<Record<string, string>>,
  /** Titles longer than this many words are shortened at a reason clause; the full sentence becomes the description. */
  maxTitleWords: 9,
  /** Where a long item's reason or detail begins ("…because…", "…so that…"). */
  detailClausePattern: /\s+(?:because|since|so\s+that|so\s+we|so\s+i|in\s+order\s+to|which|as\s+(?:he|she|they|we|it)|otherwise|but)\s+/i,
  /** A brain-dump line ending with a colon heads the bulleted lines below it ("Website:"). */
  groupHeaderPattern: /:\s*$/,
  /** A title followed by its own steps: "Plan party: invite guests, order cake" or "… including a, b and c". Groups: title, steps. */
  inlineStepsPattern: /^(.+?)\s*(?::|\s[-–—](?=\s)|\s+(?:including|incl\.?|such as|which means|steps?:?))\s+(.+)$/i,
  /** Openers, greetings and sign-offs in pasted notes or emails; never tasks ("Hi Sam", "Thanks for the call", "Best, Jordan"). */
  pleasantryPattern: /^(?:good\s+(?:morning|afternoon|evening)\b|(?:thanks|thank\s+you|thx|cheers)\b|(?:best|regards|kind\s+regards|best\s+regards|warm\s+regards|sincerely|talk\s+soon|speak\s+soon)\b[,!.\s]*(?:[a-z]+)?\s*$|sent\s+from\s+my\b)/i,
  /** Email openers: a greeting followed only by names ("Hi Stephen", "Hello team,"), so "hey call mom" still counts as a task. Case-sensitive for names. */
  greetingPattern: /^(?:[Hh]i|[Hh]ello|[Hh]ey|[Dd]ear)(?:\s+(?:[A-Z][\w'-]*|team|all|everyone|there|folks))*\s*[,!.]?\s*$|^(?:[Hh]i|[Hh]ello|[Hh]ey|[Dd]ear)\b[^.!?]{0,40},\s*$/,
  /** Discourse fillers at the start of a sentence, dropped before it is read ("ok so this week is crazy" → "this week is crazy"). */
  leadingChatterPattern: /^(?:ugh+\b[,\s]+|(?:ok(?:ay)?|well|anyway|alright|um+|uh+|hey|hi|hello)\b[,\s]+(?:so\b[,\s]+)?|so,\s+)+/i,
  /** A sign-off on its own line; the signature lines after it (name, title, phone) are not tasks. */
  signOffPattern: /^(?:best|regards|kind\s+regards|best\s+regards|warm\s+regards|sincerely|thanks|thank\s+you|cheers|talk\s+soon|speak\s+soon)\b[,!.\s]*$|^sent\s+from\s+my\b/i,
  /** Requests addressed to the reader become the task itself ("Could you send the deck by Friday?" → "send the deck by Friday"). Replacements stay lowercase so they read as commands, not statements. */
  requestRewrites: [
    [/^(?:(?:could|can|would|will)\s+you\s+(?:please\s+)?|please\s+)(?=[a-z])/i, ''],
    [/^let\s+(?:me|us)\s+know\s+(?:if|whether)\s+you\s+(?:can|could)\s+/i, 'confirm if I can '],
    [/^(?:we|i)\s+(?:also\s+)?(?:still\s+)?need\s+(?=(?:the|a|an|your|our|my|some)\s)/i, 'get '],
  ] as ReadonlyArray<readonly [RegExp, string]>,
  /** Inline steps only count as subtasks when there are at least this many. */
  minInlineSteps: 2,
  maxSubtasks: 8,
  /** Extra time per subtask on top of the base estimate, so broken-down tasks aren't booked too short. */
  minutesPerStepFloor: 15,
  /** Quick one-step actions ("Email the accountant about taxes") never get template subtasks. */
  quickActionPattern: /^(?:email|call|phone|text|message|reply|ask|remind|ping|tell|send|forward|book|confirm|cancel|get\s+.+\s+looked\s+at)\b/i,
  /**
   * Follow-up work on something already underway or a single errand ("Finish the report", "Update the app",
   * "Buy a laptop"): no template steps unless the text also reads as broad scope.
   */
  narrowScopePattern: /^(?:finish|finali[sz]e|wrap\s+up|review|edit|proofread|polish|tweak|touch\s+up|update|fix|patch|submit|print|sign|file(?!\b.*\btax)|upload|share|publish|check|verify|buy|order|pay|renew|return|pick\s+up|drop\s+off|grab|look\s+(?:at|into)|read|watch)\b/i,
  /** Wording that makes even a follow-up a bigger job ("Update the whole website", "Fix all the bugs from scratch"). */
  broadScopePattern: /\b(?:whole|entire|full|complete(?:ly)?|all\s+(?:of\s+)?(?:the|my|our)|from\s+scratch|end[-\s]to[-\s]end|overhaul|top\s+to\s+bottom|start\s+to\s+finish)\b/i,
  /** A duration the user gave below this many minutes means the item is a single sitting, so it gets no steps. */
  minMinutesForSteps: 60,
  /**
   * Small steps for everyday tasks, used only when the user asks for a breakdown. The first step is
   * always something that takes a minute or two. Checked in order; the first match wins.
   */
  everydaySteps: [
    { pattern: /\b(?:laundry|washing|clothes)\b/i, steps: ['Gather everything into one pile', 'Start the wash', 'Set a timer to move it to dry', 'Fold and put away one pile at a time'] },
    { pattern: /\b(?:dishes|dishwasher)\b/i, steps: ['Clear one side of the sink', 'Load or wash the plates and glasses', 'Do the pots and pans', 'Wipe the counter'] },
    { pattern: /^(?:email|reply|respond|text|message|write\s+back|answer)\b/i, steps: ['Open the message', 'Write a rough two-line answer', 'Read it once and fix it up', 'Send it'] },
    { pattern: /^(?:call|phone|ring|book|schedule|make)\b|\b(?:appointment|dentist|doctor)\b/i, steps: ['Find the number or booking page', 'Write down what you need to ask', 'Check which times suit you', 'Call or book it', 'Put the details in your calendar'] },
    { pattern: /^(?:pay)\b|\b(?:bills?|invoice)\b/i, steps: ['Open the bill', 'Check the amount and the date', 'Pay it', 'Save the receipt'] },
    { pattern: /^(?:renew|apply|register|fill|sign\s+up)\b|\b(?:form|application|passport|licen[cs]e|visa)\b/i, steps: ['Find the official page or form', 'Gather the documents you need', 'Fill in the first section', 'Finish the rest', 'Submit it and save the confirmation'] },
    { pattern: /\b(?:grocer(?:y|ies)|shopping|supermarket)\b|^(?:buy|order|pick\s+up)\b/i, steps: ['Check what you already have', 'Write a short list', 'Go or place the order', 'Put everything away'] },
    { pattern: /^(?:cook|bake)\b|\b(?:meal\s+prep|make\s+(?:breakfast|lunch|dinner))\b/i, steps: ['Pick one recipe', 'Get the ingredients out', 'Do the chopping and measuring', 'Cook it', 'Clean up while it cools'] },
    { pattern: /\b(?:clean|tidy|vacuum|declutter|organi[sz]e|sort)\b/i, steps: ['Set a 10 minute timer', 'Throw away obvious trash', 'Put away things that are out of place', 'Wipe or sweep the main surface', 'Stop there, or set another 10 minutes'] },
  ] as ReadonlyArray<{ pattern: RegExp; steps: readonly string[] }>,
  /** Steps for anything the lists do not recognize. */
  smallSteps: ['Get out or open what you need', 'Work on it for 5 minutes', 'Keep going with the main part', 'Check it over and finish'],
  /** Openers that usually mean more than one step, even when no template below fits. */
  multiStepPattern: /^(?:plan|organi[sz]e|set\s*up|build|launch|learn|figure\s+out|sort\s+out|prepare\s+for|apply\s+(?:for|to)|start\s+(?:a|an|my|our)|get\s+.+\s+ready|find\s+a\s+new|look\s+for\s+a\s+new|turn\s+.+\s+into|redo|remodel|renovate)\s+\S+/i,
  /** Common bigger tasks and the steps they usually take. Checked in order; the first match wins. */
  templates: [
    {
      pattern: /\b(?:plan|organi[sz]e|arrange|book|prepare\s+for)\b.*\b(?:trip|vacation|holiday|honeymoon|getaway|travel)\b/i,
      minutesPerStep: 30,
      steps: ['Pick the dates and a budget', 'Check passports, visas and time off', 'Book travel', 'Book a place to stay', 'List what to see and do', 'Pack'],
    },
    {
      pattern: /\b(?:start|launch|create|record)\b.*\b(?:podcast|youtube\s+channel|blog|newsletter|channel)\b/i,
      minutesPerStep: 45,
      steps: ['Choose the topic and who it is for', 'List the first five episodes or posts', 'Set up the tools and account', 'Make the first one', 'Publish it and share it'],
    },
    {
      pattern: /\b(?:find|look\s+for|get|search\s+for|apply\s+for)\b.*\bjobs?\b|\bjob\s+(?:search|hunt\w*)\b/i,
      minutesPerStep: 45,
      steps: ['Write down what you want next', 'Update your resume', 'Update your online profile', 'Shortlist five openings', 'Send the first application'],
    },
    {
      pattern: /\b(?:start|set\s*up|open)\b.*\b(?:business|side\s+hustle|company|llc|online\s+store|shop)\b/i,
      minutesPerStep: 60,
      steps: ['Write down what you will sell and to whom', 'Work out costs and pricing', 'Register the name and business', 'Set up a bank account and payments', 'Find the first customer'],
    },
    {
      pattern: /\bapply\s+(?:for|to)\b.*\b(?:grant|scholarship|school|college|university|program(?:me)?|visa|loan|mortgage|funding)\b/i,
      minutesPerStep: 45,
      steps: ['Read the requirements and deadline', 'Gather the documents', 'Draft the answers', 'Ask someone to read it over', 'Submit it and save the confirmation'],
    },
    {
      pattern: /\b(?:sort\s+out|figure\s+out|choose|switch|get|set\s*up)\b.*\b(?:insurance|benefits|retirement|pension|401k|will)\b/i,
      minutesPerStep: 30,
      steps: ['Find your current paperwork', 'Write down what you need covered', 'Compare two or three options', 'Ask any open questions', 'Sign up and save the documents'],
    },
    {
      pattern: /\bget\b.*\b(?:room|nursery|house|home|apartment|flat|yard|garden)\b.*\bready\b/i,
      minutesPerStep: 45,
      steps: ['Decide what the space needs', 'Clear it out', 'Clean it', 'Buy what is missing', 'Set everything up'],
    },
    {
      pattern: /\b(?:build|redo|redesign|rebuild|revamp|create|develop|launch|make|update|set\s*up)\b.*\b(?:website|web\s*site|site|landing\s+page|app|feature|prototype|dashboard|portal|online\s+store|shop)\b/i,
      minutesPerStep: 60,
      steps: ['Gather requirements and content', 'Sketch the layout and design', 'Build the pages and features', 'Test on desktop and mobile', 'Launch and share it'],
    },
    {
      pattern: /\b(?:tax(?:es)?|tax\s+return|bookkeeping|expense\s+report|year[-\s]end\s+accounts?)\b/i,
      minutesPerStep: 30,
      steps: ['Gather statements, receipts and last year’s return', 'Categorize income and expenses', 'Fill in the forms', 'Review totals and deductions', 'Submit and save a copy'],
    },
    {
      pattern: /\b(?:presentation|deck|slides|pitch|keynote|talk|webinar)\b/i,
      minutesPerStep: 30,
      steps: ['Define the audience and main message', 'Outline the slides', 'Build the slides', 'Rehearse it', 'Share or present'],
    },
    {
      pattern: /\b(?:write|draft|prepare|finish|create)\b.*\b(?:report|proposal|article|blog(?:\s+post)?|post|essay|paper|newsletter|documentation|docs|plan|strategy|brief|chapter|book)\b/i,
      minutesPerStep: 30,
      steps: ['Collect notes and sources', 'Outline the key points', 'Write the first draft', 'Review and edit', 'Share or publish it'],
    },
    {
      pattern: /\b(?:plan|organi[sz]e|host|throw|arrange|book)\b.*\b(?:party|event|wedding|birthday|dinner|meetup|offsite|retreat|conference|reunion|anniversary|graduation|shower)\b/i,
      minutesPerStep: 30,
      steps: ['Set the date and budget', 'Make the guest or attendee list', 'Book the venue or travel', 'Arrange food, supplies and details', 'Send invites and confirm'],
    },
    {
      pattern: /\b(?:move|moving|relocat\w*)\b.*\b(?:house|home|apartment|flat|office|place|city|state|country)\b|\bmove\s+(?:out|in)\b/i,
      minutesPerStep: 45,
      steps: ['Set the moving date and budget', 'Book movers or a truck', 'Pack room by room', 'Set up utilities, internet and change of address', 'Move in and unpack'],
    },
    {
      pattern: /\b(?:declutter|deep\s+clean|spring\s+clean|clean\s+out|organi[sz]e|renovate|paint)\b.*\b(?:house|home|apartment|flat|garage|closet|office|room|bedroom|bathroom|kitchen|basement|attic|yard)\b/i,
      minutesPerStep: 45,
      steps: ['Pick the areas to tackle', 'Get the supplies you need', 'Sort what to keep, donate or toss', 'Work through each area', 'Take away donations and trash'],
    },
    {
      pattern: /\bclean\b.*\b(?:garage|basement|attic|shed|whole\s+(?:house|apartment|flat))\b/i,
      minutesPerStep: 45,
      steps: ['Pick the corner to start with', 'Sort what to keep, donate or toss', 'Work through the rest one area at a time', 'Sweep and put things back', 'Take away donations and trash'],
    },
    {
      pattern: /\b(?:hire|recruit|onboard)\b/i,
      minutesPerStep: 45,
      steps: ['Write the role description', 'Post the role', 'Screen applicants', 'Interview candidates', 'Make the offer'],
    },
    {
      pattern: /\b(?:study|revise|prepare|prep)\b.*\b(?:exam|test|course|certification|interview|quiz|finals)\b/i,
      minutesPerStep: 45,
      steps: ['Gather the material', 'Make a study plan', 'Work through the material', 'Practice with questions', 'Review weak spots'],
    },
    {
      pattern: /\b(?:research|compare|choose|pick|find|shop\s+for|buy)\b.*\b(?:options|vendors?|suppliers?|tools?|providers?|software|laptop|computer|phone|car|insurance|school|daycare|contractor|apartment|house)\b/i,
      minutesPerStep: 30,
      steps: ['Write down what you need and the budget', 'List the options', 'Compare features, reviews and prices', 'Decide and follow through'],
    },
    {
      pattern: /\b(?:learn|get\s+better\s+at|master|pick\s+up)\b.*\b(?:language|spanish|french|german|italian|japanese|chinese|mandarin|korean|portuguese|guitar|piano|instrument|coding|programming|python|javascript|drawing|painting|photography|cooking|skill)\b/i,
      minutesPerStep: 30,
      steps: ['Pick a course, app or teacher', 'Set a weekly practice schedule', 'Do the first lesson', 'Practice on the scheduled days', 'Check progress and adjust'],
    },
    {
      pattern: /\b(?:get\s+(?:in|into|back\s+in)\s+shape|get\s+fit|lose\s+weight|build\s+muscle|start\s+(?:working\s+out|running|exercising|lifting)|train\s+for)\b/i,
      minutesPerStep: 30,
      steps: ['Set a clear, measurable goal', 'Choose a workout plan', 'Put workouts on the calendar for the week', 'Do the first workout', 'Track progress each week'],
    },
    {
      pattern: /\b(?:launch|campaign|marketing|promote|announce)\b/i,
      minutesPerStep: 45,
      steps: ['Define the goal and audience', 'Prepare the content and assets', 'Schedule the announcements', 'Launch it', 'Review the results'],
    },
  ] as ReadonlyArray<{ pattern: RegExp; minutesPerStep: number; steps: readonly string[] }>,
} as const;

/** Planner project interview: bigger goals get a couple of questions before they become a task with subtasks. */
export const PLANNER_PROJECT_CONFIG = {
  /** A single drafted task reads like a project when it matches this and has no steps of its own. */
  projectPattern: /\b(?:project|launch|campaign|website|web\s*site|landing\s+page|app|redesign|rebrand|migrat\w*|renovat\w*|wedding|party|event|conference|offsite|retreat|trip|vacation|course|business|onboarding|hiring|product|roadmap|move\s+(?:house|home|apartment))\b/i,
  /** Projects need at least this many title words ("Launch" alone stays a plain task). */
  minTitleWords: 2,
  /** Question wording per kind of project; the first matching kind wins, otherwise "general". */
  kindPatterns: {
    launch: /\b(?:launch|campaign|marketing|announce)\b/i,
    build: /\b(?:website|web\s*site|landing\s+page|app|feature|product|dashboard|portal|redesign|rebrand|prototype)\b/i,
    event: /\b(?:wedding|party|event|conference|offsite|retreat|trip|vacation|meetup|birthday|reunion)\b/i,
    move: /\b(?:move|moving|renovat\w*|declutter)\b/i,
  },
  /** Fallback steps when the user asks for suggestions and no template fits. */
  generalSteps: ['Write down what done looks like', 'List what you need and who to ask', 'Do the first small piece', 'Work through the rest', 'Check it over and finish'],
  minutesPerStep: 45,
  cancelPattern: /^(?:cancel|never\s*mind|nevermind|stop|forget\s+it)\b/i,
  suggestPattern: /^(?:suggest|you\s+(?:decide|pick|choose)|not\s+sure|idk|dunno|i\s+don'?t\s+know|up\s+to\s+you|whatever|any)\b/i,
  /** "Those look right": keeps the suggested steps as they are. */
  confirmPattern: /^(?:yes|yeah|yep|yup|ok(?:ay)?|sure|perfect|great|correct|(?:that|those|these|they|it|the\s+steps)?\s*(?:looks?|sounds?|is|are|all)\s+(?:good|right|fine|great|correct)|good|fine|keep\s+(?:them|it|those))\b[\s!.]*$/i,
  /** "It's just one task": drops the steps. */
  singleTaskPattern: /\b(?:just|only)\s+(?:one|a\s+single|a)\s+(?:task|thing|step)\b|\bnot\s+a\s+project\b|\bno\s+steps\b/i,
  addStepPattern: /^(?:also|add|and|plus|include)\s+/i,
  removeStepPattern: /^(?:remove|drop|delete|skip|no|without|don'?t\s+need)\s+/i,
  skipPattern: /^(?:skip|no\s+deadline|none|no|nope|n\/a|not\s+yet|whenever|no\s+rush)\b/i,
} as const;

export type PlannerProjectKind = keyof typeof PLANNER_PROJECT_CONFIG.kindPatterns | 'general';

/** Thought dump: sorting raw thoughts, then checking a few details with the user before anything is saved. */
export const PLANNER_THOUGHTS_CONFIG = {
  /** A chat message with this many lines, or this long, is sorted like a thought dump. */
  dumpMinLines: 3,
  dumpMinChars: 220,
  /** Questions asked after one dump, so sorting never turns into an interview. */
  maxQuestions: 4,
  maxSetAside: 12,
  /** A deadline this close raises a draft with no stated priority to high. */
  highPriorityDeadlineDays: 3,
  estimateOptions: [15, 30, 45, 60, 90, 120, 180, 240],
  /** Floors for work the general estimator sizes too small to book realistically. First match wins. */
  minimumEstimates: [
    { pattern: /^(?:finish|write|draft|prepare|create)\b.*\b(?:report|proposal|essay|paper|presentation|deck|slides|plan)\b/i, minutes: 60 },
    { pattern: /^(?:buy|pick\s+up|drop\s+off|return|clean|tidy|fix|do\s+the)\b/i, minutes: 30 },
  ] as ReadonlyArray<{ pattern: RegExp; minutes: number }>,
  /** Wait for edits to settle before looking for times. */
  slotDelayMs: 350,
} as const;

/** Mini projects: when steps get their own times, and how those times are spread out. */
export const PLANNER_STEPS_CONFIG = {
  /** Shorter projects fit in one sitting, so they stay one block unless the user spreads them. */
  minMinutesToSpread: 60,
  /** Lists that are done in one go, however long ("Buy groceries: milk, eggs…"). */
  oneSittingPattern: /^(?:buy|get|pick\s+up|shop|pack|order|grocer(?:y|ies)|shopping|errands?|run\s+errands|clean\s+(?:the\s+)?(?:kitchen|bathroom|bedroom|car))\b/i,
  minStepMinutes: 15,
  stepRoundingMinutes: 5,
  /** With room to spare, the next step is looked for within this many days of the last one. */
  maxDaysBetweenSteps: 2,
} as const;

/** Opt-in enhanced planner: how much context goes with each request (the server applies its own caps too). */
export const PLANNER_ENHANCED_CONFIG = {
  maxTasksSent: 150,
  maxHistorySent: 8,
  maxSubtasksSent: 8,
  /** Estimates outside this range from the AI are replaced by the on-device estimate. */
  minEstimateMinutes: 5,
  maxEstimateMinutes: 480,
  /** Sends the user's answer to a question back with the draft it is about. */
  refineRequest: (answer: string, title: string, steps: readonly string[]) =>
    `${answer}\n\n(This answers your question about the draft "${title}"${steps.length > 0 ? `, whose subtasks are now: ${steps.join('; ')}` : ''}. Return that one draft, updated, and no question.)`,
} as const;
