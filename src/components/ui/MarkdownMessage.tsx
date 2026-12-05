import React, { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import { radius, spacing } from '@/theme/tokens';
import type { ColorPalette } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface MarkdownMessageProps {
  text: string;
  role: 'user' | 'assistant';
}

const monospaceFamily = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export default function MarkdownMessage({ text, role }: MarkdownMessageProps) {
  const isUser = role === 'user';
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const markdownStyles = useMemo(() => makeMarkdownStyles(colors), [colors]);

  return (
    <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
      <Markdown style={markdownStyles}>{text}</Markdown>
    </View>
  );
}

const makeStyles = (colors: ColorPalette) =>
  StyleSheet.create({
  bubble: {
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  assistantBubble: {
    backgroundColor: colors.bg.surface1,
  },
  userBubble: {
    backgroundColor: colors.brand.primarySoft,
    borderWidth: 0.5,
    borderColor: colors.brand.primary,
  },
});

const makeMarkdownStyles = (colors: ColorPalette) =>
  StyleSheet.create({
  body: {
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 20,
    margin: 0,
    padding: 0,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 0,
  },
  strong: {
    color: colors.text.primary,
    fontWeight: '600',
  },
  em: {
    color: colors.text.primary,
    fontStyle: 'italic',
  },
  link: {
    color: colors.brand.primary,
  },
  bullet_list: {
    color: colors.text.primary,
    marginTop: 0,
    marginBottom: 0,
  },
  ordered_list: {
    color: colors.text.primary,
    marginTop: 0,
    marginBottom: 0,
  },
  list_item: {
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 0,
    marginBottom: 0,
  },
  code_inline: {
    backgroundColor: colors.bg.surface2,
    color: colors.brand.primary,
    fontFamily: monospaceFamily,
    borderRadius: radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  code_block: {
    backgroundColor: colors.bg.surface2,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  fence: {
    backgroundColor: colors.bg.surface2,
    borderRadius: radius.md,
    padding: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.brand.primary,
  },
});