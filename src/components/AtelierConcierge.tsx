import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { PRODUCTS } from '../data/catalog.ts';
import type { ClientAgentAction, Currency, PageRoute } from '../types.ts';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  actionNotes?: string[];
}

interface VoiceConfigState {
  geminiConfigured: boolean;
  elevenLabsConfigured: boolean;
  elevenLabsAgentConfigured: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface AtelierConciergeProps {
  open: boolean;
  mode: 'chat' | 'voice';
  currentRoute: PageRoute;
  currency: Currency;
  bagSummary: string;
  onOpenMode: (mode: 'chat' | 'voice') => void;
  onClose: () => void;
  onExecuteAction: (action: ClientAgentAction) => string | null;
}

function resampleFloat32(
  input: Float32Array,
  fromSampleRate: number,
  toSampleRate: number
): Float32Array {
  if (!fromSampleRate || fromSampleRate === toSampleRate) {
    return input;
  }
  const ratio = fromSampleRate / toSampleRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const srcIdx = i * ratio;
    const idx0 = Math.floor(srcIdx);
    const idx1 = Math.min(idx0 + 1, input.length - 1);
    const frac = srcIdx - idx0;
    output[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
  }
  return output;
}

function floatTo16BitPcmBase64(float32: Float32Array): string {
  const pcm = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AtelierConcierge({
  open,
  mode,
  currentRoute,
  currency,
  bagSummary,
  onOpenMode,
  onClose,
  onExecuteAction,
}: AtelierConciergeProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Welcome to Maison HA Karachi. I can help you explore our ${PRODUCTS.length} leather pieces and bespoke jackets, inspect client commissions in the Lookbook, build a custom Runway look, add items to your bag, check order HAL-2026-1042, or speak with you on a live voice call.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  // Voice Engine & Live Voice Call state
  const [voiceEngine, setVoiceEngine] = useState<'gemini' | 'elevenlabs'>('gemini');
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfigState>({
    geminiConfigured: true,
    elevenLabsConfigured: false,
    elevenLabsAgentConfigured: false,
  });
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [callSeconds, setCallSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [captions, setCaptions] = useState<{ who: 'You' | 'Atelier AI' | 'Action'; text: string }[]>(
    []
  );
  const [callNoteInput, setCallNoteInput] = useState('');

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeAudioNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const voiceLoopHistoryRef = useRef<{ role: 'user' | 'model'; text: string }[]>([]);
  const callActiveRef = useRef(false);
  const isPlayingTtsRef = useRef(false);
  const mutedRef = useRef(false);
  const callTimerRef = useRef<number | null>(null);
  const onActionRef = useRef(onExecuteAction);

  useEffect(() => {
    onActionRef.current = onExecuteAction;
  }, [onExecuteAction]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    fetch('/api/voice/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: VoiceConfigState | null) => {
        if (!cfg) return;
        setVoiceConfig(cfg);
        if (cfg.elevenLabsAgentConfigured || (cfg.elevenLabsConfigured && !cfg.geminiConfigured)) {
          setVoiceEngine('elevenlabs');
        }
      })
      .catch(() => {
        // default seamlessly
      });
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, open, mode]);

  const stopTtsPlayback = () => {
    isPlayingTtsRef.current = false;
    setAgentSpeaking(false);
    if (audioElRef.current) {
      try {
        audioElRef.current.pause();
        audioElRef.current.src = '';
      } catch {
        // ignore
      }
      audioElRef.current = null;
    }
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  };

  const stopVoiceCall = () => {
    callActiveRef.current = false;
    if (callTimerRef.current) {
      window.clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    stopTtsPlayback();

    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      gainRef.current?.disconnect();
    } catch {
      // ignore
    }
    try {
      sourceRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;
    gainRef.current = null;
    sourceRef.current = null;

    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }

    for (const node of activeAudioNodesRef.current) {
      try {
        node.stop();
      } catch {
        // ignore
      }
    }
    activeAudioNodesRef.current.clear();
    nextStartTimeRef.current = 0;

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    setMicLevel(0);
    setAgentSpeaking(false);
    setCallState('idle');
  };

  useEffect(() => {
    return () => {
      stopVoiceCall();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const schedulePcmAudio = (base64Audio: string, sourceRate = 24000) => {
    const outCtx = outputCtxRef.current;
    if (!outCtx) return;

    const floatData = base64PcmToFloat32(base64Audio);
    const buffer = outCtx.createBuffer(1, floatData.length, sourceRate);
    buffer.getChannelData(0).set(floatData);

    const src = outCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(outCtx.destination);

    const now = outCtx.currentTime;
    const startAt = Math.max(now, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    setAgentSpeaking(true);
    activeAudioNodesRef.current.add(src);
    src.onended = () => {
      activeAudioNodesRef.current.delete(src);
      if (activeAudioNodesRef.current.size === 0) {
        setAgentSpeaking(false);
      }
    };
  };

  const clearScheduledAudio = () => {
    for (const node of activeAudioNodesRef.current) {
      try {
        node.stop();
      } catch {
        // ignore
      }
    }
    activeAudioNodesRef.current.clear();
    setAgentSpeaking(false);
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  };

  const speakHumanTts = async (text: string): Promise<void> => {
    const clean = text.trim();
    if (!clean) return;

    stopTtsPlayback();
    isPlayingTtsRef.current = true;
    setAgentSpeaking(true);

    try {
      const res = await fetch('/api/elevenlabs/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean }),
      });

      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        await new Promise<void>((resolve) => {
          const audio = new Audio(url);
          audioElRef.current = audio;
          const finish = () => {
            URL.revokeObjectURL(url);
            isPlayingTtsRef.current = false;
            setAgentSpeaking(false);
            resolve();
          };
          audio.onended = finish;
          audio.onerror = finish;
          audio.play().catch(finish);
        });
        return;
      }
    } catch {
      // fall through cleanly to browser speech synthesis backup
    }

    if ('speechSynthesis' in window) {
      await new Promise<void>((resolve) => {
        const utter = new SpeechSynthesisUtterance(clean);
        utter.rate = 0.98;
        utter.pitch = 1.03;
        const voices = window.speechSynthesis.getVoices();
        const preferred =
          voices.find((v) => /natural|aria|jenny|samantha|victoria|google/i.test(v.name)) ||
          voices.find((v) => v.lang.startsWith('en'));
        if (preferred) utter.voice = preferred;
        utter.onend = () => {
          isPlayingTtsRef.current = false;
          setAgentSpeaking(false);
          resolve();
        };
        utter.onerror = () => {
          isPlayingTtsRef.current = false;
          setAgentSpeaking(false);
          resolve();
        };
        window.speechSynthesis.speak(utter);
      });
    } else {
      isPlayingTtsRef.current = false;
      setAgentSpeaking(false);
    }
  };

  const handleSpeechTurn = async (spokenText: string) => {
    const clean = spokenText.trim();
    if (!clean || !callActiveRef.current) return;

    setCaptions((prev) => [...prev.slice(-7), { who: 'You', text: clean }]);
    const nextHistory = [...voiceLoopHistoryRef.current, { role: 'user' as const, text: clean }];
    voiceLoopHistoryRef.current = nextHistory.slice(-14);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: voiceLoopHistoryRef.current,
          currentRoute,
          currency,
          bagSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVoiceError(data.error || 'Unable to process voice turn.');
        return;
      }

      if (Array.isArray(data.actions)) {
        for (const action of data.actions as ClientAgentAction[]) {
          const note = onActionRef.current(action);
          if (note) {
            setCaptions((prev) => [...prev.slice(-7), { who: 'Action', text: note }]);
          }
        }
      }

      const reply = String(data.reply || 'How else can I style you today?').trim();
      voiceLoopHistoryRef.current = [
        ...voiceLoopHistoryRef.current,
        { role: 'model' as const, text: reply },
      ].slice(-14);
      setCaptions((prev) => [...prev.slice(-7), { who: 'Atelier AI', text: reply }]);

      if (callActiveRef.current) {
        await speakHumanTts(reply);
      }
    } catch {
      setVoiceError('Network interruption on voice line.');
    }
  };

  const attachMicVisualizer = (inputCtx: AudioContext, stream: MediaStream, onPcm16k?: (b64: string) => void) => {
    const source = inputCtx.createMediaStreamSource(stream);
    const processor = inputCtx.createScriptProcessor(4096, 1, 1);
    const zeroGain = inputCtx.createGain();
    zeroGain.gain.value = 0;

    sourceRef.current = source;
    processorRef.current = processor;
    gainRef.current = zeroGain;

    processor.onaudioprocess = (ev) => {
      const channel = ev.inputBuffer.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < channel.length; i += 16) {
        const abs = Math.abs(channel[i]);
        if (abs > peak) peak = abs;
      }
      setMicLevel(mutedRef.current ? 0 : Math.min(1, peak * 3.5));

      if (onPcm16k && !mutedRef.current) {
        const resampled = resampleFloat32(channel, inputCtx.sampleRate, 16000);
        onPcm16k(floatTo16BitPcmBase64(resampled));
      }
    };

    source.connect(processor);
    processor.connect(zeroGain);
    zeroGain.connect(inputCtx.destination);
  };

