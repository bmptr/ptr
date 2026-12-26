# วิธีนำ Smart Safety Management System ขึ้น GitHub

## ภาพรวมการทำงาน
- GitHub: เก็บ Source Code และใช้ GitHub Actions เผยแพร่หน้าเว็บผ่าน GitHub Pages
- Supabase: ฐานข้อมูล PostgreSQL, Authentication และ Realtime กลาง
- Browser: IndexedDB สำหรับ Local-first / Offline และคิวข้อมูลรอซิงก์
- การเปิดดูจากหลายอุปกรณ์: ทุกอุปกรณ์ต้องออนไลน์และเข้าสู่ระบบ Cloud เพื่ออ่านข้อมูลชุดเดียวกันแบบใกล้เคียง Real-time

> GitHub Pages เป็น Static Hosting ไม่ใช่ฐานข้อมูล และไม่สามารถเก็บข้อมูลผู้ใช้งานร่วมกันแทน Supabase ได้

## A. เตรียมฐานข้อมูล Cloud
1. สร้าง Project บน Supabase
2. เปิด SQL Editor แล้วรันไฟล์ `supabase/schema.sql`
3. สร้างบัญชีผู้ใช้ผ่าน Authentication > Users
4. สร้างองค์กรใน `public.organizations` และเพิ่มสมาชิกใน `public.organization_members` ด้วย role ที่เหมาะสม ตัวอย่าง SQL อยู่ท้าย `schema.sql`
5. เปิด Realtime ให้ตาราง `safety_records` (schema มีคำสั่งเพิ่ม publication ให้แล้ว)
6. คัดลอก Project URL และ anon/publishable key จาก Project Settings > API

**ห้ามใช้ `service_role` key ใน Web App หรือ GitHub Pages** เนื่องจากเป็นเว็บไซต์ฝั่งผู้ใช้และ key ดังกล่าวมีสิทธิ์สูง

## B. นำ Source Code ขึ้น GitHub
1. แตกไฟล์ ZIP นี้
2. เข้า GitHub แล้วสร้าง Repository ใหม่ เช่น `smart-safety-management`
3. อัปโหลดไฟล์และโฟลเดอร์ทั้งหมดในชุดนี้ขึ้น Repository (รวม `.github/workflows/deploy.yml`)
4. ตั้งชื่อ branch หลักเป็น `main`
5. ไปที่ Repository > Settings > Secrets and variables > Actions > New repository secret
6. เพิ่ม Secrets 2 รายการ:
   - `SUPABASE_URL` = Project URL ของ Supabase
   - `SUPABASE_ANON_KEY` = anon/publishable key ของ Supabase
7. ไปที่ Settings > Pages แล้วตั้ง Build and deployment > Source เป็น **GitHub Actions**
8. Push commit ไปยัง `main` หรือกด Actions > Deploy SSMS to GitHub Pages > Run workflow
9. เมื่อ Workflow สำเร็จ เปิด URL ที่แสดงใน Deployment / Pages

GitHub Actions จะสร้าง `config.js` ใน artifact จาก Repository Secrets โดยไม่ commit ค่าดังกล่าวกลับเข้า Source Code ทั้งนี้ anon/publishable key เป็น public client key ตามรูปแบบ Supabase อยู่แล้ว และต้องพึ่ง RLS ที่ถูกต้องเพื่อป้องกันข้อมูล

## C. ตั้งค่า Supabase Auth สำหรับโดเมน GitHub Pages
1. เปิด Supabase Authentication > URL Configuration
2. ตั้ง Site URL เป็น URL GitHub Pages ของ Repository
3. เพิ่ม URL เดียวกันใน Redirect URLs เช่น `https://YOUR-USER.github.io/YOUR-REPO/`
4. ทดสอบ Login และตรวจสอบว่า user เป็นสมาชิกขององค์กรใน `organization_members`

## D. การทดสอบ
- เปิดเว็บบนคอมพิวเตอร์และมือถือด้วยบัญชีเดียวกัน
- เพิ่มรายการบนอุปกรณ์หนึ่ง แล้วตรวจสอบการปรากฏบนอีกอุปกรณ์เมื่อออนไลน์
- ทดสอบโหมดออฟไลน์: เพิ่มรายการ ตรวจสอบคิวรอซิงก์ แล้วกลับมาออนไลน์เพื่อซิงก์
- ทดสอบผู้ใช้จากคนละองค์กร ต้องไม่สามารถอ่านหรือแก้ไขข้อมูลข้ามองค์กรได้
- ทดสอบ import/export ด้วยข้อมูลตัวอย่างก่อนนำเข้าข้อมูลจริง

## E. ข้อจำกัดของรุ่น Starter
ระบบนี้เป็น Starter ที่มีโครงสร้างหน้าเว็บ การบันทึกข้อมูลทั่วไป การค้นหา/กรอง การนำเข้า JSON การส่งออก CSV การเก็บ Local และการเชื่อม Supabase ขั้นต้น แต่ยังไม่ใช่ระบบ Safety Management ที่สมบูรณ์สำหรับ Production

ก่อนใช้จริงต้องพัฒนาและตรวจสอบเพิ่มอย่างน้อย:
- ฟอร์มเฉพาะทางและ workflow ของแต่ละโมดูล รวมถึงการอนุมัติ
- สิทธิ์ระดับองค์กร/แผนก/บทบาท และการทดสอบ tenant isolation อย่างเป็นระบบ
- Audit log ที่แก้ไขย้อนหลังไม่ได้, soft delete, record versioning และ conflict resolution
- การแนบรูป/ไฟล์ใน private storage พร้อมการตรวจสอบไฟล์
- รายงาน PDF/Excel, KPI, dashboard ตามช่วงเวลาและแผนก
- การแจ้งเตือน, MFA, backup/restore, monitoring และ PDPA assessment
- ทดสอบการซิงก์กรณีแก้ไข record เดียวกันจากหลายอุปกรณ์

หลีกเลี่ยงการใส่ข้อมูลสุขภาพหรือข้อมูลส่วนบุคคลอ่อนไหวจริงจนกว่าจะตรวจสอบ RLS, storage policy, audit และการคุ้มครองข้อมูลครบถ้วน
