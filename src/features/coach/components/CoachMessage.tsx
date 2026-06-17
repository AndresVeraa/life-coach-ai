import React from 'react';
import { View, Text } from 'react-native';
import MarkdownMessage from '@/components/ui/MarkdownMessage';

interface CoachMessageProps {
  role: 'user' | 'assistant';
  content: string;
}

export const CoachMessage = ({ role, content }: CoachMessageProps) => {
  const isUser = role === 'user';

  return (
    <View className={`mb-4 ${isUser ? 'items-end' : 'items-start'}`}>
      <MarkdownMessage text={content} role={isUser ? 'user' : 'assistant'} />

      {/* Timestamp (opcional, muy pequeño) */}
      <Text
        className={`text-xs text-gray-400 mt-1 ${
          isUser ? 'mr-2' : 'ml-2'
        }`}
      >
        {new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Text>
    </View>
  );
};
