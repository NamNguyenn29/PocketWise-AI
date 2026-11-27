import React, { useState, useRef } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import {
  Text,
  Chip,
  TextInput,
  Surface,
  Button,
  ActivityIndicator,
  SegmentedButtons,
} from 'react-native-paper';
import {
  Sparkles,
  Send,
  Tag,
  Lightbulb,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react-native';
import { useAppSelector, useAppDispatch } from '../../../app/store';
import { setSelectedMonth, fetchMonthlyIncome } from '../../income/incomeSlice';
import { useI18n } from '../../../i18n/useI18n';
import { detectFinancialInsights } from '../../../ai/insights/patternDetector';
import { QwenChatService, ChatMessage } from '../../../ai/assistant/qwenChatService';
import { computeMonthlySummary, computeCashFlowForecast } from '../../../domain/services/financialMath.service';
import { FormattedMessageContent } from '../components/FormattedMessageContent';
import { formatVND } from '../../../shared/utils/currency';
import { colors, spacing, borderRadius } from '../../../theme/tokens';

const renderSendIcon = ({ size, color }: { size: number; color: string }) => (
  <Send size={size} color={color} />
);

const renderChevronLeftIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronLeft size={size} color={color} />
);

const renderChevronRightIcon = ({ size, color }: { size: number; color: string }) => (
  <ChevronRight size={size} color={color} />
);

const renderMessageIcon = ({ size, color }: { size: number; color: string }) => (
  <MessageSquare size={size} color={color} />
);

