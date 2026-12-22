import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import DSA from './DSA';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const renderDSAPage = (initialEntries = ['/dsa']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <Routes>
          <Route path="/dsa" element={<DSA />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
  );

const createDeferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const MERN_CATALOG = [
  {
    _id: 'cat-1',
    title: 'Two Sum',
    topic: 'Arrays',
    difficulty: 'easy',
    platform: 'LeetCode',
    url: 'https://leetcode.com/problems/two-sum/',
    status: 'Solved',
    notes: 'Use hash map',
    order: 1,
  },
  {
    _id: 'cat-2',
    title: 'Valid Anagram',
    topic: 'Strings',
    difficulty: 'easy',
    platform: 'LeetCode',
    url: 'https://leetcode.com/problems/valid-anagram/',
    status: 'Not Started',
    notes: '',
    order: 2,
  },
  {
    _id: 'cat-3',
    title: 'Product of Array Except Self',
    topic: 'Arrays',
    difficulty: 'medium',
    platform: 'LeetCode',
    url: 'https://leetcode.com/problems/product-of-array-except-self/',
    status: 'Solved',
    notes: '',
    order: 3,
  },
  {
    _id: 'cat-4',
    title: 'Word Ladder',
    topic: 'Graphs',
    difficulty: 'hard',
    platform: 'LeetCode',
    url: 'https://leetcode.com/problems/word-ladder/',
    status: 'Revisit',
    notes: 'Review BFS state space',
    order: 4,
  },
];

const CUSTOM_PROBLEMS = [
  {
    _id: 'cust-1',
    problemName: 'Trapping Rain Water',
    type: 'dsa',
    platform: 'LeetCode',
    problemUrl: 'https://leetcode.com/problems/trapping-rain-water/',
    topic: 'Arrays',
    difficulty: 'Hard',
    status: 'Solved',
    notes: 'Two pointers O(1) space',
  },
  {
    _id: 'cust-2',
    problemName: 'Second Highest Salary',
    type: 'sql',
    platform: 'HackerRank',
    problemUrl: '',
    topic: 'Subqueries',
    difficulty: 'Medium',
    status: 'Attempted',
    notes: '',
  },
  {
    _id: 'cust-3',
    problemName: 'Missing Value Imputation',
    type: 'python',
    platform: 'Other',
    problemUrl: '',
    topic: 'Bit Manipulation',
    difficulty: 'Easy',
    status: 'Todo',
    notes: '',
  },
];

const stubDsaApis = ({
  catalog = { success: true, data: MERN_CATALOG },
  custom = { success: true, data: CUSTOM_PROBLEMS },
} = {}) => {
  API.get.mockImplementation((url) => {
    if (url.startsWith('/catalog')) {
      return catalog?.__reject
        ? Promise.reject(catalog.err)
        : Promise.resolve({ data: catalog });
    }
    if (url.startsWith('/dsa')) {
      return custom?.__reject
        ? Promise.reject(custom.err)
        : Promise.resolve({ data: custom });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
};

describe('DSA page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test Dev', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── Phase 1: Loading, errors and empty states ──────────────────────────────
  describe('Phase 1: Loading, errors and empty states', () => {
    it('renders catalog loading skeletons while GET /catalog is pending and clears on resolve', async () => {
      const catDeferred = createDeferred();
      API.get.mockImplementation((url) => {
        if (url.startsWith('/catalog')) return catDeferred.promise;
        if (url.startsWith('/dsa')) {
          return Promise.resolve({ data: { success: true, data: [] } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderDSAPage();

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(8);
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();

      catDeferred.resolve({ data: { success: true, data: MERN_CATALOG } });

      expect(await screen.findByText('Core 75 Progress')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Arrays 2 \/ 2/i })).toHaveAttribute(
        'aria-expanded',
        'false'
      );
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0);
    });

    it('renders custom loading skeletons while GET /dsa is pending and renders rows on resolve', async () => {
      const customDeferred = createDeferred();
      API.get.mockImplementation((url) => {
        if (url.startsWith('/catalog')) {
          return Promise.resolve({ data: { success: true, data: MERN_CATALOG } });
        }
        if (url.startsWith('/dsa')) return customDeferred.promise;
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderDSAPage();
      await screen.findByText('Core 75 Progress');

      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));

      const tableBody = container.querySelector('tbody');
      expect(tableBody.querySelectorAll('tr.animate-pulse')).toHaveLength(6);

      customDeferred.resolve({ data: { success: true, data: CUSTOM_PROBLEMS } });

      expect(await screen.findByText('Trapping Rain Water')).toBeInTheDocument();
      expect(tableBody.querySelectorAll('tr.animate-pulse')).toHaveLength(0);
    });

    it('displays catalog and custom API error banners respectively', async () => {
      stubDsaApis({
        catalog: { __reject: true, err: { response: { data: { message: 'Catalog service down' } } } },
        custom: { __reject: true, err: { response: { data: { message: 'Custom DSA query error' } } } },
      });

      renderDSAPage();

      expect(await screen.findByText('Catalog service down')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));
      expect(await screen.findByText('Custom DSA query error')).toBeInTheDocument();
    });

    it('renders empty states for both catalog and custom problems', async () => {
      stubDsaApis({
        catalog: { success: true, data: [] },
        custom: { success: true, data: [] },
      });

      renderDSAPage();

      expect(await screen.findByText('No problems found in Core 75')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));
      expect(await screen.findByText('No custom problems logged yet')).toBeInTheDocument();
    });

    it('opens Add Custom Problem modal automatically when ?action=add is present', async () => {
      stubDsaApis({
        catalog: { success: true, data: [] },
        custom: { success: true, data: [] },
      });

      renderDSAPage(['/dsa?action=add']);

      expect(
        await screen.findByRole('heading', { name: 'Add Custom DSA Problem' })
      ).toBeInTheDocument();
    });
  });

  // ── Phase 2: Catalog functionality ─────────────────────────────────────────
  describe('Phase 2: Catalog functionality', () => {
    it('renders catalog stats, Next up weakest topic, and all-solved completion state', async () => {
      stubDsaApis();
      const first = renderDSAPage();

      expect(await screen.findByText('Core 75 Progress')).toBeInTheDocument();
      const progressCard = screen.getByText('Core 75 Progress').closest('.bg-white');
      expect(progressCard).toHaveTextContent('2/ 4');

      expect(screen.getByText('Easy Solved').closest('.bg-white')).toHaveTextContent('1 / 2');
      expect(screen.getByText('Medium Solved').closest('.bg-white')).toHaveTextContent('1 / 1');
      expect(screen.getByText('Hard Solved').closest('.bg-white')).toHaveTextContent('0 / 1');
      expect(screen.getByText('To Revisit').closest('.bg-white')).toHaveTextContent('1');

      // Weakest topic: Arrays is 2/2 (100%), Strings is 0/1 (0%, order 2), Graphs is 0/1 (0%, order 4) -> Strings / Valid Anagram
      expect(screen.getByText('Weakest topic: Strings (0 / 1)')).toBeInTheDocument();
      expect(screen.getByLabelText('Update status for Valid Anagram')).toBeInTheDocument();
      first.unmount();

      // All-solved completion state
      stubDsaApis({
        catalog: {
          success: true,
          data: MERN_CATALOG.map((item) => ({ ...item, status: 'Solved' })),
        },
      });
      renderDSAPage();

      expect(await screen.findByText('All Core 75 problems solved!')).toBeInTheDocument();
      expect(screen.queryByText('Next up')).not.toBeInTheDocument();
    });

    it('keeps concepts collapsed by default and reveals problems only on click or Expand all', async () => {
      stubDsaApis();
      renderDSAPage();

      await screen.findByText('Core 75 Progress');

      const arraysToggle = screen.getByRole('button', { name: /Arrays 2 \/ 2/i });
      const graphsToggle = screen.getByRole('button', { name: /Graphs 0 \/ 1/i });
      expect(arraysToggle).toHaveAttribute('aria-expanded', 'false');
      expect(graphsToggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();
      expect(screen.queryByText('Word Ladder')).not.toBeInTheDocument();

      fireEvent.click(arraysToggle);
      expect(arraysToggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Two Sum')).toBeInTheDocument();
      expect(screen.queryByText('Word Ladder')).not.toBeInTheDocument();

      fireEvent.click(arraysToggle);
      expect(arraysToggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Expand all' }));
      expect(arraysToggle).toHaveAttribute('aria-expanded', 'true');
      expect(graphsToggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Two Sum')).toBeInTheDocument();
      expect(screen.getByText('Word Ladder')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Collapse all' }));
      expect(arraysToggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();
    });

    it('filters catalog client-side and Clear filters resets without extra GET request', async () => {
      stubDsaApis();
      renderDSAPage();

      await screen.findByText('Core 75 Progress');
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();
      const initialCatalogCalls = API.get.mock.calls.filter(([u]) => u.startsWith('/catalog')).length;

      fireEvent.change(screen.getByLabelText('Filter catalog by Topic'), {
        target: { value: 'Graphs' },
      });
      expect(screen.getByText('Word Ladder')).toBeInTheDocument();
      expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();

      fireEvent.change(screen.getByLabelText('Filter catalog by Difficulty'), {
        target: { value: 'hard' },
      });
      fireEvent.change(screen.getByLabelText('Filter catalog by Status'), {
        target: { value: 'Revisit' },
      });
      fireEvent.change(screen.getByPlaceholderText('Search catalog problems or notes...'), {
        target: { value: 'BFS' },
      });
      expect(screen.getByText('Word Ladder')).toBeInTheDocument();

      // Non-matching search shows empty filtered state and Clear filters resets without GET /catalog
      fireEvent.change(screen.getByPlaceholderText('Search catalog problems or notes...'), {
        target: { value: 'zzz-no-match' },
      });
      expect(screen.getByText('No matching catalog problems')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(screen.getByRole('button', { name: /Arrays 2 \/ 2/i })).toHaveAttribute(
        'aria-expanded',
        'false'
      );
      expect(screen.getByRole('button', { name: /Graphs 0 \/ 1/i })).toHaveAttribute(
        'aria-expanded',
        'false'
      );

      const afterCatalogCalls = API.get.mock.calls.filter(([u]) => u.startsWith('/catalog')).length;
      expect(afterCatalogCalls).toBe(initialCatalogCalls);
    });

    it('updates catalog status via PATCH, shows toast, and rolls back on failure', async () => {
      stubDsaApis();
      const updatedItem = { ...MERN_CATALOG[1], status: 'Solved' };
      API.patch
        .mockResolvedValueOnce({ data: { success: true, data: updatedItem } })
        .mockRejectedValueOnce({ response: { data: { message: 'Progress save failed' } } });

      renderDSAPage();
      await screen.findByText('Core 75 Progress');

      fireEvent.click(screen.getByRole('button', { name: /Strings 0 \/ 1/i }));
      fireEvent.click(screen.getByRole('button', { name: /Graphs 0 \/ 1/i }));

      // Row select for Valid Anagram
      const rowSelect = screen.getByLabelText('Status for Valid Anagram');
      fireEvent.change(rowSelect, { target: { value: 'Solved' } });

      await waitFor(() => {
        expect(API.patch).toHaveBeenCalledWith('/catalog/cat-2/progress', { status: 'Solved' });
      });
      expect(await screen.findByText('Marked "Valid Anagram" as Solved!')).toBeInTheDocument();
      expect(rowSelect).toHaveValue('Solved');

      // Failure triggers optimistic rollback back to Revisit -> Word Ladder rollback
      const ladderSelect = screen.getByLabelText('Status for Word Ladder');
      expect(ladderSelect).toHaveValue('Revisit');

      fireEvent.change(ladderSelect, { target: { value: 'Solved' } });

      expect(await screen.findByRole('alert')).toHaveTextContent('Progress save failed');
      expect(ladderSelect).toHaveValue('Revisit');
    });

    it('saves status, solved date, and notes in Notes modal via PATCH and handles failure', async () => {
      stubDsaApis();
      const savedItem = {
        ...MERN_CATALOG[0],
        status: 'Revisit',
        solvedDate: '2026-03-10T00:00:00.000Z',
        notes: 'Updated O(n) hash map note',
      };
      API.patch
        .mockResolvedValueOnce({ data: { success: true, data: savedItem } })
        .mockRejectedValueOnce({ response: { data: { message: 'Notes update error' } } });

      renderDSAPage();
      await screen.findByText('Core 75 Progress');

      fireEvent.click(screen.getByRole('button', { name: /Arrays 2 \/ 2/i }));
      fireEvent.click(screen.getByRole('button', { name: /Graphs 0 \/ 1/i }));

      // Two Sum is only in Arrays row (Next up is Valid Anagram)
      fireEvent.click(screen.getByRole('button', { name: 'Notes for Two Sum' }));

      const modal = screen.getByRole('heading', { name: 'Two Sum' }).closest('.bg-white');
      fireEvent.change(within(modal).getByRole('combobox'), { target: { value: 'Revisit' } });
      fireEvent.change(modal.querySelector('input[type="date"]'), {
        target: { value: '2026-03-10' },
      });
      fireEvent.change(
        within(modal).getByPlaceholderText('Key insight, time/space complexity, edge cases...'),
        { target: { value: 'Updated O(n) hash map note' } }
      );

      fireEvent.click(within(modal).getByRole('button', { name: 'Save Notes' }));

      await waitFor(() => {
        expect(API.patch).toHaveBeenCalledWith('/catalog/cat-1/progress', {
          status: 'Revisit',
          notes: 'Updated O(n) hash map note',
          solvedDate: '2026-03-10',
        });
      });

      expect(await screen.findByText('Notes and progress saved!')).toBeInTheDocument();
      expect(screen.getByText('Updated O(n) hash map note')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Two Sum' })).not.toBeInTheDocument();

      // Failure keeps modal open and shows error toast (Word Ladder is not Next up)
      fireEvent.click(screen.getByRole('button', { name: 'Notes for Word Ladder' }));
      const failModal = screen.getByRole('heading', { name: 'Word Ladder' }).closest('.bg-white');
      fireEvent.click(within(failModal).getByRole('button', { name: 'Save Notes' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('Notes update error');
      expect(screen.getByRole('heading', { name: 'Word Ladder' })).toBeInTheDocument();
      await waitFor(() => {
        expect(within(failModal).getByRole('button', { name: 'Save Notes' })).toBeEnabled();
      });
    });
  });

  // ── Phase 3: Custom problems ───────────────────────────────────────────────
  describe('Phase 3: Custom problems', () => {
    it('displays custom table, type badges, notes fallback, and custom statistics', async () => {
      stubDsaApis();
      renderDSAPage();

      await screen.findByText('Core 75 Progress');
      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));

      expect(await screen.findByText('Trapping Rain Water')).toBeInTheDocument();
      expect(screen.getByText('Second Highest Salary')).toBeInTheDocument();
      expect(screen.getByText('Missing Value Imputation')).toBeInTheDocument();

      expect(screen.getByText('Total Custom').closest('.bg-white')).toHaveTextContent('3');
      expect(screen.getByText('Total Solved').closest('.bg-white')).toHaveTextContent('1');
      expect(screen.getByText('Hard Solved').closest('.bg-white')).toHaveTextContent('1');

      const table = screen.getByRole('table');
      expect(within(table).getByText('dsa')).toBeInTheDocument();
      expect(within(table).getByText('sql')).toBeInTheDocument();
      expect(within(table).getByText('python')).toBeInTheDocument();
      expect(within(table).getAllByText('—')).toHaveLength(2);
    });

    it('sends expected GET /dsa query params when search, filters, and sort change', async () => {
      stubDsaApis();
      renderDSAPage();

      await screen.findByText('Core 75 Progress');
      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));
      await screen.findByText('Trapping Rain Water');

      fireEvent.change(
        screen.getByPlaceholderText('Search custom problems by name or notes...'),
        { target: { value: 'Rain' } }
      );
      fireEvent.change(screen.getByLabelText('Filter by Topic'), { target: { value: 'Arrays' } });
      fireEvent.change(screen.getByLabelText('Filter by Difficulty'), {
        target: { value: 'Hard' },
      });
      fireEvent.change(screen.getByLabelText('Filter by Status'), { target: { value: 'Solved' } });
      fireEvent.change(screen.getByLabelText('Sort problems'), { target: { value: 'name' } });

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith(
          '/dsa?customOnly=true&search=Rain&topic=Arrays&difficulty=Hard&status=Solved&sort=name'
        );
      });
    });

    it('creates a custom problem via POST /dsa, switches to custom view, and refetches', async () => {
      const createdCustom = {
        _id: 'cust-new',
        problemName: 'Merge Intervals',
        type: 'dsa',
        platform: 'LeetCode',
        problemUrl: 'https://leetcode.com/problems/merge-intervals/',
        topic: 'Arrays',
        difficulty: 'Medium',
        status: 'Solved',
        notes: 'Sort by start time',
      };

      let dsaCalls = 0;
      API.get.mockImplementation((url) => {
        if (url.startsWith('/catalog')) {
          return Promise.resolve({ data: { success: true, data: MERN_CATALOG } });
        }
        if (url.startsWith('/dsa')) {
          dsaCalls += 1;
          return Promise.resolve({
            data: { success: true, data: dsaCalls === 1 ? [] : [createdCustom] },
          });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });
      API.post.mockResolvedValueOnce({ data: { success: true, data: createdCustom } });

      renderDSAPage();
      await screen.findByText('Core 75 Progress');

      // Start on Catalog tab, open modal via header button
      const catalogTab = screen.getByRole('tab', { name: /Catalog/i });
      const customTab = screen.getByRole('tab', { name: /My custom problems/i });
      expect(catalogTab).toHaveAttribute('aria-selected', 'true');

      fireEvent.click(screen.getByRole('button', { name: /Add custom problem/i }));
      const modal = screen
        .getByRole('heading', { name: 'Add Custom DSA Problem' })
        .closest('.bg-white');

      fireEvent.change(
        within(modal).getByPlaceholderText('e.g. Trapping Rain Water or Department Top Salaries'),
        { target: { value: 'Merge Intervals' } }
      );
      fireEvent.change(within(modal).getByPlaceholderText('https://leetcode.com/problems/...'), {
        target: { value: 'https://leetcode.com/problems/merge-intervals/' },
      });
      const selects = within(modal).getAllByRole('combobox');
      // Selects order in Add/Edit Custom Problem modal: [Type, Platform, Topic, Difficulty, Status]
      fireEvent.change(selects[3], { target: { value: 'Medium' } });
      fireEvent.change(selects[4], { target: { value: 'Solved' } });
      fireEvent.change(
        within(modal).getByPlaceholderText('Key observations, edge cases, time complexity...'),
        { target: { value: 'Sort by start time' } }
      );

      fireEvent.click(within(modal).getByRole('button', { name: 'Add Problem' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(
          '/dsa',
          expect.objectContaining({
            problemName: 'Merge Intervals',
            type: 'dsa',
            platform: 'LeetCode',
            problemUrl: 'https://leetcode.com/problems/merge-intervals/',
            topic: 'Arrays',
            difficulty: 'Medium',
            status: 'Solved',
            notes: 'Sort by start time',
          })
        );
      });

      expect(await screen.findByText('Custom problem added!')).toBeInTheDocument();
      expect(customTab).toHaveAttribute('aria-selected', 'true');
      expect(await screen.findByText('Merge Intervals')).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Add Custom DSA Problem' })).not.toBeInTheDocument();
    });

    it('edits a custom problem via PUT /dsa/:id while preserving legacy topic and supports deletion via ConfirmDialog', async () => {
      const legacyProblem = CUSTOM_PROBLEMS[2]; // topic: 'Bit Manipulation' (not in mern domainTopics)
      const updatedLegacy = { ...legacyProblem, status: 'Solved', notes: 'XOR trick' };

      let customList = [legacyProblem];
      API.get.mockImplementation((url) => {
        if (url.startsWith('/catalog')) {
          return Promise.resolve({ data: { success: true, data: MERN_CATALOG } });
        }
        if (url.startsWith('/dsa')) {
          return Promise.resolve({ data: { success: true, data: customList } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });
      API.put.mockImplementationOnce(async (_url, payload) => {
        customList = [{ ...legacyProblem, ...payload }];
        return { data: { success: true, data: customList[0] } };
      });
      API.delete.mockImplementationOnce(async () => {
        customList = [];
        return { data: { success: true } };
      });

      renderDSAPage();
      await screen.findByText('Core 75 Progress');
      fireEvent.click(screen.getByRole('tab', { name: /My custom problems/i }));
      await screen.findByText('Missing Value Imputation');

      // Edit legacy-topic problem
      fireEvent.click(screen.getByRole('button', { name: 'Edit Missing Value Imputation' }));
      const modal = screen
        .getByRole('heading', { name: 'Edit Custom DSA Problem' })
        .closest('.bg-white');

      const selects = within(modal).getAllByRole('combobox');
      // Topic select [2] preserves 'Bit Manipulation' even though it's not in MERN domainTopics
      expect(selects[2]).toHaveValue('Bit Manipulation');
      fireEvent.change(selects[4], { target: { value: 'Solved' } });
      fireEvent.change(
        within(modal).getByPlaceholderText('Key observations, edge cases, time complexity...'),
        { target: { value: updatedLegacy.notes } }
      );

      fireEvent.click(within(modal).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          '/dsa/cust-3',
          expect.objectContaining({
            problemName: 'Missing Value Imputation',
            topic: 'Bit Manipulation',
            status: 'Solved',
            notes: 'XOR trick',
          })
        );
      });
      expect(await screen.findByText('Problem updated successfully!')).toBeInTheDocument();

      // Delete problem via ConfirmDialog
      fireEvent.click(screen.getByRole('button', { name: 'Delete Missing Value Imputation' }));
      const confirmDialog = screen.getByRole('dialog');
      expect(within(confirmDialog).getByText('Delete DSA Problem')).toBeInTheDocument();

      fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith('/dsa/cust-3');
      });
      expect(await screen.findByText('Problem deleted successfully!')).toBeInTheDocument();
      expect(await screen.findByText('No custom problems logged yet')).toBeInTheDocument();
    });

    it('shows validation errors for missing problem name and invalid URL without calling API.post', async () => {
      stubDsaApis({ catalog: { success: true, data: [] }, custom: { success: true, data: [] } });
      renderDSAPage();

      await screen.findByText('No problems found in Core 75');
      fireEvent.click(screen.getByRole('button', { name: 'Add custom problem' }));

      const modal = screen
        .getByRole('heading', { name: 'Add Custom DSA Problem' })
        .closest('.bg-white');
      fireEvent.change(within(modal).getByPlaceholderText('https://leetcode.com/problems/...'), {
        target: { value: 'ftp://invalid-site.example/prob' },
      });

      const form = within(modal).getByRole('button', { name: 'Add Problem' }).closest('form');
      fireEvent.submit(form);

      expect(await within(modal).findByText('Problem name is required')).toBeInTheDocument();
      expect(
        within(modal).getByText('Please enter a valid URL (starting with http:// or https://)')
      ).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });
  });

  // ── Phase 4: Domain-specific behavior ──────────────────────────────────────
  describe('Phase 4: Domain-specific behavior', () => {
    it('loads core75 and uses DSA labels + dsa default type for MERN user', async () => {
      stubDsaApis();
      renderDSAPage();

      expect(await screen.findByRole('heading', { name: 'DSA Practice' })).toBeInTheDocument();
      expect(screen.getByText('MERN Developer')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Core 75/i })).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledWith('/catalog?sheet=core75');

      fireEvent.click(screen.getByRole('button', { name: /Add custom problem/i }));
      const modal = screen
        .getByRole('heading', { name: 'Add Custom DSA Problem' })
        .closest('.bg-white');
      const [typeSelect] = within(modal).getAllByRole('combobox');
      expect(typeSelect).toHaveValue('dsa');
    });

    it('loads sql30, uses SQL/Python labels + sql default type for Data Analyst, and re-fetches on domain change', async () => {
      stubDsaApis();
      const { rerender } = render(
        <MemoryRouter initialEntries={['/dsa']}>
          <ToastProvider>
            <Routes>
              <Route path="/dsa" element={<DSA />} />
            </Routes>
          </ToastProvider>
        </MemoryRouter>
      );

      await screen.findByText('Core 75 Progress');
      expect(API.get).toHaveBeenCalledWith('/catalog?sheet=core75');
      expect(API.get).toHaveBeenCalledWith('/dsa?customOnly=true&sort=newest');

      // Switch authenticated user's domain to data_analyst
      useAuth.mockReturnValue({
        user: { _id: 'user-1', name: 'Test Dev', domain: 'data_analyst', targetRole: 'Data Analyst' },
      });

      rerender(
        <MemoryRouter initialEntries={['/dsa']}>
          <ToastProvider>
            <Routes>
              <Route path="/dsa" element={<DSA />} />
            </Routes>
          </ToastProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/catalog?sheet=sql30');
      });
      expect(
        screen.getByRole('heading', { name: 'SQL and Python practice' })
      ).toBeInTheDocument();
      expect(screen.getByText('Data Analyst')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /SQL 30/i })).toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u.startsWith('/dsa'))).toHaveLength(2);

      fireEvent.click(screen.getByRole('button', { name: /Add custom problem/i }));
      const modal = screen
        .getByRole('heading', { name: 'Add Custom Practice Problem' })
        .closest('.bg-white');
      const [typeSelect] = within(modal).getAllByRole('combobox');
      expect(typeSelect).toHaveValue('sql');
    });

    it('portals custom problem and notes modals to document.body for viewport centering', async () => {
      API.get.mockImplementation((url) => {
        if (url.startsWith('/catalog')) {
          return Promise.resolve({ data: { success: true, data: MERN_CATALOG } });
        }
        if (url.startsWith('/dsa')) {
          return Promise.resolve({ data: { success: true, data: [] } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderDSAPage();
      await screen.findByText('Core 75 Progress');

      fireEvent.click(screen.getByRole('button', { name: /Add custom problem/i }));
      const customOverlay = screen
        .getByRole('heading', { name: 'Add Custom DSA Problem' })
        .closest('.fixed');
      expect(customOverlay.parentElement).toBe(document.body);
      expect(container.contains(customOverlay)).toBe(false);
      fireEvent.click(within(customOverlay).getByRole('button', { name: 'Close modal' }));

      fireEvent.click(screen.getByRole('button', { name: /Arrays/i }));
      fireEvent.click(screen.getByRole('button', { name: 'Notes for Two Sum' }));
      const notesOverlay = screen
        .getByRole('heading', { name: 'Two Sum' })
        .closest('.fixed');
      expect(notesOverlay.parentElement).toBe(document.body);
      expect(container.contains(notesOverlay)).toBe(false);
    });
  });
});
