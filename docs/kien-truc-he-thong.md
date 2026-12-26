# TÀI LIỆU KIẾN TRÚC HỆ THỐNG

**Công cụ tối ưu hoá điểm rèn luyện cho sinh viên Đại học Bách khoa Hà Nội**

Đội "Edu đưa đi" – MiniHack 2026 · Phiên bản 1.3 · Ngày 26/12/2026

> Thay đổi so với 1.0: sửa quy tắc tính điểm (mỗi tiêu chí chỉ nhận một hoạt động); thêm mục 2.2 (dữ liệu lưu ở đâu), 2.3 (AI được gọi ở bước nào), 15 (các quyết định đã chốt); chuyển triển khai từ Vercel sang Firebase Hosting và Cloud Run; tiêu chí và hạn minh chứng lấy từ mô tả hoạt động trên iCTSV.
>
> Thay đổi ở 1.3: thay Qwen bằng Gemini API (gói miễn phí) cho bước ước lượng công sức.

## 1. Giới thiệu

### 1.1. Mục đích tài liệu

Tài liệu này mô tả kiến trúc tổng thể, các thành phần, luồng dữ liệu, thuật toán và các nguyên tắc an toàn của công cụ tối ưu hoá điểm rèn luyện (ĐRL). Tài liệu giúp các thành viên trong đội, ban giám khảo và người tiếp nhận về sau nắm được cách hệ thống được tổ chức và vận hành.

### 1.2. Bài toán

Mỗi hoạt động ngoại khoá mà sinh viên đã tham gia có thể được ghi nhận vào một trong nhiều tiêu chí ĐRL (thường 3–4 tiêu chí), nhưng chỉ được tính cho một. Mỗi tiêu chí chỉ nhận **một** hoạt động: nếu hai hoạt động cùng được xếp vào một tiêu chí thì chỉ một hoạt động được tính, hoạt động còn lại bị **trùng** và mất công. Các tiêu chí trong cùng một mục được cộng dồn nhưng không vượt quá điểm trần của mục.

Xếp tay rất dễ bị trùng hoặc bị "tràn" ở mục đã đầy trong khi mục khác còn thiếu. Ngoài ra, chuyển hoạt động A sang tiêu chí khác có thể nhường chỗ cho hoạt động B, nhưng phải dò tay mới thấy. Hệ thống tự động phân bổ các hoạt động vào tiêu chí sao cho tổng điểm cao nhất.

### 1.3. Phạm vi

Chức năng cốt lõi gồm ba bước: sinh viên chọn các hoạt động đã hoàn thành (chỉ từ danh sách iCTSV), nhấn "Xếp điểm", và hệ thống hiển thị tổng điểm tối ưu, tiêu chí được chọn cho từng hoạt động và các mục đã đạt mức tối đa. Chức năng bổ trợ: gợi ý các hoạt động nên tham gia, xếp hạng theo số điểm còn có thể nhận trên mức công sức ước lượng.

Hệ thống **không** phải là hệ thống chính thức của nhà trường, không có chức năng đăng nhập và không thu thập thông tin tài khoản của sinh viên.

## 2. Tổng quan kiến trúc

Hệ thống gồm hai dự án độc lập: giao diện người dùng (frontend) và dịch vụ xử lý (backend), giao tiếp qua HTTP với định dạng JSON. Backend đọc dữ liệu hoạt động từ Firestore hoặc từ tệp JSON lưu sẵn (chế độ trình diễn), và chỉ gọi mô hình ngôn ngữ Gemini để ước lượng mức công sức.

```
Trình duyệt (điện thoại / máy tính)
   │
   ▼
Firebase Hosting: frontend Next.js tĩnh (lib/api.ts)
   │  /api/** (HTTP/JSON, cùng tên miền)
   ▼
Cloud Run: backend FastAPI, Python (optimizer MILP)
   ├──► Firestore (chỉ đọc)
   ├──► Tệp JSON (khi DEMO_MODE)
   └──► Gemini API (chỉ ước lượng công sức, chỉ ở /suggestions)
```

### 2.1. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS |
| Backend | FastAPI, Python 3.12 |
| Cơ sở dữ liệu | Cloud Firestore (Firebase), chỉ đọc |
| Công nghệ Google | Cloud Firestore (danh sách hoạt động), Firebase Hosting (frontend), Cloud Run (backend), Gemini API (ước lượng công sức) |
| Bộ tối ưu | `scipy.optimize.milp` (bộ giải HiGHS) |
| Trí tuệ nhân tạo | Gemini API (gói miễn phí, khoá từ Google AI Studio) qua điểm cuối tương thích chuẩn OpenAI, chỉ dùng để ước lượng công sức; mô hình mặc định `gemini-flash-lite-latest` |
| Kiểm thử | pytest (backend), Vitest (frontend) |
| Triển khai | Frontend trên Firebase Hosting, backend trên Cloud Run; Hosting chuyển `/api/**` sang Cloud Run |

