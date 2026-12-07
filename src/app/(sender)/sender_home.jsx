// Trang chủ SENDER: lời chào, thống kê nhanh, nút tạo vận đơn, các đơn gần đây.
// ✏️ SỬA: bỏ verifyToken + checkingAuth tự viết (Stack.Protected ở _layout.tsx đã đảm bảo chỉ SENDER đã đăng nhập vào được),
// bỏ 8 import thừa, tên component viết hoa (lỗi rules-of-hooks), thêm nút thông báo / cá nhân.
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../../api/axiosClient';
import Order_detail from '../../components/orders/Order_detail';
import { useOrders } from '../../hooks/use-orders';
import { formatCurrency, formatDateTime, getStatusColor, getStatusText, isFinishedStatus, isInTransitStatus } from '../../utils/order';

export default function SenderHome() {
  const router = useRouter();
  const { orders, loading, refreshing, error, reload, onRefresh } = useOrders('/orders/sender');
  const [name, setName] = useState('');

  // lấy tên hiển thị lời chào
  useFocusEffect(
    useCallback(() => {
      axiosClient
        .get('/users/search_sender', { skipGlobalLoading: true })
        .then((res) => setName(res.data?.fullName || ''))
        .catch(() => {});
    }, [])
  );

  const stats = useMemo(
    () => ({
      pending: orders.filter((o) => o.status === 'PENDING').length,
      moving: orders.filter((o) => isInTransitStatus(o.status)).length,
      delivered: orders.filter((o) => o.status === 'DELIVERED').length,
    }),
    [orders]
  );

  // 5 đơn mới nhất còn đang xử lý (backend đã sắp xếp createdAt giảm dần)
  const recent = useMemo(() => orders.filter((o) => !isFinishedStatus(o.status)).slice(0, 5), [orders]);
  // đơn đã giao nhưng chưa đánh giá tài xế
  const toRate = useMemo(() => orders.filter((o) => o.status === 'DELIVERED' && o.driverName && o.rating == null).slice(0, 3), [orders]);

  // ✏️ MỚI: bấm đơn mở thẳng chi tiết (trước đây chỉ chuyển sang tab Đơn hàng). Lưu id để luôn hiển thị bản mới nhất sau khi tải lại
  const [selectedId, setSelectedId] = useState(null);
  const selected = selectedId === null ? null : orders.find((o) => o.orderId === selectedId) || null;


  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Xin chào,</Text>
          <Text style={styles.name} numberOfLines={1}>{name || 'Người gửi hàng'}</Text>
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={() => router.push('/notification')}>
          <Ionicons name="notifications-outline" size={24} color="#44474F" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.avatar} onPress={() => router.push('/person')}>
          <Ionicons name="person" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={loading ? undefined : <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <TouchableOpacity style={styles.createCard} activeOpacity={0.85} onPress={() => router.push('/create_orders')}>
          <View style={styles.createIcon}>
            <Ionicons name="add" size={28} color="#00193C" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.createTitle}>Tạo vận đơn mới</Text>
            <Text style={styles.createSub}>Đăng đơn để tài xế gần bạn nhận chuyến</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <View style={styles.statsRow}>
          <Stat icon="hourglass-outline" label="Chờ nhận" value={stats.pending} color="#C2410C" />
          <Stat icon="car-outline" label="Đang chạy" value={stats.moving} color="#0E7490" />
          <Stat icon="checkmark-done-outline" label="Đã giao" value={stats.delivered} color="#15803D" />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Đơn gần đây</Text>
          <TouchableOpacity onPress={() => router.push('/(sender)/order')}>
            <Text style={styles.link}>Xem tất cả</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator style={{ marginTop: 24 }} color="#006591" />
        ) : recent.length === 0 ? (
          <Text style={styles.empty}>{error || 'Chưa có đơn nào đang xử lý'}</Text>
        ) : (
          recent.map((o) => {
            const color = getStatusColor(o.status);
            return (
              <TouchableOpacity key={o.orderId} style={styles.row} onPress={() => setSelectedId(o.orderId)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>#{o.orderId} · {o.itemDescription || 'Hàng hóa'}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>Đến: {o.recipientName} · {formatCurrency(o.payment)}</Text>
                  <Text style={styles.rowTime}>{formatDateTime(o.createdAt)}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: color.background }]}>
                  <Text style={[styles.badgeText, { color: color.text }]}>{getStatusText(o.status)}</Text>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {toRate.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Chờ đánh giá tài xế</Text>
            </View>
            {toRate.map((o) => (
              <TouchableOpacity key={o.orderId} style={styles.row} onPress={() => setSelectedId(o.orderId)}>
                <Ionicons name="star-outline" size={22} color="#D97706" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>#{o.orderId} · {o.itemDescription || 'Hàng hóa'}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>Tài xế: {o.driverName} · giao lúc {formatDateTime(o.deliveredAt)}</Text>
                </View>
                <Text style={styles.link}>Đánh giá</Text>
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>

      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelectedId(null)}>
        {selected && <Order_detail order={selected} role="SENDER" onClose={() => setSelectedId(null)} onChanged={reload} />}
      </Modal>
    </SafeAreaView>
  );
}

function Stat({ icon, label, value, color }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={22} color={color} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FF' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  hello: { fontSize: 13, color: '#64748B' },
  name: { fontSize: 22, fontWeight: '700', color: '#00193C' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  content: { padding: 20, paddingBottom: 40 },
  createCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0F2E5A', borderRadius: 16, padding: 16 },
  createIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#39B8FD', alignItems: 'center', justifyContent: 'center' },
  createTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  createSub: { color: '#ADC7FC', fontSize: 12, marginTop: 3 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, alignItems: 'center', gap: 4, elevation: 1 },
  statValue: { fontSize: 22, fontWeight: '700', color: '#0B1C30' },
  statLabel: { fontSize: 11, color: '#64748B' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: '#0B1C30' },
  link: { fontSize: 13, color: '#006591', fontWeight: '600' },
  empty: { textAlign: 'center', color: '#64748B', marginTop: 24 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, marginBottom: 10, gap: 10, elevation: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: '#0B1C30' },
  rowSub: { fontSize: 12, color: '#44474F', marginTop: 3 },
  rowTime: { fontSize: 11, color: '#94A3B8', marginTop: 3 },
  badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14 },
  badgeText: { fontSize: 10, fontWeight: '700' },
});
