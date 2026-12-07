// ✏️ SỬA: File này là "thẻ đơn hàng" hiển thị 1 đơn trong danh sách (dùng cho cả SENDER và DRIVER).
// ✏️ Vì sao sửa: bản cũ chỉ dành cho driver, và khi bấm "Xem chi tiết" thì nó THAY THẾ cả thẻ
// ✏️ bằng màn chi tiết => danh sách bị mất vị trí cuộn. Bản mới viết lại để dùng chung qua prop `role`.
// ✏️ Cách hoạt động:
// ✏️   1. Thẻ hiện tóm tắt: mã đơn, trạng thái, hàng hoá, địa chỉ lấy/giao, SĐT người nhận, phí vận chuyển.
// ✏️   2. Bấm "Xem chi tiết" => mở Order_detail bên trong <Modal> (phủ lên trên, danh sách bên dưới vẫn giữ nguyên).
// ✏️   3. Chỉ DRIVER + đơn PENDING mới thấy nút "Nhận đơn" (gọi hàm submit do màn cha truyền xuống).
// Thẻ đơn hàng dùng chung cho sender và driver.
// Props:
//  - order, role ('SENDER' | 'DRIVER')
//  - submit(order): driver bấm "Nhận đơn" (chỉ hiện với đơn PENDING khi role = DRIVER)
//  - onChanged(): gọi khi trạng thái đơn đổi trong màn chi tiết để danh sách cha tải lại
//  - onDelivered(): driver giao xong => cha chuyển sang tab "Đã hoàn thành"
// Chi tiết mở bằng Modal nên không làm mất vị trí cuộn của danh sách (bản cũ thay cả thẻ bằng màn chi tiết).
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { formatCurrency, getStatusColor, getStatusText } from '../../utils/order';
import Order_detail from './Order_detail';

