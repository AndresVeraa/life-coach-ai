import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native';
import MarkdownMessage from '@/components/ui/MarkdownMessage';
import { useCoachStore, ActionResult, CoachMessageItem } from '@/features/coach/coach.store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useIsOffline } from '@/shared/network/connectivity.store';

// ── Quick suggestions ──
const QUICK_PROMPTS = [
  { icon: '🏋️', text: 'Quiero hacer ejercicio diario' },
  { icon: '📚', text: 'Agrega el hábito de leer 10 páginas' },
  { icon: '📅', text: 'Tengo clase de Cálculo mañana a las 10' },
  { icon: '🧘', text: 'Quiero empezar a meditar' },
];

// ── Action Badge ──
const ActionBadge = ({ action }: { action: ActionResult }) => {
  const { colors } = useTheme();
  return (
  <View
    style={{
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: action.success ? colors.success.soft : colors.danger.soft,
      borderWidth: 1,
      borderColor: action.success ? colors.success.DEFAULT : colors.danger.DEFAULT,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
      marginTop: 8,
      gap: 6,
    }}
  >
    <Text style={{ fontSize: 14 }}>{action.success ? '✅' : '❌'}</Text>
    <Text
      style={{
        fontSize: 12,
        color: action.success ? colors.success.text : colors.danger.text,
        fontWeight: '600',
        flex: 1,
      }}
    >
      {action.label}
    </Text>
  </View>
  );
};

// ── Empty State ──