  const startElevenLabsTurnCall = async (inputCtx: AudioContext, stream: MediaStream) => {
    callActiveRef.current = true;
    voiceLoopHistoryRef.current = [];
    setCallState('live');
    if (!callTimerRef.current) {
      callTimerRef.current = window.setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);
    }

    attachMicVisualizer(inputCtx, stream);

    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    const greeting =
      'Hello, welcome to Maison HA Karachi. I would love to help you style a custom leather look or pick out a piece today—what catches your eye?';
    setCaptions([{ who: 'Atelier AI', text: greeting }]);
    await speakHumanTts(greeting);

    if (!callActiveRef.current) return;

    if (!SpeechRecCtor) {
      setCaptions((prev) => [
        ...prev,
        {
          who: 'Action',
          text: 'Your browser has no Web Speech input — type cues below and listen to spoken replies.',
        },
      ]);
      return;
    }

    const startRec = () => {
      if (!callActiveRef.current) return;
      const rec = new SpeechRecCtor();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-US';
      rec.onresult = (ev) => {
        if (mutedRef.current || isPlayingTtsRef.current) return;
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const item = ev.results[i];
          if (item.isFinal) {
            const transcript = item[0]?.transcript?.trim();
            if (transcript) {
              void handleSpeechTurn(transcript);
            }
          }
        }
      };
      rec.onerror = () => {
        // tolerate silent timeouts cleanly
      };
      rec.onend = () => {
        if (callActiveRef.current) {
          window.setTimeout(startRec, 180);
        }
      };
      recognitionRef.current = rec;
      try {
        rec.start();
      } catch {
        // ignore duplicate starts
      }
    };

    startRec();
  };

  const startVoiceCall = async () => {
    if (callState === 'connecting' || callState === 'live') return;
    setVoiceError('');
    setCallSeconds(0);
    setMuted(false);
    mutedRef.current = false;
    setCaptions([]);
    setCallState('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const AudioCtxCtor = window.AudioContext;
      const inputCtx = new AudioCtxCtor();
      const outputCtx = new AudioCtxCtor();
      await inputCtx.resume();
      await outputCtx.resume();
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      // ELEVENLABS MODE
      if (voiceEngine === 'elevenlabs') {
        if (voiceConfig.elevenLabsAgentConfigured) {
          const sessionRes = await fetch('/api/elevenlabs/session');
          const sessionJson = (await sessionRes.json()) as { signedUrl?: string; error?: string };
          if (sessionRes.ok && sessionJson.signedUrl) {
            callActiveRef.current = true;
            const ws = new WebSocket(sessionJson.signedUrl);
            wsRef.current = ws;

            ws.onopen = () => {
              setCallState('live');
              if (!callTimerRef.current) {
                callTimerRef.current = window.setInterval(() => {
                  setCallSeconds((s) => s + 1);
                }, 1000);
              }
              attachMicVisualizer(inputCtx, stream, (b64) => {
                if (ws.readyState === WebSocket.OPEN) {
                  ws.send(JSON.stringify({ user_audio_chunk: b64 }));
                }
              });
            };

            ws.onmessage = (event) => {
              try {
                const msg = JSON.parse(event.data) as {
                  type?: string;
                  audio_event?: { audio_base_64?: string };
                  ping_event?: { event_id?: number };
                  user_transcription_event?: { user_transcript?: string };
                  agent_response_event?: { agent_response?: string };
                };
                if (msg.type === 'ping' && msg.ping_event?.event_id !== undefined) {
                  ws.send(JSON.stringify({ type: 'pong', event_id: msg.ping_event.event_id }));
                } else if (msg.type === 'audio' && msg.audio_event?.audio_base_64) {
                  schedulePcmAudio(msg.audio_event.audio_base_64, 16000);
                } else if (msg.type === 'interruption') {
                  clearScheduledAudio();
                } else if (msg.type === 'user_transcript' && msg.user_transcription_event?.user_transcript) {
                  const text = msg.user_transcription_event.user_transcript.trim();
                  if (text) setCaptions((prev) => [...prev.slice(-7), { who: 'You', text }]);
                } else if (msg.type === 'agent_response' && msg.agent_response_event?.agent_response) {
                  const text = msg.agent_response_event.agent_response.trim();
                  if (text) setCaptions((prev) => [...prev.slice(-7), { who: 'Atelier AI', text }]);
                }
              } catch {
                // ignore non-json frames
              }
            };

            ws.onerror = () => {
              setVoiceError('ElevenLabs call interrupted.');
              stopVoiceCall();
              setCallState('error');
            };

            ws.onclose = () => {
              if (wsRef.current) stopVoiceCall();
            };
            return;
          }
        }

        // Expressive ElevenLabs TTS + Store Tool Loop (works with API key or built-in Aoede voice fallback)
        await startElevenLabsTurnCall(inputCtx, stream);
        return;
      }

      // GEMINI LIVE HD FULL-DUPLEX VOICE MODE
      callActiveRef.current = true;
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${wsProto}//${window.location.host}/api/voice-agent`);
      wsRef.current = ws;

      ws.onopen = () => {
        attachMicVisualizer(inputCtx, stream, (b64) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ audio: b64 }));
          }
        });
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            action?: ClientAgentAction;
            error?: string;
            closed?: boolean;
          };

          if (msg.ready) {
            setCallState('live');
            if (!callTimerRef.current) {
              callTimerRef.current = window.setInterval(() => {
                setCallSeconds((s) => s + 1);
              }, 1000);
            }
          }
          if (msg.audio) {
            schedulePcmAudio(msg.audio, 24000);
          }
          if (msg.interrupted) {
            clearScheduledAudio();
          }
          if (msg.inputTranscript) {
            const text = msg.inputTranscript.trim();
            if (text) {
              setCaptions((prev) => [...prev.slice(-7), { who: 'You', text }]);
            }
          }
          if (msg.outputTranscript) {
            const text = msg.outputTranscript.trim();
            if (text) {
              setCaptions((prev) => [...prev.slice(-7), { who: 'Atelier AI', text }]);
            }
          }
          if (msg.action) {
            const note = onActionRef.current(msg.action);
            if (note) {
              setCaptions((prev) => [...prev.slice(-7), { who: 'Action', text: note }]);
            }
          }
          if (msg.error) {
            setVoiceError(msg.error);
            stopVoiceCall();
            setCallState('error');
          }
          if (msg.closed) {
            stopVoiceCall();
          }
        } catch {
          // ignore invalid frame
        }
      };

      ws.onerror = () => {
        setVoiceError('Voice call connection interrupted.');
        stopVoiceCall();
        setCallState('error');
      };

      ws.onclose = () => {
        if (wsRef.current) {
          stopVoiceCall();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access is required for live voice calling.';
      setVoiceError(msg);
      stopVoiceCall();
      setCallState('error');
    }
  };

  const sendMidCallText = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = callNoteInput.trim();
    if (!txt || callState !== 'live') return;
    setCallNoteInput('');

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      if (voiceEngine === 'elevenlabs') {
        wsRef.current.send(JSON.stringify({ type: 'user_message', text: txt }));
      } else {
        wsRef.current.send(JSON.stringify({ text: txt }));
      }
      setCaptions((prev) => [...prev.slice(-7), { who: 'You', text: txt }]);
      return;
    }

    void handleSpeechTurn(txt);
  };

  const sendChatText = async (overrideText?: string) => {
    const clean = (overrideText ?? input).trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          currentRoute,
          currency,
          bagSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'model',
            text: data.error || 'Could not reach Maison HA Concierge right now.',
          },
        ]);
        return;
      }

      const actionNotes: string[] = [];
      if (Array.isArray(data.actions)) {
        for (const action of data.actions as ClientAgentAction[]) {
          const note = onExecuteAction(action);
          if (note) actionNotes.push(note);
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply || 'Updated your request.',
          actionNotes,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `net-${Date.now()}`,
          role: 'model',
          text: 'Network interruption while talking to Atelier Concierge. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating Concierge Launcher */}
      {!open && (
        <div className="fixed right-5 bottom-5 z-40 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onOpenMode('voice')}
            aria-label="Start live voice call with HA Leather Craft agent"
            className="inline-flex h-12 items-center gap-2 border border-[#151413] bg-white px-4 text-[12px] font-medium text-[#151413] shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <PhoneCall className="h-4 w-4 text-[#2a110e]" />
            <span className="hidden sm:inline">Live Voice Agent</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenMode('chat')}
            aria-label="Open HA Leather Craft AI Concierge chat"
            className="inline-flex h-12 items-center gap-2 bg-[#151413] px-5 text-[12px] font-medium text-white shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-[#2a110e]"
          >
            <MessageSquare className="h-4 w-4" />
            <span>Atelier Chat</span>
          </button>
        </div>
      )}

      {/* Expanded Concierge Panel */}
      {open && (
        <aside
          aria-label="HA Leather Craft AI Concierge and Live Voice Agent"
          className="fixed right-4 bottom-4 z-50 flex h-[600px] max-h-[85vh] w-[calc(100vw-2rem)] max-w-[420px] flex-col border border-[#dedad2] bg-white shadow-2xl"
        >
          {/* Panel Header */}
          <div className="flex items-center justify-between border-b border-[#dedad2] bg-[#faf8f5] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-[#2a110e]" />
              <div>
                <p className="font-display text-[20px] leading-none text-[#151413]">
                  Maison HA Concierge
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[#66625c]">
                  Full Store AI &amp; Live Voice Stylist
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close concierge"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center text-[#151413] hover:bg-[#e8e4dc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 border-b border-[#dedad2] bg-white text-[12px] font-medium">
            <button
              type="button"
              onClick={() => onOpenMode('chat')}
              className={`flex items-center justify-center gap-2 py-2.5 transition-colors ${
                mode === 'chat'
                  ? 'border-b-2 border-[#151413] text-[#151413]'
                  : 'text-[#66625c] hover:text-[#151413]'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>AI Stylist Chat</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenMode('voice')}
              className={`flex items-center justify-center gap-2 py-2.5 transition-colors ${
                mode === 'voice'
                  ? 'border-b-2 border-[#2a110e] text-[#2a110e]'
                  : 'text-[#66625c] hover:text-[#151413]'
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>
                Live Voice Call{callState === 'live' ? ` (${formatCallDuration(callSeconds)})` : ''}
              </span>
            </button>
          </div>

          {/* CHAT MODE */}
          {mode === 'chat' && (
            <>
              <div ref={chatScrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#151413] text-white'
                          : 'border border-[#e8e4dc] bg-[#faf8f5] text-[#151413]'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.role === 'model' && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakHumanTts(msg.text)}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-[#66625c] hover:text-[#151413]"
                          title="Listen in natural human voice"
                        >
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </button>
                        {msg.actionNotes?.map((note, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 border border-[#dedad2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#2a110e]"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{note}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {sending && (
                  <div className="inline-flex items-center gap-2 border border-[#e8e4dc] bg-[#faf8f5] px-3 py-2 text-[12px] text-[#66625c]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Atelier AI is checking the studio...</span>
                  </div>
                )}
              </div>

              {/* Quick Prompts */}
              <div className="flex gap-1.5 overflow-x-auto border-t border-[#f0ede6] px-3 py-2">
                {[
                  'Build me a cognac custom look',
                  'Recommend a tote under 15,000 PKR',
                  'Track order HAL-2026-1042',
                  'Take me to Runway',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendChatText(prompt)}
                    className="shrink-0 whitespace-nowrap border border-[#dedad2] bg-[#faf8f5] px-2.5 py-1 text-[10px] font-medium text-[#151413] hover:border-[#151413]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendChatText();
                }}
                className="flex items-center gap-2 border-t border-[#dedad2] p-3"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask to shop, customize look, track order..."
                  className="h-10 flex-1 border border-[#d4cfc7] bg-[#faf8f5] px-3 text-[12px] text-[#151413]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                  className="grid h-10 w-10 place-items-center bg-[#151413] text-white hover:bg-[#2a110e] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}

          {/* LIVE VOICE CALLING AGENT MODE */}
          {mode === 'voice' && (
            <div className="flex flex-1 flex-col justify-between p-4">
              <div className="flex flex-col items-center border border-[#e8e4dc] bg-[#faf8f5] p-4 text-center">
                {/* Clean Voice Line Engine Selector */}
                <div className="mb-3 flex w-full border border-[#dedad2] bg-white p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    disabled={callState === 'live' || callState === 'connecting'}
                    onClick={() => setVoiceEngine('gemini')}
                    className={`flex-1 py-1.5 transition-colors disabled:opacity-70 ${
                      voiceEngine === 'gemini'
                        ? 'bg-[#151413] text-white'
                        : 'text-[#66625c] hover:text-[#151413]'
                    }`}
                  >
                    Live Stylist HD
                  </button>
                  <button
                    type="button"
                    disabled={callState === 'live' || callState === 'connecting'}
                    onClick={() => setVoiceEngine('elevenlabs')}
                    className={`flex-1 py-1.5 transition-colors disabled:opacity-70 ${
                      voiceEngine === 'elevenlabs'
                        ? 'bg-[#2a110e] text-white'
                        : 'text-[#66625c] hover:text-[#151413]'
                    }`}
                  >
                    ElevenLabs Voice
                  </button>
                </div>

                <div
                  className={`grid h-14 w-14 place-items-center rounded-full border transition-all ${
                    callState === 'live'
                      ? agentSpeaking
                        ? 'scale-105 border-[#2a110e] bg-[#2a110e] text-white'
                        : 'border-[#151413] bg-[#151413] text-white'
                      : 'border-[#dedad2] bg-white text-[#151413]'
                  }`}
                >
                  {callState === 'connecting' ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : callState === 'live' ? (
                    <Volume2 className="h-5 w-5" />
                  ) : (
                    <PhoneCall className="h-5 w-5" />
                  )}
                </div>

                <h3 className="mt-2.5 font-display text-[21px] leading-tight text-[#151413]">
                  {callState === 'live'
                    ? agentSpeaking
                      ? 'Atelier Stylist Speaking...'
                      : 'Connected to Karachi Concierge'
                    : callState === 'connecting'
                      ? 'Connecting Live Voice Line...'
                      : 'HA Live Voice Stylist'}
                </h3>
                <p className="mt-1 text-[11px] text-[#66625c]">
                  {callState === 'live'
                    ? `${voiceEngine === 'elevenlabs' ? 'ElevenLabs Human Voice' : 'HD Aoede Stylist'} · ${formatCallDuration(callSeconds)}`
                    : 'Ask about any piece, customize Runway looks, or track orders hands-free.'}
                </p>

                {/* Subtle Live Mic Meter */}
                {callState === 'live' && (
                  <div className="mt-2.5 flex h-4 items-center justify-center gap-1">
                    {Array.from({ length: 9 }).map((_, idx) => {
                      const height = Math.max(
                        4,
                        Math.round(4 + micLevel * 12 * (1 - Math.abs(idx - 4) * 0.16))
                      );
                      return (
                        <span
                          key={idx}
                          className="w-1 bg-[#2a110e] transition-all duration-100"
                          style={{ height: `${height}px` }}
                        />
                      );
                    })}
                  </div>
                )}

                {voiceError && (
                  <p role="alert" className="mt-2.5 text-[11px] text-[#2a110e]">
                    {voiceError}
                  </p>
                )}

                <div className="mt-3.5 flex items-center gap-2.5">
                  {callState === 'idle' || callState === 'error' ? (
                    <button
                      type="button"
                      onClick={startVoiceCall}
                      className="inline-flex min-h-[42px] items-center gap-2 bg-[#151413] px-6 text-[12px] font-medium text-white hover:bg-[#2a110e]"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>Start Live Call</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#dedad2] bg-white px-4 text-[12px] font-medium text-[#151413] hover:border-[#151413]"
                      >
                        {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        <span>{muted ? 'Unmute' : 'Mute'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={stopVoiceCall}
                        className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#2a110e] px-4 text-[12px] font-medium text-white hover:bg-[#151413]"
                      >
                        <PhoneOff className="h-3.5 w-3.5" />
                        <span>End Call</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Real-time Call Transcript & Executed Actions */}
              <div className="my-3 flex-1 space-y-2 overflow-y-auto border border-[#e8e4dc] bg-white p-3 text-[12px]">
                {captions.length === 0 ? (
                  <p className="text-center text-[11px] text-[#66625c]">
                    Live voice captions &amp; actions performed by the agent will appear here.
                  </p>
                ) : (
                  captions.map((cap, idx) => (
                    <div key={idx} className="leading-snug">
                      <span
                        className={`mr-1.5 font-semibold ${
                          cap.who === 'Action'
                            ? 'text-[#2a110e]'
                            : cap.who === 'You'
                              ? 'text-[#151413]'
                              : 'text-[#66625c]'
                        }`}
                      >
                        {cap.who}:
                      </span>
                      <span className="text-[#151413]">{cap.text}</span>
                    </div>
                  ))
                )}
              </div>

              {/* Optional Text Cue During Live Voice Call */}
              <form onSubmit={sendMidCallText} className="flex gap-2">
                <input
                  type="text"
                  value={callNoteInput}
                  disabled={callState !== 'live'}
                  onChange={(e) => setCallNoteInput(e.target.value)}
                  placeholder={
                    callState === 'live'
                      ? 'Speak or type a message / order code...'
                      : 'Start call to speak or type cues'
                  }
                  className="h-9 flex-1 border border-[#d4cfc7] bg-[#faf8f5] px-3 text-[12px] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={callState !== 'live' || !callNoteInput.trim()}
                  className="grid h-9 w-9 place-items-center bg-[#151413] text-white disabled:opacity-50"
                  aria-label="Send mid-call cue"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </aside>
      )}
    </>
  );
}
