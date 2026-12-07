// ✏️ MỚI: File tiện ích kiểm tra dữ liệu nhập (validation) dùng chung.
// - Dùng để làm gì: kiểm tra mật khẩu mạnh, email hợp lệ và lấy câu báo lỗi từ phản hồi của backend.
// - Tại sao có: các màn Đăng ký / Đổi mật khẩu / Quên mật khẩu / Chỉnh sửa thông tin cùng cần các
//   quy tắc này; viết 1 chỗ để quy tắc luôn khớp nhau và khớp backend.
// - Cách hoạt động: các hàm thuần trả true/false (hoặc chuỗi lỗi), dùng regex để kiểm tra mẫu chuỗi.

// ✏️ Mật khẩu mạnh: >= 8 ký tự, có chữ hoa, chữ số và ký tự đặc biệt.
// Cùng quy tắc với backend (UserService.validatePasswordStrength) và màn đăng ký
export const isStrongPassword = (password) =>
  password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password);

// ✏️ Câu hướng dẫn hiển thị dưới ô mật khẩu, trùng với quy tắc ở trên.
export const PASSWORD_RULE_TEXT = 'Tối thiểu 8 ký tự, gồm chữ hoa, chữ số và ký tự đặc biệt.';

// ✏️ Kiểm tra email có dạng "ten@mien.com" (trim bỏ khoảng trắng thừa ở 2 đầu).
export const isValidEmail = (email) => /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(email.trim());

// ✏️ Lấy nội dung lỗi để hiện cho người dùng; không có thì dùng câu dự phòng (fallback).
// lỗi backend có thể là ErrorResponseDTO {message} hoặc chuỗi thuần
export const getApiErrorMessage = (error, fallback) => {
  const data = error?.response?.data;
  // ✏️ Trường hợp 1: backend trả chuỗi thuần => dùng luôn
  if (typeof data === 'string' && data) return data;
  // ✏️ Trường hợp 2: object có message; còn lại (mất mạng, server sập...) dùng fallback
  return data?.message || fallback;
};
