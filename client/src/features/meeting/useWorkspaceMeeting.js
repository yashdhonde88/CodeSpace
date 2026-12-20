import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from '@/store/useToastStore';

function getIceServers() {
  const custom = import.meta.env.VITE_ICE_SERVERS;
  if (custom) {
    try {
      const parsed = JSON.parse(custom);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // ignore invalid JSON and fall back to STUN
    }
  }
  return [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ];
}

export function useWorkspaceMeeting({ projectId, socket, connected, callParticipants }) {
  const [inCall, setInCall] = useState(false);
  const [joining, setJoining] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [mediaNotice, setMediaNotice] = useState(null);

  const [localStream, setLocalStream] = useState(null);
  const [remotePeers, setRemotePeers] = useState([]);

  const peersRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const screenTrackRef = useRef(null);
  const cameraTrackRef = useRef(null);
  const inCallRef = useRef(false);

  const syncRemotePeersState = useCallback(() => {
    const next = [];
    peersRef.current.forEach((entry, socketId) => {
      const meta = callParticipants.find((p) => p.socketId === socketId) || entry.participant;
      next.push({
        socketId,
        participant: meta,
        stream: entry.stream,
      });
    });
    setRemotePeers(next);
  }, [callParticipants]);

  useEffect(() => {
    if (inCall) {
      syncRemotePeersState();
    }
  }, [callParticipants, inCall, syncRemotePeersState]);

  const cleanupPeer = useCallback((targetSocketId) => {
    const entry = peersRef.current.get(targetSocketId);
    if (entry) {
      entry.pc.close();
      peersRef.current.delete(targetSocketId);
    }
    pendingIceRef.current.delete(targetSocketId);
  }, []);

  const leaveCall = useCallback(() => {
    if (inCallRef.current && socket?.connected && projectId) {
      socket.emit('rtc:leave', { projectId });
    }
    inCallRef.current = false;

    peersRef.current.forEach((entry) => entry.pc.close());
    peersRef.current.clear();
    pendingIceRef.current.clear();

    if (screenTrackRef.current) {
      screenTrackRef.current.stop();
      screenTrackRef.current = null;
    }
    if (cameraTrackRef.current) {
      cameraTrackRef.current.stop();
      cameraTrackRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    setLocalStream(null);
    setRemotePeers([]);
    setScreenSharing(false);
    setInCall(false);
    setJoining(false);
  }, [projectId, socket]);

  const createPeerConnection = useCallback(
    (targetSocketId, participant) => {
      const existing = peersRef.current.get(targetSocketId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      const remoteStream = new MediaStream();

      const currentLocal = localStreamRef.current;
      const audioTrack = currentLocal?.getAudioTracks()[0] || null;
      const activeVideoTrack = screenTrackRef.current || currentLocal?.getVideoTracks()[0] || null;

      if (audioTrack) {
        pc.addTrack(audioTrack, currentLocal);
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      }

      if (activeVideoTrack) {
        pc.addTrack(activeVideoTrack, currentLocal || new MediaStream([activeVideoTrack]));
      } else {
        pc.addTransceiver('video', { direction: 'recvonly' });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && socket?.connected && projectId) {
          socket.emit('rtc:ice-candidate', {
            projectId,
            targetSocketId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
              remoteStream.addTrack(track);
            }
          });
        } else if (event.track) {
          if (!remoteStream.getTracks().some((t) => t.id === event.track.id)) {
            remoteStream.addTrack(event.track);
          }
        }
        syncRemotePeersState();
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          cleanupPeer(targetSocketId);
          syncRemotePeersState();
        }
      };

      const entry = { pc, stream: remoteStream, participant };
      peersRef.current.set(targetSocketId, entry);
      syncRemotePeersState();
      return entry;
    },
    [cleanupPeer, projectId, socket, syncRemotePeersState]
  );

  const renegotiateWithPeer = useCallback(
    async (targetSocketId, entry) => {
      if (!socket?.connected || !projectId) return;
      const offer = await entry.pc.createOffer();
      await entry.pc.setLocalDescription(offer);
      socket.emit('rtc:offer', {
        projectId,
        targetSocketId,
        sdp: entry.pc.localDescription,
      });
    },
    [projectId, socket]
  );

  // Register Socket.IO signaling listeners
  useEffect(() => {
    if (!socket) return;

    const handleOffer = async (payload) => {
      if (!inCallRef.current || payload.projectId !== projectId) return;
      const entry = createPeerConnection(payload.fromSocketId, payload.participant);
      await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));

      const queued = pendingIceRef.current.get(payload.fromSocketId) || [];
      pendingIceRef.current.delete(payload.fromSocketId);
      for (const candidate of queued) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }

      const answer = await entry.pc.createAnswer();
      await entry.pc.setLocalDescription(answer);
      socket.emit('rtc:answer', {
        projectId,
        targetSocketId: payload.fromSocketId,
        sdp: entry.pc.localDescription,
      });
    };

    const handleAnswer = async (payload) => {
      if (!inCallRef.current || payload.projectId !== projectId) return;
      const entry = peersRef.current.get(payload.fromSocketId);
      if (!entry) return;
      await entry.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));

      const queued = pendingIceRef.current.get(payload.fromSocketId) || [];
      pendingIceRef.current.delete(payload.fromSocketId);
      for (const candidate of queued) {
        await entry.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    };

    const handleIceCandidate = async (payload) => {
      if (!inCallRef.current || payload.projectId !== projectId || !payload.candidate) return;
      const entry = peersRef.current.get(payload.fromSocketId);
      if (!entry || !entry.pc.remoteDescription) {
        const list = pendingIceRef.current.get(payload.fromSocketId) || [];
        list.push(payload.candidate);
        pendingIceRef.current.set(payload.fromSocketId, list);
        return;
      }
      await entry.pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };

    const handleUserLeft = (payload) => {
      if (payload.projectId !== projectId) return;
      cleanupPeer(payload.socketId);
      syncRemotePeersState();
    };

    socket.on('rtc:offer', handleOffer);
    socket.on('rtc:answer', handleAnswer);
    socket.on('rtc:ice-candidate', handleIceCandidate);
    socket.on('rtc:user-left', handleUserLeft);

    return () => {
      socket.off('rtc:offer', handleOffer);
      socket.off('rtc:answer', handleAnswer);
      socket.off('rtc:ice-candidate', handleIceCandidate);
      socket.off('rtc:user-left', handleUserLeft);
    };
  }, [cleanupPeer, createPeerConnection, projectId, socket, syncRemotePeersState]);

  useEffect(() => {
    return () => {
      leaveCall();
    };
  }, [leaveCall]);

  const joinCall = useCallback(
    async ({ withAudio = true, withVideo = true } = {}) => {
      if (!socket?.connected || !projectId) {
        toast.error('Real-time connection not ready', 'Wait for workspace sync before joining the meeting.');
        return;
      }
      if (typeof RTCPeerConnection === 'undefined') {
        toast.error('WebRTC is not supported in this browser');
        return;
      }

      setJoining(true);
      setMediaNotice(null);

      let stream = null;
      let actualAudio = false;
      let actualVideo = false;

      if (navigator.mediaDevices?.getUserMedia && (withAudio || withVideo)) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: withAudio,
            video: withVideo,
          });
          actualAudio = stream.getAudioTracks().length > 0;
          actualVideo = stream.getVideoTracks().length > 0;
        } catch {
          if (withAudio && withVideo) {
            try {
              stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
              actualAudio = stream.getAudioTracks().length > 0;
              actualVideo = false;
              setMediaNotice('Camera unavailable — joined with audio only.');
            } catch {
              setMediaNotice('Microphone/camera permission unavailable — joined in listen-only mode.');
            }
          } else {
            setMediaNotice('Microphone/camera permission unavailable — joined in listen-only mode.');
          }
        }
      } else {
        setMediaNotice('Media devices unavailable — joined in listen-only mode.');
      }

      localStreamRef.current = stream;
      cameraTrackRef.current = stream?.getVideoTracks()[0] || null;
      setLocalStream(stream);
      setAudioEnabled(actualAudio);
      setVideoEnabled(actualVideo);

      socket.emit(
        'rtc:join',
        { projectId, audioEnabled: actualAudio, videoEnabled: actualVideo },
        async (ack) => {
          setJoining(false);
          if (!ack?.ok) {
            toast.error('Could not join meeting', ack?.error || 'Signaling failed');
            leaveCall();
            return;
          }

          inCallRef.current = true;
          setInCall(true);

          // Initiate WebRTC offers to all peers already in the call
          const others = ack.participants || [];
          for (const peer of others) {
            try {
              const entry = createPeerConnection(peer.socketId, peer);
              await renegotiateWithPeer(peer.socketId, entry);
            } catch {
              // ignore transient offer error
            }
          }
        }
      );
    },
    [createPeerConnection, leaveCall, projectId, renegotiateWithPeer, socket]
  );

  const toggleMic = useCallback(async () => {
    const stream = localStreamRef.current;
    const existingTrack = stream?.getAudioTracks()[0];
    if (existingTrack) {
      const next = !existingTrack.enabled;
      existingTrack.enabled = next;
      setAudioEnabled(next);
      socket?.emit('rtc:media-state', { projectId, audioEnabled: next });
      return;
    }

    // Lazily request microphone if user joined listen-only
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const track = audioStream.getAudioTracks()[0];
      if (!track) return;

      const targetStream = localStreamRef.current || new MediaStream();
      targetStream.addTrack(track);
      localStreamRef.current = targetStream;
      setLocalStream(new MediaStream(targetStream.getTracks()));
      setAudioEnabled(true);
      setMediaNotice(null);

      for (const [sid, entry] of peersRef.current.entries()) {
        const sender = entry.pc.getSenders().find((s) => s.track?.kind === 'audio' || (!s.track && entry.pc.getTransceivers().some((t) => t.sender === s && t.receiver.track.kind === 'audio')));
        if (sender) {
          await sender.replaceTrack(track);
          const transceiver = entry.pc.getTransceivers().find((t) => t.sender === sender);
          if (transceiver) transceiver.direction = 'sendrecv';
        } else {
          entry.pc.addTrack(track, targetStream);
        }
        await renegotiateWithPeer(sid, entry);
      }

      socket?.emit('rtc:media-state', { projectId, audioEnabled: true });
    } catch {
      toast.error('Microphone access denied');
    }
  }, [projectId, renegotiateWithPeer, socket]);

  const replaceOutgoingVideoTrack = useCallback(
    async (newTrack) => {
      for (const [sid, entry] of peersRef.current.entries()) {
        const sender = entry.pc
          .getSenders()
          .find(
            (s) =>
              s.track?.kind === 'video' ||
              entry.pc
                .getTransceivers()
                .some((t) => t.sender === s && t.receiver.track?.kind === 'video')
          );

        if (sender) {
          await sender.replaceTrack(newTrack);
          const transceiver = entry.pc.getTransceivers().find((t) => t.sender === sender);
          if (transceiver && newTrack) {
            transceiver.direction = 'sendrecv';
            await renegotiateWithPeer(sid, entry);
          }
        } else if (newTrack) {
          const stream = localStreamRef.current || new MediaStream();
          entry.pc.addTrack(newTrack, stream);
          await renegotiateWithPeer(sid, entry);
        }
      }
    },
    [renegotiateWithPeer]
  );

  const toggleCamera = useCallback(async () => {
    if (screenSharing) {
      toast.info('Stop screen sharing before toggling camera');
      return;
    }
    const stream = localStreamRef.current;
    const existingTrack = stream?.getVideoTracks()[0];
    if (existingTrack) {
      const next = !existingTrack.enabled;
      existingTrack.enabled = next;
      setVideoEnabled(next);
      socket?.emit('rtc:media-state', { projectId, videoEnabled: next });
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const videoStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const track = videoStream.getVideoTracks()[0];
      if (!track) return;

      cameraTrackRef.current = track;
      const targetStream = localStreamRef.current || new MediaStream();
      targetStream.addTrack(track);
      localStreamRef.current = targetStream;
      setLocalStream(new MediaStream(targetStream.getTracks()));
      setVideoEnabled(true);
      setMediaNotice(null);

      await replaceOutgoingVideoTrack(track);
      socket?.emit('rtc:media-state', { projectId, videoEnabled: true });
    } catch {
      toast.error('Camera access denied');
    }
  }, [projectId, replaceOutgoingVideoTrack, screenSharing, socket]);

  const stopScreenShare = useCallback(async () => {
    if (!screenTrackRef.current) return;
    screenTrackRef.current.stop();
    screenTrackRef.current = null;
    setScreenSharing(false);

    const camTrack = cameraTrackRef.current;
    if (camTrack && camTrack.readyState === 'live') {
      const audioTracks = localStreamRef.current?.getAudioTracks() || [];
      const restored = new MediaStream([...audioTracks, camTrack]);
      localStreamRef.current = restored;
      setLocalStream(restored);
      setVideoEnabled(camTrack.enabled);
      await replaceOutgoingVideoTrack(camTrack);
      socket?.emit('rtc:media-state', {
        projectId,
        screenSharing: false,
        videoEnabled: camTrack.enabled,
      });
    } else {
      const audioTracks = localStreamRef.current?.getAudioTracks() || [];
      const restored = audioTracks.length ? new MediaStream(audioTracks) : null;
      localStreamRef.current = restored;
      setLocalStream(restored);
      setVideoEnabled(false);
      await replaceOutgoingVideoTrack(null);
      socket?.emit('rtc:media-state', {
        projectId,
        screenSharing: false,
        videoEnabled: false,
      });
    }
  }, [projectId, replaceOutgoingVideoTrack, socket]);

  const toggleScreenShare = useCallback(async () => {
    if (screenSharing) {
      await stopScreenShare();
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      toast.error('Screen sharing is not supported in this browser');
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenTrackRef.current = screenTrack;
      screenTrack.onended = () => {
        void stopScreenShare();
      };

      const audioTracks = localStreamRef.current?.getAudioTracks() || [];
      const combined = new MediaStream([...audioTracks, screenTrack]);
      localStreamRef.current = combined;
      setLocalStream(combined);
      setScreenSharing(true);

      await replaceOutgoingVideoTrack(screenTrack);
      socket?.emit('rtc:media-state', {
        projectId,
        screenSharing: true,
        videoEnabled: true,
      });
    } catch {
      // User cancelled screen share prompt
    }
  }, [projectId, replaceOutgoingVideoTrack, screenSharing, socket, stopScreenShare]);

  return {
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
  };
}
