// ✏️ SỬA: File cấu hình axios dùng chung cho mọi lời gọi API (gắn token, xử lý lỗi 401).
// - Tại sao sửa: ở vòng review trước đã bỏ 1 import không dùng đến (lint báo import thừa) nên
//   chỉ còn 2 import thật sự cần: axios (gọi HTTP) và AsyncStorage (đọc token đã lưu).
// - Cách hoạt động giữ nguyên: request interceptor thêm "Authorization: Bearer <token>",
//   response interceptor gặp 401 thì xoá token và báo AuthContext đăng xuất. Các chú thích cũ bên dưới giữ nguyên.
import axios, { getAdapter } from 'axios';
import { trackRequest } from './requestActivity';
import AsyncStorage from '@react-native-async-storage/async-storage'; // cái này dùng để lưu trữ token và role

// tạo 1 axious client riêng cho app 
// eslint-disable-next-line import/no-named-as-default-member
const axiosClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
});

const defaultAdapter = axiosClient.defaults.adapter;
axiosClient.defaults.adapter = (config) => {
  const send = () => getAdapter(defaultAdapter, config)(config);
  return config.skipGlobalLoading ? send() : trackRequest(send);
};

// AuthContext đăng ký hàm này để khi gặp 401 thì cập nhật state đăng xuất
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};


//hàm này sẽ tham gia vào khi gửi request
axiosClient.interceptors.request.use(async (config) => {  // .interceptors.request dùng để can thiệp vào request trưcos khi gửi đi , 
  // use() dùng để đăng ký 1 hàm sẽ chạy trước request
  // config là 1 cấu hình của request hiện tại và interceptors nhận cònig này để rồi sửa trước khi nó gửi đi
  const token = await AsyncStorage.getItem("userToken"); // lấy token đã cất ra
  if (token) { //nếu có thì thêm vào còn nếu không thì không cần , ví dụ như api/auth thì khôg cần nên không có cũng đc
    config.headers.Authorization = `Bearer ${token}`;
  }
  //console.log('REQUEST HEADERS:', config.headers);
  // console.log("REQUEST URL:", config.url);
  // console.log("AUTH HEADER:", config.headers?.Authorization);
  return config;
})
//hàm này sẽ tham gia vào khi nhận response
axiosClient.interceptors.response.use( //use ở đây nhận 2 đối tượng , 1 là thành công, 2 là thất bại 
  (response) => response, // nếu thành công thì trả response về nơi gọi
  async (error) => { // nếu thất bại thì vào đây
    if (error.response?.status === 401 && !error.config?.url?.includes('auth/login')) { // nếu là lỗi 401 và không phải request  đăng nhập thì mới xử lý
      await AsyncStorage.multiRemove(["userToken", "role"]);
      unauthorizedHandler?.(); // gọi hàm đăng xuất 
    }
    return Promise.reject(error); // hiện thị lỗi
  }
)


export default axiosClient