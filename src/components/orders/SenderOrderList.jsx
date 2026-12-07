// ✏️ MỚI: Component danh sách đơn hàng của người gửi (SENDER), dùng chung cho 2 tab.
// - Tại sao có: tab "Đơn hàng" và tab "Lịch sử" giống nhau gần hết (tìm kiếm, lọc, kéo làm mới,
//   thẻ đơn). Thay vì viết 2 lần, viết 1 component và chỉ khác nhau ở prop mode.
// - Cách hoạt động: gọi GET /orders/sender lấy toàn bộ đơn, rồi lọc ở phía app: đúng nhóm
//   (đang xử lý hay đã kết thúc) -> đúng chip lọc -> khớp từ khoá tìm kiếm.
// Danh sách đơn của SENDER, dùng cho 2 tab:
//   mode="active"  -> tab "Đơn hàng": đơn chưa kết thúc (PENDING, ASSIGNED, ..., ARRIVED_DELIVERY)
//   mode="history" -> tab "Lịch sử":  đơn đã kết thúc (DELIVERED, CANCELLED)
// Dữ liệu lấy từ GET /orders/sender (useOrders tự tải lại mỗi lần focus tab), có kéo-để-làm-mới và tìm kiếm.
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useOrders } from '../../hooks/use-orders';
import { isFinishedStatus, matchOrderKeyword } from '../../utils/order';
import OrderCard from './Order_card';

// ✏️ Các chip lọc hiển thị theo từng mode (key dùng để so sánh trong phần lọc bên dưới, label là chữ hiển thị).
const FILTERS = {
  active: [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'PENDING', label: 'Chờ nhận' },
    { key: 'MOVING', label: 'Đang vận chuyển' },
  ],
  history: [
    { key: 'ALL', label: 'Tất cả' },
    { key: 'DELIVERED', label: 'Đã giao' },
    { key: 'CANCELLED', label: 'Đã huỷ' },
  ],
};

