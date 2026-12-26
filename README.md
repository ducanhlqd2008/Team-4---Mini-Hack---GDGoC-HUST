# Edu đưa đi: xếp điểm rèn luyện

Bạn tick các hoạt động mình đã đi, bấm một nút, và chưa tới 30 giây là biết nên xếp chúng vào tiêu chí điểm rèn luyện (ĐRL) nào để được nhiều điểm nhất. Ngồi tự dò bằng tay thì mỗi lần mất cỡ 5 đến 10 phút.

> Công cụ của sinh viên, không phải hệ thống chính thức của nhà trường.

## Problem

Task: kỳ nào cũng vậy, tụi mình phải tự theo dõi hoạt động, tự chọn tiêu chí rồi tự cộng điểm rèn luyện. Thông tin mỗi chỗ một ít nên rất hay thiếu điểm hoặc lỡ hạn.

Target user: sinh viên Bách khoa muốn điểm rèn luyện cao nhất có thể mà không bị trùng tiêu chí.

Why it hurts:

- Một kỳ có khoảng 600 hoạt động. Mỗi hoạt động thường vừa với 3, 4 tiêu chí nhưng chỉ được tính cho một.
- Mỗi tiêu chí chỉ cộng điểm một lần. Hoạt động thứ hai mà rơi vào đúng tiêu chí đó thì coi như đi cho vui.
- Cách gỡ thì khó thấy. Có khi chỉ cần chuyển hoạt động A sang tiêu chí khác là hoạt động B thành đáng đi, nhưng phải ngồi dò mới biết.

## Solution

Core feature: bạn chọn các hoạt động đã tham gia trong danh sách iCTSV rồi bấm "Xếp điểm". App tìm cách xếp mỗi hoạt động vào một tiêu chí sao cho tổng điểm cao nhất, có tính trần của từng nhóm, từng mục và mức 100 điểm. Xong là thấy ngay tổng điểm, hoạt động nào vào tiêu chí nào, và nhóm hay mục nào đã đầy.

Muốn tự chọn tiêu chí cho một hoạt động thì cứ chọn, app sẽ giữ nguyên. Còn mấy tiêu chí không đi kèm hoạt động nào, như GPA, chứng chỉ ngoại ngữ hay khen thưởng, thì bạn tự tick trong một danh sách riêng.

Ngoài phần chính, nhóm làm thêm vài thứ: ô tìm kiếm gõ không dấu vẫn ra, chỗ so điểm trước và sau khi xếp, và gợi ý nên đi hoạt động nào tiếp, xếp theo số điểm còn cộng thêm được so với công sức bỏ ra. Phần công sức là AI ước lượng, và trên giao diện có ghi rõ như vậy.

Before vs After:

| | Before | After |
|---|---|---|
| Thời gian kiểm tra | 5 đến 10 phút mỗi lần | dưới 30 giây |
| Thao tác | 20 đến hơn 30 lượt bấm chuyển trang | chọn hoạt động, bấm 1 nút |
| Xếp tiêu chí | tự đối chiếu, dễ trùng | thuật toán tối ưu, không trùng |

Cột Before là con số nhóm ước lượng trong Idea Proposal, chưa đo trên người dùng thật.

## How to Run

Prerequisites: Python 3.11 trở lên, Node.js 20 trở lên.

Setup:

```bash
cp backend/.env.example backend/.env       # DEMO_MODE=true; GEMINI_API_KEY tuỳ chọn
cp frontend/.env.example frontend/.env.local

cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cd ../frontend && npm install
```

Run: mở hai cửa sổ terminal, mỗi cửa sổ chạy một lệnh.

```bash
# Backend – http://localhost:8000
cd backend && source .venv/bin/activate && set -a && source .env && set +a && uvicorn main:app --reload

# Frontend – http://localhost:3000
cd frontend && npm run dev
```

Test: `cd backend && pytest` (55 bài) và `cd frontend && npm run test && npm run build`.

Chạy backend bằng Docker (cách nhóm đang host): `cp .env.example .env`, rồi `docker compose --profile quick up -d`. Compose dựng backend từ nhánh `main` trên GitHub và mở một Cloudflare quick tunnel; địa chỉ `https://….trycloudflare.com` nằm trong log của container `quick-tunnel`.

Live link: https://hackathon-a6297.web.app

## Tech Stack

| Phần | Công nghệ |
|---|---|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, xuất thành trang tĩnh |
| Backend | FastAPI, Python 3.12; tối ưu bằng MILP (`scipy.optimize.milp`, bộ giải HiGHS) |
| Database | Cloud Firestore (chỉ đọc), kèm bản sao JSON cho chế độ demo |
| Hosting | Firebase Hosting cho frontend (trang tĩnh). Backend chạy bằng Docker Compose trên máy chủ riêng của nhóm, ra Internet qua Cloudflare Tunnel |

Google technologies used: Cloud Firestore, Firebase Hosting, Gemini API (Google AI Studio, gói miễn phí). Đã có sẵn `backend/Dockerfile` để chạy trên Cloud Run, nhưng bản đang chạy chưa dùng Cloud Run.

Tài liệu kiến trúc nằm ở [`docs/kien-truc-he-thong.md`](docs/kien-truc-he-thong.md), bản PDF ở [`docs/kien-truc-he-thong.pdf`](docs/kien-truc-he-thong.pdf).

## AI Usage (MANDATORY)

