import React, { useState } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Card, Text, Chip, TextInput, Surface, Button, ActivityIndicator } from 'react-native-paper';
import { Sparkles, Send, Tag, Lightbulb, ChevronLeft, ChevronRight, Bot } from 'lucide-react-native';
import { useAppSelector, useAppDispatch } from '../../../app/store';
import { setSelectedMonth, fetchMonthlyIncome } from '../../income/incomeSlice';
import { useI18n } from '../../../i18n/useI18n';
import { detectFinancialInsights } from '../../../ai/insights/patternDetector';
import { QwenChatService, ChatMessage } from '../../../ai/assistant/qwenChatService';
import { computeMonthlySummary } from '../../../domain/services/financialMath.service';
import { DEFAULT_CATEGORIES } from '../../../domain/constants/categories';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderSendIcon = ({ size, color }: { size: number; color: string }) => (
  <Send size={size} color={color} />
);

export const AIAssistantScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { t, language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);
  const budgets = useAppSelector((state) => state.budgets.items);

  // Fetch monthly income whenever selectedMonth or user changes
  React.useEffect(() => {
    if (auth.uid) {
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const [message, setMessage] = useState('');
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);

  // Compute previous and next months
  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const prevMonthNum = month === 1 ? 12 : month - 1;
  const prevYearNum = month === 1 ? year - 1 : year;
  const prevMonthString = `${prevYearNum}-${String(prevMonthNum).padStart(2, '0')}`;

  const nextMonthNum = month === 12 ? 1 : month + 1;
  const nextYearNum = month === 12 ? year + 1 : year;
  const nextMonthString = `${nextYearNum}-${String(nextMonthNum).padStart(2, '0')}`;

  const handlePrevMonth = () => dispatch(setSelectedMonth(prevMonthString));
  const handleNextMonth = () => dispatch(setSelectedMonth(nextMonthString));

  // Available months with data
  const availableMonths = Array.from(
    new Set(
      transactions
        .filter((t) => !t.deletedAt)
        .map((t) => t.transactionDate.substring(0, 7))
    )
  ).sort().reverse();

  const insights = detectFinancialInsights(
    selectedMonth,
    prevMonthString,
    currentMonthIncome,
    budgets,
    transactions
  );

  const summary = computeMonthlySummary(selectedMonth, currentMonthIncome, transactions);

  const [activeSuggestions, setActiveSuggestions] = useState<string[]>([
    'Tháng này tôi tiêu nhiều nhất vào đâu?',
    'Tôi có bị lố ngân sách không?',
    'Gợi ý cách tiết kiệm tiền',
    'Điểm sức khỏe tài chính của tôi?',
    'Bình quân mỗi ngày tiêu bao nhiêu?',
    'So sánh với tháng trước',
  ]);

  const handleAskQuestion = async (q: string) => {
    const questionText = q.trim();
    if (!questionText || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: questionText,
      timestamp: new Date().toISOString(),
    };

    setChatLog((prev) => [...prev, userMsg]);
    setMessage('');
    setIsTyping(true);

    try {
      const qwenResponse = await QwenChatService.reply(
        questionText,
        chatLog,
        {
          selectedMonth,
          income: currentMonthIncome,
          budgets,
          transactions,
          language,
        }
      );

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        sender: 'assistant',
        text: qwenResponse.replyText,
        evidence: qwenResponse.evidenceText,
        modelBadge: qwenResponse.modelBadge,
        timestamp: new Date().toISOString(),
      };

      setChatLog((prev) => [...prev, aiMsg]);

      if (qwenResponse.suggestions && qwenResponse.suggestions.length > 0) {
        setActiveSuggestions(qwenResponse.suggestions);
      }
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        {/* Month Navigator */}
        <Surface style={styles.monthNav} elevation={1}>
          <Button mode="text" compact onPress={handlePrevMonth} icon={({ size, color }) => <ChevronLeft size={size} color={color} />}>
            {prevMonthString}
          </Button>
          <Text variant="titleMedium" style={styles.monthNavTitle}>
            Tháng {selectedMonth}
          </Text>
          <Button mode="text" compact onPress={handleNextMonth} contentStyle={{ flexDirection: 'row-reverse' }} icon={({ size, color }) => <ChevronRight size={size} color={color} />}>
            {nextMonthString}
          </Button>
        </Surface>

        {/* Available Months Quick Selector */}
        {availableMonths.length > 0 && (
          <View style={styles.monthsPillRow}>
            <Text variant="bodySmall" style={styles.monthsPillLabel}>
              {language === 'vi' ? 'Tháng có dữ liệu chi tiêu:' : 'Months with data:'}
            </Text>
            <View style={styles.monthsPillList}>
              {availableMonths.map((m) => (
                <Chip
                  key={m}
                  selected={m === selectedMonth}
                  onPress={() => dispatch(setSelectedMonth(m))}
                  style={[styles.monthChip, m === selectedMonth ? styles.monthChipActive : undefined]}
                >
                  {m}
                </Chip>
              ))}
            </View>
          </View>
        )}

        {/* Intro Banner */}
        <Card style={styles.introCard} mode="contained">
          <Card.Content>
            <View style={styles.aiBadge}>
              <Sparkles size={20} color={colors.primary} />
              <Text variant="titleSmall" style={styles.aiBadgeText}>
                Trợ lý Tài chính Qwen 2.5 AI
              </Text>
            </View>
            <Text variant="bodyMedium" style={styles.introDesc}>
              {language === 'vi'
                ? 'Mô hình ngôn ngữ thông minh Qwen kết hợp số liệu tài chính thực tế trên thiết bị của bạn.'
                : 'Intelligent Qwen language model grounded in verified on-device financial data.'}
            </Text>
          </Card.Content>
        </Card>

        {/* Dynamic Verified Insights */}
        {insights.length > 0 ? (
          <View style={styles.insightsSection}>
            <Text variant="labelLarge" style={styles.sectionTitle}>
              Phát hiện quan trọng ({insights.length})
            </Text>
            {insights.map((ins) => (
              <Surface key={ins.id} style={styles.insightCard} elevation={1}>
                <View style={styles.insightHeaderRow}>
                  <Lightbulb size={18} color={colors.primary} />
                  <Text variant="titleSmall" style={styles.insightTitle}>
                    {ins.title}
                  </Text>
                </View>
                <Text variant="bodyMedium" style={styles.insightExplanation}>
                  {ins.explanation}
                </Text>
                {ins.evidence.map((ev, i) => (
                  <View key={i} style={styles.evidenceBadge}>
                    <Tag size={12} color={colors.onSurfaceVariant} />
                    <Text variant="labelSmall" style={styles.evidenceText}>
                      {ev.metric}: {ev.value} ({ev.period})
                    </Text>
                  </View>
                ))}
              </Surface>
            ))}
          </View>
        ) : null}

        {/* Suggested Questions */}
        <Text variant="labelLarge" style={styles.suggestionTitle}>
          {language === 'vi' ? 'Gợi ý câu hỏi thông minh' : 'Smart Suggestions'}
        </Text>
        <View style={styles.chipGroup}>
          {activeSuggestions.map((q, index) => (
            <Chip key={index} style={styles.chip} onPress={() => handleAskQuestion(q)} disabled={isTyping}>
              {q}
            </Chip>
          ))}
        </View>

        {/* Chat History */}
        {chatLog.length > 0 || isTyping ? (
          <View style={styles.chatSection}>
            {chatLog.map((item, idx) => (
              <Surface
                key={item.id || idx}
                style={[
                  styles.chatBubble,
                  item.sender === 'user' ? styles.userBubble : styles.aiBubble,
                ]}
                elevation={0}
              >
                {item.sender === 'assistant' && (
                  <View style={styles.aiBadgeHeader}>
                    <Sparkles size={13} color={colors.primary} />
                    <Text variant="labelSmall" style={styles.aiModelBadgeText}>
                      {item.modelBadge || 'Qwen 2.5 AI'}
                    </Text>
                  </View>
                )}
                <Text
                  variant="bodyMedium"
                  style={item.sender === 'user' ? styles.userText : styles.aiText}
                >
                  {item.text}
                </Text>
                {item.evidence ? (
                  <Text variant="labelSmall" style={styles.evidenceNote}>
                    • {item.evidence}
                  </Text>
                ) : null}
              </Surface>
            ))}

            {/* Thinking / Typing indicator */}
            {isTyping && (
              <Surface style={[styles.chatBubble, styles.aiBubble]} elevation={0}>
                <View style={styles.thinkingRow}>
                  <ActivityIndicator size={16} color={colors.primary} />
                  <Text variant="bodySmall" style={styles.thinkingText}>
                    {language === 'vi' ? 'Qwen 2.5 đang suy nghĩ...' : 'Qwen 2.5 is thinking...'}
                  </Text>
                </View>
              </Surface>
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Input */}
      <View style={styles.inputContainer}>
        <TextInput
          placeholder="Hỏi trợ lý về chi tiêu của bạn..."
          value={message}
          onChangeText={setMessage}
          mode="outlined"
          style={styles.input}
          right={<TextInput.Icon icon={renderSendIcon} onPress={() => handleAskQuestion(message)} />}
          onSubmitEditing={() => handleAskQuestion(message)}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: 40,
  },
  introCard: {
    backgroundColor: colors.primaryContainer,
    borderRadius: borderRadius.lg,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  aiBadgeText: {
    fontWeight: '700',
    color: colors.onPrimaryContainer,
  },
  introDesc: {
    color: colors.onPrimaryContainer,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  insightsSection: {
    gap: spacing.sm,
  },
  insightCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  insightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  insightTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  insightExplanation: {
    color: colors.onSurface,
  },
  evidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  evidenceText: {
    color: colors.onSurfaceVariant,
  },
  suggestionTitle: {
    color: colors.onSurfaceVariant,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  monthNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.xs,
    borderRadius: borderRadius.md,
  },
  monthNavTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  monthsPillRow: {
    gap: spacing.xs,
  },
  monthsPillLabel: {
    color: colors.onSurfaceVariant,
  },
  monthsPillList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  monthChip: {
    backgroundColor: colors.surfaceVariant,
  },
  monthChipActive: {
    backgroundColor: colors.primaryContainer,
  },
  chip: {
    backgroundColor: colors.surface,
  },
  chatSection: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  chatBubble: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    maxWidth: '85%',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
  },
  userText: {
    color: colors.onPrimary,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    gap: 6,
  },
  aiBadgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  aiModelBadgeText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 11,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  thinkingText: {
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
  },
  aiText: {
    color: colors.onSurface,
  },
  evidenceNote: {
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
  },
  inputContainer: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  input: {
    backgroundColor: colors.surface,
  },
});
