import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, TextInput, FlatList, ActivityIndicator, KeyboardAvoidingView, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import MarkdownMessage from '@/components/ui/MarkdownMessage';
import { useCoachStore, CoachMessageItem } from '@/features/coach/coach.store';
import { useTheme } from '@/theme/ThemeContext';
import { useIsOffline } from '@/shared/network/connectivity.store';
import { useToday } from '@/shared/hooks/useToday';
import { AppHeader, AppText, UI_ICONS } from '@/shared/ui';
import { ActionCard, type ActionDestination } from '@/features/coach/components/ActionCard';
import { CoachOffline, CoachWelcome } from '@/features/coach/components/CoachWelcome';

/**
 * Pestaña Coach (fase 5): bienvenida con 3 formas de empezar, chat con
 * tarjetas de lo que el Coach crea ("Ver en Hoy" / "Deshacer") y estado sin
 * conexión tranquilo.
 */
function MessageTime({ time, right }: { time: string; right: boolean }) {
  const { colors } = useTheme();
  return (
    <Text style={{ color: colors.text.secondary, fontSize: 12, marginTop: 4, textAlign: right ? 'right' : 'left', paddingHorizontal: 4 }}>
      {time}
    </Text>
  );
}

export default function Coach() {
  const { messages, isLoading, askCoach, clearChat, retryMessage, undoAction } = useCoachStore();
  const { colors, spacing } = useTheme();
  const navigation = useNavigation<any>();
  const today = useToday().key;
  const [input, setInput] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const offline = useIsOffline();
  const blocked = isLoading || offline;
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 150);
    }
  }, [messages.length]);

  // "¿Borrar?" vuelve a su estado si no se confirma
  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(t);
  }, [confirmClear]);

  const send = async (text: string) => {
    const msg = text.trim();
    if (!msg || blocked) return;
    setInput('');
    await askCoach(msg);
  };

  const openDestination = (dest: ActionDestination) => {
    if (dest.screen === 'hoy') navigation.navigate('HoyTab', { date: dest.date });
    else if (dest.screen === 'meta') navigation.navigate('GoalDetail', { goalId: dest.goalId });
    else navigation.navigate('MetasTab', { segment: 'rutinas' });
  };

  const renderMessage = ({ item }: { item: CoachMessageItem }) => {
    const isUser = item.role === 'user';
    const time = new Date(item.createdAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const hasCards = !!item.actions?.length;
    return (
      <View style={{ marginBottom: spacing.md, paddingHorizontal: spacing.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
          {!isUser && (
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.brand.primarySoft,
                justifyContent: 'center',
                alignItems: 'center',
                marginRight: 6,
                marginTop: 2,
              }}
            >
              <Ionicons name="chatbubble-ellipses" size={16} color={colors.brand.primary} />
            </View>
          )}

          {/* Con tarjetas, la columna ocupa todo el ancho: los botones caben en una línea a 360 px */}
          <View style={{ maxWidth: isUser ? '82%' : '86%', flexShrink: 1 }}>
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
                  <Pressable
                    onPress={() => retryMessage(item.id)}
                    disabled={blocked}
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar mensaje"
                    style={{
                      marginTop: 8,
                      minHeight: 48,
                      alignSelf: 'flex-start',
                      justifyContent: 'center',
                      paddingHorizontal: 16,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: colors.danger.text,
                      opacity: blocked ? 0.5 : 1,
                    }}
                  >
                    <Text style={{ color: colors.danger.text, fontSize: 15, fontWeight: '600' }}>Reintentar</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <MarkdownMessage text={item.text} role={isUser ? 'user' : 'assistant'} />
            )}

            {!hasCards && <MessageTime time={time} right={isUser} />}
          </View>
        </View>

        {/* Tarjetas de acción a todo el ancho del chat: los dos botones caben en una línea a 360 px */}
        {hasCards && (
          <View>
            {item.actions!.map((action, idx) => (
              <ActionCard
                key={idx}
                action={action}
                today={today}
                onOpen={openDestination}
                onUndo={() => undoAction(item.id, idx)}
              />
            ))}
            <MessageTime time={time} right={false} />
          </View>
        )}
      </View>
    );
  };

  const clearButton =
    messages.length > 0 ? (
      <Pressable
        onPress={() => {
          if (confirmClear) {
            clearChat();
            setConfirmClear(false);
          } else setConfirmClear(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={confirmClear ? 'Confirmar: borrar la conversación' : 'Borrar la conversación'}
        style={{
          minWidth: 48,
          height: 48,
          paddingHorizontal: confirmClear ? spacing.md : 0,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 4,
          backgroundColor: confirmClear ? colors.danger.soft : 'transparent',
        }}
      >
        <Ionicons name={UI_ICONS.delete} size={22} color={confirmClear ? colors.danger.text : colors.text.secondary} />
        {confirmClear ? (
          <AppText variant="label" color={colors.danger.text}>
            ¿Borrar?
          </AppText>
        ) : null}
      </Pressable>
    ) : undefined;

  const canSend = !blocked && !!input.trim();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg.base }} behavior="padding">
      <AppHeader
        title="Coach"
        subtitle={offline ? 'Sin conexión' : isLoading ? 'Pensando…' : 'Te ayudo a planear tu día'}
        right={clearButton}
        onProfile={() => navigation.navigate('YoTab')}
      />

      {messages.length === 0 ? (
        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
          <CoachWelcome onPick={send} disabled={blocked} />
        </ScrollView>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: spacing.md }}
          onContentSizeChange={() => setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50)}
        />
      )}

      {isLoading && (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm }}
        >
          <ActivityIndicator size="small" color={colors.brand.primary} />
          <AppText variant="caption" tone="secondary">
            El Coach está pensando…
          </AppText>
        </View>
      )}

      {offline ? (
        <CoachOffline onToday={() => navigation.navigate('HoyTab')} onGoals={() => navigation.navigate('MetasTab')} />
      ) : (
        <View
          style={{
            backgroundColor: colors.bg.surface1,
            borderTopWidth: 1,
            borderTopColor: colors.border.subtle,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            paddingBottom: spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
            <TextInput
              style={{
                flex: 1,
                backgroundColor: colors.bg.surface2,
                borderRadius: 24,
                paddingHorizontal: 16,
                paddingVertical: 12,
                fontSize: 16,
                minHeight: 48,
                maxHeight: 120,
                color: colors.text.primary,
              }}
              placeholder="Escríbele al Coach…"
              placeholderTextColor={colors.text.tertiary}
              accessibilityLabel="Mensaje para el Coach"
              value={input}
              onChangeText={setInput}
              multiline
              editable={!blocked}
              onSubmitEditing={() => send(input)}
              blurOnSubmit={false}
            />
            <Pressable
              onPress={() => send(input)}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Enviar mensaje"
              accessibilityState={{ disabled: !canSend }}
              style={{
                backgroundColor: canSend ? colors.brand.primary : colors.bg.surface3,
                width: 48,
                height: 48,
                borderRadius: 24,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <Ionicons name="arrow-up" size={22} color={canSend ? colors.on.brand : colors.text.tertiary} />
            </Pressable>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
