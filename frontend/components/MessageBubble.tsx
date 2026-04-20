import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useAppPreferences } from '../contexts/AppPreferencesContext';
import { colors, darkColors, layout, radius, shadows, spacing } from '../theme';

interface MessageBubbleProps {
  role: 'user' | 'bot';
  text?: string;
  audioUri?: string;
  isAudioPlaying?: boolean;
  isAudioLoading?: boolean;
  onToggleAudio?: (uri: string) => void;
}

export default function MessageBubble({
  role,
  text,
  audioUri,
  isAudioPlaying = false,
  isAudioLoading = false,
  onToggleAudio,
}: MessageBubbleProps) {
  const { isDark, isRTL, t } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const isUser = role === 'user';
  const animation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(animation, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  }, [animation]);

  const animatedStyle = useMemo(
    () => ({
      opacity: animation,
      transform: [
        {
          translateY: animation.interpolate({
            inputRange: [0, 1],
            outputRange: [14, 0],
          }),
        },
      ],
    }),
    [animation]
  );

  return (
    <Animated.View
      style={[
        styles.row,
        isUser ? styles.userRow : styles.botRow,
        animatedStyle,
      ]}
    >
      {!isUser ? (
        <View style={[styles.avatar, styles.botAvatar, { backgroundColor: palette.accentGreen }]}> 
          <Ionicons name="sparkles" size={16} color={isDark ? '#F5E9DA' : palette.secondaryDark} />
        </View>
      ) : null}

      <View style={[styles.wrapper, isUser ? styles.userWrapper : styles.botWrapper]}>
        <View
          style={[
            styles.bubble,
            isUser
              ? [styles.userBubble, { backgroundColor: palette.userBubble, borderColor: isDark ? '#E0B287' : '#B35A1B' }]
              : [styles.botBubble, { backgroundColor: palette.botBubble, borderColor: palette.border }],
          ]}
        >
          {text ? (
            <Text
              style={[
                styles.text,
                { textAlign: isRTL ? 'right' : 'left' },
                isUser ? styles.userText : [styles.botText, { color: palette.botBubbleText }],
              ]}
            >
              {text}
            </Text>
          ) : null}

          {audioUri && onToggleAudio ? (
            <Pressable
              onPress={() => onToggleAudio(audioUri)}
              style={({ pressed }) => [
                styles.audioButton,
                pressed ? styles.audioButtonPressed : undefined,
              ]}
            >
              <Ionicons
                name={isAudioLoading ? 'hourglass-outline' : isAudioPlaying ? 'pause-circle' : 'play-circle'}
                size={28}
                color={isUser ? '#FFFFFF' : palette.primary}
              />
              <Text
                style={[
                  styles.audioLabel,
                  { marginLeft: isRTL ? 0 : spacing.xs, marginRight: isRTL ? spacing.xs : 0 },
                  isUser ? styles.userAudioLabel : [styles.botAudioLabel, { color: palette.primary }],
                ]}
              >
                {isAudioLoading ? t('audio_loading') : isAudioPlaying ? t('audio_pause') : t('audio_play')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {isUser ? (
        <View style={[styles.avatar, styles.userAvatar, { backgroundColor: palette.primary }]}> 
          <Ionicons name="person" size={16} color="#FFFFFF" />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    maxWidth: layout.messageMaxWidth,
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: spacing.md,
  },
  userRow: {
    alignSelf: 'flex-end',
    justifyContent: 'flex-end',
  },
  botRow: {
    alignSelf: 'flex-start',
    justifyContent: 'flex-start',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  userAvatar: {
    marginLeft: spacing.sm,
  },
  botAvatar: {
    marginRight: spacing.sm,
  },
  wrapper: {
    flexShrink: 1,
    maxWidth: '84%',
  },
  userWrapper: {
    alignItems: 'flex-end',
  },
  botWrapper: {
    alignItems: 'flex-start',
  },
  bubble: {
    borderRadius: 22,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderWidth: 1,
    ...shadows.soft,
  },
  userBubble: {
    borderColor: '#B35A1B',
    borderBottomRightRadius: 10,
  },
  botBubble: {
    borderColor: '#E4D3C2',
    borderBottomLeftRadius: 10,
  },
  text: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'right',
  },
  userText: {
    color: '#FFFFFF',
  },
  botText: {
    color: colors.botBubbleText,
  },
  audioButton: {
    marginTop: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
  },
  audioButtonPressed: {
    opacity: 0.88,
  },
  audioLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginLeft: spacing.xs,
  },
  userAudioLabel: {
    color: '#FFFFFF',
  },
  botAudioLabel: {
    color: colors.primary,
  },
});
