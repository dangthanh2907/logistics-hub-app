// ✏️ SỬA: File này là MÀN CHI TIẾT 1 đơn hàng, dùng chung cho cả SENDER (người gửi) và DRIVER (tài xế) qua prop `role`.
// ✏️ Vì sao sửa: bản cũ chỉ dành cho driver; giờ viết lại để sender cũng xem được tiến trình, thông tin tài xế,
// ✏️ huỷ đơn và đánh giá tài xế. Thanh trượt đã được tách sang SwipeConfirm.jsx.
// ✏️ Cách hoạt động:
// ✏️   - DRIVER: thấy nút gọi, nút chỉ đường và thanh trượt 4 bước (ASSIGNED -> ... -> DELIVERED), mỗi bước gọi 1 API PUT.
// ✏️   - SENDER: thấy tiến trình, thông tin tài xế, nút "Huỷ đơn" khi PENDING, và form chấm sao sau khi DELIVERED (PUT /orders/{id}/rate).
// ✏️   - Đơn CANCELLED hiện khối "đã huỷ" thay cho timeline. Cả 2 vai trò đều xem được đánh giá đã gửi.
// ✏️   - Sau mỗi lần gọi API, dữ liệu mới lưu vào state `updated` để giao diện đổi ngay, rồi gọi onChanged để danh sách cha tải lại.
// Chi tiết đơn hàng, dùng chung cho 2 vai trò:
// - DRIVER: thấy thanh trượt để chuyển trạng thái (ASSIGNED -> ... -> DELIVERED)
// - SENDER: chỉ xem tiến trình, có nút "Huỷ đơn" khi đơn còn PENDING, chấm sao tài xế khi đơn DELIVERED
// Props: order, role, onClose, onChanged (gọi để màn cha tải lại danh sách), onDelivered (driver giao xong)
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, ToastAndroid, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axiosClient from '../../api/axiosClient';
import { formatCurrency, formatDateTime, getStatusColor, getStatusText } from '../../utils/order';
import SwipeConfirm from './SwipeConfirm';

// ✏️ Bảng cấu hình các bước của driver: đang ở trạng thái `currentStatus` thì hiện thanh trượt với chữ tương ứng,
// ✏️ trượt xong gọi API `endpoint` và đơn chuyển sang `nextStatus`. Thêm/bớt bước chỉ cần sửa mảng này.
// các bước tài xế phải trượt để xác nhận; endpoint khớp OrderController
const STEP_ACTIONS = [
  { currentStatus: 'ASSIGNED', stepText: 'Bước 2/6: Xác nhận đã đến điểm lấy', title: 'Trượt để xác nhận đã đến nơi lấy', endpoint: 'arrived_pickingup', nextStatus: 'ARRIVED_PICKUP' },
  { currentStatus: 'ARRIVED_PICKUP', stepText: 'Bước 3/6: Xác nhận đã lấy hàng', title: 'Trượt để xác nhận đã lấy hàng', endpoint: 'picked_up', nextStatus: 'PICKED_UP' },
  { currentStatus: 'PICKED_UP', stepText: 'Bước 4/6: Di chuyển đến điểm giao', title: 'Trượt để xác nhận đã đến nơi giao', endpoint: 'arrived_delivery', nextStatus: 'ARRIVED_DELIVERY' },
  { currentStatus: 'ARRIVED_DELIVERY', stepText: 'Bước 5/6: Bàn giao cho người nhận', title: 'Trượt để xác nhận đã giao thành công', endpoint: 'delivered', nextStatus: 'DELIVERED' },
];

// ✏️ Các mốc của "Tiến trình giao hàng" theo thứ tự; timeKey là tên trường thời gian tương ứng trong dữ liệu đơn.
const TIMELINE = [
  { status: 'PENDING', title: 'Đang chờ nhận', timeKey: 'createdAt', desc: 'Hệ thống phân phối tự động' },
  { status: 'ASSIGNED', title: 'Đã nhận đơn', timeKey: 'assignedAt', desc: 'Tài xế tiếp nhận chuyến xe' },
  { status: 'ARRIVED_PICKUP', title: 'Đã đến nơi lấy', timeKey: 'arrivedPickupAt', desc: 'Đã có mặt tại điểm gửi' },
  { status: 'PICKED_UP', title: 'Đã lấy hàng', timeKey: 'pickedUpAt', desc: 'Bắt đầu di chuyển giao hàng' },
  { status: 'ARRIVED_DELIVERY', title: 'Đã đến nơi giao', timeKey: 'arrivedDeliveryAt', desc: 'Liên hệ người nhận để giao' },
  { status: 'DELIVERED', title: 'Đã giao thành công', timeKey: 'deliveredAt', desc: 'Hoàn tất chuyến hàng' },
];