Proposal ban đầu ghi PostgreSQL/Supabase. Đội đã chuyển sang Firestore; hệ thống không dùng PostgreSQL, Supabase hay Docker.

### 2.2. Dữ liệu lưu ở đâu

| Dữ liệu | Nơi lưu | Ai ghi |
|---|---|---|
| Hoạt động iCTSV (tên, thời gian, địa điểm, hạn đăng ký, hạn nộp minh chứng, các tiêu chí và số điểm do iCTSV công bố) | Firestore, bộ sưu tập `activities`; bản sao `backend/data/activities.json` cho chế độ trình diễn | Đội nhập ngoài ứng dụng. Ứng dụng chỉ đọc. |
| Khung ĐRL (mục, tiêu chí, điểm trần) | Chỉ trong `backend/data/criteria.json`, không lưu trên Firestore | Đội nhập tay |
| Sinh viên mẫu | `backend/data/student.json` | Đội nhập tay |
| Các hoạt động sinh viên chọn | Chỉ trong trình duyệt (trạng thái của frontend), gửi kèm mỗi yêu cầu | Sinh viên |
| Bộ nhớ đệm | Bộ nhớ tiến trình backend | Backend |

Không có dữ liệu nào của sinh viên được lưu trên máy chủ.

### 2.3. AI được gọi ở bước nào

AI chỉ được gọi ở **một** bước: chức năng gợi ý (`POST /suggestions`, tệp `effort.py`).

1. Bộ tối ưu (không dùng AI) tính điểm tăng thêm của mọi hoạt động còn hạn đăng ký.
2. Mười hoạt động có điểm tăng thêm cao nhất được gửi đến Gemini, mỗi hoạt động một lời gọi, thời gian chờ tối đa 10 giây, kết quả được lưu đệm.
3. Gemini trả về `{effort: 1–5, reason}`, được kiểm tra bằng Pydantic.
4. Gợi ý được xếp hạng theo điểm tăng thêm chia cho công sức.

Các tuyến `/optimize`, `/activities`, `/criteria`, `/student` không gọi AI. AI không tính điểm và không chọn tiêu chí. Khi chưa cấu hình khoá, vượt giới hạn của gói miễn phí, quá thời gian chờ hoặc kết quả sai định dạng, giao diện hiển thị "Chưa đánh giá" và hệ thống vẫn hoạt động bình thường.

## 3. Thành phần backend

| Tệp | Trách nhiệm |
|---|---|
| `main.py` | Khởi tạo ứng dụng, cấu hình CORS và khai báo các tuyến API. Không chứa logic nghiệp vụ. |
| `db.py` | Kết nối Firestore, đọc dữ liệu và lưu đệm trong tiến trình; đọc tệp JSON khi bật `DEMO_MODE`. Nơi duy nhất ánh xạ tên trường từ nguồn dữ liệu sang mô hình nội bộ. |
| `models.py` | Mô hình dữ liệu Pydantic, đồng thời là lớp kiểm tra dữ liệu vào và ra. |
| `optimizer.py` | Hàm thuần tuý giải bài toán tối ưu; không truy cập cơ sở dữ liệu và không gọi AI. |
| `effort.py` | Gọi Gemini để ước lượng công sức và xếp hạng các hoạt động gợi ý. |
| `data/` | `activities.json`, `criteria.json`, `student.json` (mẫu). |
| `tests/` | Kiểm thử API, bộ tối ưu và chức năng gợi ý. |

## 4. Thành phần frontend

Một trang duy nhất, ưu tiên thiết bị di động, tổng điểm là thành phần nổi bật nhất. Toàn bộ văn bản giao diện bằng tiếng Việt.

