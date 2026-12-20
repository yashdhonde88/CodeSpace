import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { TerminalPanel } from '@/features/execution/TerminalPanel';
import { FileExplorer } from '@/features/files/FileExplorer';
import { useIdeStore } from '@/store/useIdeStore';
describe('Phase 2 IDE Explorer and Terminal', () => {
    beforeEach(() => {
        useIdeStore.getState().resetWorkspace();
        useIdeStore.setState({
            project: {
                _id: 'p1',
                name: 'Demo IDE',
                description: '',
                owner: { _id: 'u1', name: 'Ada', email: 'ada@codespace.dev' },
                language: 'python',
                visibility: 'private',
                collaborators: [],
                userRole: 'owner',
                lastOpenedAt: new Date().toISOString(),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            },
            files: [
                {
                    _id: 'f-dir',
                    projectId: 'p1',
                    name: 'src',
                    path: 'src',
                    type: 'folder',
                    language: 'plaintext',
                    content: '',
                    size: 0,
                    createdAt: '',
                    updatedAt: '',
                },
                {
                    _id: 'f-main',
                    projectId: 'p1',
                    name: 'main.py',
                    path: 'src/main.py',
                    type: 'file',
                    language: 'python',
                    content: 'print("hello")',
                    size: 14,
                    createdAt: '',
                    updatedAt: '',
                },
            ],
            openTabIds: ['f-main'],
            activeFileId: 'f-main',
            activeExecution: {
                _id: 'e1',
                projectId: 'p1',
                userId: 'u1',
                language: 'python',
                sourceCode: 'print("hello")',
                stdin: '',
                status: 'completed',
                output: 'hello\n',
                error: '',
                compileOutput: '',
                executionTime: 0.015,
                memoryUsed: 8192,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
            },
        });
    });
    it('renders nested files and opens file tab on click', async () => {
        const user = userEvent.setup();
        render(<FileExplorer projectId="p1" canEdit={true}/>);
        expect(screen.getByText('src')).toBeInTheDocument();
        expect(screen.getByText('main.py')).toBeInTheDocument();
        // Collapse folder and verify child hides
        await user.click(screen.getByText('src'));
        expect(screen.queryByText('main.py')).not.toBeInTheDocument();
        // Expand back
        await user.click(screen.getByText('src'));
        expect(screen.getByText('main.py')).toBeInTheDocument();
    });
    it('displays execution output, metrics, and switches to stdin tab', async () => {
        const user = userEvent.setup();
        render(<TerminalPanel />);
        expect(screen.getByText('Completed')).toBeInTheDocument();
        expect(screen.getByText('hello')).toBeInTheDocument();
        expect(screen.getByText('0.015s')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Input \(stdin\)/i }));
        const stdinBox = screen.getByPlaceholderText(/Enter stdin lines here/i);
        await user.type(stdinBox, '42');
        expect(useIdeStore.getState().stdin).toBe('42');
    });
});
