import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  PhoneCall,
  PhoneOff,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

function VideoTile({
  name,
  color,
  stream,
  isLocal = false,
  audioEnabled = true,
  videoEnabled = true,
  screenSharing = false,
  spotlighted = false,
  onToggleSpotlight,
}) {
  const videoRef = useRef(null);
  const [hasLiveVideo, setHasLiveVideo] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream || null;

    const checkVideo = () => {
      const tracks = stream?.getVideoTracks() || [];
      setHasLiveVideo(
        tracks.some((t) => t.readyState === 'live' && t.enabled) &&
          (videoEnabled || screenSharing)
      );
    };

    checkVideo();
    const interval = setInterval(checkVideo, 500);
    return () => {
      clearInterval(interval);
      if (el) el.srcObject = null;
    };
  }, [stream, videoEnabled, screenSharing]);

  const initials = (name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={cn(
        'relative rounded-xl border border-border bg-[#0B0F19] overflow-hidden flex items-center justify-center group',
        spotlighted ? 'aspect-video col-span-full' : 'aspect-video'
      )}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={cn(
          'h-full w-full object-cover',
          isLocal && !screenSharing && 'scale-x-[-1]',
          !hasLiveVideo && 'hidden'
        )}
      />

      {!hasLiveVideo && (
        <div className="flex flex-col items-center justify-center gap-1.5 p-4">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-slate-950 border-2 border-white/20"
            style={{ backgroundColor: color || '#6366F1' }}
          >
            {initials}
          </div>
          <span className="text-[11px] text-muted-foreground">Camera off</span>
        </div>
      )}

      {/* Overlay badge */}
      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-black/70 backdrop-blur-sm px-2 py-0.5 text-[11px] font-medium text-foreground max-w-[75%] truncate">
          <span
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: color || '#6366F1' }}
          />
          <span className="truncate">
            {name}
            {isLocal ? ' (You)' : ''}
          </span>
          {screenSharing && (
            <span className="text-[10px] text-emerald-400 font-semibold">• Screen</span>
          )}
        </span>

        <div className="flex items-center gap-1">
          <span
            className={cn(
              'flex h-5 w-5 items-center justify-center rounded bg-black/70',
              audioEnabled ? 'text-emerald-400' : 'text-red-400'
            )}
            title={audioEnabled ? 'Mic on' : 'Mic muted'}
          >
            {audioEnabled ? <Mic className="h-3 w-3" /> : <MicOff className="h-3 w-3" />}
          </span>
          {onToggleSpotlight && (
            <button
              type="button"
              onClick={onToggleSpotlight}
              title={spotlighted ? 'Exit spotlight' : 'Spotlight tile'}
              className="flex h-5 w-5 items-center justify-center rounded bg-black/70 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {spotlighted ? (
                <Minimize2 className="h-3 w-3" />
              ) : (
                <Maximize2 className="h-3 w-3" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MeetingPanel({ open, onClose, user, meeting }) {
  const [preJoinAudio, setPreJoinAudio] = useState(true);
  const [preJoinVideo, setPreJoinVideo] = useState(true);
  const [spotlightId, setSpotlightId] = useState(null);

  if (!open) return null;

  const {
    connected,
    inCall,
    joining,
    audioEnabled,
    videoEnabled,
    screenSharing,
    mediaNotice,
    localStream,
    remotePeers,
    callParticipants,
    joinCall,
    leaveCall,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  } = meeting;

  return (
    <aside className="w-72 sm:w-80 border-l border-border bg-surface flex flex-col min-h-0 shrink-0">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-secondary" />
          <span className="text-xs font-semibold">Team Meeting</span>
          {callParticipants.length > 0 && (
            <Badge variant="success">{callParticipants.length} live</Badge>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close meeting panel"
          className="rounded p-1 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {!inCall ? (
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary/15 border border-secondary/30 text-secondary">
                <PhoneCall className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Pair Programming Huddle</p>
                <p className="text-[11px] text-muted-foreground">
                  WebRTC voice, video &amp; screen sharing
                </p>
              </div>
            </div>

            {callParticipants.length > 0 ? (
              <div className="rounded-lg border border-secondary/30 bg-secondary/10 p-2.5 space-y-1.5">
                <p className="text-[11px] font-medium text-emerald-300 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  {callParticipants.length} teammate
                  {callParticipants.length > 1 ? 's' : ''} currently in call
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {callParticipants.map((p) => (
                    <span
                      key={p.socketId}
                      className="rounded bg-surface px-2 py-0.5 text-[11px] text-foreground border border-border"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No active meeting right now. Start a huddle and teammates in this workspace
                will see a live invite indicator.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant={preJoinAudio ? 'secondary' : 'danger'}
                onClick={() => setPreJoinAudio((v) => !v)}
              >
                {preJoinAudio ? (
                  <>
                    <Mic className="h-3.5 w-3.5 text-secondary" />
                    Mic On
                  </>
                ) : (
                  <>
                    <MicOff className="h-3.5 w-3.5" />
                    Mic Off
                  </>
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={preJoinVideo ? 'secondary' : 'danger'}
                onClick={() => setPreJoinVideo((v) => !v)}
              >
                {preJoinVideo ? (
                  <>
                    <Video className="h-3.5 w-3.5 text-secondary" />
                    Cam On
                  </>
                ) : (
                  <>
                    <VideoOff className="h-3.5 w-3.5" />
                    Cam Off
                  </>
                )}
              </Button>
            </div>

            <Button
              type="button"
              variant="success"
              className="w-full"
              disabled={!connected || joining}
              onClick={() =>
                void joinCall({ withAudio: preJoinAudio, withVideo: preJoinVideo })
              }
            >
              {joining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <PhoneCall className="h-4 w-4" />
                  Join Meeting
                </>
              )}
            </Button>

            {!connected && (
              <p className="text-[11px] text-amber-300 text-center">
                Waiting for workspace Socket.IO connection...
              </p>
            )}
          </div>
        </div>
      ) : (
        <>
          {mediaNotice && (
            <div className="mx-3 mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              {mediaNotice}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            <div className="grid grid-cols-1 gap-2.5">
              {remotePeers.map((peer) => (
                <VideoTile
                  key={peer.socketId}
                  name={peer.participant?.name || 'Collaborator'}
                  color={peer.participant?.color}
                  stream={peer.stream}
                  audioEnabled={peer.participant?.audioEnabled ?? true}
                  videoEnabled={peer.participant?.videoEnabled ?? false}
                  screenSharing={peer.participant?.screenSharing ?? false}
                  spotlighted={spotlightId === peer.socketId}
                  onToggleSpotlight={() =>
                    setSpotlightId((prev) =>
                      prev === peer.socketId ? null : peer.socketId
                    )
                  }
                />
              ))}

              <VideoTile
                name={user?.name || 'You'}
                color="#6366F1"
                stream={localStream}
                isLocal={true}
                audioEnabled={audioEnabled}
                videoEnabled={videoEnabled}
                screenSharing={screenSharing}
                spotlighted={spotlightId === 'local'}
                onToggleSpotlight={() =>
                  setSpotlightId((prev) => (prev === 'local' ? null : 'local'))
                }
              />
            </div>

            {remotePeers.length === 0 && (
              <p className="text-center text-xs text-muted-foreground pt-2">
                Waiting for teammates to join the call...
              </p>
            )}
          </div>

          {/* Call Controls Footer */}
          <div className="border-t border-border bg-card p-2.5 flex items-center justify-center gap-2">
            <Button
              size="icon"
              variant={audioEnabled ? 'secondary' : 'danger'}
              onClick={() => void toggleMic()}
              title={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
              aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
            >
              {audioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            </Button>

            <Button
              size="icon"
              variant={videoEnabled ? 'secondary' : 'danger'}
              onClick={() => void toggleCamera()}
              title={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
              aria-label={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
            >
              {videoEnabled ? (
                <Video className="h-4 w-4" />
              ) : (
                <VideoOff className="h-4 w-4" />
              )}
            </Button>

            <Button
              size="icon"
              variant={screenSharing ? 'default' : 'secondary'}
              onClick={() => void toggleScreenShare()}
              title={screenSharing ? 'Stop screen share' : 'Share screen'}
              aria-label={screenSharing ? 'Stop screen share' : 'Share screen'}
            >
              {screenSharing ? (
                <MonitorOff className="h-4 w-4" />
              ) : (
                <MonitorUp className="h-4 w-4" />
              )}
            </Button>

            <Button
              size="sm"
              variant="danger"
              onClick={leaveCall}
              title="Leave meeting"
              aria-label="Leave meeting"
              className="px-3"
            >
              <PhoneOff className="h-4 w-4" />
              <span>Leave</span>
            </Button>
          </div>
        </>
      )}
    </aside>
  );
}
