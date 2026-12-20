import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AiAssistantPanel } from '@/features/ai/AiAssistantPanel';
import { VersionHistoryPanel } from '@/features/versions/VersionHistoryPanel';
import { SettingsPage } from '@/pages/SettingsPage';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
describe('Phase 4 Version History, Settings & AI Assistant UI', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        useAuthStore.setState({
            user: {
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
                createdAt: '',
                updatedAt: '',
            },
            accessToken: 'token-123',
            initialized: true,
        });
    });
    it('displays snapshot list and saves a new snapshot in VersionHistoryPanel', async () => {
        const user = userEvent.setup();
        vi.spyOn(api, 'get').mockResolvedValue({
            data: {
                data: {
                    versions: [
                        {
                            _id: 'v1',
                            projectId: 'p1',
                            fileId: 'f1',
                            userId: { _id: 'u1', name: 'Ada Lovelace', email: 'ada@codespace.dev' },
                            content: 'console.log("v1")',
                            contentHash: 'hash1',
                            message: 'Initial commit',
                            createdAt: new Date().toISOString(),
                        },
                    ],
                },
            },
        });
        const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
            data: { data: { deduplicated: false, version: {} } },
        });
        render(<VersionHistoryPanel open={true} onClose={() => { }} canEdit={true} activeFile={{
                _id: 'f1',
                projectId: 'p1',
                name: 'index.js',
                path: 'src/index.js',
                type: 'file',
                language: 'javascript',
                content: 'console.log("v2")',
                size: 17,
                createdAt: '',
                updatedAt: '',
            }}/>);
        expect(await screen.findByText('Initial commit')).toBeInTheDocument();
        await user.type(screen.getByPlaceholderText(/Snapshot note/i), 'Before refactor');
        await user.click(screen.getByRole('button', { name: /^Save$/i }));
        expect(postSpy).toHaveBeenCalledWith('/files/f1/versions', {
            message: 'Before refactor',
            content: 'console.log("v2")',
        });
    });
    it('saves user preferences on SettingsPage', async () => {
        const user = userEvent.setup();
        vi.spyOn(api, 'get').mockResolvedValue({
            data: {
                data: {
                    judge0: { configured: false },
                    redis: { configured: false, mode: 'in-memory-fallback' },
                    storage: { configured: false, provider: 'mongodb-fallback' },
                    githubOAuth: { configured: false },
                },
            },
        });
        const patchSpy = vi.spyOn(api, 'patch').mockResolvedValueOnce({
            data: {
                data: {
                    user: {
                        ...useAuthStore.getState().user,
                        name: 'Ada Prime',
                    },
                },
            },
        });
        render(<MemoryRouter>
        <SettingsPage />
      </MemoryRouter>);
        const nameInput = screen.getByLabelText(/Display name/i);
        await user.clear(nameInput);
        await user.type(nameInput, 'Ada Prime');
        await user.click(screen.getByRole('button', { name: /Save Preferences/i }));
        await waitFor(() => {
            expect(patchSpy).toHaveBeenCalledWith('/auth/me', expect.objectContaining({ name: 'Ada Prime' }));
        });
    });
    it('handles unconfigured AI status gracefully in AiAssistantPanel', async () => {
        vi.spyOn(api, 'get').mockResolvedValueOnce({
            data: { data: { configured: false, provider: null } },
        });
        render(<AiAssistantPanel open={true} onClose={() => { }} activeFile={null}/>);
        expect(await screen.findByText(/AI Provider Key Not Configured/i)).toBeInTheDocument();
    });
});
