import React, { useState } from "react";
import { View, Text, TextInput, Button, Alert, StyleSheet } from "react-native";

interface Props { navigation: any; route: any; }

export default function VerifyCodeScreen({ navigation, route }: Props) {
  const { email } = route.params;
  const [code, setCode] = useState("");

  const handleVerify = async () => {
    try {
      const res = await fetch("http://100.89.161.246:8000/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (res.ok) {
        Alert.alert("نجاح", data.message || "تم التحقق بنجاح");
        navigation.navigate("Login");
      } else {
        Alert.alert("خطأ", data.detail || "الكود غير صحيح");
      }
    } catch (error) {
      console.log(error);
      Alert.alert("خطأ", "حدث خطأ أثناء التحقق");
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>التحقق من البريد الإلكتروني</Text>
      <Text style={{ textAlign: 'right', marginBottom: 10 }}>تم إرسال الكود إلى: {email}</Text>
      <TextInput 
        placeholder="أدخل الكود" 
        style={[styles.input, { textAlign: 'right' }]} 
        value={code} 
        onChangeText={setCode} 
        keyboardType="number-pad" 
      />
      <Button title="تحقق" onPress={handleVerify} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, justifyContent: "center" },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 25, textAlign: "center", color: "#66c68a" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 5, padding: 10, marginBottom: 10 }
});
