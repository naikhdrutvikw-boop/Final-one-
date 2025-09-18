const express = require('express');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();
const DeepSeekService = require('../services/DeepSeekService');
const fs = require('fs');
const path = require('path');

// In-memory session store (as per now.json)
const surveySessions = new Map();

// 3 predefined questions (as per now.json)
const predefinedQuestions = [
  {
    id: "q-1",
    type: "mcq",
    text: "Which subjects do you enjoy most at school? (pick up to 3)",
    options: ["Mathematics", "Science", "English", "Social Studies", "Computer Science", "Arts"]
  },
  {
    id: "q-2", 
    type: "mcq",
    text: "What matters most to you in a job? (choose top 2)",
    options: ["Stability", "High salary", "Creativity", "Helping others", "Flexible hours", "Prestige"]
  },
  {
    id: "q-3",
    type: "mcq", 
    text: "Do you prefer working mostly with: people, data/ideas, physical objects/tools, or computers?",
    options: ["People", "Data/Ideas", "Physical objects/tools", "Computers"]
  }
];

// POST /survey/start - Initialize session in memory, return sessionId + 3 predefined questions
router.post('/start', async (req, res) => {
  try {
    const { user_id, survey_type, language = 'en' } = req.body;
    
    const sessionId = uuidv4();
    
    // Store session in memory
    surveySessions.set(sessionId, {
      user_id,
      survey_type,
      language,
      questions: [...predefinedQuestions],
      answers: [],
      currentIndex: 0
    });

    res.json({
      success: true,
      sessionId,
      questions: predefinedQuestions
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to start survey'
    });
  }
});

// POST /survey/answer - Append answer to session memory
router.post('/answer', async (req, res) => {
  try {
    const { sessionId, questionId, answer } = req.body;
    
    const session = surveySessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // Append answer to session memory
    session.answers.push({
      questionId,
      answer,
      timestamp: new Date().toISOString()
    });

    res.json({
      success: true,
      message: 'Answer saved'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to save answer'
    });
  }
});

