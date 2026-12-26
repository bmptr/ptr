# Smart Safety Management System (SSMS)
## Hybrid + Multi-Organization Starter Application

### 1) สิ่งที่เตรียมไว้
- Web Application ภาษาไทย รองรับ Desktop / Tablet / Mobile
- Multi-Organization data model: แยกข้อมูลด้วย `organization_id`
- Hybrid / Local-first: เก็บรายการใน IndexedDB บนอุปกรณ์ และเก็บคิวรอซิงก์เมื่อออฟไลน์
- Cloud backend: Supabase Auth + PostgreSQL + Realtime
- 12 เมนูหลัก (Dashboard + 11 หมวดข้อมูล)
- เพิ่ม / แก้ไข / ลบ / ค้นหา / กรองสถานะ
- ส่งออก CSV และนำเข้า JSON
- PWA shell caching สำหรับเปิดหน้าเว็บเมื่อออฟไลน์หลังเข้าถึงเว็บอย่างน้อยหนึ่งครั้ง

### 2) โมดูลทั้ง 12
1. Dashboard ภาพรวม
2. อุบัติเหตุและเหตุการณ์
3. ตรวจสอบความปลอดภัย
4. ประเมินความเสี่ยง
5. อัคคีภัยและเหตุฉุกเฉิน
6. อบรมและ Competency
7. อุปกรณ์ PPE
8. Corrective / Preventive Action (CAPA)
9. อาชีวอนามัยและสิ่งแวดล้อม
10. เอกสารและกฎหมาย
11. รายงานและวิเคราะห์
12. ทรัพย์สินความปลอดภัย / องค์กรและผู้ใช้งาน (เมนูตั้งค่าพื้นที่ทำงานอยู่ในเมนูที่ 12)

> หมายเหตุ: Starter นี้มีโครงสร้างข้อมูลกลางแบบยืดหยุ่นเพื่อเริ่มทดลอง workflow; แต่ละโมดูลยังต้องขยายฟอร์มเฉพาะทาง, KPI, approval, attachments และรายงานตาม requirement จริง

### 3) เริ่มใช้งานแบบ Local
1. แตก ZIP
2. เปิดโฟลเดอร์ด้วย local web server (ไม่แนะนำเปิด `index.html` ด้วย file://)
3. ตัวอย่าง: `python -m http.server 8000`
4. เปิด `http://localhost:8000`
5. ข้อมูลจะถูกเก็บใน IndexedDB ของ browser เครื่องนั้น

### 4) นำขึ้น GitHub และเผยแพร่ด้วย GitHub Pages
ดูคู่มือภาษาไทยฉบับเต็มที่ `README_GITHUB_TH.md` โดยใช้ GitHub Actions และ Repository Secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) เพื่อสร้าง `config.js` ตอน Deploy

### 5) เชื่อมต่อ Cloud
1. สร้าง Supabase Project
2. เปิด SQL Editor แล้วรัน `supabase/schema.sql`
3. สร้างผู้ใช้ใน Supabase Authentication
4. สร้างองค์กรใน `organizations` และเพิ่มผู้ใช้ใน `organization_members` ด้วย role ที่เหมาะสม (ตัวอย่าง SQL อยู่ท้าย schema)
5. แก้ `SUPABASE_URL` และ `SUPABASE_ANON_KEY` ใน `app.js` ให้เป็น Project URL และ anon/publishable key
6. Deploy โฟลเดอร์นี้ไปยัง HTTPS static hosting เช่น Cloudflare Pages, Netlify หรือ Vercel
7. ตั้งค่า Auth Site URL และ Redirect URLs ใน Supabase ให้ตรงกับโดเมนที่ Deploy

**ห้าม** ใส่ `service_role` key ใน `app.js` หรือ frontend โดยเด็ดขาด

### 6) Hybrid synchronization - ข้อจำกัดสำคัญ
- รายการที่สร้าง/แก้ไขในเครื่องจะถูกเก็บ local ก่อน และกำหนดสถานะรอซิงก์
- เมื่อเข้าสู่ระบบ Cloud และออนไลน์ ระบบจะส่งรายการที่รอซิงก์ไปยังองค์กรที่เลือก
- ข้อมูล Cloud ที่โหลดกลับมาจะเก็บสำเนาไว้ในเครื่อง
- การซิงก์ใน Starter นี้เป็นแนวทางพื้นฐาน ไม่ใช่ conflict-resolution engine เต็มรูปแบบ
- หากมีการแก้ไข record เดียวกันจากหลายอุปกรณ์พร้อมกัน ต้องพัฒนากติกา versioning / conflict resolution เพิ่มเติม
- Local data อยู่ใน browser profile ของอุปกรณ์นั้น ไม่ใช่ shared local server และไม่ซิงก์ข้ามอุปกรณ์จนกว่าจะเชื่อม Cloud

### 7) ความปลอดภัยและการใช้งานจริง
ก่อนนำขึ้น Production ต้องดำเนินการอย่างน้อย:
- ตรวจสอบ RLS policies และทดสอบ tenant isolation ระหว่างองค์กร
- ปรับสิทธิ์ราย role ให้ละเอียดระดับโมดูล/แผนก/รายการ
- เพิ่ม immutable audit log, soft delete, versioning และ conflict resolution
- เพิ่ม MFA, session policy, account lifecycle และกระบวนการเชิญสมาชิก
- เพิ่ม file upload ที่มี private bucket, malware scanning และ signed URL
- เพิ่ม approval workflow, notifications, scheduled jobs และ PDF/Excel reports
- จัดทำ backup/restore, monitoring, incident response, retention และ PDPA assessment
- หลีกเลี่ยงข้อมูลสุขภาพ ข้อมูลส่วนบุคคลอ่อนไหว หรือข้อมูลแขกจริง จนกว่าจะตรวจสอบมาตรการความปลอดภัยและสิทธิ์เข้าถึงครบถ้วน

### 8) โครงสร้างไฟล์
- `index.html` หน้าระบบ
- `styles.css` รูปแบบ Responsive
- `app.js` การทำงาน Local + Supabase
- `config.js` ค่าตั้งต้นสำหรับ Supabase (ห้ามใส่ service_role key)
- `.github/workflows/deploy.yml` GitHub Actions สำหรับ Deploy ไป GitHub Pages
- `README_GITHUB_TH.md` คู่มือนำขึ้น GitHub ภาษาไทย
- `sw.js` Service Worker
- `manifest.webmanifest` PWA manifest
- `supabase/schema.sql` โครงสร้างฐานข้อมูลและ RLS
