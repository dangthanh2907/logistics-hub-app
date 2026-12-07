// ✏️ SỬA: Màn hình tab "Đơn hàng" của người gửi (SENDER).
// - Tại sao sửa: trước đây logic danh sách nằm rải rác; nay chỉ còn là 1 lớp mỏng,
//   dùng chung component SenderOrderList với tab Lịch sử để không phải viết lại 2 lần.
// - Cách hoạt động: truyền mode="active" => chỉ hiện các đơn chưa kết thúc (chưa giao / chưa huỷ).
import SenderOrderList from '../../components/orders/SenderOrderList';

export default function SenderOrders() {
  return <SenderOrderList mode="active" />;
}
