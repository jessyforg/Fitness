import { Text, View } from 'react-native';

export default function Home() {
  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0B0D10',
      }}
    >
      <Text style={{ color: '#F2F4F7' }}>FitTrack</Text>
    </View>
  );
}
