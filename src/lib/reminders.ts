import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

const messages = [
  'Your Daily Spark is ready ✨',
  "Small steps count. Ready for today's challenge? 🚀",
  "Keep your streak alive. It only takes a minute 🔥",
];

/** Schedules (or clears) the daily local reminder. Returns false if permission was denied. */
export async function syncDailyReminder(enabled: boolean, hour: number, minute: number) {
  if (Platform.OS === 'web') return true;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return true;

  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily', {
      name: 'Daily reminders',
      importance: AndroidImportance.DEFAULT,
    });
  }
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Pathways', body: messages[new Date().getDate() % messages.length] },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'daily' },
  });
  return true;
}
