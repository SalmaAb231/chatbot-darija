import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet, ActivityIndicator } from "react-native";

interface UserData {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  access_token: string;
}

interface Props {
  navigation: any;
  setIsAuthenticated: (value: boolean) => void;
  setUserData: (userData: UserData) => void;
}

export default function LoginScreen({ navigation, setIsAuthenticated, setUserData }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("خطأ", "يرجى ملء جميع الحقول");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("http://100.89.161.246:8000/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (res.ok) {
        const userRes = await fetch("http://100.89.161.246:8000/auth/me", {
          headers: { "Authorization": `Bearer ${data.access_token}`, "Content-Type": "application/json" },
        });
        const userInfo = userRes.ok ? await userRes.json() : null;
        const userData: UserData = {
          id: userInfo?.id || 0,
          first_name: userInfo?.first_name || "المستخدم",
          last_name: userInfo?.last_name || "",
          email: email,
          access_token: data.access_token
        };
        setUserData(userData);
        setIsAuthenticated(true);
      } else {
        Alert.alert("خطأ", data.detail || "البريد الإلكتروني أو كلمة المرور غير صحيحة");
      }
    } catch (error) {
      console.log(error);
      Alert.alert("خطأ", "حدث خطأ أثناء تسجيل الدخول");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>تسجيل الدخول</Text>
      <TextInput 
        placeholder="البريد الإلكتروني"
        style={[styles.input, { textAlign: 'right' }]}
        value={email} 
        onChangeText={setEmail} 
        keyboardType="email-address"
        autoCapitalize="none"
        editable={!loading}
      />
      <TextInput 
        placeholder="كلمة المرور"
        style={[styles.input, { textAlign: 'right' }]}
        value={password} 
        onChangeText={setPassword} 
        secureTextEntry
        editable={!loading}
      />
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#66c68a" />
          <Text style={styles.loadingText}>جارٍ تسجيل الدخول...</Text>
        </View>
      ) : (
        <Button title="تسجيل الدخول" onPress={handleLogin} />
      )}
      <Text style={[styles.linkText, { textAlign: 'right' }]} onPress={() => !loading && navigation.navigate("Register")}>
        لا تملك حساب؟ سجّل الآن
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "center" },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 25, textAlign: "center", color: "#66c68a" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 5, padding: 10, marginBottom: 10 },
  loadingContainer: { alignItems: "center", marginVertical: 20 },
  loadingText: { marginTop: 10, color: "#66c68a", fontSize: 16 },
  linkText: { marginTop: 10, color: "#66c68a", textDecorationLine: "underline" }
});