| Tool | Used for |
|---|---|
| Claude Code (Claude Opus 5.5) | Dựng khung dự án; viết backend FastAPI, bộ tối ưu MILP, phần gợi ý và lời gọi Gemini; viết frontend và bộ kiểm thử; chuyển dữ liệu hoạt động iCTSV và khung tiêu chí sang định dạng của dự án; cấu hình xuất trang tĩnh; viết tài liệu kiến trúc, `CLAUDE.md` và README này |
| Antigravity | Phần lên kế hoạch cho hoạt động sắp tới (`POST /plan`): báo trùng tiêu chí, hết hạn, gợi ý chuyển tiêu chí và xếp ưu tiên; thêm tuỳ chọn chi phí và giới hạn số hoạt động cho bộ tối ưu |
| ChatGPT | Làm lại giao diện chọn hoạt động, tổng điểm và lên kế hoạch: bộ lọc, phân trang, thanh tiến độ theo mục và tiêu chí |

Cả nhóm đã đọc hết code và giải thích được khi giám khảo hỏi.

AI trong sản phẩm:

- Model: Gemini API, mặc định là `gemini-flash-lite-latest`, dùng gói miễn phí.
- Job: với tối đa 10 hoạt động được gợi ý (`POST /suggestions`), Gemini đoán xem đi hoạt động đó tốn công cỡ nào, từ 1 đến 5, kèm một câu giải thích. Còn chấm điểm và chọn tiêu chí là việc của thuật toán MILP, AI không đụng vào.
- Human check: trên giao diện cột này ghi là "Công sức (AI)", kèm dòng nhắc đây là Gemini ước lượng, chỉ để tham khảo, và có lý do để bạn tự xem có hợp lý không. Backend kiểm tra kết quả bằng Pydantic. Nếu Gemini trả sai định dạng, quá 10 giây chưa trả lời, hết lượt miễn phí hoặc chưa có khoá, app hiện "Chưa đánh giá" và vẫn chạy bình thường.

## Pre-existing Code & Templates (MANDATORY)

- Boilerplate: [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app) (Next.js, TypeScript, Tailwind CSS, ESLint).
- Thư viện công khai: FastAPI, Uvicorn, Pydantic, firebase-admin, SciPy, httpx, pytest, Vitest.
- Nhóm không dùng template nào làm sẵn tính năng chính, cũng không lấy lại dự án cũ. Commit đầu tiên có code sản phẩm là lúc 10:55 ngày 26/12/2026.

## Data & Responsibility

Dữ liệu lấy từ đâu:

- Hoạt động: 408 hoạt động công khai trên cổng iCTSV. Nhóm chỉ giữ tên, thời gian, địa điểm và hạn đăng ký.
- Khung tiêu chí: khung ĐRL chính thức kỳ 2026.1, có 5 mục, 13 nhóm và 58 tiêu chí. Trần nhóm V.1 đang để 6 điểm, còn phải kiểm tra lại trên iCTSV.
- Tiêu chí của từng hoạt động: 197 hoạt động kỳ 2026.1 đã có danh sách tiêu chí. Hoạt động nào chưa có thì bạn tự chọn, app không đoán thay.
- Sinh viên: dữ liệu mẫu ("Sinh viên mẫu").

Dữ liệu cá nhân: app không có đăng nhập, không hỏi mật khẩu, mã phiên hay mã số sinh viên. Những gì bạn chọn chỉ nằm trong trình duyệt của bạn. Gemini chỉ nhận tên, thời gian và địa điểm của hoạt động công khai.

Còn hạn chế:

- Bộ tối ưu chạy trên dữ liệu thật và đã được so với cách thử hết mọi phương án. Có điều 173 hoạt động trong danh sách tiêu chí mới có tên, chưa có thời gian và địa điểm.
- Lời gọi Gemini chưa chạy với khoá thật, và gói miễn phí có giới hạn số lượt gọi.
- Phần đọc dữ liệu từ Firestore chưa được thử trên bản ghi thật.

## References

- Quy chế đánh giá kết quả rèn luyện của người học: Thông tư 16/2015/TT-BGDĐT của Bộ Giáo dục và Đào tạo (ngưỡng xếp loại trong `criteria-2026-1.json`).
- Cổng Công tác sinh viên ĐHBK Hà Nội (iCTSV): https://ctsv.hust.edu.vn, nguồn danh sách hoạt động và khung tiêu chí 2026.1.
- `scipy.optimize.milp`: https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.milp.html
- Bộ giải HiGHS: https://highs.dev
- Gemini API qua endpoint tương thích OpenAI: https://ai.google.dev/gemini-api/docs/openai
- FastAPI: https://fastapi.tiangolo.com
- Next.js static export: https://nextjs.org/docs/app/guides/static-exports
- Firebase Hosting: https://firebase.google.com/docs/hosting
- Cloudflare Quick Tunnels: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/
- Tài liệu kiến trúc của nhóm: [`docs/architecture.md`](docs/architecture.md), [`docs/kien-truc-he-thong.md`](docs/kien-truc-he-thong.md)

## What's Next

- Lấy hạn nộp minh chứng từ iCTSV và hiện danh sách các hạn sắp tới.
- Kiểm tra lại trần nhóm V.1.
- Làm giao diện cho `POST /plan` (backend đã xong): giải thích vì sao một hoạt động không được tính và nên chuyển hoạt động nào để chừa chỗ cho hoạt động mới.
