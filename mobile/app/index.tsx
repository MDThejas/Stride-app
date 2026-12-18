import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../lib/supabase";
import { theme } from "../constants/theme";

type Mode = "login" | "signup";

export default function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/home");
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace("/home");
    });
    return () => listener.subscription.unsubscribe();
  }, [router]);

  async function submit() {
    setError("");
    if (!email.trim() || !password || (mode === "signup" && !name.trim())) {
      setError("Please fill in all fields.");
      return;
    }
    if (mode === "signup" && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setBusy(true);
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim() } }
        });
    setBusy(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (mode === "signup" && !result.data.session) {
      setError("Account created. Check your email to confirm your account.");
    } else {
      router.replace("/home");
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <View style={styles.logo}><Text style={styles.logoText}>S</Text></View>
          <Text style={styles.brand}>STR<Text style={styles.brandAccent}>I</Text>DE</Text>
        </View>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>BUILD CONSISTENCY</Text>
          <Text style={styles.heading}>Your habits.{"\n"}Your <Text style={styles.highlight}>progress.</Text></Text>
          <Text style={styles.description}>
            Track every activity, celebrate every streak, and build habits that last.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{mode === "login" ? "Welcome back" : "Create account"}</Text>
          <Text style={styles.cardSub}>
            {mode === "login" ? "Log in to your STRIDE account" : "Start tracking your progress today"}
          </Text>

          <View style={styles.tabs}>
            <Pressable style={[styles.tab, mode === "login" && styles.activeTab]} onPress={() => { setMode("login"); setError(""); }}>
              <Text style={[styles.tabText, mode === "login" && styles.activeTabText]}>Log in</Text>
            </Pressable>
            <Pressable style={[styles.tab, mode === "signup" && styles.activeTab]} onPress={() => { setMode("signup"); setError(""); }}>
              <Text style={[styles.tabText, mode === "signup" && styles.activeTabText]}>Sign up</Text>
            </Pressable>
          </View>

          {mode === "signup" && (
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor={theme.colors.subtle}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="Email address"
            placeholderTextColor={theme.colors.subtle}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={theme.colors.subtle}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            onSubmitEditing={submit}
            returnKeyType="go"
          />

          {!!error && <Text style={styles.error}>{error}</Text>}

          <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed, busy && styles.buttonDisabled]} onPress={submit} disabled={busy}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{mode === "login" ? "Log in  →" : "Create account  →"}</Text>}
          </Pressable>
          <Text style={styles.footer}>Your progress, all in one place.</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 62, paddingBottom: 36, justifyContent: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 42 },
  logo: { width: 38, height: 38, borderRadius: 12, backgroundColor: theme.colors.purple, alignItems: "center", justifyContent: "center" },
  logoText: { color: "#fff", fontSize: 21, fontWeight: "900" },
  brand: { color: theme.colors.text, fontSize: 23, fontWeight: "900", letterSpacing: -1 },
  brandAccent: { color: theme.colors.purpleLight },
  intro: { marginBottom: 30 },
  eyebrow: { color: theme.colors.purpleLight, fontSize: 11, fontWeight: "800", letterSpacing: 2, marginBottom: 12 },
  heading: { color: theme.colors.text, fontSize: 38, lineHeight: 44, fontWeight: "800", letterSpacing: -1.4 },
  highlight: { color: theme.colors.purpleLight },
  description: { color: theme.colors.muted, fontSize: 14, lineHeight: 22, marginTop: 12, maxWidth: 310 },
  card: { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 22, padding: 20 },
  cardTitle: { color: theme.colors.text, fontSize: 23, fontWeight: "800" },
  cardSub: { color: theme.colors.muted, fontSize: 13, marginTop: 5 },
  tabs: { flexDirection: "row", backgroundColor: theme.colors.input, padding: 4, borderRadius: 12, marginTop: 24, marginBottom: 18 },
  tab: { flex: 1, paddingVertical: 11, alignItems: "center", borderRadius: 9 },
  activeTab: { backgroundColor: theme.colors.raised },
  tabText: { color: theme.colors.muted, fontSize: 13, fontWeight: "600" },
  activeTabText: { color: theme.colors.text },
  input: { backgroundColor: theme.colors.input, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 15, color: theme.colors.text, fontSize: 14, marginBottom: 12 },
  error: { color: "#ff7777", fontSize: 12, lineHeight: 18, marginBottom: 12 },
  button: { backgroundColor: theme.colors.purple, borderRadius: 12, paddingVertical: 16, alignItems: "center", marginTop: 4 },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "800" },
  footer: { color: theme.colors.subtle, fontSize: 11, textAlign: "center", marginTop: 18 }
});