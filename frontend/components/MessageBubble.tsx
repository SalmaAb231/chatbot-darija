import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function MessageBubble({ role, text }: { role: 'user' | 'bot'; text: string }) {
  const isUser = role === 'user';
  return (
    <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
      <Text style={{ color: isUser ? 'white' : 'black' }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    padding: 10,
    marginVertical: 5,
    borderRadius: 10,
    maxWidth: '80%',
    alignSelf: 'flex-start',
  },
  userBubble: {
    backgroundColor: '#4e8ef7',
    alignSelf: 'flex-end',
  },
  botBubble: {
    backgroundColor: '#e5e5ea',
  },
});