// ✏️ Component thẻ đơn; `role` mặc định là 'DRIVER' nếu màn cha không truyền.
const OrderCard = ({ order, role = 'DRIVER', submit, onChanged, onDelivered }) => {
  // ✏️ State: true thì hiện Modal chi tiết, false thì ẩn.
  const [showDetail, setShowDetail] = useState(false);

  // ✏️ Lấy bộ màu (nền, chấm, chữ) tương ứng với trạng thái đơn để tô huy hiệu trạng thái.
  const currentStatus = getStatusColor(order.status);
  // ✏️ Chỉ driver và đơn đang PENDING (chưa ai nhận) mới được bấm "Nhận đơn"; `!!submit` đảm bảo có hàm nhận đơn.
  const canAccept = role === 'DRIVER' && order.status === 'PENDING' && !!submit;

  return (
    <View style={styles.orderCard}>
      {/* ✏️ Modal chứa màn chi tiết: nằm trên danh sách nên không làm mất vị trí cuộn.
          onRequestClose = nút Back của Android cũng đóng được Modal. */}
      <Modal visible={showDetail} animationType="slide" onRequestClose={() => setShowDetail(false)}>
        <Order_detail
          order={order}
          role={role}
          onClose={() => setShowDetail(false)}
          onChanged={onChanged}
          // ✏️ Driver giao xong: đóng Modal trước, rồi báo cho màn cha (dấu ?. = chỉ gọi nếu có hàm) để chuyển tab.
          onDelivered={() => {
            setShowDetail(false);
            onDelivered?.();
          }}
        />
      </Modal>

      {/* ✏️ Phần đầu thẻ: mã đơn + mã vận đơn bên trái, huy hiệu trạng thái bên phải */}
      <View style={styles.cardHeader}>
        <View style={styles.orderHeaderInfo}>
          <Text style={styles.orderId}>#{order.orderId}</Text>
          <View style={styles.trackingContainer}>
            <Ionicons name="barcode-outline" size={14} color="#64748B" />
            <Text style={styles.tracking} numberOfLines={1}>{order.trackingNumber}</Text>
          </View>
        </View>

        {/* ✏️ Huy hiệu trạng thái: màu lấy từ getStatusColor, chữ tiếng Việt lấy từ getStatusText (utils/order.js) */}
        <View style={[styles.status, { backgroundColor: currentStatus.background }]}>
          <View style={[styles.statusDot, { backgroundColor: currentStatus.dot }]} />
          <Text style={[styles.statusText, { color: currentStatus.text }]}>{getStatusText(order.status)}</Text>
        </View>
      </View>

      {/* ✏️ Phần hàng hoá: có ảnh thì hiện ảnh, không có thì hiện icon hộp làm hình thay thế */}
      <View style={styles.productSection}>
        {order.imageUrl ? (
          <Image source={{ uri: order.imageUrl }} style={styles.orderImage} resizeMode="cover" />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="cube-outline" size={30} color="#94A3B8" />
          </View>
        )}
        <View style={styles.productInfo}>
          <Text style={styles.sectionLabel}>HÀNG HÓA</Text>
          <Text style={styles.productName} numberOfLines={2}>{order.itemDescription || 'Chưa có mô tả hàng hóa'}</Text>
          {/* ✏️ Chỉ hiện nhãn loại container khi đơn có dữ liệu này (!! ép về true/false để tránh render chuỗi rỗng) */}
          {!!order.containerTypes && (
            <View style={styles.productTag}>
              <Ionicons name="cube-outline" size={13} color="#0369A1" />
              <Text style={styles.productTagText} numberOfLines={1}>{order.containerTypes}</Text>
            </View>
          )}
        </View>
      </View>

      <View style={styles.divider} />

      {/* ✏️ 3 dòng thông tin: địa chỉ lấy hàng, địa chỉ giao hàng, SĐT người nhận (thiếu dữ liệu thì hiện chữ mặc định bằng ||) */}
      <View style={styles.infoRow}>
        <View style={styles.infoIcon}>
          <Ionicons name="business-outline" size={18} color="#0369A1" />
        </View>
        <View style={styles.infoText}>
          <Text style={styles.infoLabel}>ĐỊA CHỈ LẤY HÀNG</Text>
          <Text style={styles.infoTitle}>{order.senderAddress || 'Chưa có địa chỉ người gửi'}</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <View style={styles.infoIcon}>
          <Ionicons name="location-outline" size={18} color="#0369A1" />
        </View>
        <View style={styles.infoText}>
          <Text style={styles.infoLabel}>ĐỊA CHỈ GIAO HÀNG</Text>
          <Text style={styles.infoTitle}>{order.recipientAddress || 'Chưa có địa chỉ người nhận'}</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <View style={styles.infoIcon}>
          <Ionicons name="call-outline" size={18} color="#0369A1" />
        </View>
        <View style={styles.infoText}>
          <Text style={styles.infoLabel}>SỐ ĐIỆN THOẠI NGƯỜI NHẬN</Text>
          <Text style={styles.infoTitle}>{order.recipientPhone || 'Chưa có số điện thoại'}</Text>
        </View>
      </View>

      {/* ✏️ Khung phí vận chuyển, formatCurrency đổi số thành dạng tiền dễ đọc */}
      <View style={styles.codBox}>
        <View style={styles.costInfo}>
          <View style={styles.costIcon}>
            <Ionicons name="wallet-outline" size={19} color="#15803D" />
          </View>
          <View style={styles.costTextContainer}>
            <Text style={styles.codLabel}>Chi phí vận chuyển</Text>
            <Text style={styles.costDescription}>Phí giao hàng của đơn</Text>
          </View>
        </View>
        <Text style={styles.codValue}>{formatCurrency(order.payment)}</Text>
      </View>

      {/* ✏️ Nút chính: nếu được phép nhận đơn thì bấm = nhận đơn (submit), ngược lại bấm = mở chi tiết.
          Màu/biểu tượng/chữ cũng đổi theo canAccept. */}
      <TouchableOpacity
        style={[styles.acceptButton, !canAccept && styles.detailButton]}
        onPress={() => (canAccept ? submit(order) : setShowDetail(true))}
        activeOpacity={0.8}
      >
        <Ionicons name={canAccept ? 'checkmark-circle-outline' : 'eye-outline'} size={19} color="#FFFFFF" />
        <Text style={styles.acceptText}>{canAccept ? 'Nhận đơn' : 'Xem chi tiết'}</Text>
        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
      </TouchableOpacity>

      {/* driver vẫn muốn xem chi tiết đơn PENDING trước khi nhận */}
      {canAccept && (
        <TouchableOpacity style={styles.viewOnly} onPress={() => setShowDetail(true)}>
          <Text style={styles.viewOnlyText}>Xem chi tiết</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// ✏️ Xuất component để các màn danh sách (sender/driver) import dùng.
export default OrderCard;

const styles = StyleSheet.create({

  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 2,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E8EEF5',

    shadowColor: '#0F2942',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.06,
    shadowRadius: 6,

    elevation: 2,
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },

  orderHeaderInfo: {
    flex: 1,
  },

  orderId: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F2942',
  },

  trackingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
    gap: 5,
  },

  tracking: {
    fontSize: 11,
    color: '#64748B',
    flexShrink: 1,
  },

  status: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
    flexShrink: 0,
  },

  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },

  statusText: {
    fontSize: 10,
    fontWeight: '700',
  },

  productSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    marginBottom: 3,
  },

  orderImage: {
    width: 76,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },

  imagePlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  productInfo: {
    flex: 1,
    marginLeft: 12,
  },

  sectionLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.7,
    marginBottom: 5,
  },

  productName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F2942',
    lineHeight: 21,
  },

  productTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 6,
    marginTop: 7,
    gap: 4,
  },

  productTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#0369A1',
  },

  divider: {
    height: 1,
    backgroundColor: '#E8EEF5',
    marginVertical: 13,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 13,
  },

  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },

  infoText: {
    flex: 1,
    marginLeft: 10,
    paddingTop: 2,
  },

  infoTitle: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
    color: '#334155',
  },

  infoLabel: {
    marginBottom: 4,
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.4,
  },

  codBox: {
    marginTop: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },

  costInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },

  costIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#DCFCE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 9,
  },

  costTextContainer: {
    flex: 1,
  },

  codLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#166534',
  },

  costDescription: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 3,
  },

  codValue: {
    fontSize: 15,
    fontWeight: '800',
    color: '#15803D',
    flexShrink: 0,
  },

  acceptButton: {
    minHeight: 46,
    marginTop: 12,
    paddingHorizontal: 14,
    borderRadius: 11,
    backgroundColor: '#075985',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },

  detailButton: {
    backgroundColor: '#0F2942',
  },

  acceptText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginRight: 2,
  },

  card: {
    backgroundColor: '#fff',
    padding: 12,
    marginVertical: 8,
    borderRadius: 8,
    elevation: 2,
  },

  noImageText: {
    color: '#888',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  viewOnly: { alignItems: 'center', paddingVertical: 10 },
  viewOnlyText: { color: '#075985', fontSize: 13, fontWeight: '600' },
});
