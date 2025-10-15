// App.tsx
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useState } from 'react';

import ChatScreen from './screens/ChatScreen';
import RegisterScreen from './screens/RegisterScreen';
import VerifyCodeScreen from './screens/VerifyCodeScreen';
import LoginScreen from './screens/LoginScreen';

const Stack = createNativeStackNavigator();

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userData, setUserData] = useState<UserData | null>(null);

  const handleLogout = () => {
    setIsAuthenticated(false);
    setUserData(null);
  };

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {isAuthenticated ? (
          // ChatScreen avec les données utilisateur
          <Stack.Screen
            name="Chatbot Darija"
            options={{ headerShown: false }}
          >
            {(props) => (
              <ChatScreen 
                {...props} 
                userData={userData} 
                onLogout={handleLogout}
              />
            )}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen
              name="Login"
              options={{ title: 'تسجيل الدخول' }} // titre en arabe
            >
              {(props) => (
                <LoginScreen 
                  {...props} 
                  setIsAuthenticated={setIsAuthenticated}
                  setUserData={setUserData}
                />
              )}
            </Stack.Screen>

            <Stack.Screen
              name="Register"
              component={RegisterScreen}
              options={{ title: 'إنشاء حساب' }} // titre en arabe
            />

            <Stack.Screen
              name="Verify"
              component={VerifyCodeScreen}
              options={{ title: 'التحقق من البريد الإلكتروني' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