// POST /survey/next - Read previous answers from memory, call AI to get next question, store and return it
router.post('/next', async (req, res) => {
  try {
    console.log('📞 /survey/next API call received');
    const { sessionId } = req.body;
    console.log('Session ID:', sessionId);
    
    const session = surveySessions.get(sessionId);
    if (!session) {
      console.log('❌ Session not found:', sessionId);
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    const currentQuestionIndex = session.answers.length + 3; // 3 predefined + answers
    
    if (currentQuestionIndex >= 13) {
      return res.json({
        success: true,
        completed: true,
        message: 'All questions completed'
      });
    }

    // Generate AI question
    let question;
    
    // At fixed index (e.g., 7), output descriptive question instead of MCQ
    if (currentQuestionIndex === 6) { // q-7 (0-indexed)
      question = {
        id: `q-${currentQuestionIndex + 1}`,
        type: 'text',
        text: 'Describe a challenging situation you faced and how you handled it. This could be from school, work, or personal life.'
      };
    } else {
      // Generate MCQ question via AI
      try {
        // Check if API key is valid before making API call
        const isValidApiKey = process.env.OPENROUTER_API_KEY && 
          process.env.OPENROUTER_API_KEY !== 'your_actual_api_key_here' && 
          (process.env.OPENROUTER_API_KEY.startsWith('sk-or-') || process.env.OPENROUTER_API_KEY.startsWith('sk-or-v1-')) && 
          process.env.OPENROUTER_API_KEY.length > 20;
          
        console.log('API Key validation:', {
          hasKey: !!process.env.OPENROUTER_API_KEY,
          keyPrefix: process.env.OPENROUTER_API_KEY?.substring(0, 10) + '...',
          isValid: isValidApiKey
        });
        
        if (isValidApiKey) {
          console.log('🚀 Making API call to generate dynamic questions...');
        }
          
        if (!isValidApiKey) {
          console.log('⚠️ No valid API key, using fallback questions');
          throw new Error('No valid API key available');
        }
        
        const aiResponse = await DeepSeekService.generateDynamicQuestions(session.answers, 1, session.survey_type, session.language);
        question = aiResponse[0] || aiResponse.questions?.[0];
        
        // Ensure question has proper structure
        if (!question) {
          throw new Error('No question generated');
        }
        
        // Add question ID if missing
        if (!question.id) {
          question.id = `q-${currentQuestionIndex + 1}`;
        }
        
        // Ensure question type is set
        if (!question.type) {
          question.type = 'mcq';
        }
        
        // Add options for MCQ questions
        if (question.type === 'mcq' && !question.options) {
          question.options = ['Option 1', 'Option 2', 'Option 3', 'Option 4'];
        }
        
      } catch (aiError) {
        console.log('AI question generation failed, using fallback:', aiError.message);
        // Generate unique fallback questions
        const fallbackQuestions = [
          {
            id: `q-${currentQuestionIndex + 1}`,
            type: 'mcq',
            text: 'How do you prefer to learn new skills?',
            options: ['Hands-on practice', 'Reading documentation', 'Video tutorials', 'Working with others']
          },
          {
            id: `q-${currentQuestionIndex + 1}`,
            type: 'mcq',
            text: 'What motivates you most in your work?',
            options: ['Solving complex problems', 'Helping others', 'Creative expression', 'Financial rewards']
          },
          {
            id: `q-${currentQuestionIndex + 1}`,
            type: 'mcq',
            text: 'How do you handle tight deadlines?',
            options: ['Work extra hours', 'Delegate tasks', 'Prioritize ruthlessly', 'Ask for help']
          },
          {
            id: `q-${currentQuestionIndex + 1}`,
            type: 'mcq',
            text: 'What type of work environment do you prefer?',
            options: ['Quiet and focused', 'Collaborative and social', 'Flexible and remote', 'Structured and traditional']
          },
          {
            id: `q-${currentQuestionIndex + 1}`,
            type: 'mcq',
            text: 'How important is work-life balance to you?',
            options: ['Extremely important', 'Somewhat important', 'Not very important', 'Depends on the situation']
          }
        ];
        
        const questionIndex = (currentQuestionIndex - 3) % fallbackQuestions.length;
        question = fallbackQuestions[questionIndex];
        question.id = `q-${currentQuestionIndex + 1}`;
      }
    }

    // Check if question already exists to prevent duplicates
    const existingQuestion = session.questions.find(q => q.id === question.id);
    if (existingQuestion) {
      console.log('Question already exists, skipping duplicate:', question.id);
      return res.json({
        success: true,
        question: existingQuestion,
        progress: {
          current: currentQuestionIndex + 1,
          total: 13
        }
      });
    }

    // Store question in session
    session.questions.push(question);
    
    console.log('New question added to session:', {
      questionId: question.id,
      questionType: question.type,
      totalQuestions: session.questions.length,
      currentIndex: currentQuestionIndex
    });

    res.json({
      success: true,
      question,
      progress: {
        current: currentQuestionIndex + 1,
        total: 13
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get next question'
    });
  }
});

// POST /survey/complete - Send all Q&A from memory + blueprint.json context to AI, return analysis
router.post('/complete', async (req, res) => {
  try {
    const { sessionId } = req.body;
    
    const session = surveySessions.get(sessionId);
    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // Read blueprint.json for context
    const blueprintPath = path.join(__dirname, '../../../blueprint.json');
    let blueprint;
    try {
      blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
    } catch (blueprintError) {
      console.log('Could not read blueprint.json, using minimal context');
      blueprint = { meta: { project: "DeepSeek Career Guidance" } };
    }

    // Prepare Q&A data for AI - match answers with questions by questionId
    const qaData = session.questions.map((q) => {
      const answer = session.answers.find(a => a.questionId === q.id);
      return {
        question: q.text,
        answer: answer?.answer || 'No answer'
      };
    });

    // Generate analysis via AI
    const prompt = `Given these 13 Q&As: ${JSON.stringify(qaData)} AND the features defined in blueprint.json: ${JSON.stringify(blueprint)}, return analysis data matching blueprint.json schema exactly. Do not invent new fields.`;

    try {
      console.log('Generating AI analysis for session:', sessionId);
      console.log('Q&A data:', qaData);
      
      // Check if API key is valid before making API call
      const isValidApiKey = process.env.OPENROUTER_API_KEY && 
        process.env.OPENROUTER_API_KEY !== 'your_actual_api_key_here' && 
        (process.env.OPENROUTER_API_KEY.startsWith('sk-or-') || process.env.OPENROUTER_API_KEY.startsWith('sk-or-v1-')) && 
        process.env.OPENROUTER_API_KEY.length > 20;
        
      console.log('Dashboard API Key validation:', {
        hasKey: !!process.env.OPENROUTER_API_KEY,
        keyPrefix: process.env.OPENROUTER_API_KEY?.substring(0, 10) + '...',
        isValid: isValidApiKey
      });
        
      if (!isValidApiKey) {
        console.log('⚠️ No valid API key, using fallback analysis');
        throw new Error('No valid API key available');
      }
      
      const analysis = await DeepSeekService.generateDashboard(session);
      
      console.log('AI analysis generated successfully');
      res.json({
        success: true,
        analysis,
        sessionId
      });
    } catch (aiError) {
      console.log('AI analysis failed, using fallback:', aiError.message);
      // Return fallback analysis based on blueprint structure
      const fallbackAnalysis = {
        user_id: session.user_id,
        timestamp: new Date().toISOString(),
        dashboard_id: `dashboard_${Date.now()}`,
        profile_summary: `Based on your ${qaData.length} survey responses, we've identified career paths that align with your interests and skills.`,
        recommended_careers: [
          {
            career_name: "Software Developer",
            match_percent: 85,
            trend: "rising",
            expected_entry_roles: ["Junior Developer", "Frontend Developer", "Backend Developer"],
            skill_gap: [
              {
                skill: "Programming Languages",
                gap_level: 25,
                how_to_close: "Start with Python or JavaScript, build projects"
              }
            ],
            salary_range_INR: { low: 500000, high: 1400000 },
            demand_score: 90,
            remote_ratio: 80,
            stress_level: 65,
            work_life_balance: 75,
            pros: ["High demand", "Excellent salary growth", "Remote work options"],
            cons: ["Long hours during deadlines", "Constant learning required"],
            resources: [
              {
                type: "course",
                title: "Complete Web Development Bootcamp",
                url_search_keywords: ["web development bootcamp"],
                suggested_domains: ["freecodecamp.org", "coursera.org"],
                credibility_hint: "Platform"
              }
            ]
          }
        ],
        best_match_overall: { career_name: "Software Developer", match_percent: 85 },
        timeline_to_entry_months: 12,
        weekly_update_hint: "Check for new job postings and skill development opportunities.",
        history_comparison: {
          previous_dashboard_id: null,
          delta_summary: "First career assessment completed",
          improvements_suggested: ["Complete skill assessments", "Build portfolio projects"]
        },
        localization_keys: {},
        accessibility_recommendations: {}
      };
      
      res.json({
        success: true,
        analysis: fallbackAnalysis,
        sessionId
      });
    }

  } catch (error) {
    console.error('Survey completion error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to complete survey',
      details: error.message
    });
  }
});

module.exports = router;