import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMemo, useState } from 'react';

import { AppPreferencesProvider, useAppPreferences } from './contexts/AppPreferencesContext';
import ChatScreen from './screens/ChatScreen';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import VerifyCodeScreen from './screens/VerifyCodeScreen';
import { colors, darkColors } from './theme';

const Stack = createNativeStackNavigator();

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

export default function App() {
  return (
    <AppPreferencesProvider>
      <RootNavigator />
    </AppPreferencesProvider>
  );
}

function RootNavigator() {
  const { isDark } = useAppPreferences();
  const palette = isDark ? darkColors : colors;
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);

  const navigationTheme = useMemo(
    () => ({
      ...DefaultTheme,
      colors: {
        ...DefaultTheme.colors,
        primary: palette.primary,
        background: palette.background,
        card: palette.surface,
        text: palette.text,
        border: 'transparent',
      },
    }),
    [palette]
  );

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserData(null);
  };

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerTransparent: true,
          headerTitle: '',
          headerShadowVisible: false,
          headerTintColor: palette.text,
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: palette.background },
        }}
      >
        {isAuthenticated ? (
          <Stack.Screen name="Chatbot Darija" options={{ headerShown: false }}>
            {(props) => <ChatScreen {...props} userData={userData} onLogout={handleLogout} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="Login">
              {(props) => (
                <LoginScreen
                  {...props}
                  setIsAuthenticated={setIsAuthenticated}
                  setUserData={setUserData}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Register" component={RegisterScreen} />
            <Stack.Screen name="Verify" component={VerifyCodeScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
