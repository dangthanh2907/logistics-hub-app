// ✏️ SỬA: Màn hình tab "Lịch sử" của người gửi (SENDER).
// - Tại sao sửa: dùng chung component SenderOrderList với tab Đơn hàng thay vì viết lại danh sách.
// - Cách hoạt động: truyền mode="history" => chỉ hiện các đơn đã kết thúc (DELIVERED hoặc CANCELLED).
import SenderOrderList from '../../components/orders/SenderOrderList';

export default function SenderHistory() {
  return <SenderOrderList mode="history" />;
}
