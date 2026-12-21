import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InterviewPrep from './InterviewPrep';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const renderInterviewPrep = (initialEntry = '/interview') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <InterviewPrep />
      </ToastProvider>
    </MemoryRouter>
  );

const SAMPLE_SUMMARY = {
  totalQuestions: 20,
  practicedCount: 8,
  needsRevisionCount: 2,
  quizAttemptCount: 3,
  averageQuizScore: 76,
  accuracyByTopic: [
    { topic: 'React', accuracy: 80, practicedCount: 4, questionCount: 5 },
    { topic: 'Node.js', accuracy: 50, practicedCount: 2, questionCount: 5 },
  ],
  weakestTopics: [{ topic: 'Node.js', accuracy: 50, needsRevisionCount: 1 }],
  recentAttempts: [],
};

const SAMPLE_QUESTIONS = [
  {
    _id: 'q-react-1',
    topic: 'React',
    difficulty: 'medium',
    type: 'mcq',
    prompt: 'What hook caches a memoized callback reference?',
    options: ['useEffect', 'useCallback', 'useState', 'useRef'],
    progress: { status: 'not_started', bookmarked: false },
  },
];

describe('InterviewPrep Prep Hub landing experience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuth.mockReturnValue({
      user: { _id: 'u1', name: 'Test User', domain: 'mern', targetRole: 'MERN Developer' },
    });
    API.get.mockImplementation((url) => {
      if (url.startsWith('/interview/summary')) {
        return Promise.resolve({ data: { success: true, data: SAMPLE_SUMMARY } });
      }
      if (url.startsWith('/interview/trend')) {
        return Promise.resolve({
          data: { success: true, data: { attemptTrend: [], topicTrend: [] } },
        });
      }
      if (url.startsWith('/questions')) {
        return Promise.resolve({ data: { success: true, data: SAMPLE_QUESTIONS } });
      }
      return Promise.resolve({ data: { success: true, data: {} } });
    });
  });

  it('opens Prep Hub overview by default instead of dumping Question Bank immediately', async () => {
    renderInterviewPrep('/interview');

    expect(
      await screen.findByText('Choose how you want to prep today')
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Prep Hub' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByText('Timed Mock Tests')).toBeInTheDocument();
    expect(screen.getByText('Topic Quizzes')).toBeInTheDocument();
    expect(screen.getByText('My Progress')).toBeInTheDocument();
    expect(screen.getByText('Question Bank')).toBeInTheDocument();

    // Question bank cards should not be rendered immediately on default load
    expect(
      screen.queryByText('What hook caches a memoized callback reference?')
    ).not.toBeInTheDocument();
  });

  it('opens Question Bank only when chosen via launcher or topic Cards button', async () => {
    renderInterviewPrep('/interview');

    await screen.findByText('Practice by Topic');
    const cardButtons = await screen.findAllByRole('button', { name: 'Cards' });
    fireEvent.click(cardButtons[0]);

    await waitFor(() => {
      expect(
        screen.getByText('What hook caches a memoized callback reference?')
      ).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: /Question bank/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('respects ?tab=quizzes deep link directly', async () => {
    renderInterviewPrep('/interview?tab=quizzes&topic=React');

    expect(await screen.findByText('Start a Topic Quiz')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Quizzes' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });
});
