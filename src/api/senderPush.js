import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import axiosClient from './axiosClient';

const TOKEN_KEY = 'senderExpoPushToken';
const ENDPOINT = '/users/me/push-device';

export async function registerSenderDevice(signal) {
  if (Platform.OS !== 'android') return;
  // Android cần kênh trước khi xin quyền; backend gửi thông báo vào cùng kênh orders.
  await Notifications.setNotificationChannelAsync('orders', {
    name: 'Cập nhật đơn hàng', importance: Notifications.AndroidImportance.HIGH,
  });
  if (signal.aborted) return;
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted' || signal.aborted) return;
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw new Error('Thiếu EAS projectId');
  const { data: expoPushToken } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (signal.aborted) return;
  // Lưu trước khi gửi để vẫn có thể hủy đăng ký nếu phản hồi của server bị mất.
  await AsyncStorage.setItem(TOKEN_KEY, expoPushToken);
  await axiosClient.put(ENDPOINT, { expoPushToken }, { signal, skipGlobalLoading: true, timeout: 15000 });
  return true;
}

export async function unregisterSenderDevice() {
  const expoPushToken = await AsyncStorage.getItem(TOKEN_KEY);
  if (!expoPushToken) return;
  await axiosClient.delete(ENDPOINT, { data: { expoPushToken }, skipGlobalLoading: true, timeout: 15000 });
  await AsyncStorage.removeItem(TOKEN_KEY);
}
