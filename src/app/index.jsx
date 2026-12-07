// ✏️ MỚI: route "/" (trước đây (sender)/index và (driver)/index đảm nhiệm, sau khi đổi tên thì "/" bị trống)
import { Redirect } from 'expo-router';
import { useAuth } from '../context/AuthContext';

export default function Index() {
  const { isLoggedIn, role } = useAuth();

  if (!isLoggedIn) return <Redirect href="/login" />;
  if (role === 'SENDER') return <Redirect href="/(sender)/sender_home" />;
  if (role === 'DRIVER') return <Redirect href="/(driver)/driver_home" />;
  return <Redirect href="/login" />;
}
