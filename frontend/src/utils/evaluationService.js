// Optimized AI evaluation service using efficient scoring algorithms

// Pre-compiled keyword sets for O(1) lookup
const technicalKeywordSet = new Set([
  'algorithm', 'database', 'api', 'framework', 'programming', 'code',
  'system', 'architecture', 'design', 'development', 'testing', 'security',
  'javascript', 'react', 'node', 'sql', 'python', 'java', 'git', 'aws'
]);

const communicationKeywordSet = new Set([
  'experience', 'team', 'project', 'challenge', 'solution', 'learn',
  'collaborate', 'communicate', 'problem', 'responsibility', 'leadership',
  'mentor', 'feedback', 'conflict', 'stakeholder', 'presentation'
]);

export const evaluateInterview = (
  answers,
  gazeWarnings,
  totalQuestions
) => {
  // STRICT EVALUATION: Much harsher criteria for professional interviews
  const validAnswers = answers.filter(a => a.trim().length > 15); // Increased minimum length
  const answerCompleteness = validAnswers.length / totalQuestions;
  
  // STRICT focus scoring with slightly lighter penalties (5-10% reduction)
  let focusScore = 100;
  if (gazeWarnings > 0) {
    // Exponential penalty for gaze warnings (slightly reduced from 12 to 10)
    focusScore = Math.max(0, 100 - (gazeWarnings * gazeWarnings * 10)); // Quadratic penalty (lighter)
  }
  
  // Single-pass analysis for optimal performance
  let technicalMentions = 0;
  let communicationMentions = 0;
  let totalWordCount = 0;
  let uniqueTechnicalWords = new Set();
  let uniqueCommunicationWords = new Set();

  validAnswers.forEach(answer => {
    const lowerAnswer = answer.toLowerCase();
    const words = lowerAnswer.split(/\s+/);
    totalWordCount += words.length;
    
    // Single pass through words with Set lookups (O(1))
    words.forEach(word => {
      const cleanWord = word.replace(/[^\w]/g, ''); // Remove punctuation
      if (technicalKeywordSet.has(cleanWord)) {
        technicalMentions++;
        uniqueTechnicalWords.add(cleanWord);
      }
      if (communicationKeywordSet.has(cleanWord)) {
        communicationMentions++;
        uniqueCommunicationWords.add(cleanWord);
      }
    });
  });

  // STRICT scoring - much higher standards
  if (validAnswers.length === 0) {
    return {
      overallScore: 0,
      communicationScore: 0,
      technicalScore: 0,
      confidenceScore: 0,
      focusScore: Math.round(focusScore),
      feedback: ["FAILED: No valid answers provided. Minimum 15 characters required per answer."]
    };
  }

  // STRICTER scoring thresholds - harder to get high scores
  const communicationScore = Math.min(100, 20 + (communicationMentions * 4) + (answerCompleteness * 40));
  const technicalScore = Math.min(100, 15 + (technicalMentions * 8) + (answerCompleteness * 45));
  const confidenceScore = Math.min(100, 30 + (totalWordCount / 50) + (answerCompleteness * 35));
  
  // STRICT overall calculation with heavy focus penalty weight
  let overallScore = Math.round(
    (communicationScore * 0.25 + technicalScore * 0.25 + confidenceScore * 0.2 + focusScore * 0.3)
  );
  
  // ADDITIONAL STRICT PENALTIES (5-10% lighter)
  if (gazeWarnings >= 5) {
    overallScore = Math.max(0, overallScore - 25); // Reduced from 30 to 25 (17% lighter)
  } else if (gazeWarnings >= 3) {
    overallScore = Math.max(0, overallScore - 18); // Reduced from 20 to 18 (10% lighter)
  } else if (gazeWarnings >= 1) {
    overallScore = Math.max(0, overallScore - 8); // Reduced from 10 to 8 (20% lighter)
  }
  
  // Completeness penalty (slightly lighter)
  if (answerCompleteness < 0.9) {
    overallScore = Math.max(0, overallScore - 12); // Reduced from 15 to 12 (20% lighter)
  }
  
  // Technical knowledge penalty (slightly lighter)
  if (technicalMentions < 5) {
    overallScore = Math.max(0, overallScore - 8); // Reduced from 10 to 8 (20% lighter)
  }

  // STRICT feedback system with detailed analysis
  const feedback = [];
  
  // Overall performance feedback (much stricter thresholds)
  if (overallScore >= 85) {
    feedback.push("EXCELLENT: Outstanding professional interview performance!");
  } else if (overallScore >= 75) {
    feedback.push("GOOD: Solid performance with minor areas for improvement.");
  } else if (overallScore >= 65) {
    feedback.push("AVERAGE: Acceptable performance but significant improvement needed.");
  } else if (overallScore >= 50) {
    feedback.push("BELOW AVERAGE: Poor performance. Requires substantial improvement.");
  } else {
    feedback.push("FAILED: Unacceptable interview performance. Complete preparation needed.");
  }

  // STRICT gaze warning feedback
  if (gazeWarnings >= 5) {
    feedback.push("CRITICAL: Excessive gaze warnings (5+). Unprofessional eye contact behavior.");
  } else if (gazeWarnings >= 3) {
    feedback.push("MAJOR ISSUE: Multiple gaze warnings (3+). Poor focus and attention.");
  } else if (gazeWarnings >= 1) {
    feedback.push("WARNING: Gaze warnings detected. Maintain consistent eye contact.");
  } else {
    feedback.push("EXCELLENT: Perfect eye contact and focus maintained throughout.");
  }

  // Answer completeness feedback
  if (answerCompleteness < 0.9) {
    feedback.push("INCOMPLETE: Failed to answer all questions adequately. Preparation lacking.");
  } else if (answerCompleteness < 1.0) {
    feedback.push("MINOR: Some questions could be answered more thoroughly.");
  }

  // Technical knowledge feedback
  if (technicalMentions < 3) {
    feedback.push("TECHNICAL DEFICIENCY: Insufficient technical knowledge demonstrated.");
  } else if (technicalMentions < 7) {
    feedback.push("TECHNICAL: Adequate technical knowledge, but could be more comprehensive.");
  } else {
    feedback.push("TECHNICAL EXCELLENCE: Strong technical knowledge demonstrated.");
  }

  // Communication feedback
  if (communicationMentions < 3) {
    feedback.push("COMMUNICATION ISSUE: Poor communication skills and soft skills.");
  } else if (communicationMentions < 6) {
    feedback.push("COMMUNICATION: Adequate communication, room for improvement.");
  } else {
    feedback.push("COMMUNICATION STRENGTH: Excellent communication and interpersonal skills.");
  }

  // Word count feedback
  if (totalWordCount < 100) {
    feedback.push("BREVITY ISSUE: Answers too short. Provide more detailed responses.");
  } else if (totalWordCount > 1000) {
    feedback.push("VERBOSITY: Answers may be too lengthy. Be more concise and focused.");
  }

  return {
    overallScore,
    communicationScore: Math.round(communicationScore),
    technicalScore: Math.round(technicalScore),
    confidenceScore: Math.round(confidenceScore),
    focusScore: Math.round(focusScore),
    feedback
  };
};

