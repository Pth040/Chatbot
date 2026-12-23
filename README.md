# Internal IT Support Chatbot (Static Web App)

ระบบ Chatbot ช่วยเหลือและแก้ปัญหาด้านเทคโนโลยีสารสนเทศและคอมพิวเตอร์ภายในองค์กร พัฒนาเป็น **Static Responsive Web Application (HTML/CSS/JS)** รองรับการ Deploy บน **GitHub Pages** โดยตรง และใช้งานได้ทั้งบนคอมพิวเตอร์และ Smart Devices

## ความสามารถหลัก
- **ไม่ต้องมี Backend / ไม่ต้อง Login** เปิดใช้งานผ่าน GitHub Pages ได้ทันที
- **เชื่อมต่อ Google Gemini AI API** โดยผู้ใช้ตั้งค่า Gemini API Key ผ่านหน้าเว็บ (เก็บไว้ใน `localStorage` ของ Browser เท่านั้น ไม่หลุดขึ้น GitHub)
- **Multi-turn Conversation** จำบริบทการสนทนาต่อเนื่อง และบันทึกประวัติไว้ใน `localStorage`
- **Quick Prompts** ปุ่มคำถามยอดฮิตด้าน IT (Wi-Fi, Printer, คอมพิวเตอร์ช้า, อีเมล, VPN, โปรแกรม Error)
- **Copy & Feedback** ปุ่มคัดลอกคำตอบ และปุ่มประเมินคำตอบ (ถูกใจ / ไม่ถูกใจ)
- **ติดต่อฝ่าย IT จริง** แสดงเบอร์โทรภายใน, ลิงก์ LINE Official, อีเมล และเวลาทำการ (แก้ไขได้ง่ายใน `config.json`)

---

## การแก้ไขข้อมูลติดต่อฝ่าย IT และคำถามแนะนำ
แก้ไขได้ที่ไฟล์ `config.json` โดยตรง:
- `contact.phone`: เบอร์โทรภายใน
- `contact.lineId` และ `contact.lineUrl`: ข้อมูล LINE Official
- `contact.email`: อีเมลฝ่าย IT
- `contact.hours`: เวลาทำการ
- `quickPrompts`: รายการปุ่มคำถามแนะนำ

---

## วิธี Deploy ขึ้น GitHub Pages

1. Push โค้ดทั้งหมดขึ้น GitHub Repository (`https://github.com/Pth040/Chatbot.git`):
   ```powershell
   cd d:\pth040
   git init
   git add .
   git commit -m "Static IT Support Chatbot for GitHub Pages"
   git branch -M main
   git remote add origin https://github.com/Pth040/Chatbot.git
   git push -u origin main
   ```
2. เปิดหน้า Repository บน GitHub → ไปที่เมนู **Settings** → **Pages**
3. ในหัวข้อ **Build and deployment**:
   - **Source:** เลือก `Deploy from a branch`
   - **Branch:** เลือก `main` และโฟลเดอร์ `/ (root)` แล้วกด **Save**
4. รอประมาณ 1–2 นาที เว็บไซต์จะพร้อมใช้งานที่:
   **`https://pth040.github.io/Chatbot/`**

5. เมื่อเปิดหน้าเว็บครั้งแรก ให้กดปุ่ม **🔑 API Key** (หรือส่งคำถามแรก) แล้วกรอก Gemini API Key จาก [Google AI Studio](https://aistudio.google.com/apikey) เพื่อเริ่มใช้งานได้เลยครับ
