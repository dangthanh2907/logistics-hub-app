// ✏️ SỬA: Hook lấy chế độ sáng/tối (light/dark), bản riêng cho nền tảng WEB.
// - Tại sao sửa: bản cũ dùng useEffect + setState để biết "đã hydrate chưa", bị lint báo lỗi
//   (setState trong effect gây render thừa). Nay dùng useSyncExternalStore cho gọn và đúng chuẩn React.
// - Cách hoạt động: khi render phía server / lúc hydrate, hasHydrated = false => luôn trả 'light'
//   để HTML khớp với client; sau khi chạy ở client, hasHydrated = true => trả chế độ thật của thiết bị.
import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// ✏️ Hàm đăng ký "nguồn ngoài": ở đây không có gì thay đổi theo thời gian nên không làm gì (trả hàm huỷ rỗng).
const subscribe = () => () => {};

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web.
 * useSyncExternalStore trả false khi render server/hydrate và true sau đó, không cần useEffect + setState.
 */
export function useColorScheme() {
  // ✏️ 3 tham số: subscribe; giá trị ở client (true); giá trị ở server/hydrate (false)
  const hasHydrated = useSyncExternalStore(subscribe, () => true, () => false);
  const colorScheme = useRNColorScheme();

  // ✏️ Chưa hydrate thì tạm dùng 'light' (bên dưới) để tránh lệch giao diện giữa server và client
  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