// ✏️ mode: 'active' (tab Đơn hàng) hoặc 'history' (tab Lịch sử), do file order.jsx / history.jsx truyền vào.
export default function SenderOrderList({ mode }) {
  const router = useRouter();
  // ✏️ useOrders tự gọi API mỗi lần màn hình được focus; trả về dữ liệu + trạng thái tải/lỗi + hàm tải lại
  const { orders, loading, refreshing, error, reload, onRefresh } = useOrders('/orders/sender');
  // ✏️ keyword: chữ người dùng gõ ở ô tìm kiếm; filter: chip đang chọn ('ALL' = tất cả)
  const [keyword, setKeyword] = useState('');
  const [filter, setFilter] = useState('ALL');

  const isHistory = mode === 'history';

  // ✏️ useMemo: chỉ lọc lại khi orders / filter / keyword đổi, tránh tính lại mỗi lần render
  const data = useMemo(
    () =>
      orders.filter((o) => {
        // ✏️ Bước 1: tách theo tab. Đơn đã kết thúc chỉ ở Lịch sử, đơn chưa kết thúc chỉ ở Đơn hàng
        if (isFinishedStatus(o.status) !== isHistory) return false;
        // ✏️ Bước 2: theo chip. "MOVING" = mọi đơn đang xử lý trừ PENDING (tức là đã có tài xế, đang vận chuyển)
        if (filter === 'PENDING' && o.status !== 'PENDING') return false;
        if (filter === 'MOVING' && o.status === 'PENDING') return false;
        if (filter === 'DELIVERED' && o.status !== 'DELIVERED') return false;
        if (filter === 'CANCELLED' && o.status !== 'CANCELLED') return false;
        // ✏️ Bước 3: theo từ khoá tìm kiếm
        return matchOrderKeyword(o, keyword);
      }),
    [orders, isHistory, filter, keyword]
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{isHistory ? 'Lịch sử đơn hàng' : 'Đơn hàng của tôi'}</Text>
          <Text style={styles.subtitle}>
            {isHistory ? 'Các đơn đã giao hoặc đã huỷ' : 'Theo dõi các đơn đang xử lý'}
          </Text>
        </View>
        {/* ✏️ Nút "+" tạo đơn mới chỉ có ở tab Đơn hàng (đơn mới luôn thuộc nhóm đang xử lý) */}
        {!isHistory && (
          <TouchableOpacity style={styles.addButton} onPress={() => router.push('/create_orders')}>
            <Ionicons name="add" size={22} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>

      {/* ✏️ Ô tìm kiếm thật: gõ tới đâu lọc tới đó; nút X chỉ hiện khi đã có chữ để xoá nhanh */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={20} color="#64748B" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm mã vận đơn, người nhận, hàng hóa..."
          placeholderTextColor="#94A3B8"
          value={keyword}
          onChangeText={setKeyword}
        />
        {!!keyword && (
          <TouchableOpacity onPress={() => setKeyword('')}>
            <Ionicons name="close-circle" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}
      </View>

      {/* ✏️ Hàng chip lọc: lấy danh sách theo mode, chip đang chọn được tô màu đậm */}
      <View style={styles.filterRow}>
        {FILTERS[mode].map((f) => (
          <TouchableOpacity key={f.key} style={[styles.filter, filter === f.key && styles.filterActive]} onPress={() => setFilter(f.key)}>
            <Text style={filter === f.key ? styles.filterActiveText : styles.filterText}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ✏️ Đang tải lần đầu thì hiện vòng xoay, tải xong mới hiện danh sách */}
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} size="large" color="#006591" />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => String(item.orderId)}
          // ✏️ role="SENDER" để thẻ đơn chỉ hiện tính năng của người gửi (xem tiến trình, huỷ đơn PENDING);
          // onChanged={reload}: sau khi huỷ đơn thì tải lại danh sách để đơn chuyển sang tab Lịch sử
          renderItem={({ item }) => <OrderCard order={item} role="SENDER" onChanged={reload} />}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          // ✏️ Hiển thị khi danh sách trống: ưu tiên báo lỗi, rồi "không tìm thấy", rồi thông báo theo tab;
          // có nút "Thử lại" khi lỗi và nút "Tạo vận đơn mới" khi tab Đơn hàng trống
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name={error ? 'cloud-offline-outline' : 'cube-outline'} size={48} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {error || (keyword ? 'Không tìm thấy đơn phù hợp' : isHistory ? 'Chưa có đơn nào hoàn tất' : 'Bạn chưa có đơn hàng nào đang xử lý')}
              </Text>
              {!isHistory && !error && !keyword && (
                <TouchableOpacity style={styles.emptyButton} onPress={() => router.push('/create_orders')}>
                  <Text style={styles.emptyButtonText}>Tạo vận đơn mới</Text>
                </TouchableOpacity>
              )}
              {!!error && (
                <TouchableOpacity style={styles.emptyButton} onPress={onRefresh}>
                  <Text style={styles.emptyButtonText}>Thử lại</Text>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F9FC' },
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '700', color: '#0F172A' },
  subtitle: { marginTop: 4, fontSize: 14, color: '#64748B' },
  addButton: { width: 42, height: 42, borderRadius: 12, backgroundColor: '#075985', alignItems: 'center', justifyContent: 'center' },
  searchBox: {
    marginHorizontal: 20, height: 48, backgroundColor: '#FFFFFF', borderRadius: 13, borderWidth: 1, borderColor: '#E2E8F0',
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14,
  },
  searchInput: { flex: 1, marginLeft: 10, fontSize: 14, color: '#0F172A' },
  filterRow: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 12, marginBottom: 6, gap: 8, flexWrap: 'wrap' },
  filter: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', justifyContent: 'center' },
  filterActive: { backgroundColor: '#075985', borderColor: '#075985' },
  filterText: { fontSize: 13, color: '#64748B', fontWeight: '500' },
  filterActiveText: { fontSize: 13, color: '#FFFFFF', fontWeight: '600' },
  list: { paddingHorizontal: 18, paddingTop: 8, paddingBottom: 32, flexGrow: 1 },
  empty: { alignItems: 'center', marginTop: 60, paddingHorizontal: 30, gap: 12 },
  emptyText: { color: '#64748B', fontSize: 15, textAlign: 'center' },
  emptyButton: { marginTop: 4, backgroundColor: '#075985', borderRadius: 10, paddingHorizontal: 18, paddingVertical: 11 },
  emptyButtonText: { color: '#FFFFFF', fontWeight: '600' },
});