| Tệp | Trách nhiệm |
|---|---|
| `app/page.tsx` | Trang chính theo Figma "Final": 3 bước (Hoạt động → Tổng điểm → Tương lai), thanh đầu trang có điểm tạm tính và xếp loại, tab TC1–TC5; tính lại điểm ngay sau mỗi thay đổi. |
| `components/CriteriaBoard.tsx` | Màn 1 dạng thẻ: tab "Tất cả" có một thẻ cho mỗi mục (01–05) và thẻ "Điểm cộng đặc biệt" (tiêu chí tự đánh dấu như GPA, chứng chỉ); tab TC có một thẻ cho mỗi nhóm (1.1, 1.2…). Mỗi dòng gồm ô tích, tên và điểm; hoạt động sắp tới hiện thêm hạn và địa điểm. Tìm kiếm không phân biệt dấu; hoạt động chưa rõ tiêu chí thì tự chọn tiêu chí. |
| `components/ResultPanel.tsx` | Màn 2: thanh tiến độ từng mục và nhóm, cảnh báo chạm trần, so sánh trước và sau tối ưu, bảng phân bổ, hoạt động không được tính. |
| `components/Suggestions.tsx` | Màn 3: gợi ý hoạt động kèm mục sẽ được tính và mức công sức (AI); danh sách "Dự kiến" và điểm dự kiến, số điểm cần để lên hạng. |
| `lib/api.ts` | Điểm duy nhất gọi backend. |
| `lib/types.ts` | Kiểu TypeScript, phản ánh chính xác `models.py`. |
| `lib/search.ts` | Chuẩn hoá chuỗi để tìm kiếm không phân biệt dấu và chữ hoa, chữ thường. |

## 5. Mô hình dữ liệu

| Thực thể | Các trường |
|---|---|
| Activity | `id, name, start, end, location, registerDeadline, options[]` |
| Option | `criterionId, points`: một tiêu chí mà hoạt động có thể được ghi nhận, kèm số điểm |
| Section (mục, ví dụ mục 1) | `id, name, cap`: điểm trần của mục |
| Criterion (tiêu chí, ví dụ 1.1) | `id, sectionId, name, cap`: nhận tối đa một hoạt động |
| OptimizeRequest | `activityIds[]` |
| Assignment | `activityId, criterionId, points` |
| OptimizeResult | `total, assignments[], sections[{id, name, earned, cap}], unused[]` |
| Student | `id, name, completedActivityIds[], ownAssignments[], ownTotal`: chỉ dữ liệu mẫu |
| Suggestion | `activityId, gain, effort, reason` |

Điểm trần chỉ lưu trong `criteria.json`. Khi tệp này mang cờ `"isPlaceholder": true`, giao diện hiển thị "Dữ liệu tiêu chí mẫu".

