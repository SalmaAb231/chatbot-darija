import React from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Conversation {
  id: number;
  title: string;
  user_id?: string;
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
  onNewConversation
}) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return 'اليوم';
    if (diffDays === 2) return 'أمس';
    if (diffDays <= 7) return` منذ ${diffDays} أيام`;
    return date.toLocaleDateString('ar-MA');
  };

  const handleDeleteConversation = (conversationId: number, title: string) => {
    Alert.alert(
      'حذف المحادثة',
     ` هل تريد حذف المحادثة "${title}"؟`,
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: () => onDeleteConversation(conversationId)
        }
      ]
    );
  };

  const renderConversationItem = ({ item }: { item: Conversation }) => {
    const isActive = item.id === currentConversationId;
    
    return (
      <TouchableOpacity
        style={[styles.conversationItem, isActive && styles.activeConversation]}
        onPress={() => onSelectConversation(item.id)}
        onLongPress={() => handleDeleteConversation(item.id, item.title)}
      >
        <View style={styles.conversationIcon}>
          <Ionicons 
            name="chatbubble-outline" 
            size={16} 
            color={isActive ? '#66c68a' : '#999'} 
          />
        </View>
        
        <View style={styles.conversationDetails}>
          <Text 
            style={[styles.conversationTitle, isActive && styles.activeTitle]}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          
          <View style={styles.conversationMeta}>
            <Text style={[styles.messageCount, isActive && styles.activeMeta]}>
              {item.message_count} رسالة
            </Text>
            <Text style={[styles.conversationDate, isActive && styles.activeMeta]}>
              {formatDate(item.updated_at)}
            </Text>
          </View>
        </View>
        
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteConversation(item.id, item.title)}
        >
          <Ionicons name="trash-outline" size={16} color="#ff6b6b" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color="#66c68a" />
        <Text style={styles.loadingText}>جاري التحميل...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>المحادثات</Text>
        <TouchableOpacity onPress={onNewConversation} style={styles.newChatButton}>
          <Ionicons name="add-outline" size={20} color="#66c68a" />
        </TouchableOpacity>
      </View>
      
      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderConversationItem}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={48} color="#ddd" />
            <Text style={styles.emptyText}>لا توجد محادثات</Text>
            <TouchableOpacity onPress={onNewConversation} style={styles.startChatButton}>
              <Text style={styles.startChatText}>ابدأ محادثة جديدة</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    backgroundColor: 'white'
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212529'
  },
  newChatButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#f8f9fa'
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginHorizontal: 8,
    marginVertical: 2,
    borderRadius: 8,
    backgroundColor: 'white'
  },
  activeConversation: {
    backgroundColor: '#e8f5e8',
    borderLeftWidth: 3,
    borderLeftColor: '#66c68a'
  },
  conversationIcon: {
    marginRight: 12,
    padding: 8,
    borderRadius: 16,
    backgroundColor: '#f8f9fa'
  },
  conversationDetails: {
    flex: 1,
    marginRight: 8
  },
  conversationTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#495057',
    marginBottom: 4
  },
  activeTitle: {
    color: '#66c68a',
    fontWeight: '600'
  },
  conversationMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  messageCount: {
    fontSize: 12,
    color: '#6c757d'
  },
  conversationDate: {
    fontSize: 11,
    color: '#adb5bd'
  },
  activeMeta: {
    color: '#66c68a'
  },
  deleteButton: {
    padding: 4
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center'
  },
  loadingText: {
    marginTop: 8,
    color: '#6c757d',
    fontSize: 14
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 60
  },
  emptyText: {
    fontSize: 16,
    color: '#adb5bd',
    marginTop: 12,
    marginBottom: 20
  },
  startChatButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#66c68a',
    borderRadius: 20
  },
  startChatText: {
    color: 'white',
    fontWeight: '500'
  }
});