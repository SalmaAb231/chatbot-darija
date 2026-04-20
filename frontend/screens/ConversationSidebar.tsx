import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { colors, radius, shadows, spacing } from '../theme';

interface Conversation {
  id: number;
  title: string;
  user_id?: number;
  created_at: string;
  updated_at: string;
  message_count: number;
}

interface ConversationSidebarProps {
  conversations: Conversation[];
  loading: boolean;
  currentConversationId: number | null;
  onSelectConversation: (id: number) => void;
  onDeleteConversation: (id: number) => void;
  onNewConversation: () => void;
}

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
  conversations,
  loading,
  currentConversationId,
  onSelectConversation,
  onDeleteConversation,
  onNewConversation,
}) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      return 'اليوم';
    }
    if (diffDays === 2) {
      return 'أمس';
    }
    if (diffDays <= 7) {
      return `منذ ${diffDays} أيام`;
    }

    return date.toLocaleDateString('ar-MA');
  };

  const renderConversationItem = ({ item }: { item: Conversation }) => {
    const isActive = item.id === currentConversationId;

    return (
      <Pressable
        style={({ pressed }) => [
          styles.conversationItem,
          isActive ? styles.activeConversation : undefined,
          pressed ? styles.pressedCard : undefined,
        ]}
        onPress={() => onSelectConversation(item.id)}
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={17}
            color={isActive ? colors.primary : colors.textMuted}
          />
        </View>

        <View style={styles.conversationDetails}>
          <Text numberOfLines={1} style={styles.conversationTitle}>
            {item.title}
          </Text>

          <View style={styles.conversationMeta}>
            <Text style={styles.metaText}>{item.message_count} رسالة</Text>
            <Text style={styles.metaText}>{formatDate(item.updated_at)}</Text>
          </View>
        </View>

        <Pressable onPress={() => onDeleteConversation(item.id)} style={styles.deleteButton}>
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
        </Pressable>
      </Pressable>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={styles.loadingText}>جار التحميل...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>المحادثات</Text>
        <View style={styles.headerAction}>
          <PrimaryButton title="جديد" icon="add-outline" onPress={onNewConversation} />
        </View>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderConversationItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="chatbubbles-outline" size={34} color={colors.textSoft} />
            </View>
            <Text style={styles.emptyText}>لا توجد محادثات محفوظة حاليا</Text>
            <View style={styles.emptyButton}>
              <PrimaryButton title="ابدأ محادثة" onPress={onNewConversation} />
            </View>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: spacing.sm,
    textAlign: 'right',
  },
  headerAction: {
    width: 140,
    alignSelf: 'flex-end',
  },
  listContent: {
    padding: spacing.md,
  },
  conversationItem: {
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
  activeConversation: {
    backgroundColor: '#F9EBDD',
    borderColor: '#D9B38E',
  },
  pressedCard: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  conversationDetails: {
    flex: 1,
    marginRight: spacing.sm,
  },
  conversationTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    marginBottom: 4,
  },
  conversationMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  deleteButton: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: spacing.xxl,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: 15,
    marginBottom: spacing.lg,
  },
  emptyButton: {
    width: 180,
  },
});