## 6. Giao diện lập trình (API)

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/health` | Trả về `{ ok, source }`, `source` là "firestore" hoặc "demo". |
| GET | `/activities` | Danh sách hoạt động. |
| GET | `/criteria` | Khung tiêu chí gồm các mục và tiêu chí. |
| GET | `/student` | Sinh viên mẫu và tổng điểm theo cách xếp hiện tại của sinh viên. |
| POST | `/optimize` | Nhận danh sách mã hoạt động, trả về phân bổ tối ưu. Mã không có trong danh sách iCTSV bị bỏ qua và nằm trong `unused`. |
| POST | `/suggestions` | Nhận danh sách hoạt động đã chọn, trả về các hoạt động nên tham gia thêm. Tuyến duy nhất gọi AI. |

## 7. Thuật toán tối ưu

### 7.1. Các ràng buộc nghiệp vụ

Khung ĐRL có ba tầng: **mục** (I–V) → **nhóm** (ví dụ III.1) → **tiêu chí** (ví dụ III.1.b, có số điểm cố định).

1. Mỗi hoạt động được tính cho tối đa **một** tiêu chí, chọn trong các tiêu chí iCTSV công bố cho hoạt động đó.
2. Mỗi tiêu chí chỉ được tính **một lần**, đủ số điểm của nó. Hai hoạt động cùng vào một tiêu chí thì hoạt động thứ hai bị trùng, không được thêm điểm.
3. **Mức thay thế của cùng một nhiệm vụ** chỉ tính một mức, mức cao nhất: V.1.a/b/c (cán bộ hoàn thành xuất sắc/tốt/hoàn thành), V.2.b/c (hỗ trợ hoạt động hoàn thành tốt/hoàn thành), V.3.g/h (kỳ trước xuất sắc/giỏi). Các bộ này khai báo ở trường `exclusive` trong `criteria-<kỳ>.json`.
4. Điểm nhóm = min(tổng tiêu chí đạt, trần nhóm); điểm mục = min(tổng các nhóm, trần mục); tổng = min(tổng các mục, 100).
5. Hoạt động được sinh viên ghim vào một tiêu chí thì giữ nguyên; tiêu chí không cần hoạt động (GPA, chứng chỉ, khen thưởng) do sinh viên tự đánh dấu.
6. Khi nhiều phương án cùng tổng điểm, chọn phương án dùng ít hoạt động hơn; cùng đầu vào luôn cho cùng kết quả.

Ví dụ: hoạt động A vào được III.1.a hoặc III.1.b, hoạt động B chỉ vào được III.1.a. Bộ tối ưu xếp B vào III.1.a và chuyển A sang III.1.b, nên cả hai đều được tính.

### 7.2. Mô hình quy hoạch tuyến tính nguyên hỗn hợp (MILP)

- Biến nhị phân x<sub>a,c</sub> = 1 nếu hoạt động *a* được tính vào tiêu chí *c*; biến nhị phân z<sub>c</sub> = 1 nếu tiêu chí *c* đạt; biến liên tục cho điểm từng nhóm và từng mục.
- Σ<sub>c</sub> x<sub>a,c</sub> ≤ 1 với mọi hoạt động *a*;
- z<sub>c</sub> ≤ Σ<sub>a</sub> x<sub>a,c</sub> (tiêu chí chỉ đạt khi có hoạt động, trừ tiêu chí tự đánh dấu);
- Σ<sub>c ∈ bộ</sub> z<sub>c</sub> ≤ 1 với mỗi bộ mức thay thế;
- điểm nhóm ≤ Σ điểm<sub>c</sub>·z<sub>c</sub> và ≤ trần nhóm; điểm mục ≤ Σ điểm nhóm và ≤ trần mục; Σ điểm mục ≤ 100.

**Giai đoạn 1** cực đại hoá tổng điểm T. **Giai đoạn 2** giữ tổng điểm ≥ T và cực tiểu hoá số hoạt động được dùng. Mã hoạt động được sắp xếp trước khi lập mô hình để kết quả không phụ thuộc thứ tự đầu vào.

### 7.3. Kiểm chứng

Bộ tối ưu được kiểm thử với từng ràng buộc (không dùng một hoạt động hai lần, một tiêu chí chỉ nhận một hoạt động, hoạt động được chuyển sang tiêu chí còn trống, trần tiêu chí, trần mục, tổng 100, đầu vào rỗng, tính xác định khi hoà điểm) và được đối chiếu với phương pháp vét cạn trên 60 bộ dữ liệu ngẫu nhiên, mỗi bộ tối đa 6 hoạt động.

## 8. Chức năng gợi ý hoạt động

Với tập hoạt động đã chọn, hệ thống xét các hoạt động còn hạn đăng ký và tính *điểm tăng thêm* bằng hiệu giữa tổng điểm tối ưu khi có và khi không có hoạt động đó. Vì bộ tối ưu được chạy lại, điểm tăng thêm đã tính cả trường hợp phải chuyển hoạt động cũ sang tiêu chí khác, và bằng 0 nếu hoạt động mới chỉ trùng với tiêu chí đã có. Cách dùng AI ở bước này: xem mục 2.3.

## 9. Nguồn dữ liệu và bộ nhớ đệm

- **Chế độ trình diễn** (`DEMO_MODE=true`): backend chỉ đọc các tệp trong `backend/data/` và không kết nối Firestore.
- **Chế độ Firestore**: backend đọc bộ sưu tập hoạt động một lần rồi lưu đệm trong bộ nhớ tiến trình, vì mỗi lần tải đầy đủ khoảng 600 hoạt động tốn khoảng 600 lượt đọc. Ứng dụng không bao giờ ghi hay đổi tên dữ liệu trên Firestore.
- **Dữ liệu hoạt động hiện tại**: `activities.json` chứa 408 hoạt động công khai từ cổng CTSV, chỉ giữ tên, thời gian, địa điểm và hạn đăng ký.

## 10. Cấu hình môi trường

| Biến | Ý nghĩa |
|---|---|
| `FIREBASE_KEY` | Nội dung tệp khoá tài khoản dịch vụ dưới dạng chuỗi JSON; nếu không đặt, đọc `backend/key.json`. |
| `DEMO_MODE` | `true` để chạy bằng dữ liệu lưu sẵn. |
| `GEMINI_API_KEY` | Khoá Gemini API (miễn phí tại Google AI Studio); không bắt buộc. |
| `GEMINI_MODEL` | Tên mô hình; mặc định `gemini-flash-lite-latest`. |
| `CORS_ORIGINS` | Các nguồn được phép gọi API, phân tách bằng dấu phẩy; mặc định mọi nguồn. |
| `NEXT_PUBLIC_API_URL` | Địa chỉ backend cho frontend; mặc định `http://localhost:8000`. |

## 11. Triển khai

