import { StyleSheet, Text, View } from 'react-native';

export function App() {
  return (
    <View style={styles.screen}>
      <Text style={styles.text}>Mirabrilla</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1d1633' },
  text: { color: '#ffd98a', fontSize: 32 },
});
