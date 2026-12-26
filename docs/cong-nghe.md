# Phương án kỹ thuật – Edu đưa đi

- **Công nghệ:** Frontend Next.js (TypeScript, Tailwind), xuất trang tĩnh lên Firebase Hosting; backend FastAPI (Python) trên Cloud Run, nhận `/api/**` từ Hosting; tối ưu điểm bằng MILP (`scipy.optimize.milp`). Google Tech: Cloud Firestore, Firebase Hosting, Cloud Run, Gemini API. So với Idea Proposal: thay Vercel/Supabase/PostgreSQL bằng Firebase/Cloud Run/Firestore, thay Qwen bằng Gemini.
- **Dữ liệu lưu ở đâu:** danh sách hoạt động iCTSV trên Cloud Firestore (chỉ đọc, lưu đệm trong bộ nhớ backend), kèm bản sao `backend/data/activities.json` cho chế độ trình diễn; khung ĐRL (mục, tiêu chí, trần) trong `backend/data/criteria.json`; lựa chọn của sinh viên chỉ nằm trong trình duyệt, máy chủ không lưu.
- **AI ở bước nào:** chỉ ở bước gợi ý (`POST /suggestions`): Gemini API (gói miễn phí) ước lượng công sức 1–5 kèm lý do cho tối đa 10 hoạt động. Điểm và tiêu chí do thuật toán MILP tính, không dùng AI.
- **Kiểm tra kết quả:** bộ tối ưu được đối chiếu với phương pháp vét cạn bằng pytest; đầu ra của Gemini được kiểm tra bằng Pydantic, sai định dạng hoặc quá 10 giây thì hiển thị “Chưa đánh giá”; giao diện ghi nhãn nội dung do AI ước lượng.
- **Hiện trạng:** hoạt động hiện chưa có tiêu chí và điểm (cần trích từ mô tả iCTSV), khung ĐRL đang là dữ liệu mẫu; nếu chưa triển khai được Cloud Run thì chạy backend trên máy demo.
