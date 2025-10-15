import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet } from "react-native";

interface Props { navigation: any; }

export default function RegisterScreen({ navigation }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = async () => {
    try {
      const res = await fetch("http://100.89.161.246:8000/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, email, password }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert("نجاح", data.message || "تم إنشاء الحساب بنجاح");
        navigation.navigate("Verify", { email });
      } else {
        Alert.alert("خطأ", data.detail || "تعذر إنشاء الحساب");
      }
    } catch (error) {
      console.log(error);
      Alert.alert("خطأ", "حدث خطأ أثناء إنشاء الحساب");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>إنشاء حساب جديد</Text>
      <TextInput placeholder="الاسم الأول" style={[styles.input, { textAlign: 'right' }]} value={firstName} onChangeText={setFirstName} />
      <TextInput placeholder="اسم العائلة" style={[styles.input, { textAlign: 'right' }]} value={lastName} onChangeText={setLastName} />
      <TextInput placeholder="البريد الإلكتروني" style={[styles.input, { textAlign: 'right' }]} value={email} onChangeText={setEmail} keyboardType="email-address" />
      <TextInput placeholder="كلمة المرور" style={[styles.input, { textAlign: 'right' }]} value={password} onChangeText={setPassword} secureTextEntry />
      <Button title="تسجيل" onPress={handleRegister} />
      <Text style={[styles.linkText, { textAlign: 'right' }]} onPress={() => navigation.navigate("Login")}>
        لديك حساب بالفعل؟ سجّل الدخول
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "center" },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 25, textAlign: "center", color: "#66c68a" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 5, padding: 10, marginBottom: 10 },
  linkText: { marginTop: 10, color: "#66c68a", textDecorationLine: "underline" }
});
