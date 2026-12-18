import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../lib/supabase";
import { theme } from "../constants/theme";

export default function HomeScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data, error }) => {
      if (error || !data.user) {
        router.replace("/");
        return;
      }
      setEmail(data.user.email || "");
      setLoading(false);
    });
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/");
  }

  if (loading) {
    return <View style={styles.loading}><ActivityIndicator color={theme.colors.purpleLight} /></View>;
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>STR<Text style={styles.accent}>I</Text>DE</Text>
          <Text style={styles.subtitle}>Your daily progress starts here</Text>
        </View>
        <Pressable onPress={logout} style={styles.logout}><Text style={styles.logoutText}>Log out</Text></Pressable>
      </View>
      <View style={styles.welcome}>
        <Text style={styles.label}>WELCOME BACK</Text>
        <Text style={styles.title}>Let's make today count.</Text>
        <Text style={styles.body}>{email}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your mobile STRIDE app is ready</Text>
        <Text style={styles.body}>This is the first foundation screen. Next we'll connect your activities, goals, streaks and statistics to the same Supabase data used by your website.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background, padding: 24, paddingTop: 64 },
  loading: { flex: 1, backgroundColor: theme.colors.background, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brand: { color: theme.colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -1 },
  accent: { color: theme.colors.purpleLight },
  subtitle: { color: theme.colors.muted, fontSize: 12, marginTop: 4 },
  logout: { borderColor: theme.colors.border, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10 },
  logoutText: { color: theme.colors.muted, fontSize: 12, fontWeight: "700" },
  welcome: { marginTop: 44, marginBottom: 20 },
  label: { color: theme.colors.purpleLight, fontSize: 10, fontWeight: "800", letterSpacing: 2, marginBottom: 9 },
  title: { color: theme.colors.text, fontSize: 30, fontWeight: "800", letterSpacing: -1 },
  body: { color: theme.colors.muted, fontSize: 13, lineHeight: 21, marginTop: 9 },
  card: { backgroundColor: theme.colors.card, borderColor: theme.colors.border, borderWidth: 1, borderRadius: 18, padding: 18 },
  cardTitle: { color: theme.colors.text, fontSize: 16, fontWeight: "700" }
});