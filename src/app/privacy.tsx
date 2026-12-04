import { goBack } from '../lib/nav';
import { router } from 'expo-router';
import { Alert, Platform, Share, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { Button, Card, IconButton, Screen, T } from '../components/ui';
import { useStore } from '../data/store';
import { signOut } from '../lib/cloud';
import { useTheme } from '../theme/ThemeProvider';

function Point({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Icon name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyStrong">{title}</T>
        <T v="label" c="muted">
          {body}
        </T>
      </View>
    </View>
  );
}

export default function Privacy() {
  const { cat } = useTheme();
  const { state, resetAll, cloudUser } = useStore();

  const wipe = async () => {
    await signOut().catch(() => {});
    await resetAll();
    router.dismissAll();
    router.replace('/welcome');
  };

  const confirmWipe = () => {
    const msg = 'Delete everything? This removes your goals, journal and progress from this device and cannot be undone.';
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) wipe();
      return;
    }
    Alert.alert('Delete all my data?', msg, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: wipe },
    ]);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="x" label="Close" onPress={() => goBack('/(tabs)/me')} />
        <T v="heading">Privacy &amp; my data</T>
        <View style={{ width: 40 }} />
      </View>
      <Card style={{ gap: 18, padding: 20 }}>
        <Point icon="user" title="Only the basics" body="We store your first name and age range. No last name, address, phone or photos." />
        <Point icon="lock" title="Your journal is yours" body="Entries stay on your device. If you turn on backup, they are stored in your private account only." />
        <Point icon="bell" title="No ads, no selling" body="We never show ads or sell data. Anonymous usage counts help us improve the app." />
        <Point icon="trash" title="Delete anytime" body="You can export or erase everything with one tap below." />
      </Card>
      <Button
        label="Export my data"
        variant="secondary"
        icon="share"
        onPress={() => Share.share({ message: JSON.stringify(state, null, 2) }).catch(() => {})}
      />
      {cloudUser ? <Button label="Sign out of backup" variant="secondary" icon="logout" onPress={() => signOut()} /> : null}
      <Button label="Delete all my data" variant="ghost" icon="trash" onPress={confirmWipe} style={{ borderWidth: 1.5, borderColor: cat.coral }} />
    </Screen>
  );
}
