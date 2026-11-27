import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, Surface } from 'react-native-paper';
import { Lightbulb, AlertTriangle, Target, Sparkles } from 'lucide-react-native';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

type Props = {
  text: string;
  isUser?: boolean;
};

/**
 * Renders inline Markdown segments (**bold**, *italic*) cleanly without raw asterisks.
 */
const renderInlineFormattedText = (
  content: string,
  baseColor: string,
  highlightBoldColor?: string
): React.ReactNode[] => {
  // Split by **bold** or *italic*
  const tokens = content.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);

  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      const inner = token.slice(2, -2);
      // Highlight currency or percentages slightly stronger
      const isMoneyOrMetric = /\d/.test(inner) && (inner.includes('₫') || inner.includes('%') || inner.includes('/'));
      return (
        <Text
          key={idx}
          style={[
            styles.boldText,
            { color: isMoneyOrMetric && highlightBoldColor ? highlightBoldColor : baseColor },
          ]}
        >
          {inner}
        </Text>
      );
    }

    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      const inner = token.slice(1, -1);
      return (
        <Text key={idx} style={[styles.italicText, { color: baseColor }]}>
          {inner}
        </Text>
      );
    }

    return (
      <Text key={idx} style={{ color: baseColor }}>
        {token}
      </Text>
    );
  });
};

/**
 * Structured formatter for Qwen 2.5 AI Chat responses.
 * Transforms Markdown headers, bullet lists, numbered items, and callout tips into rich mobile UI blocks.
 */