export default function Coach() {
  const { width } = useWindowDimensions();
  const { messages, isLoading, askCoach, clearChat, retryMessage } = useCoachStore();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const offline = useIsOffline();
  const blocked = isLoading || offline;
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 150);
    }
  }, [messages.length]);

  const handleSend = async () => {
    if (!input.trim() || blocked) return;
    const msg = input.trim();
    setInput('');
    await askCoach(msg);
  };

  const handleQuick = async (text: string) => {
    if (blocked) return;
    setInput('');
    await askCoach(text);
  };

  const renderMessage = ({ item }: { item: CoachMessageItem }) => {
    const isUser = item.role === 'user';
    return (
      <View
        style={{
          flexDirection: 'row',
          marginBottom: 10,
          justifyContent: isUser ? 'flex-end' : 'flex-start',
          paddingHorizontal: 8,
        }}
      >
        {!isUser && (
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: colors.brand.primary,
              justifyContent: 'center',
              alignItems: 'center',
              marginRight: 6,
              marginTop: 2,
            }}
          >
            <Text style={{ fontSize: 13 }} accessibilityElementsHidden importantForAccessibility="no">🤖</Text>
          </View>
        )}

        <View style={{ maxWidth: '78%', flexShrink: 1 }}>
          {item.isError ? (
            <View
              accessibilityRole="alert"
              style={{
                backgroundColor: colors.danger.soft,
                borderColor: colors.danger.DEFAULT,
                borderWidth: 1,
                borderRadius: 14,
                padding: 12,
              }}
            >
              <Text style={{ color: colors.text.primary, fontSize: 15, lineHeight: 22 }}>{item.text}</Text>
              {item.retryText ? (
                <TouchableOpacity
                  onPress={() => retryMessage(item.id)}
                  disabled={blocked}
                  accessibilityRole="button"
                  accessibilityLabel="Reintentar mensaje"
                  style={{
                    marginTop: 8,
                    minHeight: 44,
                    alignSelf: 'flex-start',
                    justifyContent: 'center',
                    paddingHorizontal: 14,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: colors.danger.text,
                  }}
                >
                  <Text style={{ color: colors.danger.text, fontSize: 15, fontWeight: '600' }}>Reintentar</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <MarkdownMessage text={item.text} role={isUser ? 'user' : 'assistant'} />
          )}

          {item.actions &&
            item.actions.map((action: ActionResult, idx: number) => (
              <ActionBadge key={idx} action={action} />
            ))}

          <Text
            style={{
              color: colors.text.secondary,
              fontSize: 12,
              marginTop: 4,
              textAlign: isUser ? 'right' : 'left',
              paddingHorizontal: 4,
            }}
          >
            {new Date(item.createdAt).toLocaleTimeString('es-ES', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </View>
    );
  };

  // Empty State component (defined here to have access to handleQuick)
  const EmptyState = () => (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 }}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: colors.brand.primarySoft,
          justifyContent: 'center',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <Text style={{ fontSize: 36 }}>🤖</Text>
      </View>
      <Text
        style={{
          fontSize: 18,
          fontWeight: '700',
          color: colors.text.primary,
          marginBottom: 6,
        }}
      >
        Coach IA con Superpoderes
      </Text>
      <Text
        style={{
          fontSize: 13,
          color: colors.text.secondary,
          textAlign: 'center',
          lineHeight: 19,
          marginBottom: 20,
        }}
      >
        Puedo crear hábitos, agendar clases y organizar tu día. ¡Solo pídemelo!
      </Text>

      {/* Quick prompts */}
      <View style={{ width: '100%', gap: 8 }}>
        {QUICK_PROMPTS.map((q, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => handleQuick(q.text)}
            accessibilityRole="button"
            style={{
              minHeight: 48,
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.bg.surface2,
              borderWidth: 1,
              borderColor: colors.border.subtle,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 18 }}>{q.icon}</Text>
            <Text style={{ fontSize: 13, color: colors.text.primary, flex: 1 }}>
              {q.text}
            </Text>
            <Text style={{ fontSize: 13, color: colors.text.tertiary }}>
              →
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg.base }}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Header */}
      <View
        style={{
          backgroundColor: colors.header.brandBg,
          paddingTop: insets.top + 12,
          paddingBottom: 14,
          paddingHorizontal: 16,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <View>
          <Text
            style={{ fontSize: 22, fontWeight: '700', color: colors.header.onBrandBg }}
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={1.3}
          >
            🤖 Coach IA
          </Text>
          <Text style={{ fontSize: 13, color: colors.header.onBrandBg, opacity: 0.85, marginTop: 2 }} numberOfLines={1}>
            Puede agendar y crear hábitos
          </Text>
        </View>
        {messages.length > 0 && (
          <TouchableOpacity
            onPress={clearChat}
            accessibilityRole="button"
            accessibilityLabel="Limpiar conversación"
            style={{
              backgroundColor: 'rgba(255,255,255,0.15)',
              borderRadius: 8,
              paddingHorizontal: 12,
              minHeight: 44,
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: colors.header.onBrandBg, fontSize: 13, fontWeight: '600' }}>
              Limpiar
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Messages or empty state */}
      {messages.length === 0 ? (
        <EmptyState />
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: 12 }}
          onContentSizeChange={() =>
            setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50)
          }
        />
      )}

      {/* Typing indicator */}
      {isLoading && (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 8,
            gap: 8,
          }}
        >
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <Text style={{ color: colors.text.secondary, fontSize: 12 }}>
            Coach está pensando...
          </Text>
        </View>
      )}

      {/* Input */}
      <View
        style={{
          backgroundColor: colors.bg.surface1,
          borderTopWidth: 1,
          borderTopColor: colors.border.subtle,
          paddingHorizontal: 12,
          paddingVertical: 10,
          paddingBottom: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <TextInput
            style={{
              flex: 1,
              backgroundColor: colors.bg.surface2,
              borderRadius: 20,
              paddingHorizontal: 16,
              paddingVertical: 10,
              fontSize: 15,
              minHeight: 48,
              maxHeight: 100,
              color: colors.text.primary,
            }}
            placeholder={offline ? 'El Coach necesita conexión' : 'Dime qué necesitas...'}
            placeholderTextColor={colors.text.tertiary}
            value={input}
            onChangeText={setInput}
            multiline
            editable={!blocked}
            onSubmitEditing={handleSend}
            blurOnSubmit={false}
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={blocked || !input.trim()}
            accessibilityRole="button"
            accessibilityLabel="Enviar mensaje"
            style={{
              backgroundColor: blocked || !input.trim() ? colors.bg.surface3 : colors.brand.primary,
              width: 48,
              height: 48,
              borderRadius: 24,
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <Text style={{ color: blocked || !input.trim() ? colors.text.tertiary : colors.on.brand, fontSize: 18, fontWeight: '700' }}>↑</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}