import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CollaboratorsPresence } from '@/features/collaboration/CollaboratorsPresence';
import { ShareWorkspaceModal } from '@/features/collaboration/ShareWorkspaceModal';
import { MeetingPanel } from '@/features/meeting/MeetingPanel';
import { AcceptInvitePage } from '@/pages/AcceptInvitePage';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/useAuthStore';
describe('Phase 3 Collaboration & Sharing UI', () => {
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
    it('renders live presence count and collaborator roles popover', async () => {
        const user = userEvent.setup();
        render(<CollaboratorsPresence connected={true} collaborators={[
                {
                    socketId: 's1',
                    userId: 'u1',
                    name: 'Ada Lovelace',
                    email: 'ada@codespace.dev',
                    role: 'owner',
                    color: '#6366F1',
                },
                {
                    socketId: 's2',
                    userId: 'u2',
                    name: 'Grace Hopper',
                    email: 'grace@codespace.dev',
                    role: 'editor',
                    color: '#22C55E',
                },
            ]}/>);
        expect(screen.getByText('2 online')).toBeInTheDocument();
        await user.click(screen.getByTitle(/Active collaborators/i));
        expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
        expect(screen.getByText('editor')).toBeInTheDocument();
    });
    it('generates shareable invite link in ShareWorkspaceModal', async () => {
        const user = userEvent.setup();
        vi.spyOn(api, 'get').mockImplementation(async (url) => {
            if (url.includes('/collaborators')) {
                return {
                    data: {
                        data: {
                            owner: { _id: 'u1', name: 'Ada Lovelace', email: 'ada@codespace.dev' },
                            collaborators: [],
                        },
                    },
                };
            }
            return { data: { data: { invitations: [] } } };
        });
        vi.spyOn(api, 'post').mockResolvedValueOnce({
            data: {
                data: {
                    inviteUrl: 'http://localhost:5173/invite/abc123token',
                },
            },
        });
        render(<ShareWorkspaceModal open={true} onClose={() => { }} projectId="p1" userRole="owner"/>);
        await user.click(screen.getByRole('button', { name: /Generate Invite Link/i }));
        await waitFor(() => {
            expect(screen.getByLabelText(/Shareable invite link/i)).toHaveValue('http://localhost:5173/invite/abc123token');
        });
    });
    it('previews invitation and accepts it in AcceptInvitePage', async () => {
        const user = userEvent.setup();
        vi.spyOn(api, 'get').mockResolvedValueOnce({
            data: {
                data: {
                    invitation: {
                        _id: 'inv1',
                        project: {
                            _id: 'p1',
                            name: 'Team Graph Engine',
                            description: '',
                            language: 'typescript',
                        },
                        invitedBy: { name: 'Ada Lovelace', email: 'ada@codespace.dev' },
                        role: 'editor',
                        emailRestricted: false,
                        email: null,
                        expired: false,
                        accepted: false,
                    },
                },
            },
        });
        const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
            data: { data: { project: { _id: 'p1' }, role: 'editor' } },
        });
        render(<MemoryRouter initialEntries={['/invite/test-token']}>
        <Routes>
          <Route path="/invite/:token" element={<AcceptInvitePage />}/>
          <Route path="/workspace/:projectId" element={<div>Workspace Loaded</div>}/>
        </Routes>
      </MemoryRouter>);
        expect(await screen.findByText('Team Graph Engine')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Accept & Open Workspace/i }));
        expect(postSpy).toHaveBeenCalledWith('/invitations/test-token/accept');
        expect(await screen.findByText('Workspace Loaded')).toBeInTheDocument();
    });

    it('renders MeetingPanel pre-join and active call controls', async () => {
        const user = userEvent.setup();
        const joinCall = vi.fn();
        const toggleMic = vi.fn();
        const leaveCall = vi.fn();

        const { rerender } = render(
            <MeetingPanel
                open={true}
                onClose={() => {}}
                user={{ name: 'Ada Lovelace' }}
                meeting={{
                    connected: true,
                    inCall: false,
                    joining: false,
                    audioEnabled: true,
                    videoEnabled: true,
                    screenSharing: false,
                    mediaNotice: null,
                    localStream: null,
                    remotePeers: [],
                    callParticipants: [{ socketId: 's2', name: 'Grace Hopper' }],
                    joinCall,
                    leaveCall,
                    toggleMic,
                    toggleCamera: vi.fn(),
                    toggleScreenShare: vi.fn(),
                }}
            />
        );

        expect(screen.getByText('Grace Hopper')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /Join Meeting/i }));
        expect(joinCall).toHaveBeenCalledWith({ withAudio: true, withVideo: true });

        rerender(
            <MeetingPanel
                open={true}
                onClose={() => {}}
                user={{ name: 'Ada Lovelace' }}
                meeting={{
                    connected: true,
                    inCall: true,
                    joining: false,
                    audioEnabled: true,
                    videoEnabled: false,
                    screenSharing: false,
                    mediaNotice: null,
                    localStream: null,
                    remotePeers: [],
                    callParticipants: [],
                    joinCall,
                    leaveCall,
                    toggleMic,
                    toggleCamera: vi.fn(),
                    toggleScreenShare: vi.fn(),
                }}
            />
        );

        await user.click(screen.getByRole('button', { name: /Mute microphone/i }));
        expect(toggleMic).toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: /Leave meeting/i }));
        expect(leaveCall).toHaveBeenCalled();
    });
});
