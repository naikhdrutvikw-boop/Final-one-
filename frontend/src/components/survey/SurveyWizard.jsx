import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { surveyAPI } from '../../services/api';

const SurveyWizard = ({ surveyType }) => {
  const { t } = useTranslation();
  
  // State
  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [analysis, setAnalysis] = useState(null);

  // Start survey on mount
  useEffect(() => {
    startSurvey();
  }, [surveyType]);

  // Start survey: call /survey/start → returns sessionId + 3 predefined questions
  const startSurvey = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const userId = `user_${Date.now()}`;
      const result = await surveyAPI.start(userId, surveyType);
      
      if (result.success) {
        setSessionId(result.sessionId);
        setQuestions(result.questions);
        setCurrentQuestionIndex(0);
      } else {
        setError(result.error || 'Failed to start survey');
      }
    } catch (err) {
      setError(err.message || 'Failed to start survey');
    } finally {
      setLoading(false);
    }
  };

  // Submit answer and get next question
  const submitAnswer = async () => {
    if (!currentAnswer.trim()) {
      setError('Please provide an answer');
        return;
      }
    
    try {
      setLoading(true);
      setError(null);

      const currentQuestion = questions[currentQuestionIndex];
      
      // On answer: POST /survey/answer (keeps answer in memory)
      await surveyAPI.answer(sessionId, currentQuestion.id, currentAnswer);
      
      // then call /survey/next to fetch next AI-generated question
      const nextResult = await surveyAPI.next(sessionId);
      
      if (nextResult.success) {
        if (nextResult.completed) {
          // All questions completed
          setCompleted(true);
        } else {
          // Add new question to questions array
          setQuestions(prev => [...prev, nextResult.question]);
          setCurrentQuestionIndex(prev => prev + 1);
          setCurrentAnswer('');
        }
      } else {
        setError(nextResult.error || 'Failed to get next question');
      }
    } catch (err) {
      setError(err.message || 'Failed to submit answer');
    } finally {
      setLoading(false);
    }
  };

  // Complete survey
  const completeSurvey = async () => {
    try {
      setLoading(true);
      setError(null);

      // On final submit: POST /survey/complete → sends all answers to AI and requests analysis
      const result = await surveyAPI.complete(sessionId);
      
      if (result.success) {
        setAnalysis(result.analysis);
      } else {
        setError(result.error || 'Failed to complete survey');
      }
    } catch (err) {
      setError(err.message || 'Failed to complete survey');
    } finally {
      setLoading(false);
    }
  };

  // Render current question
  const renderQuestion = () => {
    if (currentQuestionIndex >= questions.length) return null;
    
    const question = questions[currentQuestionIndex];
    
    return (
      <div className="question-container">
        <h3>Question {currentQuestionIndex + 1} of 13</h3>
        <p className="question-text">{question.text}</p>
        
        {question.type === 'mcq' ? (
          <div className="options">
            {question.options.map((option, index) => (
              <label key={index} className="option">
                <input
                  type="radio"
                  name="answer"
                  value={option}
                  checked={currentAnswer === option}
                  onChange={(e) => setCurrentAnswer(e.target.value)}
                />
                {option}
              </label>
            ))}
          </div>
        ) : (
          <textarea
            value={currentAnswer}
            onChange={(e) => setCurrentAnswer(e.target.value)}
            placeholder="Type your answer here..."
            rows={4}
            className="answer-input"
          />
        )}
        
        <div className="actions">
          <button
            onClick={submitAnswer}
            disabled={loading || !currentAnswer.trim()}
            className="btn btn-primary"
          >
            {loading ? 'Loading...' : 'Next Question'}
          </button>
        </div>
      </div>
    );
  };

  // Render analysis
  const renderAnalysis = () => {
    if (!analysis) return null;
    
    return (
      <div className="analysis-container">
        <h2>Survey Analysis</h2>
        <div className="analysis-content">
          <pre>{JSON.stringify(analysis, null, 2)}</pre>
        </div>
      </div>
    );
  };

  if (loading && !sessionId) {
    return <div className="loading">Starting survey...</div>;
  }

  if (error) {
      return (
      <div className="error">
        <p>Error: {error}</p>
        <button onClick={startSurvey} className="btn btn-primary">
          Retry
        </button>
        </div>
      );
    }
    
  if (completed) {
    return (
      <div className="completion">
        <h2>Survey Completed!</h2>
        <p>Thank you for completing the survey.</p>
        <button
          onClick={completeSurvey}
          disabled={loading}
          className="btn btn-primary"
        >
          {loading ? 'Generating Analysis...' : 'Get Analysis'}
        </button>
        {analysis && renderAnalysis()}
      </div>
    );
  }

  return (
    <div className="survey-wizard">
      {renderQuestion()}
    </div>
  );
};

export default SurveyWizard;