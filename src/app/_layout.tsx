
import { Stack } from 'expo-router';
import RequestLoadingOverlay from '../components/RequestLoadingOverlay';
import "../global.css";

import { useEffect } from 'react'; // ✏️ SỬA: bỏ useState, AsyncStorage (đã chuyển vào AuthContext)
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from "@expo-google-fonts/inter"; // ✏️ SỬA: thêm các weight mà driver_home đang dùng
import { PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans"; // ✏️ MỚI
import { AuthProvider, useAuth } from '../context/AuthContext'; // ✏️ MỚI

// Giữ Splash Screen hiển thị cho đến khi app sẵn sàng
SplashScreen.preventAutoHideAsync();

// ✏️ SỬA: RootLayout chỉ bọc AuthProvider, phần Stack chuyển xuống RootNavigator để dùng được useAuth()
export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
      <RequestLoadingOverlay />
    </AuthProvider>
  );
}

function RootNavigator() {
  const { isLoggedIn, role, isLoading } = useAuth(); // ✏️ SỬA: lấy từ context, tự cập nhật khi login/logout

  // 1. Tải font
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  // 3. Ẩn Splash Screen khi font và dữ liệu đăng nhập đã sẵn sàng
  useEffect(() => {
    if ((fontsLoaded || fontError) && !isLoading) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, isLoading]);

  // 4. Chờ font và kiểm tra đăng nhập hoàn tất
  if ((!fontsLoaded && !fontError) || isLoading) {
    return null;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>

      {/* Chưa đăng nhập */}
      <Stack.Protected guard={!isLoggedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register_driver" />
        <Stack.Screen name="register_sender" />
        <Stack.Screen name="select_role" />
        <Stack.Screen name="forgot_password" />
      </Stack.Protected>

      {/* Đã đăng nhập - các màn hình dùng chung */}
      <Stack.Protected guard={isLoggedIn}>
        <Stack.Screen name="notification" />
        <Stack.Screen name="person" />
        <Stack.Screen name="edit_profile" />
        <Stack.Screen name="change_password" />
      </Stack.Protected>

      {/* Đã đăng nhập và có role SENDER */}
      <Stack.Protected guard={isLoggedIn && role === "SENDER"}>
        <Stack.Screen name="create_orders" />
        <Stack.Screen name="(sender)" />
      </Stack.Protected>

      {/* Đã đăng nhập và có role DRIVER */}
      <Stack.Protected guard={isLoggedIn && role === "DRIVER"}>
        <Stack.Screen name="(driver)" />
      </Stack.Protected>

    </Stack>
  );
}