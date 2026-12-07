// ✏️ MỚI: File tiện ích trung tâm cho đơn hàng (dùng cho cả SENDER và DRIVER).
// - Dùng để làm gì: gom text trạng thái, màu trạng thái, định dạng tiền / ngày giờ, tìm kiếm đơn,
//   và dựng "dòng thời gian hoạt động" từ các mốc thời gian của đơn.
// - Tại sao có: trước đây mỗi màn tự viết lại getStatusText + bảng màu, lại còn SAI
//   (dùng trạng thái PICKING_UP / DELIVERING / COMPLETED không tồn tại ở backend nên driver
//   giao xong mà thu nhập không tăng). Giờ chỉ dùng 1 nguồn duy nhất, khớp đúng trạng thái backend.
// - Cách hoạt động: toàn là hàm thuần (nhận vào -> trả ra, không lưu state, không gọi API)
//   nên rất dễ đọc, dễ test và dùng ở bất kỳ component nào.

// ✏️ Bảng đổi mã trạng thái backend (tiếng Anh, viết hoa) sang chữ hiển thị tiếng Việt.
export const ORDER_STATUS_TEXT = {
  PENDING: 'Đang chờ nhận',
  ASSIGNED: 'Đã nhận đơn',
  ARRIVED_PICKUP: 'Đã đến nơi lấy',
  PICKED_UP: 'Đã lấy hàng',
  ARRIVED_DELIVERY: 'Đã đến nơi giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
};

// ✏️ Lấy chữ hiển thị; nếu gặp trạng thái lạ chưa có trong bảng thì hiện nguyên mã để không bị trống.
export const getStatusText = (status) => ORDER_STATUS_TEXT[status] || status;

// ✏️ Màu mặc định (xám) cho trạng thái không nhận ra.
const DEFAULT_STATUS_COLOR = { background: '#F1F5F9', text: '#475569', dot: '#94A3B8' };

// ✏️ Màu cho từng trạng thái: background = nền nhãn, text = màu chữ, dot = chấm tròn nhỏ.
export const STATUS_COLORS = {
  PENDING: { background: '#FFF7ED', text: '#C2410C', dot: '#F59E0B' },
  ASSIGNED: { background: '#EFF6FF', text: '#1D4ED8', dot: '#3B82F6' },
  ARRIVED_PICKUP: { background: '#F5F3FF', text: '#6D28D9', dot: '#8B5CF6' },
  PICKED_UP: { background: '#ECFEFF', text: '#0E7490', dot: '#06B6D4' },
  ARRIVED_DELIVERY: { background: '#ECFEFF', text: '#0E7490', dot: '#06B6D4' },
  DELIVERED: { background: '#F0FDF4', text: '#15803D', dot: '#22C55E' },
  CANCELLED: { background: '#FEF2F2', text: '#B91C1C', dot: '#EF4444' },
};

// ✏️ Lấy bộ màu theo trạng thái, không có thì dùng màu xám mặc định.
export const getStatusColor = (status) => STATUS_COLORS[status] || DEFAULT_STATUS_COLOR;

// ✏️ Kiểm tra đơn đã kết thúc hay chưa; SenderOrderList dùng để chia tab "Đơn hàng" và "Lịch sử".
// đơn đã kết thúc (không còn thay đổi) => dùng để tách "đang xử lý" và "lịch sử"
export const isFinishedStatus = (status) => status === 'DELIVERED' || status === 'CANCELLED';

// ✏️ Định dạng tiền kiểu Việt Nam, ví dụ 150000 -> "150.000 ₫".
export const formatCurrency = (amount) => {
  // ✏️ Chưa có giá / không phải số thì báo "Chưa xác định" thay vì hiện NaN
  if (amount === undefined || amount === null || amount === '' || isNaN(Number(amount))) {
    return 'Chưa xác định';
  }
  return Number(amount).toLocaleString('vi-VN') + ' ₫';
};

// điểm đánh giá trung bình của tài xế, null/undefined = chưa có đánh giá
export const formatRating = (value) =>
  value === undefined || value === null || isNaN(Number(value)) ? 'Chưa có' : `${Number(value).toFixed(1)} ★`;

