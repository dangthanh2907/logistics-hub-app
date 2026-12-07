// Tab của DRIVER: Trang chủ / Đơn hàng.
// ✏️ SỬA: bỏ các import thừa (NativeTabs, Stack, SplashScreen...), import Tabs từ 'expo-router/js-tabs' (bản import từ 'expo-router' đã deprecated)
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

const tabIcon = (active, inactive) =>
  function TabIcon({ color, focused }) {
    return <Ionicons name={focused ? active : inactive} size={24} color={color} />;
  };

export default function DriverTabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#00193C',
        tabBarInactiveTintColor: '#8E8E93',
      }}
    >
      <Tabs.Screen name="driver_home" options={{ title: 'Trang chủ', tabBarIcon: tabIcon('home', 'home-outline') }} />
      <Tabs.Screen name="order_driver" options={{ title: 'Đơn hàng', tabBarIcon: tabIcon('cube', 'cube-outline') }} />
    </Tabs>
  );
}
