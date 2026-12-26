# Công nghệ – Edu đưa đi

- **Frontend:** Next.js (TypeScript, Tailwind), xuất trang tĩnh. **Backend:** FastAPI (Python), tối ưu điểm bằng MILP (`scipy`). **DB:** Cloud Firestore, chỉ đọc.
- **Google Tech:** Cloud Firestore (dữ liệu hoạt động), Firebase Hosting (frontend), Cloud Run (backend, nhận `/api/**` từ Hosting), Gemini API (ước lượng công sức).
- **Dữ liệu:** hoạt động iCTSV (kèm tiêu chí, điểm, hạn) lưu trên Firestore; khung ĐRL trong `backend/data/criteria.json`; lựa chọn của sinh viên chỉ nằm trong trình duyệt, máy chủ không lưu.
- **AI:** chỉ gọi ở bước gợi ý hoạt động (`/suggestions`) để ước lượng công sức 1–5 cho 10 hoạt động đầu bằng Gemini API, gói miễn phí. AI không tính điểm, không chọn tiêu chí.
