// ✏️ MỚI: File tiện ích điều hướng dùng chung.
// - Dùng để làm gì: chứa hàm goBackSafe giúp nút "Quay lại" không bao giờ bị kẹt.
// - Tại sao có: nếu mở app trực tiếp vào 1 màn con (reload, deep link) thì không có màn trước
//   để quay lại, gọi router.back() sẽ báo lỗi hoặc không làm gì. Gom vào 1 chỗ để các màn dùng lại.
// - Cách hoạt động: kiểm tra router.canGoBack(); có thì back(), không thì chuyển về '/'.

// ✏️ Hàm nhận vào đối tượng router (lấy từ useRouter của expo-router) rồi quay lại an toàn.
// Quay lại màn trước; nếu không có lịch sử (mở trực tiếp, reload, deep link) thì về '/' để index.jsx tự điều hướng theo role
export function goBackSafe(router) {
  if (router.canGoBack()) {
    router.back();
  } else {
    // ✏️ replace (không phải push) để không chồng thêm màn vào lịch sử điều hướng
    router.replace('/');
  }
}
