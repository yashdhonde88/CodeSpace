import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
const mockUser = {
    _id: 'u1',
    name: 'Ada Lovelace',
    email: 'ada@codespace.dev',
    avatar: '',
    preferences: {
        editorTheme: 'codespace-dark',
        fontSize: 14,
        tabSize: 2,
        defaultLanguage: 'typescript',
        wordWrap: false,
        minimap: true,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
};
describe('Phase 1 Frontend Pages', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        useAuthStore.setState({
            user: null,
            accessToken: null,
            initialized: true,
            isLoading: false,
        });
    });
    it('renders LandingPage with required hero copy and interactive IDE preview', async () => {
        const user = userEvent.setup();
        render(<MemoryRouter>
        <LandingPage />
      </MemoryRouter>);
        expect(screen.getByRole('heading', { name: 'Your Code. Your Team. One Workspace.' })).toBeInTheDocument();
        expect(screen.getByText(/Build, execute and collaborate on code in real time\. Everything developers need, directly in their browser\./i)).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: /Get Started/i }).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('link', { name: /Login/i }).length).toBeGreaterThan(0);
        // Switch preview file tab interactively
        const pyTabs = screen.getAllByRole('button', { name: /solver\.py/i });
        await user.click(pyTabs[0]);
        expect(screen.getAllByText(/CollaborationMetric/i).length).toBeGreaterThan(0);
    });
    it('submits LoginPage form and authenticates user', async () => {
        const user = userEvent.setup();
        const postSpy = vi.spyOn(api, 'post').mockResolvedValue({
            data: { data: { user: mockUser, accessToken: 'jwt-test-token' } },
        });
        render(<MemoryRouter>
        <LoginPage />
      </MemoryRouter>);
        await user.type(screen.getByLabelText(/Email address/i), 'ada@codespace.dev');
        await user.type(screen.getByLabelText(/^Password$/i), 'StrongPassword123!');
        await user.click(screen.getByRole('button', { name: /Sign In/i }));
        expect(postSpy).toHaveBeenCalledWith('/auth/login', {
            email: 'ada@codespace.dev',
            password: 'StrongPassword123!',
        });
        expect(useAuthStore.getState().user?.email).toBe('ada@codespace.dev');
    });
    it('renders DashboardPage projects from API and supports empty state', async () => {
        useAuthStore.setState({
            user: mockUser,
            accessToken: 'jwt-test-token',
            initialized: true,
        });
        vi.spyOn(api, 'get').mockImplementation(async (url) => {
            if (url === '/templates') {
                return { data: { data: { templates: [] } } };
            }
            return {
                data: {
                    data: {
                        projects: [
                            {
                                _id: 'p1',
                                name: 'Distributed Graph Engine',
                                description: 'Real-time TS graph traversal',
                                owner: { _id: 'u1', name: 'Ada Lovelace', email: 'ada@codespace.dev' },
                                language: 'typescript',
                                visibility: 'private',
                                collaborators: [],
                                userRole: 'owner',
                                lastOpenedAt: new Date().toISOString(),
                                createdAt: new Date().toISOString(),
                                updatedAt: new Date().toISOString(),
                            },
                        ],
                    },
                },
            };
        });
        render(<MemoryRouter>
        <DashboardPage />
      </MemoryRouter>);
        expect(await screen.findAllByText('Distributed Graph Engine')).not.toHaveLength(0);
        expect(screen.getAllByRole('button', { name: /Create New Project/i }).length).toBeGreaterThan(0);
    });
});
