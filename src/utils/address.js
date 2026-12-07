// ✏️ MỚI: File tiện ích xử lý địa chỉ, dùng chung cho các màn tạo đơn / hồ sơ.
// - Dùng để làm gì: chuyển đổi địa chỉ giữa 2 dạng: chuỗi (backend lưu) <-> object (AddressPicker dùng).
// - Tại sao có: bản cũ mỗi màn tự cắt chuỗi, dễ lỗi (địa chỉ mặc định hiển thị thiếu, bị null/undefined
//   làm .trim() crash). Gom lại để mọi nơi xử lý giống nhau.
// - Cách hoạt động: parseAddress tách chuỗi theo dấu phẩy; formatAddress ghép lại; isAddressComplete kiểm tra đủ 3 phần.
// Địa chỉ lưu ở backend dạng 1 chuỗi "chi tiết, phường/xã, tỉnh/thành phố".
// AddressPicker làm việc với object { province, ward, addressDetail } => 2 hàm chuyển đổi qua lại.

// ✏️ Địa chỉ rỗng ban đầu, dùng làm giá trị khởi tạo cho AddressPicker.
export const EMPTY_ADDRESS = { province: '', ward: '', addressDetail: '' };

// ✏️ Chuỗi -> object. Ví dụ "12 Lê Lợi, Bến Nghé, TP.HCM" -> { addressDetail, ward, province }.
// chi tiết có thể chứa dấu phẩy nên lấy 2 phần tử cuối làm xã/tỉnh
export const parseAddress = (text) => {
  // ✏️ (text || '') phòng trường hợp text là null/undefined; filter(Boolean) bỏ phần rỗng
  const parts = (text || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3) {
    return { addressDetail: parts.slice(0, -2).join(', '), ward: parts[parts.length - 2], province: parts[parts.length - 1] };
  }
  // ✏️ Chuỗi quá ngắn (< 3 phần) không đủ xã/tỉnh => giữ nguyên làm chi tiết, để người dùng chọn lại xã/tỉnh
  return { addressDetail: parts.join(', '), ward: '', province: '' };
};

// ✏️ Object -> chuỗi để gửi lên backend.
export const formatAddress = (value) => `${value.addressDetail.trim()}, ${value.ward}, ${value.province}`;

// ✏️ Kiểm tra đã chọn đủ tỉnh, xã và nhập chi tiết chưa (dấu ?. tránh crash khi value là null).
export const isAddressComplete = (value) => !!(value?.province && value?.ward && value?.addressDetail?.trim());