// STRICT single answer evaluation with professional standards
export const evaluateAnswer = (answer, question) => {
  if (!answer || answer.trim().length < 15) return 0; // Stricter minimum length
  
  const lowerAnswer = answer.toLowerCase();
  const words = lowerAnswer.split(/\s+/);
  const wordCount = words.length;
  
  // STRICTER base scoring - much harder to get high scores
  let score = Math.min(60, wordCount * 1.5); // Reduced multiplier and max base score
  
  // Efficient keyword matching using Set lookup
  let technicalMentions = 0;
  let communicationMentions = 0;
  
  words.forEach(word => {
    const cleanWord = word.replace(/[^\w]/g, '');
    if (technicalKeywordSet.has(cleanWord)) {
      technicalMentions++;
    }
    if (communicationKeywordSet.has(cleanWord)) {
      communicationMentions++;
    }
  });
  
  // STRICT bonus system - harder to earn bonus points
  score += Math.min(15, technicalMentions * 3); // Reduced bonus
  score += Math.min(10, communicationMentions * 2); // Communication bonus
  
  // STRICT penalties for poor answers (slightly lighter)
  if (wordCount < 10) {
    score = Math.max(0, score - 18); // Reduced from 20 to 18 (10% lighter)
  }
  
  if (technicalMentions === 0 && communicationMentions === 0) {
    score = Math.max(0, score - 12); // Reduced from 15 to 12 (20% lighter)
  }
  
  // Length penalties for extremes (slightly lighter)
  if (wordCount > 100) {
    score = Math.max(0, score - 8); // Reduced from 10 to 8 (20% lighter)
  }
  
  return Math.min(85, score); // Lower maximum possible score (was 100)
};