export const FormattedMessageContent: React.FC<Props> = ({ text, isUser = false }) => {
  if (isUser) {
    return (
      <Text variant="bodyMedium" style={styles.userText}>
        {text}
      </Text>
    );
  }

  const rawLines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return (
    <View style={styles.container}>
      {rawLines.map((line, index) => {
        // 1. Callout / Action / Warning block (starts with 💡, 🎯, 🚨, 📌, ⚠️)
        const isTipCallout = /^(?:💡|🎯|📌)/.test(line);
        const isWarningCallout = /^(?:🚨|⚠️)/.test(line);

        if (isTipCallout || isWarningCallout) {
          const cleanLine = line.replace(/^(?:💡|🎯|📌|🚨|⚠️)\s*/, '');
          const CalloutIcon = isWarningCallout
            ? AlertTriangle
            : line.startsWith('🎯')
            ? Target
            : Lightbulb;
          const iconColor = isWarningCallout ? colors.warning : colors.primary;

          return (
            <Surface
              key={index}
              style={[
                styles.calloutBox,
                isWarningCallout ? styles.warningCallout : styles.tipCallout,
              ]}
              elevation={0}
            >
              <View style={styles.calloutIconWrap}>
                <CalloutIcon size={16} color={iconColor} />
              </View>
              <Text variant="bodySmall" style={styles.calloutText}>
                {renderInlineFormattedText(
                  cleanLine,
                  isWarningCallout ? colors.onSecondaryContainer : colors.onPrimaryContainer,
                  isWarningCallout ? colors.error : colors.primary
                )}
              </Text>
            </Surface>
          );
        }

        // 2. Section Heading (e.g. "🔮 **Dự báo...**:" or "📊 **Hiện trạng...**:" or "### Heading")
        const isHeading =
          /^#{1,3}\s+/.test(line) ||
          (/^(?:🔮|🔎|📅|⚡|📊|🏆|📈|⭐|📋)\s*\*\*.+\*\*:?$/.test(line)) ||
          (/^\*\*[^*]+\*\*:?$/.test(line) && line.length < 75);

        if (isHeading) {
          const cleanHeading = line
            .replace(/^#{1,3}\s+/, '')
            .replace(/^(?:🔮|🔎|📅|⚡|📊|🏆|📈|⭐|📋)\s*/, '');

          return (
            <View key={index} style={[styles.headingRow, index > 0 && styles.headingMarginTop]}>
              <Sparkles size={14} color={colors.primary} />
              <Text variant="titleSmall" style={styles.headingText}>
                {renderInlineFormattedText(cleanHeading, colors.primary, colors.primary)}
              </Text>
            </View>
          );
        }

        // 3. Bullet or Numbered List Item (e.g. "• **Tốc độ**: 150.000 ₫", "- Item", "1. **Ăn uống**: ...")
        const bulletMatch = line.match(/^(?:[•\-*]|\d+\.)\s+(.+)$/);
        if (bulletMatch) {
          const prefixMatch = line.match(/^(\d+\.)\s+/);
          const itemBody = bulletMatch[1];

          // Check if it has a "Label: Value" structure for clean 2-part alignment
          const colonIdx = itemBody.indexOf(':');
          if (colonIdx > 0 && colonIdx < 48) {
            const labelPart = itemBody.slice(0, colonIdx).trim();
            const valuePart = itemBody.slice(colonIdx + 1).trim();

            return (
              <View key={index} style={styles.bulletCardRow}>
                <View style={styles.bulletDotWrap}>
                  {prefixMatch ? (
                    <Text variant="labelSmall" style={styles.numberBadge}>
                      {prefixMatch[1]}
                    </Text>
                  ) : (
                    <View style={styles.bulletDot} />
                  )}
                </View>
                <View style={styles.bulletContentCol}>
                  <Text variant="bodySmall" style={styles.bulletLineText}>
                    {renderInlineFormattedText(labelPart, colors.onSurfaceVariant, colors.onSurface)}
                    <Text style={styles.colonSeparator}>: </Text>
                    {renderInlineFormattedText(valuePart, colors.onSurface, colors.primary)}
                  </Text>
                </View>
              </View>
            );
          }

          return (
            <View key={index} style={styles.bulletCardRow}>
              <View style={styles.bulletDotWrap}>
                {prefixMatch ? (
                  <Text variant="labelSmall" style={styles.numberBadge}>
                    {prefixMatch[1]}
                  </Text>
                ) : (
                  <View style={styles.bulletDot} />
                )}
              </View>
              <View style={styles.bulletContentCol}>
                <Text variant="bodySmall" style={styles.bulletLineText}>
                  {renderInlineFormattedText(itemBody, colors.onSurface, colors.primary)}
                </Text>
              </View>
            </View>
          );
        }

        // 4. Standard Paragraph
        return (
          <Text key={index} variant="bodyMedium" style={styles.paragraphText}>
            {renderInlineFormattedText(line, colors.onSurface, colors.primary)}
          </Text>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  userText: {
    color: colors.onPrimary,
    lineHeight: 20,
  },
  paragraphText: {
    color: colors.onSurface,
    lineHeight: 21,
  },
  boldText: {
    fontWeight: '700',
  },
  italicText: {
    fontStyle: 'italic',
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingBottom: 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  headingMarginTop: {
    marginTop: 4,
  },
  headingText: {
    fontWeight: '700',
    color: colors.primary,
    flex: 1,
  },
  bulletCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: borderRadius.sm,
    gap: 8,
  },
  bulletDotWrap: {
    minWidth: 16,
    paddingTop: 2,
    alignItems: 'center',
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 5,
  },
  numberBadge: {
    fontWeight: '700',
    color: colors.primary,
    fontSize: 12,
  },
  bulletContentCol: {
    flex: 1,
  },
  bulletLineText: {
    color: colors.onSurface,
    lineHeight: 19,
  },
  colonSeparator: {
    color: colors.onSurfaceVariant,
  },
  calloutBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    gap: 8,
    marginTop: 2,
    borderLeftWidth: 3,
  },
  tipCallout: {
    backgroundColor: colors.primaryContainer,
    borderLeftColor: colors.primary,
  },
  warningCallout: {
    backgroundColor: colors.secondaryContainer,
    borderLeftColor: colors.warning,
  },
  calloutIconWrap: {
    paddingTop: 2,
  },
  calloutText: {
    flex: 1,
    lineHeight: 19,
  },
});