// ✏️ Component màn chi tiết; `order` là đơn từ danh sách, `role` quyết định giao diện cho sender hay driver.
export default function Order_detail({ order, role, onClose, onChanged, onDelivered }) {
  // ✏️ State `updated`: giữ đơn mới nhất sau khi gọi API (đổi trạng thái/huỷ/đánh giá) để giao diện cập nhật ngay.
  // Kết quả cục bộ chỉ có hiệu lực cho đúng `order` lúc lưu; khi danh sách tải lại và cha truyền đơn mới
  // (vd tài xế vừa đổi trạng thái) thì bỏ kết quả cũ để không đè dữ liệu mới từ server.
  const [localUpdate, setLocalUpdate] = useState(null);
  const updated = localUpdate && localUpdate.base === order ? localUpdate.data : null;
  const setUpdated = (data) => setLocalUpdate({ data, base: order });
  // ✏️ State đang huỷ đơn: dùng để khoá nút, tránh bấm nhiều lần.
  const [cancelling, setCancelling] = useState(false);
  // ✏️ 3 state của form đánh giá: số sao, nhận xét, và cờ đang gửi.
  const [rating, setRating] = useState(0); // số sao sender đang chọn (chưa gửi)
  const [ratingComment, setRatingComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  // ✏️ Dữ liệu đang hiển thị: chỉ dùng `updated` nếu nó đúng là của đơn này (so orderId), ngược lại dùng `order` gốc.
  // ✏️ (Đây là chỗ sửa bug: trước đây trạng thái mới có thể áp nhầm sang đơn khác.)
  const current = updated && updated.orderId === order.orderId ? updated : order;
  // ✏️ Đơn đã có đánh giá chưa (rating là null/undefined nghĩa là chưa có).
  const hasRating = current.rating !== undefined && current.rating !== null;
  // ✏️ Chỉ sender, đơn đã giao, có tài xế và chưa đánh giá thì mới được chấm sao.
  const canRate = role === 'SENDER' && current.status === 'DELIVERED' && !!current.driverName && !hasRating;

  const isDriver = role === 'DRIVER';
  // ✏️ Tìm bước thanh trượt phù hợp với trạng thái hiện tại; sender hoặc đơn đã xong/huỷ thì không có (null/undefined).
  const action = isDriver ? STEP_ACTIONS.find((s) => s.currentStatus === current.status) : null;
  // ✏️ Vị trí của trạng thái hiện tại trong timeline (dùng để tô các bước đã hoàn thành); -1 nếu không có (vd CANCELLED).
  const stepIndex = TIMELINE.findIndex((s) => s.status === current.status);
  const isCancelled = current.status === 'CANCELLED';
  const statusColor = getStatusColor(current.status);

  // ✏️ Mở Google Maps chỉ đường tới `address`; encodeURIComponent để địa chỉ có dấu/khoảng trắng không làm hỏng URL.
  // trước khi lấy hàng thì chỉ đường tới điểm lấy, sau đó chỉ đường tới điểm giao
  const openMap = (address) => {
    if (!address) return;
    Linking.openURL(
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`
    ).catch(() => Alert.alert('Lỗi', 'Không thể mở bản đồ'));
  };

  // ✏️ Mở trình quay số của điện thoại với số `phone` (scheme `tel:`).
  const call = (phone) => {
    if (!phone) {
      Alert.alert('Thông báo', 'Số điện thoại không hợp lệ');
      return;
    }
    Linking.openURL(`tel:${phone}`).catch(() => Alert.alert('Lỗi', 'Không thể mở trình quay số điện thoại'));
  };

  // ✏️ Sao chép mã vận đơn vào clipboard; Android có Toast, iOS không có nên dùng Alert để báo.
  const copyTracking = async () => {
    if (!current.trackingNumber) return;
    await Clipboard.setStringAsync(current.trackingNumber);
    if (Platform.OS === 'android') ToastAndroid.show('Đã sao chép mã vận đơn', ToastAndroid.SHORT);
    else Alert.alert('Đã sao chép', current.trackingNumber);
  };

  // gọi khi tài xế trượt đủ 70%
  const confirmStep = async () => {
    if (!action) return;
    try {
      // ✏️ Gọi API đổi trạng thái; backend trả về đơn mới. Nếu không có dữ liệu trả về (??) thì tự đổi status ở app.
      const res = await axiosClient.put(`/orders/${current.orderId}/${action.endpoint}`);
      setUpdated(res.data ?? { ...current, status: action.nextStatus });
      // ✏️ Giao xong: báo cho màn cha (để chuyển sang tab "Đã hoàn thành").
      if (action.nextStatus === 'DELIVERED') {
        Alert.alert('Thành công', 'Đơn hàng đã được giao thành công!');
        onDelivered?.();
      }
      onChanged?.();
    } catch (error) {
      Alert.alert('Không thể cập nhật trạng thái', error.response?.data?.message || 'Vui lòng kiểm tra lại kết nối!');
    }
  };

  // ✏️ Gửi đánh giá của sender: bắt buộc chọn ít nhất 1 sao và không gửi lặp khi đang gửi.
  const submitRating = async () => {
    if (rating < 1 || submittingRating) return;
    setSubmittingRating(true);
    try {
      // ✏️ PUT /orders/{id}/rate với số sao + nhận xét (trim bỏ khoảng trắng thừa); xong thì lưu đơn mới để hiện đánh giá.
      const res = await axiosClient.put(`/orders/${current.orderId}/rate`, { rating, comment: ratingComment.trim() }, { skipGlobalLoading: true });
      setUpdated(res.data ?? { ...current, rating, ratingComment: ratingComment.trim() });
      Alert.alert('Cảm ơn bạn!', 'Đánh giá của bạn đã được ghi nhận.');
      onChanged?.();
    } catch (error) {
      Alert.alert('Không thể gửi đánh giá', error.response?.data?.message || 'Vui lòng thử lại!');
    } finally {
      // ✏️ finally chạy dù thành công hay lỗi: luôn mở khoá nút gửi.
      setSubmittingRating(false);
    }
  };

  // ✏️ Sender huỷ đơn: hỏi xác nhận trước, đồng ý mới gọi API PUT /orders/{id}/cancel.
  const cancelOrder = () => {
    Alert.alert('Huỷ đơn hàng', 'Bạn có chắc chắn muốn huỷ đơn này?', [
      { text: 'Không', style: 'cancel' },
      {
        text: 'Huỷ đơn',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const res = await axiosClient.put(`/orders/${current.orderId}/cancel`);
            setUpdated(res.data ?? { ...current, status: 'CANCELLED' });
            onChanged?.();
          } catch (error) {
            Alert.alert('Không thể huỷ đơn', error.response?.data?.message || 'Vui lòng thử lại!');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  // ✏️ Giao diện: SafeAreaView tránh tai thỏ/thanh điều hướng; bên trong là header, phần cuộn, và thanh hành động dưới cùng.
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* ✏️ Header: nút quay lại gọi onClose (card sẽ đóng Modal) */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={onClose}>
          <Ionicons name="arrow-back" size={24} color="#0B1C30" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chi tiết đơn hàng</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Tóm tắt */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderTitle}>Đơn hàng #{current.orderId}</Text>
              <TouchableOpacity style={styles.trackingRow} onPress={copyTracking}>
                <Text style={styles.label}>Mã vận đơn: {current.trackingNumber}</Text>
                <Ionicons name="copy-outline" size={15} color="#00193C" />
              </TouchableOpacity>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusColor.background }]}>
              <View style={[styles.statusDot, { backgroundColor: statusColor.dot }]} />
              <Text style={[styles.statusBadgeText, { color: statusColor.text }]}>{getStatusText(current.status)}</Text>
            </View>
          </View>
          <View style={styles.infoLine}>
            <Ionicons name="time-outline" size={16} color="#44474F" />
            <Text style={styles.smallText}>Tạo lúc: {formatDateTime(current.createdAt) || '—'}</Text>
          </View>
          {/* ✏️ Chỉ hiện hạn lấy hàng khi đơn có thiết lập */}
          {current.pickupDeadline ? (
            <View style={styles.infoLine}>
              <Ionicons name="alarm-outline" size={16} color="#BA1A1A" />
              <Text style={styles.smallText}>Hạn lấy hàng: {formatDateTime(current.pickupDeadline)}</Text>
            </View>
          ) : null}
        </View>

        {/* Người gửi */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.titleRow}>
              <View style={styles.iconBox}>
                <Ionicons name="business-outline" size={18} color="#00193C" />
              </View>
              <View>
                <Text style={styles.sectionTitle}>Thông tin người gửi</Text>
                <Text style={styles.sectionSubtitle}>Điểm lấy hàng</Text>
              </View>
            </View>
            {/* ✏️ Chỉ DRIVER mới có nút gọi người gửi */}
            {isDriver && (
              <TouchableOpacity style={styles.callButton} onPress={() => call(current.senderPhone)}>
                <Ionicons name="call" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.sectionContent}>
            <Text style={styles.personName}>{current.senderName}</Text>
            <Text style={styles.secondaryText}>SĐT: {current.senderPhone}</Text>
            <View style={styles.addressRow}>
              <Ionicons name="location" size={18} color="#00193C" />
              <Text style={styles.addressText}>{current.senderAddress}</Text>
            </View>
            {/* ✏️ DRIVER: chỉ đường tới điểm lấy hàng (địa chỉ người gửi) */}
            {isDriver && (
              <TouchableOpacity style={styles.directionButton} onPress={() => openMap(current.senderAddress)}>
                <Ionicons name="navigate-outline" size={16} color="#00193C" />
                <Text style={styles.directionText}>Chỉ đường đến điểm lấy</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Người nhận */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.titleRow}>
              <View style={[styles.iconBox, { backgroundColor: '#E5F7FF' }]}>
                <Ionicons name="person-outline" size={18} color="#006591" />
              </View>
              <View>
                <Text style={styles.sectionTitle}>Thông tin người nhận</Text>
                <Text style={styles.sectionSubtitle}>Điểm giao hàng</Text>
              </View>
            </View>
            {/* ✏️ Nút gọi người nhận */}
            <TouchableOpacity style={styles.callButton} onPress={() => call(current.recipientPhone)}>
              <Ionicons name="call" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.sectionContent}>
            <Text style={styles.personName}>{current.recipientName}</Text>
            <Text style={styles.secondaryText}>SĐT: {current.recipientPhone}</Text>
            <View style={styles.addressRow}>
              <Ionicons name="home" size={18} color="#006591" />
              <Text style={styles.addressText}>{current.recipientAddress}</Text>
            </View>
            {!!current.note && (
              <View style={styles.noteBox}>
                <Ionicons name="information-circle-outline" size={18} color="#006591" />
                <Text style={styles.noteText}>
                  <Text style={styles.noteTitle}>Ghi chú: </Text>
                  {current.note}
                </Text>
              </View>
            )}
            {/* ✏️ DRIVER: chỉ đường tới điểm giao. Bug đã sửa: trước đây nút này mở nhầm địa chỉ người gửi,
                giờ truyền đúng recipientAddress. */}
            {isDriver && (
              <TouchableOpacity style={styles.directionButton} onPress={() => openMap(current.recipientAddress)}>
                <Ionicons name="navigate-outline" size={16} color="#00193C" />
                <Text style={styles.directionText}>Chỉ đường đến điểm giao</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Kiện hàng */}
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <View style={styles.iconBox}>
              <Ionicons name="cube-outline" size={18} color="#00193C" />
            </View>
            <Text style={styles.sectionTitle}>Thông tin kiện hàng</Text>
          </View>

          {current.imageUrl ? <Image source={{ uri: current.imageUrl }} style={styles.image} resizeMode="cover" /> : null}

          <View style={styles.sealBox}>
            <Text style={styles.sealText}>SEAL: {current.sealNumber || '—'}</Text>
          </View>

          <View style={styles.packageGrid}>
            <View style={styles.packageItem}>
              <Text style={styles.packageLabel}>Tên hàng</Text>
              <Text style={styles.packageValue}>{current.itemDescription || '—'}</Text>
            </View>
            <View style={styles.packageItem}>
              <Text style={styles.packageLabel}>Khối lượng</Text>
              <Text style={styles.packageValue}>{current.weight ? `${current.weight} tấn` : '—'}</Text>
            </View>
          </View>
          <View style={styles.packageGrid}>
            <View style={styles.packageItem}>
              <Text style={styles.packageLabel}>Quy cách cont</Text>
              <Text style={styles.packageValue}>{current.containerTypes || '—'}</Text>
            </View>
            <View style={styles.packageItem}>
              <Text style={styles.packageLabel}>Cước vận tải</Text>
              <Text style={styles.packageValue}>{formatCurrency(current.payment)}</Text>
            </View>
          </View>

          {/* sender muốn biết tài xế nào đang chở */}
          {!isDriver && current.driverName ? (
            <View style={styles.driverBox}>
              <Ionicons name="person-circle-outline" size={22} color="#006591" />
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={styles.packageLabel}>Tài xế phụ trách</Text>
                <Text style={styles.packageValue}>{current.driverName}</Text>
              </View>
              <TouchableOpacity style={styles.callButton} onPress={() => call(current.driverPhone)}>
                <Ionicons name="call" size={19} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>

        {/* Đánh giá tài xế: sender chấm sao khi đơn đã giao; cả 2 bên xem lại đánh giá đã gửi */}
        {/* ✏️ Khối đánh giá chỉ hiện khi sender được phép chấm (canRate) hoặc đã có đánh giá (hasRating) */}
        {(canRate || hasRating) && (
          <View style={styles.card}>
            <View style={styles.titleRow}>
              <View style={[styles.iconBox, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="star" size={18} color="#D97706" />
              </View>
              <Text style={styles.sectionTitle}>{isDriver ? 'Đánh giá từ người gửi' : 'Đánh giá tài xế'}</Text>
            </View>
            {/* ✏️ Đã có đánh giá => chỉ hiển thị (sao không bấm được, cả 2 vai trò đều thấy).
                Chưa có => form chấm sao + nhận xét + nút gửi (chỉ sender tới được nhánh này). */}
            {hasRating ? (
              <View style={styles.ratingResult}>
                <StarRow value={current.rating} size={26} />
                {!!current.ratingComment && <Text style={styles.ratingComment}>“{current.ratingComment}”</Text>}
                {!!current.ratedAt && <Text style={styles.stepDesc}>{formatDateTime(current.ratedAt)}</Text>}
              </View>
            ) : (
              <View style={styles.ratingResult}>
                <Text style={styles.smallText}>Bạn hài lòng với chuyến giao của {current.driverName}?</Text>
                {/* ✏️ Có onChange => các ngôi sao bấm được để chọn số sao */}
                <StarRow value={rating} size={34} onChange={setRating} />
                <TextInput
                  style={styles.ratingInput}
                  value={ratingComment}
                  onChangeText={setRatingComment}
                  placeholder="Nhận xét thêm (không bắt buộc)"
                  placeholderTextColor="#94A3B8"
                  maxLength={500}
                  multiline
                  textAlignVertical="top"
                />
                {/* ✏️ Nút gửi bị khoá/mờ khi chưa chọn sao hoặc đang gửi; đang gửi thì hiện vòng xoay */}
                <TouchableOpacity
                  style={[styles.rateButton, (rating === 0 || submittingRating) && { opacity: 0.5 }]}
                  disabled={rating === 0 || submittingRating}
                  onPress={submitRating}
                >
                  {submittingRating ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.rateButtonText}>Gửi đánh giá</Text>}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* Tiến trình */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.titleRow}>
              <View style={styles.iconBox}>
                <Ionicons name="git-branch-outline" size={18} color="#00193C" />
              </View>
              <Text style={styles.sectionTitle}>Tiến trình giao hàng</Text>
            </View>
            {/* ✏️ Huy hiệu "bước x / tổng"; ẩn khi đơn đã huỷ */}
            {!isCancelled && (
              <View style={styles.stepBadge}>
                <Text style={styles.stepBadgeText}>
                  {Math.max(1, stepIndex + 1)} / {TIMELINE.length}
                </Text>
              </View>
            )}
          </View>

          {/* ✏️ Đơn huỷ => hiện khối "đã huỷ"; còn lại => vẽ timeline từ mảng TIMELINE */}
          {isCancelled ? (
            <View style={styles.cancelledBox}>
              <Ionicons name="close-circle" size={20} color="#B91C1C" />
              <Text style={styles.cancelledText}>Đơn hàng đã bị huỷ</Text>
            </View>
          ) : (
            TIMELINE.map((step, index) => {
              // ✏️ Bước đã hoàn thành = nằm ở hoặc trước trạng thái hiện tại; time là thời điểm bước đó xảy ra.
              const complete = index <= stepIndex;
              const time = formatDateTime(current[step.timeKey]);
              return (
                <View key={step.status} style={styles.stepContainer}>
                  {/* ✏️ Đường nối giữa các chấm (không vẽ sau bước cuối), tô đậm nếu bước đó đã qua */}
                  {index !== TIMELINE.length - 1 && <View style={[styles.line, index < stepIndex && styles.lineComplete]} />}
                  <View style={[styles.circle, complete && styles.circleComplete]}>
                    {complete ? <Text style={styles.check}>✓</Text> : <Text style={styles.number}>{index + 1}</Text>}
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={[styles.stepTitle, index === stepIndex && styles.stepTitleActive]}>{step.title}</Text>
                    <Text style={styles.stepDesc}>
                      {complete ? (time ? `${time} • ${step.desc}` : step.desc) : 'Chưa thực hiện'}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Hành động dưới cùng */}
      {/* ✏️ DRIVER: còn bước tiếp theo (action) thì hiện thanh trượt; hết bước thì hiện "đã hoàn thành/đã huỷ".
          key={current.status} làm thanh trượt được tạo mới mỗi khi đổi trạng thái (nút trượt về vị trí đầu). */}
      {isDriver && (
        <View style={styles.bottomAction}>
          {action ? (
            <>
              <Text style={styles.sliderStep}>{action.stepText}</Text>
              <SwipeConfirm key={current.status} title={action.title} onConfirm={confirmStep} />
            </>
          ) : (
            <View style={styles.doneBar}>
              <Text style={styles.doneText}>{isCancelled ? 'Đơn hàng đã bị huỷ' : 'Đơn hàng đã hoàn thành'}</Text>
            </View>
          )}
        </View>
      )}

      {/* ✏️ SENDER: chỉ được huỷ khi đơn còn PENDING (chưa có tài xế nhận) */}
      {!isDriver && current.status === 'PENDING' && (
        <View style={styles.bottomAction}>
          <TouchableOpacity style={[styles.cancelButton, cancelling && { opacity: 0.6 }]} disabled={cancelling} onPress={cancelOrder}>
            <Ionicons name="close-circle-outline" size={20} color="#93000A" />
            <Text style={styles.cancelButtonText}>{cancelling ? 'Đang huỷ...' : 'Huỷ đơn hàng'}</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

// ✏️ Component nhỏ vẽ 5 ngôi sao: sao đầy nếu n <= value, rỗng nếu không.
// hàng 5 ngôi sao; có onChange thì bấm được để chọn, không có thì chỉ hiển thị
function StarRow({ value, size, onChange }) {
  return (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Ionicons name={n <= value ? 'star' : 'star-outline'} size={size} color="#F59E0B" />;
        return onChange ? (
          <TouchableOpacity key={n} onPress={() => onChange(n)} hitSlop={4} accessibilityLabel={`${n} sao`}>
            {icon}
          </TouchableOpacity>
        ) : (
          <View key={n}>{icon}</View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ratingResult: { marginTop: 12, gap: 10 },
  starRow: { flexDirection: 'row', gap: 6 },
  ratingComment: { fontSize: 13, color: '#0B1C30', fontStyle: 'italic', lineHeight: 19 },
  ratingInput: { minHeight: 70, borderWidth: 1, borderColor: '#D9E4F2', borderRadius: 10, padding: 10, fontSize: 13, color: '#0B1C30' },
  rateButton: { height: 46, borderRadius: 11, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center' },
  rateButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  safeArea: { flex: 1, backgroundColor: '#F8F9FF' },
  header: { height: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#EFF4FF' },
  backButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '700', color: '#0B1C30', marginLeft: 4 },
  scrollContent: { padding: 16, paddingBottom: 130 },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, marginBottom: 14,
    shadowColor: '#0F2E5A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  orderTitle: { fontSize: 20, fontWeight: '700', color: '#0B1C30' },
  trackingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 7, gap: 5 },
  label: { fontSize: 12, color: '#44474F' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  statusDot: { width: 9, height: 9, borderRadius: 5, marginRight: 5 },
  statusBadgeText: { fontSize: 12, fontWeight: '600' },
  infoLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 12 },
  smallText: { fontSize: 12, color: '#44474F' },
  iconBox: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#DCE9FF', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#0B1C30' },
  sectionSubtitle: { fontSize: 12, color: '#747780', marginTop: 2 },
  sectionContent: { paddingLeft: 41, marginTop: 12 },
  personName: { fontSize: 16, fontWeight: '600', color: '#0B1C30' },
  secondaryText: { fontSize: 12, color: '#44474F', marginTop: 4 },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 9 },
  addressText: { flex: 1, fontSize: 13, lineHeight: 19, color: '#44474F', marginLeft: 7 },
  callButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#00193C', alignItems: 'center', justifyContent: 'center' },
  directionButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#E5EEFF', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, marginTop: 10 },
  directionText: { fontSize: 11, fontWeight: '600', color: '#00193C', marginLeft: 5 },
  noteBox: { flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#EFF4FF', borderRadius: 9, padding: 10, marginTop: 12 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 17, color: '#0B1C30', marginLeft: 6 },
  noteTitle: { fontWeight: '700', color: '#006591' },
  image: { width: '100%', height: 160, borderRadius: 10, marginTop: 12, backgroundColor: '#F1F5F9' },
  sealBox: { marginTop: 14, backgroundColor: '#0F2E5A', borderRadius: 12, padding: 14 },
  sealText: { fontSize: 18, fontWeight: '700', color: '#D7E3FF', letterSpacing: 1 },
  packageGrid: { flexDirection: 'row', gap: 8, marginTop: 10 },
  packageItem: { flex: 1, backgroundColor: '#EFF4FF', borderRadius: 8, padding: 10 },
  packageLabel: { fontSize: 10, color: '#44474F' },
  packageValue: { fontSize: 12, fontWeight: '600', color: '#0B1C30', marginTop: 3 },
  driverBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E5F7FF', borderRadius: 10, padding: 10, marginTop: 10 },
  stepBadge: { backgroundColor: '#D3E4FE', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 12 },
  stepBadgeText: { fontSize: 11, fontWeight: '700', color: '#006591' },
  cancelledBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF2F2', borderRadius: 10, padding: 12, marginTop: 14 },
  cancelledText: { color: '#B91C1C', fontWeight: '600' },
  stepContainer: { flexDirection: 'row', position: 'relative', minHeight: 64, marginTop: 4 },
  line: { position: 'absolute', top: 26, left: 13, width: 2, bottom: -2, backgroundColor: '#DCE9FF', zIndex: 1 },
  lineComplete: { backgroundColor: '#006591' },
  circle: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#EFF4FF', borderWidth: 2, borderColor: '#B4C8E5', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  circleComplete: { backgroundColor: '#006591', borderColor: '#006591' },
  check: { fontSize: 14, color: '#FFFFFF', fontWeight: 'bold' },
  number: { fontSize: 12, fontWeight: '600', color: '#747780' },
  stepContent: { flex: 1, marginLeft: 12, paddingTop: 3, paddingBottom: 20 },
  stepTitle: { fontSize: 14, fontWeight: '600', color: '#44474F' },
  stepTitleActive: { color: '#006591', fontWeight: '700' },
  stepDesc: { fontSize: 11, color: '#747780', marginTop: 3 },
  bottomAction: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#F8F9FF', paddingHorizontal: 16, paddingTop: 9, paddingBottom: 12,
    shadowColor: '#0F2E5A', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 10,
  },
  sliderStep: { fontSize: 10, fontWeight: '700', color: '#006591', marginBottom: 7 },
  doneBar: { height: 56, borderRadius: 28, backgroundColor: '#E0F2FE', alignItems: 'center', justifyContent: 'center' },
  doneText: { fontSize: 13, fontWeight: '600', color: '#006591' },
  cancelButton: { height: 48, borderRadius: 11, backgroundColor: '#FFDAD6', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  cancelButtonText: { fontSize: 14, fontWeight: '600', color: '#93000A' },
});
