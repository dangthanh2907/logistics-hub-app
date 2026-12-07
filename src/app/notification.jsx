// ✏️ SỬA: Màn Thông báo / Hoạt động, dùng chung cho SENDER và DRIVER (đã viết lại).
// Vì sao sửa: bản cũ hiển thị dữ liệu giả; backend thì chưa có bảng thông báo nào.
// Cách hoạt động mới: lấy danh sách đơn của người dùng, rồi dùng buildOrderEvents (utils/order.js)
// để biến các mốc thời gian có sẵn trong đơn (createdAt, assignedAt, arrivedPickupAt, pickedUpAt,
// arrivedDeliveryAt, deliveredAt) thành "dòng thời gian hoạt động", mới nhất nằm trên đầu.
//   SENDER: /orders/sender   (thấy khi tài xế nhận đơn, lấy hàng, giao hàng...)
//   DRIVER: /orders/driver   (các bước mình đã thực hiện)
// Khi backend có thông báo thật (push/bảng notifications) chỉ cần thay nguồn dữ liệu ở đây.
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { goBackSafe } from '../utils/navigation';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useOrders } from '../hooks/use-orders';
import { buildOrderEvents, formatDateTime } from '../utils/order';

export default function Notification() {
  const router = useRouter();
  const { role } = useAuth();
  // ✏️ useOrders (hooks/use-orders.js) tải danh sách đơn theo vai trò, trả về cả trạng thái loading/refreshing/error
  const { orders, loading, refreshing, error, onRefresh } = useOrders(role === 'DRIVER' ? '/orders/driver' : '/orders/sender');
  // ✏️ Biến danh sách đơn thành danh sách sự kiện; useMemo chỉ tính lại khi `orders` đổi để đỡ tốn hiệu năng
  const events = useMemo(() => buildOrderEvents(orders), [orders]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => goBackSafe(router)}>
          <Ionicons name="arrow-back" size={24} color="#0B1C30" />
        </TouchableOpacity>
        <Text style={styles.title}>Thông báo</Text>
      </View>

      {/* ✏️ Đang tải thì hiện vòng xoay, xong thì hiện danh sách sự kiện bằng FlatList (cuộn mượt, chỉ vẽ phần đang thấy) */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#006591" />
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          // ✏️ Kéo xuống để làm mới (gọi lại API)
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          // ✏️ Khi danh sách rỗng: hiện thông báo lỗi (nếu gọi API thất bại) hoặc "Chưa có thông báo nào"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name={error ? 'cloud-offline-outline' : 'notifications-off-outline'} size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>{error || 'Chưa có thông báo nào'}</Text>
            </View>
          }
          // ✏️ Vẽ 1 dòng sự kiện: icon, tiêu đề (vd. "Tài xế đã nhận đơn"), mã đơn + hàng hoá → người nhận, thời gian
          renderItem={({ item }) => (
            <View style={styles.item}>
              <View style={styles.icon}>
                <Ionicons name={item.icon} size={20} color="#006591" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                <Text style={styles.itemSub} numberOfLines={2}>
                  #{item.order.orderId} · {item.order.itemDescription || 'Hàng hóa'} → {item.order.recipientName}
                </Text>
                <Text style={styles.itemTime}>{formatDateTime(item.time)}</Text>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FF' },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#EFF4FF' },
  back: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0B1C30', marginLeft: 4 },
  list: { padding: 16, flexGrow: 1 },
  item: { flexDirection: 'row', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 10, elevation: 1 },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#E5F7FF', alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '700', color: '#0B1C30' },
  itemSub: { fontSize: 12, color: '#44474F', marginTop: 3 },
  itemTime: { fontSize: 11, color: '#94A3B8', marginTop: 4 },
  empty: { alignItems: 'center', marginTop: 80, gap: 12, paddingHorizontal: 30 },
  emptyText: { color: '#64748B', fontSize: 15, textAlign: 'center' },
});