- **Frontend:** Next.js xuất trang tĩnh (`output: "export"`) ra `frontend/out`, phục vụ bằng Firebase Hosting.
- **Backend:** FastAPI đóng gói bằng `backend/Dockerfile`, chạy trên Cloud Run (vùng `asia-southeast1`). Trên Cloud Run, backend dùng tài khoản dịch vụ của chính dịch vụ để đọc Firestore, không cần tệp khoá.
- **Kết nối:** `firebase.json` chuyển mọi yêu cầu `/api/**` sang Cloud Run, nên frontend và backend dùng chung một tên miền và không phải xử lý CORS. Backend tự bỏ tiền tố `/api`.
- **Điều kiện:** dự án Firebase phải ở gói Blaze (bắt buộc khi dùng Cloud Run); hạn mức miễn phí đủ cho bản demo.
- Tệp khoá và `.env` không bao giờ được đưa vào kho mã nguồn. Khi chạy cục bộ: `DEMO_MODE=true uvicorn main:app --reload` trong `backend/`, và `npm run dev` trong `frontend/`.

## 12. Kiểm thử

| Bộ kiểm thử | Nội dung |
|---|---|
| `tests/test_api.py` | Các tuyến API ở chế độ trình diễn; sinh viên là dữ liệu mẫu. |
| `tests/test_optimizer.py` | Từng ràng buộc của bộ tối ưu và đối chiếu với vét cạn. |
| `tests/test_effort.py` | Không có khoá, kết quả sai định dạng, quá thời gian chờ, thứ tự xếp hạng gợi ý. |
| `lib/api.test.ts` | Lời gọi tối ưu và xử lý lỗi HTTP ở frontend. |
| `lib/search.test.ts` | Tìm kiếm không phân biệt dấu tiếng Việt. |

## 13. An toàn và quyền riêng tư

- Không yêu cầu, lưu hay ghi nhật ký mật khẩu, mã phiên đăng nhập hoặc mã số sinh viên.
- Không có hệ thống đăng nhập; bản trình diễn chỉ dùng dữ liệu sinh viên mẫu.
- Firestore chỉ được truy cập ở chế độ đọc.
- `key.json` và các tệp `.env` bị loại khỏi kho mã nguồn qua `.gitignore`.
- Giao diện không dùng biểu trưng của nhà trường hay iCTSV, và luôn hiển thị: "Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường."

## 14. Hạn chế hiện tại và hướng phát triển

1. **Chưa lấy tiêu chí từ iCTSV.** iCTSV đã ghi tiêu chí và số điểm trong mô tả của từng hoạt động (ví dụ "Tiêu chí: Tham gia hoạt động, sự kiện liên quan đến NCKH, học thuật, chuyên môn (Tối đa: 3 điểm)"), nhưng bản `activities.json` hiện tại đã bỏ phần mô tả, nên tổng điểm đang bằng 0. Cần lấy lại phần này cùng hạn nộp minh chứng, rồi đối chiếu tên tiêu chí với `criteria.json` bằng code, không dùng AI.
2. **Khung tiêu chí là dữ liệu mẫu.** `criteria.json` sẽ được thay khi có khung ĐRL chính thức.
3. **Ánh xạ Firestore chưa được xác minh.** Cần kiểm tra một bản ghi thực tế để hoàn thiện `db.py`.
4. **Hạn nộp minh chứng.** Sẽ thêm trường `evidenceDeadline` và danh sách các hạn gần nhất trên giao diện.
5. **Đã thảo luận, chờ đội duyệt** (màn 3–4 trong "Luồng chính"): giải thích vì sao một hoạt động không được tính (trùng với hoạt động nào, hay mục đã đầy); chỉ ra hoạt động cũ cần chuyển để nhường chỗ; danh sách "Dự kiến" để xem nên làm gì tiếp; lọc hoạt động theo tiêu chí còn thiếu điểm.

## 15. Các quyết định đã chốt

1. Mỗi tiêu chí (ví dụ 1.1) chỉ nhận một hoạt động; không cộng dồn trong một tiêu chí.
2. Mỗi hoạt động chỉ được tính cho một tiêu chí.
3. Các tiêu chí trong một mục (1.1, 1.2, 1.3) cộng dồn đến trần của mục.
4. Chỉ chọn hoạt động có trong danh sách iCTSV; không cho nhập hoạt động ngoài.

Đã chốt: mô hình ước lượng công sức là Gemini (gói miễn phí). Còn mở: mục tiêu điểm của từng mục (ví dụ TC5 mục tiêu 15/20) do sinh viên đặt hay cố định?
