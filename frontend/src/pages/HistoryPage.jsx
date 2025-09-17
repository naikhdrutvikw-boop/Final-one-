import { motion } from 'framer-motion';
import { useAccessibilityColors } from '../hooks/useAccessibilityColors';

const HistoryPage = () => {
  const { getAccessibilityClasses, getBackgroundColor, getTextColor } = useAccessibilityColors();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="min-h-screen bg-gray-50 py-12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-textPrimary mb-4">
            Survey History
          </h1>
          <p className="text-xl text-textSecondary">
            Track your career journey and compare different assessments
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-2xl font-semibold text-textPrimary mb-2">
              History Coming Soon
            </h2>
            <p className="text-textSecondary mb-6">
              View your past surveys and track your career development over time.
            </p>
            <div className="bg-gray-100 rounded-lg p-4">
              <p className="text-sm text-textSecondary">
                This will include timeline view of past dashboards, comparison tools, and progress tracking.
              </p>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default HistoryPage;


