import { Audio } from 'expo-av';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import ConfirmDialog from '../components/ConfirmDialog';
import MessageBubble from '../components/MessageBubble';
import PrimaryButton from '../components/PrimaryButton';
import { API_BASE_URL, API_ROUTES, getNetworkErrorMessage } from '../config/api';
import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, darkGradients, gradients, layout, radius, shadows, spacing } from '../theme';

interface Message {
  id: string;
  text?: string;
  fromUser: boolean;
  audioUri?: string;
}

interface Conversation {
  id: number;
  title: string;
  user_id?: number;
  created_at: string;
  updated_at: string;
  message_count: number;
}

interface ApiMessage {
  id: number;
  content: string;
  is_user: boolean;
  audio_file_path?: string;
  timestamp: string;
}

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

interface Props {
  userData: UserData | null;
  onLogout: () => void;
}

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  tone: 'primary' | 'danger';
  onConfirm: () => void | Promise<void>;
}

type RecordingUiState = 'idle' | 'preparing' | 'recording' | 'paused';

const RECORDING_MIN_DURATION_MS = 350;

export default function ChatScreen({ userData, onLogout }: Props) {
  const { isDark, isRTL, language, t, toggleLanguage, toggleTheme } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const gradientSet = isDark ? darkGradients : gradients;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);
  const [recordingDurationMillis, setRecordingDurationMillis] = useState(0);
  const [recordingUiState, setRecordingUiState] = useState<RecordingUiState>('idle');
  const [activeAudioUri, setActiveAudioUri] = useState<string | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioLoadingUri, setAudioLoadingUri] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const [showConversationList, setShowConversationList] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const flatListRef = useRef<FlatList>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const isPreparingRecordingRef = useRef(false);
  const isStoppingRecordingRef = useRef(false);
  const stopRequestedWhilePreparingRef = useRef(false);
  const recordingStartedAtRef = useRef<number | null>(null);
  const recordingTickIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingTickStartedAtRef = useRef<number | null>(null);
  const recordingElapsedBeforePauseRef = useRef(0);
  const { width } = useWindowDimensions();

  const isWide = width >= 860;
  const shellWidth = Math.min(width - 24, layout.chatMaxWidth);
  const conversationLocale = isRTL ? 'ar-MA' : 'fr-FR';
  const displayName = [userData?.first_name, userData?.last_name].filter(Boolean).join(' ');
  const userInitial = useMemo(
    () => (userData?.first_name?.charAt(0) || 'U').toUpperCase(),
    [userData?.first_name]
  );
  const isRecordingComposerVisible = recordingUiState !== 'idle' || !!recording;
  const formattedRecordingTime = useMemo(() => {
    const totalSeconds = Math.max(0, Math.floor(recordingDurationMillis / 1000));
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }, [recordingDurationMillis]);
  const recordingWaveform = useMemo(() => {
    const barCount = isWide ? 30 : 22;

    return Array.from({ length: barCount }, (_, index) => {
      if (recordingUiState === 'paused') {
        return 8 + ((index + 1) % 4) * 2;
      }

      const motionSeed = recordingDurationMillis / 180;
      const wave = Math.abs(Math.sin(motionSeed + index * 0.72));
      return 10 + Math.round(wave * 26);
    });
  }, [isWide, recordingDurationMillis, recordingUiState]);
  const sendButtonGradient = useMemo(
    () => (isRecordingComposerVisible ? (['#6B8E23', '#5C7A1E'] as const) : gradientSet.primaryButton),
    [gradientSet.primaryButton, isRecordingComposerVisible]
  );

  useEffect(() => {
    loadConversations();
    startNewConversation();

    return () => {
      if (recordingTickIntervalRef.current) {
        clearInterval(recordingTickIntervalRef.current);
        recordingTickIntervalRef.current = null;
      }
      void discardRecording(true);
      void stopAndUnloadCurrentSound();
    };
  }, []);

  const openConfirmDialog = (dialog: ConfirmDialogState) => {
    setConfirmDialog(dialog);
  };

  const closeConfirmDialog = () => {
    setConfirmDialog(null);
  };

  const handleConfirmDialog = async () => {
    if (!confirmDialog) {
      return;
    }

    const action = confirmDialog.onConfirm;
    closeConfirmDialog();
    await action();
  };

  const setRecordingSession = (nextRecording: Audio.Recording | null) => {
    recordingRef.current = nextRecording;
    setRecording(nextRecording);
  };

  const logHandledError = (label: string, error: unknown) => {
    if (__DEV__) {
      console.log(label, error);
    }
  };

  const clearRecordingTicker = () => {
    if (recordingTickIntervalRef.current) {
      clearInterval(recordingTickIntervalRef.current);
      recordingTickIntervalRef.current = null;
    }
  };

  const syncRecordingDurationFromClock = () => {
    if (recordingTickStartedAtRef.current === null) {
      return recordingElapsedBeforePauseRef.current;
    }

    const elapsed = Math.max(0, Date.now() - recordingTickStartedAtRef.current);
    recordingElapsedBeforePauseRef.current = elapsed;
    setRecordingDurationMillis(elapsed);
    return elapsed;
  };

  const startRecordingTicker = (initialElapsed = 0) => {
    clearRecordingTicker();
    const safeInitialElapsed = Math.max(0, initialElapsed);
    recordingElapsedBeforePauseRef.current = safeInitialElapsed;
    recordingTickStartedAtRef.current = Date.now() - safeInitialElapsed;
    setRecordingDurationMillis(safeInitialElapsed);

    recordingTickIntervalRef.current = setInterval(() => {
      syncRecordingDurationFromClock();
    }, 140);
  };

  const pauseRecordingTicker = () => {
    const elapsed = syncRecordingDurationFromClock();
    recordingElapsedBeforePauseRef.current = elapsed;
    recordingTickStartedAtRef.current = null;
    clearRecordingTicker();
  };

  const resetRecordingState = () => {
    clearRecordingTicker();
    recordingTickStartedAtRef.current = null;
    recordingElapsedBeforePauseRef.current = 0;
    setRecordingSession(null);
    setIsRecording(false);
    setIsRecordingPaused(false);
    setRecordingDurationMillis(0);
    setRecordingUiState('idle');
    recordingStartedAtRef.current = null;
    stopRequestedWhilePreparingRef.current = false;
  };

  const setPlaybackMode = async () => {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  };

  const setRecordingMode = async () => {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  };

  const stopAndUnloadCurrentSound = async () => {
    const currentSound = soundRef.current;
    if (!currentSound) {
      setActiveAudioUri(null);
      setIsAudioPlaying(false);
      setAudioLoadingUri(null);
      return;
    }

    try {
      currentSound.setOnPlaybackStatusUpdate(null);
      await currentSound.unloadAsync();
    } catch (error) {
      logHandledError('Error unloading current sound:', error);
    } finally {
      soundRef.current = null;
      setActiveAudioUri(null);
      setIsAudioPlaying(false);
      setAudioLoadingUri(null);
      await setPlaybackMode().catch(() => {});
    }
  };

  const handlePlaybackStatusUpdate = (status: any) => {
    if (!status.isLoaded) {
      if (status.error) {
        logHandledError('Audio playback error:', status.error);
      }
      setIsAudioPlaying(false);
      setAudioLoadingUri(null);
      return;
    }

    setIsAudioPlaying(status.isPlaying);
    setAudioLoadingUri(null);

    if (status.didJustFinish) {
      void stopAndUnloadCurrentSound();
    }
  };

  const scrollToEnd = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  const promptLogout = () => {
    setShowUserMenu(false);
    openConfirmDialog({
      title: t('logout_title'),
      message: t('logout_message'),
      confirmLabel: t('logout_title'),
      tone: 'danger',
      onConfirm: () => {
        onLogout();
      },
    });
  };

  const loadConversations = async () => {
    try {
      setLoadingConversations(true);
      const response = await fetch(API_ROUTES.conversations, {
        headers: {
          Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
      });
      if (response.ok) {
        const data = await response.json();
        setConversations(data);
      } else {
        logHandledError('Error loading conversations:', `HTTP ${response.status}`);
      }
    } catch (error) {
      logHandledError('Error loading conversations:', error);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadConversationMessages = async (conversationId: number) => {
    try {
      setLoading(true);
      await stopAndUnloadCurrentSound();
      const response = await fetch(`${API_ROUTES.conversations}${conversationId}/messages/`, {
        headers: {
          Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
      });

      if (response.ok) {
        const apiMessages: ApiMessage[] = await response.json();
        const convertedMessages: Message[] = apiMessages.map((msg) => ({
          id: msg.id.toString(),
          text: msg.content,
          fromUser: msg.is_user,
          audioUri: msg.audio_file_path ? `${API_BASE_URL}${msg.audio_file_path}` : undefined,
        }));

        setMessages(convertedMessages);
        setCurrentConversationId(conversationId);
        setShowConversationList(false);
      }
    } catch (error) {
      logHandledError('Error loading conversation messages:', error);
      openConfirmDialog({
        title: t('error'),
        message: t('conversation_load_failed'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const startNewConversation = () => {
    void stopAndUnloadCurrentSound();
    const welcomeMessage = userData
      ? t('welcome_with_name', { name: userData.first_name })
      : t('welcome_generic');

    setMessages([
      {
        id: 'welcome-message',
        text: welcomeMessage,
        fromUser: false,
      },
    ]);
    setCurrentConversationId(null);
    setShowConversationList(false);
  };

  const deleteConversation = async (conversationId: number) => {
    openConfirmDialog({
      title: t('delete_conversation_title'),
      message: t('delete_conversation_message'),
      confirmLabel: t('delete_label'),
      tone: 'danger',
      onConfirm: async () => {
        try {
          const response = await fetch(`${API_ROUTES.conversations}${conversationId}/`, {
            method: 'DELETE',
            headers: {
              Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
            },
          });

          if (response.ok) {
            await loadConversations();
            if (currentConversationId === conversationId) {
              startNewConversation();
            }
          }
        } catch (error) {
          logHandledError('Error deleting conversation:', error);
        }
      },
    });
  };

  const clearCurrentMessages = () => {
    openConfirmDialog({
      title: t('clear_chat_title'),
      message: t('clear_chat_message'),
      confirmLabel: t('clear_chat_confirm'),
      tone: 'danger',
      onConfirm: () => {
        startNewConversation();
      },
    });
  };

  const sendMessage = async () => {
    if (!input.trim()) {
      return;
    }

    const newMessage: Message = {
      id: Date.now().toString(),
      text: input,
      fromUser: true,
    };

    setMessages((prev) => [...prev, newMessage]);
    const currentInput = input;
    setInput('');
    scrollToEnd();

    try {
      setLoading(true);
      const res = await fetch(API_ROUTES.chat, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
        body: JSON.stringify({
          message: currentInput,
          conversation_id: currentConversationId,
          user_id: userData?.id,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();

      if (data.conversation_id && !currentConversationId) {
        setCurrentConversationId(data.conversation_id);
        loadConversations();
      }

      const audioUrl = data.audio_url ? `${API_BASE_URL}${data.audio_url}` : undefined;
      const botMessage: Message = {
        id: `${Date.now()}_bot`,
        text: data.response || t('bot_fallback_response'),
        fromUser: false,
        audioUri: audioUrl,
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      logHandledError('Error sending message:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_error`,
          text: t('network_error_retry'),
          fromUser: false,
        },
      ]);
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const startRecordingLegacy = async () => {
    if (loading || recordingRef.current || isPreparingRecordingRef.current || isStoppingRecordingRef.current) {
      return;
    }

    try {
      stopRequestedWhilePreparingRef.current = false;
      await stopAndUnloadCurrentSound();
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        openConfirmDialog({
          title: t('microphone_title'),
          message: t('microphone_permission_message'),
          confirmLabel: t('ok'),
          tone: 'primary',
          onConfirm: () => {},
        });
        return;
      }

      isPreparingRecordingRef.current = true;
      await setRecordingMode();

      const { recording: createdRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecordingSession(createdRecording);
      recordingStartedAtRef.current = Date.now();
      setIsRecording(true);

      if (stopRequestedWhilePreparingRef.current) {
        await stopRecordingLegacy();
      }
    } catch (error) {
      logHandledError('Error starting recording:', error);
      await setPlaybackMode().catch(() => {});
      resetRecordingState();

      if (!stopRequestedWhilePreparingRef.current) {
        openConfirmDialog({
          title: t('error'),
          message: t('recording_start_error'),
          confirmLabel: t('ok'),
          tone: 'primary',
          onConfirm: () => {},
        });
      }
    } finally {
      isPreparingRecordingRef.current = false;
    }
  };

  const stopRecordingLegacy = async () => {
    if (isStoppingRecordingRef.current) {
      return;
    }

    if (isPreparingRecordingRef.current && !recordingRef.current) {
      stopRequestedWhilePreparingRef.current = true;
      return;
    }

    const currentRecording = recordingRef.current;
    if (!currentRecording) {
      return;
    }

    try {
      isStoppingRecordingRef.current = true;
      setIsRecording(false);
      const currentStatus = await currentRecording.getStatusAsync().catch(() => null);
      const recordingDuration = recordingStartedAtRef.current
        ? Date.now() - recordingStartedAtRef.current
        : currentStatus?.durationMillis ?? 0;

      if (currentStatus && !currentStatus.canRecord && !currentStatus.isRecording) {
        resetRecordingState();
        return;
      }

      await currentRecording.stopAndUnloadAsync();
      await setPlaybackMode().catch(() => {});

      const uri = currentRecording.getURI();
      resetRecordingState();

      if (recordingDuration < 350) {
        return;
      }

      if (!uri) {
        openConfirmDialog({
          title: t('error'),
          message: t('recording_file_missing'),
          confirmLabel: t('ok'),
          tone: 'primary',
          onConfirm: () => {},
        });
        return;
      }

      setTimeout(() => {
        void sendAudio(uri);
      }, 250);
    } catch (error) {
      logHandledError('Error stopping recording:', error);
      await setPlaybackMode().catch(() => {});
      resetRecordingState();

      const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isShortRecordingError =
        errorMessage.includes('e_audio_nodata')
        || errorMessage.includes('no data')
        || errorMessage.includes('not enough audio data')
        || errorMessage.includes('already stopped')
        || errorMessage.includes('cannot unload a recording')
        || errorMessage.includes('recorder does not exist')
        || errorMessage.includes('failed to stop recorder');

      if (isShortRecordingError) {
        return;
      }

      openConfirmDialog({
        title: t('error'),
        message: t('recording_stop_error'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    } finally {
      isStoppingRecordingRef.current = false;
    }
  };

  const sendAudioLegacy = async (uri: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      audioUri: uri,
      fromUser: true,
    };
    setMessages((prev) => [...prev, userMessage]);
    scrollToEnd();

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append(
        'audio_file',
        {
          uri,
          name: 'audio.m4a',
          type: 'audio/m4a',
        } as any
      );

      if (currentConversationId) {
        formData.append('conversation_id', currentConversationId.toString());
      }

      if (userData?.id) {
        formData.append('user_id', userData.id.toString());
      }

      const res = await fetch(API_ROUTES.voiceChat, {
        method: 'POST',
        headers: {
          Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`API Error ${res.status}: ${errorText}`);
      }

      const data = await res.json();

      if (data.conversation_id && !currentConversationId) {
        setCurrentConversationId(data.conversation_id);
        loadConversations();
      }

      if (data.user_text) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}_transcript`,
            text: `${t('transcript_prefix')} ${data.user_text}`,
            fromUser: true,
          },
        ]);
      }

      const audioUrl = data.audio_file ? `${API_BASE_URL}${data.audio_file}` : undefined;
      const botMessage: Message = {
        id: `${Date.now()}_bot`,
        text: data.bot_response || data.response || t('bot_fallback_response'),
        fromUser: false,
        audioUri: audioUrl,
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      logHandledError('Error processing audio:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_bot_error`,
          text: t('audio_process_error'),
          fromUser: false,
        },
      ]);
      openConfirmDialog({
        title: t('error'),
        message: getNetworkErrorMessage(),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const handleRecordingStatusUpdate = (status: any) => {
    if (!status) {
      return;
    }

    if (typeof status.durationMillis === 'number' && status.durationMillis >= 0) {
      recordingElapsedBeforePauseRef.current = Math.max(
        recordingElapsedBeforePauseRef.current,
        status.durationMillis
      );
      setRecordingDurationMillis((previous) => Math.max(previous, status.durationMillis));
    }

    if (status.isDoneRecording) {
      pauseRecordingTicker();
      setIsRecording(false);
      setIsRecordingPaused(false);
      return;
    }

    const paused = Boolean(status.canRecord) && !Boolean(status.isRecording);
    setIsRecording(Boolean(status.isRecording));
    setIsRecordingPaused(paused);

    if (status.canRecord) {
      if (paused) {
        pauseRecordingTicker();
      } else if (!recordingTickIntervalRef.current) {
        startRecordingTicker(recordingElapsedBeforePauseRef.current);
      }
      setRecordingUiState(paused ? 'paused' : 'recording');
    }
  };

  const startRecording = async () => {
    if (loading || recordingRef.current || isPreparingRecordingRef.current || isStoppingRecordingRef.current) {
      return;
    }

    try {
      Keyboard.dismiss();
      stopRequestedWhilePreparingRef.current = false;
      isPreparingRecordingRef.current = true;
      setRecordingUiState('preparing');
      setRecordingDurationMillis(0);
      setIsRecordingPaused(false);

      await stopAndUnloadCurrentSound();
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        resetRecordingState();
        openConfirmDialog({
          title: t('microphone_title'),
          message: t('microphone_permission_message'),
          confirmLabel: t('ok'),
          tone: 'primary',
          onConfirm: () => {},
        });
        return;
      }

      await setRecordingMode();

      const { recording: createdRecording, status: initialStatus } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
        handleRecordingStatusUpdate,
        160
      );

      createdRecording.setOnRecordingStatusUpdate(handleRecordingStatusUpdate);
      createdRecording.setProgressUpdateInterval(160);
      setRecordingSession(createdRecording);
      recordingStartedAtRef.current = Date.now();
      recordingElapsedBeforePauseRef.current = 0;
      startRecordingTicker(0);
      setIsRecording(true);
      setIsRecordingPaused(false);
      setRecordingUiState('recording');
      handleRecordingStatusUpdate(initialStatus);

      if (stopRequestedWhilePreparingRef.current) {
        await discardRecording(true);
      }
    } catch (error) {
      logHandledError('Error starting recording:', error);
      await setPlaybackMode().catch(() => {});
      resetRecordingState();

      if (!stopRequestedWhilePreparingRef.current) {
        openConfirmDialog({
          title: t('recording_title'),
          message: t('recording_start_error'),
          confirmLabel: t('ok'),
          tone: 'primary',
          onConfirm: () => {},
        });
      }
    } finally {
      isPreparingRecordingRef.current = false;
    }
  };

  const pauseRecording = async () => {
    const currentRecording = recordingRef.current;
    if (!currentRecording || isRecordingPaused || isPreparingRecordingRef.current || isStoppingRecordingRef.current) {
      return;
    }

    try {
      await currentRecording.pauseAsync();
      pauseRecordingTicker();
      setIsRecording(false);
      setIsRecordingPaused(true);
      setRecordingUiState('paused');
    } catch (error) {
      logHandledError('Error pausing recording:', error);
      openConfirmDialog({
        title: t('recording_title'),
        message: t('recording_pause_error'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    }
  };

  const resumeRecording = async () => {
    const currentRecording = recordingRef.current;
    if (!currentRecording || !isRecordingPaused || isPreparingRecordingRef.current || isStoppingRecordingRef.current) {
      return;
    }

    try {
      await setRecordingMode();
      await currentRecording.startAsync();
      startRecordingTicker(recordingElapsedBeforePauseRef.current);
      setIsRecording(true);
      setIsRecordingPaused(false);
      setRecordingUiState('recording');
    } catch (error) {
      logHandledError('Error resuming recording:', error);
      openConfirmDialog({
        title: t('recording_title'),
        message: t('recording_resume_error'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    }
  };

  const discardRecording = async (silent = false) => {
    if (isPreparingRecordingRef.current && !recordingRef.current) {
      stopRequestedWhilePreparingRef.current = true;
      if (!silent) {
        resetRecordingState();
      }
      return;
    }

    const currentRecording = recordingRef.current;
    if (!currentRecording) {
      if (!silent) {
        resetRecordingState();
      }
      return;
    }

    try {
      isStoppingRecordingRef.current = true;
      currentRecording.setOnRecordingStatusUpdate(null);
      await currentRecording.stopAndUnloadAsync().catch(() => null);
      await setPlaybackMode().catch(() => {});
    } catch (error) {
      logHandledError('Error discarding recording:', error);
    } finally {
      isStoppingRecordingRef.current = false;
      resetRecordingState();
    }
  };

  const sendAudio = async (uri: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      audioUri: uri,
      fromUser: true,
    };
    setMessages((prev) => [...prev, userMessage]);
    scrollToEnd();

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append(
        'audio_file',
        {
          uri,
          name: 'audio.m4a',
          type: 'audio/m4a',
        } as any
      );

      if (currentConversationId) {
        formData.append('conversation_id', currentConversationId.toString());
      }

      if (userData?.id) {
        formData.append('user_id', userData.id.toString());
      }

      const res = await fetch(API_ROUTES.voiceChat, {
        method: 'POST',
        headers: {
          Authorization: userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`API Error ${res.status}: ${errorText}`);
      }

      const data = await res.json();

      if (data.conversation_id && !currentConversationId) {
        setCurrentConversationId(data.conversation_id);
      }
      void loadConversations();

      if (data.user_text) {
        setMessages((prev) => [
          ...prev,
          {
            id: `${Date.now()}_transcript`,
            text: `${t('transcript_prefix')} ${data.user_text}`,
            fromUser: true,
          },
        ]);
      }

      const audioUrl = data.audio_file ? `${API_BASE_URL}${data.audio_file}` : undefined;
      const botMessage: Message = {
        id: `${Date.now()}_bot`,
        text: data.bot_response || data.response || t('bot_fallback_response'),
        fromUser: false,
        audioUri: audioUrl,
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      logHandledError('Error processing audio:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}_bot_error`,
          text: t('audio_process_error'),
          fromUser: false,
        },
      ]);
      openConfirmDialog({
        title: t('error'),
        message: getNetworkErrorMessage(),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const finishRecording = async () => {
    if (isPreparingRecordingRef.current || isStoppingRecordingRef.current) {
      return;
    }

    const currentRecording = recordingRef.current;
    if (!currentRecording) {
      return;
    }

    try {
      isStoppingRecordingRef.current = true;
      setRecordingUiState('preparing');
      currentRecording.setOnRecordingStatusUpdate(null);

      const liveDuration = syncRecordingDurationFromClock();
      const currentStatus = await currentRecording.getStatusAsync().catch(() => null);
      const statusDuration = typeof currentStatus?.durationMillis === 'number'
        ? currentStatus.durationMillis
        : 0;
      const duration = Math.max(statusDuration, liveDuration, recordingDurationMillis);

      await currentRecording.stopAndUnloadAsync();
      await setPlaybackMode().catch(() => {});

      const uri = currentRecording.getURI();
      resetRecordingState();

      if (duration < RECORDING_MIN_DURATION_MS || !uri) {
        return;
      }

      void sendAudio(uri);
    } catch (error) {
      logHandledError('Error finishing recording:', error);
      await setPlaybackMode().catch(() => {});
      resetRecordingState();

      const errorMessage = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isShortRecordingError =
        errorMessage.includes('e_audio_nodata')
        || errorMessage.includes('no data')
        || errorMessage.includes('not enough audio data')
        || errorMessage.includes('already stopped')
        || errorMessage.includes('cannot unload a recording')
        || errorMessage.includes('recorder does not exist')
        || errorMessage.includes('failed to stop recorder');

      if (isShortRecordingError) {
        return;
      }

      openConfirmDialog({
        title: t('recording_title'),
        message: t('recording_finish_error'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    } finally {
      isStoppingRecordingRef.current = false;
    }
  };

  const toggleAudioPlayback = async (uri: string) => {
    try {
      if (isPreparingRecordingRef.current || isRecording || recordingRef.current) {
        return;
      }

      const currentSound = soundRef.current;
      if (currentSound && activeAudioUri === uri) {
        const status = await currentSound.getStatusAsync();
        if (!status.isLoaded) {
          await stopAndUnloadCurrentSound();
          return;
        }

        if (status.isPlaying) {
          await currentSound.pauseAsync();
          return;
        }

        const reachedEnd = typeof status.durationMillis === 'number'
          && typeof status.positionMillis === 'number'
          && status.positionMillis >= status.durationMillis - 250;

        if (reachedEnd) {
          await currentSound.replayAsync();
        } else {
          await currentSound.playAsync();
        }
        return;
      }

      await stopAndUnloadCurrentSound();
      setAudioLoadingUri(uri);
      setActiveAudioUri(uri);
      await setPlaybackMode();

      const { sound } = await Audio.Sound.createAsync(
        { uri },
        {
          shouldPlay: true,
          progressUpdateIntervalMillis: 250,
        },
        handlePlaybackStatusUpdate
      );

      soundRef.current = sound;
      setIsAudioPlaying(true);
      setAudioLoadingUri(null);
    } catch (error) {
      logHandledError('Error playing audio:', error);
      await stopAndUnloadCurrentSound();
      openConfirmDialog({
        title: t('error'),
        message: t('audio_playback_error'),
        confirmLabel: t('ok'),
        tone: 'primary',
        onConfirm: () => {},
      });
    }
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <MessageBubble
      role={item.fromUser ? 'user' : 'bot'}
      text={item.text}
      audioUri={item.audioUri}
      isAudioPlaying={!!item.audioUri && activeAudioUri === item.audioUri && isAudioPlaying}
      isAudioLoading={!!item.audioUri && audioLoadingUri === item.audioUri}
      onToggleAudio={toggleAudioPlayback}
    />
  );

  const renderConversationItem = ({ item }: { item: Conversation }) => {
    const isActive = item.id === currentConversationId;

    return (
      <Pressable
        onPress={() => loadConversationMessages(item.id)}
        style={({ pressed }) => [
          styles.conversationCard,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
          isActive ? styles.activeConversationCard : undefined,
          isActive ? { borderColor: isDark ? '#8E5A33' : '#D9B38E', backgroundColor: isDark ? '#3A2C22' : '#F9EBDD' } : undefined,
          pressed ? styles.cardPressed : undefined,
        ]}
      >
        <View style={styles.conversationLeading}>
          <View style={[styles.conversationIconWrap, { backgroundColor: palette.surfaceMuted }]}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={18}
              color={isActive ? palette.primary : palette.textMuted}
            />
          </View>
        </View>

        <View style={styles.conversationBody}>
          <Text numberOfLines={1} style={[styles.conversationTitle, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}>
            {item.title}
          </Text>
          <Text style={[styles.conversationMeta, { color: palette.textMuted, textAlign: isRTL ? 'right' : 'left' }]}>
            {item.message_count} {t('messages_label')} • {new Date(item.updated_at).toLocaleDateString(conversationLocale)}
          </Text>
        </View>

        <Pressable
          onPress={() => deleteConversation(item.id)}
          style={[styles.deletePill, { backgroundColor: isDark ? '#452920' : '#F9E6DF' }]}
        >
          <Ionicons name="trash-outline" size={18} color={palette.danger} />
        </Pressable>
      </Pressable>
    );
  };

  const UserMenu = () => (
    <Modal
      visible={showUserMenu}
      animationType="fade"
      transparent
      onRequestClose={() => setShowUserMenu(false)}
    >
      <Pressable style={[styles.modalOverlay, { backgroundColor: palette.overlay }]} onPress={() => setShowUserMenu(false)}>
        <Pressable style={[styles.profileCard, { backgroundColor: palette.surface }]} onPress={() => {}}>
          <LinearGradient colors={gradientSet.header} style={styles.profileHeader}>
            <View style={styles.profileAvatar}>
              <Text style={styles.profileAvatarText}>{userInitial}</Text>
            </View>
            <Text style={styles.profileName}>{displayName || t('default_user')}</Text>
            <Text style={styles.profileEmail}>{userData?.email}</Text>
          </LinearGradient>

          <View style={styles.profileActions}>
            <PrimaryButton
              title={t('conversation_history')}
              icon="time-outline"
              variant="secondary"
              onPress={() => {
                setShowUserMenu(false);
                setShowConversationList(true);
              }}
            />
            <PrimaryButton
              title={isDark ? t('switch_to_light') : t('switch_to_dark')}
              icon={isDark ? 'sunny-outline' : 'moon-outline'}
              variant="secondary"
              onPress={toggleTheme}
            />
            <PrimaryButton
              title={language === 'ar' ? t('switch_to_french') : t('switch_to_arabic')}
              icon="language-outline"
              variant="secondary"
              onPress={toggleLanguage}
            />
            <PrimaryButton
              title={t('logout_title')}
              icon="log-out-outline"
              variant="danger"
              onPress={promptLogout}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  const ConversationModal = () => (
    <Modal
      visible={showConversationList}
      animationType="slide"
      transparent
      onRequestClose={() => setShowConversationList(false)}
    >
      <View style={[styles.historyOverlay, { backgroundColor: palette.overlay }]}>
        <SafeAreaView style={[styles.historySheet, { backgroundColor: palette.background }]}> 
          <LinearGradient colors={gradientSet.header} style={styles.historyHeader}>
            <View>
              <Text style={[styles.historyTitle, { textAlign: isRTL ? 'right' : 'left' }]}>{t('conversation_history')}</Text>
              <Text style={[styles.historySubtitle, { textAlign: isRTL ? 'right' : 'left' }]}>{t('history_subtitle')}</Text>
            </View>
            <Pressable onPress={() => setShowConversationList(false)} style={styles.sheetCloseButton}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </LinearGradient>

          <View style={styles.historyActions}>
            <PrimaryButton
              title={t('new_conversation')}
              icon="add-outline"
              onPress={startNewConversation}
            />
          </View>

          {loadingConversations ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color={palette.primary} />
              <Text style={[styles.centerStateText, { color: palette.textMuted }]}>{t('loading_conversations')}</Text>
            </View>
          ) : (
            <FlatList
              data={conversations}
              keyExtractor={(item) => item.id.toString()}
              renderItem={renderConversationItem}
              contentContainerStyle={styles.historyList}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <View style={[styles.emptyStateIcon, { backgroundColor: palette.surfaceMuted }]}>
                    <Ionicons name="chatbubbles-outline" size={36} color={palette.textSoft} />
                  </View>
                  <Text style={[styles.emptyStateTitle, { color: palette.text }]}>{t('no_conversations_title')}</Text>
                  <Text style={[styles.emptyStateText, { color: palette.textMuted }]}>{t('no_conversations_text')}</Text>
                </View>
              }
            />
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.keyboardAvoiding, { backgroundColor: palette.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { backgroundColor: palette.background }]}> 
          <LinearGradient colors={gradientSet.appBackground} style={StyleSheet.absoluteFill} />
          <View
            style={[
              styles.backgroundOrbTop,
              { backgroundColor: isDark ? 'rgba(196, 102, 31, 0.22)' : 'rgba(196, 102, 31, 0.14)' },
            ]}
          />
          <View
            style={[
              styles.backgroundOrbBottom,
              { backgroundColor: isDark ? 'rgba(107, 142, 35, 0.20)' : 'rgba(107, 142, 35, 0.12)' },
            ]}
          />

          <SafeAreaView style={styles.safeArea}>
            <View style={[styles.contentShell, { width: shellWidth }]}>
              <LinearGradient colors={gradientSet.header} style={styles.headerCard}>
                <Pressable onPress={() => setShowConversationList(true)} style={styles.headerIconButton}>
                  <Ionicons name="menu-outline" size={22} color="#FFFFFF" />
                </Pressable>

                <View style={styles.headerCenter}>
                  <Text style={styles.headerEyebrow}>{t('assistant_eyebrow')}</Text>
                  <Text style={styles.headerTitle}>{t('assistant_title')}</Text>
                  <View style={styles.statusRow}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>{t('status_online')}</Text>
                  </View>
                </View>

                <Pressable onPress={() => setShowUserMenu(true)} style={styles.headerAvatarButton}>
                  <Text style={styles.headerAvatarText}>{userInitial}</Text>
                </Pressable>
              </LinearGradient>

              <View
                style={[
                  styles.summaryCard,
                  isWide ? styles.summaryCardWide : undefined,
                  styles.summaryActionsRow,
                  {
                    backgroundColor: isDark ? 'rgba(46, 35, 27, 0.88)' : 'rgba(255, 253, 249, 0.92)',
                    borderColor: palette.border,
                  },
                ]}
              >
                <Pressable
                  onPress={startNewConversation}
                  style={({ pressed }) => [
                    styles.quickAction,
                    {
                      backgroundColor: isDark ? '#3A2C22' : '#F7EBDD',
                      borderColor: isDark ? '#6B4F3A' : '#E3CFBB',
                    },
                    pressed ? styles.cardPressed : undefined,
                  ]}
                >
                  <Ionicons name="add-outline" size={18} color={palette.primary} />
                  <Text style={[styles.quickActionText, { color: palette.primary }]}>{t('new_conversation')}</Text>
                </Pressable>
                <Pressable
                  onPress={clearCurrentMessages}
                  style={({ pressed }) => [
                    styles.quickAction,
                    {
                      backgroundColor: isDark ? '#452920' : '#F9E6DF',
                      borderColor: isDark ? '#6C3A2E' : '#EBC8BA',
                      marginLeft: isRTL ? spacing.xs : 0,
                      marginRight: isRTL ? 0 : spacing.xs,
                    },
                    pressed ? styles.cardPressed : undefined,
                  ]}
                >
                  <Ionicons name="trash-outline" size={18} color={palette.danger} />
                  <Text style={[styles.quickActionText, { color: palette.danger }]}>{t('clear_chat_short')}</Text>
                </Pressable>
              </View>

              <View
                style={[
                  styles.messagesPanel,
                  {
                    backgroundColor: isDark ? 'rgba(46, 35, 27, 0.78)' : 'rgba(255, 253, 249, 0.76)',
                    borderColor: palette.border,
                  },
                ]}
              >
                <FlatList
                  ref={flatListRef}
                  data={messages}
                  keyExtractor={(item) => item.id}
                  renderItem={renderMessage}
                  contentContainerStyle={styles.messageContainer}
                  onContentSizeChange={scrollToEnd}
                  onScrollBeginDrag={Keyboard.dismiss}
                  keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                  scrollEventThrottle={16}
                  showsVerticalScrollIndicator={false}
                />
              </View>

              {loading ? (
                <View style={[styles.loadingChip, { backgroundColor: isDark ? '#3A2C22' : '#F5E9DA' }]}> 
                  <ActivityIndicator size="small" color={palette.primary} />
                  <Text style={[styles.loadingChipText, { color: palette.primaryDark }]}>{t('processing_message')}</Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.composerCard,
                  isWide ? styles.composerCardWide : undefined,
                  {
                    backgroundColor: isDark ? 'rgba(46, 35, 27, 0.92)' : 'rgba(255, 253, 249, 0.95)',
                    borderColor: palette.border,
                  },
                ]}
              >
                <Pressable
                  onPress={() => {
                    void startRecording();
                  }}
                  disabled={loading || isRecordingComposerVisible}
                  style={({ pressed }) => [
                    styles.micButton,
                    { backgroundColor: palette.secondary },
                    isRecordingComposerVisible ? styles.hiddenComposerContent : undefined,
                    pressed ? styles.cardPressed : undefined,
                  ]}
                >
                  <Ionicons name="mic" size={22} color="#FFFFFF" />
                </Pressable>

                {isRecordingComposerVisible ? (
                  <>
                    <View
                      style={[
                        styles.recordingPanel,
                        {
                          backgroundColor: isDark ? '#3A2C22' : '#F5E9DA',
                          borderColor: palette.border,
                        },
                      ]}
                    >
                      <View style={styles.recordingCompactRow}>
                        <View
                          style={[
                            styles.recordingLiveDot,
                            { backgroundColor: palette.danger },
                            recordingUiState === 'paused' ? styles.recordingLiveDotPaused : undefined,
                            recordingUiState === 'paused' ? { backgroundColor: palette.warning } : undefined,
                          ]}
                        />
                        <Text style={[styles.recordingTimerText, { color: palette.primaryDark }]}>{formattedRecordingTime}</Text>
                        <View style={styles.recordingWaveTrack}>
                          {recordingWaveform.map((barHeight, index) => (
                            <View
                              key={`recording-wave-${index}`}
                              style={[
                                styles.recordingWaveBar,
                                { backgroundColor: palette.primary },
                                { height: barHeight },
                                recordingUiState === 'paused' ? styles.recordingWaveBarPaused : undefined,
                              ]}
                            />
                          ))}
                        </View>
                      </View>
                    </View>

                    <Pressable
                      onPress={() => {
                        void discardRecording();
                      }}
                      disabled={recordingUiState === 'preparing' || loading}
                      style={({ pressed }) => [
                        styles.recordingControlButton,
                        styles.recordingDeleteButton,
                        {
                          backgroundColor: isDark ? '#452920' : '#FFF3EA',
                          borderColor: palette.border,
                        },
                        pressed ? styles.cardPressed : undefined,
                      ]}
                    >
                      <Ionicons name="trash-outline" size={22} color={palette.danger} />
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        if (isRecordingPaused) {
                          void resumeRecording();
                        } else {
                          void pauseRecording();
                        }
                      }}
                      disabled={recordingUiState === 'preparing' || loading}
                      style={({ pressed }) => [
                        styles.recordingControlButton,
                        styles.recordingPauseButton,
                        {
                          backgroundColor: isDark ? '#3A2C22' : '#F2E6D7',
                          borderColor: isDark ? '#6B4F3A' : '#D8C2AC',
                        },
                        pressed ? styles.cardPressed : undefined,
                      ]}
                    >
                      <Ionicons
                        name={isRecordingPaused ? 'play' : 'pause'}
                        size={22}
                        color={palette.primaryDark}
                      />
                    </Pressable>
                  </>
                ) : null}

                <View
                  style={[
                    styles.inputWrap,
                    {
                      backgroundColor: palette.surfaceMuted,
                      borderColor: palette.border,
                    },
                    isRecordingComposerVisible ? styles.hiddenComposerContent : undefined,
                  ]}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={palette.textSoft} />
                  <TextInput
                    value={input}
                    onChangeText={setInput}
                    placeholder={t('chat_input_placeholder')}
                    placeholderTextColor={palette.textSoft}
                    style={[styles.input, { color: palette.text, textAlign: isRTL ? 'right' : 'left' }]}
                    multiline
                    editable={!loading && !isRecordingComposerVisible}
                  />
                </View>

                <Pressable
                  onPress={isRecordingComposerVisible ? () => {
                    void finishRecording();
                  } : sendMessage}
                  disabled={isRecordingComposerVisible ? (recordingUiState === 'preparing' || loading) : (!input.trim() || loading)}
                  style={({ pressed }) => [
                    styles.sendButtonShell,
                    (isRecordingComposerVisible
                      ? (recordingUiState === 'preparing' || loading)
                      : (!input.trim() || loading)) ? styles.sendButtonDisabled : undefined,
                    pressed && !loading ? styles.cardPressed : undefined,
                  ]}
                >
                  <LinearGradient colors={sendButtonGradient} style={styles.sendButton}>
                    <Ionicons name="send" size={20} color="#FFFFFF" />
                  </LinearGradient>
                </Pressable>
              </View>
            </View>
          </SafeAreaView>

          <ConversationModal />
          <UserMenu />
          <ConfirmDialog
            visible={!!confirmDialog}
            title={confirmDialog?.title || ''}
            message={confirmDialog?.message || ''}
            confirmLabel={confirmDialog?.confirmLabel || t('ok')}
            tone={confirmDialog?.tone || 'primary'}
            onClose={closeConfirmDialog}
            onConfirm={handleConfirmDialog}
          />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoiding: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  safeArea: {
    flex: 1,
  },
  contentShell: {
    flex: 1,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  backgroundOrbTop: {
    position: 'absolute',
    top: -50,
    right: -20,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(196, 102, 31, 0.14)',
  },
  backgroundOrbBottom: {
    position: 'absolute',
    bottom: -50,
    left: -10,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(107, 142, 35, 0.12)',
  },
  headerCard: {
    borderRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    ...shadows.strong,
  },
  headerIconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: spacing.md,
  },
  headerEyebrow: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#DDE8C4',
    marginRight: spacing.xs,
  },
  statusText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '600',
  },
  headerAvatarButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  headerAvatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  summaryCard: {
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E4D3C2',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    alignItems: 'flex-end',
    ...shadows.soft,
  },
  summaryCardWide: {
    justifyContent: 'flex-end',
  },
  summaryActionsRow: {
    flexDirection: 'row',
  },
  quickAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    backgroundColor: '#F7EBDD',
    borderWidth: 1,
    borderColor: '#E3CFBB',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  quickActionText: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '700',
    marginLeft: spacing.xs,
  },
  messagesPanel: {
    flex: 1,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(215, 226, 238, 0.75)',
    overflow: 'hidden',
  },
  messageContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
  },
  loadingChip: {
    alignSelf: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5E9DA',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  loadingChipText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: spacing.xs,
  },
  composerCard: {
    marginTop: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E4D3C2',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    ...shadows.soft,
  },
  composerCardWide: {
    alignSelf: 'center',
    width: '100%',
  },
  micButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenComposerContent: {
    display: 'none',
  },
  micButtonRecording: {
    backgroundColor: colors.danger,
  },
  inputWrap: {
    flex: 1,
    minHeight: 46,
    maxHeight: 98,
    marginHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: '#E4D3C2',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
    paddingLeft: spacing.sm,
    paddingVertical: 0,
  },
  recordingPanel: {
    flex: 1,
    minHeight: 56,
    marginHorizontal: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: '#F5E9DA',
    borderWidth: 1,
    borderColor: '#E4D3C2',
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  recordingCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  recordingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  recordingMetaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    marginRight: spacing.sm,
  },
  recordingLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
    marginRight: spacing.xs,
  },
  recordingLiveDotPaused: {
    backgroundColor: colors.warning,
  },
  recordingStateText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  recordingTimerText: {
    color: colors.primaryDark,
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  recordingWaveTrack: {
    flex: 1,
    height: 26,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: spacing.sm,
  },
  recordingWaveBar: {
    width: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    opacity: 0.85,
  },
  recordingWaveBarPaused: {
    opacity: 0.35,
  },
  recordingHintText: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  recordingControlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  recordingDeleteButton: {
    backgroundColor: '#FFF3EA',
    borderWidth: 1,
    borderColor: '#E4D3C2',
  },
  recordingPauseButton: {
    backgroundColor: '#F2E6D7',
    borderWidth: 1,
    borderColor: '#D8C2AC',
  },
  sendButtonShell: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  sendButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  profileCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    ...shadows.strong,
  },
  profileHeader: {
    alignItems: 'center',
    padding: spacing.xl,
  },
  profileAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  profileAvatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
  },
  profileName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  profileEmail: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 14,
  },
  profileActions: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  historyOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  historySheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
    minHeight: '78%',
    maxHeight: '92%',
  },
  historyHeader: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: spacing.xs,
    textAlign: 'right',
  },
  historySubtitle: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'right',
  },
  sheetCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyActions: {
    padding: spacing.lg,
  },
  historyList: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  conversationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E4D3C2',
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.soft,
  },
  activeConversationCard: {
    borderColor: '#D9B38E',
    backgroundColor: '#F9EBDD',
  },
  conversationLeading: {
    marginRight: spacing.sm,
  },
  conversationIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conversationBody: {
    flex: 1,
    marginRight: spacing.sm,
  },
  conversationTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
    marginBottom: 4,
  },
  conversationMeta: {
    color: colors.textMuted,
    fontSize: 13,
    textAlign: 'right',
  },
  deletePill: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  centerStateText: {
    marginTop: spacing.md,
    color: colors.textMuted,
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  emptyStateIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyStateTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: spacing.xs,
  },
  emptyStateText: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});
