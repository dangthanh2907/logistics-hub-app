// Tab của SENDER: Trang chủ / Đơn hàng / Lịch sử. (Cá nhân + Thông báo là màn dùng chung ở src/app, mở từ header trang chủ)
// ✏️ SỬA: bỏ NativeTabs (API unstable, tab không có icon) và hàng loạt import thừa; dùng JS Tabs giống driver cho thống nhất
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

const tabIcon = (active, inactive) =>
  function TabIcon({ color, focused }) {
    return <Ionicons name={focused ? active : inactive} size={24} color={color} />;
  };

export default function SenderTabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#00193C',
        tabBarInactiveTintColor: '#8E8E93',
      }}
    >
      <Tabs.Screen name="sender_home" options={{ title: 'Trang chủ', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen name="order" options={{ title: 'Đơn hàng', tabBarIcon: tabIcon('cube', 'cube-outline') }} />
      <Tabs.Screen name="history" options={{ title: 'Lịch sử', tabBarIcon: tabIcon('time', 'time-outline') }} />
    </Tabs>
  );
}