// ✏️ Đổi chuỗi ngày giờ từ backend thành dạng dễ đọc "20:33 - 16/11/2026"; trả null nếu không hợp lệ.
// backend trả LocalDateTime dạng "2026-11-16T20:33:07" (không có múi giờ) => new Date() hiểu là giờ máy
export const formatDateTime = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (isNaN(date.getTime())) return null;
  // ✏️ pad: thêm số 0 phía trước cho đủ 2 chữ số (5 -> "05")
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())} - ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

// ✏️ Kiểm tra đơn đang trên đường (dùng để đếm thống kê "đang chạy" ở trang chủ).
// đơn đang được vận chuyển (đã có tài xế, chưa giao xong)
export const isInTransitStatus = (status) =>
  ['ASSIGNED', 'ARRIVED_PICKUP', 'PICKED_UP', 'ARRIVED_DELIVERY'].includes(status);

// ✏️ Đổi Date thành chuỗi gửi cho backend (dùng khi tạo đơn, ví dụ hạn lấy hàng).
// "2026-11-16T20:33:00" theo giờ máy, KHÔNG dùng toISOString() vì nó đổi sang UTC (lệch 7 tiếng khi backend lưu LocalDateTime)
export const toLocalDateTimeString = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
};

// ✏️ Danh sách "mốc thời gian" của 1 đơn: key = tên field trong đơn, title = nội dung hiển thị, icon = biểu tượng Ionicons.
// Backend chưa có bảng thông báo => dựng "hoạt động" từ các mốc thời gian có sẵn trong đơn hàng
const EVENT_DEFS = [
  { key: 'createdAt', title: 'Đơn hàng đã được tạo', icon: 'document-text-outline' },
  { key: 'assignedAt', title: 'Tài xế đã nhận đơn', icon: 'person-outline' },
  { key: 'arrivedPickupAt', title: 'Tài xế đã đến điểm lấy hàng', icon: 'location-outline' },
  { key: 'pickedUpAt', title: 'Đã lấy hàng, đang vận chuyển', icon: 'cube-outline' },
  { key: 'arrivedDeliveryAt', title: 'Tài xế đã đến điểm giao', icon: 'home-outline' },
  { key: 'deliveredAt', title: 'Giao hàng thành công', icon: 'checkmark-done-outline' },
];

// ✏️ Biến danh sách đơn thành danh sách sự kiện phẳng cho màn Thông báo:
// với mỗi đơn, chỉ lấy những mốc đã có giá trị (đã xảy ra), rồi sắp xếp mới nhất lên đầu.
export const buildOrderEvents = (orders) =>
  orders
    // ✏️ flatMap: mỗi đơn cho ra nhiều sự kiện, flatMap gộp tất cả thành 1 mảng duy nhất
    .flatMap((order) =>
      EVENT_DEFS.filter((def) => order[def.key]).map((def) => ({
        id: `${order.orderId}-${def.key}`,
        order,
        title: def.title,
        icon: def.icon,
        time: order[def.key],
      }))
    )
    .sort((a, b) => new Date(b.time) - new Date(a.time));

// ✏️ Trả true nếu đơn khớp từ khoá tìm kiếm (không phân biệt hoa/thường); dùng cho ô tìm kiếm ở sender và driver.
// tìm kiếm đơn theo mã vận đơn, mã đơn, tên/sđt/địa chỉ người nhận, mô tả hàng
export const matchOrderKeyword = (order, keyword) => {
  const key = keyword.trim().toLowerCase();
  // ✏️ Ô tìm kiếm trống => không lọc gì, đơn nào cũng khớp
  if (!key) return true;
  return [
    order.orderId,
    order.trackingNumber,
    order.itemDescription,
    order.recipientName,
    order.recipientPhone,
    order.recipientAddress,
    order.senderAddress,
  ]
    // ✏️ bỏ các field rỗng để String(v) không ra chữ "undefined"/"null"
    .filter((v) => v !== undefined && v !== null)
    .some((v) => String(v).toLowerCase().includes(key));
};
