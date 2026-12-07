// ✏️ MỚI: hook tải danh sách đơn từ 1 endpoint, dùng chung cho sender (home/order/history/notification) và driver.
// - Tự gọi lại API mỗi khi màn hình được focus (chuyển tab / quay lại từ màn khác) nhờ useFocusEffect,
//   nên vừa tạo đơn xong quay về là thấy đơn mới, không cần nút refresh.
// - Không dùng Alert khi lỗi (tránh bật Alert liên tục mỗi lần focus), trả về `error` để màn hình tự hiển thị.
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { addNotificationReceivedListener } from 'expo-notifications';
import axiosClient from '../api/axiosClient';

export function useOrders(endpoint) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true); // lần tải đầu tiên
  const [refreshing, setRefreshing] = useState(false); // kéo để làm mới
  const [error, setError] = useState(null);

  const latest = useRef(0);
  const pending = useRef(0);
  const reload = useCallback(async () => {
    const id = ++latest.current;
    pending.current++;
    try {
      // timeout để một request treo (mạng yếu, server đang khởi động) không chặn các lần tải lại sau
      const response = await axiosClient.get(endpoint, { skipGlobalLoading: true, timeout: 8000 });
      if (id !== latest.current) return;
      setOrders(Array.isArray(response.data) ? response.data : []);
      setError(null);
    } catch (err) {
      // 401 đã được axiosClient xử lý (đăng xuất), không cần báo lỗi
      if (id === latest.current && err.response?.status !== 401) {
        setError(err.response?.data?.message || 'Không tải được dữ liệu, vui lòng kiểm tra kết nối!');
      }
    } finally {
      pending.current--;
      if (id === latest.current) setLoading(false);
    }
  }, [endpoint]);

  useFocusEffect(
    useCallback(() => {
      reload();
      if (endpoint !== '/orders/sender') return;

      const push = Platform.OS === 'android' ? addNotificationReceivedListener(notification => {
        const data = notification.request.content.data;
        if (data?.orderId != null && data.status) reload();
      }) : null;
      const activity = AppState.addEventListener('change', state => {
        if (state === 'active') reload();
      });
      // Tự hỏi lại server mỗi 5 giây khi người gửi đang xem màn này, nên không cần chờ push hoặc thao tác tay.
      // Tab đang ẩn hoặc app ở nền thì dừng (useFocusEffect + AppState) để đỡ tốn pin/dữ liệu.
      const timer = setInterval(() => {
        if (AppState.currentState === 'active' && !pending.current) reload();
      }, 5000);
      return () => {
        clearInterval(timer);
        push?.remove();
        activity.remove();
      };
    }, [endpoint, reload])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  return { orders, loading, refreshing, error, reload, onRefresh };
}
