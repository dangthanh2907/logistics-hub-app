// ✏️ MỚI: lưu trạng thái đăng nhập trong React state để _layout.tsx tự cập nhật khi login/logout
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { registerSenderDevice, unregisterSenderDevice } from '../api/senderPush';
import { setUnauthorizedHandler } from '../api/axiosClient';

// giá trị mặc định giúp TypeScript hiểu kiểu của useAuth()
const AuthContext = createContext({
  isLoggedIn: false,
  role: '',
  isLoading: true,
  signIn: async (token, role) => { },
  signOut: async () => { },
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ isLoggedIn: false, role: '' });
  const [isLoading, setIsLoading] = useState(true);

  // đọc token đã lưu khi mở app
  useEffect(() => {
    const load = async () => {
      try {
        const token = await AsyncStorage.getItem('userToken');
        const role = await AsyncStorage.getItem('role');
        if (token) setAuth({ isLoggedIn: true, role: role || '' });
      } catch (error) {
        console.log('Lỗi kiểm tra token:', error);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const signIn = async (token, role) => {
    await AsyncStorage.setItem('userToken', token);
    await AsyncStorage.setItem('role', role);
    setAuth({ isLoggedIn: true, role });
  };

  const registration = useRef(null);
  useEffect(() => {
    if (Platform.OS !== 'android' || !auth.isLoggedIn || auth.role !== 'SENDER') return;
    const controller = new AbortController();
    registration.current = controller;
    let busy = false;
    let registered = false;
    const sync = async () => {
      if (busy || registered || controller.signal.aborted) return;
      busy = true;
      try {
        registered = await registerSenderDevice(controller.signal);
      } catch {
        if (!controller.signal.aborted) console.warn('Không thể đăng ký nhận thông báo đơn hàng.');
      } finally {
        busy = false;
      }
    };
    void sync();
    // Nếu mạng lỗi, thử lại khi người dùng quay lại app thay vì chặn đăng nhập.
    const sub = AppState.addEventListener('change', state => { if (state === 'active') void sync(); });
    return () => { controller.abort(); sub.remove(); };
  }, [auth]);

  const signOut = async () => {
    registration.current?.abort();
    // Gỡ liên kết khi JWT còn hiệu lực để máy dùng chung không nhận đơn của người trước.
    if (auth.role === 'SENDER') await unregisterSenderDevice();
    await AsyncStorage.multiRemove(['userToken', 'role']);
    setAuth({ isLoggedIn: false, role: '' });
  };

  // khi axios gặp 401 thì chỉ cần cập nhật state, Stack.Protected sẽ tự đưa về màn đăng nhập
  useEffect(() => {
    setUnauthorizedHandler(() => setAuth({ isLoggedIn: false, role: '' }));
  }, []);

  return (
    <AuthContext.Provider value={{ ...auth, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
