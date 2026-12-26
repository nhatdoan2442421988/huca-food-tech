# Hướng dẫn đưa App Huca Food lên Cloud 24/7 (Chi phí 0 đồng)

Ứng dụng đã được nâng cấp để chạy **PostgreSQL trên Cloud** (khi có biến `DATABASE_URL`) hoặc **SQLite** (khi chạy trên máy tính cá nhân).

## 3 bước đưa lên mạng chạy 24/7 (mất ~5 phút, 0 đồng):

### Bước 1: Tạo Database PostgreSQL miễn phí trên Neon.tech (hoặc Supabase)
1. Vào **https://neon.tech** → đăng nhập miễn phí bằng Google hoặc GitHub.
2. Tạo 1 Project mới tên `huca-food-tech`.
3. Copy chuỗi kết nối **Connection String** (dạng `postgresql://neondb_owner:...@ep-...neon.tech/neondb?sslmode=require`).

### Bước 2: Đẩy mã nguồn lên GitHub
1. Vào **https://github.com** → tạo 1 Repository mới (Private hay Public đều được), ví dụ `huca-food-tech`.
2. Mở terminal tại thư mục `C:\Users\DELL\.gemini\antigravity\scratch\huca-food-tech` và chạy:
   ```bash
   git init
   git add .
   git commit -m "Huca Food Tech Management App"
   git branch -M main
   git remote add origin https://github.com/<TEN_GITHUB_CUA_ANH>/huca-food-tech.git
   git push -u origin main
   ```

### Bước 3: Deploy lên Render.com (Free)
1. Vào **https://render.com** → đăng nhập bằng GitHub.
2. Chọn **New + → Web Service** → chọn repository `huca-food-tech`.
3. Điền thông số:
   - **Instance Type:** `Free`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
4. Vào mục **Environment Variables** → thêm biến:
   - Key: `DATABASE_URL` → Value: *(dán chuỗi Connection String từ Neon ở Bước 1)*
   - Key: `TOKEN_SECRET` → Value: *(nhập một chuỗi bí mật bất kỳ, ví dụ `huca-food-secret-2027`)*
5. Bấm **Deploy Web Service**. Sau khoảng 2 phút, Render sẽ cấp cho anh 1 đường link cố định vĩnh viễn dạng `https://huca-food-tech.onrender.com` — **tắt máy tính đi thì mọi điện thoại & máy tính khác vẫn đăng nhập và lưu dữ liệu bình thường!**