export const AIAssistantScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const { language } = useI18n();
  const auth = useAppSelector((state) => state.auth);
  const transactions = useAppSelector((state) => state.transactions.items);
  const { currentMonthIncome, selectedMonth } = useAppSelector((state) => state.income);
  const budgets = useAppSelector((state) => state.budgets.items);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  React.useEffect(() => {
    if (auth.uid) {
      dispatch(fetchMonthlyIncome({ uid: auth.uid, month: selectedMonth }));
    }
  }, [dispatch, auth.uid, selectedMonth]);

  const [activeTab, setActiveTab] = useState<'chat' | 'insights'>('chat');
  const [message, setMessage] = useState('');
  const [chatLog, setChatLog] = useState<ChatMessage[]>([]);
  const [isTyping, setIsTyping] = useState(false);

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

  const insights = detectFinancialInsights(
    selectedMonth,
    prevMonthString,
    currentMonthIncome,
    budgets,
    transactions
  );

  const summary = computeMonthlySummary(selectedMonth, currentMonthIncome, transactions);
  const forecast = computeCashFlowForecast(selectedMonth, summary);

  const [activeSuggestions, setActiveSuggestions] = useState<string[]>([
    'Dự báo dòng tiền cuối tháng',
    'Tháng này tôi tiêu nhiều nhất vào đâu?',
    'Tôi có bị lố ngân sách không?',
    'Gợi ý cách tiết kiệm tiền',
    'Phân tích thói quen cuối tuần & đột biến',
    'Điểm sức khỏe tài chính của tôi?',
  ]);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleAskQuestion = async (q: string) => {
    const questionText = q.trim();
    if (!questionText || isTyping) {
      return;
    }

    if (activeTab !== 'chat') {
      setActiveTab('chat');
    }

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: questionText,
      timestamp: new Date().toISOString(),
    };

    setChatLog((prev) => [...prev, userMsg]);
    setMessage('');
    setIsTyping(true);
    scrollToBottom();

    try {
      const qwenResponse = await QwenChatService.reply(questionText, chatLog, {
        selectedMonth,
        income: currentMonthIncome,
        budgets,
        transactions,
        language,
      });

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
      scrollToBottom();
    }
  };

  return (
    <View style={styles.container}>
      <Surface style={styles.topHeader} elevation={1}>
        <View style={styles.monthNavRow}>
          <Button mode="text" compact onPress={handlePrevMonth} icon={renderChevronLeftIcon}>
            {prevMonthString}
          </Button>
          <View style={styles.monthCenter}>
            <Text variant="titleSmall" style={styles.monthNavTitle}>
              Tháng {selectedMonth}
            </Text>
            <Text variant="labelSmall" style={styles.quickStatText}>
              Đã chi {formatVND(summary.totalExpense)} • An toàn {formatVND(forecast.safeToSpendPerDay)}/ngày
            </Text>
          </View>
          <Button
            mode="text"
            compact
            onPress={handleNextMonth}
            contentStyle={styles.reverseBtnContent}
            icon={renderChevronRightIcon}
          >
            {nextMonthString}
          </Button>
        </View>

        <SegmentedButtons
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as 'chat' | 'insights')}
          density="small"
          buttons={[
            {
              value: 'chat',
              label: language === 'vi' ? 'Trò chuyện Qwen' : 'Qwen Chat',
            },
            {
              value: 'insights',
              label:
                language === 'vi'
                  ? `Phát hiện AI (${insights.length})`
                  : `AI Insights (${insights.length})`,
            },
          ]}
        />
      </Surface>

      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {activeTab === 'chat' ? (
          <>
            {chatLog.length === 0 && !isTyping && (
              <Surface style={styles.welcomeBox} elevation={0}>
                <View style={styles.aiBadge}>
                  <Sparkles size={18} color={colors.primary} />
                  <Text variant="titleSmall" style={styles.aiBadgeText}>
                    Trợ lý Tài chính Qwen 2.5 AI
                  </Text>
                </View>
                <Text variant="bodySmall" style={styles.welcomeDesc}>
                  {language === 'vi'
                    ? 'Hỏi bất kỳ điều gì về dòng tiền, ngân sách, quy tắc 50/30/20 hoặc chọn nhanh câu hỏi gợi ý bên dưới.'
                    : 'Ask anything about your cash flow, budgets, 50/30/20 rule or tap a quick suggestion below.'}
                </Text>

                <View style={styles.starterChipsWrap}>
                  {activeSuggestions.map((q, index) => (
                    <Chip
                      key={index}
                      style={styles.starterChip}
                      textStyle={styles.starterChipText}
                      onPress={() => handleAskQuestion(q)}
                    >
                      {q}
                    </Chip>
                  ))}
                </View>
              </Surface>
            )}

            {chatLog.map((item, idx) => (
              <Surface
                key={item.id || idx}
                style={[
                  styles.chatBubble,
                  item.sender === 'user' ? styles.userBubble : styles.aiBubble,
                ]}
                elevation={item.sender === 'assistant' ? 1 : 0}
              >
                {item.sender === 'assistant' && (
                  <View style={styles.aiBadgeHeader}>
                    <Sparkles size={13} color={colors.primary} />
                    <Text variant="labelSmall" style={styles.aiModelBadgeText}>
                      {item.modelBadge || 'Qwen 2.5 AI'}
                    </Text>
                  </View>
                )}

                <FormattedMessageContent text={item.text} isUser={item.sender === 'user'} />

                {item.evidence ? (
                  <View style={styles.evidenceFooter}>
                    <Tag size={11} color={colors.onSurfaceVariant} />
                    <Text variant="labelSmall" style={styles.evidenceNote}>
                      {item.evidence}
                    </Text>
                  </View>
                ) : null}
              </Surface>
            ))}

            {isTyping && (
              <Surface style={[styles.chatBubble, styles.aiBubble]} elevation={1}>
                <View style={styles.thinkingRow}>
                  <ActivityIndicator size={16} color={colors.primary} />
                  <Text variant="bodySmall" style={styles.thinkingText}>
                    {language === 'vi'
                      ? 'Qwen 2.5 đang phân tích số liệu...'
                      : 'Qwen 2.5 is analyzing...'}
                  </Text>
                </View>
              </Surface>
            )}
          </>
        ) : (
          <View style={styles.insightsSection}>
            {insights.length === 0 ? (
              <Surface style={styles.emptyInsightsBox} elevation={0}>
                <Lightbulb size={36} color={colors.outline} />
                <Text variant="titleSmall" style={styles.emptyInsightsTitle}>
                  Chưa có phát hiện đặc biệt trong tháng {selectedMonth}
                </Text>
                <Text variant="bodySmall" style={styles.emptyInsightsDesc}>
                  Hãy thêm thu nhập, ngân sách hoặc quét hóa đơn để AI tự động tìm điểm bất thường và cơ hội tiết kiệm.
                </Text>
              </Surface>
            ) : (
              insights.map((ins) => {
                const isAnomaly = ins.kind === 'anomaly';
                const isTrend = ins.kind === 'trend';
                const IconComp = isAnomaly ? AlertTriangle : isTrend ? TrendingUp : Lightbulb;
                const accentColor = isAnomaly
                  ? colors.error
                  : isTrend
                  ? colors.secondary
                  : colors.primary;

                return (
                  <Surface
                    key={ins.id}
                    style={[styles.insightCard, { borderLeftColor: accentColor }]}
                    elevation={1}
                  >
                    <View style={styles.insightHeaderRow}>
                      <IconComp size={18} color={accentColor} />
                      <Text variant="titleSmall" style={styles.insightTitle}>
                        {ins.title}
                      </Text>
                    </View>
                    <Text variant="bodySmall" style={styles.insightExplanation}>
                      {ins.explanation}
                    </Text>
                    <View style={styles.insightBottomRow}>
                      <View style={styles.evidencePillsWrap}>
                        {ins.evidence.map((ev, i) => (
                          <View key={i} style={styles.evidenceBadge}>
                            <Tag size={11} color={colors.onSurfaceVariant} />
                            <Text variant="labelSmall" style={styles.evidenceText}>
                              {ev.metric}: {ev.value}
                            </Text>
                          </View>
                        ))}
                      </View>
                      <Button
                        mode="text"
                        compact
                        onPress={() => handleAskQuestion(ins.title)}
                        icon={renderMessageIcon}
                      >
                        Hỏi Qwen
                      </Button>
                    </View>
                  </Surface>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      <View style={styles.bottomBar}>
        {activeTab === 'chat' && chatLog.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalSuggestions}
          >
            {activeSuggestions.map((q, index) => (
              <Chip
                key={index}
                compact
                style={styles.compactChip}
                textStyle={styles.compactChipText}
                onPress={() => handleAskQuestion(q)}
                disabled={isTyping}
              >
                {q}
              </Chip>
            ))}
          </ScrollView>
        )}

        <View style={styles.inputContainer}>
          <TextInput
            placeholder="Hỏi Qwen về chi tiêu, ngân sách..."
            value={message}
            onChangeText={setMessage}
            mode="outlined"
            dense
            style={styles.input}
            right={
              <TextInput.Icon icon={renderSendIcon} onPress={() => handleAskQuestion(message)} />
            }
            onSubmitEditing={() => handleAskQuestion(message)}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  monthNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reverseBtnContent: {
    flexDirection: 'row-reverse',
  },
  monthCenter: {
    alignItems: 'center',
  },
  monthNavTitle: {
    fontWeight: '700',
    color: colors.onSurface,
  },
  quickStatText: {
    color: colors.onSurfaceVariant,
    fontSize: 11,
  },
  content: {
    padding: spacing.md,
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  welcomeBox: {
    backgroundColor: colors.primaryContainer,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  aiBadgeText: {
    fontWeight: '700',
    color: colors.onPrimaryContainer,
  },
  welcomeDesc: {
    color: colors.onPrimaryContainer,
    lineHeight: 19,
  },
  starterChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  starterChip: {
    backgroundColor: colors.surface,
  },
  starterChipText: {
    fontSize: 12,
  },
  chatBubble: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    maxWidth: '92%',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    maxWidth: '82%',
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.outline,
    gap: 8,
    width: '94%',
  },
  aiBadgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  evidenceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  evidenceNote: {
    color: colors.onSurfaceVariant,
    fontStyle: 'italic',
    fontSize: 11,
  },
  insightsSection: {
    gap: spacing.sm,
  },
  emptyInsightsBox: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  emptyInsightsTitle: {
    fontWeight: '700',
    color: colors.onSurface,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  emptyInsightsDesc: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    lineHeight: 19,
  },
  insightCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    borderLeftWidth: 4,
  },
  insightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  insightTitle: {
    fontWeight: '700',
    color: colors.onSurface,
    flex: 1,
  },
  insightExplanation: {
    color: colors.onSurfaceVariant,
    lineHeight: 19,
  },
  insightBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 2,
  },
  evidencePillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    flex: 1,
  },
  evidenceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceVariant,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  evidenceText: {
    color: colors.onSurfaceVariant,
    fontSize: 11,
  },
  bottomBar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  horizontalSuggestions: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    gap: 6,
  },
  compactChip: {
    backgroundColor: colors.surfaceVariant,
    height: 30,
  },
  compactChipText: {
    fontSize: 12,
  },
  inputContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
  },
});
