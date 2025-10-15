import { Audio } from 'expo-av';
import * as React from 'react';
import { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, FlatList, StyleSheet,
  TouchableOpacity, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Keyboard, TouchableWithoutFeedback,
  Modal, SafeAreaView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

const API_BASE_URL = 'http://100.89.161.246:8000';
const API_TEXT_URL = `${API_BASE_URL}/chat/`;
const API_VOICE_URL = `${API_BASE_URL}/voice_chat/`;
const API_CONVERSATIONS_URL = `${API_BASE_URL}/conversations/`;

interface Message {
  id: string;
  text?: string;
  fromUser: boolean;
  audioUri?: string;
}

interface Conversation {
  id: number;
  title: string;
  user_id?: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

interface ApiMessage {
  id: number;
  content: string;
  is_user: boolean;
  audio_file_path?: string;
  timestamp: string;
}

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

interface Props {
  userData: UserData | null;
  onLogout: () => void;
}

export default function ChatScreen({ userData, onLogout }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const [showConversationList, setShowConversationList] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Charger les conversations au démarrage
  useEffect(() => {
    loadConversations();
    startNewConversation();
  }, []);

  const scrollToEnd = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleLogout = () => {
    Alert.alert(
      'تأكيد تسجيل الخروج',
      'هل أنت متأكد من تسجيل الخروج؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        { 
          text: 'تسجيل الخروج', 
          style: 'destructive',
          onPress: () => {
            setShowUserMenu(false);
            onLogout();
          }
        }
      ]
    );
  };

  // Fonctions de gestion des conversations (inchangées)
  const loadConversations = async () => {
    try {
      setLoadingConversations(true);
      const response = await fetch(API_CONVERSATIONS_URL, {
        headers: {
          'Authorization': userData?.access_token ? `Bearer ${userData.access_token}` : '',
        }
      });
      if (response.ok) {
        const data = await response.json();
        setConversations(data);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadConversationMessages = async (conversationId: number) => {
    try {
      setLoading(true);
      const response = await fetch(`${API_CONVERSATIONS_URL}${conversationId}/messages/`, {
        headers: {
          'Authorization': userData?.access_token ? `Bearer ${userData.access_token}` : '',
        }
      });
      if (response.ok) {
        const apiMessages: ApiMessage[] = await response.json();
        
        const convertedMessages: Message[] = apiMessages.map(msg => ({
          id: msg.id.toString(),
          text: msg.content,
          fromUser: msg.is_user,
          audioUri: msg.audio_file_path ? `${API_BASE_URL}${msg.audio_file_path}` : undefined
        }));
        
        setMessages(convertedMessages);
        setCurrentConversationId(conversationId);
        setShowConversationList(false);
      }
    } catch (error) {
      console.error('Error loading conversation messages:', error);
      Alert.alert('خطأ', 'فشل في تحميل المحادثة');
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const startNewConversation = () => {
    const welcomeMessage = userData 
      ? `أهلاً وسهلاً ${userData.first_name}! انا المساعد ديالك الذكي باللهجة المغربية ، كيفاش نقدر نعاونك اليوم ؟`
      : 'أهلاً وسهلاً! انا المساعد ديالك الذكي باللهجة المغربية ، كيفاش نقدر نعاونك اليوم ؟';

    setMessages([
      {
        id: '1',
        text: welcomeMessage,
        fromUser: false,
      },
    ]);
    setCurrentConversationId(null);
    setShowConversationList(false);
  };

  const deleteConversation = async (conversationId: number) => {
    Alert.alert(
      'تأكيد الحذف',
      'هل أنت متأكد من حذف هذه المحادثة؟',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${API_CONVERSATIONS_URL}${conversationId}/`, {
                method: 'DELETE',
                headers: {
                  'Authorization': userData?.access_token ? `Bearer ${userData.access_token}` : '',
                }
              });
              
              if (response.ok) {
                await loadConversations();
                if (currentConversationId === conversationId) {
                  startNewConversation();
                }
              } else {
                Alert.alert('خطأ', 'فشل في حذف المحادثة');
              }
            } catch (error) {
              console.error('Error deleting conversation:', error);
              Alert.alert('خطأ', 'حدث خطأ أثناء حذف المحادثة');
            }
          }
        }
      ]
    );
  };

  const sendMessage = async () => {
    if (!input.trim()) return;

    const newMessage: Message = { id: Date.now().toString(), text: input, fromUser: true };
    setMessages(prev => [...prev, newMessage]);
    const currentInput = input;
    setInput('');
    scrollToEnd();

    try {
      setLoading(true);
      const res = await fetch(API_TEXT_URL, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
        body: JSON.stringify({ 
          message: currentInput,
          conversation_id: currentConversationId,
          user_id: userData?.id?.toString()
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      console.log('Response data:', data);

      // Mettre à jour l'ID de conversation si c'est une nouvelle conversation
      if (data.conversation_id && !currentConversationId) {
        setCurrentConversationId(data.conversation_id);
        loadConversations(); // Recharger la liste des conversations
      }

      const audioUrl = data.audio_url ? `${API_BASE_URL}${data.audio_url}` : undefined;

      const botMessage: Message = {
        id: Date.now().toString() + '_bot',
        text: data.response || 'عذراً، لم أفهم ذلك.',
        fromUser: false,
        audioUri: audioUrl,
      };
      setMessages(prev => [...prev, botMessage]);

      if (audioUrl) {
        setTimeout(() => playAudio(audioUrl), 500);
      }

    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage: Message = {
        id: Date.now().toString() + '_error',
        text: 'عذراً، حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.',
        fromUser: false,
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const startRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('خطأ', 'يتطلب الإذن للوصول إلى الميكروفون');
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(recording);
      setIsRecording(true);
    } catch (err) {
      Alert.alert('خطأ', 'فشل في بدء التسجيل');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    try {
      setIsRecording(false);
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (!uri) {
        Alert.alert('خطأ', 'لم يتم العثور على ملف صوتي');
        return;
      }
      setRecording(null);
      setTimeout(() => sendAudio(uri), 500);
    } catch (err) {
      setRecording(null);
      Alert.alert('خطأ', 'فشل في إيقاف التسجيل');
    }
  };

  const sendAudio = async (uri: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      audioUri: uri,
      fromUser: true
    };
    setMessages(prev => [...prev, userMessage]);
    scrollToEnd();

    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('audio_file', {
        uri,
        name: 'audio.m4a',
        type: 'audio/m4a',
      } as any);

      // Ajouter l'ID de conversation si elle existe
      if (currentConversationId) {
        formData.append('conversation_id', currentConversationId.toString());
      }

      // Ajouter l'ID utilisateur
      if (userData?.id) {
        formData.append('user_id', userData.id.toString());
      }

      const res = await fetch(API_VOICE_URL, {
        method: 'POST',
        headers: {
          'Authorization': userData?.access_token ? `Bearer ${userData.access_token}` : '',
        },
        body: formData,
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`API Error ${res.status}: ${errorText}`);
      }

      const data = await res.json();
      console.log('Voice response data:', data);

      // Mettre à jour l'ID de conversation si c'est une nouvelle conversation
      if (data.conversation_id && !currentConversationId) {
        setCurrentConversationId(data.conversation_id);
        loadConversations();
      }

      // Afficher la transcription si disponible
      if (data.user_text) {
        const transcriptMessage: Message = {
          id: Date.now().toString() + '_transcript',
          text: `📝 ${data.user_text}`,
          fromUser: true,
        };
        setMessages(prev => [...prev, transcriptMessage]);
      }

      const audioUrl = data.audio_file ? `${API_BASE_URL}${data.audio_file}` : undefined;

      const botMessage: Message = {
        id: Date.now().toString() + '_bot',
        text: data.bot_response || data.response || 'عذراً، لم أفهم ذلك.',
        fromUser: false,
        audioUri: audioUrl,
      };
      setMessages(prev => [...prev, botMessage]);

      if (audioUrl) {
        setTimeout(() => playAudio(audioUrl), 500);
      }

    } catch (err) {
      console.error('Error processing audio:', err);
      const errorMsg: Message = {
        id: Date.now().toString() + '_bot_error',
        text: 'عذراً، حدث خطأ في معالجة الصوت. يرجى المحاولة مرة أخرى.',
        fromUser: false,
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
      scrollToEnd();
    }
  };

  const playAudio = async (uri: string) => {
    try {
      console.log('Playing audio from:', uri);
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true }
      );
      
      const status = await sound.getStatusAsync();
      if (status.isLoaded) {
        await sound.playAsync();
        sound.setOnPlaybackStatusUpdate(status => {
          if (status.isLoaded && status.didJustFinish) {
            sound.unloadAsync();
          }
        });
      }
    } catch (error) {
      console.error('Error playing audio:', error);
      Alert.alert('خطأ', 'فشل في تشغيل الصوت');
    }
  };

  const renderMessage = ({ item }: { item: Message }) => (
    <View style={[styles.messageBubble, item.fromUser ? styles.userMessage : styles.botMessage]}>
      {item.text && <Text style={styles.messageText}>{item.text}</Text>}
      {item.audioUri && (
        <TouchableOpacity onPress={() => playAudio(item.audioUri!)} style={styles.audioButton}>
          <Ionicons name="play-circle" size={32} color="#4caf50" />
          <Text style={styles.audioButtonText}>تشغيل الصوت</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderConversationItem = ({ item }: { item: Conversation }) => (
    <TouchableOpacity 
      style={styles.conversationItem}
      onPress={() => loadConversationMessages(item.id)}
    >
      <View style={styles.conversationInfo}>
        <Text style={styles.conversationTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.conversationMeta}>
          {item.message_count} رسالة • {new Date(item.updated_at).toLocaleDateString('ar-MA')}
        </Text>
      </View>
      <TouchableOpacity 
        onPress={() => deleteConversation(item.id)}
        style={styles.deleteButton}
      >
        <Ionicons name="trash-outline" size={20} color="#ff4444" />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  const UserMenu = () => (
    <Modal
      visible={showUserMenu}
      animationType="fade"
      transparent={true}
      onRequestClose={() => setShowUserMenu(false)}
    >
      <TouchableWithoutFeedback onPress={() => setShowUserMenu(false)}>
        <View style={styles.userMenuOverlay}>
          <TouchableWithoutFeedback onPress={() => {}}>
            <View style={styles.userMenuContainer}>
              <View style={styles.userMenuHeader}>
                <View style={styles.userAvatar}>
                  <Text style={styles.userAvatarText}>
                    {userData?.first_name?.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userFullName}>
                    {userData?.first_name} {userData?.last_name}
                  </Text>
                  <Text style={styles.userEmail}>{userData?.email}</Text>
                </View>
              </View>
              
              <TouchableOpacity style={styles.userMenuItem} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={22} color="#ff4444" />
                <Text style={[styles.userMenuText, { color: '#ff4444' }]}>
                  تسجيل الخروج
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  const ConversationModal = () => (
    <Modal
      visible={showConversationList}
      animationType="slide"
      presentationStyle="pageSheet"
    >
      <SafeAreaView style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>المحادثات السابقة</Text>
          <TouchableOpacity 
            onPress={() => setShowConversationList(false)}
            style={styles.closeButton}
          >
            <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
        </View>
        
        <View style={styles.modalActions}>
          <TouchableOpacity 
            onPress={startNewConversation}
            style={styles.newChatButton}
          >
            <Ionicons name="add-circle-outline" size={20} color="white" />
            <Text style={styles.newChatButtonText}>محادثة جديدة</Text>
          </TouchableOpacity>
        </View>

        {loadingConversations ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#4caf50" />
            <Text style={styles.loadingText}>جاري تحميل المحادثات...</Text>
          </View>
        ) : (
          <FlatList
            data={conversations}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderConversationItem}
            contentContainerStyle={styles.conversationsList}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="chatbubbles-outline" size={64} color="#ccc" />
                <Text style={styles.emptyText}>لا توجد محادثات سابقة</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </Modal>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View style={styles.container}>
          <LinearGradient colors={['#61c28c', '#f4cb68']} style={styles.header}>
            <TouchableOpacity 
              onPress={() => setShowConversationList(true)}
              style={styles.menuButton}
            >
              <Ionicons name="menu-outline" size={24} color="white" />
            </TouchableOpacity>
            
            <View style={styles.headerInfo}>
              <Ionicons name="chatbubble-ellipses-outline" size={24} color="white" />
              <View style={{ marginLeft: 10 }}>
                <Text style={styles.title}>مساعد بالدارجة</Text>
                <Text style={styles.subtitle}>متصل الآن</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity 
                onPress={startNewConversation}
                style={styles.newChatHeaderButton}
              >
                <Ionicons name="add-outline" size={24} color="white" />
              </TouchableOpacity>
              
              <TouchableOpacity 
                onPress={() => setShowUserMenu(true)}
                style={styles.userButton}
              >
                <View style={styles.userAvatarSmall}>
                  <Text style={styles.userAvatarSmallText}>
                    {userData?.first_name?.charAt(0).toUpperCase() || 'U'}
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* Affichage du nom utilisateur sous le header */}
          {userData && (
            <View style={styles.userWelcome}>
              <Text style={styles.welcomeText}>
                مرحباً {userData.first_name} {userData.last_name}
              </Text>
            </View>
          )}

          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageContainer}
            onContentSizeChange={scrollToEnd}
            showsVerticalScrollIndicator={false}
          />

          {loading && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#4caf50" />
              <Text style={styles.loadingText}>جاري المعالجة...</Text>
            </View>
          )}

          <View style={styles.inputContainer}>
            <TouchableOpacity
              onPressIn={startRecording}
              onPressOut={stopRecording}
              style={[styles.iconButton, isRecording && styles.recordingButton]}
              disabled={loading}
            >
              <Ionicons name={isRecording ? 'stop' : 'mic'} size={24} color="#fff" />
            </TouchableOpacity>

            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="اكتب رسالتك هنا... أو استخدم الميكروفون"
              style={styles.input}
              multiline
              editable={!loading}
            />

            <TouchableOpacity
              onPress={sendMessage}
              style={styles.iconButton}
              disabled={!input.trim() || loading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="send" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <ConversationModal />
          <UserMenu />
        </View>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fcfcf9' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    padding: 15, 
    borderBottomLeftRadius: 20, 
    borderBottomRightRadius: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 15
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginHorizontal: 15
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuButton: {
    padding: 5
  },
  newChatHeaderButton: {
    padding: 5,
    marginRight: 10
  },
  userButton: {
    padding: 2
  },
  userAvatarSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  userAvatarSmallText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold'
  },
  title: { fontSize: 20, color: 'white', fontWeight: 'bold' },
  subtitle: { color: 'white', fontSize: 14, opacity: 0.9 },
  
  // Zone d'accueil utilisateur
  userWelcome: {
    backgroundColor: 'rgba(102, 198, 138, 0.1)',
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0'
  },
  welcomeText: {
    fontSize: 16,
    color: '#66c68a',
    fontWeight: '500',
    textAlign: 'center'
  },
  
  messageContainer: { padding: 10, paddingBottom: 20 },
  messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 15, marginBottom: 10 },
  botMessage: { backgroundColor: '#dbeeff', alignSelf: 'flex-start' },
  userMessage: { backgroundColor: '#d1ffc9', alignSelf: 'flex-end' },
  messageText: { fontSize: 16, lineHeight: 22 },
  inputContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#fafafa', 
    padding: 10, 
    borderTopWidth: 1, 
    borderTopColor: '#ddd' 
  },
  input: { 
    flex: 1, 
    backgroundColor: '#fff', 
    paddingHorizontal: 12, 
    paddingVertical: 8, 
    borderRadius: 25, 
    marginHorizontal: 10, 
    borderColor: '#ccc', 
    borderWidth: 1, 
    maxHeight: 100 
  },
  iconButton: { backgroundColor: '#66c68a', borderRadius: 25, padding: 10 },
  recordingButton: { backgroundColor: '#ff4444' },
  audioButton: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginTop: 5, 
    padding: 5, 
    borderRadius: 10, 
    backgroundColor: 'rgba(76, 175, 80, 0.1)' 
  },
  audioButtonText: { marginLeft: 5, color: '#4caf50', fontWeight: 'bold' },
  loadingContainer: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    padding: 10, 
    backgroundColor: 'rgba(102, 198, 138, 0.1)', 
    marginHorizontal: 20, 
    borderRadius: 10, 
    marginBottom: 10 
  },
  loadingText: { marginLeft: 10, color: '#4caf50', fontWeight: 'bold' },

  // Styles pour le menu utilisateur
  userMenuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: Platform.OS === 'ios' ? 90 : 60,
    paddingRight: 15
  },
  userMenuContainer: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 0,
    minWidth: 250,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 8
  },
  userMenuHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0'
  },
  userAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#66c68a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12
  },
  userAvatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold'
  },
  userInfo: {
    flex: 1
  },
  userFullName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2
  },
  userEmail: {
    fontSize: 14,
    color: '#666'
  },
  userMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0'
  },
  userMenuText: {
    fontSize: 16,
    marginLeft: 12,
    fontWeight: '500'
  },

  // Styles pour le modal des conversations (inchangés)
  modalContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa'
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: 'white'
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333'
  },
  closeButton: {
    padding: 5
  },
  modalActions: {
    padding: 15,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0'
  },
  newChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#66c68a',
    padding: 12,
    borderRadius: 25
  },
  newChatButtonText: {
    color: 'white',
    fontWeight: 'bold',
    marginLeft: 8,
    fontSize: 16
  },
  conversationsList: {
    padding: 15
  },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2
  },
  conversationInfo: {
    flex: 1,
    marginRight: 10
  },
  conversationTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4
  },
  conversationMeta: {
    fontSize: 12,
    color: '#666'
  },
  deleteButton: {
    padding: 8
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100
  },
  emptyText: {
    fontSize: 16,
    color: '#999',
    marginTop: 15,
    textAlign: 'center'
  }
});