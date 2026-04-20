import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppThemeMode = 'light' | 'dark';
export type AppLanguage = 'ar' | 'fr';

interface AppPreferencesContextValue {
  themeMode: AppThemeMode;
  language: AppLanguage;
  isDark: boolean;
  isRTL: boolean;
  setThemeMode: (mode: AppThemeMode) => void;
  toggleTheme: () => void;
  setLanguage: (language: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const STORAGE_KEYS = {
  themeMode: 'darija-app-theme-mode',
  language: 'darija-app-language',
};

const translations: Record<AppLanguage, Record<string, string>> = {
  ar: {
    app_name: 'مساعد بالدارجة',
    assistant_eyebrow: 'Darija Assistant',
    assistant_title: 'مساعد بالدارجة',
    status_online: 'متصل الآن',
    conversation_history: 'سجل المحادثات',
    history_subtitle: 'كل محادثاتك السابقة مرتبة في بطاقات واضحة.',
    loading_conversations: 'جار تحميل المحادثات...',
    no_conversations_title: 'لا توجد محادثات بعد',
    no_conversations_text: 'ابدأ أول محادثة وسيظهر السجل هنا بشكل منظم.',
    new_conversation: 'محادثة جديدة',
    clear_chat_short: 'مسح الدردشة',
    messages_label: 'رسالة',
    processing_message: 'جار معالجة الرسالة...',
    chat_input_placeholder: 'اكتب رسالتك هنا أو استخدم الميكروفون',

    audio_play: 'تشغيل الصوت',
    audio_pause: 'إيقاف مؤقت',
    audio_loading: 'جاري تحميل الصوت',
    transcript_prefix: 'النص:',

    switch_to_light: 'تفعيل الوضع الفاتح',
    switch_to_dark: 'تفعيل الوضع الداكن',
    switch_to_french: 'Passer au francais',
    switch_to_arabic: 'التحويل إلى العربية',

    login_title: 'تسجيل الدخول',
    register_title: 'إنشاء حساب جديد',
    register_subtitle: '',
    verify_title: 'تأكيد البريد الإلكتروني',
    verify_subtitle: '',
    verify_footer: '',
    verify_sent_to: 'تم إرسال الرمز إلى',
    verify_confirm: 'تأكيد الحساب',
    email_label: 'البريد الإلكتروني',
    email_placeholder: 'ادخل بريدك الإلكتروني',
    password_label: 'كلمة المرور',
    password_placeholder: 'ادخل كلمة المرور',
    first_name_label: 'الاسم الأول',
    first_name_placeholder: 'ادخل الاسم الأول',
    last_name_label: 'اسم العائلة',
    last_name_placeholder: 'ادخل اسم العائلة',
    verify_code_label: 'رمز التحقق',
    verify_code_placeholder: 'أدخل كود التحقق',
    no_account: 'لا تملك حسابا؟',
    create_account: 'أنشئ حسابا جديدا',
    already_have_account: 'لديك حساب بالفعل؟',
    back_to_login: 'العودة إلى تسجيل الدخول',

    success: 'نجاح',
    error: 'خطأ',
    ok: 'حسنا',
    cancel: 'إلغاء',

    logout_title: 'تسجيل الخروج',
    logout_message: 'هل تريد إنهاء الجلسة الحالية والعودة إلى صفحة تسجيل الدخول؟',
    delete_conversation_title: 'حذف المحادثة',
    delete_conversation_message: 'هل أنت متأكد من حذف هذه المحادثة؟ لا يمكن التراجع بعد ذلك.',
    delete_label: 'حذف',
    clear_chat_title: 'مسح الرسائل',
    clear_chat_message: 'هل تريد مسح الرسائل الحالية وبدء محادثة جديدة؟',
    clear_chat_confirm: 'مسح',

    welcome_with_name: 'أهلا {{name}}! أنا مساعدك بالدارجة المغربية، كيفاش نقدر نعاونك اليوم؟',
    welcome_generic: 'أهلا بك! أنا مساعدك بالدارجة المغربية، كيفاش نقدر نعاونك اليوم؟',
    default_user: 'المستخدم',

    fill_all_fields: 'يرجى ملء جميع الحقول',
    invalid_credentials: 'البريد الإلكتروني أو كلمة المرور غير صحيحة',
    register_success: 'تم إنشاء الحساب بنجاح',
    register_failed: 'تعذر إنشاء الحساب',
    verify_success: 'تم التحقق بنجاح',
    verify_invalid_code: 'الكود غير صحيح',

    bot_fallback_response: 'عذرا، لم أفهم ذلك.',
    network_error_retry: 'عذرا، حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.',
    conversation_load_failed: 'فشل في تحميل المحادثة المطلوبة. حاول مرة أخرى.',
    audio_process_error: 'عذرا، حدث خطأ في معالجة الصوت. يرجى المحاولة مرة أخرى.',
    audio_playback_error: 'تعذر تشغيل الملف الصوتي الحالي.',

    microphone_title: 'إذن الميكروفون',
    microphone_permission_message: 'يتطلب التطبيق الوصول إلى الميكروفون لإرسال الرسائل الصوتية.',
    recording_title: 'التسجيل',
    recording_start_error: 'فشل في بدء التسجيل الصوتي.',
    recording_pause_error: 'ميزة الإيقاف المؤقت غير متاحة على هذا الجهاز.',
    recording_resume_error: 'تعذر استئناف التسجيل الحالي.',
    recording_finish_error: 'تعذر إنهاء التسجيل الحالي.',
    recording_file_missing: 'لم يتم العثور على الملف الصوتي بعد التسجيل.',
    recording_stop_error: 'فشل في إيقاف التسجيل الصوتي.',
  },
  fr: {
    app_name: 'Assistant Darija',
    assistant_eyebrow: 'Darija Assistant',
    assistant_title: 'Assistant en darija',
    status_online: 'En ligne',
    conversation_history: 'Historique des conversations',
    history_subtitle: 'Toutes tes anciennes conversations sont organisees ici.',
    loading_conversations: 'Chargement des conversations...',
    no_conversations_title: 'Aucune conversation pour le moment',
    no_conversations_text: 'Demarre une conversation et elle apparaitra ici.',
    new_conversation: 'Nouvelle conversation',
    clear_chat_short: 'Vider',
    messages_label: 'messages',
    processing_message: 'Traitement du message...',
    chat_input_placeholder: 'Ecris ton message ici ou utilise le micro',

    audio_play: 'Lire audio',
    audio_pause: 'Pause',
    audio_loading: 'Chargement audio...',
    transcript_prefix: 'Texte :',

    switch_to_light: 'Passer au mode clair',
    switch_to_dark: 'Passer au mode sombre',
    switch_to_french: 'Passer au francais',
    switch_to_arabic: 'Passer a l arabe',

    login_title: 'Connexion',
    register_title: 'Creer un compte',
    register_subtitle: '',
    verify_title: 'Verification email',
    verify_subtitle: '',
    verify_footer: '',
    verify_sent_to: 'Code envoye a',
    verify_confirm: 'Verifier le compte',
    email_label: 'Email',
    email_placeholder: 'Entre ton email',
    password_label: 'Mot de passe',
    password_placeholder: 'Entre ton mot de passe',
    first_name_label: 'Prenom',
    first_name_placeholder: 'Entre ton prenom',
    last_name_label: 'Nom',
    last_name_placeholder: 'Entre ton nom',
    verify_code_label: 'Code de verification',
    verify_code_placeholder: 'Entre le code',
    no_account: 'Pas de compte ?',
    create_account: 'Creer un compte',
    already_have_account: 'Tu as deja un compte ?',
    back_to_login: 'Retour connexion',

    success: 'Succes',
    error: 'Erreur',
    ok: 'OK',
    cancel: 'Annuler',

    logout_title: 'Deconnexion',
    logout_message: 'Tu veux terminer la session et revenir a la connexion ?',
    delete_conversation_title: 'Supprimer la conversation',
    delete_conversation_message: 'Tu veux vraiment supprimer cette conversation ?',
    delete_label: 'Supprimer',
    clear_chat_title: 'Vider le chat',
    clear_chat_message: 'Tu veux effacer les messages affiches et recommencer ?',
    clear_chat_confirm: 'Vider',

    welcome_with_name: 'Salut {{name}} ! Je suis ton assistant darija. Comment je peux t aider aujourd hui ?',
    welcome_generic: 'Salut ! Je suis ton assistant darija. Comment je peux t aider aujourd hui ?',
    default_user: 'Utilisateur',

    fill_all_fields: 'Merci de remplir tous les champs',
    invalid_credentials: 'Email ou mot de passe incorrect',
    register_success: 'Compte cree avec succes',
    register_failed: 'Impossible de creer le compte',
    verify_success: 'Verification reussie',
    verify_invalid_code: 'Code invalide',

    bot_fallback_response: 'Desole, je n ai pas compris.',
    network_error_retry: 'Probleme de connexion. Reessaie encore une fois.',
    conversation_load_failed: 'Impossible de charger cette conversation. Reessaie.',
    audio_process_error: 'Probleme lors du traitement audio. Reessaie.',
    audio_playback_error: 'Impossible de lire ce fichier audio.',

    microphone_title: 'Microphone',
    microphone_permission_message: 'Autorise le micro pour envoyer des messages vocaux.',
    recording_title: 'Enregistrement',
    recording_start_error: 'Impossible de demarrer l enregistrement.',
    recording_pause_error: 'Pause indisponible sur cet appareil.',
    recording_resume_error: 'Impossible de reprendre l enregistrement.',
    recording_finish_error: 'Impossible de terminer l enregistrement.',
    recording_file_missing: 'Fichier audio introuvable apres enregistrement.',
    recording_stop_error: 'Impossible d arreter l enregistrement.',
  },
};

const applyTranslationParams = (
  template: string,
  params?: Record<string, string | number>
) => {
  if (!params) {
    return template;
  }

  return Object.entries(params).reduce((result, [key, value]) => {
    const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
    return result.replace(placeholder, String(value));
  }, template);
};

const AppPreferencesContext = createContext<AppPreferencesContextValue | undefined>(undefined);

export function AppPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [themeMode, setThemeMode] = useState<AppThemeMode>('light');
  const [language, setLanguage] = useState<AppLanguage>('ar');

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const [storedThemeMode, storedLanguage] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.themeMode),
          AsyncStorage.getItem(STORAGE_KEYS.language),
        ]);

        if (storedThemeMode === 'light' || storedThemeMode === 'dark') {
          setThemeMode(storedThemeMode);
        }

        if (storedLanguage === 'ar' || storedLanguage === 'fr') {
          setLanguage(storedLanguage);
        }
      } catch (error) {
        console.log('Failed to load app preferences', error);
      }
    };

    void loadPreferences();
  }, []);

  const setThemeModeWithPersistence = (mode: AppThemeMode) => {
    setThemeMode(mode);
    void AsyncStorage.setItem(STORAGE_KEYS.themeMode, mode).catch((error) => {
      console.log('Failed to save theme mode', error);
    });
  };

  const setLanguageWithPersistence = (nextLanguage: AppLanguage) => {
    setLanguage(nextLanguage);
    void AsyncStorage.setItem(STORAGE_KEYS.language, nextLanguage).catch((error) => {
      console.log('Failed to save language', error);
    });
  };

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      themeMode,
      language,
      isDark: themeMode === 'dark',
      isRTL: language === 'ar',
      setThemeMode: setThemeModeWithPersistence,
      toggleTheme: () => setThemeModeWithPersistence(themeMode === 'dark' ? 'light' : 'dark'),
      setLanguage: setLanguageWithPersistence,
      toggleLanguage: () => setLanguageWithPersistence(language === 'ar' ? 'fr' : 'ar'),
      t: (key: string, params?: Record<string, string | number>) => {
        const template = translations[language][key] || translations.ar[key] || key;
        return applyTranslationParams(template, params);
      },
    }),
    [themeMode, language]
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext);
  if (!context) {
    throw new Error('useAppPreferences must be used inside AppPreferencesProvider');
  }

  return context;
}
